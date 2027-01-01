# The long low sheds on the quays where fish and mixed cargo wait under a roof: Skur 11 on the quay in Bergen, all of
# corrugated iron painted one green from the ground to the ridge, its gates braced crosswise with flat iron, with pillars of
# granite beside them that end in a scroll. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/halls):
# "skur11" (its gable and its long side), "skur11a" (a gate between two pillars, square on), "skur11b" (a length of blind
# wall with its lamp) and "skur11c" (along the quay).
#
# What was taken from them, in metres, a man in "skur11c" and the gate's leaves giving the measure:
#   the shed    about 10 across, 4.7 to the eaves, its roof at 27 degrees; waves from the eaves to the ground with no base
#               under them, rusty at the foot; the roof's own waves show along its edge, a hand over the wall
#   the gates   two leaves as wide as they are high, of the same iron in a darker tone, in frames of flat black iron with two
#               braces across each leaf; over them the wall goes on
#   the lamp    a round one in a cage, alone high on the wall
#   a pillar    seven metres high: a base, a shaft of seven dressed blocks, a rough band over them, a slenderer neck of
#               four, and on top a scroll rolled to either side
# The waves are a quarter of a metre wide here, and a third on the roof, and not a hand's breadth, so that they can be seen
# from a car. What is not the shed's: the gate at a platform's height (`hatch`), for the side that lorries load at.
#
# A kit: a shed is laid out in bays of 4 m and may be two spans wide, which then share the gutter between them.
#   wall    a bay of blind wall, its middle at 0, its face at z = 0
#   gate    the same with a gate to the ground
#   hatch   the same with a gate 1.12 over the ground
#   roof    a bay of roof over a span, the middle of the span at 0
#   end     the whole gable of a span, its face at z = 0, with its gate and the roof's edge over it
#   ajar    the same, one leaf of its gate slid a metre aside and the light on inside
#   blind   the same without a gate, with louvres high up
#   lamp    a lamp, its foot on the wall at 0
#   pillar  a pillar, standing at 0
# All but the last two are white, in tones: the game paints them.
#
# X to the right, Y up, Z out of the wall (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import LAMP, PANES, Place, toned  # noqa: E402
from kit.quays import IRON, Kit, corrugated, leaves  # noqa: E402

FLUE = '#8b8580'
BAY, SPAN, EAVE, RIDGE = 4.0, 9.6, 4.7, 7.15
HALF = SPAN / 2
STEEP = (RIDGE - EAVE) / HALF
WHITE, LEAF, ROOF, CAP, LOUVRE = '#ffffff', '#d4d4d4', '#f2f2f2', '#dcdcdc', '#5d5d5d'
#: The sheets of the roof as the weather has left them, and the bare iron where they meet.
SHEETS = ['#f6f6f6', '#ebe8e2', '#f2f2f0', '#e6e3dd', '#edebe6']
SEAM = '#c9b49d'
STONE = ['#a29d92', '#aba699', '#98938a']
ROUGH = '#8b867c'
DOCK = 1.12

wall = Place((0, 0, 0), (1, 0, 0))
roofline = lambda u: RIDGE - STEEP * abs(u) - 0.02  # noqa: E731


#: How far the leaf of a gate that stands open is slid aside.
OPEN = 1.05


#: What stands before the light: from where to where, how high, and how far back.
STANDING = ((0.66, 0.92, 0.72, -0.06), (0.24, 0.5, 0.95, -0.065))


