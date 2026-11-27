"""Tests for Supabase bearer-token validation without network access."""

from __future__ import annotations

from unittest.mock import Mock

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from api.auth import require_user, verify_supabase_token
from api.main import app


def test_missing_bearer_token_is_rejected() -> None:
    with pytest.raises(HTTPException) as raised:
        require_user(None)

    assert raised.value.status_code == 401


@pytest.mark.parametrize(
    "authorization",
    ["Basic test-token", "Bearer", "Bearer    "],
)
def test_malformed_authorization_header_is_rejected(authorization: str) -> None:
    with pytest.raises(HTTPException) as raised:
        require_user(authorization)

    assert raised.value.status_code == 401


@pytest.mark.parametrize(
    "token",
    ["expired.jwt.token", "invalid-signature.jwt.token"],
)
def test_supabase_rejects_expired_or_invalid_signature(
    monkeypatch: pytest.MonkeyPatch,
    token: str,
) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://project.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-test-key")
    get_user = Mock(return_value=Mock(status_code=401))
    monkeypatch.setattr("api.auth.httpx.get", get_user)

    with pytest.raises(HTTPException) as raised:
        verify_supabase_token(token)

    assert raised.value.status_code == 401
    get_user.assert_called_once()
    assert get_user.call_args.args[0] == "https://project.example/auth/v1/user"


def test_valid_token_returns_user_from_supabase(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://project.example/")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-test-key")
    get_user = Mock(
        return_value=Mock(
            status_code=200,
            json=Mock(return_value={"id": "test-user-id"}),
        )
    )
    monkeypatch.setattr("api.auth.httpx.get", get_user)

    user = require_user("Bearer valid-test-token")

    assert user.id == "test-user-id"
    assert get_user.call_args.kwargs["headers"] == {
        "apikey": "publishable-test-key",
        "Authorization": "Bearer valid-test-token",
    }


def test_protected_api_routes_reject_requests_without_a_bearer_token() -> None:
    client = TestClient(app)
    responses = [
        client.get("/recipes"),
        client.get("/recipes/R001"),
        client.post("/recipes", json={"ingredients": ["tomato"]}),
        client.post(
            "/detect",
            files={"file": ("fridge.png", b"test-image", "image/png")},
        ),
    ]

    assert [response.status_code for response in responses] == [401, 401, 401, 401]


def test_authenticated_api_route_accepts_a_valid_supabase_bearer_token(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("SUPABASE_URL", "https://project.example")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "publishable-test-key")
    get_user = Mock(
        return_value=Mock(
            status_code=200,
            json=Mock(return_value={"id": "test-user-id"}),
        )
    )
    monkeypatch.setattr("api.auth.httpx.get", get_user)

    response = TestClient(app).get(
        "/recipes?limit=1",
        headers={"Authorization": "Bearer valid-test-token"},
    )

    assert response.status_code == 200
    assert len(response.json()["items"]) <= 1
    get_user.assert_called_once()
