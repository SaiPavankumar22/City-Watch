"""
Role-based access control dependency injection helpers.

Role hierarchy (highest → lowest):
  super_admin / admin  >  department_admin  >  department_worker  >  civilian / citizen
"""

from fastapi import Request, HTTPException, status

# Normalise legacy role values so old tokens still work
_ROLE_ALIASES: dict[str, str] = {
    "admin": "super_admin",   # legacy admin = super_admin
    "citizen": "civilian",    # legacy citizen = civilian
}


def _normalise(role: str) -> str:
    return _ROLE_ALIASES.get(role, role)


def _extract(request: Request) -> tuple[str, str]:
    """Return (user_id, normalised_role) or raise 401."""
    user_id = getattr(request.state, "user_id", None)
    role = getattr(request.state, "user_role", None)
    if not user_id or not role:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
        )
    return user_id, _normalise(role)


# ---------------------------------------------------------------------------
# Generic factory
# ---------------------------------------------------------------------------

def require_roles(*allowed_roles: str):
    """Return a FastAPI dependency that allows only the specified (normalised) roles."""
    allowed = set(allowed_roles)

    def dependency(request: Request) -> str:
        user_id, role = _extract(request)
        if role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role(s): {', '.join(allowed_roles)}",
            )
        return user_id

    return dependency


# ---------------------------------------------------------------------------
# Named dependencies (use directly with Depends)
# ---------------------------------------------------------------------------

def require_authenticated(request: Request) -> str:
    user_id, _ = _extract(request)
    return user_id


def require_super_admin(request: Request) -> str:
    return require_roles("super_admin")(request)


def require_any_admin(request: Request) -> str:
    return require_roles("super_admin", "department_admin")(request)


def require_department_admin(request: Request) -> str:
    return require_roles("department_admin")(request)


def require_worker_or_above(request: Request) -> str:
    return require_roles("super_admin", "department_admin", "department_worker")(request)


def require_civilian(request: Request) -> str:
    return require_roles("civilian")(request)


# ---------------------------------------------------------------------------
# Helpers that expose both id AND role
# ---------------------------------------------------------------------------

def get_user_context(request: Request) -> dict:
    """Return {'user_id': ..., 'role': ...} for routes that need both."""
    user_id, role = _extract(request)
    return {"user_id": user_id, "role": role}
