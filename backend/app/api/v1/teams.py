"""Team/Organization management endpoints."""

from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Depends
from bson import ObjectId
from pydantic import BaseModel, EmailStr, Field

from app.api.deps import get_current_user, require_roles
from app.core.database import db
from app.schemas.user import UserRole
from app.utils.email import send_invite_email

router = APIRouter(prefix="/teams", tags=["Team Management"])


class TeamMemberCreate(BaseModel):
    email: EmailStr
    full_name: str = Field(..., min_length=1)
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    job_designation: str = Field(..., min_length=1)
    department: str = Field(..., min_length=1)
    employee_id: Optional[str] = None
    reporting_manager: Optional[str] = None
    role: str = Field(..., pattern="^(owner|admin|recruiter|hiring_manager|viewer)$")
    message: Optional[str] = None
    send_invitation_email: bool = True
    invitation_expiry_days: Optional[int] = 7
    welcome_message: Optional[str] = None


class TeamMemberUpdate(BaseModel):
    role: Optional[str] = Field(None, pattern="^(owner|admin|recruiter|hiring_manager|viewer)$")
    status: Optional[str] = Field(None, pattern="^(active|pending|invited)$")


class TeamMemberResponse(BaseModel):
    id: str
    email: str
    full_name: str
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    job_designation: Optional[str] = None
    department: Optional[str] = None
    employee_id: Optional[str] = None
    reporting_manager: Optional[str] = None
    role: str
    status: str
    avatar_url: Optional[str] = None
    joined_at: Optional[datetime] = None
    invited_at: Optional[datetime] = None
    invited_by: Optional[str] = None
    email_status: Optional[str] = None


class TeamResponse(BaseModel):
    id: str
    name: str
    owner_id: str
    members: List[TeamMemberResponse]
    created_at: datetime
    updated_at: datetime


async def get_user_team(employer_id: str) -> Optional[dict]:
    """Get the team for an employer (first team they own or are member of)."""
    team = await db.teams.find_one({
        "$or": [
            {"owner_id": employer_id},
            {"members.user_id": employer_id}
        ]
    })
    return team


async def ensure_team_exists(employer_id: str, employer_name: str, employer_email: str = "") -> dict:
    """Get or create a team for the employer."""
    team = await get_user_team(employer_id)
    if team:
        # Update owner's email if provided and different
        if employer_email:
            owner_updated = False
            for member in team.get("members", []):
                if member.get("user_id") == employer_id:
                    if member.get("email") != employer_email:
                        member["email"] = employer_email
                        owner_updated = True
                        break
            if owner_updated:
                await db.teams.update_one(
                    {"_id": team["_id"] if "_id" in team else team["id"]},
                    {"$set": {"members": team["members"], "updated_at": datetime.now(timezone.utc)}}
                )
        return team
    
    now = datetime.now(timezone.utc)
    team_doc = {
        "name": f"{employer_name}'s Team",
        "owner_id": employer_id,
        "members": [{
            "user_id": employer_id,
            "email": employer_email,
            "full_name": employer_name,
            "role": "owner",
            "status": "active",
            "avatar_url": None,
            "joined_at": now,
            "invited_at": None,
            "invited_by": None,
        }],
        "created_at": now,
        "updated_at": now,
    }
    result = await db.teams.insert_one(team_doc)
    team_doc["id"] = str(result.inserted_id)
    return team_doc


@router.get("", response_model=TeamResponse)
async def get_my_team(current_user: dict = Depends(require_roles(["employer", "admin"]))):
    """Get the current user's team."""
    team = await ensure_team_exists(current_user["id"], current_user.get("full_name", "Team Owner"), current_user.get("email", ""))
    return team


@router.get("/members", response_model=List[TeamMemberResponse])
async def get_team_members(current_user: dict = Depends(require_roles(["employer", "admin"]))):
    """Get all team members."""
    team = await ensure_team_exists(current_user["id"], current_user.get("full_name", "Team Owner"), current_user.get("email", ""))
    members = team.get("members", [])
    # Add id field if missing
    import uuid
    for member in members:
        if "id" not in member:
            member["id"] = str(uuid.uuid4())
    return members


