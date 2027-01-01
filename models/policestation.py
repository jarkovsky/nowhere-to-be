# The new town's police station: a small one of two storeys in mixed brown brick, under two roofs of one slope each that
# rise towards each other, with a strip of windows in the step between them.
#
# Traced from "Munster (Örtze) - Polizeikommissariat, neu.jpg" on Wikimedia Commons, with the height of its door as the measure:
#   the walls     brick in red, brown and violet, the two halves of the gable parted by a slot of glass from the ground to the roof
#   the roofs     dark tiles, 15 degrees steep, the front one reaching a metre out over the back one; zinc gutters, pipes that bend
#                 back to the wall
#   the windows   frames of a warm grey, a narrow dark panel in some of them, a flat strip of lights high up in the wall
#   the entrance  under a bay of blue panels that stands out over it on three posts of concrete; a blade of the same blue by the
#                 end of the front with the word on it
#   also          a mast with aerials on the roof, lamps down the gable
# What is not in it: the back, drawn by the rule; the word itself, which is another language's there. What stands about it is in
# models/policeyard.py.
#
# X to the right, Y up, Z out of the front, whose face is at z = 0, the middle of the whole plot at x = 0 (see kit/house): the
# house is 30 m long, and its door is at x = 8.
#
#   station   the house
#
# Blender -b --factory-startup -P models/policestation.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.firehouse.craft import Craft  # noqa: E402
from kit.house import DARK, LAMP, PANES, Opening, Place, toned, window  # noqa: E402
from kit.quays import apart, bricks  # noqa: E402
from kit.surface import SHADE  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

BRICK, TONES, INNER = '#85604f', ['#79534a', '#946c58', '#735350', '#997360', '#7d5647'], '#6c4c40'
TILES, EDGE, SOFFIT = ['#54585d', '#5b5f64', '#4e5257'], '#44484c', '#dcd9d0'
FRAME, PANEL, SILL, ZINC = '#a8a59b', '#4d5357', '#b4b2aa', '#a3aaad'
BLUE, JOINT, WHITE, CONCRETE, DARKMETAL = '#2c4fa3', '#223f86', '#eeede7', '#b9b6ac', '#3d4247'
SHEET = '#b3b8b7'

LEFT, RIGHT, MIDDLE, BACK = -8.5, 21.5, -7.2, -13.6
EAVE, RISE = 6.3, 0.262
LOW, LIFT = 5.0, 0.29
OVER, REACH = 0.55, 1.05
DOOR = 8.0
#: The bay over the door: its two ends, its foot, its top and how far it stands out.
BAY = (3.4, 11.9, 3.12, 5.9, 1.55)
wall = Place((0, 0, 0), (1, 0, 0))
west, east, north = Place((LEFT, 0, 0), (0, 0, 1)), Place((RIGHT, 0, 0), (0, 0, -1)), Place((0, 0, BACK), (-1, 0, 0))
front_roof = lambda z: EAVE - RISE * z  # noqa: E731
back_roof = lambda z: LOW + LIFT * (z - BACK)  # noqa: E731
start()


def light(place, u, v, wide, high, glass, panels=(), splits=(), blind=0.0):
    """A window let into a wall: `splits` are where its uprights are, as parts of its width, `panels` which of its lights are dark boards."""
    hole, _ = window(place, u, v, wide, high, glass, FRAME, border=0.07, wall=INNER, deep=0.16)
    hole.box = (u - wide / 2 - 0.1, v - high / 2 - 0.2, u + wide / 2 + 0.1, v + high / 2 + 0.15)

    def finish(house):
        a, c, e = u - wide / 2, v - high / 2, v + high / 2
        lines = [0.0, *splits, 1.0]
        for s in splits:
            house.bar(place(a + wide * s, c - 0.01, -0.165), place(a + wide * s, e + 0.01, -0.165), place.out, 0.1, 0.06, FRAME)
        for k in panels:
            house.box((a + wide * lines[k] - 0.005, c - 0.005, -0.17), (a + wide * lines[k + 1] + 0.005, e + 0.005, -0.125), PANEL, place)
        if blind:
            house.box((a + 0.01, e - high * blind, -0.17), (a + wide - 0.01, e + 0.005, -0.14), '#cfd1cc', place)
        house.sill(place, a - 0.12, a + wide + 0.12, c - 0.07, 0.07, SILL, thick=0.06, back=-0.1)
    return hole, finish


