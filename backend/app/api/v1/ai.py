import os
import json
import asyncio
import logging
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional
from app.api.deps import get_current_user

router = APIRouter(prefix="/ai", tags=["AI"])

# Use the new google-genai SDK which supports OAuth tokens (AQ...) via service account
try:
    from google import genai
    from google.genai import types
    
    # Initialize client - supports both AIza... API keys and AQ... OAuth tokens via service account
    _gemini_client = None
    _init_error = None
    
    def _get_client():
        global _gemini_client, _init_error
        if _gemini_client is not None:
            return _gemini_client
        if _init_error is not None:
            raise _init_error
            
        api_key = os.getenv("GEMINI_API_KEY", "")
        service_account_path = os.getenv("GEMINI_SERVICE_ACCOUNT_PATH", "")
        
        try:
            # Prefer an AI Studio API key. Service accounts require Vertex AI
            # to be enabled for the project.
            if api_key:
                from google import genai
                client = genai.Client(api_key=api_key)
            elif service_account_path and os.path.exists(service_account_path):
                import json

                from google import genai
                from google.oauth2 import service_account

                with open(service_account_path, encoding="utf-8") as fh:
                    account_info = json.load(fh)

                credentials = service_account.Credentials.from_service_account_file(
                    service_account_path,
                    scopes=["https://www.googleapis.com/auth/cloud-platform"],
                )
                client = genai.Client(
                    vertexai=True,
                    project=os.getenv("GOOGLE_CLOUD_PROJECT") or account_info.get("project_id"),
                    location=os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1"),
                    credentials=credentials,
                )
            else:
                raise ValueError("No GEMINI_API_KEY or GEMINI_SERVICE_ACCOUNT_PATH configured")
            
            _gemini_client = client
            return client
        except Exception as e:
            _init_error = e
            raise
            
except ImportError:
    _gemini_client = None
    _init_error = ImportError("google-genai not installed. Run: pip install google-genai")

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

class JobDescriptionIn(BaseModel):
    title: str
    department: str
    experience_level: str
    skills: List[str] = []
    seniority: Optional[str] = None

async def _generate_content(prompt: str, timeout: float = 15.0) -> str:
    """Generate content using the new google-genai SDK."""
    if _gemini_client is None and _init_error is not None:
        raise _init_error
    
    client = _get_client()
    
    try:
        response = await asyncio.wait_for(
            asyncio.to_thread(
                client.models.generate_content,
                model="gemini-3.5-flash-lite",
                contents=prompt,
            ),
            timeout=timeout,
        )
        return response.text
    except asyncio.TimeoutError:
        raise
    except Exception as e:
        raise e

@router.post("/generate-job-description")
async def generate_job_description(body: JobDescriptionIn, current_user: dict = Depends(get_current_user)):
    """Generate a comprehensive job description with all sections."""
    try:
        skills_str = ", ".join(body.skills) if body.skills else "Not specified"
        seniority = body.seniority or body.experience_level
        
        prompt = f"""Generate a comprehensive job description for a {body.title} position in the {body.department} department.

Required Experience Level: {body.experience_level}
Seniority: {seniority}
Required Skills: {skills_str}

Return a JSON object with the following keys. Each value must be a single string or array - NO DUPLICATE CONTENT, NO REPEATED SECTIONS:
1. short_summary: A concise 150-250 character summary for job cards/search results
2. detailed_description: Full job description with these EXACT section headers (use ## for headers):
   ## About the Role
   [2-3 sentences]
   ## About the Team
   [2-3 sentences]
   ## Key Responsibilities
   [bullet points]
   ## Expectations
   [bullet points]
   ## What Success Looks Like
   [bullet points]
3. key_responsibilities: Array of 5-8 specific, measurable responsibilities (NO MARKDOWN, just plain strings)
4. day_to_day_activities: Array of 4-6 typical daily activities (NO MARKDOWN)
5. role_expectations: Single string describing expectations
6. required_deliverables: Array of 3-5 concrete deliverables (NO MARKDOWN)
7. team_project_info: Information about team, projects, tech stack
8. reporting_to: Typical reporting line (e.g., "Engineering Manager", "Technical Lead")

IMPORTANT: Return ONLY valid JSON. No extra text, no markdown outside the detailed_description field, no duplicate content."""

        try:
            resp_text = await _generate_content(prompt, timeout=15.0)
            # Strip markdown code blocks if present
            resp_text = resp_text.strip()
            if resp_text.startswith('```json'):
                resp_text = resp_text[7:]
            if resp_text.startswith('```'):
                resp_text = resp_text[3:]
            if resp_text.endswith('```'):
                resp_text = resp_text[:-3]
            resp_text = resp_text.strip()
            try:
                result = json.loads(resp_text)
            except json.JSONDecodeError:
                import re
                json_match = re.search(r'\{.*\}', resp_text, re.DOTALL)
                if json_match:
                    result = json.loads(json_match.group())
                else:
                    raise ValueError("Could not parse JSON from AI response")
        except (asyncio.TimeoutError, Exception):
            result = _fallback_job_description(body.title, body.department, body.experience_level, body.skills, seniority)

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _fallback_job_description(title: str, department: str, experience_level: str, skills: List[str], seniority: str) -> dict:
    """Template-based fallback when AI is unavailable."""
    skills_str = ", ".join(skills) if skills else "relevant technologies"
    
    return {
        "short_summary": f"We are looking for a {title} to join our {department} team. You will work with {skills_str} to build scalable solutions and drive impact.",
        "detailed_description": f"""## About the Role
We are seeking a {title} to join our {department} team. This is a {experience_level} position with {seniority} responsibilities.

## About the Team
Our {department} team builds and maintains critical systems that power our platform. We value collaboration, innovation, and technical excellence.

## Responsibilities
- Design, develop, and maintain scalable applications
- Collaborate with cross-functional teams
- Write clean, maintainable, and well-tested code
- Participate in code reviews and architectural discussions
- Mentor junior team members

## Expectations
- Deliver high-quality code on schedule
- Continuously improve technical skills
- Communicate effectively with stakeholders
- Contribute to team culture and best practices

## What Success Looks Like
- On-time delivery of features with high quality
- Positive impact on system performance and reliability
- Effective collaboration across teams
- Growth in technical and leadership capabilities""",
        "key_responsibilities": [
            f"Design and develop {title.lower()} solutions using {', '.join(skills[:3]) if skills else 'relevant technologies'}",
            "Collaborate with product managers and designers to define requirements",
            "Write clean, maintainable, and well-tested code",
            "Participate in code reviews and architectural discussions",
            "Debug and resolve production issues",
            "Mentor junior team members and share knowledge",
            "Contribute to technical documentation and best practices",
            "Stay current with industry trends and emerging technologies",
        ],
        "day_to_day_activities": [
            "Morning standup and sprint planning",
            "Feature development and implementation",
            "Code reviews and pair programming",
            "Debugging and troubleshooting",
            "Technical discussions and architecture planning",
            "Documentation and knowledge sharing",
        ],
        "role_expectations": f"Deliver high-quality {title.lower()} solutions, collaborate effectively with cross-functional teams, continuously grow technical expertise, and contribute to team success.",
        "required_deliverables": [
            "Well-documented, production-ready code",
            "Technical design documents for major features",
            "Regular progress updates and demos",
            "Post-implementation reviews and retrospectives",
        ],
        "team_project_info": f"You will be part of the {department} team working on our core platform. We use modern technologies including {', '.join(skills[:5]) if skills else 'modern tech stack'} and follow agile development practices.",
        "reporting_to": "Engineering Manager" if "Engineering" in department else f"{department} Manager",
    }


