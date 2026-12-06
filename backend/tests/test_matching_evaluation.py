import asyncio
from unittest.mock import AsyncMock, MagicMock

from app.api.v1 import talent as talent_api
from app.services.matching_eval import (
    RelevanceCase,
    compare_lexical_vs_semantic,
    mean_reciprocal_rank,
    ndcg_at_k,
)
from app.services.talent_matching import (
    CandidateProfile,
    JobProfile,
    MatchingMetrics,
    SemanticTalentMatchingService,
    normalize_skill,
)


def test_skill_normalization_resolves_common_aliases():
    assert normalize_skill("JS") == "javascript"
    assert normalize_skill("Postgres") == "postgresql"
    assert normalize_skill("k8s") == "kubernetes"
    assert normalize_skill("ReactJS") == "react"


def test_transferable_skills_and_source_linked_evidence_are_populated():
    service = SemanticTalentMatchingService(model_version="BAAI/bge-small-en-v1.5")
    job = JobProfile(
        job_id="j1",
        title="Frontend Engineer",
        description="Build modern web apps with React and SQL.",
        category="Engineering",
        requirements=["React", "SQL"],
        location="Remote",
        employer_id="e1",
    )
    cand = CandidateProfile(
        candidate_id="c1",
        full_name="Sam",
        email="sam@example.com",
        skills=["Vue.js", "PostgreSQL"],
        bio="Frontend developer building SPAs and database-backed dashboards.",
        location="Remote",
        role="job_seeker",
        headline="Senior UI Developer",
    )

    results = service.rank_candidates(
        job,
        [cand],
        job_embedding=[1.0, 0.0],
        candidate_embeddings={"c1": [0.92, 0.08]},
    )

    res = results[0]
    assert res.model_version == "BAAI/bge-small-en-v1.5"
    assert res.matching_mode == "semantic"
    assert any("PostgreSQL" in item or "Vue.js" in item for item in res.transferable_skills)
    assert any(ev["source"] in ("headline", "bio", "skills") for ev in res.evidence)
    assert "decision-support" in (res.uncertainty_note or "").lower()


def test_sparse_profile_surfaces_limited_detail_uncertainty_note():
    service = SemanticTalentMatchingService()
    job = JobProfile(
        job_id="j1",
        title="Backend Engineer",
        description="Python APIs",
        category="Engineering",
        requirements=["Python"],
        location="Remote",
        employer_id="e1",
    )
    sparse = CandidateProfile(
        candidate_id="c-sparse",
        full_name="Sparse",
        email="",
        skills=[],
        bio="Dev",
        location="",
        role="job_seeker",
    )

    res = service.rank_candidates(job, [sparse], [1.0], {"c-sparse": [0.5]})[0]
    assert "limited profile detail" in (res.uncertainty_note or "").lower()


def test_lexical_fallback_produces_monitored_decision_support_results():
    service = SemanticTalentMatchingService()
    job = JobProfile(
        job_id="j1",
        title="Python Developer",
        description="Build FastAPI microservices",
        category="Engineering",
        requirements=["Python", "FastAPI"],
        location="Remote",
        employer_id="e1",
    )
    cand = CandidateProfile(
        candidate_id="c1",
        full_name="Alex",
        email="",
        skills=["Python", "FastAPI"],
        bio="Backend engineer",
        location="Remote",
        role="job_seeker",
    )

    cand_results = service.rank_candidates_lexical_fallback(job, [cand])
    assert cand_results[0].matching_mode == "lexical_fallback"
    assert "fallback" in (cand_results[0].uncertainty_note or "").lower()
    assert cand_results[0].matched_skills == ["Python", "FastAPI"]

    job_results = service.rank_jobs_lexical_fallback(cand, [job])
    assert job_results[0].matching_mode == "lexical_fallback"
    assert job_results[0].score == cand_results[0].score


