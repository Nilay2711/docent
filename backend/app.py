from fastapi import FastAPI
from routes.upload import router as upload_router
from routes.chat import router as chat_router
from routes.knowledge import router as knowledge_router
from routes.bots import router as bots_router
from routes.jobs import router as job_router
from routes.user import router as user_router
from routes.config import router as config_router
from routes.dashboard import router as dashboard_router
from routes.analytics import router as analytics_router
from routes.support import router as support_router
from routes.billing import router as billing_router
from routes.public import router as public_router
from middlewares.rate_limit import limiter
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware
from slowapi import _rate_limit_exceeded_handler
from fastapi.middleware.cors import CORSMiddleware
import os

app = FastAPI()

# CORS. Auth is via Bearer tokens (no cookies), and public embed endpoints must
# work from any site, so we allow all origins by default. Set CORS_ORIGINS to a
# comma-separated allowlist to restrict (credentials enabled in that case).
_cors_origins = os.getenv("CORS_ORIGINS", "*").strip()

if _cors_origins == "*":
    _allow_origins = ["*"]
    _allow_credentials = False
else:
    _allow_origins = [o.strip() for o in _cors_origins.split(",") if o.strip()]
    _allow_credentials = True

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allow_origins,
    allow_credentials=_allow_credentials,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Session-Id"
    ]
)

app.include_router(upload_router)
app.include_router(chat_router)
app.include_router(knowledge_router)
app.include_router(bots_router)
app.include_router(job_router)
app.include_router(user_router)
app.include_router(config_router)
app.include_router(dashboard_router)
app.include_router(analytics_router)
app.include_router(support_router)
app.include_router(billing_router)
app.include_router(public_router)

app.state.limiter = limiter

app.add_exception_handler(RateLimitExceeded,_rate_limit_exceeded_handler)

app.add_middleware(SlowAPIMiddleware)

@app.get("/")
def home():
    return{
        "message" : "Backend Running !!" 
    }


