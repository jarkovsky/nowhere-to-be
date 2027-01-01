# The fireplace of a camp: a ring of field stones, sooty on the side towards the fire, with ash and the charred
# ends of a few logs in it. The flames are the game's.
#
# Traced from the ring of a backpackers' camping area in Nepaug State Forest, Connecticut:
# commons.wikimedia.org/wiki/File:Nepaug_State_Forest_Backpack_Camping_Area_--_--_rock_campfire_ring_and_very_rustic_log_bench.jpg
# Taken from it:
#   the stones      nine, rounded, a foot to a foot and a half across and no two alike, set close in a ring
#                   1.6 m across between their middles; grey, green with moss on top, black within
#   in it           grey ash, and what is left of the last fire's logs
#
# Its origin is the middle of the ring, on the ground: Y up (see kit/house).
#
# Blender -b --factory-startup -P models/firering.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

RING, COUNT = 0.8, 9
STONES = ['#9c978b', '#8b877c', '#a8a294', '#93897b']
MOSS, SOOT, ASH, CHAR, BURNT = '#7d8563', '#3f3b37', '#8b867e', '#2e2a27', '#6b5340'


def stone(house, k):
    """The stone `k` of the ring: three rings of corners and a crown, rounded, sooty towards the fire."""
    turn = 2 * math.pi * (k + 0.3 * (chance(k, 1.3) - 0.5)) / COUNT
    out = RING * (0.96 + 0.1 * chance(k, 2.9))
    cx, cz = math.cos(turn) * out, math.sin(turn) * out
    wide, deep, high = 0.2 + 0.07 * chance(k, 4.1), 0.25 + 0.06 * chance(k, 6.7), 0.26 + 0.14 * chance(k, 8.3)
    tone = toned(STONES[k % len(STONES)], 0.94 + 0.12 * chance(k, 9.9))
    sides = 6
    levels = ((0.92, -0.08), (1.08, 0.34), (0.74, 0.8))

    def corner(i, grow, lift):
        a = 2 * math.pi * (i + 0.4 * chance(k, i, 3.3)) / sides
        r = grow * (0.86 + 0.24 * chance(k, i, lift))
        # Deep along the ring, wide across it.
        u, v = math.cos(a) * wide * r, math.sin(a) * deep * r
        return (cx + math.cos(turn) * u - math.sin(turn) * v, lift * high, cz + math.sin(turn) * u + math.cos(turn) * v)

    rings = [[corner(i, grow, lift) for i in range(sides)] for grow, lift in levels]
    crown = (cx + 0.05 * (chance(k, 5.5) - 0.5), high * 1.0, cz + 0.05 * (chance(k, 7.7) - 0.5))

    def colour(points, top):
        mx = sum(p[0] for p in points) / len(points) - cx
        mz = sum(p[2] for p in points) / len(points) - cz
        inward = -(mx * math.cos(turn) + mz * math.sin(turn)) / wide
        if inward > 0.45:
            return SOOT if not top else toned(SOOT, 1.5)
        return toned(MOSS, 0.9 + 0.2 * chance(k, mx, 1.1)) if top and chance(k, 4.4) > 0.55 and inward < -0.1 else tone

    faces = [(rings[0][::-1], tone)]
    for low, up in zip(rings, rings[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            quad = [low[i], low[j], up[j], up[i]]
            faces.append((quad, colour(quad, False)))
    for i in range(sides):
        j = (i + 1) % sides
        tri = [rings[-1][i], rings[-1][j], crown]
        faces.append((tri, colour(tri, True)))
    house.solid(faces, 78)


start()
house = House()
for k in range(COUNT):
    stone(house, k)
# The ash, heaped a little, and the ends of three logs lying in it.
house.lathe((0, -0.02, 0), [(0.62, 0.0, ASH), (0.45, 0.06), (0.0, 0.1)], ASH, 7, 60)
for k, (turn, long) in enumerate(((0.3, 0.52), (1.5, 0.46), (2.6, 0.5))):
    dx, dz = math.cos(turn), math.sin(turn)
    points = [(-dx * long, 0.09, -dz * long), (0.0, 0.14 + 0.03 * k, 0.0), (dx * long * 0.8, 0.12 + 0.05 * k, dz * long * 0.8)]
    house.pipe(points, 0.055, CHAR if k != 1 else toned(BURNT, 0.8), 4, 80)
stones = house.node('stones')
bake_shade([stones], reach=0.5, darkest=0.5)

# From far off: the ring as a low wall of nine sides round the ash.
simple = House()
simple.lathe((0, -0.02, 0), [(RING + 0.26, 0.0, STONES[0]), (RING + 0.2, 0.3), (RING - 0.2, 0.3, SOOT), (RING - 0.26, 0.08, ASH), (0.0, 0.1)], STONES[0], 9, 50)
far = simple.node('far')
bake_shade([far], reach=0.5, darkest=0.6)
export('prop', __file__)
