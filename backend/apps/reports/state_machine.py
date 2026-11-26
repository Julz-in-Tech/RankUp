"""Which status changes a report may make (features/08).

    submitted ──► in_review ──► accepted
                       ├──────► rejected
                       └──────► duplicate

Anything else is refused. Keeping the rules in one small table makes them easy
to read and to test.
"""

from apps.reports.models import Report

S = Report.Status

ALLOWED = {
    S.SUBMITTED: {S.IN_REVIEW},
    S.IN_REVIEW: {S.ACCEPTED, S.REJECTED, S.DUPLICATE},
    S.ACCEPTED: set(),
    S.REJECTED: set(),
    S.DUPLICATE: set(),
}

FINAL = {S.ACCEPTED, S.REJECTED, S.DUPLICATE}


class TransitionNotAllowed(Exception):
    pass


def check_transition(from_status, to_status):
    if to_status not in ALLOWED.get(from_status, set()):
        raise TransitionNotAllowed(f"A report cannot go from {from_status} to {to_status}.")
