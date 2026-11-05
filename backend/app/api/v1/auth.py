from datetime import datetime, timezone
from typing import List
from fastapi import APIRouter, HTTPException, status, Depends
from app.api.deps import get_current_user, require_roles
from app.schemas.user import (
    UserRegister,
    UserLogin,
    Token,
    TokenWithUser,
    UserResponse,
    UserProfileUpdate,
    UserRole,
)
from fastapi.security import OAuth2PasswordRequestForm
from bson import ObjectId
from app.core.database import db
from app.core.security import get_password_hash, verify_password, create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication & User"])


def _user_response_from_doc(user_doc: dict) -> dict:
    """Convert a MongoDB user document to a UserResponse-compatible dict."""
    return {
        "id": str(user_doc["_id"]),
        "email": user_doc.get("email", ""),
        "full_name": user_doc.get("full_name", ""),
        "role": user_doc.get("role", UserRole.JOB_SEEKER.value),
        "company_name": user_doc.get("company_name"),
        "company_size": user_doc.get("company_size"),
        "industry": user_doc.get("industry"),
        "phone": user_doc.get("phone"),
        "resume_url": user_doc.get("resume_url"),
        "bio": user_doc.get("bio"),
        "skills": user_doc.get("skills") or [],
        "avatar_url": user_doc.get("avatar_url"),
        "location": user_doc.get("location"),
        "experience": user_doc.get("experience"),
        "created_at": user_doc.get("created_at"),
    }


@router.post("/register", response_model=TokenWithUser, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserRegister):
    try:
        existing_user = await db.users.find_one({"email": user_in.email.lower()})
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User with this email already exists."
            )

        now = datetime.now(timezone.utc)
        user_doc = {
            "email": user_in.email.lower(),
            "password_hash": get_password_hash(user_in.password),
            "full_name": user_in.full_name,
            "role": user_in.role.value,
            "company_name": user_in.company_name,
            "company_size": user_in.company_size,
            "industry": user_in.industry,
            "phone": user_in.phone,
            "resume_url": None,
            "bio": user_in.bio,
            "skills": user_in.skills or [],
            "avatar_url": None,
            "location": user_in.location,
            "experience": user_in.experience,
            "created_at": now,
            "updated_at": now
        }

        result = await db.users.insert_one(user_doc)
        user_doc["_id"] = result.inserted_id

        user_response = _user_response_from_doc(user_doc)
        access_token = create_access_token(subject=str(result.inserted_id))

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user_response,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {str(e)}"
        )


@router.post("/login", response_model=TokenWithUser)
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
    try:
        user = await db.users.find_one({"email": form_data.username.lower()})
        if not user or not verify_password(form_data.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password.",
                headers={"WWW-Authenticate": "Bearer"},
            )

        user_response = _user_response_from_doc(user)
        access_token = create_access_token(subject=str(user["_id"]))

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user_response,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {str(e)}"
        )


@router.post("/json-login", response_model=TokenWithUser)
async def json_login(user_in: UserLogin):
    try:
        user = await db.users.find_one({"email": user_in.email.lower()})
        if not user or not verify_password(user_in.password, user["password_hash"]):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Incorrect email or password.",
            )

        user_response = _user_response_from_doc(user)
        access_token = create_access_token(subject=str(user["_id"]))

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user_response,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {str(e)}"
        )


@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return _user_response_from_doc(current_user)


@router.get("/seekers", response_model=List[UserResponse])
async def list_seekers(current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN]))):
    cursor = db.users.find({"role": UserRole.JOB_SEEKER.value}).sort("created_at", -1).limit(100)
    users = []
    async for user in cursor:
        users.append(_user_response_from_doc(user))
    return users


@router.put("/profile", response_model=UserResponse)
async def update_profile(
    profile_in: UserProfileUpdate,
    current_user: dict = Depends(get_current_user)
):
    update_data = {k: v for k, v in profile_in.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc)

    await db.users.update_one(
        {"_id": ObjectId(current_user["id"])},
        {"$set": update_data}
    )

    updated_user = await db.users.find_one({"_id": ObjectId(current_user["id"])})
    return _user_response_from_doc(updated_user)
