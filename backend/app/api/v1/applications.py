from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, HTTPException, status, Depends
from bson import ObjectId
from app.core.database import db
from app.schemas.application import (
    ApplicationCreate, 
    ApplicationStatusUpdate, 
    ApplicationResponse, 
    ApplicationStatus,
    ScreeningAnswer,
)
from app.schemas.user import UserRole
from app.api.deps import get_current_user, require_roles

router = APIRouter(prefix="/applications", tags=["Applications Pipeline"])

OPEN_JOB_STATUSES = {"published", "active"}


def _deadline_passed(value) -> bool:
    if not value:
        return False
    if isinstance(value, str):
        try:
            value = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            return False
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value < datetime.now(timezone.utc)


def _validate_screening(job: dict, answers: List[ScreeningAnswer]) -> List[dict]:
    """Enforce required questions, valid choices and knockout answers."""
    questions = job.get("screening_questions") or []
    if not questions:
        return [answer.model_dump() for answer in answers]

    answer_map = {answer.question_id: answer.answer.strip() for answer in answers}
    for question in questions:
        question_id = question.get("id")
        if not question_id:
            continue
        answer = answer_map.get(question_id, "")
        required = question.get("required", True)
        if required and not answer:
            raise HTTPException(
                status_code=400,
                detail=f"Please answer the screening question: {question.get('question', '')}",
            )
        if not answer:
            continue

        question_type = question.get("type")
        options = question.get("options") or []
        if question_type == "single_choice" and options and answer not in options:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid answer for screening question: {question.get('question', '')}",
            )

        knockout = question.get("knockout_answer")
        if knockout and answer.lower() == str(knockout).strip().lower():
            raise HTTPException(
                status_code=400,
                detail=(
                    "Your answer to a screening question does not meet the minimum "
                    f"requirement: {question.get('question', '')}"
                ),
            )

    return [answer.model_dump() for answer in answers]

@router.post("", response_model=ApplicationResponse, status_code=status.HTTP_201_CREATED)
async def apply_for_job(
    app_in: ApplicationCreate,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN]))
):
    if not ObjectId.is_valid(app_in.job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
        
    job = await db.jobs.find_one({"_id": ObjectId(app_in.job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
        
    job_status = str(job.get("status") or "published")
    if job_status in {"draft", "paused"}:
        raise HTTPException(status_code=400, detail="This job posting is not currently accepting applications.")
    if job_status == "closed" or _deadline_passed(job.get("application_deadline")):
        raise HTTPException(status_code=400, detail="This job posting is closed for applications.")

    screening_answers = _validate_screening(job, app_in.screening_answers)

    # Check for existing application
    existing_app = await db.applications.find_one({
        "job_id": app_in.job_id,
        "seeker_id": current_user["id"]
    })
    if existing_app:
        raise HTTPException(status_code=400, detail="You have already applied for this position.")
        
    now = datetime.now(timezone.utc)
    app_doc = {
        "job_id": app_in.job_id,
        "job_title": job["title"],
        "company_name": job.get("company_name") or "Company",
        "seeker_id": current_user["id"],
        "seeker_name": current_user["full_name"],
        "seeker_email": current_user["email"],
        "resume_url": app_in.resume_url or current_user.get("resume_url"),
        "cover_letter": app_in.cover_letter,
        "screening_answers": screening_answers,
        "status": ApplicationStatus.APPLIED.value,
        "recruiter_notes": None,
        "created_at": now,
        "updated_at": now
    }
    
    result = await db.applications.insert_one(app_doc)
    app_doc["id"] = str(result.inserted_id)
    return app_doc

@router.get("/my", response_model=List[ApplicationResponse])
async def get_my_applications(
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN]))
):
    cursor = db.applications.find({"seeker_id": current_user["id"]}).sort("created_at", -1)
    applications = []
    async for app in cursor:
        app["id"] = str(app["_id"])
        applications.append(app)
    return applications

@router.delete("/{app_id}", status_code=status.HTTP_204_NO_CONTENT)
async def withdraw_application(
    app_id: str,
    current_user: dict = Depends(require_roles([UserRole.JOB_SEEKER, UserRole.ADMIN]))
):
    if not ObjectId.is_valid(app_id):
        raise HTTPException(status_code=400, detail="Invalid Application ID format")
        
    app_doc = await db.applications.find_one({"_id": ObjectId(app_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
        
    if app_doc["seeker_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to withdraw this application")
        
    await db.applications.delete_one({"_id": ObjectId(app_id)})
    return None

@router.get("/job/{job_id}", response_model=List[ApplicationResponse])
async def get_job_applications(
    job_id: str,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN]))
):
    if not ObjectId.is_valid(job_id):
        raise HTTPException(status_code=400, detail="Invalid Job ID format")
        
    job = await db.jobs.find_one({"_id": ObjectId(job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job posting not found")
        
    if job["employer_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value:
        raise HTTPException(status_code=403, detail="Not authorized to view applications for this job")
        
    cursor = db.applications.find({"job_id": job_id}).sort("created_at", -1)
    applications = []
    async for app in cursor:
        app["id"] = str(app["_id"])
        applications.append(app)
    return applications

@router.patch("/{app_id}/status", response_model=ApplicationResponse)
async def update_application_status(
    app_id: str,
    status_in: ApplicationStatusUpdate,
    current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN]))
):
    if not ObjectId.is_valid(app_id):
        raise HTTPException(status_code=400, detail="Invalid Application ID format")
        
    app_doc = await db.applications.find_one({"_id": ObjectId(app_id)})
    if not app_doc:
        raise HTTPException(status_code=404, detail="Application not found")
        
    job = await db.jobs.find_one({"_id": ObjectId(app_doc["job_id"])})
    if not job or (job["employer_id"] != current_user["id"] and current_user["role"] != UserRole.ADMIN.value):
        raise HTTPException(status_code=403, detail="Not authorized to update status for this candidate")
        
    update_data = {
        "status": status_in.status.value,
        "updated_at": datetime.now(timezone.utc)
    }
    if status_in.recruiter_notes is not None:
        update_data["recruiter_notes"] = status_in.recruiter_notes
        
    await db.applications.update_one({"_id": ObjectId(app_id)}, {"$set": update_data})
    
    updated_app = await db.applications.find_one({"_id": ObjectId(app_id)})
    updated_app["id"] = str(updated_app["_id"])
    return updated_app
