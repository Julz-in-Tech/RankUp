"""Location coarsening, shared by safety notices and live alerts.

Public maps never show the exact spot someone reported (features/07, D21).
Rounding to a grid of GRID_DEGREES (~0.002° ≈ 200 m in Johannesburg) keeps the
street block but hides which house, shop or person.
"""

from apps.places.selectors import make_point

GRID_DEGREES = 0.002


def coarsen(lat, lng, grid=GRID_DEGREES):
    return round(round(lat / grid) * grid, 6), round(round(lng / grid) * grid, 6)


def coarse_point(lat, lng):
    return make_point(*coarsen(lat, lng))
