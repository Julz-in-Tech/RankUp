import pytest
from django.core.exceptions import ValidationError

from apps.accounts.models import User
from apps.audit.models import AuditLog
from apps.places.tests import factories as f
from apps.reports.models import Report, ReportEvent
from apps.reports.services import transition_report
from apps.reports.state_machine import TransitionNotAllowed

pytestmark = pytest.mark.django_db

URL = "/api/v1/reports"
S = Report.Status


def correction(**extra):
    return {
        "report_type": "wrong_rank_info",
        "description": "This rank has moved across the road.",
        **extra,
    }


@pytest.fixture
def moderator():
    return User.objects.create_user("mod@example.com", "x" * 12, role=User.Role.MODERATOR)


def test_anonymous_correction_is_accepted_and_not_published(api_client):
    place = f.place()
    response = api_client.post(
        URL,
        correction(
            target_type="place", target_id=str(place.id), location={"lat": -26.2, "lng": 28.04}
        ),
        format="json",
    )
    assert response.status_code == 201
    assert response.json()["status"] == "submitted"
    report = Report.objects.get()
    assert report.reporter is None and report.location is not None


@pytest.mark.parametrize(
    "report_type", ["harassment", "unsafe_location", "pickup_dispute", "suspicious_activity"]
)
def test_safety_allegations_need_an_account(api_client, report_type):
    response = api_client.post(URL, correction(report_type=report_type), format="json")
    assert response.status_code == 401
    assert response.json()["type"] == "sign_in_required"
    assert not Report.objects.exists()


def test_signed_in_user_can_report_a_safety_problem(api_client):
    from django.utils import timezone

    user = User.objects.create_user("p@example.com", "x" * 12, email_verified_at=timezone.now())
    api_client.force_authenticate(user)
    # force_authenticate skips the CSRF check that a real session would need.
    response = api_client.post(URL, correction(report_type="harassment"), format="json")
    assert response.status_code == 201
    assert Report.objects.get().reporter == user


@pytest.mark.parametrize(
    "payload",
    [
        correction(status="accepted"),  # unknown field (mass assignment)
        correction(description="short"),  # under 10 characters
        correction(target_type="place"),  # target_type without target_id
        correction(
            target_type="place", target_id="5d5a8f3e-0000-4000-8000-000000000000"
        ),  # no such place
    ],
)
def test_unknown_fields_and_bad_input_are_rejected(api_client, payload):
    assert api_client.post(URL, payload, format="json").status_code == 400


def test_html_is_stored_as_plain_text(api_client):
    payload = '<script>alert("x")</script> the rank has moved'
    api_client.post(URL, correction(description=payload), format="json")
    assert Report.objects.get().description == payload


def test_anonymous_limit_is_three_per_day(api_client):
    codes = [api_client.post(URL, correction(), format="json").status_code for _ in range(4)]
    assert codes == [201, 201, 201, 429]


def test_allowed_transitions_write_history_and_audit(moderator):
    report = Report.objects.create(report_type="other", description="Something is wrong here.")
    transition_report(report, actor=moderator, to_status=S.IN_REVIEW)
    report = transition_report(
        report, actor=moderator, to_status=S.ACCEPTED, note="Fixed the rank."
    )
    assert report.status == S.ACCEPTED and report.resolved_at and report.assigned_to == moderator
    assert list(ReportEvent.objects.values_list("to_status", flat=True)) == [
        "in_review",
        "accepted",
    ]
    assert list(AuditLog.objects.order_by("created_at").values_list("action", flat=True)) == [
        "report.in_review",
        "report.accepted",
    ]


@pytest.mark.parametrize(
    "path",
    [
        [S.ACCEPTED],  # must be reviewed first
        [S.IN_REVIEW, S.ACCEPTED, S.REJECTED],  # final states are final
        [S.IN_REVIEW, S.SUBMITTED],  # no going back
    ],
)
def test_disallowed_transitions_are_refused(moderator, path):
    report = Report.objects.create(report_type="other", description="Something is wrong here.")
    with pytest.raises(TransitionNotAllowed):
        for to_status in path:
            report = transition_report(report, actor=moderator, to_status=to_status, note="n")


def test_reject_needs_a_reason_and_duplicate_needs_an_original(moderator):
    original = Report.objects.create(report_type="other", description="First report of this.")
    report = Report.objects.create(report_type="other", description="Second report of this.")
    transition_report(report, actor=moderator, to_status=S.IN_REVIEW)
    with pytest.raises(ValidationError):
        transition_report(report, actor=moderator, to_status=S.REJECTED, note=" ")
    with pytest.raises(ValidationError):
        transition_report(report, actor=moderator, to_status=S.DUPLICATE)
    report = transition_report(
        report, actor=moderator, to_status=S.DUPLICATE, duplicate_of=original
    )
    assert report.duplicate_of == original
