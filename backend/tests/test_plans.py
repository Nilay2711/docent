from services.plan_service import plan_of, PLANS
import routes.billing as billing
import routes.public as pub


# ---------- plan mapping ----------

def test_plan_of_free_and_pro():
    assert plan_of({"plan": "free"})["bot_limit"] == 1
    assert plan_of({"plan": "pro"})["bot_limit"] == 10
    assert plan_of({"plan": "pro"})["branding"] is False


def test_plan_of_defaults_to_free():
    assert plan_of({}) == PLANS["free"]
    assert plan_of({"plan": "nonsense"}) == PLANS["free"]


# ---------- webhook drives the plan (server-authoritative) ----------

class _OkUtil:
    def verify_webhook_signature(self, body, sig, secret):
        return True


class _OkClient:
    utility = _OkUtil()


def _sub_event(event, user_id="u1", sub_id="sub_1"):
    return {
        "event": event,
        "payload": {"subscription": {"entity": {"id": sub_id, "notes": {"user_id": user_id}}}},
    }


def test_webhook_activated_sets_pro(anon_client, monkeypatch):
    monkeypatch.setattr(billing, "_client", lambda: _OkClient())
    calls = {}
    monkeypatch.setattr(billing, "set_billing", lambda uid, **kw: calls.update(billing=uid))
    monkeypatch.setattr(billing, "set_plan", lambda uid, plan, status=None: calls.update(plan=(uid, plan)))

    r = anon_client.post("/billing/webhook", json=_sub_event("subscription.activated"),
                         headers={"X-Razorpay-Signature": "x"})
    assert r.status_code == 200
    assert calls["plan"] == ("u1", "pro")


def test_webhook_cancelled_sets_free(anon_client, monkeypatch):
    monkeypatch.setattr(billing, "_client", lambda: _OkClient())
    calls = {}
    monkeypatch.setattr(billing, "set_billing", lambda uid, **kw: None)
    monkeypatch.setattr(billing, "set_plan", lambda uid, plan, status=None: calls.update(plan=(uid, plan)))

    r = anon_client.post("/billing/webhook", json=_sub_event("subscription.cancelled"),
                         headers={"X-Razorpay-Signature": "x"})
    assert r.status_code == 200
    assert calls["plan"] == ("u1", "free")


def test_webhook_bad_signature_400(anon_client, monkeypatch):
    class _FailUtil:
        def verify_webhook_signature(self, *a):
            raise ValueError("bad sig")

    class _FailClient:
        utility = _FailUtil()

    monkeypatch.setattr(billing, "_client", lambda: _FailClient())
    r = anon_client.post("/billing/webhook", json={"event": "subscription.activated"},
                         headers={"X-Razorpay-Signature": "x"})
    assert r.status_code == 400


# ---------- branding reflects owner plan ----------

def test_public_bot_branding_free(anon_client, monkeypatch):
    monkeypatch.setattr(pub, "get_bot_by_public_key",
                        lambda k: {"bot_id": "b", "user_id": "u", "is_public": True, "is_active": True, "name": "B"})
    monkeypatch.setattr(pub, "get_user", lambda uid: {"plan": "free"})
    r = anon_client.get("/public/bot/k")
    assert r.status_code == 200
    assert r.json()["bot"]["branding"] is True


def test_public_bot_branding_pro(anon_client, monkeypatch):
    monkeypatch.setattr(pub, "get_bot_by_public_key",
                        lambda k: {"bot_id": "b", "user_id": "u", "is_public": True, "is_active": True, "name": "B"})
    monkeypatch.setattr(pub, "get_user", lambda uid: {"plan": "pro"})
    r = anon_client.get("/public/bot/k")
    assert r.json()["bot"]["branding"] is False
