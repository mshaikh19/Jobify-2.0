"""Seed demo job seekers that are perfect matches for the
'Senior Python & FastAPI Engineer' requisition, and make their
profiles discoverable by employers (visible in the Talent Pool).

Run from the backend directory:  python scripts/seed_talent_candidates.py
"""

import asyncio
from datetime import datetime, timezone
from typing import Any, Dict, List

from dotenv import load_dotenv

load_dotenv(".env")

from app.core.database import db
from app.core.security import get_password_hash
from app.api.v1.talent import (
    _candidate_profile_from_doc,
    _embedding_fingerprint,
    _job_profile_from_doc,
    _matcher,
)
from app.services.talent_matching import FastEmbedEncoder

DEMO_PASSWORD = "Password123!"

# Skills deliberately contain the job's must-have skills
# (Python, FastAPI, PostgreSQL, Docker) plus nice-to-have ones.
CANDIDATES: List[Dict[str, Any]] = [
    {
        "email": "ananya.rao@demo.jobify.dev",
        "full_name": "Ananya Rao",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Kubernetes", "AWS", "SQL"],
        "headline": "Senior Python Engineer",
        "current_job_title": "Backend Engineer",
        "experience": "6 years",
        "location": "Ahmedabad, Gujarat",
        "bio": "Built FastAPI microservices with PostgreSQL and Docker; led migration to Kubernetes on AWS.",
    },
    {
        "email": "rohan.iyer@demo.jobify.dev",
        "full_name": "Rohan Iyer",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Git", "CI/CD"],
        "headline": "Python & FastAPI Developer",
        "current_job_title": "Software Engineer",
        "experience": "5 years",
        "location": "Surat, Gujarat",
        "bio": "Python and FastAPI developer with strong PostgreSQL and Docker practice.",
    },
    {
        "email": "meera.nair@demo.jobify.dev",
        "full_name": "Meera Nair",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "MongoDB", "Redis"],
        "headline": "Backend Engineer (Python/FastAPI)",
        "current_job_title": "Backend Engineer",
        "experience": "4 years",
        "location": "Vadodara, Gujarat",
        "bio": "FastAPI and PostgreSQL engineer with Docker and Redis experience.",
    },
    {
        "email": "kabir.patel@demo.jobify.dev",
        "full_name": "Kabir Patel",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "pytest", "Linux"],
        "headline": "Python Developer",
        "current_job_title": "Software Engineer",
        "experience": "3 years",
        "location": "Gandhinagar, Gujarat",
        "bio": "Python and FastAPI developer with PostgreSQL, Docker, and Linux expertise.",
    },
    {
        "email": "vikram.singh@demo.jobify.dev",
        "full_name": "Vikram Singh",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "Kubernetes", "AWS", "Terraform"],
        "headline": "Cloud Backend Engineer",
        "current_job_title": "Platform Engineer",
        "experience": "7 years",
        "location": "Ahmedabad, Gujarat",
        "bio": "Senior engineer with Python, FastAPI, PostgreSQL, Docker, Kubernetes, and AWS experience.",
    },
    {
        "email": "siddharth.verma@demo.jobify.dev",
        "full_name": "Siddharth Verma",
        "skills": ["Python", "FastAPI", "PostgreSQL", "Docker", "SQL"],
        "headline": "Python & FastAPI Specialist",
        "current_job_title": "Backend Developer",
        "experience": "4 years",
        "location": "Vadodara, Gujarat",
        "bio": "Experienced with Python, FastAPI, PostgreSQL, Docker, and SQL.",
    },
]


def _user_doc(candidate: Dict[str, Any], now: datetime) -> Dict[str, Any]:
    return {
        "email": candidate["email"],
        "password_hash": get_password_hash(DEMO_PASSWORD),
        "full_name": candidate["full_name"],
        "role": "job_seeker",
        "skills": list(candidate["skills"]),
        "headline": candidate["headline"],
        "current_job_title": candidate["current_job_title"],
        "experience": candidate["experience"],
        "location": candidate["location"],
        "bio": candidate["bio"],
        "discoverable_to_recruiters": True,
        "created_at": now,
        "updated_at": now,
    }


async def seed_candidates() -> None:
    now = datetime.now(timezone.utc)

    # Find the target requisition.
    job_doc = await db.jobs.find_one({"title": "Senior Python & FastAPI Engineer"})
    if not job_doc:
        raise SystemExit("Requisition 'Senior Python & FastAPI Engineer' not found")

    created = 0
    for candidate in CANDIDATES:
        existing = await db.users.find_one({"email": candidate["email"]})
        doc = _user_doc(candidate, now)
        if existing is None:
            await db.users.insert_one(doc)
            created += 1
        else:
            await db.users.update_one({"_id": existing["_id"]}, {"$set": doc})
    print(f"Seed: {created} new candidate users created (password: {DEMO_PASSWORD})")


_CANDIDATE_PROJECTION = {
    "_id": 1,
    "skills": 1,
    "bio": 1,
    "headline": 1,
    "current_job_title": 1,
    "experience": 1,
    "total_experience": 1,
    "education": 1,
    "degree": 1,
    "field_of_study": 1,
    "industry": 1,
    "professional_summary": 1,
}


async def embed_documents() -> None:
    """Pre-compute embeddings for discoverable job seekers and the job
    so the Talent Pool is fast on first request (no lazy model load)."""
    encoder = FastEmbedEncoder()

    docs = [d async for d in db.users.find(
        {"role": "job_seeker", "discoverable_to_recruiters": True},
        _CANDIDATE_PROJECTION,
    )]
    entries = []
    for doc in docs:
        profile = _candidate_profile_from_doc(doc)
        text = _matcher.candidate_text(profile)
        if text.strip():
            entries.append((doc["_id"], text))
    if entries:
        vectors = await asyncio.to_thread(encoder.embed_texts, [t for _, t in entries])
        for (doc_id, text), vector in zip(entries, vectors):
            fingerprint = _embedding_fingerprint(f"{encoder.model_name}\0{text}")
            await db.users.update_one(
                {"_id": doc_id},
                {
                    "$set": {
                        "semantic_embedding": vector,
                        "semantic_embedding_hash": fingerprint,
                        "semantic_embedding_model": encoder.model_name,
                    }
                },
            )

    job_doc = await db.jobs.find_one({"title": "Senior Python & FastAPI Engineer"})
    if job_doc is not None:
        job_text = _matcher.job_text(_job_profile_from_doc(job_doc))
        if job_text.strip():
            vector = (await asyncio.to_thread(encoder.embed_texts, [job_text]))[0]
            await db.jobs.update_one(
                {"_id": job_doc["_id"]},
                {
                    "$set": {
                        "semantic_embedding": vector,
                        "semantic_embedding_hash": _embedding_fingerprint(
                            f"{encoder.model_name}\0{job_text}"
                        ),
                        "semantic_embedding_model": encoder.model_name,
                    }
                },
            )


async def main() -> None:
    await seed_candidates()
    await embed_documents()
    print("Done: demo candidates created, discoverable, and embedded.")


if __name__ == "__main__":
    asyncio.run(main())
