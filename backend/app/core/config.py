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
    _DEV_DEFAULT_SECRET = "jobify-dev-only-secret-key-change-in-production-2026"
    SECRET_KEY: str = os.getenv("SECRET_KEY", _DEV_DEFAULT_SECRET)
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440"))
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").lower()

    def validate_production(self) -> None:
        if self.ENVIRONMENT == "production" and (
            not self.SECRET_KEY or self.SECRET_KEY == self._DEV_DEFAULT_SECRET
        ):
            raise RuntimeError(
                "SECRET_KEY must be set to a secure non-default value in production."
            )

    # Comma-separated Google OAuth client IDs (one per deployed origin is fine).
    # Empty means Google sign-in is disabled; the route returns 503 instead of
    # accepting an unverifiable token.
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
    GOOGLE_CLIENT_SECRET: str = os.getenv("GOOGLE_CLIENT_SECRET", "")
    GOOGLE_REDIRECT_URI: str = os.getenv("GOOGLE_REDIRECT_URI", "")
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173")
    API_BASE_URL: str = os.getenv("API_BASE_URL", "http://127.0.0.1:8000")

    # Resume processing settings
    MAX_RESUME_FILE_SIZE: int = int(os.getenv("MAX_RESUME_FILE_SIZE", "10485760"))  # 10MB
    ALLOWED_RESUME_MIME_TYPES: list = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/msword"]
    ALLOWED_RESUME_EXTENSIONS: list = [".pdf", ".docx", ".doc"]
    RESUME_STORAGE_DIR: str = os.getenv("RESUME_STORAGE_DIR", "uploads/resumes")
    RESUME_RETENTION_DEFAULT_DAYS: int = int(os.getenv("RESUME_RETENTION_DEFAULT_DAYS", "365"))
    RESUME_MAX_RETRY_COUNT: int = int(os.getenv("RESUME_MAX_RETRY_COUNT", "3"))
    RESUME_PROCESSING_TIMEOUT_SECONDS: int = int(os.getenv("RESUME_PROCESSING_TIMEOUT_SECONDS", "300"))
    
    # Malware scanning (placeholder - integrate with ClamAV or cloud service in production)
    MALWARE_SCAN_ENABLED: bool = os.getenv("MALWARE_SCAN_ENABLED", "false").lower() == "true"
    MALWARE_SCAN_COMMAND: str = os.getenv("MALWARE_SCAN_COMMAND", "clamdscan")
    
    # OCR settings
    OCR_ENABLED: bool = os.getenv("OCR_ENABLED", "false").lower() == "true"
    OCR_LANGUAGE: str = os.getenv("OCR_LANGUAGE", "eng")
    OCR_DPI: int = int(os.getenv("OCR_DPI", "300"))
    
    # Backup settings
    BACKUP_ENABLED: bool = os.getenv("BACKUP_ENABLED", "false").lower() == "true"
    BACKUP_STORAGE_PATH: str = os.getenv("BACKUP_STORAGE_PATH", "backups/resumes")
    BACKUP_RETENTION_DAYS: int = int(os.getenv("BACKUP_RETENTION_DAYS", "90"))
    
    # Consent settings
    CONSENT_VERSION: str = os.getenv("CONSENT_VERSION", "1.0")
    CONSENT_REQUIRED: bool = os.getenv("CONSENT_REQUIRED", "true").lower() == "true"

    # SMTP / email settings (used for team invitation emails)
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASS: str = os.getenv("SMTP_PASS", "")
    SMTP_FROM: str = os.getenv("SMTP_FROM", "")
    SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "Jobify")
    SMTP_USE_TLS: bool = os.getenv("SMTP_USE_TLS", "true").lower() == "true"


settings = Settings()