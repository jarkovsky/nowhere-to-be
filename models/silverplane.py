# The silver aeroplane: the shell of an old twin-engined airliner that came down on the black sand and was left there. Its
# wings, its tail and the tip of its nose are gone. What is left is a bare aluminium tube on its belly with seven windows
# a side, the cockpit's two great panes empty, a cargo door's hole in its left flank, skin torn off its back, and an open
# ragged end where the tail was, all of it to be looked into. Sunk a third of a metre in the sand. The nose is towards +Z
# in the places of kit/house (X to the right as you stand before its nose, looking at it).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.highlands.stone import between, chance, drift
from kit.house import House, toned
from kit.works.base import bake_shade

SILVER = ['#b9bfc1', '#c6cbcc', '#a9b0b3', '#b1b7b8', '#cdd1d0']
INSIDE = ['#5e6a58', '#66725f', '#566150']
TORN, BLACK, FLOOR, RIB, SOOT = '#8c9495', '#33383a', '#4b4a43', '#77836c', '#1c1f20'

#: From the tip of its nose: half its width, and how high its belly and its back are.
LINES = [(0.0, 0.2, 0.82, 1.12), (0.3, 0.52, 0.52, 1.42), (0.8, 0.8, 0.28, 1.66), (1.5, 1.02, 0.12, 1.84), (2.15, 1.13, 0.05, 2.34), (3.0, 1.2, 0.0, 2.52), (4.5, 1.23, 0.0, 2.55),
         (10.8, 1.23, 0.0, 2.55), (13.0, 1.17, 0.13, 2.53), (15.0, 1.0, 0.38, 2.47), (17.2, 0.74, 0.76, 2.38)]
SINK, MIDDLE = 0.35, 8.4
PITCH, FIRST, WIDE = 1.02, 4.3, 0.42

# The rings: the nose, both edges of every window, the cargo door, and the back.
RINGS = [0.34, 0.8, 1.42, 1.78, 2.2, 3.1]
for k in range(7):
    RINGS += [FIRST + k * PITCH, FIRST + k * PITCH + WIDE]
RINGS += [11.4, 12.2, 13.0, 14.1, 15.3, 16.4]
#: The corners round it, in degrees from the top: the window lies between the fourth and the fifth.
HALF = [5, 26, 46, 65, 84, 108, 133, 157]
AROUND = HALF + [360 - a for a in reversed(HALF)]
LAST = len(RINGS) - 2

house = House()


def skin(r, i, inner):
    """The corner `i` of ring `r`, on the outer face or the inner one."""
    d, turn = RINGS[r], math.radians(AROUND[i])
    # The two ends are torn: no two corners of them lie in one plane.
    if r == len(RINGS) - 1:
        d += 0.75 * (chance(i, 2.2) - 0.5) + (0.35 if i % 2 else 0)
    if r == 0:
        d += 0.24 * chance(i, 5.1)
    half, low, high = between(LINES, d)
    by = 0.045 if inner else 0.0
    wide, tall = half - by, (high - low) / 2 - by
    s, c = math.sin(turn), math.cos(turn)
    # A little fuller than an ellipse at the sides, as those cabins were.
    reach = (abs(s) ** 2.15 + abs(c) ** 2.15) ** (-1 / 2.15)
    dent = 0.035 * drift(d * 1.9, AROUND[i] * 0.05, 0.0, 2.0) if 3 < d < 16 else 0.0
    return Vector((wide * reach * s * (1 - dent), (low + high) / 2 + tall * reach * c * (1 - dent) - SINK, MIDDLE - d))


