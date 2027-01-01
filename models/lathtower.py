# The lookout tower on Velká Deštná, the highest summit of the Orlické hory (2019): a steel frame with the stairs in
# it, 18.6 m high, hung all round with laths of larch that have weathered grey. It is narrow at the front, where a
# gate of concrete leads in under a strip of crossed laths, and fans out to a wide back that leans in as it rises.
#
# Traced from sixteen photographs on Wikimedia Commons: square on to the gate, from either side of it far off, from
# the back corner, and close to the gate and the laths. What was measured from them, the gate being 4.1 m high:
#   the plan      2.6 m wide at the front; the long walls are upright and stand 12 degrees out from the line to the
#                 back, 7.8 m long at the ground and 5.1 m at the top, since the back leans in by 2.6 m
#   the walls     laths on edge 0.23 m apart, leaning back a little as they rise, so that they start one after
#                 another up the front edge and stop in steps down the back one; between them it is dark inside
#   the ends      crossed laths in two layers, through which the frame and the flights of the stairs show at the front
#   the gate      2.9 m wide and 4.1 m high, of pale concrete 0.45 m thick, with a strip of steel down its right post
#                 that carries the name
#   the top       an open deck 17.45 m up, the laths going on above it as its railing; a windsock on a mast
#
#   lathtower   all of it, going 0.2 m into the ground: with its mast it is as tall as a model's file can hold to a
#               third of a millimetre
#   far         the same outline closed, with the gate
#
# Its frame is that of src/world/landmarks/summit.js: the origin on the ground in its middle, the gate to +Z.
#
# Blender -b --factory-startup -P models/lathtower.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

TIMBER, INSIDE, STEEL, GRATING, STAIRS = '#b0a698', '#9a9288', '#4c5154', '#737a7d', '#8b9396'
CONCRETE, PLAQUE, RAIL, RED, WHITE = '#bab4a7', '#45484a', '#6c5b4a', '#c9372c', '#ece8dd'

Y = Vector((0, 1, 0))
TOP, DECK, GATE = 18.6, 17.45, 4.1
FRONT, BACK, CREST, HALF = 3.75, -3.85, -1.25, 1.3  # the front; the back at the ground and at the top; half the front
SPLAY = math.radians(12)
SIN, COS, TAN = math.sin(SPLAY), math.cos(SPLAY), math.tan(SPLAY)
LEAN, PITCH = 0.07, 0.23  # how far back a lath of the walls goes for each metre up, and how far apart they are
STOREY = 2.9
BEHIND = 0.53  # how far back along a long wall the gate reaches


def back(y):
    """Where the back is, `y` up."""
    return BACK + (CREST - BACK) * y / TOP


def half(y):
    """Half the width of the back, `y` up."""
    return HALF + (FRONT - back(y)) * TAN


def reach(y):
    """How long a long wall is, `y` up."""
    return (FRONT - back(y)) / COS


def wall(side):
    """A long wall, the right one (1) or the left (-1): the point `s` back along it from the front, `y` up and `d` out."""
    corner, along, out = Vector((side * HALF, 0, FRONT)), Vector((side * SIN, 0, -COS)), Vector((side * COS, 0, SIN))
    return lambda s, y, d=0.0: corner + along * s + Y * y + out * d


SLOPE = math.atan((CREST - BACK) / TOP)
OUT = Vector((0, math.sin(SLOPE), -math.cos(SLOPE)))


def rear(u, y, d=0.0):
    """The point on the back `u` to the right of its middle, `y` up and `d` out of it."""
    return Vector((u, y, back(y))) + OUT * d


def worn(colour, *salt):
    """The colour of one lath among many: each has weathered a little differently."""
    return toned(colour, 0.9 + 0.2 * chance(*salt))


def clipped(a, b, low, high):
    """The part of the line from `a` up to `b` that lies between two heights, if any of it does."""
    if b.y <= low or a.y >= high:
        return None
    return a.lerp(b, max(0.0, (low - a.y) / (b.y - a.y))), a.lerp(b, min(1.0, (high - a.y) / (b.y - a.y)))


def lath(house, ends, salt, deep=0.14):
    if ends and (ends[1] - ends[0]).length > 0.45:
        house.beam(ends[0], ends[1], deep, 0.045, worn(TIMBER, *salt))


