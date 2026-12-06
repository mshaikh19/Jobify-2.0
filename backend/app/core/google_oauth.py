"""Verify Google ID tokens issued by Google Identity Services.

The browser obtains a signed ID token ("credential") from Google and posts it to
`POST /api/v1/auth/google`. Nothing in that token is trusted until the RS256
signature is checked against Google's published JWKS and the claims are checked
here: audience, issuer, expiry, subject, and verified email.

Only PyJWT (already a project dependency) is used, so no new package is needed.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, Iterable, List, Optional

import httpx
import jwt

from app.core.config import settings

logger = logging.getLogger("jobify.google_oauth")

GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_ISSUERS = {"accounts.google.com", "https://accounts.google.com"}
GOOGLE_ALLOWED_ALGORITHMS = ["RS256"]
LEEWAY_SECONDS = 30


class GoogleAuthError(Exception):
    """Raised when a Google credential cannot be trusted."""


_jwk_client: Optional[jwt.PyJWKClient] = None


def _get_jwk_client() -> jwt.PyJWKClient:
    """Return a process-wide JWKS client so Google keys are fetched once and cached."""
    global _jwk_client
    if _jwk_client is None:
        # cache_keys keeps the matching RSA key in memory between requests;
        # Google rotates signing keys, so the JWK set is refreshed every hour.
        _jwk_client = jwt.PyJWKClient(
            GOOGLE_JWKS_URL,
            cache_keys=True,
            lifespan=3600,
            timeout=10,
        )
    return _jwk_client


def configured_client_ids() -> List[str]:
    """Read GOOGLE_CLIENT_ID, allowing several comma-separated client IDs."""
    raw = getattr(settings, "GOOGLE_CLIENT_ID", "") or ""
    return [value.strip() for value in raw.split(",") if value.strip()]


def _validate_claims(claims: Dict[str, Any], audiences: Iterable[str]) -> Dict[str, Any]:
    """Reject a decoded Google token whose claims do not describe our app's user."""
    audiences = list(audiences)
    if not audiences:
        raise GoogleAuthError("Google sign-in is not configured on this server.")

    token_audience = claims.get("aud")
    if not token_audience or token_audience not in audiences:
        raise GoogleAuthError("Google credential was issued for another application.")

    if claims.get("iss") not in GOOGLE_ISSUERS:
        raise GoogleAuthError("Google credential has an unexpected issuer.")

    if not claims.get("sub"):
        raise GoogleAuthError("Google credential is missing a subject.")

    email = str(claims.get("email") or "").strip().lower()
    if not email:
        raise GoogleAuthError("Google account did not share an email address.")

    # Google normally sends a boolean, but the claim is a string in some tokens.
    verified = claims.get("email_verified")
    if verified is not True and str(verified).lower() != "true":
        raise GoogleAuthError("Google account email is not verified.")

    return claims


def verify_google_id_token(
    credential: str,
    *,
    jwk_client: Optional[jwt.PyJWKClient] = None,
    audiences: Optional[Iterable[str]] = None,
) -> Dict[str, Any]:
    """Verify a Google ID token and return its trusted claims.

    `jwk_client` and `audiences` are injectable so tests can sign a token with a
    local key instead of calling Google.
    """
    credential = (credential or "").strip()
    if not credential:
        raise GoogleAuthError("Google credential is required.")

    audiences = list(audiences if audiences is not None else configured_client_ids())
    if not audiences:
        raise GoogleAuthError("Google sign-in is not configured on this server.")

    client = jwk_client or _get_jwk_client()

    try:
        signing_key = client.get_signing_key_from_jwt(credential)
        claims = jwt.decode(
            credential,
            signing_key.key,
            algorithms=GOOGLE_ALLOWED_ALGORITHMS,
            audience=audiences,
            options={"require": ["exp", "iat", "aud", "iss", "sub"]},
            leeway=LEEWAY_SECONDS,
        )
    except jwt.PyJWTError as exc:
        # Never echo the decoder message: it can reveal which check failed.
        logger.info("Rejected Google credential: %s", exc.__class__.__name__)
        raise GoogleAuthError("Google credential could not be verified.") from exc
    except Exception as exc:  # JWKS fetch failure, timeout, bad key material, ...
        logger.warning("Could not fetch Google signing keys: %s", exc)
        raise GoogleAuthError("Google sign-in is temporarily unavailable.") from exc

    return _validate_claims(claims, audiences)


async def exchange_code_for_tokens(
    code: str,
    redirect_uri: str,
) -> Dict[str, Any]:
    """Exchange OAuth authorization code for tokens at Google's token endpoint.

    Returns a dict with at least: access_token, id_token, refresh_token, expires_in, token_type.
    """
    client_id = getattr(settings, "GOOGLE_CLIENT_ID", "") or ""
    client_secret = getattr(settings, "GOOGLE_CLIENT_SECRET", "") or ""
    if not client_id or not client_secret:
        raise GoogleAuthError("Google OAuth client_id/secret not configured on server.")

    # Take first client_id if multiple comma-separated
    primary_client_id = client_id.split(",")[0].strip()

    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.post(
            GOOGLE_TOKEN_URL,
            data={
                "client_id": primary_client_id,
                "client_secret": client_secret,
                "code": code,
                "redirect_uri": redirect_uri,
                "grant_type": "authorization_code",
            },
            headers={"Accept": "application/json"},
        )
    if resp.status_code != 200:
        logger.warning("Google token exchange failed: %s %s", resp.status_code, resp.text)
        raise GoogleAuthError("Failed to exchange authorization code with Google.")

    data = resp.json()
    id_token = data.get("id_token")
    if not id_token:
        raise GoogleAuthError("Google did not return an ID token.")
    return data