def gone():
    """The pieces of the skin that are not there, each (ring, corner)."""
    out = set()
    right, left = 3, 12  # between 65 and 84 degrees on either side
    for k in range(7):
        r = RINGS.index(FIRST + k * PITCH)
        out |= {(r, right), (r, left)}
    # The windscreen's two panes with a post between them, and the small one behind each.
    screen = RINGS.index(1.42)
    out |= {(r, i) for r in (screen, screen + 1) for i in (0, 1, 13, 14)} | {(screen + 1, 2), (screen + 1, 12)}
    # The cargo door, on its own left.
    door = RINGS.index(11.4)
    out |= {(r, i) for r in (door, door + 1) for i in (3, 4, 5)}
    # What the wind has torn off its back.
    a = RINGS.index(FIRST + 2 * PITCH)
    out |= {(a, 0), (a + 1, 0), (a + 1, 1), (a + 2, 1), (a + 2, 0)}
    b = RINGS.index(FIRST + 5 * PITCH)
    out |= {(b, 14), (b, 13), (b + 1, 14)}
    out |= {(LAST, 1), (LAST, 2), (LAST, 9), (LAST - 1, 1)}
    return out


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
            # The sheets it is made of run over two or three of these pieces, so they share a tone.
            sheet = SILVER[int(chance(RINGS[r] // 2.1, (i + 1) % count // 3) * 5)]
            tone = sheet
            if RINGS[r + 1] < 1.5 and (AROUND[i] < 40 or AROUND[i] > 300):
                tone = BLACK
            elif AROUND[i] > 120 and AROUND[i] < 230 and chance(r, i, 3.0) > 0.5:
                tone = toned(tone, 0.82)
            faces.append((outer, tone))
            faces.append((inner, INSIDE[(r // 3) % 3]))
            for shut, a, b in ((here(r - 1, i), 0, 1), (here(r + 1, i), 2, 3), (here(r, i - 1), 3, 0), (here(r, i + 1), 1, 2)):
                if not shut:
                    faces.append(([outer[a], outer[b], inner[b], inner[a]], TORN))
    house.solid(faces, 48)


def ribs(d, first, last):
    """A bare frame across a hole in the back, from one corner to another."""
    half, low, high = between(LINES, d)
    turns = [first + (last - first) * k / 4 for k in range(5)]
    at = [Vector((math.sin(math.radians(a)) * (half - 0.05), (low + high) / 2 - SINK + math.cos(math.radians(a)) * ((high - low) / 2 - 0.05), MIDDLE - d)) for a in turns]
    for one, two in zip(at, at[1:]):
        house.beam(one, two, 0.05, 0.08, RIB)


start()
shell()
# The cabin's floor, seen through the door and the open end, and the wall behind the cockpit with its doorway.
for k in range(5):
    a, b = 3.0 + k * 2.62, 3.0 + (k + 1) * 2.62 - 0.02
    house.box((-0.93, 0.36, MIDDLE - b), (0.93, 0.42 + 0.02 * (k % 2), MIDDLE - a), toned(FLOOR, 0.9 + 0.2 * chance(k)))
for side in (-1, 1):
    x = sorted((side * 0.36, side * 1.1))
    house.box((x[0], 0.4, MIDDLE - 3.2), (x[1], 1.62, MIDDLE - 3.12), INSIDE[0])
house.box((-0.62, 1.6, MIDDLE - 3.2), (0.62, 2.0, MIDDLE - 3.12), INSIDE[0])
for d, first, last in ((FIRST + 2 * PITCH + 0.2, -2, 34), (FIRST + 3 * PITCH + 0.02, -2, 52), (FIRST + 5 * PITCH + 0.72, -52, 8), (15.8, 20, 72)):
    ribs(d, first, last)
# The stumps of the wings: a thick section cut off square just out from the body, dark inside, with its spars standing on.
for side in (-1, 1):
    rings = []
    for x, shrink in ((1.0, 1.0), (1.62, 0.96), (1.98, 0.92)):
        rings.append([Vector((side * (x + (0.22 * chance(k, side, 7.7) if x > 1.9 else 0)), 0.32 - SINK + v * shrink + 0.06 * (x - 1), MIDDLE - 7.0 - u * shrink)) for k, (u, v) in enumerate((
            (-2.0, 0.0), (-1.75, 0.24), (-0.9, 0.36), (0.4, 0.32), (1.9, 0.12), (2.1, 0.02), (1.7, -0.1), (0.2, -0.2), (-1.4, -0.18)))])
    house.loft(rings, SILVER[2], 40, SOOT)
    for u in (-1.1, 0.5):
        house.box((min(side * 1.9, side * 2.35), 0.24 - SINK, MIDDLE - 7.0 - u - 0.05), (max(side * 1.9, side * 2.35), 0.62 - SINK, MIDDLE - 7.0 - u + 0.05), TORN)
# Loose sheets hanging from the ends.
for at, out, wide, long in (((0.5, 1.75, MIDDLE - 16.3), (0.35, 0.1, -1), 0.5, 0.8), ((-0.72, 1.2, MIDDLE - 16.2), (-0.5, -0.5, -1), 0.4, 0.7), ((0.42, 0.35, MIDDLE - 0.5), (0.4, -0.6, 1), 0.3, 0.42)):
    at, out = Vector(at), Vector(out).normalized()
    house.beam(at, at + out * long, wide, 0.03, TORN, up=(0.3, 1, 0.2))

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.4)

# From far away: a plain tube with dark windows, dark at both ends.
simple = House()
picks = [0.34, 1.42, 2.2, 4.5, 11.4, 14.1, 16.6]
rings = []
for d in picks:
    half, low, high = between(LINES, d)
    rings.append([Vector((half * math.sin(math.pi * k / 4 + 0.2), (low + high) / 2 - SINK + (high - low) / 2 * math.cos(math.pi * k / 4 + 0.2), MIDDLE - d)) for k in range(8)])
simple.loft(rings, [SILVER[k % 5] for k in range(8)], 60, SOOT)
for side in (-1, 1):
    for k in range(7):
        z = MIDDLE - FIRST - k * PITCH
        simple.box((min(side * 1.1, side * 1.24), 1.28 - SINK + 0.1, z - WIDE), (max(side * 1.1, side * 1.24), 1.9 - SINK, z), SOOT)
    simple.box((min(side * 1.0, side * 1.98), 0.14 - SINK, MIDDLE - 9.0), (max(side * 1.0, side * 1.98), 0.62 - SINK, MIDDLE - 5.2), SILVER[2])
    simple.box((min(side * 0.1, side * 0.72), 1.5, MIDDLE - 2.0), (max(side * 0.1, side * 0.72), 1.86, MIDDLE - 1.55), SOOT)
bake_shade([simple.node('far')], reach=1.2, darkest=0.5)
export('prop', __file__)
