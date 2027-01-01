# The silver aeroplane: what is left of an old twin-engined airliner that came down on the black sand fifty years ago. Its nose,
# its tail, its engines and most of its wings are gone. A dull grey tube of dented aluminium stands with its back end in
# the sand and its broken front in the air, eight square windows a side, a cargo door's great hole in its left flank and a round open end
# where the tail was, with the torn root of the fin over it; either side stands a stump of wing with its ribs bare and,
# before it, the round wall an engine was bolted to, in a rusted ring. Holes all over it, streaks under them, and sand blown in. The
# nose is towards +Z in the places of kit/house (X to the right as you stand before it, looking at it).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.highlands.stone import between, chance, drift
from kit.house import TO_MODEL, House, toned
from kit.works.base import bake_shade

SKIN = ['#969790', '#9c9d96', '#91928c', '#999a92', '#8a8c87']
INSIDE = ['#59604f', '#626858', '#4f5649']
TORN, FLOOR, RIB, SOOT, GRIME = '#b0b3ae', '#5a584f', '#7b8374', '#191b1c', '#6c6f6b'
RUST, WALL, SAND, DUST = '#6e4232', '#7a766c', '#38363a', '#4d4a4a'

#: From where the tip of its nose was: half its width, and how high its belly and its back are.
LINES = [(0.6, 0.72, 0.4, 1.6), (0.95, 0.88, 0.22, 1.74), (1.5, 1.04, 0.1, 1.98), (2.15, 1.14, 0.04, 2.38), (3.0, 1.2, 0.0, 2.52), (4.5, 1.23, 0.0, 2.55),
         (10.8, 1.23, 0.0, 2.55), (13.0, 1.18, 0.1, 2.54), (15.6, 1.02, 0.36, 2.5)]
MIDDLE = 8.4
PITCH, FIRST, WIDE = 0.94, 4.1, 0.4
#: It stands on its broken tail with its front in the air: so many degrees up, turned about its back end, and sunk so far.
UP, SINK = 7.0, 0.55

# The rings: the broken front, both edges of every window, the cargo door, and the back.
RINGS = [0.85, 1.42, 1.78, 2.2, 2.75, 3.3]
for k in range(8):
    RINGS += [FIRST + k * PITCH, FIRST + k * PITCH + WIDE]
RINGS += [11.75, 12.6, 13.45, 14.3, 15.0]
#: The corners round it, in degrees from the top: the window lies between the fourth and the fifth.
HALF = [5, 26, 46, 63, 80, 106, 133, 157]
AROUND = HALF + [360 - a for a in reversed(HALF)]
LAST = len(RINGS) - 2

house = House()


def on(d, degrees, out=0.0):
    """The place on the skin `d` metres back, `degrees` round from the top, `out` metres off it."""
    half, low, high = between(LINES, d)
    turn = math.radians(degrees)
    wide, tall = half + out, (high - low) / 2 + out
    s, c = math.sin(turn), math.cos(turn)
    # A little fuller than an ellipse at the sides, as those cabins were.
    reach = (abs(s) ** 2.15 + abs(c) ** 2.15) ** (-1 / 2.15)
    # Fifty years of storms have beaten dents in it, the worst of them low down in front, where it struck.
    beaten = 0.03 + 0.09 * max(0.0, 1 - d / 4.5) * (0.5 - 0.5 * c)
    dent = beaten * drift(d * 2.3, turn * 2.1, 0.0, 2.0) + 0.012 * (chance(round(d, 1), round(degrees), 4.0) - 0.5)
    return Vector((wide * reach * s * (1 - dent), (low + high) / 2 + tall * reach * c * (1 - dent), MIDDLE - d))


