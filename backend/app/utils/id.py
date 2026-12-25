"""Identifier and string utility helpers."""

import secrets
import time


def generate_id(prefix: str) -> str:
    """Generate a compact URL-safe prefixed unique ID."""
    ts = hex(int(time.time() * 1000))[2:]
    rand = secrets.token_hex(4)
    return f"{prefix}_{ts}_{rand}"


def compute_initials(full_name: str, fallback: str = "NU") -> str:
    """Derive 1–2 uppercase initials from a user's display name."""
    parts = [p for p in full_name.strip().split() if p]
    if not parts:
        return fallback
    return "".join(p[0].upper() for p in parts[:2])
