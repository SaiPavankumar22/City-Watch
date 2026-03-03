from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum


class UserRole(str, Enum):
    SUPER_ADMIN = "super_admin"
    ADMIN = "admin"                    # legacy — treated as super_admin
    DEPARTMENT_ADMIN = "department_admin"
    DEPARTMENT_WORKER = "department_worker"
    CIVILIAN = "civilian"
    CITIZEN = "citizen"                # legacy — treated as civilian


class StatusEnum(str, Enum):
    SUBMITTED = "Submitted"
    UNDER_REVIEW = "Under Review"
    ASSIGNED = "Assigned"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"
    RESOLVED = "Resolved"
    REJECTED = "Rejected"


class SeverityEnum(str, Enum):
    LOW = "Low"
    MEDIUM = "Medium"
    HIGH = "High"
    CRITICAL = "Critical"


class DepartmentEnum(str, Enum):
    ROADS = "Roads & Transportation"
    UTILITIES = "Utilities & Water"
    SAFETY = "Public Safety"
    SANITATION = "Sanitation & Waste"
    PARKS = "Parks & Recreation"
    PLANNING = "Urban Planning"
    UNKNOWN = "Unknown"


# ---------------------------------------------------------------------------
# User Models
# ---------------------------------------------------------------------------

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    username: Optional[str] = None


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserResponse(BaseModel):
    model_config = {"populate_by_name": True}

    id: str = Field(..., alias="_id")
    email: str
    full_name: str
    username: Optional[str] = None
    role: UserRole
    department_id: Optional[str] = None
    created_at: datetime


class UserPromote(BaseModel):
    user_id: str
    new_role: UserRole
    department_id: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: Optional[str] = None
    token_type: str = "bearer"
    user: UserResponse


# ---------------------------------------------------------------------------
# Department Models
# ---------------------------------------------------------------------------

class DepartmentCreate(BaseModel):
    name: str


class DepartmentResponse(BaseModel):
    model_config = {"populate_by_name": True}

    id: str = Field(..., alias="_id")
    name: str
    admin_id: Optional[str] = None
    created_at: datetime


# ---------------------------------------------------------------------------
# AI / Gemini Models
# ---------------------------------------------------------------------------

class GeminiResponse(BaseModel):
    issue_type: str
    severity: SeverityEnum
    risk_level: str
    department: DepartmentEnum
    priority_score: float
    confidence_score: float
    suggested_action: str


# ---------------------------------------------------------------------------
# Complaint Models
# ---------------------------------------------------------------------------

class ComplaintCreate(BaseModel):
    description: str
    latitude: float
    longitude: float
    address: str
    landmark: Optional[str] = None
    image_url: Optional[str] = None
    video_url: Optional[str] = None


class ComplaintResponse(BaseModel):
    model_config = {"populate_by_name": True}

    complaint_id: str = Field(..., alias="_id")
    tracking_id: str
    user_id: str
    image_url: Optional[str] = None
    video_url: Optional[str] = None
    latitude: float
    longitude: float
    description: str
    address: str
    issue_type: str
    severity: SeverityEnum
    risk_level: str
    department: DepartmentEnum
    priority_score: float
    duplicate_count: int
    ai_confidence: float
    status: StatusEnum
    admin_notes: Optional[str] = None
    assigned_department: Optional[str] = None
    assigned_to: Optional[str] = None
    timeline: List[dict] = []
    completion_image: Optional[str] = None
    completion_note: Optional[str] = None
    rating: Optional[int] = None
    escalated: bool = False
    last_updated_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None


class ComplaintUpdate(BaseModel):
    status: Optional[StatusEnum] = None
    admin_notes: Optional[str] = None
    department: Optional[DepartmentEnum] = None
    assigned_to: Optional[str] = None


class ComplaintTrackingResponse(BaseModel):
    tracking_id: str
    status: StatusEnum
    department: DepartmentEnum
    priority_score: float
    duplicate_count: int
    severity: SeverityEnum
    created_at: datetime
    updated_at: datetime
    resolved_at: Optional[datetime] = None
    timeline: List[dict] = []
    rating: Optional[int] = None
    escalated: bool = False


class ComplaintRating(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    note: Optional[str] = None


class ComplaintAppeal(BaseModel):
    reason: str = Field(..., min_length=10, max_length=500)


# ---------------------------------------------------------------------------
# Analytics Models
# ---------------------------------------------------------------------------

class DailyAnalytics(BaseModel):
    date: datetime
    total_complaints: int
    resolved_today: int
    avg_resolution_time: float
    most_affected_area: str
    pending_by_severity: dict
    department_workload: dict
    complaints_today: int


class HeatmapDataPoint(BaseModel):
    latitude: float
    longitude: float
    weight: float
    complaint_count: int
    avg_severity: str
    resolution_rate: float


class AdminDashboard(BaseModel):
    total_pending: int
    high_priority: int
    manual_review_queue: List[ComplaintResponse]
    today_metrics: DailyAnalytics
    department_status: dict


# ---------------------------------------------------------------------------
# Notification Models
# ---------------------------------------------------------------------------

class NotificationResponse(BaseModel):
    model_config = {"populate_by_name": True}

    id: str = Field(..., alias="_id")
    user_id: str
    message: str
    read_status: bool
    created_at: datetime
