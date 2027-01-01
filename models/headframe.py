# The headframe over a mine's shaft: a tower of riveted lattice steel, two raking legs that lean back towards
# the winding house and take the pull of the ropes, and on the deck at its top two sheaves side by side under
# a bent tin roof with snow on it. Between its feet are the concrete collar of the shaft, the steps up to the
# cage and the guides the cage runs between.
#
#   body      all that stands still
#   wheel, wheel.b   the two sheaves, which draw one shape, each about its axle: they turn opposite ways
#   cage      the cage, its floor at its origin, where it stands when it is up
#   far.body  what stands still, as it is drawn from far off
#
# Its places are those in src/world/landmarks/mtnyard.js, about the middle of the shaft with the winding
# house in front (see kit/house): the cage goes down under the first sheave, a counterweight under the other.
#
# Blender -b --factory-startup -P models/headframe.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import LAMP, TO_MODEL, House, Place, toned  # noqa: E402
from kit.mines import spun  # noqa: E402
from kit.works.base import add_copy, bake_shade  # noqa: E402

OXIDE, DARK, CONCRETE = '#94503c', '#3d4447', '#b0aca1'
PLATE = toned(OXIDE, 0.82)
GRATE, YELLOW, TIN, SNOW, PIT = '#565d60', '#e2b23a', '#6b7274', '#eef3f8', '#1d1b19'

#: Where the deck's top is, how high the feet stand on their concrete, and where the sheaves turn.
DECK, FOOT = 12.75, 0.4
HUB, RADIUS, APART = Vector((0, 14.5, 1.5)), 1.5, 0.4
#: The heights the tower is tied across at, and half its width there across (x) and along (z) the ropes.
LEVELS = [FOOT, 3.6, 6.7, 9.7, DECK - 0.45]
CAGE = (-APART, 1.05, 0.0)

start()
house = House()


def share(y):
    return (y - FOOT) / (LEVELS[-1] - FOOT)


def corner(sx, sz, y):
    """The middle of a leg of the tower at the height `y`."""
    t = share(y)
    return Vector((sx * (1.7 - 0.6 * t), y, sz * (1.9 - 0.65 * t)))


def strut(a, b, wide=0.09, high=None, colour=OXIDE, soft=True):
    """A slender member of the frame, however it leans."""
    way = (Vector(b) - Vector(a)).normalized()
    house.beam(a, b, wide, high or wide, colour, up=(0, 0, 1) if abs(way.y) > 0.95 else (0, 1, 0), soft=soft)


def brace(a, b, out, wide=0.11, thick=0.05):
    """An angle iron laid flat against the side that faces `out`."""
    house.bar(a, b, out, wide, thick, OXIDE)


def rivet(at, out, size=0.026):
    """The round head of a rivet, as a small blunt pyramid."""
    out = Vector(out).normalized()
    side = out.orthogonal().normalized()
    up = out.cross(side)
    ring = [Vector(at) + side * (size * a) + up * (size * b) for a, b in ((-1, -0.7), (1, -0.7), (0, 1.1))]
    tip = Vector(at) + out * size * 0.8
    faces = [(ring, OXIDE)] + [([ring[i], ring[(i + 1) % 3], tip], OXIDE) for i in range(3)]
    house.solid(faces, 180)


def gusset(at, right, out, wide, high, rivets=True):
    """The plate that joins what meets at `at`, facing `out`, riveted at its corners."""
    place = Place(at, right, Vector(out).cross(Vector(right)))
    w, h = wide / 2, high / 2
    outline = [(-w, -h), (w, -h), (w, h), (-w, h)]
    if rivets:
        cut = min(w, h) * 0.4
        outline = [(-w + cut, -h), (w - cut, -h), (w, -h + cut), (w, h - cut), (w - cut, h), (-w + cut, h), (-w, h - cut), (-w, -h + cut)]
    house.plate(place, outline, -0.02, 0.02, PLATE, 50)
    if rivets:
        for a in (-1, 1):
            for b in (-1, 1):
                rivet(place(a * (w - 0.1), b * (h - 0.13), 0.018), place.out)


# The tower's four legs, tied and braced crosswise on every side. The lowest panel to the yard is open, where the cage is
# stepped into, under a beam of its own.
CORNERS = [(-1, -1), (-1, 1), (1, 1), (1, -1)]
for sx, sz in CORNERS:
    house.beam(corner(sx, sz, FOOT - 0.05), corner(sx, sz, LEVELS[-1] + 0.1), 0.26, 0.26, OXIDE, up=(0, 0, 1), soft=False)
