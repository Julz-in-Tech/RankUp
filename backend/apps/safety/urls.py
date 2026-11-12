from django.urls import path

from apps.safety.views import EmergencyContactListView, SafetyNoticeListView

urlpatterns = [
    path("safety/notices", SafetyNoticeListView.as_view(), name="safety-notices"),
    path(
        "safety/emergency-contacts", EmergencyContactListView.as_view(), name="emergency-contacts"
    ),
]
