# The explorers' tent beside their truck: a small orange dome with an arched porch, the fly drawn tight over two crossed
# poles and pegged out with cords, and stones on its hem against the wind. At night it is lit from inside: `lamp.tent` is
# the fly between its poles, which the game makes glow. The porch looks out of the front (+Z in the places of kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.house import House, chance, toned
from kit.wayside import rock
from kit.works.base import bake_shade

FLY, PALE, SEAM, SKIRT = '#e8862c', '#f0a04a', '#b85a20', '#5d6468'
GROUND, POLE, CORD, STONE, DARK = '#3b4246', '#c9cdca', '#d8d4c4', ['#4b494a', '#575453'], '#2c3033'

WIDE, DEEP, HIGH = 1.5, 1.32, 1.62


def dome(turn, t):
    """A point of the fly: `turn` round it, and `t` from its hem (0) to its top (1). It is tight between the poles."""
    # The four poles stand at the corners; between them the cloth is drawn in.
    corner = math.cos(2 * (turn - math.pi / 4)) ** 2
    reach = math.cos(t * math.pi / 2) ** 0.8 * (0.86 + 0.16 * corner)
    return Vector((WIDE * reach * math.sin(turn) * 1.05, 0.06 + HIGH * math.sin(t * math.pi / 2) ** 0.92, DEEP * reach * math.cos(turn) * 1.05))


def cloth(house, count, steps):
    turns = [2 * math.pi * k / count for k in range(count)]
    levels = [0.0, 0.1, 0.3, 0.52, 0.76, 1.0] if steps > 4 else [0.0, 0.3, 0.65, 1.0]
    faces = [([dome(a, 0) for a in turns], SKIRT)]
    for k, a in enumerate(turns):
        b = turns[(k + 1) % count]
        side = int(((a + math.pi / count) % (2 * math.pi)) / (math.pi / 2) + 0.5) % 4
        for low, high in zip(levels, levels[1:]):
            tone = SKIRT if low == 0 and steps > 4 else (PALE if side % 2 else FLY)
            face = [dome(a, low), dome(b, low), dome(b, high), dome(a, high)]
            faces.append((face[:3] if high == 1 else face, tone))
    house.solid(faces, 32)


def porch(house, fine):
    """The hood in front: an arch, its cloth running back up to the dome, and the door rolled to one side."""
    arcs = []
    steps = 8 if fine else 4
    for z, half, high in ((DEEP * 1.62, 0.6, 0.86), (DEEP * 1.1, 0.72, 1.06), (DEEP * 0.45, 0.74, 1.22)):
        arcs.append([Vector((half * math.cos(math.pi * k / steps), 0.05 + high * math.sin(math.pi * k / steps) ** 0.85, z + (0.1 * math.sin(math.pi * k / steps)))) for k in range(steps + 1)])
    faces = [(arcs[0], DARK), (arcs[-1], FLY)]
    for one, two in zip(arcs, arcs[1:]):
        for k in range(steps):
            faces.append(([one[k], one[k + 1], two[k + 1], two[k]], SKIRT if k in (0, steps - 1) and not fine else FLY))
        faces.append(([one[0], one[-1], two[-1], two[0]], GROUND))
    house.solid(faces, 50)
    return arcs[0]


start()
house = House()
cloth(house, 24, 6)
arch = porch(house, True)
glow = house.node('lamp.tent')

# The poles in their sleeves, from corner to corner over the top, and round the mouth of the porch.
for turn in (math.pi / 4, 3 * math.pi / 4):
    line = [dome(turn, t) for t in (0, 0.2, 0.42, 0.68)] + [dome(turn, 0.999)] + [dome(turn + math.pi, t) for t in (0.68, 0.42, 0.2, 0)]
    out = [p + (p - Vector((0, 0.4, 0))).normalized() * 0.012 for p in line]
    house.pipe(out, 0.022, SEAM, 5)
house.pipe([p + Vector((0, 0.01, 0.012)) for p in arch], 0.022, SEAM, 5)
# The door, half open: one side of it hangs, the other is rolled and tied back. Inside, the edge of a mat.
front = DEEP * 1.62
house.solid([([Vector(p) for p in ((-0.56, 0.05, front + 0.02), (-0.06, 0.05, front + 0.06), (-0.04, 0.88, front + 0.1), (-0.32, 0.79, front + 0.09), (-0.54, 0.42, front + 0.05))], PALE),
             ([Vector(p) for p in ((-0.56, 0.05, front - 0.02), (-0.06, 0.05, front + 0.02), (-0.04, 0.88, front + 0.06), (-0.32, 0.79, front + 0.05), (-0.54, 0.42, front + 0.01))], PALE)]
            + [([Vector(a), Vector(b), Vector(b) - Vector((0, 0, 0.04)), Vector(a) - Vector((0, 0, 0.04))], PALE) for a, b in (
                ((-0.56, 0.05, front + 0.02), (-0.06, 0.05, front + 0.06)), ((-0.06, 0.05, front + 0.06), (-0.04, 0.88, front + 0.1)), ((-0.04, 0.88, front + 0.1), (-0.32, 0.79, front + 0.09)),
                ((-0.32, 0.79, front + 0.09), (-0.54, 0.42, front + 0.05)), ((-0.54, 0.42, front + 0.05), (-0.56, 0.05, front + 0.02)))])
house.pipe([Vector((0.55, 0.08, front + 0.05)), Vector((0.5, 0.48, front + 0.08)), Vector((0.3, 0.8, front + 0.1))], 0.05, PALE, 6)
house.box((-0.5, 0.0, front - 0.1), (0.5, 0.06, front + 0.12), GROUND)
# Cords to their pegs, and stones on them.
for k, turn in enumerate((45, 135, 225, 315, 90, 270, 160, 200)):
    a = math.radians(turn)
    top = dome(a, 0.42 if k < 4 else 0.3)
    far_ = Vector((WIDE * 1.75 * math.sin(a), 0.03, DEEP * 1.75 * math.cos(a)))
    house.beam(top, far_, 0.012, 0.012, CORD)
    house.beam(far_ + Vector((0, 0.09, 0)), far_ - Vector((0, 0.15, 0)), 0.03, 0.03, POLE, up=(0, 0, 1))
    if k % 2 == 0 or k > 5:
        size = 0.15 + 0.07 * chance(k, 2)
        rock(house, (far_.x * 0.97, 0.0, far_.z * 0.97), (size, size * 0.8, size), STONE[k % 2], k, sides=5)
# Two rucksacks and a lantern by the door.
for x, z, tone in ((0.92, front - 0.25, '#2f6a78'), (1.18, front - 0.42, '#7a3a34')):
    house.box((x - 0.15, 0.0, z - 0.12), (x + 0.15, 0.5, z + 0.12), tone, bevel=0.07)
    house.box((x - 0.17, 0.42, z - 0.14), (x + 0.17, 0.54, z + 0.14), toned(tone, 0.8), bevel=0.04)
trim = house.node('trim')
bake_shade([glow, trim], reach=0.6, darkest=0.55)

simple = House()
cloth(simple, 12, 3)
porch(simple, False)
bake_shade([simple.node('far')], reach=0.6, darkest=0.6)
export('prop', __file__)
