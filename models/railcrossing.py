# The warning signal of a Czech level crossing with its half barrier, of the type of 1971.
#
# Traced from these photographs:
# commons.wikimedia.org/wiki/File:Výstražník_typu_AŽD_71_ve_Františkovo_Lázních.jpg and File:Postupice,_level_crossing.jpg:
#   one grey steel mast in a black cast foot carries everything: at knee height the cabinet with the barrier's works,
#   on the side away from the road; before it the crooked casting the arm grows out of, with a block of iron as its
#   counterweight; over that the black board with two red lamps in deep hoods side by side and the white one below
#   between them, under it the white plate with POZOR VLAK in red, and above it the cross
# .../File:Uhlířské_Janovice,_Sázavská,_přejezd.jpg:
#   the same signal close to, by itself: the cross of two white boards edged in red, 1.2 m long, on a grey plate; the
#   louvres in the board beside the white lamp; the bracket that holds it forward of the mast; the concrete block
# .../File:Zvoleněves,_přejezd.jpg:
#   the arm: a box of sheet that tapers to its tip, red and white by turns, a round reflector on each length, and a
#   second bar along its first third, held off it by spacers
#
#   signal   all that stands still; its lamps look out of the front, and the road is to the left
#   arm      the barrier, 5.28 m from its pivot at the origin to its tip, lying down along -X
#   red      one red lamp's lens, and
#   white    the white one's; white both, for the game gives each its colour and lights it
#
# The pivot is at (-0.12, 1.36, 0.2), the red lenses at (-/+0.15, 2.47, 0.31) and the white one at (0, 2.24, 0.31).
#
# X is to the right as one looks at the front, Y up, Z out of the front (see kit/house).
#
# Blender -b --factory-startup -P models/railcrossing.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

GREY, PALE, CAST, BLACK, INNER = '#8f9a97', '#a3ada9', '#3b3d3b', '#232625', '#151716'
RED, WHITE, CONCRETE, GALVANISED = '#c42f27', '#eceae2', '#a39f94', '#7f8a87'
FRONT = Place((0, 0, 0), (1, 0, 0))

#: The letters of the plate, each the strokes of it on a field one wide and one high.
LETTERS = {
    'P': [(0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, 0.5), (1, 0.5, 0, 0.5)],
    'O': [(0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, 0), (1, 0, 0, 0)],
    'Z': [(0, 1, 1, 1), (1, 1, 0, 0), (0, 0, 1, 0)],
    'R': [(0, 0, 0, 1), (0, 1, 1, 1), (1, 1, 1, 0.5), (1, 0.5, 0, 0.5), (0.35, 0.5, 1, 0)],
    'V': [(0, 1, 0.5, 0), (0.5, 0, 1, 1)],
    'L': [(0, 1, 0, 0), (0, 0, 1, 0)],
    'A': [(0, 0, 0.5, 1), (0.5, 1, 1, 0), (0.2, 0.35, 0.8, 0.35)],
    'K': [(0, 0, 0, 1), (0, 0.45, 1, 1), (0.25, 0.6, 1, 0)],
}


def circle(x, y, z, radius, sides=12, turn=0.0):
    return [Vector((x + radius * math.cos(a), y + radius * math.sin(a), z)) for a in (2 * math.pi * (i + turn) / sides for i in range(sides))]


def words(house, text, x, y, z, high, pitch):
    """Red letters on a plate, `high` and a little narrower, from `x` on, each stroke a bar."""
    for k, letter in enumerate(text):
        for u0, v0, u1, v1 in LETTERS.get(letter, ()):
            a, b = (Vector((x + k * pitch + u * high * 0.58, y + v * high, 0)) for u, v in ((u0, v0), (u1, v1)))
            house.bar(a + Vector((0, 0, z)), b + Vector((0, 0, z)), (0, 0, 1), high * 0.27, 0.006, RED)


def hood(house, x, y, z, radius, deep):
    """The visor over a lamp: a shell round the upper half of it, deep at its top and run out to nothing at its
    sides, so that the whole of the glass is seen from the road."""
    turns = [math.pi * i / 8 for i in range(9)]
    for t0, t1 in zip(turns, turns[1:]):
        ring = []
        for t, r in ((t0, radius), (t1, radius), (t1, radius + 0.012), (t0, radius + 0.012)):
            ring.append((x + r * math.cos(t), y + r * math.sin(t), math.sin(t)))
        house.loft([[(px, py, z) for px, py, _ in ring], [(px, py, z + 0.015 + deep * max(0.0, s)) for px, py, s in ring]], [INNER, BLACK, BLACK, BLACK])


