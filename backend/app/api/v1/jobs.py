"""Job requisition CRUD, lifecycle, search and template workflows."""

import math
import re
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional

from bson import ObjectId
<<<<<<< HEAD
from app.core.database import db
from app.schemas.job import (
    JobCreate,
    JobUpdate,
    JobResponse,
    JobType,
    JobStatus,
    SeniorityLevel,
    WorkArrangement,
)
from app.schemas.user import UserRole
=======
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel

>>>>>>> origin/main
from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.job import (
    InterviewStage,
    JobCreate,
    JobDuplicateRequest,
    JobResponse,
    JobSearchResponse,
    JobSort,
    JobStatus,
    JobStatusChange,
    JobTemplateCreate,
    JobTemplateSave,
    JobType,
    JobUpdate,
    RequisitionTemplate,
    ScreeningQuestion,
    SeniorityLevel,
    WorkArrangement,
    clean_string_list,
)
from app.schemas.user import UserRole
from app.services.requisition_templates import get_system_templates, get_template_by_id

router = APIRouter(prefix="/jobs", tags=["Job Postings"])

# Legacy "active" postings are treated as published for candidate-facing flows.
PUBLIC_STATUSES = [JobStatus.PUBLISHED.value, JobStatus.ACTIVE.value]

ALLOWED_TRANSITIONS: Dict[str, set] = {
    JobStatus.DRAFT.value: {JobStatus.PUBLISHED.value, JobStatus.CLOSED.value},
    JobStatus.PUBLISHED.value: {JobStatus.PAUSED.value, JobStatus.CLOSED.value},
    JobStatus.PAUSED.value: {JobStatus.PUBLISHED.value, JobStatus.CLOSED.value},
    JobStatus.CLOSED.value: {JobStatus.DRAFT.value, JobStatus.PUBLISHED.value},
    JobStatus.ACTIVE.value: {JobStatus.PUBLISHED.value, JobStatus.PAUSED.value, JobStatus.CLOSED.value},
}

TERMINAL_STATUSES = {JobStatus.CLOSED.value}