@router.post("/profile-suggestions")
async def profile_suggestions(body: SuggestIn, current_user: dict = Depends(get_current_user)):
    try:
        prompt = f"Extract skills, experience level, and a short professional bio from this resume. Return JSON with keys skills(list), experience(string), bio(string).\n\n{body.resume_text}"
        resp_text = await _generate_content(prompt, timeout=10.0)
        return {"suggestions": resp_text}
    except asyncio.TimeoutError:
        raise HTTPException(status_code=504, detail="AI request timed out")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/job-description")
async def job_description(body: JDIn, current_user: dict = Depends(get_current_user)):
    try:
        prompt = f"Write a concise job description for {body.title} at {body.company}. Required skills: {body.skills}."
        resp_text = await _generate_content(prompt, timeout=10.0)
        return {"description": resp_text}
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
        
        try:
            resp_text = await _generate_content(prompt, timeout=8.0)
            try:
                result = json.loads(resp_text)
                skills = result.get("skills", [])
            except json.JSONDecodeError:
                skills = [s.strip() for s in resp_text.split("\n") if s.strip() and not s.strip().startswith("{") and not s.strip().startswith("}")]
                skills = [s.replace("- ", "").replace("* ", "") for s in skills[:15]]
        except (asyncio.TimeoutError, Exception):
            skills = get_fallback_skills(body.target_roles, body.current_skills)
        
        return {"skills": skills[:10]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


async def extract_resume_fields(resume_text: str) -> "ResumeParsedFields":
    """Extract structured fields from resume text using AI."""
    from app.schemas.resume import ResumeParsedFields
    
    if not resume_text or len(resume_text.strip()) < 50:
        return ResumeParsedFields()
    
    prompt = f"""Extract structured information from this resume text. Return ONLY a JSON object with these exact keys:
- full_name: string or null
- email: string or null
- phone: string or null
- location: string or null
- linkedin_url: string or null
- github_url: string or null
- portfolio_url: string or null
- professional_summary: string or null
- skills: array of strings
- experience: array of objects with keys: company, title, start_date, end_date, description
- education: array of objects with keys: institution, degree, field_of_study, start_year, end_year, grade
- certifications: array of strings
- languages: array of strings
- projects: array of objects with keys: name, description, technologies, url

Resume text:
{resume_text[:8000]}"""
    
    resp_text = await _generate_content(prompt, timeout=10.0)
    resp_text = resp_text.strip()
    if resp_text.startswith('```json'):
        resp_text = resp_text[7:]
    if resp_text.startswith('```'):
        resp_text = resp_text[3:]
    if resp_text.endswith('```'):
        resp_text = resp_text[:-3]
    resp_text = resp_text.strip()
    
    import json
    try:
        data = json.loads(resp_text)
    except json.JSONDecodeError:
        import re
        json_match = re.search(r'\{.*\}', resp_text, re.DOTALL)
        if json_match:
            data = json.loads(json_match.group())
        else:
            raise ValueError("Could not parse JSON from AI response")
    
    return ResumeParsedFields(**data)


@router.get("/models")
async def list_models():
    """List available Gemini models."""
    try:
        client = _get_client()
        models = []
        for m in client.models.list():
            if "generateContent" in m.supported_generation_methods:
                models.append({
                    "name": m.name,
                    "display_name": m.display_name,
                    "description": m.description,
                    "input_token_limit": m.input_token_limit,
                    "output_token_limit": m.output_token_limit,
                })
        return {"models": models}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))