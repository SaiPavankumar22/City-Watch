"""
Multi-factor priority scoring for civic complaints.

Priority Score (1.0 – 10.0) = sum of weighted components:

  Component               Weight   Max points
  ──────────────────────────────────────────
  1. Severity base          40 %      4.0
  2. Issue-type urgency     25 %      2.5
  3. Location sensitivity   20 %      2.0
  4. Duplicate impact       10 %      1.0
  5. AI confidence factor    5 %      0.5
  ──────────────────────────────────────────
  Raw maximum                        10.0  (capped at 10.0)

Additional runtime modifier (applied after capping):
  - Staleness boost: +0–1 for open complaints older than 3 / 7 days
    (used by the escalation service, not at submission time)
"""

from datetime import datetime, timedelta
import uuid
import logging

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Lookup tables
# ---------------------------------------------------------------------------

_SEVERITY_BASE = {
    "Low": 1.5,
    "Medium": 3.0,
    "High": 5.5,
    "Critical": 8.0,
}

# Keywords → urgency score (0 – 1).  Checked against lower-cased issue_type.
_ISSUE_URGENCY: list[tuple[list[str], float]] = [
    # Life-safety critical
    (["gas leak", "explosion", "fire hazard", "road collapse", "bridge damage",
      "downed power", "live wire", "major flood", "open manhole", "sinkhole"], 1.0),
    # High public-health / mobility
    (["sewage overflow", "water main break", "contamination", "traffic signal failure",
      "fallen tree", "waterlogging", "major flooding", "broken bridge"], 0.8),
    # Significant inconvenience / indirect risk
    (["pothole", "broken pipe", "streetlight", "power outage", "road damage",
      "footpath damage", "signal malfunction", "blocked drain"], 0.5),
    # Minor / cosmetic
    (["graffiti", "minor crack", "faded marking", "noise", "abandoned vehicle",
      "illegal parking", "broken bench", "damaged sign"], 0.2),
]

# Keywords checked against lower-cased (address + landmark).
_LOCATION_SENSITIVITY: list[tuple[list[str], float]] = [
    # Emergency & critical infra
    (["hospital", "clinic", "health centre", "health center", "ambulance",
      "fire station", "police station", "emergency"], 1.0),
    # Schools / children
    (["school", "college", "university", "institute", "kindergarten",
      "playground", "coaching"], 0.75),
    # High-traffic roads
    (["national highway", "nh ", " nh-", "state highway", "sh ", " sh-",
      "expressway", "bypass", "main road", "arterial"], 0.65),
    # Dense public spaces
    (["market", "mall", "shopping", "hospital road", "bus stand",
      "railway", "metro", "airport", "stadium"], 0.45),
    # Residential/low-traffic
    (["colony", "sector", "nagar", "ward", "mohalla", "lane", "street"], 0.2),
]


def _urgency_score(issue_type: str) -> float:
    """Return 0–1 urgency factor for an issue type string."""
    lower = issue_type.lower()
    for keywords, score in _ISSUE_URGENCY:
        if any(kw in lower for kw in keywords):
            return score
    return 0.3   # default for unrecognised types


def _location_score(address: str, landmark: str = "") -> float:
    """Return 0–1 location sensitivity factor."""
    lower = (address + " " + (landmark or "")).lower()
    best = 0.0
    for keywords, score in _LOCATION_SENSITIVITY:
        if any(kw in lower for kw in keywords):
            best = max(best, score)
    return best


# ---------------------------------------------------------------------------
# TrackingIDGenerator
# ---------------------------------------------------------------------------

class TrackingIDGenerator:
    @staticmethod
    def generate() -> str:
        year = datetime.utcnow().year
        rand = str(uuid.uuid4()).replace("-", "")[:6].upper()
        return f"CIV-{year}-{rand}"


# ---------------------------------------------------------------------------
# PriorityCalculator
# ---------------------------------------------------------------------------

