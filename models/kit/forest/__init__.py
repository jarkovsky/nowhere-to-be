"""Peeled logs and poles, as the forest's towers, seats, racks and rails are made of."""
import math

from mathutils import Vector

from ..house import chance, toned

__all__ = ['log']


def log(house, a, b, radius, tones, end, *salt, sides=7, thin=0.94):
    """A log from `a` to `b`, `thin` times as thick at its far end, of one of `tones` and weathered in its own way
    by `salt`. Its sawn ends are of the colour `end`."""
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = along.orthogonal().normalized()
    up = along.cross(side)
    turn = chance(*salt, 1.7)
    tone = toned(tones[int(chance(*salt, 3.1) * len(tones))], 0.92 + 0.16 * chance(*salt, 4.3))
    rings = [[at + (side * math.cos(2 * math.pi * (k + turn) / sides) + up * math.sin(2 * math.pi * (k + turn) / sides)) * r
              for k in range(sides)] for at, r in ((a, radius), (b, radius * thin))]
    return house.loft(rings, tone, 62, ends=toned(end, 0.9 + 0.16 * chance(*salt, 5.9)))