@router.post("/invite", response_model=TeamMemberResponse, status_code=status.HTTP_201_CREATED)
async def invite_member(
    invite: TeamMemberCreate,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Invite a new team member."""
    team = await get_user_team(current_user["id"])
    if not team:
        team = await ensure_team_exists(current_user["id"], current_user.get("full_name", "Team Owner"), current_user.get("email", ""))
    
    # Check if already a member
    for member in team.get("members", []):
        if member.get("email") == invite.email:
            raise HTTPException(status_code=400, detail="User is already a team member")
    
    # Check if user exists in system
    existing_user = await db.users.find_one({"email": invite.email})
    
    now = datetime.now(timezone.utc)
    member_id = str(ObjectId())
    new_member = {
        "id": member_id,
        "user_id": str(existing_user["_id"]) if existing_user else None,
        "email": invite.email,
        "full_name": invite.full_name or (existing_user.get("full_name") if existing_user else invite.email.split("@")[0]),
        "phone": invite.phone,
        "avatar_url": invite.avatar_url or (existing_user.get("avatar_url") if existing_user else None),
        "job_designation": invite.job_designation,
        "department": invite.department,
        "employee_id": invite.employee_id,
        "reporting_manager": invite.reporting_manager,
        "role": invite.role,
        "status": "pending" if not existing_user else "active",
        "joined_at": now if existing_user else None,
        "invited_at": now,
        "invited_by": current_user["id"],
    }
    
    await db.teams.update_one(
        {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
        {"$push": {"members": new_member}, "$set": {"updated_at": now}}
    )
    
    # Send invitation email if requested
    email_status: Optional[str] = None
    if invite.send_invitation_email:
        _, email_status = send_invite_email(
            to_email=invite.email,
            inviter_name=current_user.get("full_name", "A teammate"),
            inviter_email=current_user.get("email", ""),
            role=invite.role,
            welcome_message=invite.welcome_message,
        )
    
    new_member["email_status"] = email_status
    return new_member


@router.patch("/members/{member_id}", response_model=TeamMemberResponse)
async def update_member(
    member_id: str,
    update: TeamMemberUpdate,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Update a team member's role or status."""
    team = await get_user_team(current_user["id"])
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # Ensure all members have a persistent id stored in MongoDB
    members = team.get("members", [])
    needs_id_fix = False
    for member in members:
        if not member.get("id"):
            member["id"] = str(ObjectId())
            needs_id_fix = True
    if needs_id_fix:
        await db.teams.update_one(
            {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
            {"$set": {"members": members, "updated_at": datetime.now(timezone.utc)}}
        )
    
    member_index = None
    for i, member in enumerate(members):
        if member.get("id") == member_id:
            member_index = i
            break
    
    if member_index is None:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member = members[member_index]
    
    # Prevent owner from being demoted
    if member.get("role") == "owner" and update.role and update.role != "owner":
        raise HTTPException(status_code=400, detail="Cannot change owner role")
    
    # Prevent non-owners from promoting to owner
    if update.role == "owner" and current_user["id"] != team.get("owner_id"):
        raise HTTPException(status_code=403, detail="Only the team owner can assign owner role")
    
    update_data = update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        member[key] = value
    
    now = datetime.now(timezone.utc)
    if update_data.get("status") == "active" and not member.get("joined_at"):
        member["joined_at"] = now
    
    await db.teams.update_one(
        {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
        {"$set": {f"members.{member_index}": member, "updated_at": now}}
    )
    
    return member


@router.delete("/members/{member_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_member(
    member_id: str,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Remove a team member."""
    team = await get_user_team(current_user["id"])
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # Ensure all members have a persistent id stored in MongoDB
    members = team.get("members", [])
    needs_id_fix = False
    for member in members:
        if not member.get("id"):
            member["id"] = str(ObjectId())
            needs_id_fix = True
    if needs_id_fix:
        await db.teams.update_one(
            {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
            {"$set": {"members": members, "updated_at": datetime.now(timezone.utc)}}
        )
    
    member_index = None
    for i, member in enumerate(members):
        if member.get("id") == member_id:
            member_index = i
            break
    
    if member_index is None:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member = members[member_index]
    
    # Prevent owner from being removed
    if member.get("role") == "owner":
        raise HTTPException(status_code=400, detail="Cannot remove team owner")
    
    await db.teams.update_one(
        {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
        {"$pull": {"members": {"id": member_id}}, "$set": {"updated_at": datetime.now(timezone.utc)}}
    )


@router.post("/members/{member_id}/resend-invite", response_model=TeamMemberResponse)
async def resend_invite(
    member_id: str,
    current_user: dict = Depends(require_roles(["employer", "admin"])),
):
    """Resend invitation to a team member."""
    team = await get_user_team(current_user["id"])
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")
    
    # Ensure all members have a persistent id stored in MongoDB
    members = team.get("members", [])
    needs_id_fix = False
    for member in members:
        if not member.get("id"):
            member["id"] = str(ObjectId())
            needs_id_fix = True
    if needs_id_fix:
        await db.teams.update_one(
            {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
            {"$set": {"members": members, "updated_at": datetime.now(timezone.utc)}}
        )
    
    member_index = None
    for i, member in enumerate(members):
        if member.get("id") == member_id:
            member_index = i
            break
    
    if member_index is None:
        raise HTTPException(status_code=404, detail="Member not found")
    
    member = members[member_index]
    
    now = datetime.now(timezone.utc)
    member["invited_at"] = now
    member["invited_by"] = current_user["id"]
    
    await db.teams.update_one(
        {"_id": ObjectId(team["_id"]) if "_id" in team else ObjectId(team["id"])},
        {"$set": {f"members.{member_index}": member, "updated_at": now}}
    )
    
    # Resend invitation email
    email_status: Optional[str] = None
    _, email_status = send_invite_email(
        to_email=member.get("email", ""),
        inviter_name=current_user.get("full_name", "A teammate"),
        inviter_email=current_user.get("email", ""),
        role=member.get("role", "member"),
        welcome_message=member.get("welcome_message"),
    )
    
    member["email_status"] = email_status
    return member