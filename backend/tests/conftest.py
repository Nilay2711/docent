import pytest
from fastapi.testclient import TestClient

import app as app_module
from dependencies.auth import get_current_user

FAKE_USER = {
    "user_id": "user_test",
    "email": "t@example.com",
    "plan": "free",
    "bot_limit": 3,
    "organization": "",
    "default_model": "gpt-4o-mini",
}


@pytest.fixture
def client():
    app_module.app.dependency_overrides[get_current_user] = lambda: FAKE_USER
    c = TestClient(app_module.app)
    yield c
    app_module.app.dependency_overrides.clear()


@pytest.fixture
def anon_client():
    # No auth override — for public endpoints.
    return TestClient(app_module.app)
