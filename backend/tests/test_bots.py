from datetime import datetime
import routes.bots as bots


def make_bot(**kw):
    base = {
        "bot_id": "b1",
        "name": "Bot",
        "user_id": "user_test",
        "created_at": datetime(2026, 7, 1),
        "updated_at": datetime(2026, 7, 1),
    }
    base.update(kw)
    return base


# ---------- bot limit ----------

def test_create_bot_blocked_at_limit(client, monkeypatch):
    monkeypatch.setattr(bots, "get_all_bots", lambda uid: [make_bot()] * 3)
    r = client.post("/bots", json={})
    assert r.status_code == 403
    assert "limit" in r.json()["detail"].lower()


def test_create_bot_under_limit(client, monkeypatch):
    monkeypatch.setattr(bots, "get_all_bots", lambda uid: [])
    monkeypatch.setattr(bots, "create_bots", lambda **kw: make_bot(bot_id="new"))
    r = client.post("/bots", json={})
    assert r.status_code == 200
    assert r.json()["bot"]["bot_id"] == "new"


# ---------- ownership: GET ----------

def test_get_bot_owner_ok(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: make_bot())
    r = client.get("/bots/b1")
    assert r.status_code == 200
    assert r.json()["bot"]["bot_id"] == "b1"


def test_get_bot_non_owner_404(client, monkeypatch):
    # Non-owner must not learn the bot exists, nor read its share config.
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: None)
    r = client.get("/bots/b1")
    assert r.status_code == 404


# ---------- ownership: PATCH ----------

def test_patch_bot_non_owner_403(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: None)
    r = client.patch("/bots/b1", json={"name": "Hacked"})
    assert r.status_code == 403


def test_patch_bot_owner_rename_ok(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: make_bot())
    monkeypatch.setattr(bots, "update_bot", lambda bid, uid, updates: make_bot(**updates))
    r = client.patch("/bots/b1", json={"name": "New Name"})
    assert r.status_code == 200
    assert r.json()["bot"]["name"] == "New Name"


def test_patch_bot_invalid_model_400(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: make_bot())
    monkeypatch.setattr(bots, "get_allowed_model_ids", lambda: {"gpt-4o-mini"})
    r = client.patch("/bots/b1", json={"model": "totally-fake-model"})
    assert r.status_code == 400


# ---------- ownership: DELETE ----------

def test_delete_bot_non_owner_403(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: None)
    r = client.delete("/bots/b1")
    assert r.status_code == 403


def test_delete_bot_owner_ok(client, monkeypatch):
    monkeypatch.setattr(bots, "verify_bot_ownership", lambda bid, uid: make_bot())
    monkeypatch.setattr(bots, "delete_vectors_by_bot_id", lambda bid: True)
    monkeypatch.setattr(bots, "delete_bot_conversations", lambda bid: True)
    monkeypatch.setattr(bots, "delete_bot_jobs", lambda bid: True)
    monkeypatch.setattr(bots, "delete_bot", lambda bid, uid: 1)
    r = client.delete("/bots/b1")
    assert r.status_code == 200
    assert r.json()["success"] is True
