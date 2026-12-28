"""A clean front for the simple shape of a long-haul cab (see highway_cab in kit/vehicle/cabover.py). The
simple shape is the full one with most of its points joined away, and where two colours met under the
windscreen that leaves their edge in teeth. Two smooth bands lie over it: the cab's colour above the
grille, and the dark belt below the glass."""
from kit.vehicle.cabover import BLACK, PLASTIC, strip


def clean_front(m, cab, colour, part='painted'):
    """Lays the bands on the simple shape's front; the full shape needs none."""
    if not m.far:
        return
    for low, high, half, tint, out in ((1.565, 1.86, 1.1, colour, 0.012), (1.85, 2.31, 1.12, BLACK, 0.016), (0.34, 0.5, 1.05, PLASTIC, 0.012)):
        strip(m, cab.across((low + high) / 2, half, out, 6), high - low, 0.05, tint, part if tint == colour else 'trim')
