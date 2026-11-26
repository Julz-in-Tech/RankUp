"""Production settings. Every secret must come from the environment."""

from django.core.exceptions import ImproperlyConfigured

from config.env import env, env_bool, env_list

from .base import *

SECRET_KEY = env("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", default=[])
# Render sets RENDER_EXTERNAL_HOSTNAME to the service's own address (for example
# rankup-api-8fjn.onrender.com). Its health checks and Vercel's /api forwarding use that
# address, so it is always allowed, even if it changes or is missing from the list above.
_render_host = env("RENDER_EXTERNAL_HOSTNAME", default="")
if _render_host and _render_host not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_render_host)
if not ALLOWED_HOSTS:
    raise ImproperlyConfigured(
        "Set DJANGO_ALLOWED_HOSTS (or run on Render, which sets RENDER_EXTERNAL_HOSTNAME)."
    )
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

DATABASES["default"]["PASSWORD"] = env("POSTGRES_PASSWORD")
CACHES["default"]["LOCATION"] = env("REDIS_URL")

# Email (D14): production needs a real provider (set EMAIL_HOST and friends). Until one is
# configured, emails are dropped instead of trying to reach the development-only Mailpit,
# which would make sign-up and password reset fail with a server error.
if not env("EMAIL_HOST", default=""):
    EMAIL_BACKEND = "django.core.mail.backends.dummy.EmailBackend"

# HTTPS only. nginx terminates TLS and tells us the original scheme.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", True)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
SECURE_HSTS_INCLUDE_SUBDOMAINS = True

# HSTS preload is hard to undo, so it is a deliberate decision for deployment day.
SILENCED_SYSTEM_CHECKS = ["security.W021"]
