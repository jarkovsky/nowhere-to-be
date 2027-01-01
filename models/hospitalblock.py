# The main building of the new town's hospital: three storeys of pale block with a fourth set back over the middle of them, the
# windows in ribbons, a tower for the stairs and the lifts standing a little out of the front, and the main entrance in the
# north end under a roof in a shallow arch.
#
# Traced from "Klinikum Wolfenbüttel" on Wikimedia Commons, with the height of its doors as the measure:
#   the walls     pale grey blocks, a line in them at every floor; the tower in a darker brick, higher than the roof, two grilles in it
#   the windows   two or three together in one ribbon with dark boards between them, frames of anthracite, no sills to speak of;
#                 one narrow light from the ground to the roof in the tower
#   the top       white sheets in large fields under and over one long ribbon
#   the entrance  glass from wall to wall with the doors in the middle, under a roof of steel in a shallow arch
# What is not in it: the wings at the sides, the back (drawn by the rule), and its name. The emergency entrance with the bay of
# wall round it is in models/hospitalfront.py; the front is open where that stands.
#
# X to the right, Y up, Z out of the long front, whose face is at z = 0, its middle at x = 0 (see kit/house).
#
#   block    the building
#
# Blender -b --factory-startup -P models/hospitalblock.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.firehouse.craft import Craft  # noqa: E402
from kit.house import DARK, LAMP, PANES, Opening, Place, chance, even_walls  # noqa: E402
from kit.quays import apart  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

WALL, LINE, INNER = '#d3d0c7', '#bdbab1', '#b9b6ae'
TOWER, TOWERS = '#a2998c', '#877f74'
FRAME, BOARD, FOOT, CAP = '#3b4147', '#4c5359', '#77756f', '#6d7378'
WHITE, JOINT, DECK, STEEL = '#e9e8e2', '#c4c5c1', '#8f918c', '#a5abad'
PLANT, GRILLE, BLUE, SOFFIT = '#b4b9ba', '#5d6468', '#2f5fa8', '#d9d6cc'

HALF, DEEP, TOP, FLOOR = 39.85, 28.0, 10.6, 3.4
#: Where the bay with the emergency entrance stands in the front: its middle, and half of what is left open for it.
BAY, OPEN = -13.35, 8.55
#: The tower: its ends along the front, how far it stands out, and its top.
TOW = (3.4, 7.8, 0.22, 13.4)
#: The storey on the roof: its ends along the front, its two faces, and its top.
UP = (-6.6, 20.4, -4.2, -25.0, 14.2)
#: The main entrance: how far along the north end its middle is, and half as wide as its glass.
DOOR, WIDE = 10.0, 2.9
front, back = Place((0, 0, 0), (1, 0, 0)), Place((0, 0, -DEEP), (-1, 0, 0))
north, south = Place((HALF, 0, 0), (0, 0, -1)), Place((-HALF, 0, 0), (0, 0, 1))
start()

#: How wide a window is, how high, and the board between two of them.
LIGHT, HIGH, GAP = 2.5, 1.62, 0.84


def ribbon(place, u, count, floor, salt, fine=True, plain=False):
    """`count` windows in one ribbon with its middle at `u`: the hole, a dark frame set back in the wall, and what is laid in
    it once the wall is made: the panes, each window a narrow light beside a wide one, the board between two of them left
    dark. A `plain` one has one light to a window."""
    v = 0.95 + HIGH / 2 + floor * FLOOR
    half = (count * LIGHT + (count - 1) * GAP) / 2
    low, high = v - HIGH / 2, v + HIGH / 2
    hole = Opening([(u - half, low), (u + half, low), (u + half, high), (u - half, high)], [(0.0, 0.0, INNER), (0.0, -0.13, INNER)], FRAME)

    def finish(house):
        if not fine:
            return
        for k in range(count):
            a = u - half + k * (LIGHT + GAP)
            turn, blind = chance(salt, floor, k, 1), chance(salt, floor, k, 2)
            glass = DARK if turn < 0.25 else PANES[int(turn * 97) % 4]
            narrow = a + LIGHT * (0.3 if k % 2 else 0.7)
            for b, c in ((a, a + LIGHT),) if plain or k == 1 else ((a, narrow), (narrow, a + LIGHT)):
                house.box((b + 0.06, low + 0.07, -0.2), (c - 0.05, high - 0.07, -0.105), glass, place, soft=True)
            if blind > 0.74 and not plain:
                drop = HIGH * (0.25 + (blind * 37 % 1) * 0.4)
                house.box((a + 0.05, high - drop, -0.18), (a + LIGHT - 0.04, high - 0.05, -0.09), '#c9ccc8', place, soft=True)
        if not plain:
            house.sill(place, u - half - 0.04, u + half + 0.04, low - 0.02, 0.05, FRAME, thick=0.05, back=-0.05)
    return [hole] if fine else [], finish


