"""Local development settings (docker compose)."""

from .base import *

DEBUG = True
SECRET_KEY = SECRET_KEY or "dev-only-insecure-key-never-use-in-production"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "backend"]

ALLOW_DEV_FIXTURES = True
ENABLE_DJANGO_ADMIN = True
ENABLE_API_DOCS = True

# The Vite dev server (http://localhost:5173) proxies /api to Django, so the browser
# sees one origin. Django still checks the Origin header on POSTs; allow Vite's.
CSRF_TRUSTED_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"]
