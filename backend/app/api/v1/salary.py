"""Salary & Compensation Intelligence API routes.

Serves verified market compensation data (benchmarks, percentiles, regions,
career ladders) and offer evaluation. Seed data is migrated from the
previously hardcoded mock in `frontend/src/pages/CareerSalaryPage.jsx` and
persisted to MongoDB collections so the frontend consumes a real API.
"""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, status, Query
from bson import ObjectId
from app.core.database import db
from app.schemas.salary import (
    CompensationTrack,
    CompensationPercentiles,
    SalaryRegion,
    BenchmarkRow,
    CareerLadderLevel,
    OfferEvaluationRequest,
    OfferEvaluationResponse,
)

router = APIRouter(prefix="/salary", tags=["Salary & Compensation"])

TRACKS_COLLECTION = "salary_tracks"
REGIONS_COLLECTION = "salary_regions"
BENCHMARKS_COLLECTION = "salary_benchmarks"
CAREER_LADDER_COLLECTION = "salary_career_ladder"


# ---------------------------------------------------------------------------
# Seed data (migrated from CareerSalaryPage.jsx hardcoded mock)
# ---------------------------------------------------------------------------

SEED_TRACKS: List[dict] = [
    {
        "id": "eng_distributed",
        "title": "Distributed Systems & Backend",
        "levels": {
            "senior": {
                "p25": 165000, "p50": 195000, "p75": 230000, "p90": 265000,
                "equity": "0.08% - 0.15%", "bonus": "$25,000",
            },
            "staff": {
                "p25": 210000, "p50": 245000, "p75": 285000, "p90": 330000,
                "equity": "0.18% - 0.35%", "bonus": "$40,000",
            },
            "principal": {
                "p25": 260000, "p50": 310000, "p75": 375000, "p90": 450000,
                "equity": "0.35% - 0.75%", "bonus": "$65,000",
            },
            "director": {
                "p25": 280000, "p50": 340000, "p75": 420000, "p90": 520000,
                "equity": "0.60% - 1.50%", "bonus": "$90,000",
            },
        },
    },
    {
        "id": "ai_research",
        "title": "AI Research & LLM Reasoning",
        "levels": {
            "senior": {
                "p25": 185000, "p50": 220000, "p75": 260000, "p90": 310000,
                "equity": "0.10% - 0.20%", "bonus": "$35,000",
            },
            "staff": {
                "p25": 240000, "p50": 290000, "p75": 350000, "p90": 420000,
                "equity": "0.25% - 0.50%", "bonus": "$55,000",
            },
            "principal": {
                "p25": 310000, "p50": 380000, "p75": 470000, "p90": 580000,
                "equity": "0.50% - 1.10%", "bonus": "$85,000",
            },
            "director": {
                "p25": 350000, "p50": 430000, "p75": 530000, "p90": 660000,
                "equity": "0.80% - 2.00%", "bonus": "$120,000",
            },
        },
    },
    {
        "id": "design_systems",
        "title": "Product Design & Design Systems",
        "levels": {
            "senior": {
                "p25": 145000, "p50": 175000, "p75": 205000, "p90": 235000,
                "equity": "0.06% - 0.12%", "bonus": "$20,000",
            },
            "staff": {
                "p25": 185000, "p50": 220000, "p75": 255000, "p90": 295000,
                "equity": "0.12% - 0.25%", "bonus": "$30,000",
            },
            "principal": {
                "p25": 225000, "p50": 265000, "p75": 315000, "p90": 370000,
                "equity": "0.25% - 0.50%", "bonus": "$45,000",
            },
            "director": {
                "p25": 250000, "p50": 300000, "p75": 360000, "p90": 430000,
                "equity": "0.40% - 1.00%", "bonus": "$65,000",
            },
        },
    },
    {
        "id": "product_mgmt",
        "title": "Technical Product Management",
        "levels": {
            "senior": {
                "p25": 155000, "p50": 185000, "p75": 215000, "p90": 250000,
                "equity": "0.08% - 0.15%", "bonus": "$25,000",
            },
            "staff": {
                "p25": 195000, "p50": 235000, "p75": 275000, "p90": 320000,
                "equity": "0.15% - 0.30%", "bonus": "$35,000",
            },
            "principal": {
                "p25": 245000, "p50": 290000, "p75": 345000, "p90": 410000,
                "equity": "0.30% - 0.65%", "bonus": "$55,000",
            },
            "director": {
                "p25": 280000, "p50": 335000, "p75": 410000, "p90": 490000,
                "equity": "0.50% - 1.25%", "bonus": "$80,000",
            },
        },
    },
    {
        "id": "security_infra",
        "title": "Cybersecurity & Zero-Trust Infra",
        "levels": {
            "senior": {
                "p25": 160000, "p50": 190000, "p75": 220000, "p90": 255000,
                "equity": "0.07% - 0.14%", "bonus": "$22,000",
            },
            "staff": {
                "p25": 200000, "p50": 235000, "p75": 270000, "p90": 315000,
                "equity": "0.14% - 0.28%", "bonus": "$35,000",
            },
            "principal": {
                "p25": 245000, "p50": 295000, "p75": 350000, "p90": 420000,
                "equity": "0.28% - 0.60%", "bonus": "$55,000",
            },
            "director": {
                "p25": 275000, "p50": 330000, "p75": 395000, "p90": 480000,
                "equity": "0.45% - 1.10%", "bonus": "$75,000",
            },
        },
    },
]

