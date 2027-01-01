"""The lines of the two ships in the shipyard, one plan for both: a flat bottom that turns up into the sides over a round
bilge, a full bow that leans out over its bulb, and a stern that draws in to a thin skeg before the propeller and hangs out
over the rudder. The game knows the round of the bilge too (`hullBottom` in src/world/landmarks/shipyard.js), for how high
over the floor of the dock the hull is for a car under it: change both or neither.

x across, y to the bow, z up from the keel.
"""
import math

import bmesh
from mathutils import Vector

from ..vehicle import *  # noqa: F403

#: The height the ship floats to, how far the flat of the bottom is from the side, and where the parallel middle ends.
WATER, BILGE, FORWARD, AFTER = 6.5, 2.6, 20.0, -20.0


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(x, low, high):
    t = min(1.0, max(0.0, (x - low) / (high - low)))
    return t * t * (3 - 2 * t)


class Lines:
    def __init__(self, length, beam, depth):
        self.end, self.beam, self.depth = length / 2, beam, depth
        self.skeg = -self.end + 11

    def front(self, z):
        """Where the stem is at a height."""
        end = self.end
        if z < WATER:
            return lerp(end - 7, end - 5, z / WATER)
        return lerp(end - 5, end - 0.6, ((z - WATER) / (self.depth - WATER)) ** 1.2)

    def half(self, z, y):
        """Half the breadth at the height `z`, `y` along."""
        full = self.beam / 2 - BILGE * (1 - math.sqrt(max(0.0, 1 - (1 - min(1.0, z / 3.2)) ** 2)))
        if y > FORWARD:
            t = min(1.0, (y - FORWARD) / (self.front(z) - FORWARD))
            fine = lerp(4.2, 2.9, z / WATER) if z < WATER else lerp(2.9, 4.4, (z - WATER) / (self.depth - WATER))
            return full * (1 - t ** fine) ** 0.72
        if y < AFTER:
            s = min(1.0, (AFTER - y) / (AFTER - self.skeg))
            return max(0.32, full * (1 - (0.96 - 0.86 * smooth(z, 0.6, 7.6)) * s ** 2.1))
        return full

    def keel(self, y):
        """The height of the keel, which ends before the propeller: from there the bottom rises to the overhanging stern."""
        past = self.skeg - y
        if past <= 0.05:
            return 0.0
        return 4.7 if past < 1 else lerp(4.9, 6.35, min(1.0, (past - 1) / 10))

    def height(self, level, y):
        low = self.keel(y)
        return low + level * (WATER - low) / WATER if level < WATER else level

    def row(self, at, levels):
        """The right half of a cross-section, from the edge of its flat bottom up: `at` is how far along, or ('bow', t) from 0 where
        the parallel middle ends to 1 at the stem, which leans."""
        points = []
        for level in levels:
            y = FORWARD + at[1] * (self.front(level) - FORWARD) if isinstance(at, tuple) else at
            z = self.height(level, y)
            points.append((0.12 if at == ('bow', 1) else self.half(min(z, self.depth), y), y, z))
        return points

    def on(self, z, y, out=0.0):
        """A place on the right side of the hull, `out` from it."""
        return Vector((self.half(z, y) + out, y, z))


def laid(lines, y0, y1, z0, z1, colour, side=1, proud=0.03, skew=0.0):
    """A plate lying on the side of the hull, or paint: from y0 to y1 and z0 to z1, its top `skew` further on."""
    ring = []
    for out in (-0.05, proud):
        ring.append([lines.on(z, y, out) for y, z in ((y0, z0), (y1, z0), (y1 + skew, z1), (y0 + skew, z1))])
    solid = sweep(ring, colour)
    return solid if side > 0 else mirrored_only(solid)


def mirrored_only(solid):
    for vert in solid.verts:
        vert.co.x = -vert.co.x
    bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid


def screw(lines, colour, sides=9):
    """The propeller before the rudder: its boss, and four broad blades that twist and sweep back towards their tips."""
    y, z = lines.skeg - 2.1, 2.45
    solid = move(lathe([(0, -1.35), (0.2, -1.3), (0.5, -0.6), (0.55, 0.7), (0.62, 3.1), (0, 3.1)], sides, colour, axis=1), (0, y, z))
    for k in range(4):
        angle = k / 4 * math.tau + 0.4
        rings = []
        for r, wide, pitch, back in ((0.35, 0.34, 0.95, 0.0), (0.95, 0.72, 0.72, 0.05), (1.55, 0.84, 0.55, 0.2), (2.02, 0.46, 0.45, 0.42), (2.16, 0.14, 0.42, 0.55)):
            ring = []
            for e, thick in ((-1, 0.0), (0, 0.07), (1, 0.0), (0, -0.07)):
                round_, along = e * wide * math.cos(pitch) - back, e * wide * math.sin(pitch) + thick * 1.1
                round_ -= thick * 0.5
                ring.append(Vector((math.cos(angle) * r - math.sin(angle) * round_, y + along, z + math.sin(angle) * r + math.cos(angle) * round_)))
            rings.append(ring)
        join(solid, sweep(rings, colour))
    return solid


def rudder(lines, colour, horn):
    """The rudder, rounded before and fine behind, with the horn of the hull that it turns on over its front half."""
    aft = lines.skeg - 4.2
    top, foot = lines.keel(aft) + 0.1, 0.35
    wing = [(0.0, 0.0), (0.26, 0.16), (0.33, 0.6), (0.24, 1.9), (0.04, 3.6)]
    outline = lambda grown, back: [(x * grown, aft - a * back) for x, a in wing] + [(-x * grown, aft - a * back) for x, a in reversed(wing[1:])]  # noqa: E731
    solid = sweep([[Vector((x, y, z)) for x, y in outline(1.0, k)] for z, k in ((foot, 1.0), (top - 0.35, 0.93))], colour)
    join(solid, sweep([[Vector((x, y, z)) for x, y in ((-0.36, aft + 0.1), (0.36, aft + 0.1), (0.36, aft - 1.3), (-0.36, aft - 1.3))] for z in (3.0, top + 0.6)], horn))
    return solid
