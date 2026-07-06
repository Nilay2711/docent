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

def _fake_event(payload):
    return staticmethod(lambda p, s, sec: payload)


def test_webhook_checkout_completed_sets_pro(anon_client, monkeypatch):
    monkeypatch.setattr(
        billing.stripe.Webhook, "construct_event",
        _fake_event({
            "type": "checkout.session.completed",
            "data": {"object": {"client_reference_id": "u1", "customer": "cus_1"}},
        }),
    )
    calls = {}
    monkeypatch.setattr(billing, "set_stripe_customer", lambda uid, cid: calls.update(cust=(uid, cid)))
    monkeypatch.setattr(billing, "set_plan", lambda uid, plan, status=None: calls.update(plan=(uid, plan, status)))

    r = anon_client.post("/billing/webhook", content=b"{}", headers={"stripe-signature": "x"})
    assert r.status_code == 200
    assert calls["plan"] == ("u1", "pro", "active")


def test_webhook_subscription_deleted_sets_free(anon_client, monkeypatch):
    monkeypatch.setattr(
        billing.stripe.Webhook, "construct_event",
        _fake_event({
            "type": "customer.subscription.deleted",
            "data": {"object": {"customer": "cus_1"}},
        }),
    )
    monkeypatch.setattr(billing, "get_user_by_stripe_customer", lambda cid: {"user_id": "u1"})
    calls = {}
    monkeypatch.setattr(billing, "set_plan", lambda uid, plan, status=None: calls.update(plan=(uid, plan, status)))

    r = anon_client.post("/billing/webhook", content=b"{}", headers={"stripe-signature": "x"})
    assert r.status_code == 200
    assert calls["plan"] == ("u1", "free", "canceled")


def test_webhook_bad_signature_400(anon_client, monkeypatch):
    def boom(p, s, sec):
        raise ValueError("bad sig")
    monkeypatch.setattr(billing.stripe.Webhook, "construct_event", staticmethod(boom))
    r = anon_client.post("/billing/webhook", content=b"{}", headers={"stripe-signature": "x"})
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