def front_windows():
    glass = lambda k: DARK if k % 4 == 3 else PANES[k % 4]  # noqa: E731
    return [
        light(wall, -6.55, 4.35, 2.9, 1.45, glass(0), (1,), (0.42, 0.58)),
        light(wall, -1.9, 4.75, 3.4, 0.62, glass(3), (), (0.2, 0.4, 0.6, 0.8)),
        light(wall, 14.6, 4.35, 2.9, 1.45, glass(1), (1,), (0.42, 0.58)),
        light(wall, 18.3, 4.35, 1.5, 1.45, glass(3), (), (0.5,), 0.4),
        light(wall, -7.0, 1.7, 1.5, 1.5, glass(2), (), (0.5,), 0.3),
        light(wall, -3.6, 1.7, 2.3, 1.5, glass(0), (1,), (0.4, 0.6)),
        light(wall, 0.9, 1.95, 1.5, 0.62, glass(3), (), (0.5,)),
        light(wall, 13.7, 1.7, 1.5, 1.5, glass(1), (), (0.5,)),
        light(wall, 16.5, 1.7, 2.3, 1.5, glass(0), (1,), (0.4, 0.6)),
        light(wall, 19.6, 1.7, 1.3, 1.5, glass(3), (), (0.5,), 0.55),
    ]


def doorway():
    hole = Opening([(DOOR - 1.6, 0.04), (DOOR + 1.6, 0.04), (DOOR + 1.6, 2.62), (DOOR - 1.6, 2.62)], [(0.0, 0.0, INNER), (0.0, -0.22, INNER)], PANES[0], foot=False)
    hole.box = (DOOR - 1.7, 0, DOOR + 1.7, 2.8)
    return hole


def doors(house):
    """Two leaves of glass in the same frames, a light to either side of them and one over them all."""
    for u in (-1.56, -0.86, 0.0, 0.86, 1.56):
        house.bar(wall(DOOR + u, 0.02, -0.225), wall(DOOR + u, 2.6, -0.225), wall.out, 0.1, 0.08, FRAME)
    for v, wide in ((0.09, 0.05), (2.12, 0.045), (2.57, 0.045)):
        house.box((DOOR - 1.59, v - wide, -0.225), (DOOR + 1.59, v + wide, -0.135), FRAME, wall)
    for u in (-0.13, 0.13):
        house.box((DOOR + u - 0.018, 0.85, -0.12), (DOOR + u + 0.018, 1.6, -0.08), SILL, wall, soft=True)
        for v in (0.95, 1.5):
            house.box((DOOR + u - 0.012, v - 0.012, -0.17), (DOOR + u + 0.012, v + 0.012, -0.1), SILL, wall, soft=True)
    # What one must know before going in, on a plate by the door; a bell; a mat.
    house.box((DOOR + 1.95, 1.25, -0.02), (DOOR + 2.55, 1.95, 0.03), BLUE, wall)
    house.box((DOOR + 2.0, 1.3, 0.0), (DOOR + 2.5, 1.68, 0.036), WHITE, wall)
    house.box((DOOR - 2.1, 1.15, -0.02), (DOOR - 1.93, 1.5, 0.04), ZINC, wall)


def bay(house, fine=True):
    a, b, low, top, out = BAY
    house.box((a, low, -0.1), (b, top, out), BLUE)
    house.box((a - 0.05, top, -0.05), (b + 0.05, top + 0.09, out + 0.05), SILL)
    if fine:
        # The panels it is made of stand on it with a joint between each two.
        rows, tone = (low + 0.03, low + 0.88, top - 0.42, top - 0.03), (1.0, 1.06, 0.95)
        us = (a + 0.03, a + 2.3, a + 4.7, a + 7.1, b - 0.03)
        for r, (c, d) in enumerate(zip(rows, rows[1:])):
            for k, (p, q) in enumerate(zip(us, us[1:])):
                if r == 1 and k in (1, 2):
                    continue
                house.box((p + 0.012, c + 0.012, out - 0.02), (q - 0.012, d - 0.012, out + 0.025 + 0.002 * ((k + r) % 2)), toned(BLUE, tone[(k + 2 * r) % 3]), soft=False)
            for side in (-1, 1):
                x = a if side < 0 else b
                lo, hi = sorted((x - side * 0.02, x + side * (0.025 + 0.002 * (r % 2))))
                house.box((lo, c + 0.012, 0.03), (hi, d - 0.012, out - 0.03), toned(BLUE, tone[r]))
    # Its window: five lights in two rows, a rail low down.
    u0, u1, v0, v1 = a + 2.3, a + 7.1, low + 0.9, top - 0.44
    if fine:
        house.box((u0, v0, out - 0.05), (u1, v1, out + 0.02), PANES[1])
        house.frame(Place((0, 0, out), (1, 0, 0)), u0, v0, u1, v1, 0.08, -0.02, 0.05, FRAME, 0.01)
        for k in range(1, 5):
            u = u0 + (u1 - u0) * k / 5
            house.box((u - 0.04, v0 + 0.02, out - 0.01), (u + 0.04, v1 - 0.02, out + 0.046), FRAME, soft=True)
        house.box((u0 + 0.02, v0 + 0.48, out - 0.01), (u1 - 0.02, v0 + 0.55, out + 0.043), FRAME)
        for k in (1, 3):
            house.box((u0 + (u1 - u0) * k / 5 + 0.03, v0 + 0.53, out - 0.01), (u0 + (u1 - u0) * (k + 1) / 5 - 0.03, v1 - 0.06, out + 0.028), PANEL)
        # Its soffit, with the two lamps in it.
        house.box((a + 0.06, low - 0.03, 0.02), (b - 0.06, low + 0.02, out - 0.06), SOFFIT)
        for u in (a + 1.9, b - 1.6):
            house.box((u - 0.16, low - 0.055, 0.6), (u + 0.16, low - 0.02, 0.92), LAMP)
    for u in (a + 0.55, a + 2.55, b - 0.55):
        house.lathe((u, 0, out - 0.38), [(0.15, -0.1), (0.15, low)], CONCRETE, sides=10 if fine else 4, crease=60)


