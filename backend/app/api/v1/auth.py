from datetime import datetime, timezone
from typing import List, Optional
from urllib.parse import quote

from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.responses import RedirectResponse
from app.api.deps import get_current_user, require_roles
from app.schemas.user import (
    UserRegister,
    UserLogin,
    Token,
    TokenWithUser,
    UserResponse,
    TalentCandidateResponse,
    UserProfileUpdate,
    UserRole,
    GoogleAuthRequest,
    GoogleAuthResponse,
)
from fastapi.security import OAuth2PasswordRequestForm
from bson import ObjectId
from starlette.concurrency import run_in_threadpool
from app.core.config import settings
from app.core.database import db
from app.core.google_oauth import GoogleAuthError, verify_google_id_token, exchange_code_for_tokens
from app.core.security import get_password_hash, verify_password, create_access_token

router = APIRouter(prefix="/auth", tags=["Authentication & User"])


def _is_onboarding_complete(user_doc: dict) -> bool:
    """Determine whether a user has completed onboarding."""
    if bool(user_doc.get("onboarding_complete")):
        return True

    role = user_doc.get("role", UserRole.JOB_SEEKER.value)
    has_name = bool(str(user_doc.get("full_name") or "").strip())
    has_email = bool(str(user_doc.get("email") or "").strip())
    has_avatar = bool(str(user_doc.get("avatar_url") or "").strip())

    if role == UserRole.EMPLOYER.value or role == "employer":
        has_company = bool(str(user_doc.get("company_name") or "").strip())
        has_contact = bool(str(user_doc.get("phone") or "").strip()) or bool(str(user_doc.get("email") or "").strip())
        return has_name and has_email and has_company and has_contact and has_avatar

    # Job seeker: require core profile signals collected by onboarding.
    has_contact = bool(str(user_doc.get("phone") or "").strip())
    has_location = any(bool(str(user_doc.get(f) or "").strip()) for f in ["location", "city", "state", "country"])
    has_career = bool(str(user_doc.get("career_level") or "").strip()) or bool(str(user_doc.get("experience_level") or "").strip()) or bool(str(user_doc.get("experience") or "").strip())
    skills = user_doc.get("skills") or []
    has_skills = isinstance(skills, list) and len(skills) > 0
    has_education = any(bool(str(user_doc.get(f) or "").strip()) for f in ["institution_name", "degree", "education", "field_of_study"])
    return has_name and has_email and has_contact and has_location and has_career and (has_skills or has_education) and has_avatar


