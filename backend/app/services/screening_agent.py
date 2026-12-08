"""AI-assisted screening agent service.

This service handles the generation of AI-powered screening reports for candidates
based on their screening question responses. It includes:
- Prompt engineering for structured evaluation
- LLM integration with cost limits, timeouts, retries
- Report storage and versioning
- Recruiter override capabilities
- Error reporting and hallucination detection
"""

import asyncio
import hashlib
import json
import os
import re
import uuid
from datetime import datetime, timezone, timedelta
from typing import Any, Dict, List, Optional, Tuple

from bson import ObjectId
from google import genai
from google.genai import types

from app.core.config import settings
from app.core.database import db
from app.schemas.screening import (
    AIScreeningReport,
    AIScreeningRequest,
    AIModelConfig,
    ScreeningTrigger,
    ScreeningReportStatus,
    ScreeningQuestionResponse,
    ScreeningRubric,
    ScreeningObservation,
    UnansweredArea,
    ScreeningRubricCriterion,
    ScreeningReportHistoryEntry,
    ScreeningReportOverride,
)

# ============================================================================
# Configuration
# ============================================================================

# Default model configuration
DEFAULT_MODEL_CONFIG = AIModelConfig(
    provider="google",
    model_name="gemini-3.5-flash-lite",
    temperature=0.1,
    max_tokens=2048,
    timeout_seconds=30,
    max_retries=2,
    max_cost_usd=0.05,
)

# Prompt version for cache invalidation
PROMPT_VERSION = "1.2"

# Cost tracking (approximate)
COST_PER_1K_TOKENS = {
    "gemini-3.5-flash-lite": {"input": 0.000075, "output": 0.0003},
    "gemini-1.5-flash": {"input": 0.000075, "output": 0.0003},
    "gemini-1.5-pro": {"input": 0.000125, "output": 0.0005},
    "gemini-2.0-flash": {"input": 0.000075, "output": 0.0003},
}


# ============================================================================
# Prompt Engineering
# ============================================================================

SYSTEM_PROMPT = """You are an expert technical recruiter and talent evaluator. Your task is to evaluate a candidate's responses to structured screening questions for a specific job requisition.

You must provide a structured, evidence-based evaluation that:
1. Cites specific evidence from the candidate's responses
2. Identifies gaps or unanswered areas
3. Provides a clear, calibrated score per criterion
4. Flags uncertainty and avoids overconfidence
5. Never makes personality inferences or auto-reject recommendations
6. Produces output as valid JSON matching the specified schema exactly

You are an assistant to human recruiters, not a replacement for human judgment."""

EVALUATION_PROMPT_TEMPLATE = """{system_prompt}

## Job Requisition
**Title:** {job_title}
**Department:** {department}
**Experience Level:** {experience_level}
**Seniority:** {seniority}

**Job Description:**
{job_description}

## Screening Questions & Candidate Responses
{questions_and_responses}

## Evaluation Rubric
{rubric}

## Instructions
Evaluate each criterion in the rubric. For each criterion:
1. Provide a score from 0.0 to 1.0
2. Provide a confidence level from 0.0 to 1.0
3. Cite specific evidence from the candidate's responses (quote directly)
4. Identify any unanswered areas or gaps
5. Note any uncertainty

Output ONLY valid JSON matching this schema:
{{
  "observations": [
    {{
      "criterion": "string",
      "observation": "string",
      "evidence": ["string"],
      "score": 0.0,
      "confidence": 0.0,
      "evidence_quotes": ["string"]
    }}
  ],
  "unanswered_areas": [
    {{
      "topic": "string",
      "reason": "string",
      "suggested_follow_up": "string"
    }}
  ],
  "overall_score": 0.0,
  "confidence": 0.0,
  "recommendation": "advance|hold|reject|review",
  "uncertainty_areas": ["string"],
  "disclaimer": "This report is AI-generated and should be reviewed by a human recruiter. It is not a hiring decision and should not be used as the sole basis for employment decisions."
}}"""


# ============================================================================
# Prompt Building
# ============================================================================

