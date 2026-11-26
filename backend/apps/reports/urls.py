from django.urls import path

from apps.reports.views import ReportCreateView

urlpatterns = [path("reports", ReportCreateView.as_view(), name="reports")]
