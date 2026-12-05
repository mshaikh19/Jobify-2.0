"""Pure Python talent-matching algorithm for Jobify 2.0.

Ranks a pool of job seekers against a job posting by combining multiple
signals:

1. Skill overlap between candidate skills and job requirements (weighted by
   Jaccard similarity and by how many requirements are covered).
2. Text overlap between job description/title/category and candidate bio.
3. Category match (bonus when category overlaps).
4. Experience/location signal inferred from location similarity.

All weights are configurable constants. The implementation has no external
dependencies beyond the Python standard library so it is easy to unit test
and to swap in for an AI/ML model later.
"""

from __future__ import annotations

import re
<<<<<<< HEAD
import threading
import time
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Sequence


DEFAULT_EMBEDDING_MODEL = "BAAI/bge-small-en-v1.5"

_SKILL_ALIASES: Dict[str, str] = {
    "js": "javascript",
    "ts": "typescript",
    "py": "python",
    "postgres": "postgresql",
    "k8s": "kubernetes",
    "node": "node.js",
    "nodejs": "node.js",
    "reactjs": "react",
    "vuejs": "vue.js",
    "vue": "vue.js",
    "nextjs": "next.js",
    "aws": "amazon web services",
    "gcp": "google cloud",
    "ml": "machine learning",
    "ai": "artificial intelligence",
}

_TRANSFERABLE_GROUPS: List[set[str]] = [
    {"react", "vue.js", "angular", "next.js", "svelte", "typescript", "javascript"},
    {"postgresql", "mysql", "sql", "sqlite", "mongodb", "redis"},
    {"amazon web services", "google cloud", "azure", "docker", "kubernetes", "terraform"},
    {"fastapi", "django", "flask", "express", "spring boot", "node.js"},
    {"pytorch", "tensorflow", "scikit-learn", "pandas", "numpy", "machine learning"},
    {"python", "go", "java", "c#", "rust"},
]


def normalize_skill(skill: str) -> str:
    """Normalize a skill string and resolve common aliases."""
    norm = _normalize(skill)
    return _SKILL_ALIASES.get(norm, norm)


class MatchingMetrics:
    """Thread-safe in-memory observability for semantic matching."""

    def __init__(self, model_name: str = DEFAULT_EMBEDDING_MODEL) -> None:
        self._lock = threading.Lock()
        self.model_name = model_name
        self.model_loaded = False
        self.model_load_ms: Optional[float] = None
        self.total_requests = 0
        self.error_count = 0
        self.fallback_count = 0
        self.cache_hits = 0
        self.cache_misses = 0
        self._total_latency_ms = 0.0
        self.last_latency_ms: Optional[float] = None

    def record_model_load(self, duration_ms: float, model_name: str) -> None:
        with self._lock:
            self.model_loaded = True
            self.model_load_ms = round(duration_ms, 2)
            self.model_name = model_name

    def record_cache(self, hits: int, misses: int) -> None:
        with self._lock:
            self.cache_hits += hits
            self.cache_misses += misses

    def record_request(self, latency_ms: float, *, error: bool = False, fallback: bool = False) -> None:
        with self._lock:
            self.total_requests += 1
            self._total_latency_ms += latency_ms
            self.last_latency_ms = round(latency_ms, 2)
            if error:
                self.error_count += 1
            if fallback:
                self.fallback_count += 1

    def snapshot(self) -> Dict[str, Any]:
        with self._lock:
            total_cache = self.cache_hits + self.cache_misses
            return {
                "model_name": self.model_name,
                "model_loaded": self.model_loaded,
                "model_load_ms": self.model_load_ms,
                "total_requests": self.total_requests,
                "error_count": self.error_count,
                "error_rate": round(self.error_count / self.total_requests, 4) if self.total_requests else 0.0,
                "fallback_count": self.fallback_count,
                "cache_hits": self.cache_hits,
                "cache_misses": self.cache_misses,
                "cache_hit_rate": round(self.cache_hits / total_cache, 4) if total_cache else 0.0,
                "avg_latency_ms": round(self._total_latency_ms / self.total_requests, 2) if self.total_requests else 0.0,
                "last_latency_ms": self.last_latency_ms,
            }


