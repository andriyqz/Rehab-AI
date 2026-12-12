"""Behind the HTTPS proxy each visitor keeps their own address, so limits are not shared."""

import re
from pathlib import Path

import pytest
from fastapi import FastAPI, Request
from fastapi.testclient import TestClient
from uvicorn.middleware.proxy_headers import ProxyHeadersMiddleware

from app.api.deps import client_ip

COMPOSE = Path(__file__).resolve().parents[2] / "compose.yaml"


def address_seen(connected_from: str, forwarded_for: str) -> str:
    trusted = re.search(r"FORWARDED_ALLOW_IPS:-([^}]+)\}", COMPOSE.read_text("utf-8")).group(1)
    app = FastAPI()

    @app.get("/")
    def read(request: Request) -> str:
        return client_ip(request)

    client = TestClient(
        ProxyHeadersMiddleware(app, trusted_hosts=trusted), client=(connected_from, 5000)
    )
    return client.get("/", headers={"X-Forwarded-For": forwarded_for}).json()


@pytest.mark.parametrize("visitor", ["203.0.113.7", "198.51.100.20"])
def test_the_proxy_passes_on_the_visitors_address(visitor):
    assert address_seen("172.18.0.5", visitor) == visitor


def test_a_visitor_cannot_claim_another_address():
    assert address_seen("203.0.113.7", "198.51.100.20") == "203.0.113.7"
    # What the proxy appends is last, and that is the one that counts.
    assert address_seen("172.18.0.5", "10.9.9.9, 203.0.113.7") == "203.0.113.7"