CURRENCY_SYMBOLS = {"INR": "₹", "USD": "$", "EUR": "€", "GBP": "£"}


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _jsonable(value: Any) -> Any:
    """Convert Pydantic models/enums into BSON-safe primitives."""
    if isinstance(value, Enum):
        return value.value
    if isinstance(value, BaseModel):
        return {key: _jsonable(item) for key, item in value.model_dump().items()}
    if isinstance(value, dict):
        return {key: _jsonable(item) for key, item in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [_jsonable(item) for item in value]
    return value


def _as_list(value: Any) -> List[Any]:
    if isinstance(value, list):
        return value
    if isinstance(value, str):
        return clean_string_list(value.split(","))
    return []


def _normalize_status(value: Any) -> str:
    if isinstance(value, Enum):
        return value.value
    return str(value or JobStatus.PUBLISHED.value)


def _escape_regex(value: str, max_length: int = 100) -> List[str]:
    """Split user input into bounded, escaped tokens for safe Mongo regexes."""
    tokens = [token for token in re.split(r"\s+", value.strip()) if token][:8]
    return [re.escape(token[:max_length]) for token in tokens]


def _format_money(value: Optional[float], currency: str, period: str) -> Optional[str]:
    if value is None:
        return None
    symbol = CURRENCY_SYMBOLS.get(currency, f"{currency} ")
    return f"{symbol}{float(value):,.0f}"


def _salary_display(doc: dict) -> Optional[str]:
    # A label like "Competitive" is not disclosed compensation; only show and
    # count ranges that actually contain a value.
    if doc.get("salary_range") and re.search(r"\d", str(doc["salary_range"])):
        return str(doc["salary_range"])
    currency = str(doc.get("salary_currency") or "INR")
    period = str(doc.get("salary_period") or "annual")
    low = doc.get("salary_min")
    high = doc.get("salary_max")
    if low is None and high is None:
        return None
    if low is not None and high is not None:
        return f"{_format_money(low, currency, period)} - {_format_money(high, currency, period)} / {period}"
    value = low if low is not None else high
    return f"{_format_money(value, currency, period)} / {period}"


def _status_entry(status_value: str, user: Optional[dict], note: Optional[str] = None) -> dict:
    return {
        "status": status_value,
        "changed_at": datetime.now(timezone.utc),
        "changed_by": (user or {}).get("email") or (user or {}).get("id"),
        "note": note,
    }


def _serialize_job(doc: dict, employer: Optional[dict] = None) -> dict:
    """Build a JobResponse-compatible dict, backfilling legacy documents."""
    job = dict(doc)
    job["id"] = str(job.pop("_id", job.get("id", "")))

    job["job_type"] = _normalize_status(job.get("job_type") or JobType.FULL_TIME.value)
    job["work_arrangement"] = _normalize_status(
        job.get("work_arrangement") or WorkArrangement.ON_SITE.value
    )
    job["seniority"] = _normalize_status(
        job.get("seniority") or SeniorityLevel.MID.value
    )
    status_value = _normalize_status(job.get("status"))
    job["status"] = (
        JobStatus.PUBLISHED.value if status_value == JobStatus.ACTIVE.value else status_value
    )

    for field in ("requirements", "must_have_skills", "nice_to_have_skills", "tags"):
        job[field] = _as_list(job.get(field))

    if not job.get("tags"):
        job["tags"] = clean_string_list(
            [
                job.get("category") or "General",
                job.get("job_type") or JobType.FULL_TIME.value,
                *(job.get("must_have_skills") or []),
            ]
        )

    for field in ("interview_stages", "screening_questions", "hiring_team", "status_history"):
        job[field] = _as_list(job.get(field))

    job["company_name"] = job.get("company_name") or (employer or {}).get("company_name") or "Company"
    job["employer_name"] = (employer or {}).get("full_name") or job.get("employer_name")
    job["company_verified"] = bool(
        (employer or {}).get("company_verified", job.get("company_verified", False))
    )
    job["location_source"] = job.get("location_source") or (
        "Remote role (employer-provided)"
        if job["work_arrangement"] == WorkArrangement.REMOTE.value
        else "Employer-provided"
    )
    job["salary_display"] = _salary_display(job)
    job["compensation_disclosed"] = job["salary_display"] is not None
    job.setdefault("created_at", datetime.now(timezone.utc))
    job.setdefault("updated_at", job["created_at"])
    return job


async def _employer_for(job: dict) -> Optional[dict]:
    employer_id = job.get("employer_id")
    if not employer_id or not ObjectId.is_valid(str(employer_id)):
        return None
    return await db.users.find_one({"_id": ObjectId(str(employer_id))})


async def _serialize_with_employer(job: dict) -> dict:
    return _serialize_job(job, await _employer_for(job))


def _object_id_or_400(job_id: str) -> ObjectId:
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
    return ObjectId(job_id)


async def _owned_job(job_id: str, current_user: dict) -> dict:
    job = await db.jobs.find_one({"_id": _object_id_or_400(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
    if (
        str(job.get("employer_id")) != current_user["id"]
        and current_user.get("role") != UserRole.ADMIN.value
    ):
        raise HTTPException(status_code=403, detail="Not authorized to manage this job posting")
    return job


def _change_status(
    job: dict, new_status: str, user: dict, note: Optional[str] = None
) -> dict:
    """Validate a lifecycle transition and return Mongo `$set` fields."""
    current = _normalize_status(job.get("status"))
    target = _normalize_status(new_status)
    if target not in ALLOWED_TRANSITIONS:
        raise HTTPException(status_code=400, detail=f"Unknown job status: {target}")
    if current == target:
        raise HTTPException(status_code=400, detail=f"Job is already {target}.")
    if target not in ALLOWED_TRANSITIONS.get(current, set()):
        raise HTTPException(
            status_code=400,
            detail=(
                f"Cannot change status from {current} to {target}. "
                f"Allowed: {sorted(ALLOWED_TRANSITIONS[current])}"
            ),
        )

    changes: Dict[str, Any] = {
        "status": target,
        "status_history": _as_list(job.get("status_history")) + [_status_entry(target, user, note)],
        "updated_at": datetime.now(timezone.utc),
    }
    if target == JobStatus.PUBLISHED.value and not job.get("published_at"):
        changes["published_at"] = datetime.now(timezone.utc)
    if target == JobStatus.CLOSED.value:
        changes["closed_at"] = datetime.now(timezone.utc)
    elif job.get("closed_at"):
        # Reopening clears the stale close timestamp.
        changes["closed_at"] = None
    return changes


async def _create_job(job_in: JobCreate, current_user: dict) -> dict:
    now = datetime.now(timezone.utc)
    employer = await db.users.find_one({"_id": ObjectId(current_user["id"])})
    payload = _jsonable(job_in.model_dump())
    payload.pop("status_note", None)
    payload.pop("clear_application_deadline", None)

    status_value = _normalize_status(payload.get("status"))
    if status_value not in ALLOWED_TRANSITIONS:
        raise HTTPException(status_code=400, detail=f"Unknown job status: {status_value}")

    payload.update(
        {
            "company_name": job_in.company_name or (employer or {}).get("company_name") or "Company",
            "employer_id": current_user["id"],
            "status": status_value,
            "created_at": now,
            "updated_at": now,
            "company_verified": bool((employer or {}).get("company_verified", False)),
            "location_source": (
                "Remote role (employer-provided)"
                if job_in.work_arrangement == WorkArrangement.REMOTE
                else "Employer-provided"
            ),
            "status_history": [_status_entry(status_value, current_user, "Requisition created")],
            "tags": clean_string_list(
                [job_in.category, job_in.job_type.value, *job_in.must_have_skills]
            ),
        }
    )
    if status_value == JobStatus.PUBLISHED.value:
        payload["published_at"] = now
    else:
        payload["published_at"] = None

    result = await db.jobs.insert_one(payload)
    payload["_id"] = result.inserted_id
    return await _serialize_with_employer(payload)


# ---------------------------------------------------------------------------
# Requisition templates (defined before /{job_id} routes)
# ---------------------------------------------------------------------------

@router.get("/templates", response_model=List[RequisitionTemplate])
async def list_requisition_templates(
    current_user: Optional[dict] = Depends(get_current_user)
):
    # System templates are always available
    templates = get_system_templates()
    # Custom templates require auth
    if current_user and current_user.get("role") in [UserRole.EMPLOYER, UserRole.ADMIN]:
        cursor = db.requisition_templates.find({"employer_id": current_user["id"]}).sort("created_at", -1)
        async for doc in cursor:
            doc.pop("_id", None)
            templates.append(RequisitionTemplate(**doc))
    return templates


@router.post("/templates", response_model=RequisitionTemplate, status_code=status.HTTP_201_CREATED)
async def save_requisition_template(
    template_in: JobTemplateSave,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    job = await _owned_job(template_in.source_job_id, current_user)
    now = datetime.now(timezone.utc)
    doc = {
        "id": ObjectId().hex,
        "name": template_in.name.strip(),
        "description": template_in.description or "",
        "default_title": job.get("title", "Open Role"),
        "category": job.get("category") or "General",
        "job_type": _normalize_status(job.get("job_type") or JobType.FULL_TIME.value),
        "work_arrangement": _normalize_status(
            job.get("work_arrangement") or WorkArrangement.ON_SITE.value
        ),
        "seniority": _normalize_status(
            job.get("seniority") or SeniorityLevel.MID.value
        ),
        "min_experience_years": job.get("min_experience_years"),
        "max_experience_years": job.get("max_experience_years"),
        "must_have_skills": _as_list(job.get("must_have_skills")),
        "nice_to_have_skills": _as_list(job.get("nice_to_have_skills")),
        "requirements": _as_list(job.get("requirements")),
        "interview_stages": _as_list(job.get("interview_stages")),
        "screening_questions": _as_list(job.get("screening_questions")),
        "is_custom": True,
        "employer_id": current_user["id"],
        "created_at": now,
    }
    await db.requisition_templates.insert_one(doc)
    doc.pop("_id", None)
    return RequisitionTemplate(**doc)


@router.post("/templates/{template_id}/create", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
async def create_job_from_template(
    template_id: str,
    overrides: JobTemplateCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    template = get_template_by_id(template_id)
    if template is None:
        doc = await db.requisition_templates.find_one(
            {"id": template_id, "employer_id": current_user["id"]}
        )
        if not doc:
            raise HTTPException(status_code=404, detail="Requisition template not found")
        doc.pop("_id", None)
        template = RequisitionTemplate(**doc)

    job_in = JobCreate(
        title=overrides.title or template.default_title,
        description=overrides.description or template.description or f"Requisition for {template.default_title}",
        company_name=overrides.company_name,
        location=(
            overrides.location
            or ("Remote" if template.work_arrangement == WorkArrangement.REMOTE else "On-site")
        ),
        job_type=template.job_type,
        work_arrangement=template.work_arrangement,
        seniority=template.seniority,
        min_experience_years=template.min_experience_years,
        max_experience_years=template.max_experience_years,
        salary_range=overrides.salary_range,
        must_have_skills=template.must_have_skills,
        nice_to_have_skills=template.nice_to_have_skills,
        requirements=template.requirements,
        category=template.category,
        interview_stages=template.interview_stages,
        screening_questions=template.screening_questions,
        application_deadline=overrides.application_deadline,
        status=overrides.status,
    )
    return await _create_job(job_in, current_user)


@router.delete("/templates/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_requisition_template(
    template_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    if get_template_by_id(template_id):
        raise HTTPException(status_code=400, detail="Built-in templates cannot be deleted.")
    result = await db.requisition_templates.delete_one(
        {"id": template_id, "employer_id": current_user["id"]}
    )
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Requisition template not found")
    return None


# ---------------------------------------------------------------------------
# Search & listing
# ---------------------------------------------------------------------------

@router.get("", response_model=JobSearchResponse)
async def list_jobs(
    q: Optional[str] = Query(None, description="Keyword(s) searched across title, description, company, location and skills"),
    location: Optional[str] = Query(None, description="Location substring filter"),
    job_type: Optional[List[JobType]] = Query(None, description="Repeatable employment type filter"),
    category: Optional[List[str]] = Query(None, description="Repeatable discipline filter"),
    work_arrangement: Optional[List[WorkArrangement]] = Query(None, description="On-site / Hybrid / Remote"),
    seniority: Optional[List[SeniorityLevel]] = Query(None, description="Seniority level filter"),
    skills: Optional[List[str]] = Query(None, description="Repeatable skill filter"),
    experience_years: Optional[int] = Query(None, ge=0, le=60, description="Candidate years of experience"),
    salary_min: Optional[float] = Query(None, ge=0, description="Minimum disclosed annual/monthly/hourly value"),
    salary_max: Optional[float] = Query(None, ge=0, description="Maximum disclosed value"),
    deadline_before: Optional[datetime] = Query(None, description="Only roles with a deadline on or before this time"),
    sort: JobSort = Query(JobSort.NEWEST, description="Sort order"),
    page: int = Query(1, ge=1, le=10000),
    page_size: int = Query(20, ge=1, le=100),
):
    """Search published requisitions with validated filters and page metadata."""
    query: Dict[str, Any] = {"status": {"$in": PUBLIC_STATUSES}}
    and_clauses: List[Dict[str, Any]] = []
    # Candidate-facing results must respect the deadline enforced on submit.
    and_clauses.append(
        {
            "$or": [
                {"application_deadline": None},
                {"application_deadline": {"$gt": datetime.now(timezone.utc)}},
            ]
        }
    )

    def require_any(fields: List[Dict[str, Any]]) -> None:
        """AND a set of alternative conditions without clobbering other filters."""
        if fields:
            and_clauses.append({"$or": fields})

    if q and q.strip():
        for token in _escape_regex(q):
            require_any(
                [
                    {field: {"$regex": token, "$options": "i"}}
                    for field in (
                        "title",
                        "description",
                        "company_name",
                        "location",
                        "category",
                        "requirements",
                        "must_have_skills",
                        "nice_to_have_skills",
                    )
                ]
            )

    if location and location.strip():
        query["location"] = {"$regex": _escape_regex(location, 50)[0], "$options": "i"}

    if job_type:
        query["job_type"] = {"$in": [item.value for item in job_type]}
    if category:
        query["category"] = {"$in": clean_string_list(category)}
    if work_arrangement:
        query["work_arrangement"] = {"$in": [item.value for item in work_arrangement]}
    if seniority:
        query["seniority"] = {"$in": [item.value for item in seniority]}
    if skills:
        values = clean_string_list(skills)
        require_any(
            [
                {"must_have_skills": {"$in": values}},
                {"nice_to_have_skills": {"$in": values}},
                {"requirements": {"$in": values}},
            ]
        )
    if experience_years is not None:
        and_clauses.append(
            {
                "$or": [
                    {"min_experience_years": {"$exists": False}},
                    {"min_experience_years": {"$lte": experience_years}},
                ]
            }
        )
        and_clauses.append(
            {
                "$or": [
                    {"max_experience_years": {"$exists": False}},
                    {"max_experience_years": {"$gte": experience_years}},
                ]
            }
        )
    if salary_min is not None:
        require_any(
            [
                {"salary_min": {"$gte": salary_min}},
                {"salary_max": {"$gte": salary_min}},
            ]
        )
    if salary_max is not None:
        and_clauses.append(
            {
                "$or": [
                    {"salary_min": {"$lte": salary_max}},
                    {"salary_min": {"$exists": False}},
                ]
            }
        )
    if deadline_before is not None:
        and_clauses.append(
            {
                "$or": [
                    {"application_deadline": {"$exists": False}},
                    {"application_deadline": {"$lte": deadline_before}},
                ]
            }
        )

    if and_clauses:
        query["$and"] = and_clauses

    sort_spec = {
        JobSort.NEWEST: [("published_at", -1), ("created_at", -1)],
        JobSort.OLDEST: [("created_at", 1)],
        JobSort.SALARY_DESC: [("salary_max", -1), ("salary_min", -1), ("created_at", -1)],
        JobSort.SALARY_ASC: [("salary_min", 1), ("salary_max", 1), ("created_at", -1)],
        JobSort.RELEVANCE: [("created_at", -1)],
    }[sort]

    total = await db.jobs.count_documents(query)
    total_pages = math.ceil(total / page_size) if total else 0
    skip = (page - 1) * page_size

    cursor = db.jobs.find(query).sort(sort_spec).skip(skip).limit(page_size)
    items = []
    async for doc in cursor:
        items.append(await _serialize_with_employer(doc))

    return JobSearchResponse(
        items=items,
        pagination={
            "page": page,
            "page_size": page_size,
            "total": total,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_previous": page > 1 and total_pages > 0,
        },
        sort=sort,
        query=(q.strip() if q else None) or None,
        filters={
            "location": location,
            "job_type": [item.value for item in job_type] if job_type else [],
            "category": category or [],
            "work_arrangement": [item.value for item in work_arrangement] if work_arrangement else [],
            "seniority": [item.value for item in seniority] if seniority else [],
            "skills": skills or [],
            "experience_years": experience_years,
            "salary_min": salary_min,
            "salary_max": salary_max,
        },
    )


@router.get("/my/postings", response_model=List[JobResponse])
async def get_my_job_postings(
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN]))
):
    cursor = db.jobs.find({"employer_id": current_user["id"]}).sort("created_at", -1)
    jobs = []
    async for job in cursor:
        jobs.append(await _serialize_with_employer(job))
    return jobs


# ---------------------------------------------------------------------------
# Single requisition
# ---------------------------------------------------------------------------

@router.get("/{job_id}/pipeline")
async def get_job_pipeline(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Return the configured interview stages, questions and hiring team."""
    job = await _owned_job(job_id, current_user)
    return {
        "job_id": str(job["_id"]),
        "title": job.get("title"),
        "status": _normalize_status(job.get("status")),
        "interview_stages": _as_list(job.get("interview_stages")),
        "screening_questions": _as_list(job.get("screening_questions")),
        "hiring_team": _as_list(job.get("hiring_team")),
    }


@router.post("/{job_id}/duplicate", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
async def duplicate_job(
    job_id: str,
    payload: JobDuplicateRequest = JobDuplicateRequest(),
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    """Clone a requisition as a draft so small teams can reuse a pipeline."""
    source = await _owned_job(job_id, current_user)
    now = datetime.now(timezone.utc)
    clone = dict(source)
    clone.pop("_id", None)
    clone["title"] = payload.title.strip() if payload.title else f"{source.get('title', 'Job')} (Copy)"
    clone["status"] = JobStatus.DRAFT.value
    clone["published_at"] = None
    clone["closed_at"] = None
    # A cloned requisition should not inherit an already-expired deadline.
    clone["application_deadline"] = None
    clone["created_at"] = now
    clone["updated_at"] = now
    clone["status_history"] = [_status_entry(JobStatus.DRAFT.value, current_user, "Cloned from existing requisition")]
    result = await db.jobs.insert_one(clone)
    clone["_id"] = result.inserted_id
    return await _serialize_with_employer(clone)


@router.patch("/{job_id}/status", response_model=JobResponse)
async def change_job_status(
    job_id: str,
    change: JobStatusChange,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    job = await _owned_job(job_id, current_user)
    updates = _change_status(job, change.status.value, current_user, change.note)
    await db.jobs.update_one({"_id": job["_id"]}, {"$set": updates})
    return await _serialize_with_employer(await db.jobs.find_one({"_id": job["_id"]}))


@router.get("/{job_id}", response_model=JobResponse)
async def get_job_detail(job_id: str):
    job = await db.jobs.find_one({"_id": _object_id_or_400(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
    return await _serialize_with_employer(job)


@router.post("", response_model=JobResponse, status_code=status.HTTP_201_CREATED)
async def create_job(
    job_in: JobCreate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
<<<<<<< HEAD
    now = datetime.now(timezone.utc)
    job_doc = {
        "title": job_in.title,
        "description": job_in.description,
        "company_name": job_in.company_name or current_user.get("company_name", "Company"),
        "location": job_in.location,
        "job_type": job_in.job_type.value,
        "salary_range": job_in.salary_range,
        "requirements": job_in.requirements or [],
        "category": job_in.category or "General",
        "seniority": job_in.seniority.value if job_in.seniority else None,
        "work_arrangement": job_in.work_arrangement.value if job_in.work_arrangement else None,
        "employer_id": current_user["id"],
        "status": JobStatus.ACTIVE.value,
        "created_at": now,
        "updated_at": now
    }
    
    result = await db.jobs.insert_one(job_doc)
    job_doc["id"] = str(result.inserted_id)
    return job_doc
=======
    return await _create_job(job_in, current_user)

>>>>>>> origin/main

@router.put("/{job_id}", response_model=JobResponse)
async def update_job(
    job_id: str,
    job_in: JobUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
<<<<<<< HEAD
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
        
    existing_job = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not existing_job:
        raise HTTPException(status_code=404, detail="Job posting not found")
        
    # Ensure employer owns the job or user is admin
    if existing_job["employer_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to edit this job posting")
        
    update_data = {
        k: (
            v.value
            if isinstance(v, (JobType, JobStatus, SeniorityLevel, WorkArrangement))
            else v
        )
        for k, v in job_in.model_dump().items()
        if v is not None
    }
=======
    existing = await _owned_job(job_id, current_user)
    update_data = _jsonable(job_in.model_dump(exclude_none=True))
    status_note = update_data.pop("status_note", None)
    clear_deadline = update_data.pop("clear_application_deadline", False)
    if clear_deadline:
        update_data["application_deadline"] = None

    new_status = update_data.pop("status", None)
    if new_status and new_status != _normalize_status(existing.get("status")):
        update_data.update(_change_status(existing, new_status, current_user, status_note))

    if "work_arrangement" in update_data:
        if update_data["work_arrangement"] == WorkArrangement.REMOTE.value:
            update_data["location_source"] = "Remote role (employer-provided)"
        elif not existing.get("location_source") or "Remote" in str(existing.get("location_source")):
            update_data["location_source"] = "Employer-provided"

>>>>>>> origin/main
    update_data["updated_at"] = datetime.now(timezone.utc)
    await db.jobs.update_one({"_id": existing["_id"]}, {"$set": update_data})
    return await _serialize_with_employer(await db.jobs.find_one({"_id": existing["_id"]}))


@router.delete("/{job_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_job(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN])),
):
    job = await _owned_job(job_id, current_user)
    await db.jobs.delete_one({"_id": job["_id"]})
    await db.applications.delete_many({"job_id": job_id})
    await db.saved_jobs.delete_many({"job_id": job_id})
    return None
