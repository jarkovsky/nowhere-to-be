# What ships stand on and among in a shipyard. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/yard):
# "bartram" (rows of poles down both sides of a slipway, each a ladder of iron, higher than the ship), "trojan" (planks laid on
# arms between such poles, a ladder up to them, and the piles of timber under a bow), "blocks" (two blocks out of a dry dock in
# Belfast: concrete with a cap of planks tied down with rope through holes in it) and "elsfleth" (a tug on timbers in a dock).
#
# What was taken from them:
#   the staging   poles of two irons with a zigzag between them, standing in pairs and running on over the top floor to odd heights;
#                 arms across each pair, and on those two or three planks end to end, none quite beside the next; a rail
#   the blocks    a cap of planks, red and green and bare where they have been renewed, lashed with old rope through two holes
#   the piles     squared timbers laid crosswise, a wedge on top
#
# A kit, its pieces side by side along X, each at home in its own frame:
#   bay      eight metres of staging along X, the ship behind it: 0 is the ship's keel, the floors 3.1, 6.3 and 9.5 over that, and
#            the poles go down to 2.6 under it, into the ground
#   stairs   the last four metres of it, with the steps up
#   lamp     a lamp over the top floor
#   crib     a pile of timber from 2.6 under the keel up to it
#   block    what a ship in the dry dock stands on here, 7.5 m high, so that a car can go under her: a trestle with such a cap
#   shore    a timber that holds her upright, 8.3 m along Z from its foot at 0: the game tilts it
#
# X to the right, Y up, Z to the front (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.house import LAMP, chance, toned  # noqa: E402
from kit.quays import Kit  # noqa: E402

POLE, ARM, PLANK, RAIL = '#8b9293', '#6d7476', '#ab8c60', '#9aa0a0'
TIMBER, DARKER, ROPE, CONCRETE, STEEL = '#94744f', '#7f6140', '#4a443c', '#a9a69c', '#5b6266'
CAPS = ['#8f5346', '#9b7a54', '#7d8f7c', '#a5855c']
FLOORS, FOOT = (3.1, 6.3, 9.5), -2.6
#: How far before and behind the middle of the floors the poles stand.
NEAR, OFF = 0.62, -0.62


def pole(house, x, z, top):
    """Two irons with a zigzag between them."""
    for s in (-1, 1):
        house.beam((x + s * 0.2, FOOT, z), (x + s * 0.2, top, z), 0.075, 0.06, POLE, up=(0, 0, 1))
    pitch, k, y = 0.97, 0, FOOT + 0.05
    while y + pitch < top:
        s = 1 if k % 2 else -1
        house.bar((x - s * 0.19, y, z), (x + s * 0.19, y + pitch, z), (0, 0, 1), 0.05, 0.03, ARM)
        y, k = y + pitch, k + 1


def planked(house, x0, x1, y, salt, count=2):
    """Planks from one arm to the next, in `count` widths, each length laid down by itself."""
    wide = 1.02 / count
    for k in range(count):
        z = -0.51 + wide * k
        lift = 0.012 * (k % 2)
        out = 0.12 * chance(salt, k, 1)
        house.box((x0 - out, y + lift, z + 0.02), (x1 + 0.05 + out * 0.5, y + 0.07 + lift, z + wide - 0.02), toned(PLANK, 0.86 + 0.24 * chance(salt, k, 2)), soft=True)


def arms(house, x):
    for y in FLOORS:
        house.beam((x, y - 0.07, -0.85), (x, y - 0.07, 0.8), 0.12, 0.13, ARM)


def rails(house, x0, x1, floors=FLOORS):
    for y in floors:
        for up in (0.58, 1.1):
            house.beam((x0, y + up, 0.68), (x1, y + up, 0.68), 0.05, 0.05, RAIL)


def bay(house):
    for k, x in enumerate((-2.0, 2.0)):
        pole(house, x, NEAR, (12.6, 11.5)[k])
        pole(house, x, OFF, (10.4, 11.0)[k])
        arms(house, x)
    for n, y in enumerate(FLOORS):
        planked(house, -4.0, -0.02, y, n * 2, 2)
        planked(house, 0.02, 4.0, y, n * 2 + 1, 2)
    rails(house, -4.0, 4.0)
    # A brace across the front, and what has been left on the floors: a tub and a coil.
    house.beam((-2.0, -0.6, 0.7), (2.0, 3.0, 0.7), 0.06, 0.05, ARM)
    house.beam((2.0, 3.1, 0.72), (-2.0, 6.2, 0.72), 0.06, 0.05, ARM)
    house.lathe((1.2, 3.18, -0.1), [(0, 0), (0.24, 0), (0.28, 0.42), (0, 0.42)], '#5f7f98', sides=7)
    house.lathe((-0.9, 6.38, 0.05), [(0, 0), (0.3, 0), (0.3, 0.16), (0, 0.16)], ROPE, sides=8)


