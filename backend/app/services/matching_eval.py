"""Evaluation and fairness checks for talent matching algorithms."""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Sequence

from app.services.talent_matching import (
    CandidateProfile,
    JobProfile,
    SemanticTalentMatchingService,
    TalentMatchingService,
)


def dcg_at_k(relevances: Sequence[int], k: int) -> float:
    score = 0.0
    for idx, rel in enumerate(relevances[:k]):
        score += (2**rel - 1) / math.log2(idx + 2)
    return score


def ndcg_at_k(ranked_ids: Sequence[str], relevance_map: Dict[str, int], k: int = 5) -> float:
    actual = [relevance_map.get(item_id, 0) for item_id in ranked_ids[:k]]
    ideal = sorted(relevance_map.values(), reverse=True)[:k]
    ideal_dcg = dcg_at_k(ideal, k)
    if ideal_dcg == 0:
        return 0.0
    return round(dcg_at_k(actual, k) / ideal_dcg, 4)


def mean_reciprocal_rank(ranked_ids: Sequence[str], relevance_map: Dict[str, int]) -> float:
    for idx, item_id in enumerate(ranked_ids, start=1):
        if relevance_map.get(item_id, 0) > 0:
            return round(1.0 / idx, 4)
    return 0.0


def precision_at_k(ranked_ids: Sequence[str], relevance_map: Dict[str, int], k: int = 3) -> float:
    top = ranked_ids[:k]
    if not top:
        return 0.0
    hits = sum(1 for item_id in top if relevance_map.get(item_id, 0) > 0)
    return round(hits / len(top), 4)


@dataclass
class RelevanceCase:
    name: str
    job: JobProfile
    candidates: List[CandidateProfile]
    relevance: Dict[str, int]  # candidate_id -> 0 (irrelevant), 1 (partial), 2 (strong)
    job_embedding: List[float]
    candidate_embeddings: Dict[str, List[float]]


def compare_lexical_vs_semantic(
    cases: Sequence[RelevanceCase],
    k: int = 3,
) -> Dict[str, Dict[str, float]]:
    """Evaluate lexical baseline vs semantic matching across a relevance benchmark."""
    lexical = TalentMatchingService()
    semantic = SemanticTalentMatchingService()

    lex_ndcg, lex_mrr, lex_p = [], [], []
    sem_ndcg, sem_mrr, sem_p = [], [], []

    for case in cases:
        lex_ids = [r.candidate_id for r in lexical.rank_candidates(case.job, case.candidates)]
        sem_ids = [
            r.candidate_id
            for r in semantic.rank_candidates(
                case.job, case.candidates, case.job_embedding, case.candidate_embeddings
            )
        ]

        lex_ndcg.append(ndcg_at_k(lex_ids, case.relevance, k))
        lex_mrr.append(mean_reciprocal_rank(lex_ids, case.relevance))
        lex_p.append(precision_at_k(lex_ids, case.relevance, k))

        sem_ndcg.append(ndcg_at_k(sem_ids, case.relevance, k))
        sem_mrr.append(mean_reciprocal_rank(sem_ids, case.relevance))
        sem_p.append(precision_at_k(sem_ids, case.relevance, k))

    n = max(len(cases), 1)
    return {
        "lexical_baseline": {
            f"ndcg@{k}": round(sum(lex_ndcg) / n, 4),
            "mrr": round(sum(lex_mrr) / n, 4),
            f"precision@{k}": round(sum(lex_p) / n, 4),
        },
        "semantic_hybrid": {
            f"ndcg@{k}": round(sum(sem_ndcg) / n, 4),
            "mrr": round(sum(sem_mrr) / n, 4),
            f"precision@{k}": round(sum(sem_p) / n, 4),
        },
    }
