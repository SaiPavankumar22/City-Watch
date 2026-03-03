import asyncio
import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import get_settings
from app.models.database import db
from app.middleware.auth_middleware import jwt_middleware
from app.routes import auth, complaints, admin, areas
from app.routes import departments, notifications, messages
from app.services.seed_service import seed_super_admin
from app.services.escalation_service import run_escalation

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

settings = get_settings()

app = FastAPI(
    title="City Watch API",
    description="Civic Infrastructure Issue Escalation Platform",
    version="2.0.0",
)

# Serve uploaded images / videos as static files at /uploads/<filename>
_UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(_UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=_UPLOAD_DIR), name="uploads")

# ---------------------------------------------------------------------------
# Middleware  (registration order matters: last added = outermost = runs first)
# ---------------------------------------------------------------------------

# JWT inner (runs after CORS resolves preflight)
app.add_middleware(BaseHTTPMiddleware, dispatch=jwt_middleware)

# CORS outer (handles OPTIONS preflight before JWT sees the request)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(auth.router)
app.include_router(complaints.router)
app.include_router(admin.router)
app.include_router(areas.router)
app.include_router(departments.router)
app.include_router(notifications.router)
app.include_router(messages.router)

# ---------------------------------------------------------------------------
# Background escalation loop (runs every hour)
# ---------------------------------------------------------------------------

async def _escalation_loop() -> None:
    """Periodically check for and escalate stale complaints."""
    while True:
        await asyncio.sleep(3600)   # 1 hour
        try:
            count = run_escalation(db.db)
            if count:
                logger.info(f"Escalation loop: {count} complaint(s) escalated.")
        except Exception as exc:
            logger.error(f"Escalation loop error: {exc}")


# ---------------------------------------------------------------------------
# Lifecycle events
# ---------------------------------------------------------------------------

@app.on_event("startup")
async def startup() -> None:
    try:
        db.connect()
        logger.info("Connected to MongoDB")
    except Exception as exc:
        logger.error(f"Failed to connect to MongoDB: {exc}")
        raise

    # Seed the default SUPER_ADMIN if none exists
    try:
        seed_super_admin(db.db)
    except Exception as exc:
        logger.error(f"Super admin seed failed: {exc}")

    # Start the background escalation task
    asyncio.create_task(_escalation_loop())


@app.on_event("shutdown")
async def shutdown() -> None:
    db.disconnect()
    logger.info("Disconnected from MongoDB")


# ---------------------------------------------------------------------------
# Utility endpoints
# ---------------------------------------------------------------------------

@app.get("/health")
async def health_check():
    return {"status": "ok", "environment": settings.environment, "database": "connected"}


@app.get("/")
async def root():
    return {
        "message": "City Watch API v2",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host=settings.api_host,
        port=settings.api_port,
        reload=settings.debug,
    )
