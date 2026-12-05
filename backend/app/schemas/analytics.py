from datetime import datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class TimeRange(str, Enum):
    """Predefined time ranges for analytics."""
    LAST_7_DAYS = "7d"
    LAST_30_DAYS = "30d"
    LAST_90_DAYS = "90d"
    LAST_365_DAYS = "365d"
    THIS_MONTH = "this_month"
    LAST_MONTH = "last_month"
    THIS_QUARTER = "this_quarter"
    LAST_QUARTER = "last_quarter"
    THIS_YEAR = "this_year"
    CUSTOM = "custom"


class FunnelStage(str, Enum):
    """Application funnel stages."""
    APPLIED = "applied"
    REVIEWED = "reviewed"
    INTERVIEWING = "interviewing"
    ACCEPTED = "accepted"
    REJECTED = "rejected"
    WITHDRAWN = "withdrawn"


class MetricPeriod(BaseModel):
    """Time period for metric calculation."""
    start_date: datetime
    end_date: datetime
    range: Optional[TimeRange] = None


class StageMetrics(BaseModel):
    """Metrics for a single funnel stage."""
    stage: FunnelStage
    count: int
    avg_time_in_stage_hours: Optional[float] = None
    median_time_in_stage_hours: Optional[float] = None
    conversion_rate_from_previous: Optional[float] = None
    conversion_rate_from_applied: Optional[float] = None
    drop_off_rate: Optional[float] = None


class FunnelMetricsResponse(BaseModel):
    """Complete funnel metrics for an organization."""
    organization_id: str
    period: MetricPeriod
    total_applications: int
    stages: List[StageMetrics]
    overall_conversion_rate: float
    avg_time_to_fill_days: Optional[float] = None
    median_time_to_fill_days: Optional[float] = None
    generated_at: datetime


class SourceEffectivenessMetrics(BaseModel):
    """Source effectiveness metrics."""
    source: str
    applications_count: int
    hires_count: int
    conversion_rate: float
    avg_time_to_fill_days: Optional[float] = None
    cost_per_hire: Optional[float] = None
    quality_score: Optional[float] = None


class SourceEffectivenessResponse(BaseModel):
    """Source effectiveness report."""
    organization_id: str
    period: MetricPeriod
    sources: List[SourceEffectivenessMetrics]
    total_applications: int
    total_hires: int
    generated_at: datetime


class ReviewerWorkloadMetrics(BaseModel):
    """Reviewer workload metrics."""
    reviewer_id: str
    reviewer_name: str
    reviewer_role: str
    assigned_applications: int
    completed_evaluations: int
    pending_evaluations: int
    avg_evaluation_time_hours: Optional[float] = None
    evaluations_by_decision: Dict[str, int] = Field(default_factory=dict)
    overdue_evaluations: int = 0


class ReviewerWorkloadResponse(BaseModel):
    """Reviewer workload report."""
    organization_id: str
    period: MetricPeriod
    reviewers: List[ReviewerWorkloadMetrics]
    total_reviewers: int
    total_pending: int
    avg_workload: float
    generated_at: datetime


class TimeToFillMetrics(BaseModel):
    """Time-to-fill metrics."""
    job_id: str
    job_title: str
    department: Optional[str] = None
    time_to_fill_days: Optional[float] = None
    stages_breakdown: Dict[str, float] = Field(default_factory=dict)
    source: Optional[str] = None
    hire_date: Optional[datetime] = None


class TimeToFillResponse(BaseModel):
    """Time-to-fill report."""
    organization_id: str
    period: MetricPeriod
    jobs: List[TimeToFillMetrics]
    avg_time_to_fill_days: float
    median_time_to_fill_days: float
    min_time_to_fill_days: float
    max_time_to_fill_days: float
    generated_at: datetime


class ConversionRateMetrics(BaseModel):
    """Conversion rate metrics between stages."""
    from_stage: FunnelStage
    to_stage: FunnelStage
    count: int
    rate: float
    avg_transition_time_hours: Optional[float] = None


class ConversionRatesResponse(BaseModel):
    """Conversion rates report."""
    organization_id: str
    period: MetricPeriod
    conversions: List[ConversionRateMetrics]
    overall_applied_to_hire_rate: float
    generated_at: datetime


class AnalyticsExportRequest(BaseModel):
    """Request for analytics data export."""
    report_type: str  # funnel, source_effectiveness, reviewer_workload, time_to_fill, conversion_rates
    organization_id: Optional[str] = None
    start_date: datetime
    end_date: datetime
    format: str = "csv"  # csv, json
    include_pii: bool = False


class DashboardMetricsResponse(BaseModel):
    """Employer dashboard metrics summary."""
    organization_id: str
    period: MetricPeriod
    open_positions: int
    total_applications: int
    applications_this_period: int
    interviews_scheduled: int
    offers_pending: int
    hires_this_period: int
    avg_time_to_fill_days: Optional[float] = None
    top_sources: List[Dict[str, Any]] = Field(default_factory=list)
    stage_distribution: Dict[str, int] = Field(default_factory=dict)
    reviewer_workload_summary: Dict[str, Any] = Field(default_factory=dict)
    generated_at: datetime