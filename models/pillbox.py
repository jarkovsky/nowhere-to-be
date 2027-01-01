# A řopík: the light pillbox of 1937 (LO vz. 37, type A-160) of the Czechoslovak border, as they stand along the
# ridge of the Orlické hory. A low block of concrete cast in one piece, its edges rolled; a firing slit in either
# flank, each hidden from the front behind an "ear" that stands out of the corner; a bank of earth and stone heaped
# against the front; the way in at the back, behind a grille.
#
# Traced from the pillbox B/320 on Komáří vrch (two photographs on Wikimedia Commons, of a flank square on and of the
# front corner), with the backs of D1a/83 near Sedloňov and B/45 near Kunvald for the way in. What was measured from
# them, the block standing 2.3 m out of the ground:
#   the block     4 m wide at the back and 5.6 m at the front, 4.4 m deep: the flanks are swept back by 10 degrees
#                 each, so that the two slits fire along the line 160 degrees apart; the roof's edge rolled over 0.45 m
#   the ears      round, 1.6 m through, domed, as high as the roof
#   the slits     0.8 m square at the face of the wall, stepped in twice to a steel plate; 1.15 m over the ground
#   the way in    0.7 m by 1.25 m, off the middle of the back, with a small slit beside it that covers it
#   on the roof   moss, the stub of the periscope's tube, and iron hooks round the edge that held the camouflage nets
#
#   pillbox   all of it, going 0.5 m into the ground so that it stands on a slope
#   far       the same outline, plain
#
# Its frame is that of src/world/landmarks/bunkers.js: the origin on the ground in its middle, the way in to +Z and
# the bank, towards the border, to -Z.
#
# Blender -b --factory-startup -P models/pillbox.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block, offset  # noqa: E402
from kit.house import House, Opening, Place, even_walls, rect  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.wayside import mound, rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CONCRETE, ROLL, MOSS = '#a59f92', '#918b7e', '#6f7549'
STEP, STEEL, HOLE, IRON = '#8a8479', '#6b4c3b', '#1f1d1b', '#4d4038'
GRASS, STONES = '#98a677', ['#8c877d', '#9b958b', '#7d786f']

BACK, FRONT, HALF, SWEEP = 2.1, -2.3, 2.0, math.tan(math.radians(10))
PLAN = [(-HALF, BACK), (HALF, BACK), (HALF + (BACK - FRONT) * SWEEP, FRONT), (-HALF - (BACK - FRONT) * SWEEP, FRONT)]
LOW, WALL, ROUND, CROWN = -0.5, 1.85, 0.45, 2.38
STEPS = 3  # the sides a corner is turned in
EAR = (HALF + (BACK + 1.45) * SWEEP + 0.3, -1.45)  # the middle of the right ear


def softened(outline, radius, steps=STEPS):
    """The outline with every corner turned in an arc of `steps` sides."""
    out = []
    for i, here in enumerate(outline):
        here = Vector(here)
        a = (here - Vector(outline[i - 1])).normalized()
        b = (Vector(outline[(i + 1) % len(outline)]) - here).normalized()
        turn = math.atan2(a.x * b.y - a.y * b.x, a.dot(b))
        first = here - a * (radius * math.tan(abs(turn) / 2))
        centre = first + Vector((-a.y, a.x)) * (radius if turn > 0 else -radius)
        spoke = first - centre
        for k in range(steps + 1):
            c, s = math.cos(turn * k / steps), math.sin(turn * k / steps)
            out.append((centre.x + spoke.x * c - spoke.y * s, centre.y + spoke.x * s + spoke.y * c))
    return out


def ring(inset, height, radius):
    return [Vector((x, height, z)) for x, z in softened(offset(PLAN, -inset), radius)]


def slit(u, v=1.15):
    """A firing slit about (u, v): stepped in twice through the concrete to a steel plate with the hole in it."""
    return Opening(rect(u - 0.15, v - 0.12, u + 0.15, v + 0.12), [(0.24, 0.0, STEP), (0.24, -0.14, STEP), (0.12, -0.14, STEEL), (0.12, -0.3, STEEL), (0.0, -0.3, STEEL)], HOLE)


def body(house):
    """The block: its four walls with what is cut in them, the corners between turned, and the roof rolled over."""
    foot, head = ring(0.0, LOW, 0.5), ring(0.0, WALL, 0.5)
    count, each = len(foot), STEPS + 1
    faces = []
    for wall in range(4):
        i = wall * each + STEPS
        j = (i + 1) % count
        long = (foot[j] - foot[i]).length
        place = Place((foot[i].x, 0.0, foot[i].z), foot[j] - foot[i])
        walls.append((place, long))
        # Along a flank a slit is 2 m from the back corner, behind the ear.
        cut = {0: [Opening(rect(long / 2 - 1.2, 0.3, long / 2 - 0.5, 1.55), [(0.0, 0.0, STEP), (0.0, -0.34, STEP)], HOLE),
                   Opening(rect(long / 2 + 0.35, 1.1, long / 2 + 0.53, 1.28), [(0.07, 0.0, STEP), (0.07, -0.1, STEP), (0.0, -0.1, STEP)], HOLE)],
               1: [slit(1.45)], 3: [slit(long - 1.45)]}.get(wall, [])
        house.surface(faces, place, [(LOW, 0.0, long), (WALL, 0.0, long)], cut, CONCRETE, (0.7,))
        if wall == 0:
            # The grille in the way in.
            for u in (long / 2 - 1.03, long / 2 - 0.85, long / 2 - 0.67):
                bars.append((place(u, 0.3, -0.26), place(u, 1.55, -0.26), place.out))
            for v in (0.7, 1.15):
                bars.append((place(long / 2 - 1.2, v, -0.26), place(long / 2 - 0.5, v, -0.26), place.out))
        # The corner after it.
        for k in range(STEPS):
            a, b = (i + 1 + k) % count, (i + 2 + k) % count
            faces.append(([foot[a], foot[b], head[b], head[a]], CONCRETE))
    faces.append((foot, CONCRETE))
    # The roof: its edge rolled over a quarter of a round, then a low crown with the moss on it.
    rings = [head]
    for k in (1, 2, 3):
        turn = math.radians(30 * k)
        rings.append(ring(ROUND * (1 - math.cos(turn)), WALL + ROUND * math.sin(turn), 0.5 - 0.2 * k / 3))
    rings.append(ring(ROUND + 0.9, CROWN, 0.3))
    for band, (one, two) in enumerate(zip(rings, rings[1:])):
        for i in range(count):
            j = (i + 1) % count
            faces.append(([one[i], one[j], two[j], two[i]], (CONCRETE, ROLL, ROLL, MOSS)[band]))
    faces.append((rings[-1], MOSS))
    house.solid(faces, 40)
    return rings