start()

# --- What stands still ------------------------------------------------------------------------------
house = House()
house.box((-0.34, -0.6, -0.3), (0.34, 0.07, 0.3), CONCRETE, bevel=0.03)
# The cast foot, wider below, with its bolted lid in front.
house.loft([[(x * w, y, z * d) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for y, w, d in ((0.06, 0.2, 0.19), (0.1, 0.2, 0.19), (0.14, 0.15, 0.15), (0.5, 0.14, 0.14), (0.56, 0.1, 0.1))], CAST)
house.box((-0.1, 0.2, 0.13), (0.1, 0.46, 0.165), toned(CAST, 1.25))
house.lathe((0, 0, 0), [(0.075, 0.54), (0.075, 2.72), (0.06, 2.74)], GREY, 10, 40)
# The cabinet with the works, on two straps round the mast, and its roof, door and lock.
house.box((0.1, 0.86, -0.22), (0.62, 1.5, 0.15), GREY, bevel=0.0)
house.box((0.07, 1.5, -0.25), (0.65, 1.535, 0.18), PALE, bevel=0.015)
house.box((0.17, 0.92, 0.148), (0.58, 1.45, 0.17), PALE)
house.box((0.52, 1.16, 0.168), (0.55, 1.26, 0.19), CAST)
house.box((0.3, 0.72, -0.1), (0.48, 0.87, 0.06), CAST)
for y in (0.98, 1.4):
    house.box((-0.1, y - 0.03, -0.1), (0.12, y + 0.03, 0.1), GALVANISED)
# The bearing the arm turns in.
house.loft([circle(-0.12, 1.36, 0.05, 0.1), circle(-0.12, 1.36, 0.13, 0.1)], GALVANISED, 50)
# The bracket, and the black board with its lamps, held forward of the mast.
house.pipe([(0, 1.8, 0.02), (0, 1.8, 0.15), (0, 2.1, 0.15)], 0.035, GALVANISED, 6)
for y in (2.2, 2.62):
    house.box((-0.05, y - 0.025, 0.05), (0.05, y + 0.025, 0.2), GALVANISED)
house.box((-0.31, 2.06, 0.19), (0.31, 2.66, 0.25), BLACK)
house.box((-0.325, 2.045, 0.17), (0.325, 2.675, 0.2), GREY)
for x, y, r in ((-0.15, 2.47, 0.13), (0.15, 2.47, 0.13), (0, 2.24, 0.12)):
    house.loft([circle(x, y, 0.245, r), circle(x, y, 0.3, r)], BLACK, 50, ends=INNER)
    hood(house, x, y, 0.29, r, 0.15)
for side in (-1, 1):
    for k in range(3):
        y = 2.27 - k * 0.045
        house.box((side * 0.225 - 0.05, y - 0.01, 0.245), (side * 0.225 + 0.05, y + 0.01, 0.262), toned(BLACK, 1.5))
# The plate, and its words.
house.box((-0.305, 1.925, 0.2), (0.305, 2.045, 0.225), RED)
house.box((-0.292, 1.938, 0.22), (0.292, 2.032, 0.233), WHITE)
words(house, 'POZOR VLAK', -0.258, 1.955, 0.232, 0.06, 0.0535)
# The cross on its grey plate.
house.box((-0.17, 2.6, 0.14), (0.17, 3.0, 0.165), GREY)
MIDDLE = Vector((0, 2.95, 0))
for k, tilt in enumerate((0.47, -0.47)):
    along, aside = Vector((math.cos(tilt), math.sin(tilt), 0)), Vector((-math.sin(tilt), math.cos(tilt), 0))
    for half, wide, low, high, tone in ((0.6, 0.075, 0.165, 0.185, RED), (0.55, 0.043, 0.18, 0.196, WHITE)):
        point = 0.04 if tone == RED else 0.02
        ring = [MIDDLE + along * u + aside * v for u, v in ((-half, -wide + point), (-half, wide - point), (-half + point, wide), (half - point, wide), (half, wide - point), (half, -wide + point), (half - point, -wide), (-half + point, -wide))]
        lift = Vector((0, 0, k * 0.022))
        house.loft([[p + lift + Vector((0, 0, z)) for p in reversed(ring)] for z in (low, high)], tone)
signal = house.node('signal')

# --- The barrier ------------------------------------------------------------------------------------
TIP, ROOT, DROP = -5.28, -0.42, -0.26
house = House()
# The casting: from its counterweight past the pivot and down in a bow to the root of the arm.
spine = [(0.36, 0.06, 0.06), (0.16, 0.05, 0.075), (0.0, 0.0, 0.105), (-0.15, -0.1, 0.085), (-0.27, -0.22, 0.08), (-0.42, DROP, 0.085), (-0.62, DROP, 0.07)]
rings = []
for k, (x, y, half) in enumerate(spine):
    a, b = spine[max(0, k - 1)], spine[min(len(spine) - 1, k + 1)]
    run = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized()
    aside = Vector((-run.y, run.x, 0)) * half
    at = Vector((x, y, 0))
    rings.append([at + aside + Vector((0, 0, 0.035)), at - aside + Vector((0, 0, 0.035)), at - aside - Vector((0, 0, 0.035)), at + aside - Vector((0, 0, 0.035))])
house.loft(rings, PALE)
house.box((0.3, -0.12, -0.05), (0.52, 0.2, 0.09), PALE, bevel=0.02)
house.loft([circle(0, 0, -0.07, 0.06, 8), circle(0, 0, 0.065, 0.06, 8)], CAST, 50)
# The arm: nine lengths, each a little slimmer than the last.
LENGTHS = 9
for k in range(LENGTHS):
    x0, x1 = (ROOT - 0.06 + (TIP - ROOT + 0.06) * (k + t) / LENGTHS for t in (0, 1))
    h0, h1 = (0.085 - 0.045 * (k + t) / LENGTHS for t in (0, 1))
    tone = WHITE if k % 2 else RED
    house.loft([[(x, DROP + y * h, z * 0.028) for y, z in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for x, h in ((x0, h0), (x1, h1))], tone)
    middle = (x0 + x1) / 2
    house.loft([circle(middle, DROP, 0.026, 0.036, 8), circle(middle, DROP, 0.036, 0.03, 8)], toned(RED, 1.2) if k % 2 == 0 else '#d8d4c6', 50)
# The second bar along its first third, and what holds it off.
house.beam((-0.2, -0.045, -0.005), (-2.2, DROP + 0.11, -0.005), 0.035, 0.05, WHITE, soft=False)
for x in (-0.95, -1.5):
    y = -0.045 + (DROP + 0.155) * (x + 0.2) / -2.0
    house.beam((x, DROP + 0.06, -0.005), (x, y, -0.005), 0.03, 0.03, GALVANISED, up=(1, 0, 0), soft=False)
arm = house.node('arm')

# --- The lenses -------------------------------------------------------------------------------------
for name, radius in (('red', 0.116), ('white', 0.106)):
    house = House()
    house.loft([circle(0, 0, -0.02, radius), circle(0, 0, 0.006, radius), circle(0, 0, 0.022, radius * 0.6)], '#ffffff', 60)
    house.node(name)

bake_shade([signal], reach=0.5, darkest=0.55)
bake_shade([arm], reach=0.3, darkest=0.7)

# --- From far off -----------------------------------------------------------------------------------
simple = House()
simple.box((-0.34, -0.6, -0.3), (0.34, 0.07, 0.3), CONCRETE)
simple.box((-0.15, 0.07, -0.15), (0.15, 0.55, 0.16), CAST)
simple.box((-0.07, 0.5, -0.07), (0.07, 2.7, 0.07), GREY)
simple.box((0.1, 0.8, -0.22), (0.62, 1.52, 0.17), GREY)
simple.box((-0.31, 1.93, 0.17), (0.31, 2.05, 0.23), WHITE)
simple.box((-0.31, 2.05, 0.17), (0.31, 2.66, 0.34), BLACK)
simple.box((-0.17, 2.66, 0.13), (0.17, 2.95, 0.165), GREY)
for tilt in (0.47, -0.47):
    along = Vector((math.cos(tilt), math.sin(tilt), 0)) * 0.58
    simple.beam(MIDDLE - along + Vector((0, 0, 0.18)), MIDDLE + along + Vector((0, 0, 0.18)), 0.03, 0.14, WHITE, up=(0, 1, 0), soft=False)
far = far_node(simple, 'far.signal')
seen_as([far], [signal])
export('prop', __file__)