class FastEmbedEncoder:
    """Loads a local FastEmbed model only when semantic matching is first used."""

    def __init__(self, model_name: Optional[str] = None, metrics: Optional[MatchingMetrics] = None) -> None:
        import os

        self.model_name = model_name or os.getenv(
            "JOBIFY_EMBEDDING_MODEL", DEFAULT_EMBEDDING_MODEL
        )
        self._model = None
        self._lock = threading.Lock()
        self.metrics = metrics

    def embed_texts(self, texts: Sequence[str]) -> List[List[float]]:
        if not texts:
            return []

        with self._lock:
            if self._model is None:
                started = time.perf_counter()
                from fastembed import TextEmbedding

                self._model = TextEmbedding(model_name=self.model_name)
                if self.metrics is not None:
                    self.metrics.record_model_load(
                        (time.perf_counter() - started) * 1000, self.model_name
                    )
            embeddings = self._model.embed(list(texts))
            return [[float(value) for value in vector] for vector in embeddings]
=======
from dataclasses import dataclass, field
from typing import Iterable, List, Optional, Sequence
>>>>>>> origin/main


def _normalize(text: str) -> str:
    """Lowercase and strip non-word characters for comparison."""
    text = text.lower()
    text = re.sub(r"[^a-z0-9+\s#.-]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def _tokenize(text: str) -> List[str]:
    return [t for t in _normalize(text).split(" ") if t]


def _dedupe(values: Iterable[str]) -> List[str]:
    seen = set()
    result: List[str] = []
    for value in values:
        if value not in seen:
            seen.add(value)
            result.append(value)
    return result


# Structured requisition skills are additive signals on top of the calibrated
# legacy weights, so existing jobs (without structured fields) score unchanged.
MUST_HAVE_BONUS = 12.0
NICE_TO_HAVE_BONUS = 5.0
EXPERIENCE_BONUS = 8.0
SENIORITY_BONUS = 5.0
ARRANGEMENT_BONUS = 3.0

SENIORITY_YEARS = {
    "intern": (0, 1),
    "entry level": (0, 2),
    "mid level": (2, 6),
    "senior": (5, 10),
    "lead": (7, 14),
    "principal": (9, 30),
    "executive": (12, 60),
}


@dataclass
class MatchResult:
    candidate_id: str
    score: float  # 0.0 to 100.0
    breakdown: dict[str, float]
    matched_skills: List[str]
    matched_requirements: List[str]
    semantic_similarity: float = 0.0
    match_reasons: List[str] = field(default_factory=list)
    evidence: List[dict[str, str]] = field(default_factory=list)
    transferable_skills: List[str] = field(default_factory=list)
    uncertainty_note: Optional[str] = None
    matching_mode: str = "semantic"
    model_version: Optional[str] = None


@dataclass
class JobProfile:
    job_id: str
    title: str
    description: str
    category: str
    requirements: Sequence[str]
    location: str
    employer_id: str
<<<<<<< HEAD
    search_query: Optional[str] = None
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
=======
    # Structured requisition signals collected by the recruiter form.
    must_have_skills: Sequence[str] = field(default_factory=tuple)
    nice_to_have_skills: Sequence[str] = field(default_factory=tuple)
    seniority: str = ""
    min_experience_years: Optional[int] = None
    max_experience_years: Optional[int] = None
    work_arrangement: str = ""
>>>>>>> origin/main


@dataclass
class CandidateProfile:
    candidate_id: str
    full_name: str
    email: str
    skills: Sequence[str]
    bio: Optional[str]
    location: str
    role: str
<<<<<<< HEAD
    profile_text: Optional[str] = None
    seniority: Optional[str] = None
    work_arrangement: Optional[str] = None
    headline: Optional[str] = None
    experience: Optional[str] = None


@dataclass
class JobMatchResult:
    job_id: str
    score: float
    semantic_similarity: float
    matched_skills: List[str]
    matched_requirements: List[str]
    match_reasons: List[str]
    evidence: List[dict[str, str]] = field(default_factory=list)
    transferable_skills: List[str] = field(default_factory=list)
    uncertainty_note: Optional[str] = None
    matching_mode: str = "semantic"
    model_version: Optional[str] = None
=======
    years_experience: Optional[int] = None
    headline: str = ""
    current_job_title: str = ""
>>>>>>> origin/main


@dataclass
class MatchConfig:
    skill_overlap_weight: float = 0.45      # fraction of requirements covered
    jaccard_weight: float = 0.15            # skill set Jaccard similarity
    description_text_weight: float = 0.20   # job text vs candidate bio overlap
    category_weight: float = 0.10           # category match bonus
    location_weight: float = 0.10           # location overlap bonus

    def __post_init__(self) -> None:
        total = (
            self.skill_overlap_weight
            + self.jaccard_weight
            + self.description_text_weight
            + self.category_weight
            + self.location_weight
        )
        if abs(total - 1.0) > 1e-6:
            raise ValueError(f"MatchConfig weights must sum to 1.0, got {total}")


class TalentMatchingService:
    """Ranks candidates against jobs using a deterministic scoring algorithm."""

    def __init__(self, config: Optional[MatchConfig] = None) -> None:
        self.config = config or MatchConfig()

    def _skills_coverage_score(
        self, requirements: Sequence[str], skills: Sequence[str]
    ) -> tuple[float, List[str], List[str]]:
        """Compute skill coverage and matched skills/requirements."""
        req_tokens = [normalize_skill(r) for r in requirements if r]
        skill_tokens = [normalize_skill(s) for s in skills if s]

        req_set = set(req_tokens)
        skill_set = set(skill_tokens)

        if not req_set:
            return 0.0, [], []

        # Matched skills: candidate skills that appear (as a substring) in any
        # requirement token.
        matched_skills: List[str] = []
        matched_requirements: List[str] = []
        for skill in skills:
            s_norm = normalize_skill(skill)
            if not s_norm:
                continue
            for req in requirements:
                if not req:
                    continue
                r_norm = normalize_skill(req)
                if s_norm in r_norm or r_norm in s_norm:
                    matched_skills.append(skill)
                    matched_requirements.append(req)
                    break

        # Deduplicate preserving order.
        seen_skills = set()
        dedup_skills = []
        for s in matched_skills:
            if s not in seen_skills:
                seen_skills.add(s)
                dedup_skills.append(s)

        seen_reqs = set()
        dedup_reqs = []
        for r in matched_requirements:
            if r not in seen_reqs:
                seen_reqs.add(r)
                dedup_reqs.append(r)

        # Coverage = fraction of requirement tokens matched.
        coverage = len(set(r for r in req_set if any(r in s or s in r for s in skill_set))) / len(req_set)
        return coverage, dedup_skills, dedup_reqs

    def _jaccard_similarity(
        self, requirements: Sequence[str], skills: Sequence[str]
    ) -> float:
        req_set = set(_normalize(r) for r in requirements if r)
        skill_set = set(_normalize(s) for s in skills if s)
        if not req_set or not skill_set:
            return 0.0
        intersection = len(req_set & skill_set)
        union = len(req_set | skill_set)
        return intersection / union if union else 0.0

    def _text_overlap_score(
        self, job_text: str, candidate_text: str
    ) -> float:
        job_tokens = set(_tokenize(job_text))
        cand_tokens = set(_tokenize(candidate_text))
        if not job_tokens or not cand_tokens:
            return 0.0
        intersection = len(job_tokens & cand_tokens)
        union = len(job_tokens | cand_tokens)
        return intersection / union if union else 0.0

    def _category_match_score(
        self, job_category: str, candidate: CandidateProfile
    ) -> float:
        if not job_category:
            return 0.0
        category_norm = _normalize(job_category)
        signals = [
            candidate.full_name,
            candidate.bio or "",
            candidate.role,
            *candidate.skills,
        ]
        return 1.0 if any(category_norm in _normalize(sig) for sig in signals) else 0.0

    def _location_match_score(
        self, job_location: str, candidate_location: str
    ) -> float:
        if not job_location or not candidate_location:
            return 0.0
        j_loc = _normalize(job_location)
        c_loc = _normalize(candidate_location)
        if j_loc == c_loc:
            return 1.0
        # Partial match: city/region contained in one another.
        if j_loc in c_loc or c_loc in j_loc:
            return 0.6
        return 0.0

    def _experience_match_score(
        self, job: JobProfile, candidate: CandidateProfile
    ) -> float:
        """How well candidate years fit the requisition's experience range."""
        if candidate.years_experience is None:
            return 0.0
        if job.min_experience_years is None and job.max_experience_years is None:
            return 0.0
        years = candidate.years_experience
        if job.min_experience_years is not None and years < job.min_experience_years:
            return 0.0
        if job.max_experience_years is not None and years > job.max_experience_years:
            # Overqualified candidates stay relevant but score below in-range ones.
            return 0.4
        return 1.0

    def _seniority_match_score(
        self, job: JobProfile, candidate: CandidateProfile
    ) -> float:
        """Match stated seniority against candidate years or title signals."""
        if not job.seniority:
            return 0.0
        seniority = _normalize(job.seniority)
        text_signals = _normalize(
            " ".join([candidate.headline, candidate.current_job_title, candidate.bio or ""])
        )
        for level in SENIORITY_YEARS:
            if level in text_signals:
                return 1.0 if level == seniority else 0.0

        if candidate.years_experience is not None and seniority in SENIORITY_YEARS:
            low, high = SENIORITY_YEARS[seniority]
            if low <= candidate.years_experience <= high:
                return 1.0
            # One band away still carries partial signal.
            distance = min(
                abs(candidate.years_experience - low),
                abs(candidate.years_experience - high),
            )
            return 0.5 if distance <= 2 else 0.0
        return 0.0

    def _arrangement_match_score(
        self, job: JobProfile, candidate: CandidateProfile
    ) -> float:
        """Reward candidates whose location fits the work arrangement."""
        arrangement = _normalize(job.work_arrangement)
        candidate_location = _normalize(candidate.location)
        if not arrangement or not candidate_location:
            return 0.0
        if arrangement == "remote":
            return 1.0 if "remote" in candidate_location else 0.0
        if arrangement in ("on-site", "onsite"):
            return 1.0 if self._location_match_score(job.location, candidate.location) >= 0.6 else 0.0
        if arrangement == "hybrid":
            return 1.0 if self._location_match_score(job.location, candidate.location) >= 0.6 else 0.0
        return 0.0

    def rank_candidates(
        self,
        job: JobProfile,
        candidates: Sequence[CandidateProfile],
        top_k: Optional[int] = None,
    ) -> List[MatchResult]:
        """Rank candidates against a job.

        Returns results sorted by descending score. If top_k is provided, only
        the top_k candidates are returned.
        """
        results: List[MatchResult] = []

        job_text = f"{job.title} {job.description} {job.category} {' '.join(job.requirements)}"

        for cand in candidates:
            coverage, matched_skills, matched_requirements = self._skills_coverage_score(
                job.requirements, cand.skills
            )
            must_coverage, must_matched, _ = self._skills_coverage_score(
                job.must_have_skills, cand.skills
            )
            nice_coverage, nice_matched, _ = self._skills_coverage_score(
                job.nice_to_have_skills, cand.skills
            )
            jaccard = self._jaccard_similarity(job.requirements, cand.skills)
            text_score = self._text_overlap_score(job_text, cand.bio or "")
            category_score = self._category_match_score(job.category, cand)
            location_score = self._location_match_score(job.location, cand.location)
            experience_score = self._experience_match_score(job, cand)
            seniority_score = self._seniority_match_score(job, cand)
            arrangement_score = self._arrangement_match_score(job, cand)

            must_bonus = must_coverage * MUST_HAVE_BONUS
            nice_bonus = nice_coverage * NICE_TO_HAVE_BONUS
            experience_bonus = experience_score * EXPERIENCE_BONUS
            seniority_bonus = seniority_score * SENIORITY_BONUS
            arrangement_bonus = arrangement_score * ARRANGEMENT_BONUS
            score = (
                coverage * 100 * self.config.skill_overlap_weight
                + jaccard * 100 * self.config.jaccard_weight
                + text_score * 100 * self.config.description_text_weight
                + category_score * 100 * self.config.category_weight
                + location_score * 100 * self.config.location_weight
                + must_bonus
                + nice_bonus
                + experience_bonus
                + seniority_bonus
                + arrangement_bonus
            )
            score = round(min(max(score, 0.0), 100.0), 2)

            results.append(
                MatchResult(
                    candidate_id=cand.candidate_id,
                    score=score,
                    breakdown={
                        "skill_overlap": round(coverage * 100 * self.config.skill_overlap_weight, 2),
                        "jaccard": round(jaccard * 100 * self.config.jaccard_weight, 2),
                        "description_text": round(text_score * 100 * self.config.description_text_weight, 2),
                        "category": round(category_score * 100 * self.config.category_weight, 2),
                        "location": round(location_score * 100 * self.config.location_weight, 2),
                        "must_have": round(must_bonus, 2),
                        "nice_to_have": round(nice_bonus, 2),
                        "experience": round(experience_bonus, 2),
                        "seniority": round(seniority_bonus, 2),
                        "work_arrangement": round(arrangement_bonus, 2),
                    },
                    matched_skills=_dedupe([*matched_skills, *must_matched, *nice_matched]),
                    matched_requirements=matched_requirements,
                )
            )

        results.sort(key=lambda r: r.score, reverse=True)

        if top_k is not None:
            results = results[:top_k]

        return results


def cosine_similarity(left: Sequence[float], right: Sequence[float]) -> float:
    if not left or len(left) != len(right):
        return 0.0
    dot_product = sum(a * b for a, b in zip(left, right))
    left_norm = sum(value * value for value in left) ** 0.5
    right_norm = sum(value * value for value in right) ** 0.5
    if left_norm == 0 or right_norm == 0:
        return 0.0
    return max(0.0, min(1.0, dot_product / (left_norm * right_norm)))


def _find_transferable_skills(
    requirements: Sequence[str],
    skills: Sequence[str],
    matched_requirements: Sequence[str],
) -> List[str]:
    """Identify candidate skills that are adjacent/transferable to unmet requirements."""
    matched_req_norm = {normalize_skill(req) for req in matched_requirements}
    transferable: List[str] = []
    seen: set[str] = set()

    for req in requirements:
        r_norm = normalize_skill(req)
        if not r_norm or r_norm in matched_req_norm:
            continue
        req_groups = [group for group in _TRANSFERABLE_GROUPS if r_norm in group]
        if not req_groups:
            continue
        for skill in skills:
            s_norm = normalize_skill(skill)
            if not s_norm or s_norm == r_norm:
                continue
            if any(s_norm in group for group in req_groups):
                label = f"{skill} (transferable to {req})"
                if label not in seen:
                    seen.add(label)
                    transferable.append(label)
    return transferable


def _build_evidence_and_uncertainty(
    candidate: CandidateProfile,
    matched_skills: Sequence[str],
    transferable_skills: Sequence[str],
    semantic_score: float,
    matching_mode: str,
) -> tuple[List[dict[str, str]], str]:
    """Build source-linked evidence items and a clear uncertainty/limitation note."""
    evidence: List[dict[str, str]] = []
    if matched_skills:
        evidence.append({
            "source": "skills",
            "label": "Listed skills overlap",
            "detail": ", ".join(matched_skills[:5]),
        })
    if transferable_skills:
        evidence.append({
            "source": "skills",
            "label": "Transferable skills",
            "detail": "; ".join(transferable_skills[:3]),
        })
    context_text = (candidate.headline or candidate.bio or candidate.experience or "").strip()
    if context_text and (semantic_score > 0 or matching_mode == "lexical_fallback"):
        snippet = context_text[:140] + ("..." if len(context_text) > 140 else "")
        source_field = "headline" if candidate.headline else ("bio" if candidate.bio else "experience")
        evidence.append({
            "source": source_field,
            "label": "Profile context",
            "detail": snippet,
        })

    profile_len = len((candidate.profile_text or candidate.bio or "").strip())
    if matching_mode == "lexical_fallback":
        uncertainty_note = (
            "Semantic model unavailable; ranked using deterministic keyword/skill fallback. "
            "Review profile directly before making decisions."
        )
    elif profile_len < 60 or not candidate.skills:
        uncertainty_note = (
            "Limited profile detail provided; score is a rough ranking signal, not a hiring decision."
        )
    else:
        uncertainty_note = (
            "Decision-support ranking signal only — review full profile and qualifications directly."
        )
    return evidence, uncertainty_note


class SemanticTalentMatchingService:
    """Ranks profiles using embedding similarity plus explicit skill coverage."""

    SEMANTIC_WEIGHT = 0.85
    SKILL_COVERAGE_WEIGHT = 0.15

    def __init__(
        self,
        embedder: Optional[Callable[[Sequence[str]], List[List[float]]]] = None,
        model_version: str = DEFAULT_EMBEDDING_MODEL,
    ) -> None:
        self.embedder = embedder
        self.model_version = model_version
        self._lexical_matcher = TalentMatchingService()

    @staticmethod
    def job_text(job: JobProfile) -> str:
        parts = [
            job.title,
            job.description,
            job.category,
            " ".join(job.requirements),
            f"Seniority: {job.seniority}" if job.seniority else "",
            f"Work arrangement: {job.work_arrangement}" if job.work_arrangement else "",
            job.search_query or "",
        ]
        return "\n".join(part.strip() for part in parts if part and part.strip())[:16000]

    @staticmethod
    def candidate_text(candidate: CandidateProfile) -> str:
        text = candidate.profile_text or "\n".join(
            part.strip()
            for part in [
                candidate.headline or "",
                candidate.bio or "",
                candidate.experience or "",
                " ".join(candidate.skills),
            ]
            if part and part.strip()
        )
        return text[:12000]

    def rank_candidates(
        self,
        job: JobProfile,
        candidates: Sequence[CandidateProfile],
        job_embedding: Sequence[float],
        candidate_embeddings: dict[str, Sequence[float]],
        top_k: Optional[int] = None,
    ) -> List[MatchResult]:
        results = []
        for candidate in candidates:
            semantic_score = cosine_similarity(
                job_embedding, candidate_embeddings.get(candidate.candidate_id, [])
            )
            coverage, matched_skills, matched_requirements = (
                self._lexical_matcher._skills_coverage_score(
                    job.requirements, candidate.skills
                )
            )
            transferable_skills = _find_transferable_skills(
                job.requirements, candidate.skills, matched_requirements
            )
            score = (
                semantic_score * self.SEMANTIC_WEIGHT
                + coverage * self.SKILL_COVERAGE_WEIGHT
            ) * 100
            reasons = []
            if matched_skills:
                reasons.append(
                    "Listed skills match: " + ", ".join(matched_skills[:4])
                )
            if transferable_skills:
                reasons.append(
                    "Transferable skills: " + "; ".join(transferable_skills[:2])
                )
            if semantic_score > 0:
                reasons.append(
                    "Profile content is semantically similar to the role description."
                )
            evidence, uncertainty_note = _build_evidence_and_uncertainty(
                candidate, matched_skills, transferable_skills, semantic_score, "semantic"
            )

            results.append(
                MatchResult(
                    candidate_id=candidate.candidate_id,
                    score=round(score, 2),
                    breakdown={
                        "semantic_similarity": round(semantic_score * 100, 2),
                        "listed_skill_coverage": round(coverage * 100, 2),
                    },
                    matched_skills=matched_skills,
                    matched_requirements=matched_requirements,
                    semantic_similarity=round(semantic_score, 4),
                    match_reasons=reasons,
                    evidence=evidence,
                    transferable_skills=transferable_skills,
                    uncertainty_note=uncertainty_note,
                    matching_mode="semantic",
                    model_version=self.model_version,
                )
            )

        results.sort(key=lambda result: (-result.score, result.candidate_id))
        return results[:top_k] if top_k is not None else results

    def rank_jobs_for_candidate(
        self,
        candidate: CandidateProfile,
        jobs: Sequence[JobProfile],
        candidate_embedding: Sequence[float],
        job_embeddings: dict[str, Sequence[float]],
        top_k: Optional[int] = None,
    ) -> List[JobMatchResult]:
        results = []
        for job in jobs:
            semantic_score = cosine_similarity(
                candidate_embedding, job_embeddings.get(job.job_id, [])
            )
            coverage, matched_skills, matched_requirements = (
                self._lexical_matcher._skills_coverage_score(
                    job.requirements, candidate.skills
                )
            )
            transferable_skills = _find_transferable_skills(
                job.requirements, candidate.skills, matched_requirements
            )
            score = (
                semantic_score * self.SEMANTIC_WEIGHT
                + coverage * self.SKILL_COVERAGE_WEIGHT
            ) * 100
            reasons = []
            if matched_skills:
                reasons.append(
                    "Your listed skills match: " + ", ".join(matched_skills[:4])
                )
            if transferable_skills:
                reasons.append(
                    "Transferable skills: " + "; ".join(transferable_skills[:2])
                )
            if semantic_score > 0:
                reasons.append(
                    "Your profile is semantically similar to this role's description."
                )
            evidence, uncertainty_note = _build_evidence_and_uncertainty(
                candidate, matched_skills, transferable_skills, semantic_score, "semantic"
            )
            results.append(
                JobMatchResult(
                    job_id=job.job_id,
                    score=round(score, 2),
                    semantic_similarity=round(semantic_score, 4),
                    matched_skills=matched_skills,
                    matched_requirements=matched_requirements,
                    match_reasons=reasons,
                    evidence=evidence,
                    transferable_skills=transferable_skills,
                    uncertainty_note=uncertainty_note,
                    matching_mode="semantic",
                    model_version=self.model_version,
                )
            )

        results.sort(key=lambda result: (-result.score, result.job_id))
        return results[:top_k] if top_k is not None else results

    def rank_candidates_lexical_fallback(
        self,
        job: JobProfile,
        candidates: Sequence[CandidateProfile],
        top_k: Optional[int] = None,
    ) -> List[MatchResult]:
        """Deterministic non-AI fallback when the embedding model is unavailable."""
        lexical_results = self._lexical_matcher.rank_candidates(job, candidates)
        cand_map = {c.candidate_id: c for c in candidates}
        enriched: List[MatchResult] = []
        for res in lexical_results:
            cand = cand_map.get(res.candidate_id)
            if not cand:
                continue
            transferable = _find_transferable_skills(
                job.requirements, cand.skills, res.matched_requirements
            )
            reasons = []
            if res.matched_skills:
                reasons.append("Listed skills match: " + ", ".join(res.matched_skills[:4]))
            if transferable:
                reasons.append("Transferable skills: " + "; ".join(transferable[:2]))
            reasons.append("Ranked via deterministic keyword/skill fallback.")
            evidence, uncertainty_note = _build_evidence_and_uncertainty(
                cand, res.matched_skills, transferable, 0.0, "lexical_fallback"
            )
            enriched.append(
                MatchResult(
                    candidate_id=res.candidate_id,
                    score=res.score,
                    breakdown=res.breakdown,
                    matched_skills=res.matched_skills,
                    matched_requirements=res.matched_requirements,
                    semantic_similarity=0.0,
                    match_reasons=reasons,
                    evidence=evidence,
                    transferable_skills=transferable,
                    uncertainty_note=uncertainty_note,
                    matching_mode="lexical_fallback",
                    model_version="lexical-fallback-v1",
                )
            )
        return enriched[:top_k] if top_k is not None else enriched

    def rank_jobs_lexical_fallback(
        self,
        candidate: CandidateProfile,
        jobs: Sequence[JobProfile],
        top_k: Optional[int] = None,
    ) -> List[JobMatchResult]:
        """Deterministic non-AI job recommendation fallback."""
        results: List[JobMatchResult] = []
        for job in jobs:
            lexical_res = self._lexical_matcher.rank_candidates(job, [candidate])[0]
            transferable = _find_transferable_skills(
                job.requirements, candidate.skills, lexical_res.matched_requirements
            )
            reasons = []
            if lexical_res.matched_skills:
                reasons.append(
                    "Your listed skills match: " + ", ".join(lexical_res.matched_skills[:4])
                )
            if transferable:
                reasons.append("Transferable skills: " + "; ".join(transferable[:2]))
            reasons.append("Ranked via deterministic keyword/skill fallback.")
            evidence, uncertainty_note = _build_evidence_and_uncertainty(
                candidate, lexical_res.matched_skills, transferable, 0.0, "lexical_fallback"
            )
            results.append(
                JobMatchResult(
                    job_id=job.job_id,
                    score=lexical_res.score,
                    semantic_similarity=0.0,
                    matched_skills=lexical_res.matched_skills,
                    matched_requirements=lexical_res.matched_requirements,
                    match_reasons=reasons,
                    evidence=evidence,
                    transferable_skills=transferable,
                    uncertainty_note=uncertainty_note,
                    matching_mode="lexical_fallback",
                    model_version="lexical-fallback-v1",
                )
            )
        results.sort(key=lambda result: (-result.score, result.job_id))
        return results[:top_k] if top_k is not None else results


async def query_vector_index(
    collection,
    query_vector: Sequence[float],
    *,
    index_name: Optional[str],
    filter_query: dict,
    projection: dict,
    limit: int,
    num_candidates: int = 200,
) -> Optional[List[dict]]:
    """Query MongoDB $vectorSearch when configured; return None if unavailable."""
    if not index_name or not query_vector:
        return None
    pipeline = [
        {
            "$vectorSearch": {
                "index": index_name,
                "path": "semantic_embedding",
                "queryVector": list(query_vector),
                "numCandidates": max(num_candidates, limit),
                "limit": limit,
                "filter": filter_query,
            }
        },
        {"$project": projection},
    ]
    try:
        cursor = collection.aggregate(pipeline)
        return [doc async for doc in cursor]
    except Exception:
        # Atlas Vector Search may not be enabled on local/standard MongoDB; fall back to in-process scoring.
        return None