def ear(house, side, sides=10):
    house.lathe((side * EAR[0], 0.0, EAR[1]), [(0.8, LOW), (0.8, 1.55), (0.74, 1.86, ROLL), (0.56, 2.1), (0.3, 2.22), (0.0, 2.26)], CONCRETE, sides, 50)


def heap(house, sides=10):
    """The bank against the front: earth grassed over, with the stones it was packed with showing at its foot."""
    mound(house, (0.0, -0.2, FRONT), (3.9, 1.75, 2.5), GRASS, 3, sides)


start()
house = House()
bars, walls = [], []
rings = body(house)
for at, to, out in bars:
    house.bar(at, to, out, 0.04, 0.03, STEEL)
for side in (-1, 1):
    ear(house, side)

# The hooks for the camouflage nets, round the edge of the roof: each an iron rod bent over.
edge, top = rings[1], rings[3]
for i in (1, 5, 9, 13, 15, 3, 7, 11):
    j = (i + 1) % len(edge)
    low, high = (edge[i] + edge[j]) / 2, (top[i] + top[j]) / 2
    away = (low - high).normalized()
    foot = high + (low - high) * 0.4
    house.pipe([foot - Vector((0, 0.05, 0)), foot + away * 0.1 + Vector((0, 0.2, 0)), foot + away * 0.27 + Vector((0, 0.14, 0))], 0.017, IRON, 3)
# The stub of the periscope's tube.
house.lathe((0.9, CROWN - 0.05, 0.5), [(0.085, 0.0), (0.085, 0.2), (0.11, 0.2), (0.11, 0.26), (0.0, 0.27)], IRON, 6, 50)

heap(house)
# The stones lie in the bank, a third of the way up it, so that none is left in the air where the ground falls away.
stones = []
for k, (turn, size) in enumerate(((38, 0.42), (74, 0.34), (113, 0.46), (149, 0.36))):
    x, z = 3.9 * 0.86 * math.cos(math.radians(turn)), FRONT - 2.5 * 0.86 * math.sin(math.radians(turn))
    rock(house, (x, 0.32, z), (size, size * 0.7, size * 0.85), STONES[k % 3], k + 2, 5)
    stones.append((x, z, size, STONES[k % 3]))
whole = house.node('pillbox')

# --- The far shape ---------------------------------------------------------------------------------------------------------
# The block with its roof's concrete rim round the moss, the ears, the same bank with a block for each stone in it, and
# a dark slab on the wall for the way in and for each slit with its steel plate: what is cut into the concrete is too shallow to be missed from far off, but its shade is not.
block(house, softened(PLAN, 0.5, 1), LOW, WALL + 0.35, CONCRETE)
block(house, offset(PLAN, -ROUND), WALL, CROWN, MOSS)
for side in (-1, 1):
    house.lathe((side * EAR[0], 0.0, EAR[1]), [(0.8, LOW), (0.8, 1.6), (0.6, 2.08), (0.0, 2.26)], CONCRETE, 10, 50)
heap(house)
for x, z, size, tone in stones:
    house.box((x - size * 0.85, 0.32 - size * 0.4, z - size * 0.72), (x + size * 0.85, 0.32 + size * 0.56, z + size * 0.72), tone)
(back, long), (right, _), _, (left, reach) = walls
house.box((long / 2 - 1.2, 0.3, -0.02), (long / 2 - 0.5, 1.55, 0.02), HOLE, back)
for wall, u in ((right, 1.45), (left, reach - 1.45)):
    house.box((u - 0.39, 1.15 - 0.36, -0.02), (u + 0.39, 1.15 + 0.36, 0.02), STEP, wall)
    house.box((u - 0.27, 1.15 - 0.24, 0.0), (u + 0.27, 1.15 + 0.24, 0.04), STEEL, wall)
far = house.node('far')

bake_shade([whole], reach=1.0, darkest=0.5)
bake_shade([far], reach=1.2, darkest=0.6)
even_walls(whole, CONCRETE, [(0.0, 0.74), (0.6, 0.93), (1.3, 1.0), (WALL, 1.0)])
take_after(far, [whole])
for node in (whole, far):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('prop', __file__)
