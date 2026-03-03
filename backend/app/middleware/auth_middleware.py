from fastapi import Request, HTTPException, status
from fastapi.responses import JSONResponse
from app.utils.auth import jwt_handler
from app.config import get_settings
import logging

logger = logging.getLogger(__name__)


async def jwt_middleware(request: Request, call_next):
    """JWT Authentication Middleware"""

    # Let CORS handle preflight — never block OPTIONS
    if request.method == "OPTIONS":
        return await call_next(request)

    # Skip authentication for public endpoints
    public_endpoints = [
        "/api/auth/register",
        "/api/auth/login",
        "/api/complaints/track",
        "/api/areas/heatmap",
        "/api/analytics/public",
        "/health",
        "/openapi.json",
        "/docs",
        "/redoc"
    ]
    
    if request.url.path in public_endpoints or request.url.path.startswith("/api/auth") or request.url.path.startswith("/uploads"):
        return await call_next(request)
    
    authorization = request.headers.get("Authorization")
    
    if not authorization:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Not authorized"}
        )
    
    try:
        token = jwt_handler.extract_token_from_header(authorization)
        payload = jwt_handler.verify_token(token)
        
        # Add user info to request state
        request.state.user_id = payload.get("sub")
        request.state.user_role = payload.get("role")
        
    except HTTPException as e:
        return JSONResponse(
            status_code=e.status_code,
            content={"detail": e.detail}
        )
    except Exception as e:
        logger.error(f"Authentication error: {str(e)}")
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Invalid token"}
        )
    
    return await call_next(request)