def pipes(house, fine=True):
    """The gutters, and the pipes that come back from them to the wall."""
    y = front_roof(OVER) + 0.03
    house.gutter((LEFT - 0.3, y, OVER + 0.02), (RIGHT + 0.3, y, OVER + 0.02), (0, 0, 1), ZINC, 0.085)
    for x in (LEFT + 0.25, BAY[0] - 0.35, RIGHT - 0.25):
        house.pipe([(x, y - 0.05, OVER + 0.1), (x, y - 0.22, OVER + 0.08), (x, y - 0.75, 0.09), (x, 0.1, 0.09)], 0.05, ZINC, 6 if fine else 3)
    y = back_roof(BACK - OVER) + 0.03
    house.gutter((LEFT - 0.3, y, BACK - OVER - 0.02), (RIGHT + 0.3, y, BACK - OVER - 0.02), (0, 0, -1), ZINC, 0.085)
    for x in (LEFT + 0.3, RIGHT - 0.3) if fine else ():
        house.pipe([(x, y - 0.05, BACK - OVER - 0.1), (x, y - 0.6, BACK - 0.09), (x, 0.1, BACK - 0.09)], 0.05, ZINC, 5)


def roofs(house, fine=True):
    for top, end, lift, over, salt in ((front_roof(MIDDLE - REACH), 1, RISE, OVER - MIDDLE + REACH, 1), (back_roof(MIDDLE), -1, LIFT, MIDDLE - BACK + OVER, 2)):
        z0 = MIDDLE - REACH if end > 0 else MIDDLE - 0.02
        reach = over * math.hypot(1, lift)
        house.slope((LEFT - 0.42, top, z0), (1, 0, 0), (0, -lift, end), RIGHT - LEFT + 0.84, reach, TILES if fine else TILES[:1], (9 if end > 0 else 7) if fine else 1,
                    pieces=5 if fine else 1, thick=0.16, step=0.035 if fine else 0.0, under=SOFFIT, edge=EDGE, salt=salt)
    # The capping along the top of the higher one.
    z, y = MIDDLE - REACH, front_roof(MIDDLE - REACH)
    house.box((LEFT - 0.44, y - 0.06, z - 0.05), (RIGHT + 0.44, y + 0.23, z + 0.03), EDGE)


