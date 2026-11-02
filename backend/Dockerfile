# syntax=docker/dockerfile:1

# ---- base: system libraries shared by dev and prod ----------------------------
FROM python:3.12-slim-bookworm AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# GeoDjango needs the GDAL, GEOS and PROJ system libraries (see Django's GIS install docs).
RUN apt-get update \
    && apt-get install -y --no-install-recommends binutils gdal-bin libproj-dev \
    && rm -rf /var/lib/apt/lists/*

# The app never runs as root.
RUN groupadd --gid 1000 app \
    && useradd --uid 1000 --gid app --no-create-home --shell /usr/sbin/nologin app

WORKDIR /app

# ---- dev: test and lint tools, code is bind-mounted by docker compose ---------
FROM base AS dev
COPY requirements/ /tmp/requirements/
RUN pip install --require-hashes -r /tmp/requirements/dev.txt
# The app user has no home folder; dev tools (pip-audit, ruff…) need somewhere to cache.
ENV HOME=/tmp
USER app
EXPOSE 8000
CMD ["python", "manage.py", "runserver", "0.0.0.0:8000"]

# ---- prod: runtime dependencies only, code owned by root (read-only for app) ---
FROM base AS prod
COPY requirements/base.txt /tmp/requirements/base.txt
RUN pip install --require-hashes -r /tmp/requirements/base.txt
COPY . /app
USER app
EXPOSE 8000
# Refuse to start if any development fixture data is in the database.
CMD ["sh", "-c", "python manage.py assert_no_dev_fixtures && exec gunicorn config.wsgi:application -c gunicorn.conf.py"]