def bay_far(house):
    for k, x in enumerate((-2.0, 2.0)):
        for z, top in ((NEAR, (12.6, 11.5)[k]), (OFF, (10.4, 11.0)[k])):
            for s in (-1, 1):
                house.box((x + s * 0.2 - 0.04, FOOT, z - 0.03), (x + s * 0.2 + 0.04, top, z + 0.03), POLE)
    for y in FLOORS:
        house.box((-4.05, y - 0.1, -0.53), (4.05, y + 0.08, 0.53), toned(PLANK, 0.95))
        house.box((-4.0, y + 1.06, 0.655), (4.0, y + 1.13, 0.705), RAIL)
    house.box((0.97, 3.15, -0.33), (1.43, 3.6, 0.13), '#5f7f98')


def stairs(house):
    for x, near, off in ((-1.6, 12.2, 10.9), (1.6, 11.4, 10.6)):
        pole(house, x, NEAR, near)
        pole(house, x, OFF, off)
        arms(house, x)
    # A floor that leaves half its breadth to the steps, and these from floor to floor, one way and the other.
    for n, y in enumerate(FLOORS):
        house.box((-2.0, y, -0.5), (2.0, y + 0.07, -0.02), toned(PLANK, 0.9 + 0.06 * n), soft=True)
        low = FLOORS[n - 1] + 0.07 if n else -1.9
        a, b = (-1.5, 1.3) if n % 2 == 0 else (1.5, -1.3)
        for z in (0.04, 0.5):
            house.beam((a, low, z), (b, y, z), 0.05, 0.2, POLE, soft=True)
        steps = 11 if n else 15
        for k in range(steps):
            t = (k + 0.5) / steps
            x, v = a + (b - a) * t, low + (y - low) * t
            house.box((x - 0.13, v, 0.05), (x + 0.13, v + 0.04, 0.49), POLE)
    rails(house, -2.0, 2.0)


def stairs_far(house):
    for x, near, off in ((-1.6, 12.2, 10.9), (1.6, 11.4, 10.6)):
        for z, top in ((NEAR, near), (OFF, off)):
            for s in (-1, 1):
                house.box((x + s * 0.2 - 0.04, FOOT, z - 0.03), (x + s * 0.2 + 0.04, top, z + 0.03), POLE)
    for n, y in enumerate(FLOORS):
        house.box((-2.0, y - 0.05, -0.5), (2.0, y + 0.07, -0.02), toned(PLANK, 0.95))
        low = FLOORS[n - 1] + 0.07 if n else -1.9
        a, b = (-1.5, 1.3) if n % 2 == 0 else (1.5, -1.3)
        for z in (0.04, 0.5):
            house.beam((a, low, z), (b, y, z), 0.06, 0.2, POLE)
        house.beam((a, low, 0.27), (b, y, 0.27), 0.18, 0.05, POLE)
        house.box((-2.0, y + 1.06, 0.655), (2.0, y + 1.13, 0.705), RAIL)


def lamp(house):
    house.beam((0, 0.0, 0), (0, 2.0, 0), 0.06, 0.06, POLE, up=(0, 0, 1))
    house.beam((0, 1.95, 0), (0, 2.05, -0.7), 0.05, 0.05, POLE)
    house.box((-0.34, 1.86, -1.0), (0.34, 2.06, -0.6), ARM, soft=True)
    house.box((-0.29, 1.82, -0.96), (0.29, 1.865, -0.64), LAMP)


def lamp_far(house):
    house.beam((0, 0.0, 0), (0, 2.0, 0), 0.06, 0.06, POLE, up=(0, 0, 1))
    house.beam((0, 1.95, 0), (0, 2.0, -0.7), 0.05, 0.05, POLE)
    house.box((-0.34, 1.82, -1.0), (0.34, 2.06, -0.6), ARM)


def crib(house):
    """Timbers laid crosswise, two and two, a wedge pair on top."""
    high = 0.315
    for k in range(8):
        y = FOOT + high * k
        for s in (-1, 1):
            tone = toned(TIMBER if k % 2 else DARKER, 0.9 + 0.25 * chance(k, s, 3))
            more = 0.14 * chance(k, s, 4)
            if k % 2:
                house.box((-0.95 - more, y, s * 0.6 - 0.19), (0.95 + more * 0.5, y + high - 0.012, s * 0.6 + 0.19), tone, soft=True)
            else:
                house.box((s * 0.66 - 0.19, y, -0.95 - more * 0.6), (s * 0.66 + 0.19, y + high - 0.012, 0.95 + more), tone, soft=True)
    house.box((-0.85, -0.1, -0.4), (0.85, -0.004, 0.4), CAPS[1], soft=True)


def crib_far(house):
    for s in (-1, 1):
        house.box((s * 0.66 - 0.19, FOOT, -0.98), (s * 0.66 + 0.19, FOOT + 0.325, 0.98), DARKER)
    house.box((-0.96, FOOT + 0.315, -0.78), (0.96, -0.1, 0.78), TIMBER)
    house.box((-0.84, FOOT + 0.31, -0.98), (0.84, -0.4, 0.98), DARKER)
    house.box((-0.85, -0.11, -0.4), (0.85, -0.004, 0.4), CAPS[1])


