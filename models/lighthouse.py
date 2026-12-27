# A small harbour lighthouse of cast iron, bolted together from curved plates: a tapering red tower with one broad white
# band, a black gallery held out on curved brackets with a rail of crossed bars round it, and on that the white lantern
# room under a red dome with a ball and a spike. Beside it stands the keeper's low white house under its tiled roof.
#
# Its origin is on the ground in the middle of the tower's foot, whose door is at the front; the lamp is 17.4 m up and
# the spike 21 m. The house stands to the front right, and both face the middle of the round pier head they stand on.
#
#   trim         all of it but what is lit
#   glow         the lantern's panes and the house's windows, which light up at night
#   lamp         where the light is
#
# Blender -b --factory-startup -P models/lighthouse.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import several, wall  # noqa: E402

RED, WHITE, IRON, DOOR, STONE = '#b8392c', '#f1ede2', '#2b2f31', '#39453f', '#c9c4b6'
GLASS, DARK, TILES, PLASTER, GREEN, BRICK = '#e9e4cf', '#3b4c53', '#9c5140', '#efeadd', '#4f6b57', '#8a5a48'
SOFT = 180

#: The tower's radius at each height, and the floor of the gallery.
FOOT, TOP, FLOOR, LAMP, EAVES = 2.72, 1.86, 15.40, 17.40, 18.45
ROOM, GALLERY = 1.66, 2.62


def radius(z):
    """The taper, a little quicker at the foot."""
    k = z / FLOOR
    return FOOT + (TOP - FOOT) * (1.25 * k - 0.25 * k * k)


def round_(profile, m, near=16, colour=WHITE):
    return lathe(profile, 8 if m.far else near, colour, axis=2)


def tower(m):
    bands = [(0.0, 9.9, RED), (9.9, 12.75, WHITE), (12.75, FLOOR - 0.15, RED)]
    profile = [(0, 0.3)]
    for low, high, _ in bands:
        profile += [(radius(low + 0.3 if low == 0 else low), low + 0.3 if low == 0 else low)]
        if not m.far and low == 0:
            profile += [(radius(5.0), 5.0)]
    profile += [(radius(FLOOR), FLOOR - 0.15), (0, FLOOR - 0.15)]
    body = round_(profile, m)
    paint(body, RED, lambda p: True)
    paint(body, WHITE, lambda p: 9.9 < p.z < 12.75)
    m.add('trim', body, 40)
    # Its white foot, on a stone step.
    m.add('trim', round_([(0, -0.3), (FOOT + 0.62, -0.3), (FOOT + 0.62, 0.16), (0, 0.16)], m, colour=STONE), 40)
    m.add('trim', round_([(0, 0.1), (FOOT + 0.24, 0.1), (FOOT + 0.16, 0.46), (0, 0.5)], m), 40)
    if m.far:
        return
    # The flanges the plates are bolted by.
    for z, colour in ((4.6, RED), (9.9, WHITE)):
        r = radius(z)
        m.add('trim', round_([(r - 0.12, z - 0.10), (r + 0.05, z), (r - 0.12, z + 0.10)], m, colour=colour), 40, casts=False)
    # The door, in a frame with a round head that stands out from the taper, and the step to it.
    arch = [(-0.95, 0.12), (0.95, 0.12), (0.95, 2.2), (0.68, 2.78), (0, 3.04), (-0.68, 2.78), (-0.95, 2.2)]
    m.add('trim', prism(arch, FOOT - 0.75, FOOT + 0.30, IRON, FRONT), 40)
    leaf = [(-0.76, 0.2), (0.76, 0.2), (0.76, 2.16), (0.54, 2.6), (0, 2.82), (-0.54, 2.6), (-0.76, 2.16)]
    m.add('trim', prism(leaf, FOOT - 0.4, FOOT + 0.33, DOOR, FRONT), 40, casts=False)
    m.add('trim', box((0.05, 0.03, 2.5), (0, FOOT + 0.335, 1.45), IRON), SOFT, casts=False)
    m.add('trim', box((2.3, 1.1, 0.42), (0, FOOT + 0.75, -0.02), STONE), 40)
    # Round windows up the front and the sides, each in its ring.
    ports = []
    for z, ways in ((7.9, (0,)), (5.2, (270,)), (14.0, (0, 90, 270))):
        for way in ways:
            a = math.radians(way)
            out = Vector((math.sin(a), math.cos(a), 0))
            ports.append(wall(tuple(out * (radius(z) - 0.02) + Vector((0, 0, z))), (-out.y, out.x, 0), 3))

    def port(k):
        ring_ = lathe([(0, 0.12), (0.42, 0.12), (0.40, -0.08), (0.29, -0.06), (0.27, -0.03), (0, -0.05)], 8, IRON, axis=1)
        paint(ring_, DARK, lambda p: math.hypot(p.x, p.z) < 0.27 and p.y < 0)
        k.add('trim', ring_, 30)

    several(m, 'port', port, ports)


