# The footbridge under the outlet: planks laid along between two white rails, with a white hoop over them every three
# metres and a net down each side, hung from two cables that swing from a pair of white frames on each bank. `span` is
# what sways: it turns about the line its cables hang from. It runs along Z in the places of kit/house, 26 m from bank to
# bank, its planks level with the ground at 0 at both ends and a hand lower in the middle.
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import House, chance, toned
from kit.wayside import rock
from kit.works.base import bake_shade

WHITE, WORN, NET, ROPE = '#e9e8e2', '#cfcdc4', '#3f6f66', '#5b5f60'
PLANKS = ['#8d7a5e', '#83715a', '#978466', '#7b6a54']
STONE, IRON = ['#4b494a', '#575453', '#403f42'], '#6b4a38'

LONG, HALF, RAIL, HOOP, FRAME = 13.0, 0.62, 1.12, 2.35, 3.9
BAYS = 8


def deck(z):
    """How high the planks are at `z`."""
    return -0.42 * (1 - (z / LONG) ** 2)


def cable(z):
    """How high the cables are: from the heads of the frames down to the rails in the middle."""
    return deck(0) + RAIL + 0.12 + (FRAME - 0.1 - deck(0) - RAIL - 0.12) * (z / LONG) ** 2


def hoop(house, z, half, foot, high, radius, corner, sides=4):
    pts = [(-half, foot), (-half, high - corner), (-half + corner * 0.3, high - corner * 0.3), (-half + corner, high), (half - corner, high), (half - corner * 0.3, high - corner * 0.3), (half, high - corner), (half, foot)]
    house.pipe([Vector((x, y, z)) for x, y in pts], radius, WHITE, sides)


start()
house = House()
stations = [-LONG + 2 * LONG * k / BAYS for k in range(BAYS + 1)]
for one, two in zip(stations, stations[1:]):
    a, b = deck(one), deck(two)
    for k in range(4):
        x = -0.45 + 0.3 * k
        tone = PLANKS[int(chance(k, one) * 4)]
        house.beam((x, a - 0.03, one + 0.01), (x, b - 0.03, two - 0.01), 0.28, 0.06, tone)
    for side in (-1, 1):
        x = side * HALF
        house.beam((x, a + RAIL, one), (x, b + RAIL, two), 0.07, 0.07, WHITE)
        house.beam((x, a - 0.1, one), (x, b - 0.1, two), 0.06, 0.1, ROPE)
        # The net: a strand along and a zigzag between them, which cross one before the other.
        house.beam((x, a + 0.6, one), (x, b + 0.6, two), 0.012, 0.03, NET)
        steps = 3
        for k in range(steps):
            z0, z1 = one + (two - one) * k / steps, one + (two - one) * (k + 1) / steps
            up = k % 2 == 0
            by = x + (0.015 if up else -0.015)
            house.beam((by, deck(z0) + (0.02 if up else RAIL - 0.04), z0), (by, deck(z1) + (RAIL - 0.04 if up else 0.02), z1), 0.012, 0.03, NET)
for k, z in enumerate(stations[1:-1]):
    y = deck(z)
    hoop(house, z, HALF + 0.05, y - 0.14, y + HOOP, 0.045, 0.3)
    house.box((-HALF - 0.05, y - 0.17, z - 0.05), (HALF + 0.05, y - 0.07, z + 0.05), IRON)
# The cables, and the hangers down to the rails.
fine = [-LONG + 2 * LONG * k / 8 for k in range(9)]
for side in (-1, 1):
    x = side * (HALF + 0.16)
    house.pipe([Vector((x, cable(z), z)) for z in fine], 0.028, ROPE, 4)
    for z in stations[1:-1]:
        house.beam((x, cable(z), z), (side * HALF, deck(z) + (RAIL if abs(z) > 1 else 0.6), z), 0.02, 0.02, ROPE)
span = house.node('span', (0, 1.4, 0))

for end in (-1, 1):
    z = end * LONG
    # The frame the cables run over, its stays down to a block in the ground, and a footing of stones.
    hoop(house, z + end * 0.05, HALF + 0.16, -0.5, FRAME, 0.075, 0.42, 5)
    for side in (-1, 1):
        x = side * (HALF + 0.16)
        house.pipe([Vector((x, FRAME - 0.12, z)), Vector((x + side * 0.5, 0.05, z + end * 3.0))], 0.028, ROPE, 4)
        house.box((x + side * 0.5 - 0.24, -0.4, z + end * 3.0 - 0.3), (x + side * 0.5 + 0.24, 0.2, z + end * 3.0 + 0.3), WORN, bevel=0.06)
        house.beam((x, 1.75, z + end * 0.05), (x + side * 0.55, 0.0, z + end * 0.05), 0.07, 0.07, WHITE)
        size = 0.5 + 0.2 * chance(side, end)
        rock(house, (side * 1.15, 0.0, z + end * 0.2), (size, size * 0.7, size), STONE[side], end * 7 + side, sides=6)
    house.box((-0.85, -1.1, min(z - end * 0.1, z + end * 0.9)), (0.85, -0.06, max(z - end * 0.1, z + end * 0.9)), WORN)
    house.box((-0.62, -0.08, min(z + end * 0.02, z + end * 0.94)), (0.62, 0.0, max(z + end * 0.02, z + end * 0.94)), PLANKS[1])
ends = house.node('ends')
bake_shade([span], floor=False, reach=0.5, darkest=0.6)
bake_shade([ends], reach=0.6, darkest=0.55)

simple = House()
wide = [-LONG, -LONG / 3, LONG / 3, LONG]
for one, two in zip(wide, wide[1:]):
    simple.beam((0, deck(one) - 0.05, one), (0, deck(two) - 0.05, two), 1.2, 0.12, PLANKS[0])
    for side in (-1, 1):
        simple.beam((side * HALF, deck(one) + RAIL, one), (side * HALF, deck(two) + RAIL, two), 0.08, 0.08, WHITE)
        simple.beam((side * (HALF + 0.16), cable(one), one), (side * (HALF + 0.16), cable(two), two), 0.06, 0.06, ROPE)
for z, high, foot in [(z, deck(z) + HOOP, deck(z)) for z in stations[1:-1]] + [(-LONG, FRAME, -0.5), (LONG, FRAME, -0.5)]:
    for side in (-1, 1):
        simple.beam((side * (HALF + 0.1), foot, z), (side * (HALF + 0.1), high, z), 0.09, 0.09, WHITE, up=(0, 0, 1))
    simple.beam((-HALF - 0.1, high, z), (HALF + 0.1, high, z), 0.07, 0.07, WHITE)
# What it stands on at either bank, the stones there, and what its stays are tied to.
for end in (-1, 1):
    z = end * LONG
    simple.box((-0.85, -1.1, min(z - end * 0.1, z + end * 0.94)), (0.85, 0.0, max(z - end * 0.1, z + end * 0.94)), WORN)
    for side in (-1, 1):
        x = side * (HALF + 0.16)
        simple.beam((x, FRAME - 0.12, z), (x + side * 0.5, 0.05, z + end * 3.0), 0.06, 0.06, ROPE)
        simple.box((x + side * 0.5 - 0.24, -0.4, z + end * 3.0 - 0.3), (x + side * 0.5 + 0.24, 0.2, z + end * 3.0 + 0.3), WORN)
        size = 0.5 + 0.2 * chance(side, end)
        rock(simple, (side * 1.15, 0.0, z + end * 0.2), (size, size * 0.7, size), STONE[side], end * 7 + side, sides=6)
seen_as([far_node(simple, 'far')], [span, ends])
export('landmark', __file__)
