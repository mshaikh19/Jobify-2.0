import logging
import socket

# Some campus DNS resolvers fail IPv6/AAAA lookups, which breaks pymongo's
# default getaddrinfo() calls for MongoDB hostnames. Force IPv4 resolution.
_original_getaddrinfo = socket.getaddrinfo
def _ipv4_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    if family == 0:
        family = socket.AF_INET
    return _original_getaddrinfo(host, port, family, type, proto, flags)
socket.getaddrinfo = _ipv4_getaddrinfo

from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import settings

logger = logging.getLogger("jobify.database")

client = AsyncIOMotorClient(settings.MONGODB_URL)
db = client[settings.DATABASE_NAME]

def get_database():
    return db

async def init_db():
    """Create indexes for MongoDB collections."""
    try:
        # Users collection indexes
        await db.users.create_index("email", unique=True)
        await db.users.create_index("role")
        await db.users.create_index("skills")
        await db.users.create_index("gender")
        await db.users.create_index("education")
        await db.users.create_index([("role", 1), ("discoverable_to_recruiters", 1)])
        await db.users.create_index([("role", 1), ("discoverable_to_recruiters", 1), ("seniority", 1), ("work_arrangement", 1)])
        
        # Jobs collection indexes
        await db.jobs.create_index([("title", "text"), ("description", "text"), ("company_name", "text"), ("location", "text")])
        await db.jobs.create_index("employer_id")
        await db.jobs.create_index("status")
<<<<<<< HEAD
        await db.jobs.create_index([("status", 1), ("seniority", 1), ("work_arrangement", 1)])
        
=======
        await db.jobs.create_index([("status", 1), ("published_at", -1)])
        await db.jobs.create_index("category")
        await db.jobs.create_index("job_type")
        await db.jobs.create_index("work_arrangement")
        await db.jobs.create_index("seniority")
        await db.jobs.create_index("must_have_skills")
        await db.jobs.create_index("nice_to_have_skills")
        await db.jobs.create_index("application_deadline")
        await db.jobs.create_index([("salary_min", 1), ("salary_max", 1)])

        # Requisition templates
        await db.requisition_templates.create_index([("employer_id", 1), ("created_at", -1)])
        await db.requisition_templates.create_index("id", unique=True, sparse=True)

>>>>>>> origin/main
        # Applications collection indexes
        await db.applications.create_index([("job_id", 1), ("seeker_id", 1)], unique=True)
        await db.applications.create_index("seeker_id")
        await db.applications.create_index("job_id")

        # Saved Jobs collection indexes
        await db.saved_jobs.create_index([("user_id", 1), ("job_id", 1)], unique=True)
        await db.saved_jobs.create_index("user_id")

        # Pipeline collaboration indexes
        await db.scorecards.create_index([("application_id", 1), ("created_at", -1)])
        await db.application_notes.create_index([("application_id", 1), ("created_at", -1)])
        await db.pipeline_tasks.create_index([("application_id", 1), ("created_at", -1)])
        await db.pipeline_audit_events.create_index([("application_id", 1), ("created_at", -1)])
        
        logger.info("MongoDB indexes verified successfully.")
    except Exception as e:
        logger.warning(f"Note on DB index creation: {e}")
