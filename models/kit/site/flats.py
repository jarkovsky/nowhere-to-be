"""The block of flats that is going up, as its models share it: its size, its blocks and where its openings are."""
from ..house import toned, walls

SAND = '#d6c8ae'
TONES = [SAND, toned(SAND, 1.08), toned(SAND, 0.92), toned(SAND, 1.02)]
#: The courses it is laid in, from the floor to the slab over it.
ROWS = [0.0, 0.3, 0.9, 1.5, 2.1, 2.7]
W, D, HIGH = 30.0, 12.0, 3.0
#: The openings of the long sides and of the ends: where their middles are, and how wide.
LONG = [(-15 + 30 * (k + 0.5) / 9, 2.2 if k % 3 == 1 else 1.3) for k in range(9)]
SHORT = [(-5.7 + 11.4 * (k + 0.5) / 3, 1.5) for k in range(3)]


def sides_of(further=0.0):
    """Its four walls, (name, place, half its length): those of the ends between the long ones, all `further` in."""
    outer, inner = walls(W, D), walls(W, D - 0.6)
    return [(name, (outer if name in ('front', 'back') else inner)[name].moved(0.0, 0.0, -further), (W if name in ('front', 'back') else D - 0.6) / 2 - further) for name in outer]


def holes_of(name, top=False, lintel=None):
    """The openings of a wall: with a `lintel` over each, or up to its `top` where that isn't laid yet."""
    along = LONG if name in ('front', 'back') else SHORT
    return [(u - wide / 2, 0.0 if name == 'front' and k == 4 and not top else 0.9 if k % 2 else 0.3, u + wide / 2, ROWS[5] if top else 2.1, lintel)
            for k, (u, wide) in enumerate(along)]
