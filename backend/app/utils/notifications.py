"""Lightweight helpers for inserting DB-based notifications."""

import logging
from datetime import datetime

logger = logging.getLogger(__name__)


def push_notification(db, user_id: str, message: str) -> None:
    """Insert a single notification document for a user."""
    try:
        db.notifications.insert_one(
            {
                "user_id": user_id,
                "message": message,
                "read_status": False,
                "created_at": datetime.utcnow(),
            }
        )
    except Exception as exc:
        logger.error(f"push_notification failed for user {user_id}: {exc}")


def notify_super_admins(db, message: str) -> None:
    """Notify every user whose role is super_admin or admin."""
    try:
        admins = db.users.find(
            {"role": {"$in": ["super_admin", "admin"]}}, {"_id": 1}
        )
        for admin in admins:
            push_notification(db, str(admin["_id"]), message)
    except Exception as exc:
        logger.error(f"notify_super_admins failed: {exc}")


def notify_department_admins(db, department_name: str, message: str) -> None:
    """Notify the admin of a named department."""
    try:
        dept = db.departments.find_one({"name": department_name}, {"admin_id": 1})
        if dept and dept.get("admin_id"):
            push_notification(db, dept["admin_id"], message)
    except Exception as exc:
        logger.error(f"notify_department_admins failed: {exc}")
