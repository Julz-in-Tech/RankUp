import logging
import re

# A URL path followed by a query string, e.g. /api/v1/places/nearby?lat=-26.2&lng=28.0
_QUERY_STRING = re.compile(r"(/[^\s\"?]*)\?[^\s\"]+")


def redact_query_strings(text):
    return _QUERY_STRING.sub(r"\1?[redacted]", text)


class RedactQueryStringFilter(logging.Filter):
    """Removes query strings from log lines.

    Query strings can hold a user's coordinates (?lat=…&lng=…), which must never
    be stored. This filter sits on the log handler, so it covers every logger.
    """

    def filter(self, record):
        if isinstance(record.msg, str):
            record.msg = redact_query_strings(record.msg)
        if isinstance(record.args, tuple):
            record.args = tuple(
                redact_query_strings(arg) if isinstance(arg, str) else arg for arg in record.args
            )
        return True