def lit_inside(house, u1, v0, v1):
    """What is seen through a gate that stands open as far as u1: the lit inside of the shed, and a few things that stand before the light."""
    outer = [(-0.05, v0 - 0.06), (u1 + 0.05, v0 - 0.06), (u1 + 0.05, v1 + 0.04), (-0.05, v1 + 0.04)]
    inner = [(0.0, v0), (u1, v0), (u1, v1), (0.0, v1)]
    far, near, back = -0.115, -0.056, -0.15
    faces = [([wall(*p, far) for p in inner], PANES[0]), ([wall(*p, back) for p in reversed(outer)], WHITE)]
    for k in range(4):
        j = (k + 1) % 4
        # The floor and what is over the door are of boards; the two sides are as bright as the back.
        faces.append(([wall(*inner[k], near), wall(*inner[j], near), wall(*inner[j], far), wall(*inner[k], far)], PANES[0] if k % 2 else LOUVRE))
        faces.append(([wall(*outer[k], back), wall(*outer[j], back), wall(*outer[j], near), wall(*outer[k], near)], WHITE))
        faces.append(([wall(*outer[k], near), wall(*outer[j], near), wall(*inner[j], near), wall(*inner[k], near)], LEAF))
    house.solid(faces)
    for a, b, high, d in STANDING:
        house.box((a, v0 + 0.005, d - 0.045), (b, v0 + high, d + 0.045), LOUVRE, wall, soft=True)


def walled(house, outline, gate, top, tone=WHITE, ajar=False):
    """A wall from outline[0] to outline[1] up to `top`, with a gate in it: `gate` is its left, foot, right and head. With
    `ajar` its right leaf, which hangs from a rail, is slid aside."""
    a, b = outline
    u0, v0, u1, v1 = gate
    waves = lambda wide: max(1, round(wide / 0.25))  # noqa: E731
    corrugated(house, wall, (a, u0), -0.15, top, tone, waves(u0 - a))
    corrugated(house, wall, (u1, b), -0.15, top, tone, waves(b - u1))
    # Over the gate, in two halves that meet under a ridge.
    for c, d in ((u0, 0.0), (0.0, u1)):
        corrugated(house, wall, (c, d), v1, top, tone, waves(d - c))
    if v0 > 0.1:
        corrugated(house, wall, (u0, u1), -0.15, v0, tone, waves(u1 - u0))
    many = max(4, round((u1 - u0) / 0.5))
    if ajar:
        leaves(house, wall, u0, v0, 0.0, v1, LEAF, count=1, waves=many, lock=False)
        slid = wall.moved(OPEN, 0, 0.17)
        leaves(house, slid, 0.0, v0 + 0.03, u1, v1, LEAF, count=1, waves=many)
        house.box((u0 - 0.16, v1 + 0.0, 0.1), (u1 + OPEN + 0.1, v1 + 0.12, 0.27), IRON, wall, soft=True)
        lit_inside(house, OPEN, v0, v1)
    else:
        leaves(house, wall, u0, v0, u1, v1, LEAF, waves=many)
    # Lined behind, so that the inside of the wall is of one piece, as its far shape is.
    for a, b in ((u0 - 0.03, -0.06), (OPEN + 0.06, u1 + 0.03)) if ajar else ((u0 - 0.03, u1 + 0.03),):
        house.box((a, v0 - 0.01, -0.1), (b, v1 + 0.03, -0.055), tone, wall)
    # The frame round it: two posts and the rail over it.
    for u in (u0 - 0.05, u1 + 0.05):
        house.box((u - 0.07, v0 - 0.1, -0.05), (u + 0.07, v1 + 0.02, 0.09), IRON, wall, soft=True)
    house.box((u0 - 0.16, v1 - 0.02, -0.05), (u1 + 0.16, v1 + 0.14, 0.12), IRON, wall, soft=True)


GATE, HATCH, GREAT = (-1.5, 0.02, 1.5, 3.3), (-1.4, DOCK + 0.006, 1.4, 3.72), (-1.75, 0.02, 1.75, 3.6)


