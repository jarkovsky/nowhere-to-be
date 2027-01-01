# The turf hut: a red boarded gable with white barge boards and one window, and behind it a house that is more hill than
# house, its walls and roof one thick shaggy mound of living turf on a footing of lava stones. A small red porch with
# the door in it stands out of one flank under turf of its own, and a red chimney out of the ridge. It is lit from within at
# night. Its places are those of kit/house: X to the right as you stand in front of the big gable, Y up, Z out of it;
# `smoke` is the top of the chimney and `door` the step before the door.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import add_point, export, start
from kit.far import far_node, seen_as
from kit.house import PANES, TO_MODEL, House, Opening, Place, chance, rect, toned, window
from kit.wayside import rock
from kit.works.base import bake_shade

RED, WHITE, IRON = '#a8392b', '#efece2', '#3a3632'
TURF = ['#66803a', '#6d873d', '#748c41', '#7c9146', '#87974c']
STRAW, SOIL = '#949a53', '#6a5a40'
LAVA = ['#4b494a', '#575453', '#403f42']

FRONT, BACK = 3.6, -4.2
HALF, EAVE, RIDGE = 2.2, 2.05, 4.35
PORCH_Z, PORCH_X, PORCH_HALF, PORCH_EAVE, PORCH_RIDGE = -0.9, 4.15, 0.86, 1.95, 2.95

house = House()


def swell(*at):
    """A slow unevenness of old turf at a place, from -1 to 1."""
    x, y, z = at
    return (math.sin(x * 1.7 + z * 0.9 + 0.4) + math.sin(z * 1.35 - y * 1.1 + 1.9) + math.sin(x * 0.8 - z * 2.3 + y * 1.9)) / 3


def turf(on, rings, salt):
    """A mound of turf skinned over `rings` of points from its foot on one side over the top to its foot on the other,
    each face a green of its own, browner at the foot where the sods show."""
    faces = []
    for r, (one, two) in enumerate(zip(rings, rings[1:])):
        for i in range(len(one) - 1):
            a, b, c, d = one[i], one[i + 1], two[i + 1], two[i]
            # Cut across one way and then the other, so that no crease runs the length of it.
            for k, piece in enumerate(((a, b, c), (a, c, d)) if (r + i) % 2 else ((a, b, d), (b, c, d))):
                mid = (piece[0] + piece[1] + piece[2]) / 3
                # Greener where it is damp and paler where it is dry, in drifts, with a little of its own to each piece.
                dry = 0.5 + 0.36 * swell(mid.x * 0.8, mid.y * 0.9, mid.z * 0.8) + 0.07 * mid.y + 0.3 * (chance(r, i, k, salt) - 0.5)
                tone = STRAW if dry > 1.02 else TURF[max(0, min(4, int(dry * 5)))]
                if mid.y < 0.42:
                    tone = SOIL if chance(r, i, salt) > 0.5 else toned(tone, 0.86)
                faces.append((list(piece), tone))
        faces.append(([one[0], two[0], two[-1], one[-1]], SOIL))
    faces += [(rings[0], TURF[4]), (rings[-1], TURF[4])]
    on.solid(faces, 70)


def tuft(at, out, long, tone):
    """A few blades of grass in one: a three-sided wisp that hangs over an edge or stands on a ridge."""
    at, out = Vector(at), Vector(out).normalized()
    side = out.cross(Vector((0.3, 1, 0.2))).normalized()
    up = side.cross(out).normalized()
    wide = long * 0.42
    foot = [at - out * long * 0.25 + side * wide * a + up * wide * b for a, b in ((-1, -0.4), (1, -0.4), (0, 0.7))]
    tip = at + out * long
    house.solid([(foot, tone)] + [([foot[i], foot[(i + 1) % 3], tip], tone) for i in range(3)], 180)


start()

# The big gable: upright boards, a white window with six panes, and white boards up both edges.
front = Place((0, 0, FRONT), (1, 0, 0))
pane, finish = window(front, 0, 1.62, 0.92, 1.24, PANES[0], WHITE, 0.06, casing=(0.13, WHITE), out=0.05, deep=0.09, bars=(1, 2))
loft, finish_loft = window(front, 0, 3.12, 0.4, 0.4, PANES[1], WHITE, 0.05, casing=(0.09, WHITE), out=0.04, deep=0.07, bars=(1, 1))
edges = [(0.0, -HALF, HALF), (EAVE, -HALF, HALF), (RIDGE, 0, 0)]
house.slab_wall(front, edges, [pane, loft], RED, 0.3)
finish(house)
finish_loft(house)
house.boarded(front, HALF, 0.3, lambda u: EAVE + (RIDGE - EAVE) * (1 - u / HALF) if u < HALF else EAVE, (pane, loft), toned(RED, 0.88), 0.34, 0.07, 0.03)
house.box((-HALF - 0.05, -0.1, FRONT - 0.3), (HALF + 0.05, 0.26, FRONT + 0.07), LAVA[1], bevel=0.04)
slant = Vector((HALF, EAVE - RIDGE, 0)).normalized()
for side in (-1, 1):
    foot = Vector((side * (HALF + 0.3), EAVE - 0.3 * (RIDGE - EAVE) / HALF, FRONT + 0.07))
    house.beam(foot, (side * -0.0, RIDGE + 0.02, FRONT + 0.07), 0.3, 0.3, WHITE, up=(side * (RIDGE - EAVE), HALF, 0), soft=False)