class PriorityCalculator:

    # Severity weights (used by external callers that only have severity)
    SEVERITY_WEIGHTS = {"Low": 2, "Medium": 5, "High": 8, "Critical": 10}

    @staticmethod
    def calculate_priority(
        severity: str,
        issue_type: str = "",
        duplicate_count: int = 0,
        location_address: str = "",
        landmark: str = "",
        ai_confidence: float = 0.7,
    ) -> float:
        """
        Compute priority score from 1.0–10.0.

        Parameters
        ----------
        severity        : "Low" | "Medium" | "High" | "Critical"
        issue_type      : free-text issue label from AI
        duplicate_count : number of confirmed duplicates
        location_address: street address
        landmark        : nearby landmark
        ai_confidence   : model confidence (0–1)
        """
        # 1. Severity base (40 %)
        sev_base = _SEVERITY_BASE.get(severity, 3.0)
        sev_component = sev_base * 0.50           # max = 8.0 * 0.5 = 4.0

        # 2. Issue-type urgency (25 %)
        urgency = _urgency_score(issue_type)
        urgency_component = urgency * 2.5         # max = 1.0 * 2.5 = 2.5

        # 3. Location sensitivity (20 %)
        loc = _location_score(location_address, landmark)
        loc_component = loc * 2.0                 # max = 1.0 * 2.0 = 2.0

        # 4. Duplicate impact (10 %)
        dup_component = min(duplicate_count * 0.25, 1.0)   # max = 1.0

        # 5. AI confidence factor (5 %)
        conf_component = 0.5 if ai_confidence >= 0.65 else 0.0

        raw = (
            sev_component
            + urgency_component
            + loc_component
            + dup_component
            + conf_component
        )

        # Bonus: Critical severity + sensitive location
        if severity == "Critical" and loc >= 0.65:
            raw = min(raw + 1.0, 10.0)

        return min(round(raw, 2), 10.0)

    @staticmethod
    def recalculate_on_duplicate(complaint: dict, new_duplicate_count: int) -> float:
        """Recalculate priority when a new duplicate is found."""
        return PriorityCalculator.calculate_priority(
            severity=complaint.get("severity", "Medium"),
            issue_type=complaint.get("issue_type", ""),
            duplicate_count=new_duplicate_count,
            location_address=complaint.get("address", ""),
            landmark=complaint.get("landmark", ""),
            ai_confidence=complaint.get("ai_confidence", 0.7),
        )

    @staticmethod
    def apply_staleness_boost(base_score: float, created_at: datetime, severity: str) -> float:
        """
        Increase priority for long-open complaints.
        The boost is severity-aware (Critical issues get boosted faster).
        """
        age_hours = (datetime.utcnow() - created_at).total_seconds() / 3600

        thresholds = {
            "Critical": [(24, 1.5), (48, 2.5)],
            "High":     [(48, 1.0), (96, 2.0)],
            "Medium":   [(72, 0.5), (168, 1.5)],
            "Low":      [(120, 0.3), (240, 1.0)],
        }

        boosts = thresholds.get(severity, thresholds["Medium"])
        boost = 0.0
        for threshold_hours, boost_value in sorted(boosts, reverse=True):
            if age_hours >= threshold_hours:
                boost = boost_value
                break

        return min(round(base_score + boost, 2), 10.0)

    # ------------------------------------------------------------------
    # Department analytics
    # ------------------------------------------------------------------

    @staticmethod
    def calculate_department_workload(db, department: str) -> dict:
        """Return comprehensive workload metrics for a department."""
        try:
            total = db.complaints.count_documents({"department": department})
            pending = db.complaints.count_documents({
                "department": department,
                "status": {"$in": ["Submitted", "Under Review", "Assigned", "In Progress"]},
            })
            resolved = db.complaints.count_documents({"department": department, "status": "Resolved"})
            escalated = db.complaints.count_documents({"department": department, "escalated": True})

            by_severity = {
                s: db.complaints.count_documents({"department": department, "severity": s})
                for s in ("Low", "Medium", "High", "Critical")
            }

            # Avg resolution time (hours)
            res_pipe = [
                {
                    "$match": {
                        "department": department,
                        "status": "Resolved",
                        "resolved_at": {"$exists": True},
                    }
                },
                {
                    "$group": {
                        "_id": None,
                        "avg_ms": {"$avg": {"$subtract": ["$resolved_at", "$created_at"]}},
                    }
                },
            ]
            res_r = list(db.complaints.aggregate(res_pipe))
            avg_hours = round((res_r[0]["avg_ms"] or 0) / 3_600_000, 2) if res_r else 0

            # Avg priority score
            prio_pipe = [
                {"$match": {"department": department}},
                {"$group": {"_id": None, "avg": {"$avg": "$priority_score"}}},
            ]
            prio_r = list(db.complaints.aggregate(prio_pipe))
            avg_priority = round(prio_r[0]["avg"], 2) if prio_r else 0

            # Overload index: pending / max(1, resolved) — lower is better
            overload_index = round(pending / max(resolved, 1), 2)

            return {
                "department": department,
                "total_complaints": total,
                "pending": pending,
                "resolved": resolved,
                "escalated": escalated,
                "resolution_rate": round((resolved / total * 100) if total else 0, 2),
                "avg_resolution_hours": avg_hours,
                "avg_priority_score": avg_priority,
                "overload_index": overload_index,
                "by_severity": by_severity,
            }
        except Exception as e:
            logger.error(f"Error calculating department workload: {e}")
            return {}

    @staticmethod
    def calculate_resolution_time(created_at: datetime, resolved_at: datetime = None) -> float:
        if resolved_at is None:
            resolved_at = datetime.utcnow()
        return round((resolved_at - created_at).total_seconds() / 3600, 2)


tracking_id_generator = TrackingIDGenerator()
priority_calculator = PriorityCalculator()
