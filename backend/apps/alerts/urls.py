from django.urls import path

from apps.alerts.views import AlertListCreateView, AlertTypeListView, AlertVoteView

urlpatterns = [
    path("alerts", AlertListCreateView.as_view(), name="alerts"),
    path("alerts/types", AlertTypeListView.as_view(), name="alert-types"),
    path("alerts/<uuid:alert_id>/votes", AlertVoteView.as_view(), name="alert-votes"),
]