house.box((-0.09, RIDGE - 0.2, FRONT - 0.06), (0.09, RIDGE + 0.26, FRONT + 0.245), WHITE)

# The mound: from the back of that gable to a rounded end behind, wider at its foot than under the eaves.
rings = []
steps = [(FRONT - 0.28, 1.0, 0.04), (FRONT - 0.75, 1.0, 0.1), (2.2, 1.02, 0.12), (1.2, 1.04, 0.06), (0.2, 1.04, 0.0), (-0.8, 1.05, 0.02), (-1.8, 1.04, 0.0), (-2.8, 1.0, -0.12), (-3.6, 0.92, -0.42), (-4.25, 0.76, -1.15), (-4.7, 0.5, -2.3)]
section = [(-3.35, -0.12), (-3.3, 0.55), (-3.08, 1.2), (-2.72, 1.85), (-2.14, 2.6), (-1.42, 3.3), (-0.7, 3.98), (0, 4.42),
           (0.7, 3.98), (1.42, 3.3), (2.14, 2.6), (2.72, 1.85), (3.08, 1.2), (3.3, 0.55), (3.35, -0.12)]
for r, (z, wide, lift) in enumerate(steps):
    ring = []
    for i, (x, y) in enumerate(section):
        high = max(y, 0) / 4.42
        bump = 0.2 * swell(x, y, z) if r else 0.0
        away = 1 + bump * 0.35 + (0.05 * chance(r, i, 3) if r else 0)
        ring.append(Vector((x * wide * away, y + (lift * high ** 0.7 if y > 0 else 0) + (bump if 0 < i < 14 else 0) - (0.1 * math.exp(-((z + 0.3) / 1.8) ** 2) if abs(x) < 0.8 else 0), z + (0.16 * swell(z, x, y) if r > 1 else 0))))
    rings.append(ring)
turf(house, rings, 1.7)
hill = rings

# The porch in the right flank, red like the gable, with a plank door and turf over it.
side = Place((PORCH_X, 0, PORCH_Z), (0, 0, -1))
light, finish_light = window(side, 0, 1.52, 0.3, 0.3, PANES[2], WHITE, 0.03, casing=(0.03, WHITE), out=0.02, deep=0.03, plain=True)
DOOR = '#7a4a2f'
door = Opening(rect(-0.44, 0.14, 0.44, 1.92), [(0.1, 0, WHITE), (0.1, 0.04, WHITE), (0, 0.04, WHITE), (0, -0.07, WHITE)], (DOOR, [light], ()), foot=False)
house.slab_wall(side, [(0.0, -PORCH_HALF, PORCH_HALF), (PORCH_EAVE, -PORCH_HALF, PORCH_HALF), (PORCH_RIDGE, 0, 0)], [door], RED, 0.24)
finish_light(house)
for u in (-0.22, 0.0, 0.22):
    house.bar(side(u, 0.16, -0.07), side(u, 1.32, -0.07), side.out, 0.05, 0.02, toned(DOOR, 0.8))
house.box((0.3, 0.98, -0.08), (0.36, 1.12, -0.02), IRON, side, soft=True)
for s in (-1, 1):
    house.beam(side(s * (PORCH_HALF + 0.16), PORCH_EAVE - 0.18, 0.06 + 0.008 * s), side(0, PORCH_RIDGE + 0.01, 0.06 + 0.008 * s), 0.2, 0.2, WHITE, up=side(s * 1.0, 0.86, 0) - side(0, 0, 0), soft=False)
house.lamp(side, -0.72, 1.72, IRON)
house.box((-0.6, -0.1, 0.0), (0.6, 0.12, 0.62), LAVA[1], side, bevel=0.04)
rings = []
for r, (x, k) in enumerate(((PORCH_X - 0.22, 1.0), (PORCH_X - 0.6, 1.04), (PORCH_X - 1.2, 1.08), (PORCH_X - 2.4, 1.1))):
    outline = [(-1.6, -0.12), (-1.52, 0.7), (-1.28, 1.45), (-0.98, 2.02), (-0.5, 2.62), (0, 3.06), (0.5, 2.62), (0.98, 2.02), (1.28, 1.45), (1.52, 0.7), (1.6, -0.12)]
    ring = []
    for i, (u, v) in enumerate(outline):
        bump = 0.1 * swell(u * 2, v, x * 2) if r and 0 < i < 10 else 0
        ring.append(Vector((x, v * (k if v > 0 else 1) + bump, PORCH_Z - u * k * (1 + bump))))
    rings.append(ring)
turf(house, rings, 4.3)
arm = rings

