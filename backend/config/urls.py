from django.conf import settings
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/", include("apps.geo.urls")),
    path("api/v1/", include("apps.places.urls")),
    path("api/v1/", include("apps.assistant.urls")),
    path("api/v1/", include("apps.taxi_routes.urls")),
    path("api/v1/", include("apps.pickup_notices.urls")),
    path("api/v1/", include("apps.safety.urls")),
    path("api/v1/", include("apps.reports.urls")),
    path("api/v1/", include("apps.alerts.urls")),
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.staff.urls")),
    path("api/v1/", include("apps.fares.urls")),
]

if settings.ENABLE_API_DOCS:
    from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

    urlpatterns += [
        path("api/schema", SpectacularAPIView.as_view(), name="schema"),
        path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="api-docs"),
    ]

if settings.ENABLE_DJANGO_ADMIN:
    urlpatterns += [path("django-admin/", admin.site.urls)]

# JSON error responses for URLs that are not API views (e.g. an unknown path).
handler404 = "apps.core.views.not_found"
handler500 = "apps.core.views.server_error"
