from django.urls import path

from apps.places.views import CategoryListView, NearbyPlacesView, PlaceDetailView, SearchPlacesView

urlpatterns = [
    path("categories", CategoryListView.as_view(), name="categories"),
    path("places/nearby", NearbyPlacesView.as_view(), name="places-nearby"),
    path("places/search", SearchPlacesView.as_view(), name="places-search"),
    path("places/<uuid:place_id>", PlaceDetailView.as_view(), name="place-detail"),
]