# Grass along the ridge, over the edge of the big gable, along the porch, and in tufts all over the slopes.
for k in range(17):
    z = FRONT - 0.3 - k * 0.42
    tuft((0.12 * math.sin(k * 2.1), 4.36 - 0.1 * math.exp(-((z + 0.3) / 1.8) ** 2) + (0 if z > -2.6 else (z + 2.6) * 0.32), z), (0.5 * math.sin(k * 1.7), 1.1, 0.4 * math.cos(k * 2.9)), 0.3 + 0.2 * chance(k, 2), TURF[k % 5])
for side_ in (-1, 1):
    for k in range(8):
        t = (k + 0.5) / 8
        x, y = side_ * (HALF + 0.25) * (1 - t), EAVE - 0.05 + (RIDGE + 0.1 - EAVE) * t + 0.12
        tuft((x, y, FRONT - 0.2), (side_ * 0.35, 0.5, 0.85), 0.26 + 0.1 * chance(k, side_, 5), TURF[(k * 2) % 5])
    # Hanging wisps down the slope, thickest near the ridge and all lying the way the rain runs.
    for k in range(12):
        z = 2.9 - 6.0 * (k + chance(k, side_, 7.7)) / 12
        t = chance(k, side_, 9.1) ** 2.2
        x, y = 0.5 + 2.35 * t, 4.12 - 2.3 * t * (0.86 + 0.14 * t)
        if side_ > 0 and abs(z - PORCH_Z) < 1.9 and t > 0.35:
            continue
        tuft((side_ * x * 1.03, y + 0.05, z), (side_ * 0.8, -0.25 - 0.75 * t, 0.2 * math.sin(k)), 0.34 + 0.2 * chance(k, 3.3), TURF[(k * 3) % 5])
for k in range(7):
    tuft((PORCH_X - 0.15, 2.3 + 0.7 * (1 - abs(k - 3) / 3), PORCH_Z + (k - 3) * 0.29), (0.8, 0.5, (k - 3) * 0.12), 0.24, TURF[k % 5])

# Stones along the foot of the walls.
STONES = (
    (-3.35, 3.1, 0.42), (-3.5, 2.2, 0.34), (-3.52, 1.1, 0.4), (-3.55, -0.2, 0.36), (-3.5, -1.5, 0.42), (3.4, 3.0, 0.4), (3.52, 2.0, 0.36), (3.5, 1.1, 0.3),
    (3.6, -2.95, 0.42), (3.2, -3.7, 0.36), (-2.5, 3.55, 0.36), (2.55, 3.6, 0.34), (4.1, 0.85, 0.34), (4.2, -2.6, 0.36),
)
for k, (x, z, size) in enumerate(STONES):
    rock(house, (x, 0.05, z), (size, size * 0.7, size * 0.9), LAVA[k % 3], k, sides=6)

# The chimney.
house.chimney(0, -1.1, 3.6, 5.6, 0.56, 0.56, RED, toned(RED, 1.1))

body = house.node('body')
add_point('smoke', TO_MODEL @ Vector((0, 5.62, -1.1)))
add_point('door', TO_MODEL @ Vector((PORCH_X + 1.0, 0, PORCH_Z)))
bake_shade([body], reach=1.1, darkest=0.55)

# From far away: the mound and the porch in fewer pieces, the two red gables, the door and the stones.
simple = House()
turf(simple, [[ring[i] for i in (0, 1, 2, 4, 7, 10, 12, 13, 14)] for ring in (hill[0], hill[3], hill[7], hill[9], hill[10])], 1.7)
turf(simple, [[ring[i] for i in (0, 1, 2, 5, 8, 9, 10)] for ring in (arm[0], arm[3])], 4.3)
leaf = Opening(rect(-0.44, 0.14, 0.44, 1.92), [(0, 0, DOOR)], DOOR)
for place, half, eave, ridge, edge, holes in ((front, HALF, EAVE, RIDGE, 0.3, []), (side, PORCH_HALF, PORCH_EAVE, PORCH_RIDGE, 0.2, [leaf])):
    simple.slab_wall(place, [(0.0, -half, half), (eave, -half, half), (ridge, 0, 0)], holes, RED, 0.2)
    for s in (-1, 1):
        simple.beam(place(s * (half + edge), eave - edge, 0.05 + 0.02 * s), place(0, ridge, 0.05 + 0.02 * s), edge, edge, WHITE, up=place(s * (ridge - eave), half, 0) - place(0, 0, 0))
simple.box((-0.28, 3.6, -1.38), (0.28, 5.6, -0.82), RED)
simple.box((-HALF - 0.05, -0.1, FRONT - 0.3), (HALF + 0.05, 0.26, FRONT + 0.07), LAVA[1])
simple.box((-0.6, -0.1, 0.0), (0.6, 0.12, 0.62), LAVA[1], side)
for k, (x, z, size) in enumerate(STONES):
    simple.lathe((x, 0.05, z), [(size, -0.42 * size), (size * 0.75, 0.58 * size)], LAVA[k % 3], 5, phase=k)
seen_as([far_node(simple, 'far')], [body])
export('landmark', __file__)
