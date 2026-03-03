"""
Complaint-scoped messaging between Department Admin and Workers.

Dept admin can post instructions/notes; workers can reply.
Super admin can read all threads.
Messages are stored in the `complaint_messages` collection.
"""

from fastapi import APIRouter, HTTPException, Depends, Request
from app.models.database import get_db
from app.utils.rbac import get_user_context
from app.utils.notifications import push_notification
from bson import ObjectId
from datetime import datetime
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/complaints", tags=["Messages"])

_ALLOWED = {"super_admin", "admin", "department_admin", "department_worker"}


def _allowed(role):
    if role not in _ALLOWED:
        raise HTTPException(status_code=403, detail="Not authorised to send messages")


# ---------------------------------------------------------------------------
# GET  /api/complaints/{id}/messages  – fetch thread
# ---------------------------------------------------------------------------

@router.get("/{complaint_id}/messages", response_model=list)
async def get_messages(
    complaint_id: str,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    _allowed(ctx["role"])

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)}, {"_id": 1})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    msgs = list(
        db.db.complaint_messages.find(
            {"complaint_id": complaint_id}
        ).sort("created_at", 1)
    )
    for m in msgs:
        m["_id"] = str(m["_id"])
    return msgs


# ---------------------------------------------------------------------------
# POST /api/complaints/{id}/messages  – send a message
# ---------------------------------------------------------------------------

@router.post("/{complaint_id}/messages", response_model=dict)
async def send_message(
    complaint_id: str,
    body: dict,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, sender_id = ctx["role"], ctx["user_id"]
    _allowed(role)

    text = (body.get("message") or "").strip()
    if not text:
        raise HTTPException(status_code=400, detail="Message cannot be empty")
    if len(text) > 1000:
        raise HTTPException(status_code=400, detail="Message too long (max 1000 chars)")

    complaint = db.db.complaints.find_one(
        {"_id": ObjectId(complaint_id)},
        {"user_id": 1, "tracking_id": 1, "assigned_to": 1, "department": 1}
    )
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    # Dept worker can only message on their assigned complaint
    if role == "department_worker" and complaint.get("assigned_to") != sender_id:
        raise HTTPException(status_code=403, detail="You are not assigned to this complaint")

    # Resolve sender name
    sender = db.db.users.find_one({"_id": ObjectId(sender_id)}, {"full_name": 1, "username": 1})
    sender_name = (sender or {}).get("full_name") or (sender or {}).get("username") or "Unknown"

    now = datetime.utcnow()
    msg_doc = {
        "complaint_id": complaint_id,
        "sender_id": sender_id,
        "sender_name": sender_name,
        "sender_role": role,
        "message": text,
        "created_at": now,
    }
    result = db.db.complaint_messages.insert_one(msg_doc)

    # Notify the other party
    if role == "department_admin":
        worker_id = complaint.get("assigned_to")
        if worker_id:
            push_notification(
                db.db, worker_id,
                f"📨 New instruction from dept admin on {complaint.get('tracking_id')}: {text[:60]}…"
                if len(text) > 60 else f"📨 New instruction from dept admin on {complaint.get('tracking_id')}: {text}",
            )
    elif role == "department_worker":
        # Notify dept admin — find dept admin via department name
        dept = db.db.departments.find_one({"name": complaint.get("department")})
        if dept and dept.get("admin_id"):
            push_notification(
                db.db, dept["admin_id"],
                f"💬 Worker replied on {complaint.get('tracking_id')}: {text[:60]}…"
                if len(text) > 60 else f"💬 Worker replied on {complaint.get('tracking_id')}: {text}",
            )

    msg_doc["_id"] = str(result.inserted_id)
    return {"message": "Sent", "id": str(result.inserted_id)}
