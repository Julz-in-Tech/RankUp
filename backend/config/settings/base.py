"""Settings shared by every environment.

dev.py, test.py and prod.py import everything from here and override only what
differs. Defaults here are the SAFE choice; environments relax them explicitly.
"""

from pathlib import Path

from config.env import env, env_bool, env_int, env_list

BASE_DIR = Path(__file__).resolve().parent.parent.parent

SECRET_KEY = env("DJANGO_SECRET_KEY", default="")
DEBUG = False
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS", default=[])

INSTALLED_APPS = [
    "django.contrib.admin",  # only routed when ENABLE_DJANGO_ADMIN is on (dev)
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.gis",
    "django.contrib.postgres",
    "rest_framework",
    "drf_spectacular",
    "apps.core",
    "apps.accounts",
    "apps.geo",
    "apps.places",
    "apps.taxi_routes",
    "apps.assistant",
    "apps.audit",
    "apps.pickup_notices",
    "apps.safety",
    "apps.reports",
    "apps.alerts",
    "apps.staff",
    "apps.fares",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    # Ends revoked sessions and idle staff sessions (docs/features/09-accounts.md).
    "apps.accounts.middleware.SessionTrackingMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
APPEND_SLASH = False  # API paths have no trailing slash (see docs/api-contracts.md)

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# --- Database (PostgreSQL + PostGIS) -------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.contrib.gis.db.backends.postgis",
        "NAME": env("POSTGRES_DB", default="rankup"),
        "USER": env("POSTGRES_USER", default="rankup"),
        "PASSWORD": env("POSTGRES_PASSWORD", default=""),
        "HOST": env("DATABASE_HOST", default="db"),
        "PORT": env_int("DATABASE_PORT", 5432),
        "CONN_MAX_AGE": 60,
        # Kill any single query that runs longer than 5 s (protects against slow-query DoS).
        "OPTIONS": {"options": "-c statement_timeout=5000"},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# --- Cache (Redis): also stores rate-limit counters ----------------------------
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": env("REDIS_URL", default="redis://redis:6379/0"),
    }
}

# --- Authentication ------------------------------------------------------------
AUTH_USER_MODEL = "accounts.User"

# Argon2id only: no weaker legacy hashers are accepted.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.Argon2PasswordHasher"]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 12},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Session cookie: JavaScript cannot read it (HttpOnly), and other sites cannot
# easily make the browser send it (SameSite=Lax). prod.py adds Secure.
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 14  # 14 days for passengers
# Staff: 30 minutes without activity, 8 hours at most
# (accounts/middleware.py and accounts/services.start_session).
STAFF_SESSION_IDLE_S = 30 * 60
STAFF_SESSION_ABSOLUTE_S = 8 * 60 * 60
# Password reset links work for 30 minutes (and only once).
PASSWORD_RESET_TIMEOUT = 30 * 60

# Testing stage: everything works without signing in. Switch on at launch, then only
# finding ranks, searching places, safety and emergency stay open (roadmap; permissions.py).
SIGN_IN_REQUIRED = env_bool("SIGN_IN_REQUIRED", False)

# Links in emails point at the app.
FRONTEND_URL = env("FRONTEND_URL", default="http://localhost:5173")

# --- Email (D14): dev sends to Mailpit (nothing leaves your computer); prod uses a provider.
EMAIL_BACKEND = env("EMAIL_BACKEND", default="django.core.mail.backends.smtp.EmailBackend")
EMAIL_HOST = env("EMAIL_HOST", default="mailpit")
EMAIL_PORT = env_int("EMAIL_PORT", 1025)
EMAIL_HOST_USER = env("EMAIL_HOST_USER", default="")
EMAIL_HOST_PASSWORD = env("EMAIL_HOST_PASSWORD", default="")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", False)
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL", default="RankUp <no-reply@rankup.local>")

# The frontend reads the CSRF cookie and sends it back in the X-CSRFToken header,
# so this one cannot be HttpOnly. It is useless to an attacker on another site.
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"

# --- Request limits ------------------------------------------------------------
DATA_UPLOAD_MAX_MEMORY_SIZE = 64 * 1024  # 64 KB max request body
FILE_UPLOAD_MAX_MEMORY_SIZE = 64 * 1024
DATA_UPLOAD_MAX_NUMBER_FIELDS = 200

