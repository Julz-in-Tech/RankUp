from django.urls import path

from apps.fares.views import FareTableListView, TaxiFareView

urlpatterns = [
    path("fares", FareTableListView.as_view(), name="fares"),
    path("fares/taxi", TaxiFareView.as_view(), name="taxi-fares"),
]
