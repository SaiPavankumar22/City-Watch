import os
from pathlib import Path
import logging

logger = logging.getLogger(__name__)


class FileValidator:
    ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp'}
    ALLOWED_VIDEO_TYPES = {'video/mp4', 'video/quicktime', 'video/x-msvideo'}
    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

    @staticmethod
    def validate_file(file_content: bytes, file_type: str) -> bool:
        """Validate file type and size"""
        if len(file_content) > FileValidator.MAX_FILE_SIZE:
            logger.warning(f"File too large: {len(file_content)} bytes")
            return False
        
        if file_type not in FileValidator.ALLOWED_IMAGE_TYPES and \
           file_type not in FileValidator.ALLOWED_VIDEO_TYPES:
            logger.warning(f"Invalid file type: {file_type}")
            return False
        
        return True

    @staticmethod
    def get_safe_filename(original_filename: str) -> str:
        """Generate safe filename"""
        import uuid
        name, ext = os.path.splitext(original_filename)
        return f"{uuid.uuid4()}{ext}"


class LocationValidator:
    @staticmethod
    def validate_coordinates(latitude: float, longitude: float) -> bool:
        """Validate GPS coordinates"""
        if not (-90 <= latitude <= 90):
            return False
        if not (-180 <= longitude <= 180):
            return False
        return True


class TextValidator:
    @staticmethod
    def validate_description(text: str, min_length: int = 10, max_length: int = 1000) -> bool:
        """Validate description text"""
        if not text or not isinstance(text, str):
            return False
        text_length = len(text.strip())
        return min_length <= text_length <= max_length

    @staticmethod
    def validate_address(text: str, min_length: int = 5, max_length: int = 200) -> bool:
        """Validate address"""
        if not text or not isinstance(text, str):
            return False
        text_length = len(text.strip())
        return min_length <= text_length <= max_length


class RateLimiter:
    def __init__(self, db):
        self.db = db

    async def check_rate_limit(self, user_id: str, max_complaints_per_hour: int = 5) -> bool:
        """Check if user has exceeded rate limit"""
        from datetime import datetime, timedelta
        
        try:
            one_hour_ago = datetime.utcnow() - timedelta(hours=1)
            count = self.db.complaints.count_documents({
                "user_id": user_id,
                "created_at": {"$gte": one_hour_ago}
            })
            
            return count < max_complaints_per_hour
        except Exception as e:
            logger.error(f"Error checking rate limit: {str(e)}")
            return True  # Allow on error
