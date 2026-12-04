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
from dataclasses import dataclass, field
from typing import Iterable, List, Optional, Sequence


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


@dataclass
class JobProfile:
    job_id: str
    title: str
    description: str
    category: str
    requirements: Sequence[str]
    location: str
    employer_id: str
    # Structured requisition signals collected by the recruiter form.
    must_have_skills: Sequence[str] = field(default_factory=tuple)
    nice_to_have_skills: Sequence[str] = field(default_factory=tuple)
    seniority: str = ""
    min_experience_years: Optional[int] = None
    max_experience_years: Optional[int] = None
    work_arrangement: str = ""


@dataclass
class CandidateProfile:
    candidate_id: str
    full_name: str
    email: str
    skills: Sequence[str]
    bio: Optional[str]
    location: str
    role: str
    years_experience: Optional[int] = None
    headline: str = ""
    current_job_title: str = ""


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
        req_tokens = [_normalize(r) for r in requirements if r]
        skill_tokens = [_normalize(s) for s in skills if s]

        req_set = set(req_tokens)
        skill_set = set(skill_tokens)

        if not req_set:
            return 0.0, [], []

        # Matched skills: candidate skills that appear (as a substring) in any
        # requirement token.
        matched_skills: List[str] = []
        matched_requirements: List[str] = []
        for skill in skills:
            s_norm = _normalize(skill)
            if not s_norm:
                continue
            for req in requirements:
                if not req:
                    continue
                if s_norm in _normalize(req) or _normalize(req) in s_norm:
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
