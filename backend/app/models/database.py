from pymongo import MongoClient, GEOSPHERE
from app.config import get_settings


class MongoDatabase:
    def __init__(self):
        self.settings = get_settings()
        self.client = None
        self.db = None

    def connect(self):
        self.client = MongoClient(self.settings.mongodb_uri)
        self.db = self.client[self.settings.mongodb_database]
        self._create_collections()
        self._create_indexes()

    def disconnect(self):
        if self.client:
            self.client.close()

    def _create_collections(self):
        existing = set(self.db.list_collection_names())
        for name in ("users", "complaints", "admin_logs", "departments", "notifications"):
            if name not in existing:
                self.db.create_collection(name)

    def _create_indexes(self):
        # Users
        self.db.users.create_index("email", unique=True)
        self.db.users.create_index("role")
        self.db.users.create_index("department_id")

        # Complaints
        self.db.complaints.create_index("tracking_id", unique=True)
        self.db.complaints.create_index("user_id")
        self.db.complaints.create_index("status")
        self.db.complaints.create_index("department")
        self.db.complaints.create_index("assigned_to")
        self.db.complaints.create_index("priority_score")
        self.db.complaints.create_index("escalated")
        self.db.complaints.create_index("created_at")
        self.db.complaints.create_index("last_updated_at")
        self.db.complaints.create_index([("location", GEOSPHERE)])

        # Admin logs
        self.db.admin_logs.create_index("admin_id")
        self.db.admin_logs.create_index("complaint_id")
        self.db.admin_logs.create_index("created_at")

        # Departments
        self.db.departments.create_index("name", unique=True)
        self.db.departments.create_index("admin_id")

        # Notifications
        self.db.notifications.create_index("user_id")
        self.db.notifications.create_index("read_status")
        self.db.notifications.create_index("created_at")

    def get_collection(self, name: str):
        return self.db[name]


db = MongoDatabase()


def get_db() -> MongoDatabase:
    return db
