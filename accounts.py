"""Local account and session storage for the TrackIt prototype."""

import hashlib
import hmac
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from pathlib import Path


DATABASE = Path(os.getenv("TRACKIT_ACCOUNT_DB", Path(__file__).with_name("trackit-accounts.sqlite3")))
SESSION_SECONDS = 7 * 24 * 60 * 60


class AccountError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


@contextmanager
def database():
    with closing(sqlite3.connect(DATABASE, timeout=5)) as db, db:
        db.execute("PRAGMA foreign_keys = ON")
        db.execute("""CREATE TABLE IF NOT EXISTS accounts (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
            salt BLOB NOT NULL, password_hash BLOB NOT NULL
        )""")
        db.execute("""CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY, account_id INTEGER NOT NULL REFERENCES accounts(id),
            expires INTEGER NOT NULL
        )""")
        yield db


def hash_password(password, salt):
    return hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 600_000)


def hash_token(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


def handle_account(action, data, token):
    if action == "session" and not token:
        return {"account": None}, None
    with database() as db:
        now = int(time.time())
        if action == "session":
            row = db.execute(
                """SELECT accounts.name, accounts.email FROM sessions JOIN accounts
                   ON accounts.id = sessions.account_id
                   WHERE token_hash = ? AND expires > ?""",
                (hash_token(token), now),
            ).fetchone()
            return {"account": dict(zip(("name", "email"), row)) if row else None}, None
        if action == "signout":
            if token:
                db.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))
            return {"account": None}, ""

        email = data.get("email")
        password = data.get("password")
        if not isinstance(email, str) or not isinstance(password, str):
            raise AccountError(400, "Enter an email address and password.")
        email = email.strip().lower()
        if len(email) > 254 or not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email):
            raise AccountError(400, "Enter a valid email address.")
        if len(password) > 128:
            raise AccountError(400, "Use a password with at most 128 characters.")
        if action == "create":
            name = data.get("name")
            if not isinstance(name, str) or not 1 <= len(name.strip()) <= 40:
                raise AccountError(400, "Enter a display name of up to 40 characters.")
            if len(password) < 12:
                raise AccountError(400, "Use a password with at least 12 characters.")
            name = name.strip()
            salt = secrets.token_bytes(16)
            try:
                account_id = db.execute(
                    "INSERT INTO accounts (name, email, salt, password_hash) VALUES (?, ?, ?, ?)",
                    (name, email, salt, hash_password(password, salt)),
                ).lastrowid
            except sqlite3.IntegrityError:
                raise AccountError(409, "An account already uses this email address. Sign in instead.") from None
        else:
            row = db.execute("SELECT id, name, salt, password_hash FROM accounts WHERE email = ?", (email,)).fetchone()
            salt, expected = row[2:] if row else (bytes(16), bytes(32))
            if not hmac.compare_digest(hash_password(password, salt), expected) or row is None:
                raise AccountError(401, "The email or password is incorrect.")
            account_id, name = row[:2]

        new_token = secrets.token_urlsafe(32)
        db.execute("DELETE FROM sessions WHERE expires <= ?", (now,))
        if token:
            db.execute("DELETE FROM sessions WHERE token_hash = ?", (hash_token(token),))
        db.execute(
            "INSERT INTO sessions VALUES (?, ?, ?)",
            (hash_token(new_token), account_id, now + SESSION_SECONDS),
        )
        return {"account": {"name": name, "email": email}}, new_token