def storeys(place, spots, salt, fine, skip=(), plain=False):
    """The ribbons of one wall, on all three floors; `spots` are (middle, windows), `skip` the (spot, floor) left out."""
    rows = [ribbon(place, u, count, floor, salt + k * 7, fine, plain) for k, (u, count) in enumerate(spots) for floor in range(3) if (k, floor) not in skip]
    return [hole for holes, _ in rows for hole in holes], [finish for _, finish in rows]


def face(house, place, u0, u1, spots, salt, fine, more=(), skip=(), plain=False):
    holes, finishes = storeys(place, spots, salt, fine, skip, plain)
    if fine:
        house.slab_wall(place, [(-0.2, u0, u1), (TOP + 0.4, u0, u1)], [*holes, *more], WALL, 0.35, (0.5,))
        # The line between two storeys, where the blocks sit on the edge of the floor.
        for v in (FLOOR - 0.12, 2 * FLOOR - 0.12, 3 * FLOOR - 0.12):
            for a, b in [(u0, DOOR - 4.2), (DOOR + 4.2, u1)] if more and v < 4 else [(u0, u1)]:
                house.box((a, v, -0.05), (b, v + 0.05, 0.012), LINE, place, soft=True)
    else:
        house.box((u0, -0.2, -0.35), (u1, TOP + 0.4, 0.0), WALL, place)
    for finish in finishes:
        finish(house)


def fronts(house, fine):
    side = BAY + OPEN
    face(house, front, -HALF, BAY - OPEN, [(-35.3, 2), (-27.1, 2)], 11, fine)
    face(house, front, side, HALF, [(-0.7, 2), (13.6, 3), (24.3, 3), (34.6, 2)], 23, fine)
    face(house, back, -HALF, HALF, [(-31.5, 2), (-15.8, 2), (0, 2), (15.8, 2), (31.5, 2)], 31, fine, plain=True)
    # The wall goes on over the bay, behind its top.
    house.box((BAY - OPEN - 0.05, TOP - 0.3, -0.6), (side + 0.05, TOP + 0.36, -0.32), WALL)


def doorway():
    hole = Opening([(DOOR - WIDE, 0.06), (DOOR + WIDE, 0.06), (DOOR + WIDE, 2.95), (DOOR - WIDE, 2.95)], [(0.0, 0.0, INNER), (0.0, -0.24, INNER)], PANES[0], foot=False)
    return hole


def entrance(house, fine):
    if fine:
        # The uprights of the glass, a rail over the doors, and two leaves standing in their own frames.
        for u in (-WIDE + 0.04, -1.95, -1.0, 0.0, 1.0, 1.95, WIDE - 0.04):
            house.bar(north(DOOR + u, 0.04, -0.245), north(DOOR + u, 2.93, -0.245), north.out, 0.08, 0.1, FRAME)
        for v in (0.11, 2.2, 2.9):
            house.box((DOOR - WIDE + 0.01, v - 0.045, -0.25), (DOOR + WIDE - 0.01, v + 0.045, -0.15), FRAME, north)
        for u in (-0.14, 0.14):
            house.box((DOOR + u - 0.02, 0.9, -0.15), (DOOR + u + 0.02, 1.7, -0.1), STEEL, north)
        # A board with the ways, and a red box for the fire brigade.
        house.box((DOOR + 3.5, 1.1, -0.02), (DOOR + 4.3, 2.0, 0.05), BLUE, north)
        for v in (1.3, 1.5, 1.7):
            house.box((DOOR + 3.6, v - 0.03, 0.03), (DOOR + 4.1, v + 0.03, 0.058), WHITE, north)
    # The roof over it: a slab in a shallow arch on two ribs that come out of the wall, three lamps under it.
    span, rise, steps = 4.1, 0.7, 8 if fine else 3
    low = 3.1
    curve = [(DOOR - span + 2 * span * k / steps, low + rise * (1 - (2 * k / steps - 1) ** 2)) for k in range(steps + 1)]
    outline = [*[(u, v) for u, v in curve], *[(u, v + 0.2) for u, v in reversed(curve)]]
    house.plate(north, outline, -0.05, 2.35, STEEL, crease=40)
    if fine:
        rim = [*[(u, v - 0.04) for u, v in curve], *[(u, v + 0.25) for u, v in reversed(curve)]]
        house.plate(north, rim, 2.33, 2.42, FRAME, crease=40)
        for u in (-2.4, 2.4):
            v = low + rise * (1 - (u / span) ** 2)
            house.plate(Place(north(DOOR + u - 0.06, 0, 0), north.out), [(0.0, v - 0.55), (0.3, v - 0.42), (2.2, v - 0.1), (2.2, v + 0.04), (0.0, v + 0.04)], 0.0, 0.12, FRAME)
        for u in (-1.2, 1.2):
            v = low + rise * (1 - (u / span) ** 2)
            house.box((DOOR + u - 0.3, v - 0.07, 1.0), (DOOR + u + 0.3, v + 0.06, 1.3), LAMP, north)
    house.box((DOOR - 3.4, -0.25, -0.1), (DOOR + 3.4, 0.045, 2.0), '#a7a49b', north)


