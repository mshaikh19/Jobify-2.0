import os
from dotenv import load_dotenv

load_dotenv()

class Settings:
    PROJECT_NAME: str = "Jobify API"
    PROJECT_VERSION: str = "2.0.0"
    
    MONGODB_URL: str = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
    DATABASE_NAME: str = os.getenv("DATABASE_NAME", "jobify")
    
    # HS256 requires a key of at least 32 bytes for a 256-bit signature.
    # Override this in production with a securely generated value.
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY", "jobify-dev-only-secret-key-change-in-production-2026"
    )
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))

settings = Settings()