def plain_gate(house, gate, ajar=False):
    u0, v0, u1, v1 = gate
    if ajar:
        # The leaf that stands still, the one slid aside over the wall, and between them the wall itself, for the light.
        for a, b, d in ((u0, 0.0, 0.06), (OPEN, u1 + OPEN, 0.23)):
            house.box((a, v0 - 0.02, -0.04), (b, v1, d), LEAF, wall)
            for p, q in ((a, b), (b, a)):
                house.bar(wall(p * 0.97 + (a + b) * 0.015, v0 + 0.05, d), wall(q * 0.97 + (a + b) * 0.015, v1 - 0.05, d), wall.out, 0.09, 0.02, IRON)
        house.box((u0 - 0.16, v1, -0.05), (u1 + OPEN + 0.1, v1 + 0.13, 0.26), IRON, wall)
        for a, b, high, _ in STANDING:
            house.box((a, v0, -0.04), (b, v0 + high, 0.07), LOUVRE, wall)
        return
    house.box((u0 - 0.03, v0 - 0.01, -0.1), (u1 + 0.03, v1 + 0.03, -0.055), WHITE, wall)
    house.box((u0 - 0.12, v0 - 0.02, -0.04), (u1 + 0.12, v1 + 0.14, 0.06), LEAF, wall)
    for a, b, c, d in ((u0, v0, 0, v1), (0, v0, u0, v1), (0, v0, u1, v1), (u1, v0, 0, v1)):
        house.bar(wall(a * 0.97, b + 0.05, 0.06), wall(c * 0.97, d - 0.05, 0.06), wall.out, 0.09, 0.02, IRON)
    house.box((u0 - 0.16, v1, -0.05), (u1 + 0.16, v1 + 0.14, 0.12), IRON, wall)


def sides(house, gate=None):
    if gate:
        walled(house, (-BAY / 2, BAY / 2), gate, EAVE)
    else:
        corrugated(house, wall, (-BAY / 2, BAY / 2), -0.15, EAVE, WHITE, 16)


def sides_far(house, gate=None):
    house.box((-BAY / 2, -0.15, -0.06), (BAY / 2, EAVE, 0.025), WHITE)
    if gate:
        plain_gate(house, gate)