def gallery(m):
    m.add('trim', round_([(0, FLOOR - 0.16), (GALLERY, FLOOR - 0.16), (GALLERY + 0.06, FLOOR - 0.08), (GALLERY + 0.06, FLOOR + 0.04), (0, FLOOR + 0.04)], m, colour=IRON), 60)
    if m.far:
        m.add('trim', round_([(GALLERY - 0.06, FLOOR + 0.92), (GALLERY, FLOOR + 1.0), (GALLERY - 0.06, FLOOR + 1.06)], m, colour=IRON), SOFT)
        for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            m.add('trim', box((0.14, 0.14, 1.0), (x * (GALLERY - 0.1), y * (GALLERY - 0.1), FLOOR + 0.5), IRON), SOFT)
        return
    count = 8
    inner = radius(14.4) - 0.06

    def bracket(k):
        curve = [(inner, FLOOR - 1.15), (inner + 0.16, FLOOR - 1.15), (inner + 0.24, FLOOR - 0.72), (inner + 0.44, FLOOR - 0.38), (GALLERY - 0.08, FLOOR - 0.26), (GALLERY - 0.08, FLOOR - 0.12), (inner, FLOOR - 0.12)]
        k.add('trim', prism(curve, -0.06, 0.06, RED), 40)

    turns = [((0, 0, 0), (0, 0, 360 * (i + 0.5) / count)) for i in range(count)]
    several(m, 'bracket', bracket, turns)
    # The rail: a post over each bracket, two rings, and a cross of thin bars between each pair of posts.
    r, high = GALLERY - 0.04, 1.08
    half_ = math.pi / count

    def bay(k):
        a, b = (Vector((math.sin(t) * r, math.cos(t) * r, 0)) for t in (-half_, half_))
        low, up = Vector((0, 0, FLOOR)), Vector((0, 0, FLOOR + high))
        k.add('trim', bar(a + low, a + up, 0.06, 0.06, IRON, up=(0, 1, 0)), SOFT, casts=False)
        k.add('trim', bar(a + up, b + up, 0.07, 0.05, IRON), SOFT, casts=False)
        k.add('trim', bar(a + low + Vector((0, 0, 0.3)), b + low + Vector((0, 0, 0.3)), 0.035, 0.035, IRON), SOFT, casts=False)
        for p, q in ((a, b), (b, a)):
            k.add('trim', bar(p + low + Vector((0, 0, 0.3)), q + up, 0.03, 0.03, IRON), SOFT, casts=False)

    several(m, 'bay', bay, [((0, 0, 0), (0, 0, 360 * i / count)) for i in range(count)])


def lantern(m):
    sides = 6 if m.far else 10
    low, high = FLOOR + 0.98, EAVES - 0.42
    ring_ = lambda r: [Vector((math.sin(2 * math.pi * (i + 0.5) / sides) * r, math.cos(2 * math.pi * (i + 0.5) / sides) * r, 0)) for i in range(sides)][::-1]  # noqa: E731
    up = lambda points, z: [p + Vector((0, 0, z)) for p in points]  # noqa: E731
    m.add('trim', sweep([up(ring_(ROOM), FLOOR), up(ring_(ROOM), low)], WHITE), 30)
    m.add('trim', sweep([up(ring_(ROOM), high), up(ring_(ROOM), EAVES)], WHITE), 30)
    m.add('glow' if not m.far else 'trim', sweep([up(ring_(ROOM - 0.07), low - 0.03), up(ring_(ROOM - 0.07), high + 0.03)], GLASS if not m.far else '#9fb0b2'), 30, casts=False)
    dome = [(0, EAVES - 0.04), (ROOM + 0.20, EAVES - 0.04), (ROOM + 0.20, EAVES + 0.08), (ROOM * 0.86, EAVES + 0.66), (ROOM * 0.56, EAVES + 1.08), (0.24, EAVES + 1.30), (0.18, EAVES + 1.42)]
    if m.far:
        m.add('trim', round_([dome[0], dome[1], dome[2], dome[3], (0.24, EAVES + 1.35), (0, EAVES + 1.9)], m, colour=RED), 60)
        return
    ball = [(0.32, EAVES + 1.62), (0.32, EAVES + 1.80), (0.05, EAVES + 2.06), (0.03, EAVES + 2.62), (0, EAVES + 2.62)]
    m.add('trim', round_(dome + ball, m, near=12, colour=RED), 60)
    posts = [tuple(p) for p in ring_(ROOM - 0.03)]
    several(m, 'post', lambda k: k.add('trim', bar((0, 0, low - 0.02), (0, 0, high + 0.02), 0.11, 0.11, WHITE, up=(0, 1, 0)), SOFT, casts=False), [((x, y, 0), (0, 0, -math.degrees(math.atan2(x, y)))) for x, y, _ in posts])
    # A bar across the panes, and the rod of the lightning conductor on the gallery.
    flat = ring_(ROOM - 0.03)
    middle = (low + high) / 2
    m.add('trim', pipe([(p.x, p.y, middle) for p in flat], 0.03, WHITE, 3, loop=True), SOFT, casts=False)
    m.add('trim', pipe([(-2.2, 1.25, FLOOR), (-2.2, 1.25, FLOOR + 3.6)], 0.025, IRON, 3), SOFT, casts=False)
    m.point('lamp', (0, 0, LAMP))