def laths(house, side):
    """The laths of a long wall: on edge, parallel, each from the plinth or the front edge to the top or the back edge."""
    at = wall(side)
    along = Vector((side * SIN, 0, -COS))
    narrows = (reach(0) - reach(TOP)) / TOP
    s, k = 0.14 - LEAN * TOP, 0
    while s < reach(0) - 0.05:
        low = max(0.05, -s / LEAN)
        # Those that would stand in the gate start on top of it, or where they come out from behind it.
        if s < BEHIND:
            low = max(low, min(GATE - 0.02, (BEHIND - s) / LEAN))
        high = min(TOP, (reach(0) - s) / (LEAN + narrows))
        if high - low > 0.5:
            house.beam(at(s + LEAN * low, low, 0.08), at(s + LEAN * high, high, 0.08), 0.16, 0.05, worn(TIMBER, k, side), up=along)
        s, k = s + PITCH, k + 1


def front(house):
    """The strip of crossed laths over the gate, the frame behind it and the flights of the stairs behind that."""
    wide, k = HALF + 0.15, 0
    for layer, (rise, pitch, z) in enumerate(((2.0, 0.5, 3.74), (2.9, 1.0, 3.58))):
        way = -1 if layer else 1
        y = GATE - rise + 0.3
        while y < TOP - 0.3:
            ends = clipped(Vector((-way * wide, y, z)), Vector((way * wide, y + rise, z)), GATE, TOP - 0.1)
            lath(house, ends, (k, 3))
            y, k = y + pitch, k + 1
    for sx in (-1, 1):
        house.box((sx * 1.29 - 0.08, GATE - 0.1, 3.5), (sx * 1.29 + 0.08, TOP - 0.1, 3.66), STEEL, soft=True)
    y = GATE + STOREY
    while y < TOP:
        house.beam((-1.3, y, 3.42), (1.3, y, 3.42), 0.12, 0.2, STEEL)
        y += STOREY
    flights = 12
    rise = (DECK - 0.1) / flights
    for k in range(flights):
        way = 1 if k % 2 else -1
        # They stop short of the gate, which they would hang over, and every other one is a little narrower, so
        # that the sides of two that meet are not in one plane.
        house.beam((-way * 1.05, 0.1 + rise * k, 2.875), (way * 1.05, 0.1 + rise * (k + 1), 2.875), 0.65 - 0.02 * (k % 2), 0.1, STAIRS)


def rear_laths(house):
    """The back: two layers of laths crossing, the frame's posts up its edges and its rails across behind."""
    rise, k = 3.2, 0
    for layer, (way, out) in enumerate(((1, 0.08), (-1, -0.08))):
        y = 0.4 * layer - rise + 0.5
        while y < TOP - 0.3:
            ends = clipped(Vector((-way * (half(y) + 0.1), y, 0)), Vector((way * (half(y + rise) + 0.1), y + rise, 0)), 0.05, TOP - 0.1)
            lath(house, ends and [rear(at.x, at.y, out) for at in ends], (k, 5))
            y, k = y + 0.8, k + 1
    for sx in (-1, 1):
        house.beam(rear(sx * (half(-0.2) - 0.1), -0.2, -0.02), rear(sx * (half(TOP) - 0.1), TOP - 0.1, -0.02), 0.16, 0.16, STEEL, up=(0, 0, 1))
    y = STOREY
    while y < TOP - 1:
        house.beam(rear(-half(y) + 0.1, y, -0.22), rear(half(y) - 0.1, y, -0.22), 0.12, 0.2, STEEL)
        y += STOREY


def core(house, colour=INSIDE, top=GRATING, inset=0.15):
    """What is inside the laths, as one dark block from the stairs back, with the deck for its top."""
    start_at = (FRONT - 2.55) / COS
    rings = []
    for y in (-0.2, DECK):
        left, right = wall(-1), wall(1)
        rings.append([left(start_at, y, -inset), right(start_at, y, -inset),
                      right(reach(y) - 2 * inset, y, -inset), left(reach(y) - 2 * inset, y, -inset)])
    faces = [(rings[0], colour), (rings[1], top)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([rings[0][i], rings[0][j], rings[1][j], rings[1][i]], colour))
    house.solid(faces)


def gate(house):
    place = Place((0, 0, FRONT + 0.15), (1, 0, 0))
    outline = [(-1.45, -0.2), (-1.0, -0.2), (-1.0, GATE - 0.5), (1.0, GATE - 0.5), (1.0, -0.2), (1.45, -0.2), (1.45, GATE), (-1.45, GATE)]
    house.plate(place, outline, -0.65, 0.0, CONCRETE)