for k, (sx, sz) in enumerate(CORNERS):
    tx, tz = CORNERS[(k + 1) % 4]
    out = Vector((sx + tx, 0, sz + tz)).normalized()
    right = Vector((0, 1, 0)).cross(out)
    door = sx == tx == -1
    for i, y in enumerate(LEVELS):
        a, b = corner(sx, sz, y), corner(tx, tz, y)
        if 0 < i < len(LEVELS) - 1:
            strut(a, b, 0.16, 0.2, soft=i > 1)
        if i + 1 < len(LEVELS) and not (door and i == 0):
            c, d = corner(sx, sz, LEVELS[i + 1]), corner(tx, tz, LEVELS[i + 1])
            # The two braces lie one behind the other, bolted together where they cross.
            brace(a + out * 0.02, d + out * 0.02, out)
            brace(b - out * 0.02, c - out * 0.02, -out)
            if i == 0:
                gusset((a + b + c + d) / 4 + out * 0.055, right, out, 0.3, 0.3, False)
        if i == 1:
            for end, other in ((a, b), (b, a)):
                inward = (other - end).normalized()
                gusset(end + inward * 0.2 + out * 0.145, right, out, 0.62, 0.56)
for sx, sz in CORNERS:
    at = corner(sx, sz, FOOT)
    house.box((at.x - 0.42, -0.25, at.z - 0.42), (at.x + 0.42, FOOT - 0.06, at.z + 0.42), CONCRETE)
    house.box((at.x - 0.27, FOOT - 0.08, at.z - 0.27), (at.x + 0.27, FOOT, at.z + 0.27), DARK, soft=True)

# The raking legs, each a girder of two chords with lacing between them, slimmest at its two ends, and the two braced together.
ENDS = {side: (Vector((side * 1.8, FOOT, 9.4)), Vector((side * 1.22, DECK - 0.4, 2.55))) for side in (-1, 1)}


def rake(side, t, edge=0.0):
    """A point on a raking leg, `t` of the way up: its upper chord (`edge` 1), its lower one (-1) or its middle."""
    foot, top = ENDS[side]
    way = (top - foot).normalized()
    off = Vector((0, -way.z, way.y))
    if off.y < 0:
        off = -off
    deep = 0.12 + 0.28 * min(1, t / 0.3, (1 - t) / 0.16)
    return foot + (top - foot) * t + off * (deep * edge)


PIECES = 9
for side in (-1, 1):
    for edge in (-1, 1):
        line = [rake(side, t, edge) for t in (0, 0.3, 0.84, 1)]
        side_on = Vector((0.1, 0, 0))
        flat = Vector((0, 0.045, 0.045))
        house.loft([[at - side_on - flat, at + side_on - flat, at + side_on + flat, at - side_on + flat] for at in line], OXIDE, 180)
    for k in range(PIECES):
        a, b = k / PIECES, (k + 1) / PIECES
        edge = 1 if k % 2 else -1
        house.bar(rake(side, a, edge), rake(side, b, -edge), (side, 0, 0), 0.12, 0.05, OXIDE)
    foot = ENDS[side][0]
    house.box((foot.x - 0.5, -0.25, foot.z - 0.55), (foot.x + 0.5, FOOT - 0.06, foot.z + 0.55), CONCRETE)
    house.box((foot.x - 0.3, FOOT - 0.08, foot.z - 0.36), (foot.x + 0.3, FOOT + 0.02, foot.z + 0.36), DARK, soft=True)
    # A tie from the leg to the tower, half way up.
    strut(rake(side, 0.53, -1), corner(side, 1, LEVELS[2]), 0.16, 0.2)
for a in (0.27, 0.53, 0.79):
    strut(rake(-1, a), rake(1, a), 0.16, 0.2)
for a, b in ((0.04, 0.27), (0.27, 0.53), (0.53, 0.79), (0.79, 0.99)):
    brace(rake(-1, a, 0.3), rake(1, b, 0.3), (0, 0.5, 0.86))
    brace(rake(1, a, -0.3), rake(-1, b, -0.3), (0, -0.5, -0.86))

# The deck, with a slot in it for the two ropes, on a girder all round.
X, SOUTH, NORTH = 1.62, 3.55, -1.6
for z0, z1 in ((NORTH, -0.2), (0.2, SOUTH)):
    house.box((-X, DECK - 0.08, z0), (X, DECK, z1), GRATE)
