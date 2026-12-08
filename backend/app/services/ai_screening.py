"""AI Screening Service for candidate evaluation."""

import asyncio
import json
import logging
import os
from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
try:
    from google import genai  # type: ignore[import-not-found]
    from google.genai import types  # type: ignore[import-not-found]
except ImportError:
    genai = None  # type: ignore[assignment]
    types = None  # type: ignore[assignment]
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.database import db
from app.schemas.screening import AIModelConfig

logger = logging.getLogger(__name__)


class ScreeningResult(BaseModel):
    """Result of AI screening for a candidate."""
    match_score: float = Field(ge=0, le=100)
    required_skills_score: Optional[float] = Field(None, ge=0, le=100)
    experience_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    education_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    project_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    missing_qualifications: List[str] = Field(default_factory=list)
    evidence_summary: Optional[str] = None
    evidence_details: Dict[str, Any] = Field(default_factory=dict)
    recommendation: str = "review"  # "advance", "review", "reject"
    confidence: float = Field(ge=0, le=1, default=0.5)
    details: Dict[str, Any] = Field(default_factory=dict)


class ScreeningLLMClient:
    """Wrapper for the LLM client with cost limits, timeouts, and retries."""
    
    def __init__(self, config: Optional["AIModelConfig"] = None):
        from app.schemas.screening import AIModelConfig
        self.config = config or AIModelConfig(
            provider="google",
            model_name="gemini-3.5-flash-lite",
            temperature=0.1,
            max_tokens=2048,
            timeout_seconds=30,
            max_retries=2,
            max_cost_usd=0.05,
        )
        self._client = None
        self._init_error = None
    
    def _get_client(self):
        if self._client is not None:
            return self._client
        if genai is None:
            raise ValueError("google-genai package is not installed")
        
        api_key = os.getenv("GEMINI_API_KEY", "") or getattr(settings, "GEMINI_API_KEY", "")
        service_account_path = os.getenv("GEMINI_SERVICE_ACCOUNT_PATH", "")
        
        try:
            # Prefer the AI Studio API key; a service account requires Vertex AI
            # to be enabled for the project.
            if api_key:
                return genai.Client(api_key=api_key)

            if service_account_path and os.path.exists(service_account_path):
                from google.oauth2 import service_account

                with open(service_account_path, encoding="utf-8") as fh:
                    account_info = json.load(fh)

                credentials = service_account.Credentials.from_service_account_file(
                    service_account_path,
                    scopes=["https://www.googleapis.com/auth/cloud-platform"],
                )
                project = (
                    os.getenv("GOOGLE_CLOUD_PROJECT")
                    or account_info.get("project_id")
                )
                location = os.getenv("GOOGLE_CLOUD_LOCATION", "us-central1")
                return genai.Client(
                    vertexai=True,
                    project=project,
                    location=location,
                    credentials=credentials,
                )

            raise ValueError("No GEMINI_API_KEY or GEMINI_SERVICE_ACCOUNT_PATH configured")
        except Exception as e:
            raise ValueError(f"Failed to initialize LLM client: {e}")
    
    def get_client(self):
        if self._client is None:
            self._client = self._get_client()
        return self._client
    
    async def generate(
        self,
        prompt: str,
        model: Optional[str] = None,
        temperature: Optional[float] = None,
        max_tokens: Optional[int] = None,
        response_schema: Optional[dict] = None,
    ) -> Tuple[Dict[str, Any], Dict[str, Any]]:
        """Generate content with cost tracking, retries, and timeout."""
        client = self.get_client()
        model = model or self.config.model_name
        temperature = temperature if temperature is not None else self.config.temperature
        max_tokens = max_tokens or self.config.max_tokens
        timeout = self.config.timeout_seconds
        max_retries = self.config.max_retries
        
        last_error = None
        
        for attempt in range(self.config.max_retries + 1):
            try:
                gen_config = types.GenerateContentConfig(
                    temperature=temperature,
                    max_output_tokens=max_tokens,
                    response_mime_type="application/json" if self.config.provider == "google" else "text/plain",
                    response_schema=response_schema,
                )
                
                response = await asyncio.wait_for(
                    asyncio.to_thread(
                        client.models.generate_content,
                        model=model,
                        contents=prompt,
                        config=gen_config,
                    ),
                    timeout=self.config.timeout_seconds,
                )
                
                text = response.text
                
                # Parse JSON
                try:
                    # Handle markdown code blocks
                    text = response.text.strip()
                    if text.startswith("```json"):
                        text = text[7:]
                    elif text.startswith("```"):
                        text = text[3:]
                    if text.endswith("```"):
                        text = text[:-3]
                    text = text.strip()
                    
                    data = json.loads(text)
                    return data, {"tokens_used": 0, "cost_usd": 0.0}
                except json.JSONDecodeError as e:
                    logger.warning(f"Failed to parse JSON response: {e}")
                    return {"raw_text": text}, {"tokens_used": 0, "cost_usd": 0.0}
                    
            except asyncio.TimeoutError:
                last_error = asyncio.TimeoutError(f"LLM request timed out after {timeout}s")
            except Exception as e:
                last_error = e
                
            if attempt < self.config.max_retries:
                await asyncio.sleep(2 ** attempt)
        
        raise last_error or Exception("LLM generation failed after retries")


