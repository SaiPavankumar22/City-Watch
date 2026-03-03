"""
Tiered escalation service for City Watch.

Escalation thresholds (hours of inactivity):
  Severity   Level-1 (dept alert)   Level-2 (super admin + escalated=True)
  ────────   ───────────────────    ─────────────────────────────────────
  Critical         24 h                        48 h
  High             48 h                        96 h
  Medium           72 h                       168 h  (7 days)
  Low             120 h                       240 h  (10 days)

Level-1  : push notification to department admin, boost priority by 1.0
Level-2  : mark escalated=True, push to super admins, boost priority by 2.5
"""

import logging
from datetime import datetime, timedelta

from app.utils.notifications import push_notification, notify_super_admins, notify_department_admins
from app.services.priority_calculator import priority_calculator

logger = logging.getLogger(__name__)

# Hours of inactivity → escalation level
_THRESHOLDS: dict[str, dict[str, float]] = {
    "Critical": {"level1": 24,  "level2": 48},
    "High":     {"level1": 48,  "level2": 96},
    "Medium":   {"level1": 72,  "level2": 168},
    "Low":      {"level1": 120, "level2": 240},
}

_PRIORITY_BOOST = {"level1": 1.0, "level2": 2.5}

_ACTIVE_STATUSES = ["Submitted", "Under Review", "Assigned", "In Progress"]


def _hours_inactive(complaint: dict) -> float:
    """Return hours since the complaint was last touched."""
    anchor = complaint.get("last_updated_at") or complaint.get("created_at")
    if not anchor:
        return 0.0
    return (datetime.utcnow() - anchor).total_seconds() / 3600


def _get_thresholds(severity: str) -> dict[str, float]:
    return _THRESHOLDS.get(severity, _THRESHOLDS["Medium"])


def run_escalation(db) -> dict[str, int]:
    """
    Scan all open complaints and apply tiered escalation.
    Returns counts: {"level1": N, "level2": N}.
    """
    open_complaints = list(
        db.complaints.find(
            {"status": {"$in": _ACTIVE_STATUSES}},
            {
                "_id": 1, "tracking_id": 1, "severity": 1, "status": 1,
                "department": 1, "user_id": 1, "priority_score": 1,
                "escalated": 1, "escalation_level": 1,
                "last_updated_at": 1, "created_at": 1,
                "address": 1, "issue_type": 1, "landmark": 1,
                "ai_confidence": 1,
            },
        )
    )

    counts = {"level1": 0, "level2": 0}
    now = datetime.utcnow()

    for c in open_complaints:
        cid = c["_id"]
        severity = c.get("severity", "Medium")
        thresholds = _get_thresholds(severity)
        inactive_hours = _hours_inactive(c)
        current_level = c.get("escalation_level", 0)

        # ── Level-2 escalation ──────────────────────────────────────────
        if inactive_hours >= thresholds["level2"] and current_level < 2:
            new_priority = min(
                round(c.get("priority_score", 5.0) + _PRIORITY_BOOST["level2"], 2), 10.0
            )
            _apply_escalation(
                db, cid, now,
                level=2,
                new_priority=new_priority,
                note=(
                    f"Auto-escalated (Level 2): inactive for "
                    f"{int(inactive_hours)} h — severity {severity}"
                ),
            )

            # Notify submitter
            if c.get("user_id"):
                push_notification(
                    db, c["user_id"],
                    f"⚠️ Your complaint {c.get('tracking_id')} has been escalated to senior "
                    f"management after {int(inactive_hours)} hours of inactivity.",
                )

            # Notify all super admins
            notify_super_admins(
                db,
                f"🚨 Escalated ({severity}): {c.get('tracking_id')} — "
                f"{c.get('issue_type', 'Issue')} at {c.get('address', 'Unknown location')}",
            )
            counts["level2"] += 1
            logger.info(f"[Level-2] Escalated: {c.get('tracking_id')} ({severity}, {int(inactive_hours)}h)")

        # ── Level-1 escalation ──────────────────────────────────────────
        elif inactive_hours >= thresholds["level1"] and current_level < 1:
            new_priority = min(
                round(c.get("priority_score", 5.0) + _PRIORITY_BOOST["level1"], 2), 10.0
            )
            _apply_escalation(
                db, cid, now,
                level=1,
                new_priority=new_priority,
                note=(
                    f"Auto-escalated (Level 1): inactive for "
                    f"{int(inactive_hours)} h — severity {severity}"
                ),
                escalated_flag=False,   # level-1 does NOT set escalated=True yet
            )

            # Notify dept admin
            if c.get("department"):
                notify_department_admins(
                    db, c["department"],
                    f"⏰ Complaint {c.get('tracking_id')} ({severity}) needs attention — "
                    f"inactive for {int(inactive_hours)} hours.",
                )
            counts["level1"] += 1
            logger.info(f"[Level-1] Alert sent: {c.get('tracking_id')} ({severity}, {int(inactive_hours)}h)")

    total = counts["level1"] + counts["level2"]
    if total:
        logger.info(f"Escalation run complete: {counts}")
    return counts


def _apply_escalation(
    db,
    complaint_id,
    now: datetime,
    level: int,
    new_priority: float,
    note: str,
    escalated_flag: bool = True,
) -> None:
    """Write escalation fields and append a timeline entry."""
    timeline_entry = {
        "status": "Escalated" if escalated_flag else "Escalation Warning",
        "updated_by": "System",
        "note": note,
        "timestamp": now,
    }
    update_set = {
        "priority_score": new_priority,
        "last_updated_at": now,
        "updated_at": now,
        "escalation_level": level,
    }
    if escalated_flag:
        update_set["escalated"] = True

    db.complaints.update_one(
        {"_id": complaint_id},
        {
            "$set": update_set,
            "$push": {"timeline": timeline_entry},
        },
    )
