from fastapi import APIRouter, Depends, HTTPException, Request
import razorpay

from config.settings import settings
from dependencies.auth import get_current_user
from services.user_service import get_user, set_plan, set_billing

router = APIRouter()


def _client():
    return razorpay.Client(
        auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
    )


@router.post("/billing/checkout")
def create_checkout(current_user=Depends(get_current_user)):
    if not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET and settings.RAZORPAY_PLAN_PRO):
        raise HTTPException(status_code=503, detail="Billing not configured")

    user = get_user(current_user["user_id"])

    try:
        sub = _client().subscription.create({
            "plan_id": settings.RAZORPAY_PLAN_PRO,
            "total_count": 12,            # 12 billing cycles (e.g. monthly for a year)
            "customer_notify": 1,
            "notes": {"user_id": user["user_id"]},
        })
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Checkout failed: {e}")

    # Store the subscription so we can cancel it later.
    set_billing(user["user_id"], subscription_id=sub.get("id"))

    url = sub.get("short_url")
    if not url:
        raise HTTPException(status_code=502, detail="No checkout URL from Razorpay")

    return {"url": url}


@router.post("/billing/cancel")
def cancel_subscription(current_user=Depends(get_current_user)):
    user = get_user(current_user["user_id"])
    sub_id = user.get("ls_subscription_id")
    if not sub_id:
        raise HTTPException(status_code=400, detail="No active subscription")

    try:
        # cancel_at_cycle_end=1 keeps Pro until the paid period ends.
        _client().subscription.cancel(sub_id, {"cancel_at_cycle_end": 1})
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Cancel failed: {e}")

    return {"success": True}


@router.post("/billing/webhook")
async def razorpay_webhook(request: Request):
    payload = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    try:
        _client().utility.verify_webhook_signature(
            payload.decode("utf-8"),
            signature,
            settings.RAZORPAY_WEBHOOK_SECRET,
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid signature")

    body = await request.json()
    event = body.get("event", "")
    sub = (
        body.get("payload", {})
        .get("subscription", {})
        .get("entity", {})
    )
    user_id = (sub.get("notes") or {}).get("user_id")
    if not user_id:
        return {"received": True}

    set_billing(user_id, subscription_id=sub.get("id"))

    # Active states -> Pro; terminal states -> Free.
    if event in ("subscription.activated", "subscription.charged", "subscription.resumed", "subscription.authenticated"):
        set_plan(user_id, "pro", event.split(".")[-1])
    elif event in ("subscription.cancelled", "subscription.completed", "subscription.halted", "subscription.expired", "subscription.paused"):
        set_plan(user_id, "free", event.split(".")[-1])

    return {"received": True}
