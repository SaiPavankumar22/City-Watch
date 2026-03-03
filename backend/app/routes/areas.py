from fastapi import APIRouter, HTTPException, status, Depends
from app.models.database import get_db
from app.models.schemas import HeatmapDataPoint
from bson import ObjectId
from datetime import datetime, timedelta
import logging

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/areas", tags=["Public Analytics"])


@router.get("/heatmap", response_model=dict)
async def get_heatmap_data(db = Depends(get_db)):
    """Get heatmap data for visualization (public endpoint)"""
    try:
        # Get all complaints (excluding Resolved and Rejected)
        complaints = list(db.db.complaints.find({
            "status": {"$nin": ["Rejected", "Resolved"]}
        }))
        
        if not complaints:
            return {"data": [], "center": {"lat": 0, "lng": 0}}
        
        # Cluster complaints by location
        heatmap_points = {}
        
        for complaint in complaints:
            # Round coordinates to create clusters
            lat_cluster = round(complaint["latitude"], 3)
            lon_cluster = round(complaint["longitude"], 3)
            key = f"{lat_cluster},{lon_cluster}"
            
            if key not in heatmap_points:
                heatmap_points[key] = {
                    "latitude": complaint["latitude"],
                    "longitude": complaint["longitude"],
                    "complaint_count": 0,
                    "severity_scores": [],
                    "priority_scores": [],
                    "issue_types": []
                }
            
            heatmap_points[key]["complaint_count"] += 1
            
            # Map severity to numeric value
            severity_map = {"Low": 1, "Medium": 2, "High": 3, "Critical": 4}
            heatmap_points[key]["severity_scores"].append(
                severity_map.get(complaint.get("severity"), 1)
            )
            heatmap_points[key]["priority_scores"].append(complaint.get("priority_score", 0))
            heatmap_points[key]["issue_types"].append(complaint.get("issue_type", "Unknown"))
        
        # Convert to response format
        data_points = []
        for key, point in heatmap_points.items():
            avg_severity = sum(point["severity_scores"]) / len(point["severity_scores"])
            avg_priority = sum(point["priority_scores"]) / len(point["priority_scores"])
            
            # Weight for heatmap intensity
            weight = (avg_priority / 10) * (point["complaint_count"] / 10)
            
            # Get most common issue type
            from collections import Counter
            most_common_issue = Counter(point["issue_types"]).most_common(1)[0][0]
            
            data_points.append({
                "latitude": point["latitude"],
                "longitude": point["longitude"],
                "weight": min(weight, 1.0),
                "complaint_count": point["complaint_count"],
                "avg_severity": avg_severity,
                "priority_score": avg_priority,
                "most_common_issue": most_common_issue
            })
        
        # Calculate center
        avg_lat = sum(p["latitude"] for p in data_points) / len(data_points)
        avg_lng = sum(p["longitude"] for p in data_points) / len(data_points)
        
        return {
            "data": data_points,
            "center": {"lat": avg_lat, "lng": avg_lng}
        }
    
    except Exception as e:
        logger.error(f"Error getting heatmap data: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get heatmap data"
        )


@router.get("/heatmap/cluster/{lat}/{lng}")
async def get_cluster_details(lat: float, lng: float, db = Depends(get_db)):
    """Get details of a heatmap cluster (public endpoint)"""
    try:
        # Find complaints near this location (excluding Resolved and Rejected)
        radius = 0.01  # ~1 km
        
        complaints = list(db.db.complaints.find({
            "latitude": {"$gte": lat - radius, "$lte": lat + radius},
            "longitude": {"$gte": lng - radius, "$lte": lng + radius},
            "status": {"$nin": ["Rejected", "Resolved"]}
        }))
        
        if not complaints:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No complaints found in this area"
            )
        
        # Analyze cluster
        by_issue = {}
        by_severity = {}
        resolved_count = 0
        
        for complaint in complaints:
            issue = complaint.get("issue_type", "Unknown")
            severity = complaint.get("severity", "Unknown")
            
            by_issue[issue] = by_issue.get(issue, 0) + 1
            by_severity[severity] = by_severity.get(severity, 0) + 1
            
            if complaint.get("status") == "Resolved":
                resolved_count += 1
        
        resolution_rate = round((resolved_count / len(complaints)) * 100, 2)
        
        return {
            "location": {"lat": lat, "lng": lng},
            "total_complaints": len(complaints),
            "resolved": resolved_count,
            "resolution_rate": resolution_rate,
            "by_issue_type": by_issue,
            "by_severity": by_severity,
            "complaints": [
                {
                    "tracking_id": c.get("tracking_id"),
                    "issue_type": c.get("issue_type"),
                    "description": c.get("description"),
                    "address": c.get("address"),
                    "severity": c.get("severity"),
                    "status": c.get("status"),
                    "department": c.get("department"),
                    "priority_score": c.get("priority_score"),
                    "image_url": c.get("image_url"),
                    "created_at": c.get("created_at"),
                    "escalated": c.get("escalated", False),
                }
                for c in complaints[:10]
            ]
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting cluster details: {str(e)}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to get cluster details"
        )


@router.get("/complaint/{tracking_id}", response_model=dict)
async def get_public_complaint_detail(tracking_id: str, db=Depends(get_db)):
    """Return public-safe complaint details — no user PII exposed."""
    try:
        complaint = db.db.complaints.find_one({"tracking_id": tracking_id.upper()})
        if not complaint:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found")

        return {
            "tracking_id": complaint.get("tracking_id"),
            "issue_type": complaint.get("issue_type"),
            "description": complaint.get("description"),
            "address": complaint.get("address"),
            "landmark": complaint.get("landmark"),
            "severity": complaint.get("severity"),
            "status": complaint.get("status"),
            "department": complaint.get("department"),
            "priority_score": complaint.get("priority_score"),
            "duplicate_count": complaint.get("duplicate_count", 0),
            "image_url": complaint.get("image_url"),
            "latitude": complaint.get("latitude"),
            "longitude": complaint.get("longitude"),
            "created_at": complaint.get("created_at"),
            "resolved_at": complaint.get("resolved_at"),
            "escalated": complaint.get("escalated", False),
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting public complaint detail: {e}")
        raise HTTPException(status_code=500, detail="Failed to get complaint detail")
