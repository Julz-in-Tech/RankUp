"""Helpers for reading settings from environment variables.

Secrets and per-environment values come from the environment (Docker Compose
loads them from the git-ignored .env file), never from code.
"""

import os

from django.core.exceptions import ImproperlyConfigured

_REQUIRED = object()


def env(name, default=_REQUIRED):
    """Return a string variable. Raises if it is missing and no default is given."""
    value = os.environ.get(name, "")
    if value == "":
        if default is _REQUIRED:
            raise ImproperlyConfigured(f"Environment variable {name} is required.")
        return default
    return value


def env_bool(name, default=False):
    value = os.environ.get(name, "")
    if value == "":
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def env_int(name, default):
    value = os.environ.get(name, "")
    return int(value) if value != "" else default


def env_list(name, default=_REQUIRED):
    """Comma-separated list, e.g. DJANGO_ALLOWED_HOSTS=example.org,www.example.org"""
    value = env(name, default=None)
    if value is None:
        if default is _REQUIRED:
            raise ImproperlyConfigured(f"Environment variable {name} is required.")
        return default
    return [item.strip() for item in value.split(",") if item.strip()]
