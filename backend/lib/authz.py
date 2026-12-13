"""Admin access is an allowlist: only Clerk accounts whose VERIFIED email is listed in
ADMIN_EMAIL (comma-separated, backend env / Secrets) may read or cancel appointments.
Membership is re-checked on every request, so removing an email revokes access at once.
Nobody can grant access from inside the app."""

import os
import logging

import requests
from fastapi import Depends, HTTPException
from starlette.concurrency import run_in_threadpool

from clerk_auth import require_user
from lib.db_sql import db

logger = logging.getLogger(__name__)


def allowlist() -> set[str]:
    return {
        e.strip().lower()
        for e in os.environ.get("ADMIN_EMAIL", "").split(",")
        if e.strip()
    }


def _verified_emails(user_id: str) -> list[str]:
    r = requests.get(
        f"https://api.clerk.com/v1/users/{user_id}",
        timeout=10,
        headers={
            "Authorization": f"Bearer {os.environ['CLERK_SECRET_KEY']}",
            "User-Agent": "emergent-app",
        },
    )
    r.raise_for_status()
    return [
        e["email_address"].lower()
        for e in r.json().get("email_addresses", [])
        if (e.get("verification") or {}).get("status") == "verified"
    ]


async def current_member(user: dict = Depends(require_user)) -> dict:
    uid = user["user_id"]
    doc = await db.users.find_one({"user_id": uid}, {"_id": 0})
    if doc is None or "emails" not in doc:
        emails = await run_in_threadpool(_verified_emails, uid)
        await db.users.update_one(
            {"user_id": uid}, {"$set": {"user_id": uid, "emails": emails}}, upsert=True
        )
    else:
        emails = doc["emails"]
    role = "admin" if set(emails) & allowlist() else "none"
    return {"user_id": uid, "emails": emails, "role": role}


async def require_admin(member: dict = Depends(current_member)) -> dict:
    if member["role"] != "admin":
        raise HTTPException(status_code=403, detail="Sem acesso")
    return member


def _ensure_accounts_sync() -> None:
    """Sign-up is closed in the UI, so each allowlisted email gets its Clerk account created here
    (marked verified by Clerk); the owner then signs in with Google or an email code."""
    key = os.environ.get("CLERK_SECRET_KEY")
    if not key:
        return
    headers = {"Authorization": f"Bearer {key}", "User-Agent": "emergent-app"}
    for email in allowlist():
        try:
            found = requests.get(
                "https://api.clerk.com/v1/users",
                params={"email_address": email},
                headers=headers,
                timeout=10,
            )
            found.raise_for_status()
            if found.json():
                continue
            r = requests.post(
                "https://api.clerk.com/v1/users",
                headers=headers,
                timeout=10,
                json={"email_address": [email], "skip_password_requirement": True},
            )
            r.raise_for_status()
            logger.info("Created admin account for %s", email)
        except requests.RequestException as exc:
            logger.error("ensure admin account %s: %s", email, exc)


async def ensure_admin_accounts() -> None:
    await run_in_threadpool(_ensure_accounts_sync)
