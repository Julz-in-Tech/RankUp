from django.urls import path

from apps.pickup_notices.views import (
    EhailingServiceListView,
    PickupNoticeDetailView,
    PickupNoticeListView,
)

urlpatterns = [
    path("pickup-notices", PickupNoticeListView.as_view(), name="pickup-notices"),
    path("pickup-notices/<uuid:notice_id>", PickupNoticeDetailView.as_view(), name="pickup-notice"),
    path("ehailing-services", EhailingServiceListView.as_view(), name="ehailing-services"),
]
