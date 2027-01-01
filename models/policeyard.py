# What stands about the new town's police station (models/policestation.py), to either side of it and round its yard.
#
# The garage is behind a wall of grey corrugated sheet, as the one beside the house in "Munster (Örtze) - Polizeikommissariat, neu.jpg"
# on Wikimedia Commons, and the two white flagpoles on that lawn are the one here; the doors in the grey wall, the brick wall round
# the bins and the fence are as at any such yard, drawn by the rule: a fence of steel mats, its wires a hand apart, 2 m high.
#
# X to the right, Y up, Z out of the front (see kit/house). `garage` and `bins` are set down with the house, about its own origin;
# the others stand about theirs, at the ground.
#
#   garage   the garage, 15.5 m long, and the wall left of it      bins   the wall round the bins right of the house
#   mat      a length of the fence, 2.4 m from post to post along +X, with the first of the two
#   gate     the sliding gate, 9 m along +X, run back along the fence
#   flag     the pole with a flag hanging from it
#
# Blender -b --factory-startup -P models/policeyard.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.firehouse.craft import Craft  # noqa: E402
from kit.house import DARK, LAMP, PANES, Place, toned  # noqa: E402
from kit.quays import apart, bricks, corrugated  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

BRICK, TONES = '#85604f', ['#79534a', '#946c58', '#735350', '#997360', '#7d5647']
SILL, ZINC, BLUE, WHITE, CONCRETE, DARKMETAL = '#b4b2aa', '#a3aaad', '#2c4fa3', '#eeede7', '#b9b6ac', '#3d4247'
SHEET, DOORS, FENCE = '#b3b8b7', '#8e959a', '#4c6a5a'
#: The two ends of the house between them.
LEFT, RIGHT = -8.5, 21.5
start()


# --- The garage and the wall left of it -------------------------------------------------------------------------------------------------

GARAGE = (-24.0, LEFT + 0.02, -11.0, -0.45, 3.55)
GATES = (-21.9, -18.3, -14.7)


def garage(house, fine=True):
    x0, x1, z0, z1, top = GARAGE
    yard = Place((0, 0, z1), (1, 0, 0))
    house.box((x0 + 0.03, -0.2, z0 + 0.03), (x1, top - 0.02, z1 - 0.07), toned(SHEET, 0.9))
    spans = [(x0, GATES[0] - 1.55), (GATES[0] + 1.55, GATES[1] - 1.55), (GATES[1] + 1.55, GATES[2] - 1.55), (GATES[2] + 1.55, x1 - 1.7), (x1 - 0.55, x1)]
    if fine:
        for a, b in spans:
            corrugated(house, yard, (a, b), 0.0, top - 0.1, SHEET, max(2, round((b - a) / 0.55)))
        corrugated(house, yard, (GATES[0] - 1.55, GATES[2] + 1.55), 2.72, top - 0.11, SHEET, 16, 0.049)
        corrugated(house, yard, (x1 - 1.7, x1 - 0.55), 2.2, top - 0.12, SHEET, 4, 0.048)
        for k, u in enumerate(GATES):
            # A door of four panels in a frame, each with a fold across it, and a strip of lights in the second from the top.
            house.frame(yard, u - 1.56, 0.0, u + 1.56, 2.74, 0.1, -0.05, 0.1, DARKMETAL)
            for r in range(4):
                v0, v1 = 0.07 + 0.645 * r, 0.06 + 0.645 * (r + 1)
                house.box((u - 1.47, v0, -0.08), (u + 1.47, v1 - 0.02, 0.0 + 0.003 * (r % 2)), toned(DOORS, 1.0 + 0.04 * (r % 2)), yard)
                if r == 2:
                    for n in range(4):
                        house.box((u - 1.3 + 0.68 * n, v0 + 0.16, -0.02), (u - 0.75 + 0.68 * n, v1 - 0.18, 0.02), PANES[2] if k == 1 else DARK, yard)
                else:
                    house.box((u - 1.4, v0 + 0.3, -0.02), (u + 1.4, v0 + 0.33, 0.018), toned(DOORS, 0.8), yard)
            house.box((u - 0.2, 3.0, 0.0), (u + 0.2, 3.14, 0.16), DARKMETAL, yard)
            house.box((u - 0.17, 2.985, 0.05), (u + 0.17, 3.01, 0.14), LAMP, yard)
        u = x1 - 1.12
        house.frame(yard, u - 0.58, 0.0, u + 0.58, 2.22, 0.08, -0.05, 0.09, DARKMETAL)
        house.box((u - 0.5, 0.03, -0.08), (u + 0.5, 2.15, 0.02), BLUE, yard)
        house.box((u + 0.34, 0.98, 0.0), (u + 0.42, 1.14, 0.07), SILL, yard, soft=True)
    else:
        house.box((x0, 0.0, -0.1), (x1, top - 0.1, 0.03), SHEET, yard)
        for u in GATES:
            house.box((u - 1.5, 0.0, -0.05), (u + 1.5, 2.7, 0.08), DOORS, yard)
        house.box((x1 - 1.68, 0.0, -0.05), (x1 - 0.57, 2.2, 0.075), BLUE, yard)
    # A flat roof in its capping, with the gear of the workshop on it.
    house.box((x0 - 0.08, top - 0.13, z0 - 0.08), (x1 - 0.01, top + 0.1, z1 + 0.13), DARKMETAL)
    house.box((x0 + 0.1, top, z0 + 0.1), (x1 - 0.02, top + 0.115, z1 - 0.06), '#8f928d')
    house.box((-17.6, top, -7.4), (-15.6, top + 0.95, -6.2), ZINC)
    for x in (-20.6, -12.2):
        house.lathe((x, top, -5.4), [(0.28, 0.0), (0.28, 0.45), (0.42, 0.5), (0.42, 0.72), (0.0, 0.9)], ZINC, sides=8 if fine else 4, crease=50)
    # The wall beside it, and a container behind it.
    for place, a, b in ((Place((0, 0, -0.25), (1, 0, 0)), -30.0, x0), (Place((-29.94, 0, 0), (0, 0, 1)), -15.1, -0.25)):
        if fine:
            corrugated(house, place, (a, b), 0.0, 2.25, SHEET, round((b - a) / (0.55 if b > -1 and a < -20 else 1.2)))
        else:
            house.box((a, 0.0, -0.06), (b, 2.25, 0.03), SHEET, place)
        house.box((a - 0.0, 2.22, -0.09), (b, 2.31, 0.085), DARKMETAL, place)
    container(house, -27.0, -4.0, '#4f6b74', fine)