def _user_response_from_doc(user_doc: dict) -> dict:
    """Convert a MongoDB user document to a UserResponse-compatible dict."""
    role = user_doc.get("role", UserRole.JOB_SEEKER.value)
    onboarding_complete = _is_onboarding_complete(user_doc)
    return {
        "id": str(user_doc["_id"]),
        "email": user_doc.get("email", ""),
        "full_name": user_doc.get("full_name", ""),
        "role": role,
        "gender": user_doc.get("gender"),
        "education": user_doc.get("education"),
        "company_name": user_doc.get("company_name"),
        "company_size": user_doc.get("company_size"),
        "industry": user_doc.get("industry"),
        "phone": user_doc.get("phone"),
        "country_code": user_doc.get("country_code"),
        "headline": user_doc.get("headline"),
        "professional_summary": user_doc.get("professional_summary"),
        "employment_status": user_doc.get("employment_status"),
        "total_experience": user_doc.get("total_experience"),
        "current_job_title": user_doc.get("current_job_title"),
        "current_company": user_doc.get("current_company"),
        "date_of_birth": user_doc.get("date_of_birth"),
        "city": user_doc.get("city"),
        "state": user_doc.get("state"),
        "country": user_doc.get("country"),
        "linkedin_url": user_doc.get("linkedin_url"),
        "github_url": user_doc.get("github_url"),
        "portfolio_url": user_doc.get("portfolio_url"),
        "resume_url": user_doc.get("resume_url"),
        "bio": user_doc.get("bio"),
        "skills": user_doc.get("skills") or [],
        "avatar_url": user_doc.get("avatar_url"),
        "location": user_doc.get("location"),
        "experience": user_doc.get("experience"),
        "institution_name": user_doc.get("institution_name"),
        "degree": user_doc.get("degree"),
        "field_of_study": user_doc.get("field_of_study"),
        "start_year": user_doc.get("start_year"),
        "graduation_year": user_doc.get("graduation_year"),
        "education_status": user_doc.get("education_status"),
        "grade_cgpa_percentage": user_doc.get("grade_cgpa_percentage"),
        "onboarding_complete": onboarding_complete,
        "discoverable_to_recruiters": bool(
            user_doc.get("discoverable_to_recruiters", False)
        ),
        "seniority": user_doc.get("seniority"),
        "work_arrangement": user_doc.get("work_arrangement"),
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
        "gender": user_in.gender,
        "education": user_in.education,
        "company_name": user_in.company_name,
        "company_size": user_in.company_size,
        "industry": user_in.industry,
        "phone": user_in.phone,
        "country_code": user_in.country_code,
        "resume_url": None,
        "bio": user_in.bio,
        "skills": user_in.skills or [],
        "avatar_url": None,
        "location": user_in.location,
        "experience": user_in.experience,
        "headline": user_in.headline,
        "professional_summary": user_in.professional_summary,
        "employment_status": user_in.employment_status,
        "total_experience": user_in.total_experience,
        "current_job_title": user_in.current_job_title,
        "current_company": user_in.current_company,
        "date_of_birth": user_in.date_of_birth,
        "city": user_in.city,
        "state": user_in.state,
        "country": user_in.country,
        "linkedin_url": user_in.linkedin_url,
        "github_url": user_in.github_url,
        "portfolio_url": user_in.portfolio_url,
        "institution_name": user_in.institution_name,
        "degree": user_in.degree,
        "field_of_study": user_in.field_of_study,
        "start_year": user_in.start_year,
        "graduation_year": user_in.graduation_year,
        "education_status": user_in.education_status,
        "grade_cgpa_percentage": user_in.grade_cgpa_percentage,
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
        # Google-only accounts have no password hash; never 500 on a missing key.
        if (
            not user
            or not user.get("password_hash")
            or not verify_password(form_data.password, user["password_hash"])
        ):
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
        # Google-only accounts have no password hash; never 500 on a missing key.
        if (
            not user
            or not user.get("password_hash")
            or not verify_password(user_in.password, user["password_hash"])
        ):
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


@router.post("/google", response_model=GoogleAuthResponse)
async def google_login(payload: GoogleAuthRequest):
    """Sign in with a Google ID token, creating the account on first use.

    The browser never sends Google's access token here: the ID token is a signed
    statement of identity that this server verifies against Google's JWKS. A
    verified Google email is treated as proof of ownership because Google has
    already checked it, so an existing password account with the same address is
    linked instead of duplicated.
    """
    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google sign-in is not configured on this server.",
        )

    try:
        # JWKS lookup and RSA verification are blocking calls; keep the event loop free.
        claims = await run_in_threadpool(verify_google_id_token, payload.credential)
    except GoogleAuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        google_id = claims["sub"]
        email = str(claims["email"]).strip().lower()
        now = datetime.now(timezone.utc)

        # Match on the stable Google subject first so an email change does not
        # create a second account; fall back to email to link password accounts.
        user = await db.users.find_one({"google_id": google_id})
        if not user:
            user = await db.users.find_one({"email": email})

        is_new_user = user is None

        if is_new_user:
            role = payload.role or UserRole.JOB_SEEKER
            user_doc = {
                "email": email,
                "full_name": str(claims.get("name") or email.split("@")[0]).strip(),
                "role": role.value,
                "google_id": google_id,
                "auth_providers": ["google"],
                "email_verified": True,
                "avatar_url": claims.get("picture"),
                "skills": [],
                "created_at": now,
                "updated_at": now,
                "last_login_at": now,
            }
            result = await db.users.insert_one(user_doc)
            user_doc["_id"] = result.inserted_id
            user = user_doc
        else:
            providers = set(user.get("auth_providers") or [])
            if user.get("password_hash"):
                providers.add("password")
            providers.add("google")

            updates = {
                "google_id": google_id,
                "auth_providers": sorted(providers),
                "email_verified": True,
                "updated_at": now,
                "last_login_at": now,
            }
            # Fill gaps only: a value the person already chose wins.
            if not user.get("avatar_url") and claims.get("picture"):
                updates["avatar_url"] = claims["picture"]
            if not user.get("full_name") and claims.get("name"):
                updates["full_name"] = claims["name"]

            await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
            user = {**user, **updates}

        access_token = create_access_token(subject=str(user["_id"]))
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": _user_response_from_doc(user),
            "is_new_user": is_new_user,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {str(e)}"
        )


