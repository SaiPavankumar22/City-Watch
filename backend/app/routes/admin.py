from fastapi import APIRouter, HTTPException, status, Depends, Request
from app.models.schemas import ComplaintUpdate, StatusEnum, UserPromote
from app.models.database import get_db
from app.services.priority_calculator import priority_calculator
from app.utils.rbac import require_super_admin, require_any_admin, get_user_context
from app.utils.notifications import push_notification, notify_super_admins
from bson import ObjectId
from datetime import datetime, timedelta
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/admin", tags=["Admin"])


# ---------------------------------------------------------------------------
# Helper
# ---------------------------------------------------------------------------

def _serialize(doc: dict) -> dict:
    doc["_id"] = str(doc["_id"])
    doc["linked_complaints"] = [str(x) for x in doc.get("linked_complaints", [])]
    return doc


# ---------------------------------------------------------------------------
# SUPER_ADMIN: full dashboard
# ---------------------------------------------------------------------------

@router.get("/dashboard", response_model=dict)
async def get_admin_dashboard(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    try:
        now = datetime.utcnow()
        today = now.replace(hour=0, minute=0, second=0, microsecond=0)

        total_pending = db.db.complaints.count_documents(
            {"status": {"$in": ["Submitted", "Under Review", "Assigned", "In Progress"]}}
        )
        high_priority = db.db.complaints.count_documents(
            {"priority_score": {"$gte": 7}, "status": {"$ne": "Resolved"}}
        )
        escalated_count = db.db.complaints.count_documents({"escalated": True})

        manual_review = list(
            db.db.complaints.find({"ai_confidence": {"$lt": 0.6}, "status": "Submitted"}).limit(20)
        )
        for c in manual_review:
            _serialize(c)

        complaints_today = db.db.complaints.count_documents({"created_at": {"$gte": today}})
        resolved_today = db.db.complaints.count_documents(
            {"status": "Resolved", "resolved_at": {"$gte": today}}
        )

        # Average resolution time (hours)
        res_pipe = [
            {"$match": {"status": "Resolved", "resolved_at": {"$exists": True}}},
            {"$group": {"_id": None, "avg": {"$avg": {"$subtract": ["$resolved_at", "$created_at"]}}}},
        ]
        res_r = list(db.db.complaints.aggregate(res_pipe))
        avg_resolution_hours = round((res_r[0]["avg"] or 0) / 3_600_000, 2) if res_r else 0

        # Most affected area
        area_pipe = [
            {"$group": {"_id": "$address", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 1},
        ]
        area_r = list(db.db.complaints.aggregate(area_pipe))
        most_affected_area = area_r[0]["_id"] if area_r else "N/A"

        # Department workload
        dept_workload = {
            dept: priority_calculator.calculate_department_workload(db.db, dept)
            for dept in db.db.complaints.distinct("department")
        }

        # Department performance (avg rating)
        dept_rating_pipe = [
            {"$match": {"rating": {"$exists": True, "$ne": None}}},
            {"$group": {"_id": "$department", "avg_rating": {"$avg": "$rating"}, "count": {"$sum": 1}}},
            {"$sort": {"avg_rating": -1}},
        ]
        dept_ratings = list(db.db.complaints.aggregate(dept_rating_pipe))

        # Pending by severity
        pending_by_severity = {
            s: db.db.complaints.count_documents({"severity": s, "status": {"$ne": "Resolved"}})
            for s in ("Low", "Medium", "High", "Critical")
        }

        return {
            "total_pending": total_pending,
            "high_priority": high_priority,
            "escalated_count": escalated_count,
            "manual_review_queue": manual_review,
            "complaints_today": complaints_today,
            "resolved_today": resolved_today,
            "avg_resolution_hours": avg_resolution_hours,
            "most_affected_area": most_affected_area,
            "department_workload": dept_workload,
            "department_ratings": dept_ratings,
            "pending_by_severity": pending_by_severity,
        }
    except Exception as e:
        logger.error(f"Error getting admin dashboard: {e}")
        raise HTTPException(status_code=500, detail="Failed to get dashboard data")


# ---------------------------------------------------------------------------
# Dept-wise overview  (super_admin only)
# ---------------------------------------------------------------------------

@router.get("/departments/stats", response_model=list)
async def get_department_stats(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    depts = list(db.db.departments.find({}, {"name": 1, "admin_id": 1}))
    known_names = {d["name"] for d in depts}
    for name in db.db.complaints.distinct("department"):
        if name and name not in known_names:
            depts.append({"_id": None, "name": name, "admin_id": None})

    result = []
    for d in depts:
        name = d["name"]
        stats = {
            "department": name,
            "dept_id": str(d["_id"]) if d.get("_id") else None,
            "has_admin": bool(d.get("admin_id")),
            "new":           db.db.complaints.count_documents({"department": name, "status": "Submitted"}),
            "under_review":  db.db.complaints.count_documents({"department": name, "status": "Under Review"}),
            "assigned":      db.db.complaints.count_documents({"department": name, "status": "Assigned"}),
            "in_progress":   db.db.complaints.count_documents({"department": name, "status": "In Progress"}),
            "completed":     db.db.complaints.count_documents({"department": name, "status": "Completed"}),
            "resolved":      db.db.complaints.count_documents({"department": name, "status": "Resolved"}),
            "rejected":      db.db.complaints.count_documents({"department": name, "status": "Rejected"}),
            "pending_review":db.db.complaints.count_documents({"department": name, "status": "Pending_Review"}),
            "escalated":     db.db.complaints.count_documents({"department": name, "escalated": True}),
        }
        stats["open"] = stats["new"] + stats["under_review"] + stats["assigned"] + stats["in_progress"]
        result.append(stats)

    return sorted(result, key=lambda x: x["open"], reverse=True)


# ---------------------------------------------------------------------------
# Complaints by department (super_admin)
# ---------------------------------------------------------------------------

@router.get("/departments/{dept_name}/complaints", response_model=list)
async def get_dept_complaints(
    dept_name: str,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaints = list(
        db.db.complaints.find({"department": dept_name})
        .sort([("priority_score", -1), ("created_at", -1)])
    )
    for c in complaints:
        _serialize(c)
    return complaints


# ---------------------------------------------------------------------------
# Escalated complaints (super_admin)
# ---------------------------------------------------------------------------

@router.get("/complaints/escalated", response_model=list)
async def get_escalated_complaints(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaints = list(
        db.db.complaints.find({"escalated": True}).sort([("priority_score", -1)])
    )
    for c in complaints:
        _serialize(c)
    return complaints


# ---------------------------------------------------------------------------
# Pending (super_admin) — Unknown dept + Pending_Review
# ---------------------------------------------------------------------------

@router.get("/complaints/pending", response_model=list)
async def get_pending_complaints(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaints = list(
        db.db.complaints.find(
            {"$or": [
                {"department": {"$in": ["Unknown", None, ""]}},
                {"status": "Pending_Review"},
            ]}
        ).sort("priority_score", -1)
    )
    for c in complaints:
        _serialize(c)
    return complaints


# ---------------------------------------------------------------------------
# Pending Rejection Review (super_admin only)
# ---------------------------------------------------------------------------

@router.get("/complaints/pending-review", response_model=list)
async def get_pending_review(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaints = list(
        db.db.complaints.find({"status": "Pending_Review"}).sort("priority_score", -1)
    )
    for c in complaints:
        _serialize(c)
    return complaints


# ---------------------------------------------------------------------------
# All complaints (super_admin)
# ---------------------------------------------------------------------------

@router.get("/complaints/all", response_model=list)
async def get_all_complaints(
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaints = list(
        db.db.complaints.find({}).sort([("priority_score", -1), ("created_at", -1)]).limit(300)
    )
    for c in complaints:
        _serialize(c)
    return complaints


# ---------------------------------------------------------------------------
# Single complaint detail (any admin — with dept-scoping for dept_admin)
# ---------------------------------------------------------------------------

@router.get("/complaints/{complaint_id}", response_model=dict)
async def get_complaint_detail(
    complaint_id: str,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]
    if role not in ("super_admin", "admin", "department_admin", "department_worker"):
        raise HTTPException(status_code=403, detail="Insufficient permissions")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Dept admin: can only view their dept's complaints
    if role == "department_admin":
        user = db.db.users.find_one({"_id": ObjectId(actor_id)}, {"department_id": 1})
        if user and user.get("department_id"):
            dept = db.db.departments.find_one({"_id": ObjectId(user["department_id"])})
            if dept and complaint.get("department") != dept["name"]:
                raise HTTPException(status_code=403, detail="Access denied")

    # Dept worker: can only view their assigned complaints
    if role == "department_worker":
        if complaint.get("assigned_to") != actor_id:
            raise HTTPException(status_code=403, detail="Access denied")

    _serialize(complaint)
    return complaint


# ---------------------------------------------------------------------------
# Approve complaint (super_admin)
# Routes complaint to the dept admin for assignment — does NOT change department.
# ---------------------------------------------------------------------------

@router.post("/complaints/{complaint_id}/approve")
async def approve_complaint(
    complaint_id: str,
    update_data: ComplaintUpdate,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now = datetime.utcnow()
    # Keep the existing department; only route the status to "Under Review"
    new_dept = update_data.department or complaint.get("department", "Unknown")
    timeline_entry = {
        "status": "Under Review",
        "updated_by": actor_id,
        "note": update_data.admin_notes or "Approved by Super Admin — forwarded to department",
        "timestamp": now,
    }
    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Under Review",
                "department": new_dept,
                "admin_notes": update_data.admin_notes,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )

    # Notify submitter
    push_notification(
        db.db, complaint["user_id"],
        f"Your complaint ({complaint.get('tracking_id')}) has been reviewed and forwarded to "
        f"the {new_dept} department for action."
    )

    # Notify dept admin
    dept_record = db.db.departments.find_one({"name": new_dept})
    if dept_record and dept_record.get("admin_id"):
        push_notification(
            db.db, dept_record["admin_id"],
            f"📋 Complaint {complaint.get('tracking_id')} has been approved by Super Admin and "
            f"assigned to your department. Please assign a worker."
        )

    db.db.admin_logs.insert_one(
        {"action": "complaint_approved", "complaint_id": ObjectId(complaint_id),
         "admin_id": actor_id, "timestamp": now}
    )
    return {"message": "Complaint approved and forwarded to department"}


# ---------------------------------------------------------------------------
# Super Admin: confirm rejection OR override (for complaints in Pending_Review)
# ---------------------------------------------------------------------------

@router.post("/complaints/{complaint_id}/confirm-rejection")
async def confirm_rejection(
    complaint_id: str,
    body: dict,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    """Confirm a dept admin's rejection → status becomes 'Rejected'."""
    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now = datetime.utcnow()
    note = body.get("note", "Rejection confirmed by Super Admin")
    timeline_entry = {"status": "Rejected", "updated_by": actor_id, "note": note, "timestamp": now}
    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {"$set": {"status": "Rejected", "updated_at": now, "last_updated_at": now},
         "$push": {"timeline": timeline_entry}},
    )
    push_notification(
        db.db, complaint["user_id"],
        f"Your complaint ({complaint.get('tracking_id')}) has been officially rejected. "
        f"Reason: {note}. You may still appeal."
    )
    return {"message": "Rejection confirmed"}


# ---------------------------------------------------------------------------
# Reject complaint (super_admin) — direct super-admin rejection
# ---------------------------------------------------------------------------

@router.post("/complaints/{complaint_id}/reject")
async def reject_complaint(
    complaint_id: str,
    update_data: ComplaintUpdate,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now = datetime.utcnow()
    timeline_entry = {
        "status": "Rejected",
        "updated_by": actor_id,
        "note": update_data.admin_notes or "Rejected by Super Admin",
        "timestamp": now,
    }
    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Rejected",
                "admin_notes": update_data.admin_notes,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )
    push_notification(
        db.db, complaint["user_id"],
        f"Your complaint ({complaint.get('tracking_id')}) was rejected. "
        f"Reason: {update_data.admin_notes or 'See admin notes'}. You may appeal."
    )
    db.db.admin_logs.insert_one(
        {"action": "complaint_rejected", "complaint_id": ObjectId(complaint_id),
         "admin_id": actor_id, "timestamp": now}
    )
    return {"message": "Complaint rejected"}


# ---------------------------------------------------------------------------
# Update status (any admin)
# ---------------------------------------------------------------------------

@router.post("/complaints/{complaint_id}/update-status")
async def update_complaint_status(
    complaint_id: str,
    update_data: ComplaintUpdate,
    actor_id: str = Depends(require_any_admin),
    db=Depends(get_db),
):
    now = datetime.utcnow()
    new_status = update_data.status or "In Progress"
    update_dict = {
        "status": new_status,
        "admin_notes": update_data.admin_notes,
        "updated_at": now,
        "last_updated_at": now,
    }
    if new_status == StatusEnum.RESOLVED:
        update_dict["resolved_at"] = now

    timeline_entry = {
        "status": new_status,
        "updated_by": actor_id,
        "note": update_data.admin_notes,
        "timestamp": now,
    }

    result = db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {"$set": update_dict, "$push": {"timeline": timeline_entry}},
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Complaint not found")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)}, {"user_id": 1, "tracking_id": 1})
    if complaint:
        push_notification(
            db.db, complaint["user_id"],
            f"Your complaint ({complaint.get('tracking_id')}) status updated to: {new_status}",
        )

    db.db.admin_logs.insert_one(
        {"action": "status_updated", "complaint_id": ObjectId(complaint_id), "admin_id": actor_id, "new_status": new_status, "timestamp": now}
    )
    return {"message": "Status updated"}


# ---------------------------------------------------------------------------
# SUPER_ADMIN: delete complaint
# ---------------------------------------------------------------------------

@router.delete("/complaints/{complaint_id}")
async def delete_complaint(
    complaint_id: str,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    result = db.db.complaints.delete_one({"_id": ObjectId(complaint_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Complaint not found")
    db.db.admin_logs.insert_one(
        {"action": "complaint_deleted", "complaint_id": complaint_id, "admin_id": actor_id, "timestamp": datetime.utcnow()}
    )
    return {"message": "Complaint deleted"}


# ---------------------------------------------------------------------------
# Escalate complaint manually (any admin → notifies super_admin)
# ---------------------------------------------------------------------------

@router.post("/complaints/{complaint_id}/escalate")
async def escalate_complaint(
    complaint_id: str,
    body: dict = {},
    actor_id: str = Depends(require_any_admin),
    db=Depends(get_db),
):
    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now = datetime.utcnow()
    new_priority = min(round(complaint.get("priority_score", 5.0) + 2, 2), 10.0)
    note = body.get("note", "Manually escalated by admin")
    timeline_entry = {
        "status": complaint.get("status"),
        "updated_by": actor_id,
        "note": note,
        "timestamp": now,
    }

    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "escalated": True,
                "priority_score": new_priority,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )
    notify_super_admins(
        db.db,
        f"Complaint {complaint.get('tracking_id')} has been escalated. Reason: {note}",
    )
    return {"message": "Complaint escalated"}


# ---------------------------------------------------------------------------
# SUPER_ADMIN: promote user role
# ---------------------------------------------------------------------------

@router.put("/users/{user_id}/promote")
async def promote_user(
    user_id: str,
    body: UserPromote,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    user = db.db.users.find_one({"_id": ObjectId(user_id)})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    update = {"role": body.new_role}
    if body.department_id:
        update["department_id"] = body.department_id

    db.db.users.update_one({"_id": ObjectId(user_id)}, {"$set": update})
    push_notification(db.db, user_id, f"Your role has been updated to: {body.new_role}")
    return {"message": f"User promoted to {body.new_role}"}


# ---------------------------------------------------------------------------
# SUPER_ADMIN: list all users
# ---------------------------------------------------------------------------

@router.get("/users", response_model=list)
async def list_users(
    actor_id: str = Depends(require_super_admin), db=Depends(get_db)
):
    users = list(db.db.users.find({}, {"password": 0}))
    for u in users:
        u["_id"] = str(u["_id"])
    return users


# ---------------------------------------------------------------------------
# Reassign complaint to a different department (dept_admin or above)
# ---------------------------------------------------------------------------

@router.patch("/complaints/{complaint_id}/reassign-department")
async def reassign_department(
    complaint_id: str,
    body: dict,
    actor_id: str = Depends(require_any_admin),
    db=Depends(get_db),
):
    new_department = body.get("new_department", "").strip()
    reason = body.get("reason", "Reassigned by admin")

    if not new_department:
        raise HTTPException(status_code=400, detail="new_department is required")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    old_dept = complaint.get("department", "Unknown")
    if old_dept == new_department:
        return {"message": "Department unchanged"}

    now = datetime.utcnow()
    timeline_entry = {
        "status": complaint.get("status"),
        "updated_by": actor_id,
        "note": f"Department reassigned: '{old_dept}' → '{new_department}'. Reason: {reason}",
        "timestamp": now,
    }

    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "department": new_department,
                "assigned_department": new_department,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )

    # Notify submitter
    owner_id = complaint.get("user_id")
    if owner_id:
        push_notification(
            db.db, owner_id,
            f"Your complaint ({complaint.get('tracking_id')}) has been reassigned to "
            f"'{new_department}' department.",
        )

    db.db.admin_logs.insert_one({
        "action": "department_reassigned",
        "complaint_id": ObjectId(complaint_id),
        "admin_id": actor_id,
        "old_department": old_dept,
        "new_department": new_department,
        "reason": reason,
        "timestamp": now,
    })

    return {"message": f"Department changed from '{old_dept}' to '{new_department}'"}


# ---------------------------------------------------------------------------
# Analytics (super_admin: all; dept_admin: scoped)
# ---------------------------------------------------------------------------

@router.get("/analytics", response_model=dict)
async def get_analytics(
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]

    if role not in ("super_admin", "department_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")

    # Scope filter for department admins
    dept_filter = {}
    if role == "department_admin":
        user = db.db.users.find_one({"_id": ObjectId(actor_id)}, {"department_id": 1})
        if user and user.get("department_id"):
            dept = db.db.departments.find_one({"_id": ObjectId(user["department_id"])})
            if dept:
                dept_filter = {"department": dept["name"]}

    by_severity = {
        s: db.db.complaints.count_documents({**dept_filter, "severity": s})
        for s in ("Low", "Medium", "High", "Critical")
    }
    by_status = {
        s: db.db.complaints.count_documents({**dept_filter, "status": s})
        for s in ("Submitted", "Under Review", "Assigned", "In Progress", "Resolved", "Rejected")
    }

    dept_stats = list(db.db.complaints.aggregate([
        {"$match": dept_filter},
        {"$group": {
            "_id": "$department",
            "avg_priority": {"$avg": "$priority_score"},
            "avg_rating": {"$avg": "$rating"},
            "count": {"$sum": 1},
        }},
    ]))

    top_areas = list(db.db.complaints.aggregate([
        {"$match": dept_filter},
        {"$group": {"_id": "$address", "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10},
    ]))

    escalated_count = db.db.complaints.count_documents({**dept_filter, "escalated": True})

    return {
        "by_severity": by_severity,
        "by_status": by_status,
        "department_stats": dept_stats,
        "top_areas": top_areas,
        "escalated_count": escalated_count,
    }