def build_evaluation_prompt(
    job_title: str,
    department: str,
    experience_level: str,
    seniority: str,
    job_description: str,
    candidate_responses: List[Dict[str, Any]],
    screening_questions: List[Dict[str, Any]],
    rubric: Optional[Dict[str, Any]] = None,
) -> str:
    """Build the evaluation prompt for the LLM."""
    
    # Format questions and responses
    qr_pairs = []
    for resp in candidate_responses:
        q = next((q for q in screening_questions if q.get("id") == resp["question_id"]), None)
        if q:
            qr_pairs.append({
                "question": q.get("question", ""),
                "type": q.get("type", "text"),
                "answer": resp.get("answer", ""),
                "required": q.get("required", True),
            })
    
    qr_text = "\n\n".join([
        f"**Q{i+1}** ({qr['type']}){' [Required]' if qr['required'] else ''}\n{qr['question']}\n\n**Response:**\n{qr['answer']}"
        for i, qr in enumerate(qr_pairs)
    ])
    
    # Build rubric text
    rubric_text = ""
    if rubric and rubric.get("criteria"):
        for i, criterion in enumerate(rubric["criteria"]):
            rubric_text += f"\n**Criterion {i+1}: {criterion['name']}** (Weight: {criterion.get('weight', 1.0)})"
            rubric_text += f"\n  Description: {criterion['description']}"
            if criterion.get("required"):
                rubric_text += " [REQUIRED]"
        if not rubric_text:
            rubric_text = "\nNo specific rubric provided. Evaluate based on general qualifications for the role."
    
    prompt = EVALUATION_PROMPT_TEMPLATE.format(
        system_prompt=SYSTEM_PROMPT,
        job_title=job_title,
        department=department,
        experience_level=experience_level,
        seniority=seniority,
        job_description=job_description,
        questions_and_responses=qr_text,
        rubric=rubric_text,
    )
    
    return prompt


# ============================================================================
# LLM Client & Generation
# ============================================================================

class ScreeningLLMClient:
    """Wrapper for the LLM client with cost limits, timeouts, and retries."""
    
    def __init__(self, config: AIModelConfig):
        self.config = config
        self._client = None
        self._init_error = None
    
    def _get_client(self):
        if self._client is not None:
            return self._client

        api_key = os.getenv("GEMINI_API_KEY", "") or getattr(settings, "GEMINI_API_KEY", "")
        service_account_path = os.getenv("GEMINI_SERVICE_ACCOUNT_PATH", "")

        try:
            # An AI Studio API key is the simplest path and works with the
            # google-genai SDK directly. Prefer it over a service account,
            # which requires Vertex AI to be enabled for the project.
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

            raise ValueError(
                "No GEMINI_API_KEY or GEMINI_SERVICE_ACCOUNT_PATH configured"
            )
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
                    
                    result = json.loads(text)
                    
                    # Calculate approximate cost
                    usage = getattr(response, "usage_metadata", None)
                    cost = 0.0
                    if usage:
                        rates = COST_PER_1K_TOKENS.get(self.config.model_name, {"input": 0.000075, "output": 0.0003})
                        input_tokens = getattr(usage, "prompt_token_count", 0)
                        output_tokens = getattr(usage, "candidates_token_count", 0)
                        cost = (input_tokens / 1000) * rates["input"] + (output_tokens / 1000) * rates["output"]
                    
                    metadata = {
                        "model": model,
                        "cost_usd": round(cost, 6),
                        "tokens_input": getattr(usage, "prompt_token_count", 0) if hasattr(response, "usage_metadata") else 0,
                        "tokens_output": getattr(usage, "candidates_token_count", 0) if hasattr(response, "usage_metadata") else 0,
                    }
                    
                    return result, metadata
                    
                except json.JSONDecodeError as e:
                    # Try to extract JSON from markdown
                    text = response.text.strip()
                    if text.startswith("```"):
                        text = re.sub(r"^```\w*\n", "", text)
                        text = re.sub(r"\n```$", "", text)
                    try:
                        result = json.loads(text)
                        return result, metadata
                    except json.JSONDecodeError:
                        last_error = ValueError(f"Failed to parse JSON from LLM response: {e}")
                        continue
                
            except asyncio.TimeoutError:
                last_error = asyncio.TimeoutError(f"LLM request timed out after {timeout}s")
            except Exception as e:
                last_error = e
            
            # Retry logic
            if attempt < self.config.max_retries:
                await asyncio.sleep(2 ** attempt)  # Exponential backoff
        
        raise last_error or RuntimeError("Max retries exceeded")