@router.get("/google/callback")
async def google_callback(
    code: Optional[str] = None,
    state: Optional[str] = None,
    error: Optional[str] = None,
):
    """Handle Google OAuth 2.0 redirect callback.

    Exchanges authorization code for tokens, verifies the ID token,
    creates/links the user account, and redirects to the frontend with the JWT.
    This is the fallback path when Google One Tap cannot render; the primary
    flow posts the ID token to `POST /auth/google`.
    """
    frontend_url = (
        settings.FRONTEND_URL if hasattr(settings, "FRONTEND_URL") and settings.FRONTEND_URL
        else "http://localhost:5173"
    )
    if error or not code:
        reason = error or "missing_code"
        return RedirectResponse(
            url=f"{frontend_url}?auth_callback=true&error={quote(str(reason))}"
        )

    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google sign-in is not configured on this server.",
        )

    # Must match the redirect_uri sent in the authorization request exactly.
    redirect_uri = (
        settings.GOOGLE_REDIRECT_URI
        if getattr(settings, "GOOGLE_REDIRECT_URI", "")
        else f"{settings.API_BASE_URL}/api/v1/auth/google/callback"
    )

    try:
        token_data = await exchange_code_for_tokens(code, redirect_uri)
    except GoogleAuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
        )

    id_token = token_data.get("id_token")
    if not id_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google did not return an ID token.",
        )

    try:
        claims = await run_in_threadpool(verify_google_id_token, id_token)
    except GoogleAuthError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=str(exc),
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        google_id = claims["sub"]
        email = str(claims["email"]).strip().lower()
        now = datetime.now(timezone.utc)

        user = await db.users.find_one({"google_id": google_id})
        if not user:
            user = await db.users.find_one({"email": email})

        is_new_user = user is None

        if is_new_user:
            # role from state param or default to job_seeker
            role = UserRole.JOB_SEEKER
            if state and state in ("job_seeker", "employer"):
                role = UserRole(state)

            user_doc = {
                "email": email,
                "full_name": str(claims.get("name") or email.split("@")[0]).strip(),
                "role": role.value,
                "google_id": google_id,
                "auth_providers": ["google"],
                "email_verified": True,
                "avatar_url": claims.get("picture"),
                "skills": [],
                "created_at": now,
                "updated_at": now,
                "last_login_at": now,
            }
            result = await db.users.insert_one(user_doc)
            user_doc["_id"] = result.inserted_id
            user = user_doc
        else:
            providers = set(user.get("auth_providers") or [])
            if user.get("password_hash"):
                providers.add("password")
            providers.add("google")

            updates = {
                "google_id": google_id,
                "auth_providers": sorted(providers),
                "email_verified": True,
                "updated_at": now,
                "last_login_at": now,
            }
            if not user.get("avatar_url") and claims.get("picture"):
                updates["avatar_url"] = claims["picture"]
            if not user.get("full_name") and claims.get("name"):
                updates["full_name"] = claims["name"]

            await db.users.update_one({"_id": user["_id"]}, {"$set": updates})
            user = {**user, **updates}

        access_token = create_access_token(subject=str(user["_id"]))

        # Redirect to frontend root with callback indicator + token in hash fragment
        redirect_url = f"{frontend_url}?auth_callback=true#token={access_token}&new_user={str(is_new_user).lower()}"
        return RedirectResponse(url=redirect_url)

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Database unavailable: {str(e)}"
        )


@router.get("/onboarding-status")
async def onboarding_status(current_user: dict = Depends(get_current_user)):
    doc = await db.users.find_one({"_id": ObjectId(current_user["id"])})
    required = ["full_name", "email", "gender", "phone", "bio", "institution_name", "degree", "field_of_study", "start_year", "graduation_year", "education_status", "location"]
    if doc.get("role") == "job_seeker":
        required += ["skills", "experience"]
    if doc.get("role") == "employer":
        required += ["company_name"]
    completed = [f for f in required if doc.get(f)]
    return {"completed": len(completed), "total": len(required), "percent": round(len(completed)/len(required)*100), "onboarding_complete": doc.get("onboarding_complete", False)}
@router.get("/me", response_model=UserResponse)
async def get_me(current_user: dict = Depends(get_current_user)):
    return _user_response_from_doc(current_user)


@router.get("/seekers", response_model=List[TalentCandidateResponse])
async def list_seekers(current_user: dict = Depends(require_roles([UserRole.EMPLOYER, UserRole.ADMIN]))):
    cursor = db.users.find({
        "role": UserRole.JOB_SEEKER.value,
        "discoverable_to_recruiters": True,
    }).sort("created_at", -1).limit(100)
    users = []
    async for user in cursor:
        users.append({
            "id": str(user["_id"]),
            "full_name": user.get("full_name", ""),
            "role": user.get("role", UserRole.JOB_SEEKER.value),
            "headline": user.get("headline"),
            "current_job_title": user.get("current_job_title"),
            "location": user.get("location"),
            "experience": user.get("experience"),
            "seniority": user.get("seniority"),
            "work_arrangement": user.get("work_arrangement"),
            "skills": user.get("skills") or [],
            "bio": user.get("bio"),
            "avatar_url": user.get("avatar_url"),
        })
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
    if not updated_user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    # Persist completion as an explicit flag once complete; never silently downgrade.
    already_complete = bool(updated_user.get("onboarding_complete"))
    computed_complete = _is_onboarding_complete(updated_user)
    final_complete = already_complete or computed_complete
    if final_complete and not already_complete:
        await db.users.update_one({"_id": ObjectId(current_user["id"])}, {"$set": {"onboarding_complete": True}})
        updated_user["onboarding_complete"] = True

    return _user_response_from_doc(updated_user)

@router.post('/verify-email')
async def verify_email(current_user: dict = Depends(get_current_user)):
    await db.users.update_one({'_id': ObjectId(current_user['id'])}, {'$set': {'email_verified': True}})
    return {'email_verified': True}

@router.post('/verify-company')
async def verify_company(current_user: dict = Depends(get_current_user)):
    await db.users.update_one({'_id': ObjectId(current_user['id'])}, {'$set': {'company_verified': True}})
    # Keep the verification claim on every existing requisition sourced from
    # the employer record, so candidate-facing badges never go stale.
    await db.jobs.update_many(
        {'employer_id': current_user['id']},
        {'$set': {'company_verified': True}},
    )
    return {'company_verified': True}
