from fastapi import APIRouter, Depends, HTTPException, Request
import stripe

from config.settings import settings
from dependencies.auth import get_current_user
from services.user_service import (
    get_user,
    set_stripe_customer,
    set_plan,
    get_user_by_stripe_customer,
)

router = APIRouter()

stripe.api_key = settings.STRIPE_SECRET_KEY


def _ensure_customer(user):
    if user.get("stripe_customer_id"):
        return user["stripe_customer_id"]
    customer = stripe.Customer.create(
        email=user.get("email") or None,
        metadata={"user_id": user["user_id"]},
    )
    set_stripe_customer(user["user_id"], customer.id)
    return customer.id


@router.post("/billing/checkout")
def create_checkout(current_user=Depends(get_current_user)):
    if not settings.STRIPE_SECRET_KEY or not settings.STRIPE_PRICE_PRO:
        raise HTTPException(status_code=503, detail="Billing not configured")

    user = get_user(current_user["user_id"])
    customer_id = _ensure_customer(user)

    session = stripe.checkout.Session.create(
        mode="subscription",
        customer=customer_id,
        client_reference_id=user["user_id"],
        line_items=[{"price": settings.STRIPE_PRICE_PRO, "quantity": 1}],
        success_url=f"{settings.APP_URL}/settings?upgraded=1",
        cancel_url=f"{settings.APP_URL}/settings",
        allow_promotion_codes=True,
    )

    return {"url": session.url}


@router.post("/billing/portal")
def create_portal(current_user=Depends(get_current_user)):
    user = get_user(current_user["user_id"])
    if not user.get("stripe_customer_id"):
        raise HTTPException(status_code=400, detail="No billing account yet")

    session = stripe.billing_portal.Session.create(
        customer=user["stripe_customer_id"],
        return_url=f"{settings.APP_URL}/settings",
    )
    return {"url": session.url}


@router.post("/billing/webhook")
async def stripe_webhook(request: Request):
    payload = await request.body()
    sig = request.headers.get("stripe-signature")

    try:
        event = stripe.Webhook.construct_event(
            payload, sig, settings.STRIPE_WEBHOOK_SECRET
        )
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid signature")

    etype = event["type"]
    obj = event["data"]["object"]

    if etype == "checkout.session.completed":
        user_id = obj.get("client_reference_id")
        customer_id = obj.get("customer")
        if user_id:
            if customer_id:
                set_stripe_customer(user_id, customer_id)
            set_plan(user_id, "pro", "active")

    elif etype in ("customer.subscription.updated", "customer.subscription.created"):
        customer_id = obj.get("customer")
        status = obj.get("status")
        user = get_user_by_stripe_customer(customer_id)
        if user:
            # active/trialing => pro; anything else (past_due, unpaid, canceled) => free
            plan = "pro" if status in ("active", "trialing") else "free"
            set_plan(user["user_id"], plan, status)

    elif etype == "customer.subscription.deleted":
        customer_id = obj.get("customer")
        user = get_user_by_stripe_customer(customer_id)
        if user:
            set_plan(user["user_id"], "free", "canceled")

    return {"received": True}
