"""Settings for the automated test suite (pytest)."""

from .base import *

SECRET_KEY = "test-only-secret-key"
ALLOWED_HOSTS = ["testserver"]

# In-memory cache so tests do not need Redis and never share rate-limit counters.
CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}

ALLOW_DEV_FIXTURES = True
ENABLE_API_DOCS = True