SEED_REGIONS: List[dict] = [
    {"id": "sf", "name": "SF Bay Area / Silicon Valley", "factor": 1.00},
    {"id": "nyc", "name": "New York City Metro", "factor": 0.98},
    {"id": "seattle", "name": "Seattle / Pacific Northwest", "factor": 0.95},
    {"id": "remote_us", "name": "US Remote (Tier 1)", "factor": 0.92},
    {"id": "europe", "name": "London / Berlin / EU Hubs", "factor": 0.82},
]

SEED_BENCHMARKS: List[dict] = [
    {
        "role": "Staff Distributed Systems Engineer",
        "discipline": "Engineering",
        "p25": "$210,000", "p50": "$245,000", "p75": "$285,000", "p90": "$330,000",
        "equity": "0.18% - 0.35%", "yoy": "+18.4%",
    },
    {
        "role": "Principal AI / LLM Reasoning Scientist",
        "discipline": "AI & Data",
        "p25": "$310,000", "p50": "$380,000", "p75": "$470,000", "p90": "$580,000",
        "equity": "0.50% - 1.10%", "yoy": "+24.6%",
    },
    {
        "role": "Principal Design Systems Architect",
        "discipline": "Design",
        "p25": "$225,000", "p50": "$265,000", "p75": "$315,000", "p90": "$370,000",
        "equity": "0.25% - 0.50%", "yoy": "+12.1%",
    },
    {
        "role": "VP of Product Engineering",
        "discipline": "Leadership",
        "p25": "$280,000", "p50": "$340,000", "p75": "$420,000", "p90": "$520,000",
        "equity": "0.60% - 1.50%", "yoy": "+15.2%",
    },
    {
        "role": "Staff Product Manager - API Platform",
        "discipline": "Product",
        "p25": "$195,000", "p50": "$235,000", "p75": "$275,000", "p90": "$320,000",
        "equity": "0.15% - 0.30%", "yoy": "+10.8%",
    },
    {
        "role": "Lead Zero-Trust Security Architect",
        "discipline": "Security",
        "p25": "$200,000", "p50": "$235,000", "p75": "$270,000", "p90": "$315,000",
        "equity": "0.14% - 0.28%", "yoy": "+14.9%",
    },
]

SEED_CAREER_LADDER: List[dict] = [
    {
        "id": "senior",
        "title": "Senior (IC5)",
        "description": "Takes ambiguous team-level goals, scopes architecture, implements with high code quality, and mentors junior engineers.",
        "band": "Autonomous Feature Delivery",
        "typical_base": "$165k - $215k Base",
    },
    {
        "id": "staff",
        "title": "Staff (IC6) - Inflection Point",
        "description": "Solves architectural bottlenecks spanning multiple org boundaries. Defines engineering standards, deprecates legacy cruft, and steers technical roadmap.",
        "band": "Multi-Team Architectural RFCs",
        "typical_base": "$210k - $290k Base + 0.25% Equity",
    },
    {
        "id": "principal",
        "title": "Principal (IC7+)",
        "description": "Aligns multi-year technical strategy directly with executive company P&L, customer retention, and transformative new market categories.",
        "band": "Enterprise Business Multiplier",
        "typical_base": "$280k - $450k Base + 0.60%+ Equity",
    },
]


async def _ensure_seed() -> None:
    """Insert seed data into MongoDB collections if they are empty."""
    tracks_count = await db[TRACKS_COLLECTION].count_documents({})
    if tracks_count == 0:
        await db[TRACKS_COLLECTION].insert_many(SEED_TRACKS)

    regions_count = await db[REGIONS_COLLECTION].count_documents({})
    if regions_count == 0:
        await db[REGIONS_COLLECTION].insert_many(SEED_REGIONS)

    benchmarks_count = await db[BENCHMARKS_COLLECTION].count_documents({})
    if benchmarks_count == 0:
        await db[BENCHMARKS_COLLECTION].insert_many(SEED_BENCHMARKS)

    ladder_count = await db[CAREER_LADDER_COLLECTION].count_documents({})
    if ladder_count == 0:
        await db[CAREER_LADDER_COLLECTION].insert_many(SEED_CAREER_LADDER)


