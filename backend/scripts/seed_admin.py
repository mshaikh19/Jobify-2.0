#!/usr/bin/env python3
"""
Standalone script to seed an admin user.
Run with: python -m scripts.seed_admin

Requires environment variables:
- ADMIN_EMAIL: Admin user email
- ADMIN_PASSWORD: Admin user password
- ADMIN_NAME: (optional) Admin user full name, defaults to "System Administrator"
"""

import asyncio
import os
import sys
from datetime import datetime, timezone

# Add the backend directory to Python path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings
from app.core.security import get_password_hash


async def seed_admin():
    """Seed an admin user."""
    admin_email = os.getenv("ADMIN_EMAIL")
    admin_password = os.getenv("ADMIN_PASSWORD")
    admin_name = os.getenv("ADMIN_NAME", "System Administrator")
    
    if not admin_email or not admin_password:
        print("ERROR: ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required")
        print("Example:")
        print("  export ADMIN_EMAIL=admin@example.com")
        print("  export ADMIN_PASSWORD=securepassword123")
        print("  export ADMIN_NAME='System Admin'")
        sys.exit(1)
    
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    db = client[settings.DATABASE_NAME]
    
    try:
        existing_admin = await db.users.find_one({"email": admin_email.lower()})
        if existing_admin:
            print(f"Admin user already exists: {admin_email}")
            return
        
        now = datetime.now(timezone.utc)
        admin_doc = {
            "email": admin_email.lower(),
            "password_hash": get_password_hash(admin_password),
            "full_name": admin_name,
            "role": "admin",
            "created_at": now,
            "updated_at": now,
            "onboarding_complete": True,
            "email_verified": True,
        }
        
        result = await db.users.insert_one(admin_doc)
        print(f"Admin user created successfully: {admin_email} (id: {result.inserted_id})")
        
    except Exception as e:
        print(f"ERROR: Failed to create admin user: {e}")
        sys.exit(1)
    finally:
        client.close()


if __name__ == "__main__":
    asyncio.run(seed_admin())