def slopes(house, z0, z1, waves, thick=0.05):
    """Both slopes of the roof from z0 to z1, in waves, and the capping along the ridge."""
    over = 0.24
    for s in (-1, 1):
        down = Vector((s * HALF, EAVE - RIDGE, 0)).normalized()
        # Its right is along the ridge, so that its up is the way up the slope and its out is the sky's.
        on = Place((0, RIDGE, (z0 + z1) / 2), (0, 0, -s), -down)
        half = (z1 - z0) / 2
        reach = math.hypot(HALF + over, STEEP * (HALF + over))
        if waves > 1:
            # In sheets a metre wide, two to a slope, no two weathered alike, each lapped over the next one down.
            wide, middle = half / 2, -reach * 0.52
            for k in range(4):
                a = -half + wide * k
                for low, high, up in ((-reach, middle - 0.004, 0.0), (middle, -0.02, 0.014)):
                    corrugated(house, on.moved(0, 0, up), (a, a + wide), low, high, SHEETS[(k * 3 + (up > 0) * 2 + (s > 0)) % len(SHEETS)], waves // 4, thick, 0.04)
                    # Where two sheets meet the iron has lost its paint.
                    if k % 2 == 0:
                        house.bar(on(a + wide * 0.99, low + 0.12, thick + up - 0.012), on(a + wide * 0.99, high - 0.25, thick + up - 0.012), on.out, 0.07, 0.03, SEAM)
        elif waves:
            corrugated(house, on, (-half, half), -reach, -0.02, ROOF, waves, thick, 0.04)
        else:
            house.plate(on, [(-half, -reach), (half, -reach), (half, -0.0), (-half, -0.0)], -0.04, thick / 2, ROOF)
    ring = [(-0.3, -0.3 * STEEP + 0.01), (0.3, -0.3 * STEEP + 0.01), (0.3, -0.3 * STEEP + 0.075), (0.0, 0.1), (-0.3, -0.3 * STEEP + 0.075)]
    house.loft([[Vector((x, RIDGE + y, z)) for x, y in ring] for z in (z0, z1)], CAP)


def edge(house, waves):
    """The roof's end over a gable: it goes a hand out, with a flat strip up each side."""
    slopes(house, 0.0, 0.3, waves)
    for s in (-1, 1):
        a, b = Vector((s * (HALF + 0.24), EAVE - STEEP * 0.24 - 0.06, 0.31)), Vector((0, RIDGE - 0.06, 0.31))
        house.beam(a, b, 0.05, 0.22, CAP)


def gable(house, gate=None, ajar=False):
    if gate:
        walled(house, (-HALF, HALF), gate, roofline, ajar=ajar)
    else:
        for c, d in ((-HALF, 0.0), (0.0, HALF)):
            corrugated(house, wall, (c, d), -0.15, roofline, WHITE, 19)
        louvres(house)
    edge(house, 1)


def louvres(house, rows=6):
    house.box((-0.62, 4.4, 0.0), (0.62, 5.6, 0.07), LOUVRE, wall)
    for k in range(rows):
        y = 4.5 + k * 1.02 / max(1, rows - 1)
        house.bar(wall(-0.6, y, 0.07), wall(0.6, y, 0.07), wall.out, 0.09, 0.05, CAP)


def gable_far(house, gate=None, ajar=False):
    # Where the gate stands open the wall is as thick as the lit inside is deep, or the light would be lost behind it.
    house.plate(wall, [(-HALF, -0.15), (HALF, -0.15), (HALF, EAVE - 0.02), (0, RIDGE - 0.02), (-HALF, EAVE - 0.02)], -0.145 if ajar else -0.06, 0.025, WHITE)
    if gate:
        plain_gate(house, gate, ajar)
    else:
        house.box((-0.62, 4.4, 0.0), (0.62, 5.6, 0.1), LOUVRE, wall)
    edge(house, 0)


def lamp(house):
    """A bulkhead lamp: a round foot on the wall, its glass, and two hoops of wire crosswise over it."""
    def ring(r, d, sides=8):
        return [wall(r * math.cos(2 * math.pi * k / sides), r * math.sin(2 * math.pi * k / sides), d) for k in range(sides)]
    house.loft([ring(0.19, 0.0), ring(0.19, 0.07)], IRON)
    house.loft([ring(0.155, 0.06), ring(0.145, 0.13), ring(0.08, 0.19)], LAMP)
    for a, b in (((-1, 0), (1, 0)), ((0, -1), (0, 1))):
        points = [(a, 0.165, 0.07), (a, 0.155, 0.14), (a, 0.09, 0.205), (b, 0.09, 0.205), (b, 0.155, 0.14), (b, 0.165, 0.07)]
        house.pipe([wall(u * r, v * r, d) for (u, v), r, d in points], 0.014, IRON, sides=3)


def lamp_far(house):
    house.box((-0.17, -0.17, 0.0), (0.17, 0.17, 0.18), IRON, wall)


#: A pillar's blocks from the ground up: how high each is, and half how wide.
BLOCKS = [(0.62, 0.5)] + [(0.55, 0.39)] * 6 + [(0.42, 0.5)] + [(0.36, 0.36)] * 4


def pillar(house):
    y = -0.2
    for k, (high, half) in enumerate(BLOCKS):
        low = y
        y += high + (0.2 if not k else 0)
        rough = k == 7
        # Each stone has its edges cut, which is the joint to the next.
        cut = 0.02 if not rough else 0.09
        rings = [[Vector((x * h, v, z * h)) for x, z in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for v, h in
                 ((low, half - cut), (low + cut * 1.2, half), (y - cut * 1.2, half), (y, half - cut))]
        house.loft(rings, ROUGH if rough else STONE[k % 3])
    scroll(house, y, 10)


def scroll(house, y, sides):
    """The scroll: a roll that hangs over on either side, and a smaller one in the middle of its end."""
    r = 0.42
    ring = [(r * math.cos(2 * math.pi * k / sides), y + r * 0.8 + r * math.sin(2 * math.pi * k / sides)) for k in range(sides)]
    house.loft([[Vector((x, v, z)) for x, v in ring] for z in (-0.4, 0.4)], STONE[1], 50)
    if sides > 6:
        for s in (-1, 1):
            inner = [(0.2 * math.cos(2 * math.pi * k / 8), y + r * 0.8 + 0.2 * math.sin(2 * math.pi * k / 8)) for k in range(8)]
            house.loft([[Vector((x, v, z)) for x, v in inner] for z in sorted((s * 0.38, s * 0.45))], STONE[0], 50)


def pillar_far(house):
    for low, high, half in ((-0.2, 0.62, 0.49), (0.62, 3.92, 0.385), (3.92, 4.34, 0.46), (4.34, 5.9, 0.35)):
        house.box((-half, low, -half), (half, high, half), STONE[1])
    scroll(house, sum(high for high, _ in BLOCKS), 6)


def flue(house, sides=9):
    """An iron flue that stands in a roof: a collar where it goes through, two hoops, a cap on three legs, and stays down to the iron."""
    house.lathe((0, 0, 0), [(0.62, -0.6), (0.62, 0.18), (0.42, 0.34), (0.4, 2.2), (0.44, 2.22), (0.44, 2.34), (0.4, 2.36), (0.38, 4.2), (0.42, 4.22), (0.42, 4.34), (0.38, 4.36), (0.37, 5.1), (0.3, 5.1), (0.3, 4.9), (0.0, 4.9)], FLUE,
                sides=sides, crease=40)
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.4
        x, z = math.cos(a), math.sin(a)
        house.box((x * 0.33 - 0.025, 5.0, z * 0.33 - 0.025), (x * 0.33 + 0.025, 5.42, z * 0.33 + 0.025), FLUE)
        house.beam((x * 0.42, 4.28, z * 0.42), (x * 2.1, 0.1, z * 2.1), 0.03, 0.03, IRON, soft=False)
    house.lathe((0, 5.38, 0), [(0.56, 0.0), (0.56, 0.04), (0.0, 0.3)], FLUE, sides=sides, crease=40)


def flue_far(house):
    house.lathe((0, 0, 0), [(0.55, -0.6), (0.5, 0.3), (0.4, 0.3), (0.38, 5.38), (0.56, 5.38), (0.0, 5.7)], FLUE, sides=6, crease=180)


start()
kit = Kit()
GRIME = (0.0, 1.6, 0.2)
kit.piece('wall', lambda h: sides(h), lambda h: sides_far(h), -18, True, low=GRIME)
kit.piece('gate', lambda h: sides(h, GATE), lambda h: sides_far(h, GATE), -12, True, low=GRIME)
kit.piece('hatch', lambda h: sides(h, HATCH), lambda h: sides_far(h, HATCH), -6, True, low=GRIME)
kit.piece('roof', lambda h: slopes(h, -BAY / 2, BAY / 2, 12), lambda h: slopes(h, -BAY / 2, BAY / 2, 0), 3, True, darkest=0.85)
kit.piece('end', lambda h: gable(h, GREAT), lambda h: gable_far(h, GREAT), 15, True, low=GRIME)
kit.piece('blind', lambda h: gable(h), lambda h: gable_far(h), 27, True, low=GRIME)
kit.piece('ajar', lambda h: gable(h, GREAT, True), lambda h: gable_far(h, GREAT, True), 50, True, darkest=0.74, low=GRIME)
kit.piece('lamp', lamp, lamp_far, 34)
kit.piece('pillar', pillar, pillar_far, 36, low=(0.0, 1.2, 0.2))
kit.piece('flue', flue, flue_far, 41)
kit.shaded()
export('landmark', __file__)
