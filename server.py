"""Loopback server for TrackIt and its read-only carrier tracking endpoint."""

import base64
import json
import os
import re
import sqlite3
import time
import uuid
from http.cookies import CookieError, SimpleCookie
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

from accounts import AccountError, SESSION_SECONDS, handle_account


ROOT = Path(__file__).resolve().parent
ASSETS = {"/", "/index.html", "/app.js", "/sample-catalog.js", "/styles.css", "/trackit.webp"}
PRODUCTION = os.getenv("TRACKIT_CARRIER_MODE") == "production"
FEDEX_URL = "https://apis.fedex.com" if PRODUCTION else "https://apis-sandbox.fedex.com"
UPS_URL = "https://onlinetools.ups.com" if PRODUCTION else "https://wwwcie.ups.com"
TOKENS = {}
TOKEN_LOCK = Lock()


class TrackingError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def request_json(url, headers=None, data=None):
    request = Request(url, data=data, headers={"Accept": "application/json", **(headers or {})})
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def access_token(carrier):
    prefix = carrier.upper()
    client_id = os.getenv(f"{prefix}_CLIENT_ID")
    secret = os.getenv(f"{prefix}_CLIENT_SECRET")
    if not client_id or not secret:
        name = "FedEx" if carrier == "fedex" else "UPS"
        raise TrackingError(503, f"{name} API credentials are missing from the TrackIt server.")

    with TOKEN_LOCK:
        token, expires = TOKENS.get(carrier, ("", 0))
        if token and expires > time.monotonic():
            return token

        fields = {"grant_type": "client_credentials"}
        headers = {"Content-Type": "application/x-www-form-urlencoded"}
        if carrier == "fedex":
            endpoint = FEDEX_URL + "/oauth/token"
            fields.update(client_id=client_id, client_secret=secret)
        else:
            endpoint = UPS_URL + "/security/v1/oauth/token"
            basic = base64.b64encode(f"{client_id}:{secret}".encode()).decode()
            headers["Authorization"] = f"Basic {basic}"
        try:
            response = request_json(endpoint, headers, urlencode(fields).encode())
        except HTTPError as error:
            if error.code in (400, 401, 403):
                raise TrackingError(502, "The carrier rejected the server credentials. Check the API keys and carrier environment.") from None
            raise
        token = response["access_token"]
        TOKENS[carrier] = (token, time.monotonic() + max(0, int(response["expires_in"]) - 60))
        return token


def lookup_tracking(carrier, number):
    if carrier not in ("fedex", "ups") or not isinstance(number, str):
        raise TrackingError(400, "Choose FedEx or UPS and enter a tracking number.")
    number = re.sub(r"[\s-]+", "", number).upper()
    max_length = 34 if carrier == "ups" else 40
    if not re.fullmatch(r"[A-Z0-9]{7," + str(max_length) + r"}", number):
        raise TrackingError(400, "Enter a valid tracking number.")

    headers = {"Authorization": "Bearer " + access_token(carrier)}
    try:
        if carrier == "fedex":
            headers["Content-Type"] = "application/json"
            payload = {
                "trackingInfo": [{"trackingNumberInfo": {"trackingNumber": number}}],
                "includeDetailedScans": False,
            }
            response = request_json(FEDEX_URL + "/track/v1/trackingnumbers", headers, json.dumps(payload).encode())
            result = response["output"]["completeTrackResults"][0]["trackResults"][0]
            detail = result.get("latestStatusDetail", {})
            status = detail.get("statusByLocale") or detail.get("description")
        else:
            headers.update(transId=uuid.uuid4().hex, transactionSrc="TrackIt")
            response = request_json(UPS_URL + f"/api/track/v1/details/{number}?locale=en_US", headers)
            package = response["trackResponse"]["shipment"][0]["package"][0]
            detail = package.get("currentStatus") or next(iter(package.get("activity", [])), {}).get("status", {})
            status = detail.get("description")
    except HTTPError as error:
        if error.code in (400, 404):
            raise TrackingError(404, "The carrier hasn’t returned tracking information for this number.") from None
        if error.code == 401:
            with TOKEN_LOCK:
                TOKENS.pop(carrier, None)
        raise
    except (KeyError, IndexError, TypeError):
        status = None
    if not isinstance(status, str) or not status.strip():
        raise TrackingError(404, "The carrier hasn’t returned tracking information for this number.")
    return {"status": status.strip()[:240], "environment": "production" if PRODUCTION else "sandbox"}


class TrackItHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if path not in ASSETS and not re.fullmatch(r"/sample-images/(?:[0-9]+|headphones|keys)\.webp", path):
            self.send_error(404)
            return None
        return super().send_head()

    def respond(self, status, payload, cookie=None):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        if cookie is not None:
            age = SESSION_SECONDS if cookie else 0
            self.send_header("Set-Cookie", f"trackit_session={cookie}; Path=/api/account; Max-Age={age}; HttpOnly; SameSite=Strict")
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        account_path = re.fullmatch(r"/api/account/(create|signin|signout|session)", self.path)
        if self.path != "/api/tracking" and not account_path:
            self.respond(404, {"error": "Unknown endpoint."})
            return
        host = self.headers.get("Host")
        port = self.server.server_port
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}") or self.headers.get("Origin", f"http://{host}") != f"http://{host}":
            self.respond(403, {"error": "Open TrackIt through its local server to use this feature."})
            return
        if self.headers.get_content_type() != "application/json":
            self.respond(415, {"error": "Expected a JSON request."})
            return
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= (4096 if account_path else 1024):
                raise ValueError
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict):
                raise ValueError
        except (ValueError, UnicodeError):
            self.respond(400, {"error": "Invalid request."})
            return
        if account_path:
            self.account_request(account_path[1], data)
            return
        try:
            result = lookup_tracking(data.get("carrier"), data.get("trackingNumber"))
        except TrackingError as error:
            self.respond(error.status, {"error": str(error)})
        except HTTPError as error:
            status = 503 if error.code == 429 else 502
            self.respond(status, {"error": "The carrier couldn’t complete this request. Try again or use the carrier tracking link."})
        except (URLError, TimeoutError, ValueError, KeyError, TypeError):
            self.respond(502, {"error": "The carrier service is unavailable. Try again or use the carrier tracking link."})
        else:
            self.respond(200, result)

    def account_request(self, action, data):
        token = None
        try:
            cookie = SimpleCookie(self.headers.get("Cookie", "")).get("trackit_session")
            if cookie and re.fullmatch(r"[A-Za-z0-9_-]{43}", cookie.value):
                token = cookie.value
        except CookieError:
            pass
        try:
            result, next_token = handle_account(action, data, token)
        except AccountError as error:
            self.respond(error.status, {"error": str(error)})
        except (OSError, sqlite3.Error, UnicodeError):
            self.respond(503, {"error": "Account storage is unavailable. Try again."})
        else:
            self.respond(201 if action == "create" else 200, result, next_token)


if __name__ == "__main__":
    port = int(os.getenv("TRACKIT_PORT", "8000"))
    with ThreadingHTTPServer(("127.0.0.1", port), TrackItHandler) as server:
        print(f"TrackIt running at http://127.0.0.1:{server.server_port}/", flush=True)
        server.serve_forever()
