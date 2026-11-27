"""Authentication helpers for Supabase-backed API routes."""

from __future__ import annotations

import os
from dataclasses import dataclass

import httpx
from fastapi import Header, HTTPException


@dataclass(frozen=True)
class AuthenticatedUser:
    id: str


def _supabase_auth_settings() -> tuple[str, str]:
    url = os.getenv("SUPABASE_URL", "").rstrip("/")
    publishable_key = os.getenv("SUPABASE_PUBLISHABLE_KEY", "")
    if not url or not publishable_key:
        raise HTTPException(
            status_code=503,
            detail="Authentication is not configured.",
        )
    return url, publishable_key


def verify_supabase_token(token: str) -> AuthenticatedUser:
    """Validate an access token against Supabase Auth's get-user endpoint."""
    url, publishable_key = _supabase_auth_settings()
    try:
        response = httpx.get(
            f"{url}/auth/v1/user",
            headers={
                "apikey": publishable_key,
                "Authorization": f"Bearer {token}",
            },
            timeout=5.0,
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service is unavailable.",
        ) from exc

    if response.status_code in (401, 403):
        raise HTTPException(status_code=401, detail="Invalid or expired access token.")
    if response.status_code == 429 or response.status_code >= 500:
        raise HTTPException(status_code=503, detail="Authentication service is unavailable.")
    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Invalid or expired access token.")

    try:
        user = response.json()
    except ValueError as exc:
        raise HTTPException(
            status_code=503,
            detail="Authentication service returned an invalid response.",
        ) from exc
    user_id = user.get("id") if isinstance(user, dict) else None
    if not isinstance(user_id, str) or not user_id:
        raise HTTPException(
            status_code=503,
            detail="Authentication service returned an invalid response.",
        )
    return AuthenticatedUser(id=user_id)


def require_user(
    authorization: str | None = Header(default=None),
) -> AuthenticatedUser:
    if not authorization:
        raise HTTPException(
            status_code=401,
            detail="A valid bearer token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    scheme, separator, token = authorization.partition(" ")
    if not separator or scheme.casefold() != "bearer" or not token.strip():
        raise HTTPException(
            status_code=401,
            detail="A valid bearer token is required.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return verify_supabase_token(token.strip())