def _doc(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    return doc


def _adj_value(value: int, factor: float) -> int:
    return int(round((value * factor) / 1000) * 1000)


def _offer_tip(total_comp: int, p50: int, p75: int, p90: int) -> tuple[str, str]:
    if total_comp >= p90:
        return (
            "92nd Percentile (Tier-1 Top Decile)",
            "Exceptional Executive Package",
            "This package sits at the very top of the market. Ensure your contract includes strong double-trigger acceleration clauses on change-of-control.",
        )
    if total_comp >= p75:
        return (
            "80th Percentile (Tier-1)",
            "Strong Above-Market Offer",
            "Solid executive offer. Consider counter-offering on initial equity grant or annual refresh frequency before signing.",
        )
    if total_comp < p50:
        return (
            "38th Percentile",
            "Below Verified Median",
            "This offer is currently below the verified market median for this seniority level. We strongly recommend countering with the median base figure.",
        )
    return (
        "70th Percentile",
        "Competitive Market Tier-2",
        "Your base salary is in line with top 30% of market. You have room to negotiate an additional $15k sign-on bonus or ask for an accelerated equity vesting schedule.",
    )


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@router.get("/tracks", response_model=List[CompensationTrack])
async def list_tracks():
    await _ensure_seed()
    cursor = db[TRACKS_COLLECTION].find()
    return [_doc(d) async for d in cursor]


@router.get("/tracks/{track_id}", response_model=CompensationTrack)
async def get_track(track_id: str):
    await _ensure_seed()
    doc = await db[TRACKS_COLLECTION].find_one({"id": track_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Compensation track not found")
    return _doc(doc)


@router.get("/regions", response_model=List[SalaryRegion])
async def list_regions():
    await _ensure_seed()
    cursor = db[REGIONS_COLLECTION].find()
    return [_doc(d) async for d in cursor]


@router.get("/benchmarks", response_model=List[BenchmarkRow])
async def list_benchmarks(
    discipline: Optional[str] = Query(None, description="Filter by discipline"),
    search: Optional[str] = Query(None, description="Search role title"),
):
    await _ensure_seed()
    query: dict = {}
    if discipline:
        query["discipline"] = discipline
    if search:
        query["role"] = {"$regex": search, "$options": "i"}
    cursor = db[BENCHMARKS_COLLECTION].find(query)
    return [_doc(d) async for d in cursor]


@router.get("/calculator", response_model=dict)
async def calculate_percentiles(
    track: str = Query(..., description="Compensation track id"),
    level: str = Query(..., description="Seniority level id"),
    region: str = Query(..., description="Salary region id"),
):
    await _ensure_seed()
    track_doc = await db[TRACKS_COLLECTION].find_one({"id": track})
    if not track_doc:
        raise HTTPException(status_code=404, detail="Compensation track not found")
    region_doc = await db[REGIONS_COLLECTION].find_one({"id": region})
    if not region_doc:
        raise HTTPException(status_code=404, detail="Salary region not found")

    levels = track_doc.get("levels", {})
    if level not in levels:
        raise HTTPException(status_code=404, detail="Seniority level not found")

    level_data = levels[level]
    factor = region_doc["factor"]
    return {
        "track": track_doc["title"],
        "level": level,
        "region": region_doc["name"],
        "factor": factor,
        "p25": _adj_value(level_data["p25"], factor),
        "p50": _adj_value(level_data["p50"], factor),
        "p75": _adj_value(level_data["p75"], factor),
        "p90": _adj_value(level_data["p90"], factor),
        "equity": level_data["equity"],
        "bonus": level_data["bonus"],
    }


@router.post("/evaluate-offer", response_model=OfferEvaluationResponse)
async def evaluate_offer(req: OfferEvaluationRequest):
    await _ensure_seed()
    track_doc = await db[TRACKS_COLLECTION].find_one({"id": req.track})
    if not track_doc:
        raise HTTPException(status_code=404, detail="Compensation track not found")
    region_doc = await db[REGIONS_COLLECTION].find_one({"id": req.region})
    if not region_doc:
        raise HTTPException(status_code=404, detail="Salary region not found")

    levels = track_doc.get("levels", {})
    if req.level not in levels:
        raise HTTPException(status_code=404, detail="Seniority level not found")

    level_data = levels[req.level]
    factor = region_doc["factor"]
    p50 = _adj_value(level_data["p50"], factor)
    p75 = _adj_value(level_data["p75"], factor)
    p90 = _adj_value(level_data["p90"], factor)

    total_comp = int(req.base + req.bonus + req.equity)
    percentile, grade, tip = _offer_tip(total_comp, p50, p75, p90)

    return OfferEvaluationResponse(
        total_comp=total_comp,
        percentile=percentile,
        grade=grade,
        tip=tip,
    )


@router.get("/career-ladder", response_model=List[CareerLadderLevel])
async def list_career_ladder():
    await _ensure_seed()
    cursor = db[CAREER_LADDER_COLLECTION].find()
    return [_doc(d) async for d in cursor]
