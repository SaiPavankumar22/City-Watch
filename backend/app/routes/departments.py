from fastapi import APIRouter, HTTPException, status, Depends, Request
from app.models.schemas import DepartmentCreate
from app.models.database import get_db
from app.utils.rbac import require_super_admin, require_authenticated, get_user_context
from app.utils.notifications import push_notification
from bson import ObjectId
from datetime import datetime
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/departments", tags=["Departments"])


# ---------------------------------------------------------------------------
# SUPER_ADMIN: create department
# ---------------------------------------------------------------------------

@router.post("/", response_model=dict)
async def create_department(
    data: DepartmentCreate,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    if db.db.departments.find_one({"name": data.name}):
        raise HTTPException(status_code=400, detail="Department already exists")

    result = db.db.departments.insert_one(
        {"name": data.name, "admin_id": None, "created_at": datetime.utcnow()}
    )
    return {"id": str(result.inserted_id), "message": "Department created"}


# ---------------------------------------------------------------------------
# All authenticated: list / get departments
# ---------------------------------------------------------------------------

@router.get("/", response_model=list)
async def list_departments(
    actor_id: str = Depends(require_authenticated), db=Depends(get_db)
):
    depts = list(db.db.departments.find())
    for d in depts:
        d["_id"] = str(d["_id"])
    return depts


@router.get("/{dept_id}", response_model=dict)
async def get_department(
    dept_id: str,
    actor_id: str = Depends(require_authenticated),
    db=Depends(get_db),
):
    dept = db.db.departments.find_one({"_id": ObjectId(dept_id)})
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")
    dept["_id"] = str(dept["_id"])
    return dept


# ---------------------------------------------------------------------------
# SUPER_ADMIN: assign department admin
# ---------------------------------------------------------------------------

@router.put("/{dept_id}/admin", response_model=dict)
async def assign_department_admin(
    dept_id: str,
    body: dict,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    user_id = body.get("user_id")
    if not user_id:
        raise HTTPException(status_code=400, detail="user_id required")

    try:
        user = db.db.users.find_one({"_id": ObjectId(user_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user_id")

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    dept = db.db.departments.find_one({"_id": ObjectId(dept_id)})
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    db.db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"role": "department_admin", "department_id": dept_id}},
    )
    db.db.departments.update_one(
        {"_id": ObjectId(dept_id)}, {"$set": {"admin_id": user_id}}
    )
    push_notification(db.db, user_id, f"You have been assigned as admin of '{dept['name']}' department.")
    return {"message": f"User promoted to department_admin for '{dept['name']}'"}


# ---------------------------------------------------------------------------
# SUPER_ADMIN: promote user to department_worker
# ---------------------------------------------------------------------------

@router.put("/{dept_id}/workers", response_model=dict)
async def add_department_worker(
    dept_id: str,
    body: dict,
    actor_id: str = Depends(require_super_admin),
    db=Depends(get_db),
):
    user_id = body.get("user_id")
    if not user_id:
        raise HTTPException(status_code=400, detail="user_id required")

    dept = db.db.departments.find_one({"_id": ObjectId(dept_id)})
    if not dept:
        raise HTTPException(status_code=404, detail="Department not found")

    db.db.users.update_one(
        {"_id": ObjectId(user_id)},
        {"$set": {"role": "department_worker", "department_id": dept_id}},
    )
    push_notification(
        db.db, user_id, f"You have been added as a worker in '{dept['name']}' department."
    )
    return {"message": "User assigned as department_worker"}


# ---------------------------------------------------------------------------
# Department admin (or above): view complaints in department
# ---------------------------------------------------------------------------

@router.get("/{dept_id}/complaints", response_model=list)
async def get_department_complaints(
    dept_id: str,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]

    if role in ("super_admin",):
        dept = db.db.departments.find_one({"_id": ObjectId(dept_id)})
    elif role == "department_admin":
        dept = db.db.departments.find_one({"_id": ObjectId(dept_id), "admin_id": actor_id})
    else:
        raise HTTPException(status_code=403, detail="Insufficient permissions")

    if not dept:
        raise HTTPException(status_code=404, detail="Department not found or access denied")

    complaints = list(
        db.db.complaints.find({"department": dept["name"]}).sort("priority_score", -1)
    )
    for c in complaints:
        c["_id"] = str(c["_id"])
        c["linked_complaints"] = [str(x) for x in c.get("linked_complaints", [])]
    return complaints


# ---------------------------------------------------------------------------
# Department admin (or above): assign complaint to worker
# ---------------------------------------------------------------------------

@router.post("/{dept_id}/complaints/{complaint_id}/assign", response_model=dict)
async def assign_to_worker(
    dept_id: str,
    complaint_id: str,
    body: dict,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]

    if role not in ("super_admin", "department_admin"):
        raise HTTPException(status_code=403, detail="Department admins only")

    worker_id = body.get("worker_id")
    if not worker_id:
        raise HTTPException(status_code=400, detail="worker_id required")

    worker = db.db.users.find_one(
        {"_id": ObjectId(worker_id), "role": "department_worker", "department_id": dept_id}
    )
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found in this department")

    now = datetime.utcnow()
    timeline_entry = {
        "status": "Assigned",
        "updated_by": actor_id,
        "note": f"Assigned to worker {worker.get('full_name', worker_id)}",
        "timestamp": now,
    }

    result = db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Assigned",
                "assigned_to": worker_id,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Complaint not found")

    push_notification(db.db, worker_id, "A new complaint has been assigned to you.")
    return {"message": "Complaint assigned to worker"}


# ---------------------------------------------------------------------------
# Department admin: reject a complaint (routes to Pending_Review for super admin)
# ---------------------------------------------------------------------------

@router.post("/{dept_id}/complaints/{complaint_id}/reject", response_model=dict)
async def dept_reject_complaint(
    dept_id: str,
    complaint_id: str,
    body: dict,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]

    if role not in ("super_admin", "department_admin"):
        raise HTTPException(status_code=403, detail="Department admins only")

    reason = body.get("reason", "").strip()
    if not reason:
        raise HTTPException(status_code=400, detail="A rejection reason is required")

    complaint = db.db.complaints.find_one({"_id": ObjectId(complaint_id)})
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found")

    now = datetime.utcnow()
    timeline_entry = {
        "status": "Pending_Review",
        "updated_by": actor_id,
        "note": f"Dept admin rejected: {reason}",
        "timestamp": now,
    }
    db.db.complaints.update_one(
        {"_id": ObjectId(complaint_id)},
        {
            "$set": {
                "status": "Pending_Review",
                "rejection_reason": reason,
                "updated_at": now,
                "last_updated_at": now,
            },
            "$push": {"timeline": timeline_entry},
        },
    )

    # Notify the complaint owner
    if complaint.get("user_id"):
        push_notification(
            db.db, complaint["user_id"],
            f"Your complaint ({complaint.get('tracking_id')}) was flagged for review "
            f"by the department admin. Reason: {reason}. Awaiting Super Admin decision.",
        )

    # Notify super admins
    from app.utils.notifications import notify_super_admins
    notify_super_admins(
        db.db,
        f"🔍 Dept admin rejected complaint {complaint.get('tracking_id')} "
        f"({complaint.get('department')}). Reason: {reason}. Please review.",
    )

    return {"message": "Complaint flagged for super admin review"}


# ---------------------------------------------------------------------------
# Department admin (or above): department analytics
# ---------------------------------------------------------------------------

@router.get("/{dept_id}/analytics", response_model=dict)
async def department_analytics(
    dept_id: str,
    request: Request,
    db=Depends(get_db),
):
    ctx = get_user_context(request)
    role, actor_id = ctx["role"], ctx["user_id"]

    if role in ("super_admin",):
        dept = db.db.departments.find_one({"_id": ObjectId(dept_id)})
    elif role == "department_admin":
        dept = db.db.departments.find_one({"_id": ObjectId(dept_id), "admin_id": actor_id})
    else:
        raise HTTPException(status_code=403, detail="Insufficient permissions")

    if not dept:
        raise HTTPException(status_code=404, detail="Department not found or access denied")

    dname = dept["name"]

    total = db.db.complaints.count_documents({"department": dname})
    open_c = db.db.complaints.count_documents(
        {"department": dname, "status": {"$in": ["Submitted", "Under Review", "Assigned", "In Progress"]}}
    )
    resolved = db.db.complaints.count_documents({"department": dname, "status": "Resolved"})

    # Avg resolution time (ms → hours)
    res_pipe = [
        {"$match": {"department": dname, "status": "Resolved", "resolved_at": {"$exists": True}}},
        {"$group": {"_id": None, "avg": {"$avg": {"$subtract": ["$resolved_at", "$created_at"]}}}},
    ]
    res_r = list(db.db.complaints.aggregate(res_pipe))
    avg_hours = round((res_r[0]["avg"] or 0) / 3_600_000, 2) if res_r else 0

    # Avg rating
    rat_pipe = [
        {"$match": {"department": dname, "rating": {"$exists": True, "$ne": None}}},
        {"$group": {"_id": None, "avg": {"$avg": "$rating"}}},
    ]
    rat_r = list(db.db.complaints.aggregate(rat_pipe))
    avg_rating = round(rat_r[0]["avg"], 2) if rat_r else None

    # Worker workload
    workers = list(
        db.db.users.find(
            {"role": "department_worker", "department_id": dept_id}, {"_id": 1, "full_name": 1}
        )
    )
    worker_workload = []
    for w in workers:
        wid = str(w["_id"])
        active = db.db.complaints.count_documents(
            {"assigned_to": wid, "status": {"$in": ["Assigned", "In Progress"]}}
        )
        done = db.db.complaints.count_documents(
            {"assigned_to": wid, "status": "Resolved"}
        )
        worker_workload.append(
            {"worker_id": wid, "name": w.get("full_name", ""), "active": active, "resolved": done}
        )

    return {
        "department": dname,
        "total_complaints": total,
        "open": open_c,
        "resolved": resolved,
        "resolution_rate": round((resolved / total * 100) if total else 0, 2),
        "avg_resolution_hours": avg_hours,
        "avg_rating": avg_rating,
        "worker_workload": worker_workload,
    }
