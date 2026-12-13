import asyncio
from contextlib import asynccontextmanager, suppress
from fastapi import FastAPI, APIRouter
from starlette.middleware.cors import CORSMiddleware
import os
import logging
from pathlib import Path

# PostgreSQL connection (loads .env internally)
from lib.db_sql import client, db, init_db, close_db  # noqa: E402

try:  # launched as `backend.server` (the default)
    from backend.clerk_auth import clerk_router, require_user  # noqa: F401
except ModuleNotFoundError:  # launched from inside backend/ as `server`
    from clerk_auth import clerk_router, require_user  # noqa: F401

from routers import admin as admin_routes, booking as booking_routes  # noqa: E402
from lib.authz import ensure_admin_accounts  # noqa: E402


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables
    await init_db()
    app.state.accounts_task = asyncio.create_task(
        ensure_admin_accounts()
    )  # allowlisted admins get a Clerk account
    yield
    with suppress(asyncio.CancelledError):
        await app.state.accounts_task
    await close_db()


app = FastAPI(lifespan=lifespan)
api_router = APIRouter(prefix="/api")


@api_router.get("/")
async def root():
    return {"message": "Brother's Hood API"}


@api_router.get("/health")
async def health_check():
    return {"status": "ok"}


api_router.include_router(booking_routes.router)
api_router.include_router(admin_routes.router)

app.include_router(clerk_router)  # /api/clerk/config and /api/__clerk/*
# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s"
)
logger = logging.getLogger(__name__)
