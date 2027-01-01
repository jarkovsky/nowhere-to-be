# A lifeguard's high chair: a wooden chair on four tall legs that stand out to all sides, braced across, with rungs to
# climb up by in front.
#
# Traced from "Lifeguard chair at beach La Serena - panoramio.jpg" on Wikimedia Commons, which shows one from a corner,
# with the width of its seat, 0.66 m, as the measure. Taken from it:
#   - the seat 2.5 m up and the top of its back 3.1 m; the legs 1.35 m apart at the sand and 0.62 m under the seat
#   - rails right round at 0.5 m, and at a third and two thirds of the way up on the sides, with a brace from corner to
#     corner between each two; in front the rungs are a foot's reach apart
#   - a back of six level slats between two posts, flat arms on a post each
#   - one dark red paint for all of it
#
#   chair   all of it; far is the same from far off
# The one in it looks along +Z, X to the right as one comes to it from there, Y up; the sand is at 0 (see kit/house).
#
# Blender -b --factory-startup -P models/lifeguardchair.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

RED, WORN = '#a63a30', '#bf7a63'
SEAT, FOOT, HEAD = 2.5, 0.66, 0.3
UPRIGHT = (0, 0, 1)

start()
chair = House()


def leg(sx, sz, y):
    """The middle of a leg at a height."""
    t = y / SEAT
    reach = FOOT + (HEAD - FOOT) * t
    return Vector((sx * reach, y, sz * reach))


def build(house, plain=False):
    corners = ((-1, -1), (1, -1), (1, 1), (-1, 1))
    for k, (sx, sz) in enumerate(corners):
        house.beam(leg(sx, sz, -0.3), leg(sx, sz, SEAT - 0.02), 0.075, 0.075, toned(RED, 0.97 + 0.03 * (k % 2)), up=UPRIGHT, soft=False)
    levels = (0.5, 1.15, 1.8)
    out = 0.045
    for k, (sx, sz) in enumerate(corners):
        tx, tz = corners[(k + 1) % 4]
        face = Vector(((sx + tx) / 2, 0, (sz + tz) / 2)) * out
        front = sz == 1 and tz == 1
        rails = (0.5, 0.86, 1.22, 1.58, 1.94, 2.26) if front and not plain else levels
        for n, y in enumerate(rails):
            # Those of the sides lie a little higher than those before and behind, so that no two share a face where they meet.
            y += 0.014 * (k % 2)
            a, b = leg(sx, sz, y), leg(tx, tz, y)
            more = (b - a).normalized() * 0.05
            house.beam(a - more + face, b + more + face, 0.032, 0.085, toned(WORN if front and n else RED, 1 + 0.03 * (n % 2)), soft=False)
        if front:
            continue
        for n, (low, high) in enumerate(zip(levels, levels[1:] + (SEAT - 0.12,))):
            if plain and n == 1:
                continue
            a, b = (leg(sx, sz, low), leg(tx, tz, high)) if (n + k) % 2 else (leg(tx, tz, low), leg(sx, sz, high))
            house.beam(a - face * 0.9, b - face * 0.9, 0.03, 0.07, toned(RED, 1.04), soft=False)
    # The seat: a frame, and slats from side to side.
    w, d = 0.35, 0.34
    if plain:
        house.box((-w, SEAT - 0.06, -d), (w, SEAT + 0.03, d + 0.05), RED)
        house.box((-w, SEAT, -d - 0.02), (w, SEAT + 0.62, -d + 0.03), RED)
    else:
        for x in (-w + 0.02, w - 0.02):
            house.box((x - 0.022, SEAT - 0.1, -d), (x + 0.022, SEAT, d), RED)
        for z in (-d + 0.02, d - 0.02):
            house.box((-w, SEAT - 0.095, z - 0.024), (w, SEAT - 0.005, z + 0.024), toned(RED, 0.95))
        for k in range(5):
            z = -d + 0.02 + k * 0.148
            house.box((-w - 0.02, SEAT - 0.004, z), (w + 0.02, SEAT + 0.022, z + 0.132), toned(WORN if k in (2, 3) else RED, 1.0 + 0.04 * (k % 2)))
        for k in range(6):
            y = SEAT + 0.09 + k * 0.093
            z = -d - 0.004 - 0.02 * k
            house.box((-w + 0.035, y, z), (w - 0.035, y + 0.068, z + 0.02), toned(RED, 1.02 + 0.04 * (k % 2)))
    for side in (-1, 1):
        x = side * (w - 0.012)
        if not plain:
            house.beam((x, SEAT - 0.12, -d + 0.01), (x, SEAT + 0.66, -d - 0.115), 0.056, 0.05, RED, up=UPRIGHT, soft=False)
        house.beam((x, SEAT - 0.06, d - 0.05), (x, SEAT + 0.25, d - 0.05), 0.045, 0.045, RED, up=UPRIGHT, soft=False)
        house.box((x - 0.045, SEAT + 0.24, -d - 0.05), (x + 0.045, SEAT + 0.272, d + 0.03), toned(WORN, 0.95))


build(chair)
# A ring on a hook at the side, white and red, with its line.
at = Vector((0.63, 1.62, 0))
from kit.valley import hoop  # noqa: E402

hoop(chair, at, (1, 0, 0.0), 0.23, 0.055, ['#f0ebdf', '#d2492f'], sides=16, round=6, parts=4)
chair.pipe([(0.4, 1.9, 0), (0.66, 1.9, 0), (0.66, 1.94, 0)], 0.012, '#3c3e3f', sides=4)
near = [chair.node('chair')]
bake_shade(near, reach=0.7, darkest=0.6)
build(chair, True)
chair.box((0.35, 1.82, -0.02), (0.66, 1.86, 0.02), RED)
hoop(chair, at, (1, 0, 0.0), 0.23, 0.06, ['#f0ebdf', '#d2492f'], sides=8, round=3, parts=2)
far = [far_node(chair, 'far')]
bake_shade(far, reach=0.7, darkest=0.65)
export('prop', __file__)
