from fastapi import APIRouter, HTTPException, status, Depends, Request
from app.models.schemas import UserCreate, UserLogin, TokenResponse, UserResponse
from app.models.database import get_db
from app.utils.auth import jwt_handler, password_handler
from bson import ObjectId
from datetime import datetime
import logging

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _build_user_response(user_doc: dict, user_id: str) -> UserResponse:
    return UserResponse(
        **{
            "_id": user_id,
            "email": user_doc["email"],
            "full_name": user_doc["full_name"],
            "username": user_doc.get("username"),
            "role": user_doc.get("role", "civilian"),
            "department_id": user_doc.get("department_id"),
            "created_at": user_doc["created_at"],
        }
    )


@router.post("/register", response_model=TokenResponse)
async def register(user_data: UserCreate, db=Depends(get_db)):
    try:
        if db.db.users.find_one({"email": user_data.email}):
            raise HTTPException(status_code=400, detail="Email already registered")

        hashed = password_handler.hash_password(user_data.password)
        now = datetime.utcnow()

        user_doc = {
            "email": user_data.email,
            "password": hashed,
            "full_name": user_data.full_name,
            "username": user_data.username or user_data.full_name,
            "role": "civilian",          # all self-registered users start as civilian
            "department_id": None,
            "created_at": now,
            "updated_at": now,
        }

        result = db.db.users.insert_one(user_doc)
        user_id = str(result.inserted_id)

        access_token = jwt_handler.create_token(
            {"sub": user_id, "email": user_data.email, "role": "civilian"},
            token_type="access",
        )
        refresh_token = jwt_handler.create_token(
            {"sub": user_id, "email": user_data.email},
            token_type="refresh",
        )

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            user=UserResponse(
                **{
                    "_id": user_id,
                    "email": user_data.email,
                    "full_name": user_data.full_name,
                    "username": user_data.username or user_data.full_name,
                    "role": "civilian",
                    "department_id": None,
                    "created_at": now,
                }
            ),
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Registration error: {e}")
        raise HTTPException(status_code=500, detail="Registration failed")


@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, db=Depends(get_db)):
    try:
        user = db.db.users.find_one({"email": credentials.email})
        if not user or not password_handler.verify_password(credentials.password, user["password"]):
            raise HTTPException(status_code=401, detail="Invalid email or password")

        user_id = str(user["_id"])
        role = user.get("role", "civilian")

        access_token = jwt_handler.create_token(
            {"sub": user_id, "email": credentials.email, "role": role},
            token_type="access",
        )
        refresh_token = jwt_handler.create_token(
            {"sub": user_id, "email": credentials.email},
            token_type="refresh",
        )

        return TokenResponse(
            access_token=access_token,
            refresh_token=refresh_token,
            user=_build_user_response(user, user_id),
        )

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Login error: {e}")
        raise HTTPException(status_code=500, detail="Login failed")


@router.post("/refresh", response_model=dict)
async def refresh_token(request: Request, db=Depends(get_db)):
    try:
        auth_header = request.headers.get("Authorization")
        token = jwt_handler.extract_token_from_header(auth_header)
        payload = jwt_handler.verify_token(token)

        if payload.get("type") != "refresh":
            raise HTTPException(status_code=400, detail="Invalid token type")

        user_id = payload.get("sub")
        user = db.db.users.find_one({"_id": ObjectId(user_id)})
        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        access_token = jwt_handler.create_token(
            {"sub": user_id, "email": user["email"], "role": user.get("role", "civilian")},
            token_type="access",
        )
        return {"access_token": access_token, "token_type": "bearer"}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Token refresh error: {e}")
        raise HTTPException(status_code=500, detail="Token refresh failed")