# --- Security headers set by Django (the website's CSP and HSTS come from frontend/vercel.json) ---
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
X_FRAME_OPTIONS = "DENY"

# --- REST API ------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.core.authentication.SessionAuth"],
    # Deny by default: every public endpoint must opt in with AllowAny explicitly.
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.StandardPagination",
    "PAGE_SIZE": 20,
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        # Extra per-endpoint limits for views that set `throttle_scope`.
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "anon": "120/min",
        "user": "120/min",
        "places": "60/min",
        "search": "30/min",
        "directions": "20/min",
        "geocode": "10/min",
        "assistant": "10/min",
        "assistant_basic": "30/min",
        "reports_anon": "3/day",
        "reports_user": "10/day",
        "alerts_report": "5/hour",
        "alerts_vote": "30/hour",
        "taxi_fares": "5/day",
        "login_ip_email": "5/min",
        "login_ip": "20/hour",
        "register": "5/hour",
        "password_reset": "10/hour",
    },
    # How many reverse proxies (nginx) sit in front of us; used to find the real client IP.
    "NUM_PROXIES": env_int("DJANGO_NUM_PROXIES", 0),
    "EXCEPTION_HANDLER": "apps.core.exceptions.problem_exception_handler",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "RankUp API",
    "DESCRIPTION": "See docs/api-contracts.md for conventions.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    # Separate request/response schemas, so generated TypeScript types never
    # suggest that read-only fields (id, verification…) can be sent.
    "COMPONENT_SPLIT_REQUEST": True,
}

# --- Internationalisation -------------------------------------------------------
LANGUAGE_CODE = "en-za"
TIME_ZONE = "Africa/Johannesburg"
USE_I18N = True
USE_TZ = True  # stored in UTC; API returns UTC

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# --- Logging: never write coordinates or other query strings to logs -------------
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "filters": {"redact_query": {"()": "apps.core.logging.RedactQueryStringFilter"}},
    "handlers": {
        "console": {"class": "logging.StreamHandler", "filters": ["redact_query"]},
    },
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        # Django's dev-server request log has its own handler by default, which would
        # bypass the filter above. Send it through our redacting handler instead.
        "django.server": {"handlers": ["console"], "level": "INFO", "propagate": False},
    },
}

# --- RankUp settings ----------------------------------------------------
# Verified information older than this is shown as "may be out of date".
VERIFICATION_STALE_AFTER_DAYS = 180
# Development fixture data may only be loaded where this is True (never in prod).
ALLOW_DEV_FIXTURES = False
# Django's built-in admin site (developer tool only; our own dashboard is the real admin).
ENABLE_DJANGO_ADMIN = False
# Swagger UI + schema endpoint.
ENABLE_API_DOCS = False

# Walking directions (docs/features/15-…, decision D19). Development uses the public
# OSRM "foot" server (FOSSGIS, OpenStreetMap data): light use only. Production must
# set DIRECTIONS_OSRM_URL to a routing service with proper capacity.
DIRECTIONS_OSRM_URL = env(
    "DIRECTIONS_OSRM_URL", default="https://routing.openstreetmap.de/routed-foot"
)
DIRECTIONS_USER_AGENT = "RankUp/0.1 (passenger transport app; walking directions)"
DIRECTIONS_ATTRIBUTION = "Route: OSRM, © OpenStreetMap contributors"

# Address lookups (docs/features/11-…). Development uses OpenStreetMap's public
# Nominatim: max 1 request/second for the whole app, no heavy use. Production
# sets GEOCODER_URL to a self-hosted Nominatim or a commercial geocoder.
GEOCODER_URL = env("GEOCODER_URL", default="https://nominatim.openstreetmap.org")
GEOCODER_USER_AGENT = DIRECTIONS_USER_AGENT
GEOCODER_ATTRIBUTION = "Address: © OpenStreetMap contributors"

# AI assistant (docs/features/16-…, decision D20). Off unless ANTHROPIC_API_KEY is
# set; the Anthropic SDK reads the key from the environment itself.
ASSISTANT_ENABLED = bool(env("ANTHROPIC_API_KEY", default=""))
ASSISTANT_MODEL = env("ASSISTANT_MODEL", default="claude-opus-5-5")