#: Where the keeper's house stands from the tower, and the way it is turned: its front to the middle of the pier head.
HOUSE, HOUSE_TURN = (6.17, 2.25, 0), 46.5
WIDE, DEEP, EAVE, RIDGE = 5.2, 4.1, 2.55, 4.65


def keepers_house(m):
    place = lambda solid: move(turn(solid, 'Z', HOUSE_TURN), HOUSE)  # noqa: E731
    w, d = WIDE / 2, DEEP / 2
    gable = [(-d, -0.3), (d, -0.3), (d, EAVE), (0, RIDGE), (-d, EAVE)]
    m.add('trim', place(prism(gable, -w, w, PLASTER)), 40)
    m.add('trim', place(box((WIDE + 0.12, DEEP + 0.12, 0.7), (0, 0, 0.0), STONE)), 40, casts=False)
    slope = (RIDGE - EAVE) / d
    # Each side of the roof is a slab laid over the gables' tops, out past the walls.
    out, thick, over = 0.32, 0.17, w + 0.2
    roof = [(d + out, EAVE - out * slope + 0.02), (0, RIDGE + 0.02), (-d - out, EAVE - out * slope + 0.02), (-d - out, EAVE - out * slope + 0.02 + thick), (0, RIDGE + 0.02 + thick * 1.25), (d + out, EAVE - out * slope + 0.02 + thick)]
    m.add('trim', place(prism(roof, -over, over, TILES)), 40)
    m.add('trim', place(box((0.62, 0.62, 1.5), (w - 0.62, -0.35, RIDGE + 0.1), BRICK)), 40)
    if m.far:
        return
    m.add('trim', place(box((0.78, 0.78, 0.16), (w - 0.62, -0.35, RIDGE + 0.85), STONE)), 40)
    m.add('trim', place(move(lathe([(0, 0), (0.17, 0), (0.13, 0.36), (0, 0.36)], 7, TILES, axis=2), (w - 0.62, -0.35, RIDGE + 0.9))), 50)
    # The door in the middle with a window either side, and one in each gable.
    m.add('trim', place(box((1.06, 0.10, 2.16), (0, d + 0.02, 1.2), WHITE)), 40, casts=False)
    m.add('trim', place(box((0.86, 0.12, 2.02), (0, d + 0.04, 1.14), GREEN)), 40, casts=False)
    m.add('trim', place(box((1.4, 0.8, 0.2), (0, d + 0.42, 0.1), STONE)), 40)
    for x in (-1.62, 1.62):
        m.add('trim', place(box((0.98, 0.10, 1.12), (x, d + 0.01, 1.52), WHITE)), 40, casts=False)
        m.add('glow', place(box((0.78, 0.04, 0.92), (x, d + 0.055, 1.52), GLASS)), SOFT, casts=False)
        m.add('trim', place(box((0.05, 0.05, 0.92), (x, d + 0.07, 1.52), WHITE)), SOFT, casts=False)
        for s in (-1, 1):
            m.add('trim', place(box((0.40, 0.07, 1.12), (x + s * 0.71, d + 0.015, 1.52), GREEN)), 40, casts=False)
    for s in (-1, 1):
        m.add('trim', place(box((0.10, 0.98, 1.02), (s * w, -0.4, 1.55), WHITE)), 40, casts=False)
        m.add('glow', place(box((0.04, 0.80, 0.84), (s * (w + 0.045), -0.4, 1.55), GLASS)), SOFT, casts=False)
        m.add('trim', place(box((0.05, 0.05, 0.84), (s * (w + 0.06), -0.4, 1.55), WHITE)), SOFT, casts=False)


def build(m):
    if m.far:
        # Seen from so far, creases are not worth their corners.
        near = m.add
        m.add = lambda part, solid, sharper=40, casts=True: near(part, solid, max(sharper, 91), casts)
    tower(m)
    gallery(m)
    lantern(m)
    keepers_house(m)


make('prop', build, __file__, paintable=False)