for x in (-X, X):
    house.box((x - 0.07, DECK - 0.42, NORTH - 0.07), (x + 0.07, DECK + 0.05, SOUTH + 0.07), OXIDE)
for z in (NORTH, SOUTH):
    house.box((-X + 0.07, DECK - 0.42, z - 0.07), (X - 0.07, DECK + 0.05, z + 0.07), OXIDE)
# The beam the raking legs carry it by.
house.box((-X + 0.07, DECK - 0.6, 2.36), (X - 0.07, DECK - 0.07, 2.74), OXIDE)


def railing(points, y, gap=1.3):
    """A rail with another at knee height, on posts no further apart than `gap`."""
    for turn, (a, b) in enumerate(zip(points, points[1:])):
        # Where two rails meet at a corner, one lies a little higher than the other.
        a, b = Vector((a[0], y, a[1])), Vector((b[0], y, b[1]))
        lift = 0.008 * (turn % 2)
        for up, thick in ((1.05, 0.055), (0.55, 0.04)):
            strut(a + Vector((0, up + lift, 0)), b + Vector((0, up + lift, 0)), thick, colour=YELLOW)
        count = max(1, math.ceil((b - a).length / gap))
        for k in range(count + 1 if b == Vector((points[-1][0], y, points[-1][1])) else count):
            at = a.lerp(b, k / count)
            strut(at, at + Vector((0, 1.05, 0)), 0.07, colour=YELLOW)


# A gap in the rail on the side to the yard, where the ladder comes up.
railing([(-X, -1.05), (-X, NORTH), (X, NORTH), (X, SOUTH), (-X, SOUTH), (-X, -0.35)], DECK + 0.04)

# The bearings the sheaves' axle turns in, on three stout stands.
for x in (-0.82, 0.0, 0.82):
    side = Place((x, 0, HUB.z), (0, 0, 1))
    house.plate(side, [(-0.72, DECK - 0.02), (0.72, DECK - 0.02), (0.2, HUB.y + 0.02), (-0.2, HUB.y + 0.02)], -0.07, 0.07, PLATE)
    house.box((x - 0.12, HUB.y - 0.05, HUB.z - 0.24), (x + 0.12, HUB.y + 0.2, HUB.z + 0.24), DARK, soft=True)

# The tin roof over the sheaves, bent to follow them, on four posts, with snow lying on the top of it.
SPAN, RISE, EAVES = 2.6, 1.15, 15.35
BEND = (SPAN * SPAN + RISE * RISE) / (2 * RISE)
WIDE = 1.75


def vault(t, up=0.0):
    """A point across the roof, `t` from -1 at its north edge to 1 at its south one, as (z, y)."""
    turn = math.asin(SPAN / BEND) * t
    r = BEND + up
    return HUB.z + math.sin(turn) * r, EAVES + RISE - BEND + math.cos(turn) * r


def shell(x0, x1, t0, t1, low, high, colour, steps, thin=0.0, crease=40):
    """A bent sheet between two places across and two along, `thin` where its edges run out."""
    turns = [t0 + (t1 - t0) * k / steps for k in range(steps + 1)]
    ring = [vault(t, low) for t in turns] + [vault(t, low + thin if t in (t0, t1) and thin else high) for t in reversed(turns)]
    house.loft([[Vector((x, y, z)) for z, y in ring] for x in (x0, x1)], colour, crease)


shell(-WIDE, WIDE, -1, 1, 0.0, 0.07, TIN, 9)
shell(-WIDE + 0.16, WIDE - 0.16, -0.72, 0.8, 0.05, 0.2, SNOW, 7, 0.04, 60)
for x in (-WIDE + 0.3, WIDE - 0.3):
    shell(x - 0.05, x + 0.05, -0.97, 0.97, -0.13, 0.02, OXIDE, 6, crease=180)
    for t in (-0.78, 0.78):
        z, y = vault(t)
        house.beam((x, DECK - 0.1, z), (x, y - 0.04, z), 0.12, 0.12, OXIDE, up=(0, 0, 1))
        inner = vault(t * 0.45)
        strut((x, y - 0.95, z), (x, inner[1] - 0.06, inner[0]), 0.07)