def skin(r, i, inner):
    """The corner `i` of ring `r`, on the outer face or the inner one."""
    d = RINGS[r]
    # The two ends are torn: no two corners of them lie in one plane.
    if r == len(RINGS) - 1:
        d += 0.36 * (chance(i, 2.2) - 0.5)
    if r == 0:
        # Above, the roof over the cockpit ends short; below, the floor of the nose sticks out in tatters.
        d += 0.5 * chance(i, 5.1) - 0.25 + 0.5 * max(0.0, math.cos(math.radians(AROUND[i])))
    return on(d, AROUND[i], -0.045 if inner else 0.0)


def gone():
    """The pieces of the skin that are not there, each (ring, corner)."""
    out = set()
    right, left = 3, 12  # between 63 and 80 degrees on either side
    for k in range(8):
        r = RINGS.index(FIRST + k * PITCH)
        out |= {(r, right), (r, left)}
        # Two on either side are doors to climb out by, deeper than the rest.
        if k in (1, 6):
            out |= {(r, right + 1), (r, left - 1)}
    # The windscreen's two panes, with a bent post between them, and the one at each side behind it.
    screen = RINGS.index(1.42)
    out |= {(r, i) for r in (screen,) for i in (0, 1, 2, 13, 14, 12)} | {(screen - 1, i) for i in (0, 1, 2, 13, 14, 15, 5, 9)} | {(screen + 1, 2), (screen + 1, 12)}
    # The crew's door behind it, and the cargo door, both on its own left.
    out |= {(r, i) for r in (RINGS.index(2.75),) for i in (3, 4, 5)}
    door = RINGS.index(11.75)
    out |= {(r, i) for r in (door, door + 1) for i in (2, 3, 4, 5)}
    # What the storms have torn off its back.
    a = RINGS.index(FIRST + 3 * PITCH)
    out |= {(a, 0), (a + 1, 0), (a + 1, 1)}
    out |= {(RINGS.index(FIRST + 5 * PITCH) + 1, 14), (LAST, 9), (LAST - 1, 10)}
    # Two holes that meet in a corner only are one: a sheet doesn't hang on by a point.
    count = len(AROUND)
    while True:
        more = {
            (r + 1, i)
            for r, i in out
            for k in (i - 1, i + 1)
            if (r + 1, k % count) in out and (r + 1, i) not in out and (r, k % count) not in out and r + 1 <= LAST
        }
        if not more:
            return out
        out |= more


