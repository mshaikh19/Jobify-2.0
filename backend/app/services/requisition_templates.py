"""Built-in requisition templates for small hiring teams.

Templates pre-fill the structured parts of a requisition (must-have skills,
screening questions and interview stages) so a recruiter can publish a
consistent pipeline without starting from scratch.
"""

from typing import List

from app.schemas.job import (
    InterviewStage,
    InterviewStageType,
    RequisitionTemplate,
    ScreeningQuestion,
    ScreeningQuestionType,
)


def _stages(*specs) -> List[InterviewStage]:
    return [
        InterviewStage(
            name=name,
            type=type_,
            order=order,
            duration_minutes=duration,
        )
        for order, (name, type_, duration) in enumerate(specs)
    ]


def _questions(*specs) -> List[ScreeningQuestion]:
    questions: List[ScreeningQuestion] = []
    for question, qtype, required, options, knockout in specs:
        questions.append(
            ScreeningQuestion(
                question=question,
                type=qtype,
                required=required,
                options=list(options),
                knockout_answer=knockout,
            )
        )
    return questions


SYSTEM_TEMPLATES: List[RequisitionTemplate] = [
    RequisitionTemplate(
        id="system-software-engineer",
        name="Software Engineer",
        description="Standard engineering loop with practical skills screen and panel.",
        default_title="Software Engineer",
        category="Engineering & Tech",
        job_type="Full-Time",
        work_arrangement="Hybrid",
        seniority="Mid level",
        min_experience_years=2,
        max_experience_years=8,
        must_have_skills=["Problem solving", "Git", "Testing"],
        nice_to_have_skills=["System design", "CI/CD"],
        requirements=[
            "Ship and maintain production software",
            "Collaborate with product and design",
            "Write clear technical documentation",
        ],
        interview_stages=_stages(
            ("Recruiter screen", InterviewStageType.SCREEN, 30),
            ("Technical screen", InterviewStageType.TECHNICAL, 60),
            ("Team panel", InterviewStageType.PANEL, 90),
            ("Offer conversation", InterviewStageType.OFFER, 30),
        ),
        screening_questions=_questions(
            ("How many years of professional software experience do you have?", ScreeningQuestionType.NUMBER, True, [], None),
            ("Which language do you use most often?", ScreeningQuestionType.TEXT, True, [], None),
            ("Are you authorised to work in the listed location?", ScreeningQuestionType.YES_NO, True, [], "No"),
        ),
    ),
    RequisitionTemplate(
        id="system-data-analyst",
        name="Data Analyst",
        description="Data role with SQL screening and an analytics case study.",
        default_title="Data Analyst",
        category="Data Science & AI",
        job_type="Full-Time",
        work_arrangement="Remote",
        seniority="Entry level",
        min_experience_years=1,
        max_experience_years=5,
        must_have_skills=["SQL", "Excel", "Data visualisation"],
        nice_to_have_skills=["Python", "Tableau", "Statistics"],
        requirements=[
            "Turn raw data into clear recommendations",
            "Build and maintain dashboards",
            "Present findings to non-technical partners",
        ],
        interview_stages=_stages(
            ("HR screen", InterviewStageType.SCREEN, 30),
            ("SQL assessment", InterviewStageType.TECHNICAL, 60),
            ("Case presentation", InterviewStageType.PANEL, 60),
        ),
        screening_questions=_questions(
            ("How many years of SQL experience do you have?", ScreeningQuestionType.NUMBER, True, [], None),
            ("Which visualisation tool do you prefer?", ScreeningQuestionType.SINGLE_CHOICE, True, ["Tableau", "Power BI", "Looker", "Other"], None),
            ("Can you share a dashboard you built?", ScreeningQuestionType.TEXT, False, [], None),
        ),
    ),
    RequisitionTemplate(
        id="system-product-manager",
        name="Product Manager",
        description="Product discovery loop with stakeholder and prioritisation screens.",
        default_title="Product Manager",
        category="Product Management",
        job_type="Full-Time",
        work_arrangement="Hybrid",
        seniority="Senior",
        min_experience_years=5,
        max_experience_years=12,
        must_have_skills=["Product strategy", "Roadmapping", "Stakeholder management"],
        nice_to_have_skills=["Analytics", "A/B testing", "Agile"],
        requirements=[
            "Own a product roadmap end to end",
            "Translate customer insight into priorities",
            "Partner with engineering and design on delivery",
        ],
        interview_stages=_stages(
            ("Recruiter screen", InterviewStageType.SCREEN, 30),
            ("Product sense", InterviewStageType.BEHAVIORAL, 60),
            ("Stakeholder panel", InterviewStageType.PANEL, 90),
        ),
        screening_questions=_questions(
            ("How many years of product management experience do you have?", ScreeningQuestionType.NUMBER, True, [], None),
            ("Have you owned a roadmap for a live product?", ScreeningQuestionType.YES_NO, True, [], "No"),
            ("Describe a product decision you would make differently.", ScreeningQuestionType.TEXT, False, [], None),
        ),
    ),
]


def get_system_templates() -> List[RequisitionTemplate]:
    """Return fresh copies so callers cannot mutate the built-in definitions."""
    return [template.model_copy(deep=True) for template in SYSTEM_TEMPLATES]


def get_template_by_id(template_id: str) -> RequisitionTemplate | None:
    for template in SYSTEM_TEMPLATES:
        if template.id == template_id:
            return template.model_copy(deep=True)
    return None
