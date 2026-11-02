from django.urls import path

from apps.geo.views import AreaSearchView

urlpatterns = [
    path("areas/search", AreaSearchView.as_view(), name="area-search"),
]
