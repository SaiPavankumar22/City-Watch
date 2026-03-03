"""
Duplicate complaint detection using:
  - Haversine distance (≤ configured radius, default 100 m)
  - Jaccard word-similarity on description (≥ configured threshold, default 0.6)
  - Same issue_type
  - Within configured recency window (default 7 days)

On a duplicate match, the original complaint's priority is recalculated
using the updated duplicate_count via the new multi-factor PriorityCalculator.
"""

from datetime import datetime, timedelta
from math import radians, sin, cos, sqrt, atan2
from app.config import get_settings
from app.services.priority_calculator import priority_calculator
import logging

logger = logging.getLogger(__name__)


class DuplicateDetector:

    def __init__(self):
        self.settings = get_settings()

    # ------------------------------------------------------------------
    # Distance helpers
    # ------------------------------------------------------------------

    @staticmethod
    def haversine_m(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """Return distance in metres between two GPS coordinates."""
        R = 6_371_000
        phi1, phi2 = radians(lat1), radians(lat2)
        dphi = radians(lat2 - lat1)
        dlambda = radians(lon2 - lon1)
        a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
        return R * 2 * atan2(sqrt(a), sqrt(1 - a))

    # kept for compatibility
    def calculate_distance(self, lat1, lon1, lat2, lon2):
        return self.haversine_m(lat1, lon1, lat2, lon2)

    # ------------------------------------------------------------------
    # Text similarity
    # ------------------------------------------------------------------

    @staticmethod
    def jaccard_similarity(s1: str, s2: str) -> float:
        """Word-level Jaccard similarity between two strings."""
        if not s1 or not s2:
            return 0.0
        w1 = set(s1.lower().split())
        w2 = set(s2.lower().split())
        union = w1 | w2
        if not union:
            return 0.0
        return len(w1 & w2) / len(union)

    string_similarity = jaccard_similarity.__func__   # alias for old callers

    # ------------------------------------------------------------------
    # Duplicate detection
    # ------------------------------------------------------------------

    async def find_duplicates(self, db, complaint_data: dict) -> list:
        """
        Return a list of existing complaints that are likely duplicates.
        Each entry: {complaint_id, tracking_id, distance_meters, description_similarity, created_at}
        """
        duplicates = []
        try:
            cutoff = datetime.utcnow() - timedelta(days=self.settings.default_duplicate_days)
            candidates = db.complaints.find({
                "issue_type": complaint_data["issue_type"],
                "created_at": {"$gte": cutoff},
                "status": {"$ne": "Rejected"},
            })

            for doc in candidates:
                dist = self.haversine_m(
                    complaint_data["latitude"], complaint_data["longitude"],
                    doc["latitude"], doc["longitude"],
                )
                sim = self.jaccard_similarity(
                    complaint_data.get("description", ""),
                    doc.get("description", ""),
                )
                if (
                    dist <= self.settings.default_duplicate_radius_meters
                    and sim >= self.settings.duplicate_similarity_threshold
                ):
                    duplicates.append({
                        "complaint_id": str(doc["_id"]),
                        "tracking_id": doc["tracking_id"],
                        "distance_meters": round(dist, 1),
                        "description_similarity": round(sim, 3),
                        "created_at": doc["created_at"],
                    })

            logger.info(f"Found {len(duplicates)} duplicate(s) for new complaint")
        except Exception as e:
            logger.error(f"Error finding duplicates: {e}")

        return duplicates

    # ------------------------------------------------------------------
    # Duplicate linking + priority recalculation
    # ------------------------------------------------------------------

    async def link_duplicates(self, db, new_complaint_id, duplicate_ids: list) -> None:
        """
        For each original complaint:
          - increment duplicate_count
          - push new_complaint_id into linked_complaints
          - recalculate priority using the updated duplicate_count
        """
        try:
            for dup_id in duplicate_ids:
                # Increment duplicate_count first and read the fresh doc
                db.complaints.update_one(
                    {"_id": dup_id},
                    {
                        "$inc": {"duplicate_count": 1},
                        "$push": {"linked_complaints": str(new_complaint_id)},
                        "$set": {"updated_at": datetime.utcnow()},
                    },
                )
                updated = db.complaints.find_one({"_id": dup_id})
                if updated:
                    new_priority = priority_calculator.calculate_priority(
                        severity=updated.get("severity", "Medium"),
                        issue_type=updated.get("issue_type", ""),
                        duplicate_count=updated.get("duplicate_count", 0),
                        location_address=updated.get("address", ""),
                        landmark=updated.get("landmark", ""),
                        ai_confidence=updated.get("ai_confidence", 0.7),
                    )
                    db.complaints.update_one(
                        {"_id": dup_id},
                        {"$set": {"priority_score": new_priority}},
                    )
                    logger.info(
                        f"Recalculated priority for {updated['tracking_id']}: "
                        f"{updated.get('priority_score')} → {new_priority}"
                    )
        except Exception as e:
            logger.error(f"Error linking duplicates: {e}")

    # kept for backwards compat (called by old code)
    def calculate_priority(self, complaint: dict) -> float:
        return priority_calculator.calculate_priority(
            severity=complaint.get("severity", "Medium"),
            issue_type=complaint.get("issue_type", ""),
            duplicate_count=complaint.get("duplicate_count", 0),
            location_address=complaint.get("address", ""),
            landmark=complaint.get("landmark", ""),
            ai_confidence=complaint.get("ai_confidence", 0.7),
        )


duplicate_detector = DuplicateDetector()
