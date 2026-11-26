from django.urls import path

from apps.staff import views as v

urlpatterns = [
    path("admin/reports", v.ReportQueueView.as_view(), name="admin-reports"),
    path("admin/reports/<uuid:report_id>", v.ReportDetailView.as_view(), name="admin-report"),
    path(
        "admin/reports/<uuid:report_id>/transition",
        v.ReportTransitionView.as_view(),
        name="admin-report-transition",
    ),
    path("admin/alerts", v.StaffAlertListView.as_view(), name="admin-alerts"),
    path(
        "admin/alerts/<uuid:alert_id>/hide", v.StaffAlertHideView.as_view(), name="admin-alert-hide"
    ),
    path("admin/safety-notices", v.StaffSafetyNoticeView.as_view(), name="admin-safety-notices"),
    path(
        "admin/safety-notices/<uuid:notice_id>/unpublish",
        v.StaffSafetyNoticeUnpublishView.as_view(),
        name="admin-safety-notice-unpublish",
    ),
    path("admin/audit-log", v.AuditLogView.as_view(), name="admin-audit-log"),
    path("admin/stats", v.StatsView.as_view(), name="admin-stats"),
    path("admin/taxi-fares", v.StaffTaxiFareListView.as_view(), name="admin-taxi-fares"),
    path(
        "admin/taxi-fares/<uuid:fare_id>/review",
        v.StaffTaxiFareReviewView.as_view(),
        name="admin-taxi-fare-review",
    ),
    path("admin/users", v.UserListView.as_view(), name="admin-users"),
    path("admin/users/<uuid:user_id>", v.UserUpdateView.as_view(), name="admin-user"),
]