# A lamp under the roof, and one over the way into the cage.
for at in ((-WIDE + 0.3, vault(-0.78)[1] - 0.5, vault(-0.78)[0]), (corner(-1, 0, 3.6).x, 3.6, 0.0)):
    x, y, z = at
    house.box((x - 0.44, y - 0.09, z - 0.13), (x - 0.02, y - 0.02, z + 0.13), DARK, soft=True)
    house.box((x - 0.41, y - 0.2, z - 0.1), (x - 0.23, y - 0.08, z + 0.1), LAMP)


# The ladders, from the ground to the landing and on up to the deck, and the landing half way with its own rail.
def ladder(x, z, y0, y1, step=0.55):
    for side in (-0.22, 0.22):
        strut((x, y0, z + side), (x, y1, z + side), 0.05, 0.06, YELLOW)
    for k in range(1, int((y1 - y0) / step)):
        y = y0 + k * step
        house.bar((x, y, z - 0.21), (x, y, z + 0.21), (1, 0, 0), 0.05, 0.03, DARK)


LANDING = LEVELS[2] + 0.16
edge = corner(-1, 0, LEVELS[2]).x
house.box((-2.35, LANDING - 0.1, -1.05), (edge + 0.05, LANDING, 0.92), GRATE)
for z in (-0.92, 0.8):
    house.plate(Place((0, 0, z), (1, 0, 0)), [(edge, LANDING - 0.75), (edge, LANDING - 0.08), (-2.3, LANDING - 0.08), (-2.3, LANDING - 0.18)], -0.04, 0.04, OXIDE)
railing([(edge - 0.12, 0.88), (-2.31, 0.88), (-2.31, -1.01), (edge - 0.12, -1.01)], LANDING)
ladder(-2.02, 1.25, 0.0, LANDING + 1.05)
ladder(-X - 0.12, -0.7, LANDING, DECK + 1.15)
for y in (4.2,):
    for z in (1.03, 1.47):
        strut((-2.02, y, z), (corner(-1, 1, y).x, y, min(z + 0.35, corner(-1, 1, y).z)), 0.05)
for z in (-0.92, -0.48):
    strut((-X - 0.12, 9.7, z), (corner(-1, 0, 9.7).x, 9.7, z), 0.05)

# The shaft: its collar, the dark of it, and the steps up to the cage.
WELL_X, WELL_Z, RIM = 1.02, 0.86, 1.0
for sx in (-1, 1):
    xs = sorted((sx * WELL_X, sx * 1.4))
    house.box((xs[0], -0.25, -1.24), (xs[1], RIM, 1.24), CONCRETE)
for sz in (-1, 1):
    zs = sorted((sz * WELL_Z, sz * 1.235))
    house.box((-WELL_X - 0.02, -0.25, zs[0]), (WELL_X + 0.02, RIM - 0.006, zs[1]), CONCRETE)
house.box((-WELL_X - 0.02, 0.3, -WELL_Z - 0.02), (WELL_X + 0.02, 0.6, WELL_Z + 0.02), PIT, soft=True)
for k in range(3):
    x = -1.39 - 0.26 * k
    house.box((x - 0.29, 0.62 - 0.29 * k, -0.62), (x, 0.7 - 0.29 * k, 0.62), GRATE, soft=True)
for z in (-0.6, 0.6):
    house.plate(Place((0, 0, z), (1, 0, 0)), [(-1.38, 0.38), (-1.38, 0.73), (-2.22, -0.12), (-1.92, -0.12)], -0.03, 0.03, YELLOW)

# The guides, held at every level by a beam across the tower.
for z in (-0.66, 0.66):
    strut((CAGE[0], 0.5, z), (CAGE[0], DECK - 0.1, z), 0.1, colour=DARK)
    for y in LEVELS[1:]:
        x = corner(1, 1, y).x
        strut((-x, y, z + math.copysign(0.09, z)), (x, y, z + math.copysign(0.09, z)), 0.1, 0.16, PLATE)

body = house.node('body')


# A sheave: a grooved rim on six spokes, round its hub.
spun(house, HUB, [(RADIUS - 0.15, -0.08), (RADIUS + 0.06, -0.09), (RADIUS - 0.02, 0.0), (RADIUS + 0.06, 0.09), (RADIUS - 0.15, 0.08)], 22,
     [OXIDE, DARK, DARK, OXIDE, OXIDE])
