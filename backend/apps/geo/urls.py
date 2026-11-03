from django.urls import path

from apps.geo.views import AreaSearchView, ReverseGeocodeView, WalkingDirectionsView

urlpatterns = [
    path("areas/search", AreaSearchView.as_view(), name="area-search"),
    path("directions/walking", WalkingDirectionsView.as_view(), name="walking-directions"),
    path("geocode/reverse", ReverseGeocodeView.as_view(), name="reverse-geocode"),
]
