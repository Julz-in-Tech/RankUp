#!/bin/sh
# Production start-up (the Dockerfile's prod CMD). Each start:
# 1. applies migrations, 2. (re)loads the real, sourced data (all safe to repeat),
# 3. refuses to start if any test data exists, 4. starts the web server.
set -e

python manage.py migrate --noinput
python manage.py import_places
python manage.py import_routes
python manage.py import_pickup_notices
python manage.py import_emergency_contacts
python manage.py import_fares
python manage.py assert_no_dev_fixtures
exec gunicorn config.wsgi:application -c gunicorn.conf.py