for k in range(6):
    turn = math.pi * k / 3
    way = Vector((0, math.cos(turn), math.sin(turn)))
    across = Vector((0, -way.z, way.y))
    rings = []
    for r, wide, thick in ((0.16, 0.075, 0.05), (RADIUS - 0.13, 0.045, 0.035)):
        at = HUB + way * r
        rings.append([at + across * (wide * a) + Vector((thick * b, 0, 0)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    house.loft(rings, OXIDE, 180)
spun(house, HUB, [(0.05, -0.16), (0.2, -0.16), (0.2, 0.16), (0.05, 0.16)], 8, DARK)
# The axle, which goes round with it.
spun(house, HUB, [(0.001, -0.42), (0.075, -0.42), (0.075, 0.42), (0.001, 0.42)], 6, '#8b9294')
wheel = house.node('wheel', HUB)
wheel.location = TO_MODEL @ (HUB - Vector((APART, 0, 0)))
second = add_copy('wheel.b', wheel, TO_MODEL @ (HUB + Vector((APART, 0, 0))))

# The cage: a steel frame with sheet up its two ends, hung from a bridle, a barred gate to the yard.
cx, cy, cz = CAGE
HALF, HIGH = 0.5, 2.05


def at(x, y, z):
    return Vector((cx + x, cy + y, cz + z))


house.box((cx - HALF - 0.01, cy - 0.12, cz - HALF - 0.01), (cx + HALF + 0.01, cy, cz + HALF + 0.01), DARK, soft=True)
house.box((cx - HALF - 0.05, cy + HIGH, cz - HALF - 0.05), (cx + HALF + 0.05, cy + HIGH + 0.13, cz + HALF + 0.05), OXIDE)
for sx in (-1, 1):
    for sz in (-1, 1):
        strut(at(sx * 0.46, -0.05, sz * 0.46), at(sx * 0.46, HIGH + 0.02, sz * 0.46), 0.07, colour=OXIDE)
for sz in (-1, 1):
    zs = sorted((sz * 0.445, sz * 0.475))
    house.box((cx - 0.44, cy + 0.02, cz + zs[0]), (cx + 0.44, cy + 1.15, cz + zs[1]), '#7f8789')
    for y in (1.4, 1.7):
        strut(at(-0.44, y, sz * 0.46), at(0.44, y, sz * 0.46), 0.05, colour=OXIDE)
    # The shoes that run on the guides.
    for y in (HIGH - 0.1,):
        house.box((cx - 0.13, cy + y - 0.12, cz + min(sz * 0.49, sz * 0.63)), (cx + 0.13, cy + y + 0.12, cz + max(sz * 0.49, sz * 0.63)), DARK, soft=True)
    strut(at(0, HIGH + 0.1, sz * 0.4), at(0, 2.5, 0), 0.06, colour=DARK)
house.box((cx + 0.44, cy + 0.02, cz - 0.42), (cx + 0.48, cy + HIGH - 0.05, cz + 0.42), '#7f8789')
for y in (0.12, 0.62, 1.12):
    strut(at(-0.47, y, -0.45), at(-0.47, y, 0.45), 0.06, 0.05, YELLOW)
for z in (-0.18, 0.18):
    strut(at(-0.47, 0.12, z), at(-0.47, 1.12, z), 0.045, colour=YELLOW)
house.box((cx - 0.07, cy + 2.42, cz - 0.07), (cx + 0.07, cy + 2.58, cz + 0.07), DARK, soft=True)
cage = house.node('cage', CAGE)

# The sheaves and the cage are shaded where they stand, but the ropes' slot and the shaft move past them: only gently.
bake_shade([body, wheel, cage], reach=0.9, darkest=0.55)

# --- From far off: the legs and every brace still there, but each a lath of three sides and no plate, rivet or step -----------------------------
house = plain = House()


def lath(a, b, wide=0.14, colour=OXIDE):
    a, b = Vector(a), Vector(b)
    way = (b - a).normalized()
    side = way.orthogonal().normalized()
    other = way.cross(side)
    plain.loft([[at + (side * math.cos(t) + other * math.sin(t)) * wide * 0.62 for t in (0, 2 * math.pi / 3, 4 * math.pi / 3)] for at in (a, b)], colour, 180)


for sx, sz in CORNERS:
    plain.beam(corner(sx, sz, 0.0), corner(sx, sz, LEVELS[-1] + 0.1), 0.26, 0.26, OXIDE, up=(0, 0, 1), soft=False)
    at = corner(sx, sz, FOOT)
    plain.box((at.x - 0.42, -0.25, at.z - 0.42), (at.x + 0.42, FOOT - 0.03, at.z + 0.42), CONCRETE)
for k, (sx, sz) in enumerate(CORNERS):
    tx, tz = CORNERS[(k + 1) % 4]
    for i, y in enumerate(LEVELS[:-1]):
        if i:
            lath(corner(sx, sz, y), corner(tx, tz, y), 0.2)
        if i or not sx == tx == -1:
            lath(corner(sx, sz, y), corner(tx, tz, LEVELS[i + 1]), 0.12)
            lath(corner(tx, tz, y), corner(sx, sz, LEVELS[i + 1]), 0.12)
for side in (-1, 1):
    for edge in (-1, 1):
        line = [rake(side, t, edge) for t in (0, 0.3, 0.84, 1)]
        for a, b in zip(line, line[1:]):
            lath(a, b, 0.18)
    for k in range(PIECES):
        edge = 1 if k % 2 else -1
        lath(rake(side, k / PIECES, edge), rake(side, (k + 1) / PIECES, -edge), 0.1)
    foot = ENDS[side][0]
    plain.box((foot.x - 0.5, -0.25, foot.z - 0.55), (foot.x + 0.5, FOOT - 0.03, foot.z + 0.55), CONCRETE)
    lath(rake(side, 0.53, -1), corner(side, 1, LEVELS[2]), 0.18)
for a in (0.27, 0.53, 0.79):
    lath(rake(-1, a), rake(1, a), 0.18)
for a, b in ((0.04, 0.27), (0.27, 0.53), (0.53, 0.79), (0.79, 0.99)):
    lath(rake(-1, a), rake(1, b), 0.11)
    lath(rake(1, a), rake(-1, b), 0.11)
plain.box((-X - 0.07, DECK - 0.42, NORTH - 0.07), (X + 0.07, DECK + 0.02, SOUTH + 0.07), OXIDE, top=GRATE)
for way in ([(-X, -1.05), (-X, NORTH), (X, NORTH), (X, SOUTH), (-X, SOUTH), (-X, -0.35)],):
    for a, b in zip(way, way[1:]):
        for up in (0.55, 1.05):
            lath((a[0], DECK + up, a[1]), (b[0], DECK + up, b[1]), 0.07, YELLOW)
    for x, z in way:
        lath((x, DECK, z), (x, DECK + 1.05, z), 0.08, YELLOW)
for x in (-0.82, 0.0, 0.82):
    plain.plate(Place((x, 0, HUB.z), (0, 0, 1)), [(-0.72, DECK - 0.02), (0.72, DECK - 0.02), (0.2, HUB.y + 0.2), (-0.2, HUB.y + 0.2)], -0.07, 0.07, PLATE)
shell(-WIDE, WIDE, -1, 1, 0.0, 0.07, TIN, 5)
shell(-WIDE + 0.16, WIDE - 0.16, -0.72, 0.8, 0.05, 0.2, SNOW, 4, 0.04, 60)
for x in (-WIDE + 0.3, WIDE - 0.3):
    for t in (-0.78, 0.78):
        z, y = vault(t)
        lath((x, DECK - 0.1, z), (x, y, z), 0.13)
plain.box((-2.35, LANDING - 0.14, -1.05), (edge + 0.05, LANDING, 0.92), GRATE)
way = [(edge - 0.12, 0.88), (-2.31, 0.88), (-2.31, -1.01), (edge - 0.12, -1.01)]
for a, b in zip(way, way[1:]):
    for up in (0.55, 1.05):
        lath((a[0], LANDING + up, a[1]), (b[0], LANDING + up, b[1]), 0.07, YELLOW)
for x, z in way[1:3]:
    lath((x, LANDING, z), (x, LANDING + 1.05, z), 0.08, YELLOW)
for x, z, y0, y1 in ((-2.02, 1.25, 0.0, LANDING + 1.05), (-X - 0.12, -0.7, LANDING, DECK + 1.15)):
    for side in (-0.22, 0.22):
        lath((x, y0, z + side), (x, y1, z + side), 0.07, YELLOW)
plain.box((-1.4, -0.25, -1.24), (1.4, RIM, 1.24), CONCRETE)
plain.loft([[Vector((x, y, z)) for x, y in ((-1.3, -0.1), (-1.3, 0.72), (-1.42, 0.72), (-2.2, -0.1))] for z in (-0.63, 0.63)], GRATE)
for z in (-0.66, 0.66):
    lath((CAGE[0], 0.5, z), (CAGE[0], DECK - 0.1, z), 0.11, DARK)
far = plain.node('far.body')
bake_shade([far], reach=0.9, darkest=0.6)
export('machine', __file__)
