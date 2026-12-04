import os
import json
import asyncio
import google.generativeai as genai
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional
from app.api.deps import get_current_user

router = APIRouter(prefix="/ai", tags=["AI"])

genai.configure(api_key=os.getenv("GEMINI_API_KEY", ""))
_model = genai.GenerativeModel("gemini-1.5-flash")

# Fallback skills by role for instant response when API is slow
ROLE_SKILL_MAP = {
    "Software Developer": ["Git", "REST APIs", "SQL", "Docker", "CI/CD", "System Design", "Testing", "Agile"],
    "Frontend Developer": ["TypeScript", "React", "Vue.js", "Tailwind CSS", "Next.js", "GraphQL", "Testing", "Figma"],
    "Backend Developer": ["PostgreSQL", "Redis", "Docker", "Kubernetes", "AWS", "Microservices", "System Design", "CI/CD"],
    "Full-Stack Developer": ["React", "Node.js", "PostgreSQL", "Docker", "AWS", "GraphQL", "TypeScript", "CI/CD"],
    "Data Analyst": ["SQL", "Python", "Pandas", "Tableau", "Excel", "PostgreSQL", "Data Visualization", "Statistics"],
    "Data Scientist": ["Python", "TensorFlow", "PyTorch", "Pandas", "SQL", "Statistics", "MLOps", "Docker"],
    "DevOps Engineer": ["AWS", "Docker", "Kubernetes", "Terraform", "CI/CD", "Linux", "Prometheus", "Python"],
    "Machine Learning Engineer": ["Python", "TensorFlow", "PyTorch", "MLOps", "Docker", "Kubernetes", "AWS", "MLflow"],
    "Cloud Architect": ["AWS", "Azure", "GCP", "Terraform", "Kubernetes", "Docker", "System Design", "Linux"],
}

def get_fallback_skills(target_roles: List[str], current_skills: List[str]) -> List[str]:
    """Instant fallback skills based on target roles"""
    suggested = set()
    for role in target_roles:
        for key, skills in ROLE_SKILL_MAP.items():
            if key.lower() in role.lower() or role.lower() in key.lower():
                for s in skills:
                    if s.lower() not in [cs.lower() for cs in current_skills]:
                        suggested.add(s)
    return list(suggested)[:10]

class SuggestIn(BaseModel):
    resume_text: str

class JDIn(BaseModel):
    title: str
    company: str
    skills: str = ""

class SkillSuggestIn(BaseModel):
    target_roles: List[str] = []
    current_skills: List[str] = []
    experience_level: Optional[str] = None
    career_level: Optional[str] = None

@router.post("/profile-suggestions")
async def profile_suggestions(body: SuggestIn, current_user: dict = Depends(get_current_user)):
    try:
        resp = await asyncio.wait_for(
            asyncio.to_thread(_model.generate_content, f"Extract skills, experience level, and a short professional bio from this resume. Return JSON with keys skills(list), experience(string), bio(string).\n\n{body.resume_text}"),
            timeout=10.0
        )
        return {"suggestions": resp.text}
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="AI request timed out")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/job-description")
async def job_description(body: JDIn, current_user: dict = Depends(get_current_user)):
    try:
        resp = await asyncio.wait_for(
            asyncio.to_thread(_model.generate_content, f"Write a concise job description for {body.title} at {body.company}. Required skills: {body.skills}."),
            timeout=10.0
        )
        return {"description": resp.text}
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="AI request timed out")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/suggest-skills")
async def suggest_skills(body: SkillSuggestIn, current_user: dict = Depends(get_current_user)):
    try:
        roles = ", ".join(body.target_roles) if body.target_roles else "general software development"
        current = ", ".join(body.current_skills) if body.current_skills else "none"
        exp = body.experience_level or body.career_level or "not specified"
        
        prompt = f"""Based on the following profile, suggest 10 relevant technical and professional skills that would be valuable for someone targeting these roles.

Target Roles: {roles}
Current Skills: {current}
Experience Level: {exp}

Return a JSON object with a "skills" key containing an array of skill strings. Focus on specific, marketable skills that complement the current skill set and align with the target roles. Include a mix of technical skills, tools, and professional competencies.

Example format: {{"skills": ["Kubernetes", "System Design", "AWS", "CI/CD", "Microservices", "PostgreSQL", "GraphQL", "Team Leadership", "Agile", "Mentoring"]}}"""
        
        # Try AI with timeout, fallback to instant role-based suggestions
        try:
            resp = await asyncio.wait_for(
                asyncio.to_thread(_model.generate_content, prompt),
                timeout=8.0
            )
            try:
                result = json.loads(resp.text)
                skills = result.get("skills", [])
            except json.JSONDecodeError:
                skills = [s.strip() for s in resp.text.split("\n") if s.strip() and not s.strip().startswith("{") and not s.strip().startswith("}")]
                skills = [s.replace("- ", "").replace("* ", "") for s in skills[:15]]
        except (asyncio.TimeoutError, Exception):
            # Instant fallback
            skills = get_fallback_skills(body.target_roles, body.current_skills)
        
        return {"skills": skills[:10]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