def windsock(house):
    foot = Vector((0.95, TOP + 0.45, 3.05))
    house.box((foot.x - 0.035, DECK - 0.1, foot.z - 0.035), (foot.x + 0.035, foot.y + 0.27, foot.z + 0.035), STEEL, soft=True)
    way = Vector((1.0, -0.14, -0.3)).normalized()
    across = way.cross(Y).normalized()
    upward = across.cross(way)
    rings = []
    for k in range(5):
        middle, radius = foot + way * (0.05 + 1.5 * k / 4), 0.24 - 0.15 * k / 4
        rings.append([middle + (across * math.cos(math.tau * i / 6) + upward * math.sin(math.tau * i / 6)) * radius for i in range(6)])
    for k, (one, two) in enumerate(zip(rings, rings[1:])):
        house.loft([one, two], WHITE if k % 2 else RED, 50)


start()
house = House()
core(house)
for side in (-1, 1):
    laths(house, side)
    at = wall(side)
    # The plinth the wall stands on, and the rail along the top of it that the deck's railing ends in.
    house.beam(at(BEHIND, -0.04, 0.1), at(reach(0), -0.04, 0.1), 0.5, 0.32, CONCRETE, soft=False)
    house.beam(at(0.1, TOP - 0.16, -0.05), at(reach(TOP) - 0.1, TOP - 0.16, -0.05), 0.12, 0.06, RAIL)
front(house)
rear_laths(house)
house.beam((-half(0) - 0.15, -0.05, BACK - 0.05), (half(0) + 0.15, -0.05, BACK - 0.05), 0.5, 0.3, CONCRETE, soft=False)
house.beam((-1.3, TOP - 0.16, 3.63), (1.3, TOP - 0.16, 3.63), 0.12, 0.06, RAIL)
house.beam(rear(-half(TOP) + 0.1, TOP - 0.16, -0.1), rear(half(TOP) - 0.1, TOP - 0.16, -0.1), 0.12, 0.06, RAIL)
gate(house)
# The step in the gate and the strip of steel with the name on its right post.
house.box((-1.0, -0.2, FRONT - 0.55), (1.0, 0.1, FRONT + 0.2), CONCRETE)
house.box((1.13, 0.95, FRONT + 0.15), (1.33, 3.75, FRONT + 0.175), PLAQUE)
windsock(house)
whole = house.node('lathtower')

# --- The far shape ---------------------------------------------------------------------------------------------------------
low = [Vector((-HALF, -0.2, FRONT)), Vector((HALF, -0.2, FRONT)), Vector((half(0) + 0.16, -0.2, BACK)), Vector((-half(0) - 0.16, -0.2, BACK))]
high = [Vector((-HALF, TOP, FRONT)), Vector((HALF, TOP, FRONT)), Vector((half(TOP) + 0.16, TOP, CREST)), Vector((-half(TOP) - 0.16, TOP, CREST))]
# Its top is in pieces, since what is seen from above is: the deck, the head of the stairs, and laths round a gap.
def across(z):
    """The two points on the top's long edges at `z`."""
    share = (FRONT - z) / (FRONT - CREST)
    return [high[0].lerp(high[3], share), high[1].lerp(high[2], share)]


tread = [Vector((x, TOP, z)) for x, z in ((-1.05, 3.2), (1.05, 3.2), (1.05, 2.55), (-1.05, 2.55))]
(left_a, right_a), (left_b, right_b) = across(3.2), across(2.55)
faces = [(low, TIMBER), ([left_b, right_b, high[2], high[3]], GRATING), (tread, STAIRS), ([high[0], high[1], right_a, left_a], TIMBER),
         ([tread[1], right_a, right_b, tread[2]], TIMBER), ([left_a, tread[0], tread[3], left_b], TIMBER)]
faces += [([low[i], low[(i + 1) % 4], high[(i + 1) % 4], high[i]], TIMBER) for i in range(4)]
house.solid(faces)
gate(house)
far = house.node('far')

# The laths stand so close that a full bake leaves their sides and all behind them black: from the track the
# tower is grey timber, not a dark slab, so the shade between them is held to a third.
bake_shade([whole], reach=0.6, darkest=0.68)
bake_shade([far], reach=1.5, darkest=0.6)
# Each side of the far shape is laths and what shows between them, the deck and the stairs from above: it takes one tone for each from the tower.
take_after(far, [whole])
for node in (whole, far):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('landmark', __file__)
