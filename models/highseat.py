# The hunters' high seat at the edge of the deer's meadow: a box of weathered boards on four leaning poles, open above
# the boards all round to look out of, under a flat roof, with a ladder of round rungs up to its door.
#
# Traced from a hunting stand near Holzhausen in Thuringia (a photograph on Wikimedia Commons, from three quarters
# in front). What was measured from it, the rungs of its ladder being 0.3 m apart:
#   the floor     3.7 m up, the box on it 1.5 m square
#   the boards    upright, 0.13 m wide, 0.95 m high with a rail on their heads; at the front only to the left of the door
#   the posts     sawn, 0.09 m, up to the roof 2 m over the floor; a loose rail across the door at the height of the boards
#   the roof      a low pyramid of dark felt on pale board, standing out 0.25 m
#   the legs      poles of 0.15 m, standing out 0.35 m further at the ground than under the floor, a cross between them on
#                 each side but the front
#   the ladder    12 round rungs 0.75 m wide on two poles, its foot 1.3 m in front of the floor; a pole along the ground
#                 from it to the legs
# Inside a board to sit on and another to lean on, which the photograph shows through the door.
#
#   highseat      all of it
#   far           the same with fewer sides and rungs
#
# Its origin is on the ground under the middle of the box, its ladder towards +Z.
#
# Blender -b --factory-startup -P models/highseat.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.forest import log as peeled  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.valley import edges, planked  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

POLES, END = ['#8f8779', '#9a9182', '#857d70'], '#b5a88f'
BOARDS, HEADS, INSIDE = ['#9a938a', '#a69c90', '#8f877d', '#ab9c88'], '#a89a84', '#a98b5f'
SAWN, PALE = '#a5957a', '#c19a5f'
FELT, FELT_EDGE = '#4b4a49', '#3b3a39'

FLOOR, HALF, RAIL, EAVE, PEAK = 3.7, 0.75, 4.66, 5.72, 5.98
OUT = 1.08             # the legs' feet from the middle
ROOF = 1.02
DOOR = (-0.2, 0.66)    # from the boards beside it to the right-hand post
FOOT = 2.05            # the ladder's foot


def log(house, a, b, radius, *salt, **how):
    peeled(house, a, b, radius, POLES, END, *salt, **how)


def leg(sx, sz, h):
    k = h / (FLOOR - 0.12)
    return Vector((sx * (OUT + (0.68 - OUT) * k), h, sz * (OUT + (0.68 - OUT) * k)))


def rung(h, off):
    """A place on the ladder `h` up, `off` from its middle."""
    return Vector((-0.1 + off, h, FOOT + (HALF + 0.1 - FOOT) * h / FLOOR))


start()
house = House()

# --- The legs, their crosses, and the beams the box stands on.
for sx in (-1, 1):
    for sz in (-1, 1):
        log(house, leg(sx, sz, -0.3), leg(sx, sz, FLOOR - 0.1), 0.08, sx, sz, thin=0.85)
SIDES = [((-1, -1), (1, -1), (0, 0, -1)), ((1, -1), (1, 1), (1, 0, 0)), ((-1, 1), (-1, -1), (-1, 0, 0))]
for k, (a, b, out) in enumerate(SIDES):
    out = Vector(out)
    log(house, leg(*a, 0.35) + out * 0.11, leg(*b, FLOOR - 0.35) + out * 0.11, 0.05, k, 2, sides=6)
    log(house, leg(*b, 0.35) - out * 0.1, leg(*a, FLOOR - 0.35) - out * 0.1, 0.05, k, 3, sides=6)
for sx in (-1, 1):
    log(house, (sx * 0.68, FLOOR - 0.15, -HALF - 0.12), (sx * 0.68, FLOOR - 0.15, HALF + 0.16), 0.07, sx, 4)
house.deck((-HALF + 0.01, FLOOR, -HALF + 0.01), (HALF - 0.01, FLOOR, HALF + 0.06), [PALE, toned(PALE, 1.08), toned(PALE, 0.9)], 9, thick=0.08)

# --- The box: posts, the boards round it with a rail on their heads, the bench and the board to lean on.
for sx in (-1, 1):
    for sz in (-1, 1):
        house.box((sx * 0.7 - 0.045, FLOOR - 0.02, sz * 0.7 - 0.045), (sx * 0.7 + 0.045, EAVE + 0.02, sz * 0.7 + 0.045), toned(SAWN, 0.96 + 0.05 * sx))
house.box((DOOR[0] - 0.07, FLOOR - 0.02, 0.66), (DOOR[0], EAVE + 0.02, 0.74), SAWN)
WALLS = [(Place((0, 0, -HALF), (-1, 0, 0)), HALF + 0.03), (Place((HALF, 0, 0), (0, 0, -1)), HALF), (Place((-HALF, 0, 0), (0, 0, 1)), HALF)]
for k, (place, half) in enumerate(WALLS):
    planked(house, place, edges(-half, half, 0.14, k), FLOOR - 0.06, lambda u: RAIL, BOARDS, 0.022, 0.01, k, INSIDE, HEADS)
    house.box((-half, RAIL - 0.005 + 0.007 * k, -0.1), (half, RAIL + 0.03 + 0.009 * k, 0.05), SAWN, place=place)
