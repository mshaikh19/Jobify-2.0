import pytest
from app.schemas.user import TalentMatchResponse
from app.services.talent_matching import (
    TalentMatchingService,
    SemanticTalentMatchingService,
    MatchConfig,
    JobProfile,
    CandidateProfile,
)


def make_job(**overrides):
    defaults = dict(
        job_id="job-1",
        title="Python Backend Engineer",
        description="Build scalable APIs with Python, FastAPI, and PostgreSQL.",
        category="Engineering",
        requirements=["Python", "FastAPI", "SQL", "AWS"],
        location="Remote",
        employer_id="emp-1",
    )
    defaults.update(overrides)
    return JobProfile(**defaults)


def make_candidate(**overrides):
    defaults = dict(
        candidate_id="cand-1",
        full_name="Alice Dev",
        email="alice@example.com",
        skills=["Python", "FastAPI", "PostgreSQL"],
        bio="Experienced backend engineer building APIs.",
        location="Remote",
        role="job_seeker",
    )
    defaults.update(overrides)
    return CandidateProfile(**defaults)


def test_exact_skill_match_scores_high():
    service = TalentMatchingService()
    job = make_job()
    cand = make_candidate(skills=["Python", "FastAPI", "SQL", "AWS"])
    results = service.rank_candidates(job, [cand])
    assert results[0].score >= 70, results[0]


def test_no_skill_match_scores_low():
    service = TalentMatchingService()
    job = make_job(requirements=["Python", "FastAPI", "SQL", "AWS"])
    cand = make_candidate(skills=["Java", "Spring", "Oracle"])
    results = service.rank_candidates(job, [cand])
    assert results[0].score < 60, results[0]


def test_ranking_orders_by_score_desc():
    service = TalentMatchingService()
    job = make_job(requirements=["Python", "AWS"])
    low = make_candidate(candidate_id="low", full_name="Low", skills=["Java"])
    high = make_candidate(candidate_id="high", full_name="High", skills=["Python", "AWS"])
    results = service.rank_candidates(job, [low, high])
    assert results[0].candidate_id == "high"
    assert results[1].candidate_id == "low"
    assert results[0].score >= results[1].score


def test_empty_requirements_returns_zero_skill_component():
    service = TalentMatchingService()
    job = make_job(requirements=[])
    cand = make_candidate(skills=["Python"])
    results = service.rank_candidates(job, [cand])
    assert results[0].breakdown["skill_overlap"] == 0.0


def test_top_k_limits_results():
    service = TalentMatchingService()
    job = make_job(requirements=["Python"])
    cands = [make_candidate(candidate_id=f"c{i}", full_name=f"C{i}", skills=["Python"]) for i in range(5)]
    results = service.rank_candidates(job, cands, top_k=2)
    assert len(results) == 2


def test_min_score_filters_results():
    service = TalentMatchingService()
    job = make_job(requirements=["Python"])
    high = make_candidate(candidate_id="high", skills=["Python"])
    low = make_candidate(candidate_id="low", skills=["Java"])
    results = service.rank_candidates(job, [high, low])
    results = [r for r in results if r.score >= 50]
    ids = {r.candidate_id for r in results}
    assert "high" in ids
    assert "low" not in ids


def test_weights_sum_to_one():
    with pytest.raises(ValueError):
        MatchConfig(skill_overlap_weight=0.5, jaccard_weight=0.5,
                    description_text_weight=0.1, category_weight=0.1,
                    location_weight=0.1)


def test_location_match_boosts_score():
    service = TalentMatchingService()
    job = make_job(location="New York")
    same = make_candidate(candidate_id="same", location="New York", skills=["Python"])
    diff = make_candidate(candidate_id="diff", location="London", skills=["Python"])
    r_same = service.rank_candidates(job, [same])[0]
    r_diff = service.rank_candidates(job, [diff])[0]
    assert r_same.score > r_diff.score


def test_category_match_boosts_score():
    service = TalentMatchingService()
    job = make_job(category="Engineering")
    match = make_candidate(candidate_id="match", skills=["Engineering"], bio="Engineering leader")
    nomatch = make_candidate(candidate_id="nomatch", skills=["Cooking"], bio="Cooking expert")
    r_match = service.rank_candidates(job, [match])[0]
    r_nomatch = service.rank_candidates(job, [nomatch])[0]
    assert r_match.score >= r_nomatch.score


def test_semantic_ranking_surfaces_related_phrasing_without_exact_skill_terms():
    job = make_job(requirements=["Building user interfaces"])
    semantically_related = make_candidate(
        candidate_id="related",
        skills=["Vue.js"],
        profile_text="Frontend developer creating interactive browser applications",
    )
    exact_words_but_unrelated = make_candidate(
        candidate_id="literal",
        skills=["Building user interfaces"],
        profile_text="Maintains building access interfaces for commercial property",
    )
    service = SemanticTalentMatchingService()

    results = service.rank_candidates(
        job,
        [exact_words_but_unrelated, semantically_related],
        job_embedding=[1.0, 0.0],
        candidate_embeddings={
            "related": [0.98, 0.02],
            "literal": [0.1, 0.9],
        },
    )

    assert results[0].candidate_id == "related"
    assert results[0].semantic_similarity > results[1].semantic_similarity
    assert results[0].match_reasons


def test_semantic_similarity_handles_zero_and_mismatched_vectors():
    from app.services.talent_matching import cosine_similarity

    assert cosine_similarity([0.0, 0.0], [1.0, 0.0]) == 0.0
    assert cosine_similarity([1.0], [1.0, 0.0]) == 0.0


def test_candidate_job_recommendations_rank_by_profile_similarity():
    candidate = make_candidate(
        skills=["Vue.js"],
        profile_text="Frontend developer creating interactive browser applications",
    )
    related_job = make_job(
        job_id="related",
        title="Frontend Engineer",
        requirements=["JavaScript"],
    )
    unrelated_job = make_job(
        job_id="unrelated",
        title="Financial Accountant",
        requirements=["Auditing"],
    )
    service = SemanticTalentMatchingService()

    results = service.rank_jobs_for_candidate(
        candidate,
        [unrelated_job, related_job],
        candidate_embedding=[1.0, 0.0],
        job_embeddings={
            "related": [0.98, 0.02],
            "unrelated": [0.0, 1.0],
        },
    )

    assert results[0].job_id == "related"


def test_talent_match_response_does_not_expose_candidate_contact_details():
    response = TalentMatchResponse.model_validate({
        "id": "candidate-1",
        "full_name": "Candidate",
        "role": "job_seeker",
        "score": 72.0,
        "semantic_similarity": 0.8,
        "email": "private@example.com",
        "phone": "555-0100",
        "resume_url": "/private/resume.pdf",
    })

    assert not hasattr(response, "email")
    assert not hasattr(response, "phone")
    assert not hasattr(response, "resume_url")