def ends(house, fine):
    face(house, north, 0.02, DEEP - 0.02, [(3.4, 1), (10.0, 2), (18.0, 2), (24.9, 1)], 47, fine, [doorway()] if fine else [], {(1, 0)})
    face(house, south, -DEEP + 0.02, -0.02, [(-22.6, 2), (-14.0, 2), (-5.4, 2)], 59, fine, plain=True)
    entrance(house, fine)


def tower(house, fine):
    a, b, out, top = TOW
    at, deep = front.moved(0, 0, out), 4.4
    u = a + 1.25
    if fine:
        slot = Opening([(u - 0.5, 0.7), (u + 0.5, 0.7), (u + 0.5, 10.4), (u - 0.5, 10.4)], [(0.0, 0.0, TOWER), (0.0, -0.2, FRAME)], PANES[1])
        house.slab_wall(at, [(-0.2, a, b), (top, a, b)], [slot], TOWER, 0.3, (0.5,))
        for k, v in enumerate((1.7, 2.9, 4.15, 5.35, 6.55, 7.8, 9.0)):
            high = 0.16 if k % 2 else 0.04
            house.box((u - 0.51, v - high, -0.21), (u + 0.51, v + high, -0.13), BOARD if k % 2 else FRAME, at)
        for v in (3.28, 6.68, 10.55):
            house.box((u + 0.55, v, -0.05), (b, v + 0.06, 0.012), TOWERS, at, soft=True)
        # The other three sides above the roof, and a little of the two at the front.
        house.box((a, TOP - 0.1, -deep), (b, top, out - 0.28), TOWER)
        for x in (a, b - 0.3):
            house.box((x + 0.004, -0.2, -0.3), (x + 0.296, TOP, out - 0.25), TOWER)
        for v in (2.0, 6.4):
            house.box((b - 1.35, v, -0.02), (b - 0.65, v + 0.5, 0.03), GRILLE, at)
        # The sign on it: what a hospital is known by from the road.
        house.box((b - 1.95, 10.9, -0.02), (b - 0.35, 12.5, 0.1), BLUE, at)
        for s in (-1, 1):
            house.box((b - 1.15 + s * 0.38 - 0.13, 11.2, 0.05), (b - 1.15 + s * 0.38 + 0.13, 12.2, 0.13), '#f4f4ef', at)
        house.box((b - 1.45, 11.58, 0.05), (b - 0.85, 11.82, 0.128), '#f4f4ef', at)
    else:
        house.box((a, -0.2, -0.3), (b, TOP, out), TOWER)
        house.box((a, TOP - 0.1, -deep), (b, top, out - 0.005), TOWER)
        house.box((b - 1.95, 10.9, -0.02), (b - 0.35, 12.5, 0.1), BLUE, at)
    house.box((a - 0.06, top, -deep - 0.06), (b + 0.06, top + 0.1, out + 0.06), CAP)


def upper(house, fine):
    """The storey on the roof, white sheets round one long ribbon."""
    a, b, z0, z1, top = UP
    low, v0, v1 = TOP - 0.1, 11.75, 13.25
    house.box((a, low, z1), (b, top, z0), WHITE)
    house.box((a - 0.08, top - 0.02, z1 - 0.08), (b + 0.08, top + 0.16, z0 + 0.08), CAP)
    for place, u0, u1 in ((Place((0, 0, z0), (1, 0, 0)), TOW[1] + 0.9, b - 0.9), (Place((0, 0, z0), (1, 0, 0)), a + 0.9, TOW[0] - 0.9), (Place((0, 0, z1), (-1, 0, 0)), -b + 0.9, -a - 0.9)):
        if not fine:
            continue
        house.box((u0, v0, -0.1), (u1, v1, 0.02), FRAME, place)
        count = max(2, round((u1 - u0) / 2.4))
        for k in range(count):
            p, q = u0 + (u1 - u0) * k / count, u0 + (u1 - u0) * (k + 1) / count
            turn = chance(k, int(u0), 4)
            house.box((p + 0.07, v0 + 0.08, -0.05), (q - 0.07, v1 - 0.08, 0.034), BOARD if k % 4 == 3 else DARK if turn < 0.3 else PANES[int(turn * 91) % 4], place)
        # The joints of the sheets, a shade darker than they are.
        for k in range(1, count, 2):
            u = u0 + (u1 - u0) * k / count
            house.box((u - 0.02, v1, -0.05), (u + 0.02, top - 0.03, 0.012), JOINT, place)
    if fine:
        for place, u0, u1 in ((Place((b, 0, 0), (0, 0, -1)), -z0, -z1), (Place((a, 0, 0), (0, 0, 1)), z1, z0)):
            for k in range(1, 7):
                u = u0 + (u1 - u0) * k / 7
                house.box((u - 0.02, TOP + 0.3, -0.05), (u + 0.02, top - 0.03, 0.012), JOINT, place)