def shell():
    count, missing = len(AROUND), gone()

    def here(r, i):
        return 0 <= r <= LAST and (r, i % count) not in missing

    faces = []
    for r in range(LAST + 1):
        for i in range(count):
            if not here(r, i):
                continue
            j = (i + 1) % count
            outer = [skin(r, i, False), skin(r, j, False), skin(r + 1, j, False), skin(r + 1, i, False)]
            inner = [skin(r, i, True), skin(r, j, True), skin(r + 1, j, True), skin(r + 1, i, True)]
            # The sheets it is made of run over two or three of these pieces, so they share a tone; low down they are stained, and pale on top.
            tone = SKIN[int(chance(RINGS[r] // 1.9, (i + 1) % count // 3) * 5)]
            low = 0.5 - 0.5 * math.cos(math.radians((AROUND[i] + AROUND[j]) / 2 if j else 0))
            tone = toned(tone, 1.06 - 0.3 * low ** 2 - 0.13 * chance(r, i, 3.0))
            faces.append((outer, tone))
            faces.append((inner, INSIDE[(r // 3) % 3]))
            for shut, a, b in ((here(r - 1, i), 0, 1), (here(r + 1, i), 2, 3), (here(r, i - 1), 3, 0), (here(r, i + 1), 1, 2)):
                if not shut:
                    faces.append(([outer[a], outer[b], inner[b], inner[a]], TORN))
    house.solid(faces, 48)


def patch(d, degrees, long, wide, colour, salt=0.0, corners=5, out=0.012, under=0.035):
    """Something flat lying on the skin, `long` along it and `wide` round it: a hole with ragged edges, or a stain."""
    centre = on(d, degrees, out)
    away = (centre - Vector((0, 1.27, MIDDLE - d))).normalized()
    half = between(LINES, d)[0]
    ring = []
    for k in range(corners):
        a = math.tau * (k + 0.5 * chance(k, salt)) / corners
        r = 0.6 + 0.8 * chance(k, salt, 2.0)
        ring.append(on(d + long / 2 * r * math.cos(a), degrees + math.degrees(wide / 2 * r * math.sin(a) / half), out))
    if (ring[1] - ring[0]).cross(ring[2] - ring[0]).dot(away) < 0:
        ring.reverse()
    flat(ring, colour, under)


def flat(ring, colour, deep=0.035):
    """A thin scale with its face to the outside, `ring` round it as it is looked at, and a single corner in under the skin."""
    middle = sum(ring, Vector()) / len(ring)
    away = sum(((ring[i] - ring[0]).cross(ring[i + 1] - ring[0]) for i in range(1, len(ring) - 1)), Vector()).normalized()
    under = middle - away * deep
    house.solid([(ring, colour)] + [([one, two, under], colour) for one, two in zip(ring, ring[1:] + ring[:1])])


def streak(d, degrees, wide, down):
    """Where the rain has run down from the foot of something, wide above and nothing below."""
    sign = 1 if degrees < 180 else -1
    half = between(LINES, d)[0]
    turn = lambda v: degrees + sign * math.degrees(v / half)
    ring = [on(d - wide / 2, turn(0), 0.011), on(d + wide / 2, turn(0), 0.011), on(d + wide * 0.3, turn(down * 0.6), 0.011), on(d, turn(down), 0.011), on(d - wide * 0.35, turn(down * 0.5), 0.011)]
    if (ring[1] - ring[0]).cross(ring[2] - ring[0]).x * sign < 0:
        ring.reverse()
    flat(ring, GRIME)


def hoop(d, first, last, colour=RIB, steps=5):
    """One of the frames its skin was riveted to, from one corner to another."""
    at = [on(d, first + (last - first) * k / steps, -0.075) for k in range(steps + 1)]
    for one, two in zip(at, at[1:]):
        house.beam(one, two, 0.05, 0.09, colour)


def engine(side):
    """The wall its engine was bolted to, in its rusted ring, and the round cowl behind that runs back into the wing."""
    x, y, z = side * 2.72, 0.78, MIDDLE - 5.35

    def ring(back, radius, lift=0.0, flat=1.0):
        return [Vector((x + math.sin(math.tau * k / 14) * radius, y + lift + math.cos(math.tau * k / 14) * radius * flat, z - back)) for k in range(14)]

    house.loft([ring(0.0, 0.76), ring(0.14, 0.77)], RUST, 40, WALL)
    house.loft([ring(0.14, 0.72), ring(0.9, 0.75), ring(1.9, 0.66, -0.06), ring(2.7, 0.42, -0.16, 0.8), ring(3.3, 0.14, -0.3, 0.5)], [SKIN[(k // 3) % 4] for k in range(14)], 50)
    for u, v, w, h, deep, tone in ((-0.3, 0.12, 0.2, 0.14, 0.09, SOOT), (0.18, 0.2, 0.26, 0.09, 0.07, GRIME), (0.3, -0.12, 0.12, 0.16, 0.12, SKIN[4]), (-0.05, -0.36, 0.5, 0.05, 0.05, SKIN[1]), (-0.36, -0.3, 0.1, 0.1, 0.04, SOOT), (0.02, 0.44, 0.16, 0.07, 0.05, SOOT)):
        house.box((x + u - w / 2, y + v - h / 2, z - 0.02), (x + u + w / 2, y + v + h / 2, z + deep), tone)
    # What hangs off it, crumpled, down to the sand.
    house.beam((x - 0.3, y - 0.62, z + 0.03), (x - 0.42, y - 1.05, z + 0.16), 0.5, 0.05, SKIN[0], up=(0, 0.2, 1))
    house.beam((x + 0.28, y - 0.6, z + 0.02), (x + 0.3, y - 1.0, z - 0.1), 0.34, 0.05, SKIN[2], up=(0, -0.2, 1))


def wing(side):
    """The stump of a wing: thick at the front, a blade behind, and at its broken end the bare ribs with the dark behind them."""
    shape = [(-1.75, 0.02), (-1.62, 0.22), (-1.1, 0.36), (-0.2, 0.38), (0.9, 0.24), (2.1, 0.03), (1.6, -0.06), (0.2, -0.2), (-1.2, -0.17)]

    def at(x, u, v):
        far = (x - 1) / 3.2
        return Vector((side * (x + 0.1 * u * far), 0.52 + v * (1 - 0.18 * far) + 0.05 * far, MIDDLE - 7.4 - u * (1 - 0.14 * far)))

    house.loft([[at(x, u, v) for u, v in shape] for x in (1.0, 2.6, 4.0)], [SKIN[k % 4] for k in range(9)], 40, SOOT)
    edge = [at(4.05, u, v) for u, v in shape]
    for k, (one, two) in enumerate(zip(edge, edge[1:] + edge[:1])):
        # Each a little wider than the one before, so that none share a face where they meet.
        house.beam(one, two, 0.09 + 0.012 * (k % 3), 0.045, TORN if k % 3 else SKIN[1], up=(0, 1, 0.01))
    for u, high, low in ((-1.2, 0.33, -0.16), (-0.75, 0.36, -0.17), (-0.25, 0.36, -0.18), (0.45, 0.29, -0.16), (1.05, 0.2, -0.1)):
        house.beam(at(4.04, u, low), at(4.04, u, high), 0.05, 0.1, RIB, up=(1, 0, 0))
    # A torn edge of the skin over it, curled up.
    for u, long, lift in ((-0.9, 0.36, 0.1), (0.1, 0.5, -0.12), (0.8, 0.28, 0.16)):
        root = at(3.98, u, 0.35 - 0.12 * max(0, u))
        house.beam(root, root + Vector((side * long, lift, 0.1)), 0.5, 0.025, SKIN[int(u * 10) % 5], up=(0, 1, 0))


start()
shell()
# The floor on its beams, seen through the doors and both open ends, with boards of it missing, and the wall behind the cockpit.
for k in range(6):
    a, b = 2.9 + k * 2.0, 2.9 + (k + 1) * 2.0 - 0.03
    if k == 2:
        house.box((-0.9, 0.42, MIDDLE - b), (0.1, 0.46, MIDDLE - a), toned(FLOOR, 0.8))
    else:
        house.box((-0.94, 0.42, MIDDLE - b), (0.94, 0.47 + 0.015 * (k % 2), MIDDLE - a), toned(FLOOR, 0.85 + 0.3 * chance(k)))
for side in (-1, 1):
    x = sorted((side * 0.36, side * 1.1))
    house.box((x[0], 0.46, MIDDLE - 3.42), (x[1], 1.7, MIDDLE - 3.35), INSIDE[1])
house.box((-0.62, 1.7, MIDDLE - 3.42), (0.62, 2.1, MIDDLE - 3.35), INSIDE[0])
for d in (1.95, 5.4, 8.2, 10.9, 13.9):
    hoop(d, -100, 100)
hoop(14.7, -150, 150, steps=8)
hoop(FIRST + 3 * PITCH + 0.65, -8, 46, TORN, 3)
# The bent frame of the windscreen, and the tatters of the nose under it.
house.beam(on(2.15, 2, -0.02), (0.06, 1.62, MIDDLE - 1.15), 0.07, 0.07, TORN)
house.beam(on(2.1, 40, -0.02), on(1.1, 66, 0.02), 0.06, 0.06, TORN)
house.beam(on(2.1, -40, -0.02), on(1.05, -70, 0.05), 0.06, 0.06, TORN)
house.beam(on(1.35, 74, 0.0), (-0.1, 1.44, MIDDLE - 0.9), 0.07, 0.09, SKIN[1])
for d, a, out, wide, long, tone in ((0.95, 100, (0.5, -0.1, 1), 0.4, 0.55, 0), (0.9, 128, (0.25, -0.5, 1), 0.46, 0.5, 3), (0.8, 162, (0.1, -0.7, 0.8), 0.4, 0.6, 2), (0.85, 205, (-0.2, -0.3, 1), 0.44, 0.7, 1), (0.95, 236, (-0.5, 0.2, 1), 0.36, 0.6, 0),
                                   (0.95, 262, (-0.7, 0.4, 0.8), 0.4, 0.4, 4), (15.0, 70, (0.4, 0.3, -1), 0.4, 0.3, 1), (15.0, 215, (-0.3, -0.2, -1), 0.44, 0.42, 3)):
    root, out = on(d, a), Vector(out).normalized()
    house.beam(root - out * 0.1, root + out * long, wide, 0.03, SKIN[tone], up=(root.x, root.y - 1.2, 0.3))
for k, (x, z) in enumerate(((0.3, 1.1), (-0.25, 1.3), (0.05, 2.0), (-0.5, 2.4), (0.45, 2.9))):
    house.beam((x, 0.5, MIDDLE - z), (x + 0.12 * (chance(k) - 0.5), -0.25 - 0.35 * chance(k, 1), MIDDLE - z - 0.1), 0.03 + 0.03 * (k % 2), 0.03, GRIME, up=(0, 0, 1))
# The root of its fin: a low sail of sheet that rises towards the back, its top in rags.
fin = [(10.4, 2.5), (12.2, 2.86), (12.9, 3.02), (13.05, 2.8), (13.5, 3.16), (13.62, 3.0), (13.7, 3.34), (14.12, 3.3), (14.2, 3.02), (14.45, 3.1), (14.6, 3.62), (14.9, 3.4), (14.96, 2.45)]
faces = [([Vector((side * 0.045, y, MIDDLE - d)) for d, y in fin], SKIN[1 if side > 0 else 3]) for side in (1, -1)]
for one, two in zip(fin, fin[1:] + fin[:1]):
    faces.append(([Vector((s * 0.045, y, MIDDLE - d)) for s, (d, y) in ((1, one), (1, two), (-1, two), (-1, one))], TORN))
house.solid(faces)
for side in (1, -1):
    engine(side)
    wing(side)
# The holes: a scatter of small ones, thick about the back of the flanks, and a few as big as a hand is long.
for k in range(46):
    side = 1 if k % 2 else -1
    d = 3.4 + 11.3 * chance(k, 1.7) ** 0.8
    a = 34 + 92 * chance(k, 4.3)
    big = 0.3 if k % 9 == 0 else 0.17 if k % 4 == 0 else 0.085
    # None over a window or a door, where there is no skin for it to be in.
    if 60 < a < 84 and (d - FIRST) % PITCH < WIDE + 0.1 and d < 11.4 or side > 0 and (11.5 < d < 13.7 or 2.5 < d < 3.5) and 40 < a < 140:
        continue
    patch(d, side * a % 360, big * 1.2, big, SOOT, k * 1.37)
    if big > 0.1:
        streak(d, side * (a + 4) % 360, big * 0.7, 0.3 + 0.35 * chance(k, 9.0))
for k in range(8):
    for side in (1, -1):
        streak(FIRST + k * PITCH + WIDE * (0.3 + 0.4 * chance(k, side)), side * (108 if k in (1, 6) else 81) % 360, 0.12 + 0.12 * chance(k, side, 2.0), 0.35 + 0.4 * chance(k, side, 3.0))
# It has settled with its back end in the sand.
turn = Matrix.Translation((0, -SINK, MIDDLE - 14.0)) @ Matrix.Rotation(math.radians(-UP), 4, 'X') @ Matrix.Translation((0, 0, 14.0 - MIDDLE))
house.shape.transform(TO_MODEL.to_4x4() @ turn @ TO_MODEL.to_4x4().inverted())


def drift_of(x, z, wide, long, high, spin, tone=SAND, plain=False):
    """A bank of blown sand, low and smooth, its edge under the ground."""
    rings = []
    for t, y in ((1.0, -0.3), (0.5, high * 0.8)) if plain else ((1.0, -0.3), (0.72, high * 0.45), (0.36, high * 0.9)):
        rings.append([Vector((x + t * (math.cos(a) * wide * math.cos(spin) - math.sin(a) * long * math.sin(spin)), y, z + t * (math.cos(a) * wide * math.sin(spin) + math.sin(a) * long * math.cos(spin)))) for a in (math.tau * (k + 0.3 * chance(k, x)) / 9 for k in range(9))])
    house.loft(rings, tone, 70)


def banks(plain=False):
    """Sand has blown in over the floor at the back, and lies in banks against it and over the wings' blades."""
    drift_of(0.1, MIDDLE - 13.6, 0.95, 2.3, 0.36, 0.0, plain=plain)
    drift_of(1.25, MIDDLE - 12.6, 0.75, 2.6, 0.3, 0.05, plain=plain)
    drift_of(-1.3, MIDDLE - 11.6, 0.7, 3.4, 0.42, -0.04, DUST, plain=plain)
    drift_of(2.9, MIDDLE - 8.9, 1.7, 0.75, 0.34, 0.1, plain=plain)
    drift_of(-3.0, MIDDLE - 8.8, 1.6, 0.8, 0.4, -0.12, plain=plain)


banks()

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.4)

# From far away: the same tube in fewer plates, those over its cargo door, the crew's door and the windscreen as dark inside as the holes
# are, dark windows, both open ends, the engines, the wings and the banks of sand.
house = simple = House()
# At the back its belly is torn off further in than its flanks.
rings = [[on(d + (-0.45 if 100 < a < 260 else 0.2) if d > 14 else d, a) for a in (8, 46, 84, 106, 150, 210, 254, 276, 314, 352)] for d in (0.9, 1.5, 2.3, 2.75, 3.3, 7.5, 11.75, 13.45, 14.95)]
simple.loft(rings, SKIN[0], 60, INSIDE[0])
for side in (-1, 1):
    for k in range(8):
        patch(FIRST + k * PITCH + WIDE / 2, side * 72 % 360, WIDE, 0.44, SOOT, 0.1, 4, 0.05, 0.3)
    x = side * 2.72
    wing = ((-1.7, 0.1), (-1.1, 0.38), (0.0, 0.4), (2.1, 0.03), (0.2, -0.22), (-1.3, -0.17))
    simple.loft([[Vector((side * far, 0.52 + v, MIDDLE - 7.4 - u)) for u, v in wing] for far in (1.0, 2.0, 4.15)], SKIN[2], 60)
    simple.loft([[Vector((x + math.sin(math.pi * k / 4) * r, 0.78 + math.cos(math.pi * k / 4) * r, MIDDLE - d)) for k in range(8)] for d, r in ((5.35, 0.78), (7.2, 0.68), (8.4, 0.2))], SKIN[0], 60, WALL)
simple.box((-0.05, 2.45, MIDDLE - 14.9), (0.05, 3.2, MIDDLE - 12.4), SKIN[3])
simple.shape.transform(TO_MODEL.to_4x4() @ turn @ TO_MODEL.to_4x4().inverted())
banks(plain=True)
seen_as([far_node(simple, 'far')], [body], reach=3.5)
export('machine', __file__)
