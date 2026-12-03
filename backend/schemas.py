from typing import Any, Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator


class NetworkMeasureCreate(BaseModel):
    latency_ms: Optional[float] = Field(default=None, ge=0, le=60000)
    success: bool = True
    status_code: int = Field(default=200, ge=0, le=599)
    endpoint: str = Field(default="/api/health", min_length=1, max_length=200)
    network_status: Literal["Online", "Weak", "Offline"] = "Online"


class NetworkSampleInput(BaseModel):
    latency_ms: Optional[float] = Field(default=None, ge=0, le=60000)
    success: bool = True


class PredictionThresholds(BaseModel):
    window_size: int = Field(default=12, ge=4, le=50)
    recent_sample_count: int = Field(default=3, ge=1, le=10)
    slope_sample_count: int = Field(default=4, ge=2, le=12)
    warning_latency_ms: float = Field(default=120.0, ge=20.0, le=5000.0)
    high_risk_latency_ms: float = Field(default=400.0, ge=50.0, le=10000.0)
    warning_slope_ms: float = Field(default=20.0, ge=1.0, le=1000.0)
    high_risk_slope_ms: float = Field(default=35.0, ge=5.0, le=2000.0)
    baseline_multiplier: float = Field(default=1.6, ge=1.1, le=5.0)
    warning_failure_rate: float = Field(default=0.10, ge=0.01, le=0.9)
    high_risk_failure_rate: float = Field(default=0.30, ge=0.05, le=1.0)
    consecutive_failures_high_risk: int = Field(default=3, ge=1, le=10)


class PredictionRequest(BaseModel):
    samples: Optional[list[NetworkSampleInput]] = Field(default=None, max_length=50)
    is_browser_online: bool = True
    thresholds: Optional[PredictionThresholds] = None


class TaskCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=1000)
    priority: Literal["high", "medium", "low"] = "medium"
    completed: bool = False

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be blank")
        return cleaned


class TaskUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=1000)
    priority: Optional[Literal["high", "medium", "low"]] = None
    completed: Optional[bool] = None

    @field_validator("title")
    @classmethod
    def title_must_not_be_blank(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Task title cannot be blank")
        return cleaned


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str
    priority: str
    completed: bool
    created_at: str
    updated_at: str


class SyncItem(BaseModel):
    action: Literal["CREATE", "UPDATE", "DELETE"]
    task_id: Optional[Union[int, str]] = None
    temp_id: Optional[str] = None
    client_uid: Optional[str] = None
    payload: Optional[dict[str, Any]] = None


class SyncBatchRequest(BaseModel):
    items: list[SyncItem] = Field(..., min_length=1, max_length=200)
