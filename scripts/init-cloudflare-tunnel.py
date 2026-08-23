#!/usr/bin/env python3
"""Create or reuse a Cloudflare Tunnel, set ingress + DNS, print the connector token."""

from __future__ import annotations

import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from urllib.parse import urlparse


API = "https://api.cloudflare.com/client/v4"


def log(message: str) -> None:
    print(message, file=sys.stderr)


def hostname(url: str) -> str:
    parsed = urlparse(url if "://" in url else f"https://{url}")
    host = parsed.hostname or ""
    if not host:
        raise SystemExit(f"Could not parse hostname from {url!r}")
    return host


def request(method: str, path: str, token: str, body: dict | None = None) -> dict:
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(
        f"{API}{path}",
        data=data,
        method=method,
        headers={
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req) as response:
            payload = json.loads(response.read().decode())
    except urllib.error.HTTPError as error:
        detail = error.read().decode()
        raise SystemExit(f"Cloudflare API {method} {path} failed ({error.code}): {detail}") from error

    if not payload.get("success", True):
        raise SystemExit(f"Cloudflare API {method} {path} error: {payload.get('errors')}")
    return payload


def required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"Missing required environment variable: {name}")
    return value


def ensure_tunnel(account_id: str, name: str, token: str) -> tuple[str, str]:
    listed = request(
        "GET",
        f"/accounts/{account_id}/cfd_tunnel?{urllib.parse.urlencode({'is_deleted': 'false', 'name': name})}",
        token,
    )
    existing = [item for item in listed.get("result") or [] if item.get("name") == name and not item.get("deleted_at")]
    if existing:
        tunnel_id = existing[0]["id"]
        log(f"Using existing tunnel {name} ({tunnel_id})")
    else:
        created = request(
            "POST",
            f"/accounts/{account_id}/cfd_tunnel",
            token,
            {"name": name, "config_src": "cloudflare"},
        )
        tunnel_id = created["result"]["id"]
        log(f"Created tunnel {name} ({tunnel_id})")

    token_payload = request("GET", f"/accounts/{account_id}/cfd_tunnel/{tunnel_id}/token", token)
    connector_token = token_payload.get("result")
    if isinstance(connector_token, dict):
        connector_token = connector_token.get("token") or connector_token.get("value")
    if not connector_token or not isinstance(connector_token, str):
        raise SystemExit("Cloudflare API did not return a tunnel token")
    return tunnel_id, connector_token


def configure_ingress(account_id: str, tunnel_id: str, token: str, app_host: str, auth_host: str) -> None:
    ingress = [
        {"hostname": app_host, "service": "http://frontend:80"},
        {"service": "http_status:404"},
    ]
    if auth_host != app_host:
        ingress.insert(1, {"hostname": auth_host, "service": "http://keycloak:8080"})
    else:
        log("APP_PUBLIC_URL and KEYCLOAK_PUBLIC_URL share a host; routing that host to frontend only")

    request(
        "PUT",
        f"/accounts/{account_id}/cfd_tunnel/{tunnel_id}/configurations",
        token,
        {"config": {"ingress": ingress}},
    )
    log("Updated tunnel ingress")


def ensure_cname(zone_id: str, token: str, host: str, tunnel_id: str) -> None:
    target = f"{tunnel_id}.cfargotunnel.com"
    listed = request(
        "GET",
        f"/zones/{zone_id}/dns_records?{urllib.parse.urlencode({'type': 'CNAME', 'name': host})}",
        token,
    )
    records = listed.get("result") or []
    body = {"type": "CNAME", "name": host, "content": target, "proxied": True, "ttl": 1}
    if records:
        record_id = records[0]["id"]
        if records[0].get("content") == target and records[0].get("proxied"):
            log(f"DNS CNAME {host} already points at the tunnel")
            return
        request("PATCH", f"/zones/{zone_id}/dns_records/{record_id}", token, body)
        log(f"Updated DNS CNAME {host} -> {target}")
        return
    request("POST", f"/zones/{zone_id}/dns_records", token, body)
    log(f"Created DNS CNAME {host} -> {target}")


def main() -> None:
    api_token = required("CLOUDFLARE_API_TOKEN")
    account_id = required("CLOUDFLARE_ACCOUNT_ID")
    zone_id = required("CLOUDFLARE_ZONE_ID")
    tunnel_name = os.environ.get("CLOUDFLARE_TUNNEL_NAME", "stack-check").strip() or "stack-check"
    app_host = hostname(required("APP_PUBLIC_URL"))
    auth_host = hostname(required("KEYCLOAK_PUBLIC_URL"))

    tunnel_id, connector_token = ensure_tunnel(account_id, tunnel_name, api_token)
    configure_ingress(account_id, tunnel_id, api_token, app_host, auth_host)
    ensure_cname(zone_id, api_token, app_host, tunnel_id)
    if auth_host != app_host:
        ensure_cname(zone_id, api_token, auth_host, tunnel_id)

    print(connector_token)


if __name__ == "__main__":
    main()
