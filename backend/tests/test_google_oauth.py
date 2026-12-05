"""Tests for Google ID-token verification.

Google's own JWKS is never contacted: each test signs a token with a throwaway
RSA key and injects a fake JWKS client, so the suite is offline and deterministic.
"""

import time

import jwt as pyjwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.core import google_oauth
from app.core.config import settings
from app.core.google_oauth import GoogleAuthError, verify_google_id_token

CLIENT_ID = "jobify-test.apps.googleusercontent.com"


class _SigningKey:
    def __init__(self, key):
        self.key = key


class _FakeJwksClient:
    def __init__(self, public_key):
        self.public_key = public_key

    def get_signing_key_from_jwt(self, token):  # noqa: ARG002 - signature fixed by PyJWT
        return _SigningKey(self.public_key)


@pytest.fixture(scope="module")
def rsa_private_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


def _sign(private_key, **overrides):
    now = int(time.time())
    claims = {
        "iss": "https://accounts.google.com",
        "aud": CLIENT_ID,
        "sub": "109876543210987654321",
        "email": "Test.User@Example.com",
        "email_verified": True,
        "iat": now,
        "exp": now + 300,
        "name": "Test User",
        "picture": "https://example.com/avatar.png",
    }
    claims.update(overrides)
    return pyjwt.encode(
        claims, private_key, algorithm="RS256", headers={"kid": "test-key"}
    )


def _verify(token, client):
    return verify_google_id_token(token, jwk_client=client, audiences=[CLIENT_ID])


def test_valid_google_token_is_accepted(rsa_private_key):
    claims = _verify(
        _sign(rsa_private_key), _FakeJwksClient(rsa_private_key.public_key())
    )
    assert claims["sub"] == "109876543210987654321"
    assert claims["email"] == "Test.User@Example.com"


def test_token_for_another_client_id_is_rejected(rsa_private_key):
    token = _sign(rsa_private_key, aud="someone-else.apps.googleusercontent.com")
    with pytest.raises(GoogleAuthError):
        _verify(token, _FakeJwksClient(rsa_private_key.public_key()))


def test_token_from_wrong_issuer_is_rejected(rsa_private_key):
    token = _sign(rsa_private_key, iss="https://evil.example.com")
    with pytest.raises(GoogleAuthError):
        _verify(token, _FakeJwksClient(rsa_private_key.public_key()))


def test_expired_token_is_rejected(rsa_private_key):
    token = _sign(rsa_private_key, exp=int(time.time()) - 120)
    with pytest.raises(GoogleAuthError):
        _verify(token, _FakeJwksClient(rsa_private_key.public_key()))


def test_unverified_google_email_is_rejected(rsa_private_key):
    client = _FakeJwksClient(rsa_private_key.public_key())
    for flag in (False, "false"):
        with pytest.raises(GoogleAuthError):
            _verify(_sign(rsa_private_key, email_verified=flag), client)


def test_missing_email_is_rejected(rsa_private_key):
    token = _sign(rsa_private_key, email="")
    with pytest.raises(GoogleAuthError):
        _verify(token, _FakeJwksClient(rsa_private_key.public_key()))


def test_tampered_signature_is_rejected(rsa_private_key):
    token = _sign(rsa_private_key)
    tampered = token[:-4] + ("AAAA" if token[-4:] != "AAAA" else "BBBB")
    with pytest.raises(GoogleAuthError):
        _verify(tampered, _FakeJwksClient(rsa_private_key.public_key()))


def test_jwks_network_failure_returns_auth_error(rsa_private_key):
    class _BrokenClient:
        def get_signing_key_from_jwt(self, token):  # noqa: ARG002
            raise ConnectionError("network down")

    with pytest.raises(GoogleAuthError):
        _verify(_sign(rsa_private_key), _BrokenClient())


def test_client_ids_accept_comma_separated_values(monkeypatch):
    monkeypatch.setattr(settings, "GOOGLE_CLIENT_ID", f" {CLIENT_ID} , second-id ")
    assert google_oauth.configured_client_ids() == [CLIENT_ID, "second-id"]


def test_empty_credential_is_rejected():
    with pytest.raises(GoogleAuthError):
        verify_google_id_token("   ", audiences=[CLIENT_ID])