def test_evaluation_benchmark_compares_lexical_vs_semantic():
    cases = [
        RelevanceCase(
            name="semantic-frontend-phrasing",
            job=JobProfile(
                job_id="j1",
                title="Frontend Engineer",
                description="Build interactive browser applications",
                category="Engineering",
                requirements=["Building user interfaces"],
                location="Remote",
                employer_id="e1",
            ),
            candidates=[
                CandidateProfile(
                    candidate_id="strong",
                    full_name="A",
                    email="",
                    skills=["Vue.js", "TypeScript"],
                    bio="Frontend developer creating interactive browser applications",
                    location="Remote",
                    role="job_seeker",
                ),
                CandidateProfile(
                    candidate_id="irrelevant",
                    full_name="B",
                    email="",
                    skills=["Building user interfaces"],
                    bio="Maintains building access interfaces for commercial property",
                    location="Remote",
                    role="job_seeker",
                ),
            ],
            relevance={"strong": 2, "irrelevant": 0},
            job_embedding=[1.0, 0.0],
            candidate_embeddings={"strong": [0.97, 0.03], "irrelevant": [0.1, 0.9]},
        )
    ]

    report = compare_lexical_vs_semantic(cases, k=2)
    assert report["semantic_hybrid"]["ndcg@2"] >= report["lexical_baseline"]["ndcg@2"]
    assert report["semantic_hybrid"]["mrr"] == 1.0
    assert ndcg_at_k(["strong", "irrelevant"], {"strong": 2, "irrelevant": 0}, k=2) == 1.0
    assert mean_reciprocal_rank(["irrelevant", "strong"], {"strong": 2, "irrelevant": 0}) == 0.5


def test_subgroup_disparity_is_zero_for_protected_attributes():
    service = SemanticTalentMatchingService()
    job = JobProfile(
        job_id="j1",
        title="Data Engineer",
        description="Build ETL pipelines in Python and SQL.",
        category="Data",
        requirements=["Python", "SQL"],
        location="Remote",
        employer_id="e1",
    )
    doc_a = {
        "_id": "cand-a",
        "full_name": "Priya Sharma",
        "email": "priya@example.com",
        "gender": "female",
        "date_of_birth": "1996-04-10",
        "skills": ["Python", "SQL"],
        "bio": "Data engineer building reliable ETL pipelines.",
        "location": "Remote",
        "role": "job_seeker",
    }
    doc_b = {
        "_id": "cand-b",
        "full_name": "John Miller",
        "email": "john@example.com",
        "gender": "male",
        "date_of_birth": "1985-11-20",
        "skills": ["Python", "SQL"],
        "bio": "Data engineer building reliable ETL pipelines.",
        "location": "Remote",
        "role": "job_seeker",
    }

    prof_a = talent_api._candidate_profile_from_doc(doc_a)
    prof_b = talent_api._candidate_profile_from_doc(doc_b)
    assert service.candidate_text(prof_a) == service.candidate_text(prof_b)

    results = service.rank_candidates(
        job,
        [prof_a, prof_b],
        job_embedding=[1.0, 0.0],
        candidate_embeddings={"cand-a": [0.9, 0.1], "cand-b": [0.9, 0.1]},
    )
    disparity = abs(results[0].score - results[1].score)
    assert disparity == 0.0


def test_matching_metrics_tracks_cache_latency_and_errors():
    metrics = MatchingMetrics(model_name="BAAI/bge-small-en-v1.5")
    metrics.record_model_load(125.4, "BAAI/bge-small-en-v1.5")
    metrics.record_cache(hits=3, misses=1)
    metrics.record_request(20.0)
    metrics.record_request(40.0, fallback=True)
    metrics.record_request(10.0, error=True)

    snap = metrics.snapshot()
    assert snap["model_loaded"] is True
    assert snap["cache_hit_rate"] == 0.75
    assert snap["total_requests"] == 3
    assert snap["fallback_count"] == 1
    assert snap["error_count"] == 1
    assert snap["error_rate"] == round(1 / 3, 4)


def test_reembedding_triggered_on_model_version_upgrade(monkeypatch):
    fake_collection = MagicMock()
    fake_collection.update_one = AsyncMock()

    mock_encoder = MagicMock()
    mock_encoder.model_name = "BAAI/bge-base-en-v1.5"
    mock_encoder.embed_texts.return_value = [[0.5, 0.5]]

    monkeypatch.setattr(talent_api, "_encoder", mock_encoder)

    stale_doc = {
        "_id": "doc-1",
        "title": "ML Engineer",
        "description": "Train models",
        "semantic_embedding": [0.1, 0.9],
        "semantic_embedding_hash": "old-hash",
        "semantic_embedding_model": "BAAI/bge-small-en-v1.5",
    }

    vectors = asyncio.run(
        talent_api._ensure_embeddings(
            fake_collection,
            [stale_doc],
            lambda doc: f"{doc['title']} {doc['description']}",
        )
    )

    assert vectors["doc-1"] == [0.5, 0.5]
    mock_encoder.embed_texts.assert_called_once()
    fake_collection.update_one.assert_awaited_once()
