from django.urls import path

from apps.taxi_routes.views import PlaceRoutesView, RouteDetailView, RouteSearchView

urlpatterns = [
    path("routes/search", RouteSearchView.as_view(), name="routes-search"),
    path("routes/<uuid:route_id>", RouteDetailView.as_view(), name="route-detail"),
    path("places/<uuid:place_id>/routes", PlaceRoutesView.as_view(), name="place-routes"),
]
