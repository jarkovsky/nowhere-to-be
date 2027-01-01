# The hut of the men who lash the containers. Photograph (Wikimedia Commons, kept while it was drawn in .probe/refs/goods):
# "hutbox2" (Site hut containers: steel cabins in two storeys on a building site in the snow), of which this is a short one.
#
# What was taken from it, in metres: a cabin 3 long, 2.44 deep and 2.6 high on timbers; posts at its corners and a rim round
# its foot and its roof of bent steel in a darker grey than its walls, which are of pale ribbed sheet; a white window with a grille of
# thin white bars before it; a white box for the cable on the wall with its red plug, and the cable down from it. Its door,
# which the photograph does not show, is a plain one of the same grey with a pane, a lamp over it and a step of grating.
#
# X to the right, Y up, Z out of the front (see kit/house): it stands on y = 0 about the middle of its floor.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, LAMP, PANES, House, rect, walls, window  # noqa: E402
from kit.quays import IRON  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WIDE, DEEP, FOOT, TOP = 3.0, 2.44, 0.2, 2.8
SHEET, RIB, FRAME = '#b9bdc0', '#a7acb0', '#6d767c'
WHITE, DOOR, TIMBER, RED = '#eceae4', '#8d989e', '#7a6248', '#b4402f'

sides = walls(WIDE, DEEP)
front, back, left, right = (sides[name] for name in ('front', 'back', 'left', 'right'))


def shell(house, fine):
    for x in (-1.1, 1.1):
        house.box((x - 0.15, 0.0, -DEEP / 2 - 0.05), (x + 0.15, FOOT, DEEP / 2 + 0.05), TIMBER)
    w, d = WIDE / 2, DEEP / 2
    for s in (-1, 1):
        for t in (-1, 1):
            a, b = sorted((s * (w + 0.02), s * (w - 0.14)))
            c, e = sorted((t * (d + 0.02), t * (d - 0.14)))
            house.box((a, FOOT + 0.02, c), (b, TOP - 0.02, e), FRAME)
    house.box((-w - 0.03, FOOT, -d - 0.03), (w + 0.03, FOOT + 0.14, d + 0.03), FRAME)
    house.box((-w - 0.04, TOP - 0.17, -d - 0.04), (w + 0.04, TOP, d + 0.04), FRAME)
    house.box((-w + 0.1, TOP - 0.02, -d + 0.1), (w - 0.1, TOP + 0.03, d - 0.1), RIB)


def near(house):
    shell(house, True)
    low, high = FOOT + 0.1, TOP - 0.1
    pane, bars = window(front, 0.55, 1.68, 0.95, 0.95, PANES[0], WHITE, border=0.07, wall=SHEET, deep=0.07)
    side, side_bars = window(right, 0.0, 1.68, 0.85, 0.85, PANES[1], WHITE, border=0.07, wall=SHEET, deep=0.07)
    for place, wide, holes in ((front, WIDE, [pane]), (back, WIDE, []), (left, DEEP, []), (right, DEEP, [side])):
        half = wide / 2 - 0.05
        house.slab_wall(place, [(low, -half, half), (high, -half, half)], holes, SHEET, 0.08)
    for bar in (bars, side_bars):
        bar(house)
    # Ribs in the sheet, as far as an opening lets them.
    def ribs(place, wide, count, clear):
        for k in range(count):
            u = -wide / 2 + 0.3 + (wide - 0.6) * k / (count - 1)
            for v0, v1 in ((FOOT + 0.14, TOP - 0.17),):
                spans = [(v0, v1)]
                for a, b, c, e in clear:
                    if a < u < b:
                        spans = [(p, q) for s, t in spans for p, q in ((s, min(t, c)), (max(s, e), t)) if q - p > 0.1]
                for p, q in spans:
                    house.bar(place(u, p, 0), place(u, q, 0), place.out, 0.07, 0.018, RIB)
    ribs(front, WIDE, 9, [(-1.2, -0.12, 0, 2.5), (-0.05, 1.15, 1.05, 2.3)])
    ribs(back, WIDE, 9, [])
    ribs(left, DEEP, 7, [])
    ribs(right, DEEP, 7, [(-0.6, 0.6, 1.1, 2.3)])
    # The grilles.
    for place, u, half in ((front, 0.55, 0.52), (right, 0.0, 0.47)):
        for k in range(5):
            x = u - half + 2 * half * k / 4
            house.bar(place(x, 1.13, 0.05), place(x, 2.22, 0.05), place.out, 0.02, 0.02, WHITE)
        for v in (1.15, 2.2):
            house.bar(place(u - half - 0.03, v, 0.03), place(u + half + 0.03, v, 0.03), place.out, 0.03, 0.03, WHITE)
    # The door with its pane, its handle and the lamp, and the step.
    house.box((-1.12, FOOT + 0.15, 0.0), (-0.2, 2.36, 0.035), FRAME, front)
    house.box((-1.06, FOOT + 0.18, 0.02), (-0.26, 2.3, 0.055), DOOR, front)
    house.box((-0.87, 1.5, 0.05), (-0.45, 2.05, 0.068), DARK, front)
    house.box((-0.36, 1.15, 0.05), (-0.3, 1.32, 0.11), IRON, front, soft=True)
    house.box((-0.76, 2.42, 0.0), (-0.56, 2.56, 0.12), IRON, front, soft=True)
    house.box((-0.74, 2.38, 0.02), (-0.58, 2.43, 0.11), LAMP, front)
    house.box((-1.15, 0.0, 0.06), (-0.17, 0.2, 0.55), IRON, front)
    house.box((-1.13, 0.19, 0.08), (-0.19, 0.215, 0.53), RIB, front)
    # The box for the cable, its plug and the cable down the wall.
    house.box((-0.9, 2.05, 0.0), (-0.66, 2.35, 0.13), WHITE, left, soft=True)
    house.box((-0.82, 1.94, 0.04), (-0.74, 2.06, 0.11), RED, left, soft=True)
    house.pipe([left(-0.78, 1.95, 0.07), left(-0.74, 1.2, 0.05), left(-0.8, 0.3, 0.06), left(-0.6, 0.03, 0.25)], 0.018, '#8f3a30', sides=3)


def far(house):
    # The game sets the panes of the near shape on it.
    shell(house, False)
    house.box((-WIDE / 2 + 0.03, FOOT + 0.1, -DEEP / 2), (WIDE / 2 - 0.03, TOP - 0.1, DEEP / 2), SHEET)
    house.box((-1.12, FOOT + 0.15, 0.0), (-0.2, 2.36, 0.05), DOOR, front)
    house.box((-1.15, 0.0, 0.02), (-0.17, 0.215, 0.55), IRON, front)


start()
drawn, plain = House(), House()
near(drawn)
far(plain)
hut = drawn.node('hut')
bake_shade([hut], reach=0.8, darkest=0.5)
darken_low(hut, 0.0, 0.6, 0.12)
distant = far_node(plain, 'far')
seen_as([distant], [hut])
for node in (hut, distant):
    for corner in node.data.attributes[SHADE].data:
        corner.value = max(corner.value, 0.3)
export('prop', __file__)
