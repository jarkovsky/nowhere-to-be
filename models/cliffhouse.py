# The village in the cliff: some twenty small rooms of squared sandstone laid in mud, long empty, that fill the floor
# of an alcove 27 m wide and 10 high. A square tower of four storeys nearly touches the rock above, a round one
# tapers beside it, and lower rooms step down from them to a terrace along the edge, with round pits for the fires.
# Doors like a T, windows no wider than a person's shoulders, rows of roof timbers that stick out, broken tops.
# Traced from photographs of the largest one in the south-west. Its floor is at 0 and its front edge at Z 4.6.
#
#   village   all of it, seen from its front
#   glow      the opening of one window high in the square tower, for a warm light at dusk
#   far       what stands in for it from across the basin
#
# Blender -b --factory-startup -P models/cliffhouse.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, Opening, Place, chance, rect, toned, walls  # noqa: E402
from kit.wayside import rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONE, PALE, ROSE = '#b56c45', '#c27c53', '#a65f41'
INSIDE, FLOOR, TIMBER, POLE = '#2e1f19', '#8d6749', '#6f543c', '#8a6e50'
LIT = '#f2b66a'

start()
house = House()
timbers = []


def hole(u, v, wide, high, deep=0.32):
    """A window: a plain hole through the stone, dark inside."""
    return Opening(rect(u - wide / 2, v - high / 2, u + wide / 2, v + high / 2), [(0, 0, '#7d5238'), (0, -deep, INSIDE)], INSIDE)


