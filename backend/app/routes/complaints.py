from fastapi import (
    APIRouter, HTTPException, status, Depends,
    Request, UploadFile, File, Form,
)
from app.models.schemas import (
    ComplaintTrackingResponse, StatusEnum,
    ComplaintRating, ComplaintAppeal,
)
from app.models.database import get_db
from app.services.gemini_service import gemini_service
from app.services.duplicate_detector import duplicate_detector
from app.services.priority_calculator import tracking_id_generator, priority_calculator
from app.utils.validators import FileValidator, LocationValidator, TextValidator, RateLimiter
from app.utils.rbac import require_authenticated, require_civilian, get_user_context
from app.utils.notifications import push_notification
from app.config import get_settings
from bson import ObjectId
from datetime import datetime
import os
import uuid
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/complaints", tags=["Complaints"])


# ---------------------------------------------------------------------------
# Submit complaint  (civilian / citizen only)
# ---------------------------------------------------------------------------

@router.post("/submit", response_model=dict)
async def submit_complaint(
    description: str = Form(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    address: str = Form(...),
    landmark: str = Form(None),
    selected_department: str = Form(None),   # user-chosen department hint
    image: UploadFile = File(None),
    video: UploadFile = File(None),
    request: Request = None,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    user_id = ctx["user_id"]
    role = ctx["role"]

    if role not in ("civilian", "citizen"):
        raise HTTPException(status_code=403, detail="Only civilians can submit complaints")

    try:
        if not LocationValidator.validate_coordinates(latitude, longitude):
            raise HTTPException(status_code=400, detail="Invalid coordinates")
        if not TextValidator.validate_description(description):
            raise HTTPException(status_code=400, detail="Description must be 10–1000 characters")
        if not TextValidator.validate_address(address):
            raise HTTPException(status_code=400, detail="Address must be 5–200 characters")

        rate_limiter = RateLimiter(db.db)
        if not await rate_limiter.check_rate_limit(user_id):
            raise HTTPException(status_code=429, detail="Rate limit exceeded. Try again later.")

        upload_dir = get_settings().upload_dir
        # Resolve the upload dir relative to this file so it always lands
        # next to the backend package regardless of CWD.
        if not os.path.isabs(upload_dir):
            upload_dir = os.path.join(os.path.dirname(__file__), "..", "..", upload_dir)
        upload_dir = os.path.normpath(upload_dir)
        os.makedirs(upload_dir, exist_ok=True)

        image_url = None       # relative URL, e.g. "uploads/abc.jpg"
        image_path = None      # absolute disk path for AI analysis
        video_url = None

        if image and image.filename:
            content = await image.read()
            if not FileValidator.validate_file(content, image.content_type):
                raise HTTPException(status_code=400, detail="Invalid image file")
            ext = os.path.splitext(image.filename)[1] or ".jpg"
            filename = f"img_{uuid.uuid4().hex}{ext}"
            abs_path = os.path.join(upload_dir, filename)
            with open(abs_path, "wb") as f:
                f.write(content)
            image_url = filename  # Just store filename, frontend will construct full URL
            image_path = abs_path               # full path for PIL / AI

        if video and video.filename:
            content = await video.read()
            if not FileValidator.validate_file(content, video.content_type):
                raise HTTPException(status_code=400, detail="Invalid video file")
            ext = os.path.splitext(video.filename)[1] or ".mp4"
            filename = f"vid_{uuid.uuid4().hex}{ext}"
            abs_path = os.path.join(upload_dir, filename)
            with open(abs_path, "wb") as f:
                f.write(content)
            video_url = filename  # Just store filename, frontend will construct full URL

        gemini_analysis = await gemini_service.analyze_complaint(
            image_path=image_path,
            description=description,
            address=address,
            landmark=landmark,
            selected_department=selected_department,
        )

        duplicate_info = {
            "issue_type": gemini_analysis.issue_type,
            "latitude": latitude,
            "longitude": longitude,
            "description": description,
        }
        potential_duplicates = await duplicate_detector.find_duplicates(db.db, duplicate_info)
        duplicate_ids = [ObjectId(d["complaint_id"]) for d in potential_duplicates]

        priority_score = priority_calculator.calculate_priority(
            severity=gemini_analysis.severity,
            issue_type=gemini_analysis.issue_type,
            duplicate_count=len(potential_duplicates),
            location_address=address,
            landmark=landmark or "",
            ai_confidence=gemini_analysis.confidence_score,
        )

        tracking_id = tracking_id_generator.generate()
        now = datetime.utcnow()

        timeline = [
            {
                "status": "Submitted",
                "updated_by": user_id,
                "note": "Complaint submitted by civilian",
                "timestamp": now,
            }
        ]

        complaint_doc = {
            "tracking_id": tracking_id,
            "user_id": user_id,
            "image_url": image_url,
            "video_url": video_url,
            "latitude": latitude,
            "longitude": longitude,
            "description": description,
            "address": address,
            "landmark": landmark,
            "issue_type": gemini_analysis.issue_type,
            "severity": gemini_analysis.severity,
            "risk_level": gemini_analysis.risk_level,
            "department": selected_department,  # Use user's selection, not LLM
            "priority_score": priority_score,
            "duplicate_count": len(potential_duplicates),
            "ai_confidence": gemini_analysis.confidence_score,
            "suggested_action": gemini_analysis.suggested_action,
            "status": "Submitted",
            "assigned_department": selected_department,  # Use user's selection, not LLM
            "citizen_selected_department": selected_department,
            "assigned_to": None,
            "timeline": timeline,
            "linked_complaints": duplicate_ids,
            "completion_image": None,
            "completion_note": None,
            "rating": None,
            "escalated": False,
            "admin_notes": None,
            "created_at": now,
            "updated_at": now,
            "last_updated_at": now,
            "resolved_at": None,
            "location": {"type": "Point", "coordinates": [longitude, latitude]},
        }

        result = db.db.complaints.insert_one(complaint_doc)
        complaint_id = str(result.inserted_id)

        if duplicate_ids:
            await duplicate_detector.link_duplicates(db.db, ObjectId(complaint_id), duplicate_ids)

        db.db.admin_logs.insert_one(
            {
                "action": "complaint_submitted",
                "complaint_id": ObjectId(complaint_id),
                "user_id": user_id,
                "timestamp": now,
            }
        )

        # Notify the department admin of the assigned department (if one exists)
        dept_record = db.db.departments.find_one({"name": gemini_analysis.department})
        if dept_record and dept_record.get("admin_id"):
            push_notification(
                db.db,
                dept_record["admin_id"],
                f"📋 New {gemini_analysis.severity} complaint submitted to your department: "
                f"'{gemini_analysis.issue_type}' at {address}. "
                f"Tracking ID: {tracking_id}",
            )

        return {
            "tracking_id": tracking_id,
            "complaint_id": complaint_id,
            "status": "Submitted",
            "department": gemini_analysis.department,
            "priority_score": priority_score,
            "duplicate_count": len(potential_duplicates),
            "message": "Complaint submitted successfully",
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error submitting complaint: {e}")
        raise HTTPException(status_code=500, detail="Failed to submit complaint")


# ---------------------------------------------------------------------------
# Track complaint (public)
# ---------------------------------------------------------------------------

@router.get("/track/{tracking_id}", response_model=ComplaintTrackingResponse)
async def track_complaint(tracking_id: str, db=Depends(get_db)):
    try:
        complaint = db.db.complaints.find_one({"tracking_id": tracking_id})
        if not complaint:
            raise HTTPException(status_code=404, detail="Complaint not found")

        return ComplaintTrackingResponse(
            tracking_id=tracking_id,
            status=complaint["status"],
            department=complaint["department"],
            priority_score=complaint["priority_score"],
            duplicate_count=complaint["duplicate_count"],
            severity=complaint["severity"],
            created_at=complaint["created_at"],
            updated_at=complaint["updated_at"],
            resolved_at=complaint.get("resolved_at"),
            timeline=complaint.get("timeline", []),
            rating=complaint.get("rating"),
            escalated=complaint.get("escalated", False),
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error tracking complaint: {e}")
        raise HTTPException(status_code=500, detail="Failed to track complaint")


# ---------------------------------------------------------------------------
# My complaints (civilian / citizen)
# ---------------------------------------------------------------------------

@router.get("/my-complaints", response_model=list)
async def get_user_complaints(
    user_id: str = Depends(require_authenticated), db=Depends(get_db)
):
    try:
        complaints = list(
            db.db.complaints.find({"user_id": user_id}).sort("created_at", -1)
        )
        for c in complaints:
            c["_id"] = str(c["_id"])
            c["linked_complaints"] = [str(x) for x in c.get("linked_complaints", [])]
        return complaints
    except Exception as e:
        logger.error(f"Error getting user complaints: {e}")
        raise HTTPException(status_code=500, detail="Failed to get complaints")


# ---------------------------------------------------------------------------
# Worker: view assigned complaints
# ---------------------------------------------------------------------------

@router.get("/worker/assigned", response_model=list)
async def get_assigned_to_worker(request: Request, db=Depends(get_db)):
    ctx = get_user_context(request)
    if ctx["role"] not in ("department_worker", "department_admin", "super_admin"):
        raise HTTPException(status_code=403, detail="Workers only")

    complaints = list(
        db.db.complaints.find({"assigned_to": ctx["user_id"]}).sort("priority_score", -1)
    )
    for c in complaints:
        c["_id"] = str(c["_id"])
        c["linked_complaints"] = [str(x) for x in c.get("linked_complaints", [])]
    return complaints


# ---------------------------------------------------------------------------
# Worker: complete complaint  (requires image + note)
# ---------------------------------------------------------------------------

@router.put("/{complaint_id}/complete", response_model=dict)
async def complete_complaint(
    complaint_id: str,
    note: str = Form(...),
    completion_image: UploadFile = File(...),
    request: Request = None,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    if ctx["role"] not in ("department_worker", "department_admin", "super_admin"):
        raise HTTPException(status_code=403, detail="Workers only")

    worker_id = ctx["user_id"]

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Workers can only complete complaints assigned to them
    if ctx["role"] == "department_worker" and complaint.get("assigned_to") != worker_id:
        raise HTTPException(status_code=403, detail="This complaint is not assigned to you")

    if not completion_image or not completion_image.filename:
        raise HTTPException(status_code=400, detail="Completion image is required")

    if not note or len(note.strip()) < 5:
        raise HTTPException(status_code=400, detail="Completion note is required (min 5 chars)")

    # Save completion image
    upload_dir = get_settings().upload_dir
    os.makedirs(upload_dir, exist_ok=True)
    content = await completion_image.read()
    if not FileValidator.validate_file(content, completion_image.content_type):
        raise HTTPException(status_code=400, detail="Invalid completion image")

    ext = os.path.splitext(completion_image.filename)[1] or ".jpg"
    filename = f"comp_{uuid.uuid4().hex}{ext}"
    img_path = os.path.join(upload_dir, filename)
    with open(img_path, "wb") as f:
        f.write(content)

    now = datetime.utcnow()
    timeline_entry = {
        "status": "Resolved",
        "updated_by": worker_id,
        "note": note.strip(),
        "timestamp": now,
    }

    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Resolved",
                "completion_image": filename,  # Store just filename
                "resolved_at": now,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )

    # Notify the submitting civilian
    owner_id = complaint.get("user_id")
    if owner_id:
        push_notification(
            db.db,
            owner_id,
            f"Your complaint ({complaint.get('tracking_id')}) has been resolved. "
            f"Please rate the resolution.",
        )

    return {"message": "Complaint marked as resolved with completion proof"}


# ---------------------------------------------------------------------------
# Civilian: rate resolved complaint
# ---------------------------------------------------------------------------

@router.post("/{complaint_id}/rate", response_model=dict)
async def rate_complaint(
    complaint_id: str,
    body: ComplaintRating,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    if ctx["role"] not in ("civilian", "citizen"):
        raise HTTPException(status_code=403, detail="Only civilians can rate complaints")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if complaint.get("user_id") != ctx["user_id"]:
        raise HTTPException(status_code=403, detail="You can only rate your own complaints")

    if complaint.get("status") not in ("Resolved", "Completed"):
        raise HTTPException(status_code=400, detail="Complaint must be resolved before rating")

    if complaint.get("rating") is not None:
        raise HTTPException(status_code=400, detail="Already rated")

    now = datetime.utcnow()
    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "rating": body.rating,
                "updated_at": now,
                "last_updated_at": now,
            }
        },
    )
    return {"message": "Rating submitted", "rating": body.rating}


# ---------------------------------------------------------------------------
# Civilian: appeal a rejected complaint
# ---------------------------------------------------------------------------

@router.post("/{complaint_id}/appeal", response_model=dict)
async def appeal_complaint(
    complaint_id: str,
    body: ComplaintAppeal,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    if ctx["role"] not in ("civilian", "citizen"):
        raise HTTPException(status_code=403, detail="Only civilians can appeal")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    if complaint.get("user_id") != ctx["user_id"]:
        raise HTTPException(status_code=403, detail="You can only appeal your own complaints")

    if complaint.get("status") != "Rejected":
        raise HTTPException(status_code=400, detail="Only rejected complaints can be appealed")

    now = datetime.utcnow()
    timeline_entry = {
        "status": "Under Review",
        "updated_by": ctx["user_id"],
        "note": f"Appeal submitted: {body.reason}",
        "timestamp": now,
    }

    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Under Review",
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )

    # Notify super admins about the appeal
    from app.utils.notifications import notify_super_admins
    notify_super_admins(
        db.db,
        f"Complaint {complaint.get('tracking_id')} has been appealed by the submitter.",
    )

    return {"message": "Appeal submitted. Your complaint is under review again."}


# ---------------------------------------------------------------------------
# Public statistics
# ---------------------------------------------------------------------------

@router.get("/statistics", response_model=dict)
async def get_complaint_statistics(db=Depends(get_db)):
    try:
        today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        total = db.db.complaints.count_documents({})
        resolved_today = db.db.complaints.count_documents(
            {"status": "Resolved", "resolved_at": {"$gte": today}}
        )
        by_severity = {
            s: db.db.complaints.count_documents({"severity": s})
            for s in ("Low", "Medium", "High", "Critical")
        }
        by_department = {
            dept: db.db.complaints.count_documents({"department": dept})
            for dept in db.db.complaints.distinct("department")
        }
        return {
            "total_complaints": total,
            "resolved_today": resolved_today,
            "by_severity": by_severity,
            "by_department": by_department,
        }
    except Exception as e:
        logger.error(f"Error getting statistics: {e}")
        raise HTTPException(status_code=500, detail="Failed to get statistics")