def roof(house, fine):
    house.box((-HALF + 0.3, TOP - 0.25, -DEEP + 0.3), (HALF - 0.3, TOP, -0.3), DECK)
    # The capping round the top of the walls.
    y0, y1 = TOP + 0.38, TOP + 0.47
    for a, b in ((-HALF - 0.05, BAY - OPEN), (BAY + OPEN, TOW[0]), (TOW[1], HALF + 0.05)):
        house.box((a, y0, -0.4), (b, y1, 0.05), CAP)
    house.box((-HALF - 0.05, y0, -DEEP - 0.05), (HALF + 0.05, y1, -DEEP + 0.4), CAP)
    for x in (-HALF, HALF - 0.35):
        house.box((x - 0.05, y0, -DEEP + 0.4), (x + 0.4, y1, -0.4), CAP)
    # What keeps the air inside moving: two long units with their grilles and a duct between them, a row of domes, vents.
    for x, z, w, d, h in ((30.0, -15.5, 8.0, 4.2, 2.1), (-29.0, -17.0, 9.0, 4.2, 2.1)):
        house.box((x - w / 2, TOP - 0.05, z - d / 2), (x + w / 2, TOP + h, z + d / 2), PLANT)
        if not fine:
            continue
        for k in range(2):
            u = x - w / 2 + w * (k + 0.5) / 2
            house.box((u - 1.5, TOP + 0.5, z + d / 2 - 0.05), (u + 1.5, TOP + h - 0.3, z + d / 2 + 0.03), GRILLE)
            house.lathe((u, TOP + h, z), [(0.85, -0.05), (0.85, 0.28), (0.7, 0.28), (0.7, 0.12), (0.0, 0.12)], GRILLE, sides=8)
        s = -1 if x > 0 else 1
        house.pipe([(x + s * w / 2 - s * 0.2, TOP + 1.3, z), (x + s * (w / 2 + 2.6), TOP + 1.3, z), (x + s * (w / 2 + 2.6), TOP - 0.05, z)], 0.38, STEEL, 8)
    if fine:
        for x in (-34.0, -29.0, -24.0, 26.0, 31.0):
            house.box((x - 0.7, TOP - 0.05, -7.7), (x + 0.7, TOP + 0.3, -6.3), CAP)
            house.box((x - 0.6, TOP + 0.28, -7.6), (x + 0.6, TOP + 0.5, -6.4), '#dfe3e2', soft=True)
        for x, z in ((-16.0, -9.0), (24.0, -23.0), (-36.0, -23.5)):
            house.lathe((x, TOP, z), [(0.12, -0.05), (0.12, 0.7), (0.2, 0.72), (0.2, 0.84), (0.0, 0.92)], STEEL, sides=5)


def block(house, fine=True):
    fronts(house, fine)
    ends(house, fine)
    tower(house, fine)
    upper(house, fine)
    roof(house, fine)
    # The foot: a strip of dark plaster round it.
    for place, u0, u1 in ((front, -HALF, BAY - OPEN - 0.5), (front, BAY + OPEN + 0.5, TOW[0]), (front, TOW[1], HALF), (north, 0.0, DOOR - 3.4), (north, DOOR + 3.4, DEEP), (south, -DEEP, 0.0), (back, -HALF, HALF)):
        house.box((u0, -0.25, -0.1), (u1, 0.35, 0.03), FOOT, place)


def made(name, draw, low=(0.0, 1.2, 0.1)):
    near, far = Craft(), Craft()
    draw(near)
    draw(far, False)
    for house in (near, far):
        apart(house)
    whole = near.node(name)
    plain = far_node(far, 'far.' + name)
    bake_shade([whole], reach=0.9, darkest=0.5)
    darken_low(whole, *low)
    even_walls(whole, WALL, [(0.35, 0.8), (1.3, 1.0), (TOP - 0.6, 1.0), (TOP + 0.4, 0.86)])
    even_walls(whole, WHITE, [(TOP, 0.8), (TOP + 0.9, 1.0), (UP[4], 0.9)])
    seen_as([plain], [whole])
    for each in (whole, plain):
        for corner in each.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.32)


made('block', block)
export('landmark', __file__)
