#!/bin/sh
# Production start-up (the Dockerfile's prod CMD). Each start:
# 1. applies migrations, 2. (re)loads the real places and reported routes (safe to repeat),
# 3. refuses to start if any test data exists, 4. starts the web server.
set -e

python manage.py migrate --noinput
python manage.py import_places
python manage.py import_routes
python manage.py assert_no_dev_fixtures
exec gunicorn config.wsgi:application -c gunicorn.conf.py