TALL, CAP = 7.5, 6.1


def block(house):
    """A trestle of steel on a foot of concrete; on it a block of concrete with its cap of planks, lashed down."""
    house.box((-1.1, -0.1, -1.1), (1.1, 0.6, 1.1), CONCRETE, bevel=0.08)
    for s in (-1, 1):
        for t in (-1, 1):
            house.beam((s * 0.72, 0.58, t * 0.72), (s * 0.58, CAP - 0.3, t * 0.58), 0.24, 0.24, STEEL, up=(0, 0, 1), soft=False)
        house.beam((s * 0.66, 0.8, -0.66), (s * 0.6, 3.0, 0.62), 0.1, 0.1, toned(STEEL, 1.15))
        house.beam((s * 0.62, 3.2, 0.62), (s * 0.58, 5.5, -0.58), 0.1, 0.1, toned(STEEL, 1.15))
        house.beam((-0.66, 0.8, s * 0.66), (0.62, 3.0, s * 0.6), 0.1, 0.1, toned(STEEL, 1.15))
        house.beam((0.62, 3.2, s * 0.62), (-0.58, 5.5, s * 0.58), 0.1, 0.1, toned(STEEL, 1.15))
        house.beam((-0.64, 3.1, s * 0.64), (0.64, 3.1, s * 0.64), 0.14, 0.16, STEEL)
        house.beam((s * 0.64, 3.1, -0.64), (s * 0.64, 3.1, 0.64), 0.14, 0.16, STEEL)
    house.box((-0.9, CAP - 0.35, -0.9), (0.9, CAP, 0.9), STEEL, soft=True)
    house.box((-1.0, CAP, -0.85), (1.0, TALL - 0.5, 0.85), toned(CONCRETE, 0.96), bevel=0.06)
    for k, (tone, high) in enumerate(((CAPS[0], 0.16), (CAPS[2], 0.13), (CAPS[0], 0.12), (CAPS[3], 0.085))):
        y = TALL - 0.5 + sum((0.16, 0.13, 0.12, 0.085)[:k])
        more = 0.05 * (k % 2)
        house.box((-1.04 - more, y, -0.9), (1.02 + more, y + high - 0.006, 0.9 + 0.5 * more), tone, soft=True)
    # The ropes: out of a hole in the concrete, up and over the edge of the cap.
    for s in (-1, 1):
        for x in (-0.58, 0.55):
            house.box((x - 0.17, CAP + 0.28, min(s * 0.8, s * 0.858)), (x + 0.17, CAP + 0.52, max(s * 0.8, s * 0.858)), '#3a3733')
            for k in range(3):
                house.beam((x - 0.1 + 0.1 * k, CAP + 0.4, s * 0.89), (x - 0.22 + 0.2 * k, TALL - 0.1, s * 0.96), 0.045, 0.045, ROPE, up=(0, 0, 1))


def block_far(house):
    house.box((-1.1, -0.1, -1.1), (1.1, 0.6, 1.1), CONCRETE)
    for s in (-1, 1):
        for t in (-1, 1):
            house.beam((s * 0.72, 0.58, t * 0.72), (s * 0.58, CAP - 0.3, t * 0.58), 0.24, 0.24, STEEL, up=(0, 0, 1), soft=False)
        house.beam((-0.64, 3.1, s * 0.64), (0.64, 3.1, s * 0.64), 0.14, 0.16, STEEL)
        house.beam((s * 0.64, 3.1, -0.64), (s * 0.64, 3.1, 0.64), 0.14, 0.16, STEEL)
    house.box((-0.9, CAP - 0.35, -0.9), (0.9, CAP, 0.9), STEEL)
    house.box((-1.0, CAP - 0.01, -0.85), (1.0, TALL - 0.5, 0.85), CONCRETE)
    house.box((-1.05, TALL - 0.5, -0.9), (1.05, TALL - 0.01, 0.92), CAPS[0])


def shore(house):
    house.box((-0.21, -0.21, 0.0), (0.21, 0.21, 8.3), TIMBER, soft=True)
    for z in (0.35, 4.1, 7.9):
        house.box((-0.235, -0.235, z - 0.06), (0.235, 0.235, z + 0.06), STEEL, soft=True)
    house.box((-0.42, -0.3, 8.22), (0.42, 0.3, 8.34), DARKER, soft=True)


kit = Kit()
start()
for name, near, far, at in (('bay', bay, bay_far, 0), ('stairs', stairs, stairs_far, 9), ('lamp', lamp, lamp_far, 13), ('crib', crib, crib_far, 16), ('block', block, block_far, 20), ('shore', shore, lambda h: h.box((-0.22, -0.22, 0.0), (0.22, 0.22, 8.33), TIMBER), 24)):
    kit.piece(name, near, far, at, darkest=0.6)
kit.shaded()
export('landmark', __file__)
