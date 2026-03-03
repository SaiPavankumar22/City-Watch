from fastapi import APIRouter, HTTPException, Depends
from app.models.database import get_db
from app.utils.rbac import require_authenticated
from bson import ObjectId
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("/", response_model=list)
async def get_notifications(
    user_id: str = Depends(require_authenticated), db=Depends(get_db)
):
    notes = list(
        db.db.notifications.find({"user_id": user_id})
        .sort("created_at", -1)
        .limit(50)
    )
    for n in notes:
        n["_id"] = str(n["_id"])
    return notes


@router.get("/unread-count", response_model=dict)
async def unread_count(
    user_id: str = Depends(require_authenticated), db=Depends(get_db)
):
    count = db.db.notifications.count_documents(
        {"user_id": user_id, "read_status": False}
    )
    return {"unread_count": count}


@router.put("/read-all", response_model=dict)
async def mark_all_read(
    user_id: str = Depends(require_authenticated), db=Depends(get_db)
):
    db.db.notifications.update_many(
        {"user_id": user_id, "read_status": False},
        {"$set": {"read_status": True}},
    )
    return {"message": "All notifications marked as read"}


@router.put("/{notification_id}/read", response_model=dict)
async def mark_read(
    notification_id: str,
    user_id: str = Depends(require_authenticated),
    db=Depends(get_db),
):
    try:
        result = db.db.notifications.update_one(
            {"_id": ObjectId(notification_id), "user_id": user_id},
            {"$set": {"read_status": True}},
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid notification id")

    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Notification not found")
    return {"message": "Marked as read"}