def mast(house, sides):
    """The lattice of the aerials on the front roof, its foot in a collar."""
    x, z = 3.6, -5.6
    y = front_roof(z)
    top = y + 5.4
    house.box((x - 0.35, y - 0.1, z - 0.35), (x + 0.35, y + 0.42, z + 0.35), DARKMETAL)
    legs = [(x + 0.17 * math.cos(t), z + 0.17 * math.sin(t)) for t in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)]
    if sides < 4:
        house.box((x - 0.15, y, z - 0.15), (x + 0.15, top, z + 0.15), ZINC)
    else:
        for a, b in legs:
            house.pipe([(a, y + 0.3, b), (a, top, b)], 0.03, ZINC, 3)
        for k in range(6):
            h0, h1 = y + 0.5 + 0.8 * k, y + 0.5 + 0.8 * (k + 1)
            (a, b), (c, d) = legs[k % 3], legs[(k + 1) % 3]
            house.beam((a, h0, b), (c, h1, d), 0.022, 0.022, ZINC)
            house.beam((c, h1, d), (legs[(k + 2) % 3][0], h1, legs[(k + 2) % 3][1]), 0.034, 0.03, ZINC)
    house.pipe([(x, top - 0.3, z), (x, top + 2.0, z)], 0.025, ZINC, sides)
    for k, (h, s) in enumerate(((0.95, 1), (1.9, -1), (3.0, 1), (4.15, -1))):
        reach = x + s * 0.62
        house.pipe([(x, top - h, z), (reach, top - h, z)], 0.018, ZINC, sides)
        house.pipe([(reach, top - h - 0.35, z), (reach, top - h + 0.75, z)], 0.03, WHITE, sides)
    for u, v, high in ((-3.4, -3.0, 0.55), (9.6, -2.4, 0.7), (14.4, -4.0, 0.5)):
        house.lathe((u, front_roof(v), v), [(0.09, 0.0), (0.09, high), (0.15, high + 0.04), (0.15, high + 0.14), (0.0, high + 0.2)], DARKMETAL, sides=7 if sides > 3 else 4)


def blade(house, fine=True):
    """The blue blade at the end of the front, the word down it a letter at a time."""
    u, low, high = RIGHT - 1.0, 2.55, 5.75
    house.box((u - 0.34, low, 0.02), (u + 0.34, high, 0.2), BLUE, wall)
    if fine:
        house.box((u - 0.36, high, 0.0), (u + 0.36, high + 0.04, 0.22), SILL, wall)
        for k, letter in enumerate('POLICE'):
            house.lettering(wall, letter, 0.34, (u, high - 0.38 - 0.49 * k), WHITE, out=0.2, thick=0.025, bold=0.03)
    else:
        house.box((u - 0.15, low + 0.25, 0.1), (u + 0.15, high - 0.25, 0.22), '#8d9fca', wall)


def gables(house, fine=True):
    """The two ends: each in two halves, the front one a brick's length proud of the other, and the slot of glass in the left one."""
    for place, sign in ((west, 1), (east, -1)):
        flat = lambda a, b: tuple(sorted((a * sign, b * sign)))  # noqa: E731
        for z0, z1, height, deep, name in ((MIDDLE, 0.0, front_roof, 0.0, 'front'), (BACK, MIDDLE, back_roof, -0.14, 'back')):
            lights, holes = [], []
            at = place.moved(0, 0, deep)
            if fine and name == 'front':
                lights = [light(at, sign * -2.0, 4.35, 2.3, 1.45, PANES[2], (1,), (0.4, 0.6)), light(at, sign * -2.0, 1.7, 1.5, 1.5, DARK, (), (0.5,), 0.3)]
            elif fine:
                lights = [light(at, sign * -11.4, 4.0, 1.3, 1.25, PANES[3] if sign > 0 else DARK, (), (0.5,))]
                if sign < 0:
                    lights.append(light(at, sign * -10.6, 1.7, 1.5, 1.5, PANES[1], (), (0.5,)))
            holes = [hole for hole, _ in lights]
            if fine and name == 'back' and sign > 0:
                a, b = MIDDLE - 1.0, MIDDLE - 0.16
                slot = Opening([(a, 0.25), (b, 0.25), (b, back_roof(b) - 0.22), (a, back_roof(a) - 0.22)], [(0.0, 0.0, INNER), (0.0, -0.16, INNER)], PANES[0])
                slot.box = (a - 0.1, 0.0, b + 0.3, 9.0)
                holes.append(slot)
            u0, u1 = flat(z0, z1)
            h0, h1 = (height(u0 * sign), height(u1 * sign))
            low, tall = min(h0, h1), max(h0, h1)
            tip = u0 if h0 > h1 else u1
            edges = [(-0.2, u0, u1), (low, u0, u1), (tall, tip, tip)]
            if not fine:
                house.plate(at, [(u0, -0.2), (u1, -0.2), (u1, h1), (u0, h0)], -0.35, 0.0, BRICK)
                continue
            house.slab_wall(at, edges, holes, BRICK, 0.35, (0.6, 3.1))
            for _, finish in lights:
                finish(house)
            if name == 'back' and sign > 0:
                # The floors behind the slot are dark boards between its lights.
                for v, high in ((1.15, 0.05), (2.15, 0.05), (2.95, 0.42), (4.1, 0.05), (5.25, 0.3)):
                    house.box((a - 0.005, v - high / 2, -0.17), (b + 0.005, v + high / 2, -0.1), FRAME if high < 0.1 else PANEL, at)
            bricks(house, at, (6 if name == 'front' else 4) if sign > 0 else 2, (u0, 0.3, u1, lambda u, s=sign, h=height: h(u * s) - 0.1), [hole.box for hole in holes], TONES, salt=sign + 2 + (name == 'back') * 5)
        if fine and sign > 0:
            for z in (-0.9, -4.4, -6.3, -10.0, -12.6):
                deep = 0.0 if z > MIDDLE else -0.14
                house.box((z - 0.09, 2.55, deep - 0.01), (z + 0.09, 2.85, deep + 0.14), DARKMETAL, place)
                house.box((z - 0.07, 2.535, deep + 0.02), (z + 0.07, 2.56, deep + 0.12), LAMP, place)


