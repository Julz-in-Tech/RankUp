"""Gunicorn (production web server) settings."""

import os

bind = "0.0.0.0:8000"
workers = int(os.environ.get("GUNICORN_WORKERS", "3"))
timeout = 30

# Reject oversized request lines and headers early.
limit_request_line = 4094
limit_request_fields = 50
limit_request_field_size = 8190

accesslog = "-"
# Privacy: %(U)s is the path WITHOUT the query string, so ?lat=...&lng=... is never
# written to the access log. The client IP (%(h)s) is deliberately left out too.
access_log_format = '%(t)s "%(m)s %(U)s" %(s)s %(b)s %(L)ss'
