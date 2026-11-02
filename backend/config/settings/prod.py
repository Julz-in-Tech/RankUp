"""Production settings. Every secret must come from the environment."""

from config.env import env, env_bool, env_list

from .base import *

SECRET_KEY = env("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env_list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

DATABASES["default"]["PASSWORD"] = env("POSTGRES_PASSWORD")
CACHES["default"]["LOCATION"] = env("REDIS_URL")

# HTTPS only. nginx terminates TLS and tells us the original scheme.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env_bool("DJANGO_SECURE_SSL_REDIRECT", True)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 365
SECURE_HSTS_INCLUDE_SUBDOMAINS = True

# HSTS preload is hard to undo, so it is a deliberate decision for deployment day.
SILENCED_SYSTEM_CHECKS = ["security.W021"]