def station(house, fine=True):
    lights = front_windows() if fine else []
    if fine:
        holes = [hole for hole, _ in lights] + [doorway()]
        house.slab_wall(wall, [(-0.2, LEFT, RIGHT), (EAVE + 0.02, LEFT, RIGHT)], holes, BRICK, 0.35, (0.6, 3.1))
        for _, finish in lights:
            finish(house)
        bricks(house, wall, 24, (LEFT, 0.3, RIGHT, EAVE - 0.1), [hole.box for hole in holes] + [(BAY[0] - 0.4, 2.9, BAY[1] + 0.1, EAVE), (RIGHT - 1.5, 2.4, RIGHT, 5.9)], TONES, salt=9)
        doors(house)
        rear = [light(north, -u, v, 1.7, 1.25, PANES[k % 4] if k % 3 else DARK, (), (0.5,)) for k, (v, u) in enumerate( ((1.75, -6.0), (1.75, 9.0), (1.75, 14.0), (3.95, -6.0), (3.95, -1.0), (3.95, 9.0), (3.95, 19.0)))]
        house.slab_wall(north, [(-0.2, -RIGHT, -LEFT), (LOW + 0.02, -RIGHT, -LEFT)], [hole for hole, _ in rear], BRICK, 0.35, (0.6,))
        for _, finish in rear:
            finish(house)
    else:
        house.box((LEFT, -0.2, -0.35), (RIGHT, EAVE + 0.02, 0.0), BRICK)
        house.box((LEFT, -0.2, BACK), (RIGHT, LOW + 0.02, BACK + 0.35), BRICK)
    # The step between the roofs: grey sheet with a strip of lights.
    step = Place((0, 0, MIDDLE), (-1, 0, 0))
    house.box((-RIGHT + 0.02, back_roof(MIDDLE) - 0.5, -0.3), (-LEFT - 0.02, front_roof(MIDDLE) + 0.02, 0.0), SHEET, step)
    if fine:
        for u in (-15.0, -8.0, -1.0, 4.5):
            house.box((u - 1.5, back_roof(MIDDLE) + 0.42, -0.1), (u + 1.5, front_roof(MIDDLE) - 0.12, 0.05), FRAME, step)
            house.box((u - 1.42, back_roof(MIDDLE) + 0.5, -0.1), (u + 1.42, front_roof(MIDDLE) - 0.2, 0.065), PANES[1] if u > 0 else DARK, step)
    # The foot: a strip of dark plaster; the step before the door.
    for a, b in ((LEFT - 0.0, DOOR - 1.62), (DOOR + 1.62, RIGHT)):
        house.box((a, -0.25, -0.1), (b, 0.22, 0.025), DARKMETAL if fine else '#5a4f4c', wall)
    house.box((DOOR - 2.4, -0.25, -0.1), (DOOR + 2.4, 0.04, 1.3), CONCRETE)
    gables(house, fine)
    roofs(house, fine)
    pipes(house, fine)
    bay(house, fine)
    mast(house, 4 if fine else 3)
    blade(house, fine)


def made(name, draw, low=(0.0, 1.2, 0.12)):
    near, far = Craft(), Craft()
    draw(near)
    draw(far, False)
    for house in (near, far):
        apart(house)
    whole = near.node(name)
    plain = far_node(far, 'far.' + name)
    bake_shade([whole], reach=0.9, darkest=0.5)
    darken_low(whole, *low)
    seen_as([plain], [whole])
    for each in (whole, plain):
        for corner in each.data.attributes[SHADE].data:
            corner.value = max(corner.value, 0.32)


made('station', station)
export('landmark', __file__)
