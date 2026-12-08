"""SMTP email utilities for sending team invitation emails."""

import logging
import smtplib
import ssl
from datetime import datetime
from email.message import EmailMessage
from email.utils import formataddr
from typing import Optional, Tuple

from app.core.config import settings

logger = logging.getLogger(__name__)


def _build_invite_email(
    to_email: str,
    inviter_name: str,
    inviter_email: str,
    role: str,
    welcome_message: Optional[str] = None,
    accept_url: Optional[str] = None,
) -> EmailMessage:
    from_email = formataddr(
        (settings.SMTP_FROM_NAME or "Jobify", settings.SMTP_FROM or settings.SMTP_USER or "no-reply@jobify.local")
    )
    msg = EmailMessage()
    msg["Subject"] = f"{inviter_name} invited you to join their team on Jobify"
    msg["From"] = from_email
    msg["To"] = to_email

    accept_link = accept_url or f"{settings.FRONTEND_URL}/auth/login"
    welcome_html = (
        f"<p style=\"margin:16px 0; font-style:italic; color:#475569;\">{welcome_message}</p>"
        if welcome_message
        else ""
    )

    html = f"""\
<!DOCTYPE html>
<html>
<body style=\"font-family:Inter,system-ui,Segoe UI,Roboto,sans-serif; line-height:1.5; color:#1e293b; background:#f8fafc; padding:24px;\">
  <div style=\"max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; border:1px solid #e2e8f0; overflow:hidden;\">
    <div style=\"background:#3b82f6; padding:20px 24px;\">
      <h1 style=\"margin:0; font-size:20px; color:#ffffff; font-weight:700;\">Jobify</h1>
      <p style=\"margin:6px 0 0; color:#bfdbfe; font-size:13px;\">Team Invitation</p>
    </div>
    <div style=\"padding:24px;\">
      <p style=\"font-size:16px; font-weight:600; margin:0 0 8px;\">You've been invited to join a team</p>
      <p style=\"margin:0 0 16px;\">{inviter_name} (<code style=\"color:#64748b;\">{inviter_email}</code>) has invited you to join their hiring team on Jobify as a <strong>{role.replace('_', ' ').title()}</strong>.</p>
      {welcome_html}
      <p style=\"margin:24px 0 0;\">
        <a href=\"{accept_link}\" style=\"display:inline-block; background:#3b82f6; color:#ffffff; text-decoration:none; padding:10px 20px; border-radius:8px; font-weight:600;\">Accept Invitation</a>
      </p>
      <p style=\"margin:20px 0 0; font-size:12px; color:#64748b;\">If you don't have an account, you'll be prompted to create one when you accept.</p>
    </div>
    <div style=\"background:#f1f5f9; padding:12px 24px; font-size:11px; color:#64748b; text-align:center;\">
      &copy; {datetime.now().year} Jobify. You received this because you were invited to a team.
    </div>
  </div>
</body>
</html>
"""
    msg.add_alternative(html, subtype="html")
    return msg


def send_invite_email(
    to_email: str,
    inviter_name: str,
    inviter_email: str,
    role: str,
    welcome_message: Optional[str] = None,
) -> Tuple[bool, str]:
    """Send a team invitation email via SMTP.

    Returns a tuple of (success, status) where status is one of:
    - "sent": email was delivered successfully
    - "skipped": SMTP not configured, email was not sent
    - "failed": SMTP delivery error occurred
    """
    if not settings.SMTP_HOST or not settings.SMTP_USER or not settings.SMTP_PASS or not settings.SMTP_FROM:
        logger.warning("SMTP not configured; invitation email to %s was NOT sent", to_email)
        return False, "skipped"

    accept_url = f"{settings.FRONTEND_URL}/auth/login"
    msg = _build_invite_email(to_email, inviter_name, inviter_email, role, welcome_message, accept_url)

    try:
        context = ssl.create_default_context() if settings.SMTP_USE_TLS else None
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as server:
            if settings.SMTP_USE_TLS and context:
                server.starttls(context=context)
            if settings.SMTP_USER and settings.SMTP_PASS:
                server.login(settings.SMTP_USER, settings.SMTP_PASS)
            server.send_message(msg)
        logger.info("Invitation email sent to %s", to_email)
        return True, "sent"
    except smtplib.SMTPAuthenticationError as exc:
        logger.exception("SMTP authentication failed for %s: %s", to_email, exc)
        return False, "failed"
    except smtplib.SMTPRecipientsRefused as exc:
        logger.exception("SMTP recipient refused for %s: %s", to_email, exc)
        return False, "failed"
    except smtplib.SMTPServerDisconnected as exc:
        logger.exception("SMTP server disconnected for %s: %s", to_email, exc)
        return False, "failed"
    except smtplib.SMTPConnectError as exc:
        logger.exception("SMTP connection failed for %s: %s", to_email, exc)
        return False, "failed"
    except Exception as exc:
        logger.exception("Failed to send invitation email to %s: %s", to_email, exc)
        return False, "failed"