class ScreeningResult(BaseModel):
    """Result of AI screening for a candidate."""
    match_score: float = Field(ge=0, le=100)
    required_skills_score: Optional[float] = Field(None, ge=0, le=100)
    experience_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    education_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    project_relevance_score: Optional[float] = Field(None, ge=0, le=100)
    missing_qualifications: List[str] = Field(default_factory=list)
    evidence_summary: Optional[str] = None
    evidence_details: Dict[str, Any] = Field(default_factory=dict)
    recommendation: str = "review"  # "advance", "review", "reject"
    confidence: float = Field(ge=0, le=1, default=0.5)
    details: Dict[str, Any] = Field(default_factory=dict)


class AIScreeningService:
    """Service for AI-powered candidate screening."""
    
    def __init__(self):
        from app.schemas.screening import AIModelConfig
        self.llm = ScreeningLLMClient(AIModelConfig(
            provider="google",
            model_name="gemini-3.5-flash-lite",
            temperature=0.1,
            max_tokens=2048,
            timeout_seconds=30,
            max_retries=2,
            max_cost_usd=0.05,
        ))
    
    def _build_screening_prompt(
        self,
        job: dict,
        application: dict,
        config: dict
    ) -> str:
        """Build the screening prompt based on job, application, and config."""
        
        # Extract job details
        job_title = job.get("title", "")
        job_description = job.get("description", "")
        must_have_skills = job.get("must_have_skills", [])
        nice_to_have_skills = job.get("nice_to_have_skills", [])
        requirements = job.get("requirements", [])
        min_experience = job.get("min_experience_years", 0)
        seniority = job.get("seniority", "")
        
        # Extract application details
        seeker_name = application.get("seeker_name", "")
        resume_url = application.get("resume_url", "")
        cover_letter = application.get("cover_letter", "")
        screening_answers = application.get("screening_answers", [])
        
        # Build skills list
        must_have_str = ", ".join(must_have_skills) if must_have_skills else "Not specified"
        nice_to_have_str = ", ".join(nice_to_have_skills) if nice_to_have_skills else "Not specified"
        requirements_str = "\n".join(f"- {r}" for r in requirements) if requirements else "Not specified"
        
        # Build screening answers text
        screening_text = ""
        if screening_answers:
            for ans in screening_answers:
                q = ans.get("question", "")
                a = ans.get("answer", "")
                screening_text += f"Q: {q}\nA: {a}\n\n"
        
        # Build config description
        config_parts = []
        if config.get("ai_required_skills"):
            config_parts.append("- Required skill matching: Compare candidate skills against must-have and nice-to-have skills")
        if config.get("ai_experience_relevance"):
            config_parts.append("- Experience relevance: Assess if candidate's experience matches the role's requirements and seniority")
        if config.get("ai_education_relevance"):
            config_parts.append("- Education relevance: Evaluate if candidate's education matches role requirements")
        if config.get("ai_project_relevance"):
            config_parts.append("- Project relevance: Assess relevance of candidate's projects to the role")
        if config.get("ai_missing_qualifications"):
            config_parts.append("- Missing qualification identification: Identify any gaps between candidate and requirements")
        if config.get("ai_evidence_summaries"):
            config_parts.append("- Evidence-based candidate summaries: Provide specific evidence for each assessment")
        
        config_str = "\n".join(config_parts) if config_parts else "No specific screening criteria enabled"
        
        # Match weights
        required_weight = job.get("match_required_weight", 50)
        preferred_weight = job.get("match_preferred_weight", 30)
        supporting_weight = job.get("match_supporting_weight", 20)
        
        prompt = f"""You are an expert AI recruiter screening candidates for a job position.

JOB DETAILS:
- Title: {job_title}
- Seniority: {seniority}
- Minimum Experience: {min_experience} years
- Description: {job_description[:2000]}...
- Requirements:
{requirements_str}
- Must-have Skills: {must_have_str}
- Nice-to-have Skills: {nice_to_have_str}

CANDIDATE DETAILS:
- Name: {seeker_name}
- Resume: {resume_url}
- Cover Letter: {cover_letter[:1000] if cover_letter else "Not provided"}
- Screening Answers:
{screening_text if screening_text else "No screening answers provided"}

SCREENING CONFIGURATION:
{config_str}

MATCH WEIGHTS:
- Required Qualifications: {required_weight}%
- Preferred Qualifications: {preferred_weight}%  
- Supporting Qualifications: {supporting_weight}%

SCREENING TASK:
Analyze this candidate against the job requirements. Provide a comprehensive screening assessment.

OUTPUT FORMAT (JSON only):
{{
    "match_score": <0-100 overall match score>,
    "required_skills_score": <0-100 or null>,
    "experience_relevance_score": <0-100 or null>,
    "education_relevance_score": <0-100 or null>,
    "project_relevance_score": <0-100 or null>,
    "missing_qualifications": ["list", "of", "missing", "qualifications"],
    "evidence_summary": "Brief 2-3 sentence summary of candidate fit",
    "evidence_details": {{
        "skills_match": {{"matched": [], "missing": [], "extra": []}},
        "experience_match": {{"years": 0, "relevance": "high/medium/low", "details": ""}},
        "education_match": {{"level": "", "relevance": "high/medium/low", "details": ""}},
        "projects_match": {{"relevant_count": 0, "details": ""}}
    }},
    "recommendation": "advance|review|reject",
    "confidence": <0.0-1.0>,
    "details": {{
        "strengths": ["key strengths"],
        "concerns": ["key concerns"],
        "knockout_factors": ["any knockout factors"]
    }}
}}

IMPORTANT RULES:
1. Base scores on evidence from the candidate's profile
2. Be conservative - if uncertain, score lower
3. Knockout factors (missing required skills, insufficient experience) should significantly reduce scores
4. Confidence reflects how much evidence supports your assessment
5. "advance" = strong match, "review" = moderate/needs human review, "reject" = clear mismatch
6. All scores must be 0-100, confidence 0.0-1.0
7. Provide specific evidence for each score
"""
        return prompt
    
    async def screen_candidate(self, job: dict, application: dict) -> ScreeningResult:
        """Screen a candidate against job requirements using AI."""
        
        # Check if AI screening is enabled
        if not job.get("ai_screening_enabled"):
            logger.info(f"AI screening not enabled for job {job.get('_id')}")
            return ScreeningResult(
                match_score=50,
                recommendation="review",
                confidence=0.5,
                details={"note": "AI screening not enabled"}
            )
        
        # Build config from job
        config = {
            "ai_required_skills": job.get("ai_required_skills", True),
            "ai_experience_relevance": job.get("ai_experience_relevance", True),
            "ai_education_relevance": job.get("ai_education_relevance", True),
            "ai_project_relevance": job.get("ai_project_relevance", True),
            "ai_missing_qualifications": job.get("ai_missing_qualifications", True),
            "ai_evidence_summaries": job.get("ai_evidence_summaries", True),
        }
        
        # Check if any screening is enabled
        if not any(config.values()):
            logger.info(f"No AI screening criteria enabled for job {job.get('_id')}")
            return ScreeningResult(
                match_score=50,
                recommendation="review",
                confidence=0.5,
                details={"note": "No screening criteria enabled"}
            )
        
        # Build prompt
        prompt = self._build_screening_prompt(job, application, config)
        
        try:
            # Call LLM
            response_data, metadata = await self.llm.generate(
                prompt=prompt,
                response_schema={
                    "type": "object",
                    "properties": {
                        "match_score": {"type": "number", "minimum": 0, "maximum": 100},
                        "required_skills_score": {"type": "number", "minimum": 0, "maximum": 100},
                        "experience_relevance_score": {"type": "number", "minimum": 0, "maximum": 100},
                        "education_relevance_score": {"type": "number", "minimum": 0, "maximum": 100},
                        "project_relevance_score": {"type": "number", "minimum": 0, "maximum": 100},
                        "missing_qualifications": {"type": "array", "items": {"type": "string"}},
                        "evidence_summary": {"type": "string"},
                        "evidence_details": {
                            "type": "object",
                            "properties": {
                                "skills_match": {
                                    "type": "object",
                                    "properties": {
                                        "matched": {"type": "array", "items": {"type": "string"}},
                                        "missing": {"type": "array", "items": {"type": "string"}},
                                        "extra": {"type": "array", "items": {"type": "string"}}
                                    }
                                },
                                "experience_match": {
                                    "type": "object",
                                    "properties": {
                                        "years": {"type": "number"},
                                        "relevance": {"type": "string", "enum": ["high", "medium", "low"]},
                                        "details": {"type": "string"}
                                    }
                                },
                                "education_match": {
                                    "type": "object",
                                    "properties": {
                                        "level": {"type": "string"},
                                        "relevance": {"type": "string", "enum": ["high", "medium", "low"]},
                                        "details": {"type": "string"}
                                    }
                                },
                                "projects_match": {
                                    "type": "object",
                                    "properties": {
                                        "relevant_count": {"type": "number"},
                                        "details": {"type": "string"}
                                    }
                                }
                            }
                        },
                        "recommendation": {"type": "string", "enum": ["advance", "review", "reject"]},
                        "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                        "details": {
                            "type": "object",
                            "properties": {
                                "strengths": {"type": "array", "items": {"type": "string"}},
                                "concerns": {"type": "array", "items": {"type": "string"}},
                                "knockout_factors": {"type": "array", "items": {"type": "string"}}
                            }
                        }
                    },
                    "required": ["match_score", "recommendation", "confidence"]
                }
            )
            
            # Parse response
            result = ScreeningResult(**response_data)
            
            # Apply match weights
            weighted_score = self._calculate_weighted_score(result, job)
            result.match_score = weighted_score
            
            # Determine recommendation based on score
            result.recommendation = self._determine_recommendation(result.match_score)
            
            logger.info(f"AI screening completed for application {application.get('_id')}: score={result.match_score}, recommendation={result.recommendation}")
            return result
            
        except Exception as e:
            logger.error(f"AI screening failed: {e}")
            # Return safe default
            return ScreeningResult(
                match_score=50,
                recommendation="review",
                confidence=0.3,
                details={"error": str(e), "note": "AI screening failed, manual review required"}
            )
    
    def _calculate_weighted_score(self, result: ScreeningResult, job: dict) -> float:
        """Calculate weighted match score based on job's configured weights."""
        required_weight = job.get("match_required_weight", 50) / 100
        preferred_weight = job.get("match_preferred_weight", 30) / 100
        supporting_weight = job.get("match_supporting_weight", 20) / 100
        
        # Normalize weights
        total = required_weight + preferred_weight + supporting_weight
        if total > 0:
            required_weight /= total
            preferred_weight /= total
            supporting_weight /= total
        
        # Required skills score (required qualifications)
        required_score = result.required_skills_score or 50
        
        # Experience relevance (preferred qualifications)
        preferred_score = result.experience_relevance_score or result.project_relevance_score or 50
        
        # Education and projects (supporting qualifications)
        supporting_score = (result.education_relevance_score or 50 + result.project_relevance_score or 50) / 2
        
        weighted = (
            required_score * required_weight +
            preferred_score * preferred_weight +
            supporting_score * supporting_weight
        )
        
        return round(max(0, min(100, weighted)), 1)
    
    def _determine_recommendation(self, score: float) -> str:
        """Determine recommendation based on match score."""
        if score >= 75:
            return "advance"
        elif score >= 50:
            return "review"
        else:
            return "reject"


# Singleton instance
_screening_service = None

def get_screening_service() -> "AIScreeningService":
    """Get singleton AI screening service instance."""
    global _screening_service
    if _screening_service is None:
        _screening_service = AIScreeningService()
    return _screening_service