planked(house, Place((0, 0, HALF), (1, 0, 0)), edges(-HALF, DOOR[0], 0.14, 5), FLOOR - 0.06, lambda u: RAIL, BOARDS, 0.022, 0.01, 5, INSIDE, HEADS)
house.box((DOOR[0] - 0.02, RAIL - 0.03, 0.7), (DOOR[1], RAIL + 0.07, 0.735), PALE)
house.box((-0.68, FLOOR + 0.42, -0.45), (0.68, FLOOR + 0.46, -0.1), PALE)
house.box((-0.655, FLOOR - 0.01, -0.3), (-0.6, FLOOR + 0.43, -0.25), SAWN)
house.box((0.6, FLOOR - 0.01, -0.3), (0.655, FLOOR + 0.43, -0.25), SAWN)

# --- The roof: a frame on the posts, pale board under it and felt over it.
for s in (-1, 1):
    house.box((-0.85, EAVE, s * 0.7 - 0.035), (0.85, EAVE + 0.1, s * 0.7 + 0.035), toned(PALE, 1.05))
    house.box((s * 0.7 - 0.035, EAVE + 0.003, -0.664), (s * 0.7 + 0.035, EAVE + 0.097, 0.664), toned(PALE, 0.95))


def roof(house, felt, edge, under):
    top = Vector((0, PEAK, 0))
    rim = [Vector((x * ROOF, EAVE + 0.13, z * ROOF)) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    low = [v - Vector((0, 0.045, 0)) for v in rim]
    house.solid([([rim[i], rim[(i + 1) % 4], top], toned(felt, 1 + 0.06 * (i % 2))) for i in range(4)]
                + [([low[i], low[(i + 1) % 4], rim[(i + 1) % 4], rim[i]], edge) for i in range(4)] + [(list(reversed(low)), under)])


roof(house, FELT, FELT_EDGE, PALE)

# --- The ladder, and the pole along the ground that keeps its foot where it is.
for s in (-1, 1):
    log(house, rung(-0.2, s * 0.28), rung(FLOOR - 0.06, s * 0.28), 0.055, s, 6)
for k in range(12):
    h = 0.3 + k * 0.298
    at = Vector((0, 0.03, 0.085))
    log(house, rung(h, -0.42) + at, rung(h, 0.42) + at, 0.048, k, 7, sides=6, thin=1)
log(house, (0.2, 0.16, FOOT - 0.1), (0.2, 0.16, 0.9), 0.05, 8)
log(house, (-1.3, 0.14, 1.02), (1.3, 0.14, 1.02), 0.055, 9)

body = house.node('body')
bake_shade([body], reach=0.8, darkest=0.55)

# --- From far off.
simple = House()
for sx in (-1, 1):
    for sz in (-1, 1):
        simple.beam(leg(sx, sz, -0.2), leg(sx, sz, FLOOR - 0.1), 0.13, 0.13, POLES[0], up=(0, 0, 1), soft=False)
        simple.box((sx * 0.7 - 0.045, RAIL, sz * 0.7 - 0.045), (sx * 0.7 + 0.045, EAVE + 0.1, sz * 0.7 + 0.045), SAWN)
for a, b, out in SIDES:
    out = Vector(out)
    simple.beam(leg(*a, 0.35) + out * 0.11, leg(*b, FLOOR - 0.35) + out * 0.11, 0.09, 0.09, POLES[1], soft=False)
    simple.beam(leg(*b, 0.35) - out * 0.1, leg(*a, FLOOR - 0.35) - out * 0.1, 0.09, 0.09, POLES[1], soft=False)
simple.box((-HALF + 0.01, FLOOR - 0.08, -HALF + 0.01), (HALF - 0.01, FLOOR, HALF + 0.06), PALE)
for sx in (-1, 1):
    simple.box((sx * 0.68 - 0.06, FLOOR - 0.21, -HALF - 0.12), (sx * 0.68 + 0.06, FLOOR - 0.07, HALF + 0.16), POLES[0])
simple.box((DOOR[0], RAIL - 0.03, 0.7), (DOOR[1], RAIL + 0.07, 0.735), PALE)
for k, (x0, x1, z0, z1) in enumerate(((-HALF, HALF, -HALF - 0.03, -HALF + 0.03), (HALF - 0.03, HALF + 0.03, -HALF, HALF), (-HALF - 0.03, -HALF + 0.03, -HALF, HALF),
                         (-HALF, DOOR[0], HALF - 0.03, HALF + 0.03))):
    simple.box((x0, FLOOR - 0.06 - 0.006 * k, z0), (x1, RAIL + 0.02 + 0.009 * k, z1), BOARDS[0])
simple.box((-0.68, FLOOR + 0.42, -0.45), (0.68, FLOOR + 0.46, -0.1), PALE)
roof(simple, FELT, FELT_EDGE, PALE)
for s in (-1, 1):
    simple.beam(rung(0, s * 0.28), rung(FLOOR - 0.06, s * 0.28), 0.1, 0.1, POLES[0], up=(0, 0, 1), soft=False)
for k in range(6):
    h = 0.45 + k * 0.596
    simple.beam(rung(h, -0.42), rung(h, 0.42), 0.09, 0.14, POLES[1], soft=False)
far = far_node(simple, 'far')
seen_as([far], [body])
export('prop', __file__)