def container(house, x, z, colour, fine=True):
    """A bin on wheels for a whole house, its lid in two leaves."""
    ring = lambda y, w, d: [Vector((x + a * w, y, z + b * d)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]  # noqa: E731
    house.loft([ring(0.18 if fine else 0.0, 0.6, 0.4), ring(1.1, 0.68, 0.54)], colour)
    house.loft([ring(1.1, 0.71, 0.57), ring(1.17, 0.71, 0.57), ring(1.3, 0.6, 0.3)], toned(colour, 1.18))
    if fine:
        for a in (-0.72, 0.72):
            house.box((x + a - 0.05, 0.95, z - 0.1), (x + a + 0.05, 1.03, z + 0.1), DARKMETAL)
        for a in (-0.45, 0.45):
            for b in (-0.28, 0.28):
                house.box((x + a - 0.05, 0.0, z + b - 0.09), (x + a + 0.05, 0.19, z + b + 0.09), '#33383a')


# --- The wall round the bins right of it ---------------------------------------------------------------------------------------------------

def bins(house, fine=True):
    face = Place((0, 0, -0.25), (1, 0, 0))
    side = Place((29.96, 0, 0), (0, 0, -1))
    for place, a, b, salt in ((face, RIGHT, 29.96, 1), (side, 0.25, 15.1, 2)):
        house.box((a, -0.2, -0.24), (b, 1.75, 0.0), BRICK, place)
        house.box((a - 0.0, 1.75, -0.29), (b + 0.04, 1.84, 0.05), CONCRETE, place)
        if fine:
            bricks(house, place, 4, (a, 0.1, b - 0.2, 1.75), [], TONES, salt=salt + 20)
    for k, x in enumerate((23.2, 25.0, 26.8)):
        container(house, x, -1.5, ('#4f6b74', '#55743f', '#3f6ea8')[k], fine)
    # The plant that cools the rooms of the computers, on its foot of concrete.
    house.box((22.4, -0.1, -9.2), (25.8, 0.15, -7.2), CONCRETE)
    house.box((22.6, 0.15, -9.0), (25.6, 1.45, -7.4), SHEET)
    for x in (23.35, 24.85):
        rim = [(0.5, 0.0), (0.5, 0.08), (0.42, 0.08), (0.42, 0.03), (0.0, 0.03)] if fine else [(0.5, -0.05), (0.5, 0.08), (0.0, 0.08)]
        house.lathe((x, 1.45, -8.2), rim, DARKMETAL, sides=10 if fine else 6, crease=40)
    if fine:
        for k in range(5):
            house.box((22.7, 0.35 + 0.2 * k, -7.42), (25.5, 0.45 + 0.2 * k, -7.37), toned(SHEET, 0.75))


# --- The fence -----------------------------------------------------------------------------------------------------------------------------

def posted(house, x):
    house.box((x - 0.03, -0.1, -0.03), (x + 0.03, 2.06, 0.03), FENCE)


#: How long the wires of a mat are: as far as into the next one's post, where they stand 2.41 m apart.
WIRES = 2.395


def mat(house, fine=True):
    """A mat of wires between two posts: pairs of stout ones along it and thin ones up it."""
    posted(house, 0.0)
    for y in (0.12, 0.72, 1.32, 1.92) if fine else (0.12, 1.92):
        house.bar((0.0, y, 0.0), (WIRES, y, 0.0), (0, 0, 1), 0.03, 0.022, FENCE)
    for k in range(1, 9) if fine else range(2, 9, 3):
        house.bar((WIRES * k / 9, 0.06, -0.004), (WIRES * k / 9, 2.0, -0.004), (0, 0, -1), 0.018 if fine else 0.03, 0.014, toned(FENCE, 1.15))


def gate(house, fine=True):
    for y in (0.16, 1.94):
        house.box((0.0, y - 0.05, -0.04), (9.0, y + 0.05, 0.04), FENCE)
    for x in (0.0, 3.0, 6.0, 9.0):
        house.box((x - 0.04, 0.12, -0.035), (x + 0.04, 1.98, 0.035), FENCE)
    for k in range(2, 48, 2) if fine else range(3, 48, 5):
        if k % 16:
            house.bar((9.0 * k / 48, 0.16, 0.006), (9.0 * k / 48, 1.94, 0.006), (0, 0, 1), 0.03, 0.02, toned(FENCE, 1.1))
    for x in (0.9, 8.1):
        house.box((x - 0.12, 0.0, -0.06), (x + 0.12, 0.13, 0.06), DARKMETAL)
    # The post it runs in, with its motor and its lamp.
    house.box((9.05, -0.1, -0.16), (9.3, 1.1, 0.16), toned(SHEET, 0.9))
    if fine:
        house.box((9.1, 1.1, -0.07), (9.24, 1.22, 0.07), '#d98a35')


def flag(house, fine=True):
    sides = 8 if fine else 4
    house.lathe((0, 0, 0), [(0.3, -0.1), (0.28, 0.07), (0.0, 0.07)], CONCRETE, sides, 50)
    house.lathe((0, 0, 0), [(0.085, 0.05), (0.07, 4.5), (0.045, 9.0), (0.1, 9.05), (0.1, 9.14), (0.0, 9.2)], WHITE, sides, 50)
    # It hangs in still air: folds that fall from its upper corner, white over red with a wedge of blue, drawn together.
    top, low = 8.85, 6.75
    steps = 7 if fine else 2
    across = [(0.06 + 0.62 * k / steps, 0.13 * math.sin(k * 2.1) * (0.4 + 0.6 * k / steps) if fine else 0.0) for k in range(steps + 1)]
    for name, v0, v1, colour in (('upper', 0.5, 1.0, WHITE), ('lower', 0.0, 0.5, '#b8433a')):
        rings = []
        for k, (x, z) in enumerate(across):
            drop = 0.55 * (k / steps) ** 0.8
            y0, y1 = low + (top - low) * v0 - drop * 0.8, low + (top - low) * v1 - drop
            rings.append([Vector((x, y, z + d)) for y, d in ((y0, -0.014), (y1, -0.014), (y1, 0.014), (y0, 0.014))])
        house.loft(rings, colour, 60)
    if fine:
        for side in (-1, 1):
            house.loft([[Vector((x, y, across[0][1] + side * d)) for x, y in ((0.055, low + 0.12), (0.17, low + 1.02), (0.055, top - 0.1))] for d in (0.0, 0.03)], BLUE)


def made(name, draw, at=0.0, low=(0.0, 1.2, 0.12), reach=0.9):
    near, far = Craft(), Craft()
    draw(near)
    draw(far, False)
    for house in (near, far):
        apart(house)
    whole = near.node(name)
    plain = far_node(far, 'far.' + name)
    bake_shade([whole], reach=reach, darkest=0.5)
    darken_low(whole, *low)
    seen_as([plain], [whole])
    for each in (whole, plain):
        for corner in each.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.32)


made('garage', garage)
made('bins', bins)
made('mat', mat, reach=0.3)
made('gate', gate, reach=0.3)
made('flag', flag, reach=0.3)
export('landmark', __file__)
