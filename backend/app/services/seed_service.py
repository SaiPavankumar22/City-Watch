"""
Seed the database with the initial SUPER_ADMIN account on first startup.
Password is hashed with bcrypt — never stored in plain text.
"""

import logging
from datetime import datetime

import bcrypt

logger = logging.getLogger(__name__)

_SUPER_ADMIN = {
    "full_name": "Pavan",
    "username": "Pavan",
    "email": "pavan@gmail.com",
    "raw_password": "pavan@12345",
    "role": "super_admin",
}


def seed_super_admin(db) -> None:
    """Create the default super_admin if none exists in the database."""
    if db.users.count_documents({"role": "super_admin"}) > 0:
        logger.info("Super admin already exists — skipping seed.")
        return

    hashed = bcrypt.hashpw(
        _SUPER_ADMIN["raw_password"].encode("utf-8"), bcrypt.gensalt()
    ).decode("utf-8")

    db.users.insert_one(
        {
            "full_name": _SUPER_ADMIN["full_name"],
            "username": _SUPER_ADMIN["username"],
            "email": _SUPER_ADMIN["email"],
            "password": hashed,
            "role": _SUPER_ADMIN["role"],
            "department_id": None,
            "created_at": datetime.utcnow(),
            "updated_at": datetime.utcnow(),
        }
    )
    logger.info(f"Super admin seeded: {_SUPER_ADMIN['email']}")