def room(x, z, wide, deep, top, tone, windows=(), right=(), left=(), foot=-0.3, doors=(), beams=None, broken=0):
    """A room with no roof left on it: four walls round a floor sunk below their top. `windows` are (across, up) or
    (across, up, width, height) in its front, `doors` the middles of doors like a T, `beams` the height of a row of
    roof timbers that stick out, and `broken` how many blocks of a higher storey still stand on its corners."""
    on = walls(wide, deep, x, z)
    holes = {'front': [], 'right': [], 'left': [], 'back': []}
    for name, some in (('front', windows), ('right', right), ('left', left)):
        for one in some:
            u, v, w, h = (*one, 0.42, 0.62)[:4] if len(one) == 2 else one
            holes[name].append(hole(u, v, w, h))
    for u, v in doors:
        holes['front'].append(hole(u, v + 0.72, 0.8, 1.44))
    faces = []
    w, d = wide / 2, deep / 2
    for name, place in on.items():
        half = w if name in ('front', 'back') else d
        house.surface(faces, place, [(foot, -half, half), (top, -half, half)], holes[name], tone, ())
    thick, low = 0.34, top - 0.55
    rings = [[Vector((x + sx * (w - by), y, z + sz * (d - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
             for by, y in ((0, foot), (0, top), (thick, top), (thick, low))]
    faces.append((rings[0], tone))
    for k, shade in ((1, toned(tone, 1.1)), (2, FLOOR)):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(([rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], shade))
    faces.append((rings[3], FLOOR))
    house.solid(faces)
    front = on['front']
    # The narrow foot of a door like a T: the wall comes in on both sides below the knee.
    for u, v in doors:
        for side in (-1, 1):
            a, b = sorted((u + side * 0.41, u + side * 0.2))
            house.box((a, v - 0.01, -0.34), (b, v + 0.66, -0.004), tone, front)
    if beams:
        count = max(2, round(wide / 0.95))
        for k in range(count):
            u = -w + wide * (k + 0.5) / count + 0.12 * (chance(k, x) - 0.5)
            timbers.append((front(u, beams, -0.05), front(u, beams, 0.24 + 0.16 * chance(k, z, 3.0))))
    corners = [(-1, 1), (1, 1), (1, -1), (-1, -1)]
    for k in range(broken):
        sx, sz = corners[(k + int(chance(x, z) * 4)) % 4]
        long, high = 0.7 + wide * 0.3 * chance(k, x, 2.2), 0.4 + 0.7 * chance(k, z, 6.1)
        # A finger inside the faces of the wall it stands on, so that no two lie in one plane.
        zs = sorted((z + sz * (d - 0.03), z + sz * (d - 0.31)))
        w = wide / 2 - 0.03
        # It has come down in a step: higher at the corner than along the wall.
        ring = [(x + sx * w, top - 0.05), (x + sx * (w - long), top - 0.05), (x + sx * (w - long), top + high * 0.45), (x + sx * (w - long * 0.5), top + high * 0.55), (x + sx * (w - long * 0.42), top + high), (x + sx * w, top + high)]
        house.loft([[Vector((a, b, c)) for a, b in ring] for c in zs], tone)


# --- Behind: the high rooms against the rock ---------------------------------------------------------------
room(-1.2, -1.5, 2.76, 2.7, 8.3, PALE, windows=[(0.5, 7.2, 0.5, 0.95), (-0.5, 5.35, 0.34, 0.34), (0.35, 3.7, 0.42, 0.85)], right=[(0.3, 7.1)], left=[(0.0, 6.8)], beams=4.5)
room(1.55, -1.7, 2.86, 2.6, 6.5, STONE, windows=[(-0.45, 5.6), (0.7, 5.6), (0.1, 3.9, 0.42, 0.8)], beams=4.75, broken=1)
room(4.2, -2.0, 2.5, 2.4, 4.7, ROSE, windows=[(-0.4, 3.8), (0.6, 3.8)], broken=1)
room(7.6, -1.3, 3.46, 3.0, 5.5, PALE, windows=[(-1.0, 4.65), (0.9, 4.65)], right=[(0.2, 4.6)], doors=[(0.35, 2.25)], beams=3.55, broken=1)
room(10.6, -1.8, 2.6, 2.6, 3.8, STONE, windows=[(0.2, 2.95)], broken=1)
room(-5.8, -2.4, 2.2, 2.0, 3.6, ROSE, windows=[(0.2, 2.9)], broken=1)
room(-8.6, -2.0, 3.2, 2.4, 2.9, STONE, windows=[(-0.6, 2.2), (0.8, 2.2)], broken=1)
room(-11.6, -1.6, 2.3, 2.2, 2.0, PALE, broken=1)

# --- The round tower -----------------------------------------------------------------------------------------
TOWER = (-3.9, 0, -0.6)
SIDES = 12
tower = [(1.42, -0.3), (1.36, 2.4), (1.24, 4.4), (1.12, 6.1), (0.8, 6.15), (0.8, 5.5)]
house.lathe(TOWER, [(r, h, PALE if k < 3 else toned(PALE, 1.08) if k == 3 else FLOOR) for k, (r, h) in enumerate(tower)], PALE, SIDES, crease=34)
for turn, v, wide, high in ((8, 5.2, 0.36, 0.5), (52, 3.5, 0.36, 0.5), (-40, 4.5, 0.34, 0.4)):
    angle = math.radians(turn)
    out = Vector((math.sin(angle), 0, math.cos(angle)))
    reach = 1.36 - (v - 2.4) * 0.065 + 0.012
    on = Place(Vector(TOWER) + out * reach * math.cos(math.pi / SIDES), Vector((out.z, 0, -out.x)))
    house.box((-wide / 2, v - high / 2, -0.3), (wide / 2, v + high / 2, 0.012), INSIDE, on)

# --- In front: the lower rooms ------------------------------------------------------------------------------
room(-0.4, 1.0, 3.0, 2.3, 3.0, STONE, windows=[(0.9, 2.2)], doors=[(-0.55, 0.75)], broken=1)
room(2.75, 1.0, 3.2, 2.5, 3.6, ROSE, windows=[(-0.9, 2.75), (0.95, 2.75)], beams=1.95)
room(7.2, 1.5, 2.6, 2.4, 2.5, STONE, windows=[(-0.6, 1.75)], broken=1)
room(10.4, 1.1, 3.0, 2.6, 2.9, PALE, windows=[(0.7, 2.1)], doors=[(-0.6, 0.75)])
room(-7.0, 0.6, 2.6, 2.3, 2.2, PALE, windows=[(0.5, 1.5)], broken=1)
room(-9.9, 0.7, 2.7, 2.3, 1.5, STONE, broken=1)

# --- The terrace along the edge, in pieces of their own height, and the round pits in it --------------------
EDGE = [(-12.6, 3.0, 0.7), (-10.0, 3.6, 1.1), (-7.1, 4.1, 0.8), (-4.0, 4.45, 1.45), (-0.8, 4.6, 1.15), (2.4, 4.6, 1.55), (5.7, 4.45, 1.2), (8.8, 4.1, 1.6), (12.3, 3.3, 1.0)]
for k, ((x0, z0, _), (x1, z1, top)) in enumerate(zip(EDGE, EDGE[1:])):
    # Each piece of the wall leans back a little and is filled level behind it.
    back = 1.4
    rings = []
    for x, z in ((x0 - 0.05, z0), (x1 + 0.05, z1)):
        rings.append([Vector((x, -0.6, z + 0.12)), Vector((x, top, z)), Vector((x, top, z - 0.4)), Vector((x, top - 0.35, z - 0.42)), Vector((x, top - 0.35, back)), Vector((x, -0.6, back))])
    tone = toned(STONE, 0.93 + 0.13 * chance(k, 5.5))
    house.loft(rings, [tone, toned(tone, 1.1), tone, FLOOR, FLOOR, tone])
for x, z, r, y in ((5.2, 2.9, 1.25, 0.95), (-4.6, 2.6, 1.3, 0.85)):
    house.lathe((x, y, z), [(r, -0.3, STONE), (r, 0.42, toned(STONE, 1.1)), (r - 0.3, 0.42, FLOOR), (r - 0.3, 0.02, '#4b3527')], STONE, 10, crease=40)
# Walls between them that have come down in steps.
for k, (x, z0, z1, top) in enumerate(((-2.2, 2.2, 4.3, 1.9), (4.1, 2.3, 4.4, 2.1), (8.7, 2.7, 3.9, 2.2))):
    for i in range(2):
        a, b = z0 + (z1 - z0) * i / 2, z0 + (z1 - z0) * (i + 1) / 2
        wide = 0.17 - 0.015 * i
        house.box((x - wide, 0.2, a), (x + wide, top - 0.45 * i, b + 0.02), (ROSE, STONE, PALE)[(k + i) % 3])

# --- What was left behind -----------------------------------------------------------------------------------
for a, b in timbers:
    house.bar(a, b, (0, 1, 0), 0.15, 0.13, TIMBER)
# A ladder up on to the roof of a room, and one that has slid.
for (x, y, z), (tx, ty, tz), rungs in (((3.5, 0.95, 3.4), (3.35, 4.25, 2.2), 8), ((-0.9, 1.0, 3.4), (-1.7, 3.65, 2.1), 6)):
    foot, head = Vector((x, y, z)), Vector((tx, ty, tz))
    across = Vector((0.25, 0, 0.02))
    for side in (-1, 1):
        house.beam(foot + across * side, head + across * side * 0.86, 0.085, 0.085, POLE)
    for k in range(rungs):
        at = foot.lerp(head, (k + 0.7) / (rungs + 0.3))
        house.bar(at - across * 1.25, at + across * 1.25, (0, 0.3, 1), 0.06, 0.05, POLE)
for k, (x, z, size) in enumerate(((-11.6, 2.2, 0.6), (12.4, 1.8, 0.7))):
    rock(house, (x, 0.35, z), (size, size * 0.75, size * 0.8), (STONE, ROSE)[k % 2], salt=k)
village = house.node('village')

# --- One window -----------------------------------------------------------------------------------------------
house.box((-0.7 - 0.24, 7.2 - 0.46, -0.45), (-0.7 + 0.24, 7.2 + 0.46, -0.442), LIT)
glow = house.node('glow', origin=(-0.7, 7.2, -0.445))

# --- From afar -------------------------------------------------------------------------------------------------
for x, z, w, d, top, tone in ((-1.2, -1.5, 2.7, 2.7, 8.3, PALE), (1.55, -1.7, 2.8, 2.6, 6.5, STONE), (4.2, -2, 2.5, 2.4, 4.7, ROSE), (7.6, -1.3, 3.4, 3, 5.6, PALE), (10.6, -1.8, 2.6, 2.6, 4.0, STONE),
                              (-3.9, -0.6, 2.4, 2.4, 6.1, PALE), (-8, -1.8, 5, 2.4, 3.1, ROSE), (1.2, 1.0, 6.2, 2.5, 3.3, STONE), (8.95, 1.3, 5.9, 2.6, 2.7, PALE), (-8.6, 0.7, 5.6, 2.3, 1.9, STONE), (0, 2.9, 24, 2.6, 1.2, STONE)):
    house.box((x - w / 2, -0.4, z - d / 2), (x + w / 2, top, z + d / 2), tone)
for u, v, z in ((-0.7, 7.2, -0.13), (1.7, 5.6, -0.38), (6.6, 4.65, 0.22), (8.5, 4.65, 0.22), (3.7, 2.7, 2.27), (-0.9, 1.5, 2.27)):
    house.box((u - 0.26, v - 0.42, z - 0.02), (u + 0.26, v + 0.42, z + 0.02), INSIDE)
far = house.node('far')

bake_shade([village], reach=1.8, darkest=0.45)
bake_shade([far], reach=1.8, darkest=0.55)
export('prop', __file__)