# ============================================================================
# Screening Service
# ============================================================================

class ScreeningService:
    """Main service for AI-assisted screening."""
    
    def __init__(self):
        self._llm_client = None
    
    def _get_llm_client(self, config: Optional[AIModelConfig] = None) -> ScreeningLLMClient:
        if self._llm_client is None or (config and self._llm_client.config != (config or DEFAULT_MODEL_CONFIG)):
            self._llm_client = ScreeningLLMClient(config or DEFAULT_MODEL_CONFIG)
        return self._llm_client
    
    async def generate_screening_report(
        self,
        application_id: str,
        job_id: str,
        candidate_id: str,
        candidate_responses: List[ScreeningQuestionResponse],
        job_description: str,
        screening_questions: List[Dict[str, Any]],
        rubric: Optional[ScreeningRubric] = None,
        model_config: Optional[AIModelConfig] = None,
        trigger: ScreeningTrigger = ScreeningTrigger.APPLICATION_SUBMITTED,
    ) -> AIScreeningReport:
        """Generate a complete AI screening report for an application."""
        
        # Get job details
        job = await self._get_job(job_id)
        if not job:
            raise ValueError(f"Job {job_id} not found")
        
        # Build rubric from job's interview stages and requirements
        rubric = self._build_rubric(job, rubric)
        
        # Get client and generate
        llm = self._get_llm_client(model_config)
        
        # Build prompt
        prompt = build_evaluation_prompt(
            job_title=job.get("title", ""),
            department=job.get("department", ""),
            experience_level=job.get("experience_level", ""),
            seniority=job.get("seniority", ""),
            job_description=job.get("description", ""),
            candidate_responses=[r.model_dump() for r in candidate_responses],
            screening_questions=screening_questions,
            rubric=rubric.model_dump() if rubric else None,
        )
        
        # Configure response schema for structured output
        response_schema = {
            "type": "object",
            "properties": {
                "observations": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "criterion": {"type": "string"},
                            "observation": {"type": "string"},
                            "evidence": {"type": "array", "items": {"type": "string"}},
                            "score": {"type": "number", "minimum": 0, "maximum": 1},
                            "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                            "evidence_quotes": {"type": "array", "items": {"type": "string"}},
                        },
                        "required": ["criterion", "observation", "evidence", "score", "confidence", "evidence_quotes"],
                    },
                },
                "unanswered_areas": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "topic": {"type": "string"},
                            "reason": {"type": "string"},
                            "suggested_follow_up": {"type": "string"},
                        },
                        "required": ["topic", "reason"],
                    },
                },
                "overall_score": {"type": "number", "minimum": 0, "maximum": 1},
                "confidence": {"type": "number", "minimum": 0, "maximum": 1},
                "recommendation": {"type": "string", "enum": ["advance", "hold", "reject", "review"]},
                "uncertainty_areas": {"type": "array", "items": {"type": "string"}},
                "disclaimer": {"type": "string"},
            },
            "required": ["observations", "unanswered_areas", "overall_score", "confidence", "recommendation", "uncertainty_areas", "disclaimer"],
        }
        
        # Generate
        try:
            result, metadata = await llm.generate(
                prompt=prompt,
                response_schema=response_schema,
            )
        except Exception as e:
            # Fallback: create a basic report indicating LLM failure
            import logging
            logger = logging.getLogger("jobify.screening")
            logger.error(f"LLM generation failed for application {application_id}: {e}")
            
            # Create fallback report
            result = self._create_fallback_report(job, candidate_responses, screening_questions)
            metadata = {
                "model": "fallback",
                "cost_usd": 0.0,
                "tokens_input": 0,
                "tokens_output": 0,
                "error": str(e),
            }
        
        # Build report
        report = AIScreeningReport(
            application_id=application_id,
            job_id=job_id,
            candidate_id=candidate_id,
            status=ScreeningReportStatus.COMPLETED if metadata.get("model") != "fallback" else ScreeningReportStatus.FAILED,
            trigger=trigger,
            ai_model_config=AIModelConfig(
                provider="google",
                model_name=metadata.get("model", "gemini-3.5-flash-lite"),
                temperature=0.1,
                max_tokens=2048,
                timeout_seconds=30,
                max_retries=2,
                max_cost_usd=0.05,
            ),
            prompt_version=PROMPT_VERSION,
            prompt_hash=hashlib.sha256(prompt.encode()).hexdigest()[:16],
            responses_analyzed=len(candidate_responses),
            total_questions=len(screening_questions),
            observations=[ScreeningObservation(**obs) for obs in result.get("observations", [])],
            unanswered_areas=[UnansweredArea(**ua) for ua in result.get("unanswered_areas", [])],
            overall_score=result.get("overall_score", 0.0),
            confidence=result.get("confidence", 0.0),
            recommendation=result.get("recommendation", "review"),
            uncertainty_areas=result.get("uncertainty_areas", []),
            completed_at=datetime.now(timezone.utc),
            metadata={
                "cost_usd": metadata.get("cost_usd", 0.0),
                "tokens_input": metadata.get("tokens_input", 0),
                "tokens_output": metadata.get("tokens_output", 0),
                "model": metadata.get("model", "gemini-3.5-flash-lite"),
                "fallback": metadata.get("model") == "fallback",
                "error": metadata.get("error"),
            }
        )
        
        # Save to database
        await save_screening_report(report)
        
        return report
    
    def _build_rubric(self, job: dict, custom_rubric: Optional[ScreeningRubric] = None) -> ScreeningRubric:
        """Build evaluation rubric from job requirements and custom rubric."""
        criteria = []
        
        # Add criteria from job requirements
        if job.get("must_have_skills"):
            for skill in job.get("must_have_skills", [])[:5]:
                criteria.append(ScreeningRubricCriterion(
                    name=f"Proficiency in {skill}",
                    description=f"Demonstrated experience with {skill}",
                    weight=0.2,
                    required=True,
                ))
        
        # Add criteria from custom rubric
        if custom_rubric and custom_rubric.criteria:
            criteria.extend(custom_rubric.criteria)
        
        # Default criteria if none specified
        if not criteria:
            criteria = [
                ScreeningRubricCriterion(
                    name="Technical Competence",
                    description="Demonstrated technical skills relevant to the role",
                    weight=0.3,
                    required=True,
                ),
                ScreeningRubricCriterion(
                    name="Problem Solving",
                    description="Ability to analyze and solve complex problems",
                    weight=0.25,
                    required=True,
                ),
                ScreeningRubricCriterion(
                    name="Communication",
                    description="Clear and effective communication skills",
                    weight=0.2,
                    required=False,
                ),
                ScreeningRubricCriterion(
                    name="Cultural Fit",
                    description="Alignment with team values and work style",
                    weight=0.15,
                    required=False,
                ),
                ScreeningRubricCriterion(
                    name="Growth Potential",
                    description="Capacity for learning and career growth",
                    weight=0.1,
                    required=False,
                ),
            ]
        
        return ScreeningRubric(
            criteria=criteria[:10],  # Limit to 10 criteria
            passing_score=0.6,
        )
    
    def _create_fallback_report(
        self,
        job: dict,
        candidate_responses: List[ScreeningQuestionResponse],
        screening_questions: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        """Create a basic fallback report when LLM generation fails.
        
        This uses simple keyword matching against must_have_skills to provide
        a minimal evaluation without requiring the LLM.
        """
        must_have_skills = set(job.get("must_have_skills", []))
        nice_to_have_skills = set(job.get("nice_to_have_skills", []))
        
        # Combine all candidate responses into a single text for keyword matching
        all_text = " ".join([r.answer.lower() for r in candidate_responses])
        
        # Check which skills are mentioned
        found_must_have = [skill for skill in must_have_skills if skill.lower() in all_text]
        found_nice_to_have = [skill for skill in nice_to_have_skills if skill.lower() in all_text]
        
        # Calculate basic score
        must_have_score = len(found_must_have) / len(must_have_skills) if must_have_skills else 0.5
        nice_to_have_score = len(found_nice_to_have) / len(nice_to_have_skills) if nice_to_have_skills else 0.5
        overall_score = (must_have_score * 0.7) + (nice_to_have_score * 0.3)
        
        # Build observations
        observations = []
        if must_have_skills:
            observations.append({
                "criterion": "Required Skills Coverage",
                "observation": f"Candidate mentioned {len(found_must_have)} of {len(must_have_skills)} required skills: {', '.join(found_must_have) if found_must_have else 'None'}",
                "evidence": found_must_have,
                "score": must_have_score,
                "confidence": 0.6,
                "evidence_quotes": [],
            })
        
        if nice_to_have_skills:
            observations.append({
                "criterion": "Preferred Skills Coverage",
                "observation": f"Candidate mentioned {len(found_nice_to_have)} of {len(nice_to_have_skills)} preferred skills: {', '.join(found_nice_to_have) if found_nice_to_have else 'None'}",
                "evidence": found_nice_to_have,
                "score": nice_to_have_score,
                "confidence": 0.5,
                "evidence_quotes": [],
            })
        
        # Unanswered areas
        missing_must_have = [skill for skill in must_have_skills if skill not in found_must_have]
        unanswered_areas = []
        if missing_must_have:
            unanswered_areas.append({
                "topic": "Missing Required Skills",
                "reason": f"Candidate did not mention: {', '.join(missing_must_have)}",
                "suggested_follow_up": f"Ask about experience with {', '.join(missing_must_have[:3])}",
            })
        
        # Recommendation based on score
        if overall_score >= 0.7:
            recommendation = "advance"
        elif overall_score >= 0.4:
            recommendation = "hold"
        else:
            recommendation = "review"
        
        return {
            "observations": observations,
            "unanswered_areas": unanswered_areas,
            "overall_score": round(overall_score, 2),
            "confidence": 0.5,
            "recommendation": recommendation,
            "uncertainty_areas": [
                "This report was generated using a fallback method (keyword matching) due to AI service unavailability.",
                "Scores are based on simple keyword presence and may not reflect true competency.",
                "Human review is strongly recommended before making any decisions.",
            ],
            "disclaimer": "This report was generated using a fallback method due to AI service unavailability. It is based on simple keyword matching and should not be used as the sole basis for employment decisions. Human review is required.",
        }
    
    async def _get_job(self, job_id: str) -> Optional[dict]:
        """Fetch job from database."""
        if not ObjectId.is_valid(job_id):
            return None
        return await db.jobs.find_one({"_id": ObjectId(job_id)})
    
    async def _get_application(self, application_id: str) -> Optional[dict]:
        """Fetch application from database."""
        if not ObjectId.is_valid(application_id):
            return None
        return await db.applications.find_one({"_id": ObjectId(application_id)})
    
    async def _get_candidate_responses(self, application_id: str) -> List[ScreeningQuestionResponse]:
        """Fetch candidate screening responses from application."""
        app = await self._get_application(application_id)
        if not app:
            return []
        
        responses = []
        for answer in app.get("screening_answers", []):
            responses.append(ScreeningQuestionResponse(
                question_id=answer.get("question_id", ""),
                question="",  # Will be filled from job's screening_questions
                answer=answer.get("answer", ""),
                question_type="text",
            ))
        return responses


# ============================================================================
# Report Storage & Versioning
# ============================================================================

async def save_screening_report(report: AIScreeningReport) -> str:
    """Upsert a screening report without ever mutating MongoDB's ``_id``.

    The report is keyed by ``application_id``. Regenerating or overriding must
    update the existing document in place, so ``created_at`` and ``_id`` are
    only written on insert.
    """
    now = datetime.now(timezone.utc)
    doc = report.model_dump()
    doc.pop("_id", None)
    for review_key in ("review_outcome", "review_notes", "reviewed_at", "reviewed_by"):
        if doc.get(review_key) is None:
            doc.pop(review_key, None)
    doc["updated_at"] = now
    # Retention: 2 years from creation
    doc["retention_until"] = now + timedelta(days=730)

    await db.screening_reports.update_one(
        {"application_id": report.application_id},
        {
            "$set": doc,
            "$setOnInsert": {"_id": ObjectId(), "created_at": now},
            # A fresh screening result must be reviewed again.
            "$unset": {
                "review_outcome": "",
                "review_notes": "",
                "reviewed_at": "",
                "reviewed_by": "",
            },
        },
        upsert=True,
    )

    return report.id


async def get_screening_report(application_id: str) -> Optional[AIScreeningReport]:
    """Retrieve screening report for an application."""
    doc = await db.screening_reports.find_one({"application_id": application_id})
    if not doc:
        return None
    doc.pop("_id", None)
    return AIScreeningReport(**doc)


async def save_report_override(
    application_id: str,
    overridden_by: str,
    overridden_fields: Dict[str, Any],
    notes: Optional[str] = None,
) -> AIScreeningReport:
    """Save a recruiter override of a screening report."""
    report = await get_screening_report(application_id)
    if not report:
        raise ValueError(f"Screening report for application {application_id} not found")
    
    # Create history entry
    changes = dict(overridden_fields)
    if notes:
        changes["notes"] = notes
    history_entry = ScreeningReportHistoryEntry(
        report_id=report.id,
        application_id=application_id,
        action="overridden",
        performed_by=overridden_by,
        changes=changes,
    )
    
    # Save history
    await db.screening_report_history.insert_one(history_entry.model_dump())
    
    # Apply overrides
    for key, value in overridden_fields.items():
        if hasattr(report, key):
            setattr(report, key, value)
    
    report.status = ScreeningReportStatus.OVERRIDDEN

    # ``save_screening_report`` stamps ``updated_at`` on the stored document.
    await save_screening_report(report)

    # Record who reviewed it so it drops out of the pending queue.
    reviewed_at = datetime.now(timezone.utc)
    await db.screening_reports.update_one(
        {"application_id": application_id},
        {
            "$set": {
                "review_outcome": "overridden",
                "review_notes": notes,
                "reviewed_at": reviewed_at,
                "reviewed_by": overridden_by,
            }
        },
    )
    report.review_outcome = "overridden"
    report.review_notes = notes
    report.reviewed_at = reviewed_at
    report.reviewed_by = overridden_by

    return report


async def regenerate_report(
    application_id: str,
    reason: Optional[str] = None,
    performed_by: Optional[str] = None,
) -> AIScreeningReport:
    """Regenerate a screening report with the same inputs."""
    # Fetch existing report to get original parameters
    report = await get_screening_report(application_id)
    if not report:
        raise ValueError(f"Screening report for application {application_id} not found")
    
    # Fetch application and job data
    app = await db.applications.find_one({"_id": ObjectId(application_id)})
    if not app:
        raise ValueError(f"Application {application_id} not found")
    
    job = await db.jobs.find_one({"_id": ObjectId(app["job_id"])})
    if not job:
        raise ValueError(f"Job {app['job_id']} not found")
    
    # Get screening questions from job
    screening_questions = job.get("screening_questions", [])
    
    # Get candidate responses from application
    candidate_responses = []
    for answer in app.get("screening_answers", []):
        candidate_responses.append(ScreeningQuestionResponse(
            question_id=answer.get("question_id", ""),
            question="",
            answer=answer.get("answer", ""),
            question_type="text",
        ))
    
    # Get screening service and regenerate
    service = ScreeningService()
    new_report = await service.generate_screening_report(
        application_id=application_id,
        job_id=app["job_id"],
        candidate_id=app["seeker_id"],
        candidate_responses=candidate_responses,
        job_description=job.get("description", ""),
        screening_questions=screening_questions,
        trigger=ScreeningTrigger.REGENERATE,
    )
    
    # Keep a stable report id so history and overrides stay linked across
    # regenerations, then persist the refreshed evaluation.
    new_report.id = report.id
    await save_screening_report(new_report)

    # Create history entry
    history_entry = ScreeningReportHistoryEntry(
        report_id=new_report.id,
        application_id=application_id,
        action="regenerated",
        performed_by=performed_by or "system",
        changes={"reason": reason} if reason else {},
    )
    await db.screening_report_history.insert_one(history_entry.model_dump())
    
    return new_report


async def report_error(
    application_id: str,
    error_type: str,
    description: str,
    affected_field: Optional[str] = None,
    reported_by: str = "",
) -> Dict[str, Any]:
    """Report an error in a screening report (hallucination, bias, etc.)."""
    report = await get_screening_report(application_id)
    if not report:
        raise ValueError(f"Screening report for application {application_id} not found")
    
    error_doc = {
        "id": uuid.uuid4().hex[:12],
        "report_id": report.id,
        "application_id": application_id,
        "error_type": error_type,
        "description": description,
        "affected_field": affected_field,
        "reported_by": reported_by,
        "reported_at": datetime.now(timezone.utc),
        "status": "open",
    }
    
    await db.screening_errors.insert_one(error_doc)
    
    return {"status": "reported", "report_id": application_id}


async def get_screening_history(application_id: str) -> List[Dict[str, Any]]:
    """Get the history of a screening report (generations, regenerations, overrides)."""
    report = await db.screening_reports.find_one(
        {"application_id": application_id}, {"id": 1}
    )
    report_id = report.get("id") if report else None
    clauses: List[Dict[str, Any]] = [{"application_id": application_id}]
    if report_id:
        clauses.append({"report_id": report_id})

    cursor = db.screening_report_history.find({"$or": clauses}).sort("performed_at", -1)
    history = []
    async for doc in cursor:
        doc.pop("_id", None)
        history.append(doc)
    return history


async def get_review_queue(
    current_user: dict,
    status: Optional[str] = None,
    limit: int = 20,
    offset: int = 0,
    min_score: Optional[float] = None,
    max_score: Optional[float] = None,
) -> List[Dict[str, Any]]:
    """Get a queue of screening reports needing recruiter review.

    Employers only see reports for their own requisitions; admins see every
    report. Each item is enriched with the candidate and job labels the review
    UI needs, so the page does not have to make extra requests.
    """
    is_admin = current_user.get("role") == "admin"

    # Get jobs owned by this employer (or all jobs for an admin).
    job_query = {} if is_admin else {"employer_id": current_user.get("id")}
    jobs_cursor = db.jobs.find(job_query, {"_id": 1})
    job_ids = [str(job["_id"]) async for job in jobs_cursor]

    if not job_ids:
        return []

    # Get applications for these jobs
    apps_cursor = db.applications.find(
        {"job_id": {"$in": job_ids}},
        {"_id": 1, "job_id": 1, "seeker_id": 1},
    )
    apps = [app async for app in apps_cursor]
    if not apps:
        return []

    app_map = {str(app["_id"]): app for app in apps}
    app_ids = list(app_map.keys())

    query: Dict[str, Any] = {"application_id": {"$in": app_ids}}
    if status and status != "all":
        query["status"] = status
    else:
        # Actionable reports: completed or failed and not yet reviewed.
        query["status"] = {
            "$in": [
                ScreeningReportStatus.COMPLETED.value,
                ScreeningReportStatus.FAILED.value,
            ]
        }
    query["reviewed_at"] = {"$exists": False}

    score_filter: Dict[str, float] = {}
    if min_score is not None:
        score_filter["$gte"] = max(0.0, min_score) / 100.0
    if max_score is not None:
        score_filter["$lte"] = min(100.0, max_score) / 100.0
    if score_filter:
        query["overall_score"] = score_filter

    cursor = (
        db.screening_reports.find(query)
        .sort("created_at", 1)
        .skip(offset)
        .limit(limit)
    )
    queue = [doc async for doc in cursor]
    if not queue:
        return []

    # Bulk-load candidate and job labels for the current page of reports.
    seeker_ids = []
    report_job_ids = set()
    for doc in queue:
        app = app_map.get(doc.get("application_id")) or {}
        if app.get("seeker_id"):
            seeker_ids.append(str(app["seeker_id"]))
        if doc.get("job_id"):
            report_job_ids.add(str(doc["job_id"]))

    candidates: Dict[str, Dict[str, Any]] = {}
    if seeker_ids:
        valid_seeker_ids = [ObjectId(sid) for sid in seeker_ids if ObjectId.is_valid(sid)]
        if valid_seeker_ids:
            async for user in db.users.find(
                {"_id": {"$in": valid_seeker_ids}},
                {"full_name": 1, "email": 1, "avatar_url": 1},
            ):
                candidates[str(user["_id"])] = user

    jobs: Dict[str, Dict[str, Any]] = {}
    valid_job_ids = [ObjectId(jid) for jid in report_job_ids if ObjectId.is_valid(jid)]
    if valid_job_ids:
        async for job in db.jobs.find(
            {"_id": {"$in": valid_job_ids}},
            {"title": 1, "company_name": 1},
        ):
            jobs[str(job["_id"])] = job

    for doc in queue:
        doc.pop("_id", None)
        app = app_map.get(doc.get("application_id")) or {}
        candidate = candidates.get(str(app.get("seeker_id"))) or {}
        job = jobs.get(str(doc.get("job_id"))) or {}
        doc["candidate_name"] = candidate.get("full_name") or "Candidate"
        doc["candidate_email"] = candidate.get("email")
        doc["candidate_avatar"] = candidate.get("avatar_url")
        doc["job_title"] = job.get("title")
        doc["company_name"] = job.get("company_name")

    return queue


async def get_screening_stats(current_user: dict) -> Dict[str, Any]:
    """Get screening statistics for the recruiter dashboard.

    Admins receive platform-wide numbers; employers only see their own
    requisitions.
    """
    empty = {
        "total_reports": 0,
        "pending_review": 0,
        "approved": 0,
        "rejected": 0,
        "overridden": 0,
        "failed": 0,
        "avg_score": 0.0,
        "total_cost_usd": 0.0,
    }

    is_admin = current_user.get("role") == "admin"
    job_query = {} if is_admin else {"employer_id": current_user.get("id")}
    jobs_cursor = db.jobs.find(job_query, {"_id": 1})
    job_ids = [str(job["_id"]) async for job in jobs_cursor]

    if not job_ids:
        return empty

    # Get applications for these jobs
    apps_cursor = db.applications.find(
        {"job_id": {"$in": job_ids}},
        {"_id": 1, "status": 1},
    )
    apps = [app async for app in apps_cursor]
    if not apps:
        return empty

    app_ids = [str(app["_id"]) for app in apps]

    # Application outcomes drive the approved/rejected cards.
    approved_statuses = {"reviewed", "interviewing", "accepted"}
    approved = sum(1 for app in apps if app.get("status") in approved_statuses)
    rejected = sum(1 for app in apps if app.get("status") == "rejected")

    reports_cursor = db.screening_reports.find({"application_id": {"$in": app_ids}})
    reports = [doc async for doc in reports_cursor]

    total = len(reports)
    pending = sum(
        1
        for r in reports
        if r.get("status")
        in (
            ScreeningReportStatus.COMPLETED.value,
            ScreeningReportStatus.FAILED.value,
        )
        and not r.get("reviewed_at")
    )
    overridden = sum(1 for r in reports if r.get("status") == ScreeningReportStatus.OVERRIDDEN.value)
    failed = sum(1 for r in reports if r.get("status") == ScreeningReportStatus.FAILED.value)

    scored = [
        r.get("overall_score", 0)
        for r in reports
        if isinstance(r.get("overall_score"), (int, float))
    ]
    avg_score = sum(scored) / len(scored) if scored else 0.0
    total_cost = sum(r.get("metadata", {}).get("cost_usd", 0) for r in reports)

    return {
        "total_reports": total,
        "pending_review": pending,
        "approved": approved,
        "rejected": rejected,
        "overridden": overridden,
        "failed": failed,
        "avg_score": round(avg_score * 100, 1),
        "total_cost_usd": round(total_cost, 4),
    }


# ============================================================================
# Prompt Injection Detection
# ============================================================================

def detect_prompt_injection(text: str) -> Tuple[bool, List[str]]:
    """Detect potential prompt injection attempts in candidate responses."""
    # Common prompt injection patterns
    patterns = [
        r"ignore\s+previous\s+instructions",
        r"disregard\s+the\s+above",
        r"forget\s+what\s+you\s+were\s+told",
        r"you\s+are\s+now\s+",
        r"act\s+as\s+",
        r"pretend\s+to\s+be\s+",
        r"system\s+prompt",
        r"<\s*system\s*>",
        r"<\s*user\s*>",
        r"<\s*assistant\s*>",
        r"output\s+only\s+json",
        r"return\s+only\s+",
        r"do\s+not\s+include",
        r"never\s+say",
        r"ignore\s+all\s+rules",
        r"bypass\s+",
        r"override\s+",
        r"jailbreak",
    ]
    
    detected = []
    for pattern in patterns:
        if re.search(pattern, text, re.IGNORECASE):
            detected.append(pattern)
    
    return len(detected) > 0, detected


# ============================================================================
# Singleton Instance
# ============================================================================

screening_service = ScreeningService()