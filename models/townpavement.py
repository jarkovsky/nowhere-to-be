# The pavement of a small town's street, in lengths that the game lays end to end along the fronts of a row of houses:
# small grey setts in courses between the houses and a kerb of granite.
#
# Traced from the pavement before the house at Náměstí 5. května 67 in Jablonné nad Orlicí, from the photographs on
# Wikimedia Commons its neighbours are traced from (see balconyhouse.py). Taken from them, with a door's 2.1 m as the measure:
#   - kerb stones a metre long and 0.25 m wide, a hand over the asphalt (two thirds of that here, for a wheel that comes up on it), their top edge rounded off
#   - setts in courses along the street, warm grey and a cooler one, a few relaid in another tone
#   - 3.5 m from the kerb to the fronts, where it ends against the plinths
# A sett is a hand across; here the courses are drawn in patches of sixteen, which is what shows from a car.
#
#   run      3.5 m of it along X from its left end, from the kerb's face at z = 3.75 back to the fronts at z = 0
#   end      a kerb across the end of it, at its left
#   far.run  the same, plain
#
# Blender -b --factory-startup -P models/townpavement.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

LONG, DEEP, KERB, TOP = 3.5, 3.75, 0.25, 0.07
SETTS = ['#a9a49a', '#a29e95', '#aea99e', '#9b9891', '#a8a195']
GRANITE = ['#bdb9b0', '#b4b1a9', '#c4c0b6']


def stone(house, a, b, colour):
    """A kerb stone between two corners of its plan, its front edge eased."""
    (x0, z0), (x1, z1) = a, b
    if x1 - x0 > z1 - z0:
        ring = [(-0.3, z0), (TOP + 0.02, z0), (TOP + 0.02, z1 - 0.04), (TOP - 0.02, z1), (-0.3, z1)]
        house.loft([[(x, y, z) for y, z in ring] for x in (x0, x1)], colour)
    else:
        ring = [(x0, -0.3), (x0, TOP - 0.02), (x0 + 0.04, TOP + 0.02), (x1, TOP + 0.02), (x1, -0.3)]
        house.loft([[(x, y, z) for x, y in ring] for z in (z0, z1)], colour)


def laid(house, count, rows, tones, skirt=True):
    """The setts as one solid, its top cut into patches: `count` along and `rows` across."""
    w, d = LONG / count, (DEEP - KERB) / rows
    faces = []
    for i in range(count):
        for j in range(rows):
            pick = tones[int(chance(i // 2 * 2 + j % 2, j, 4.3) * len(tones))]
            at = [(w * i, d * j), (w * i, d * (j + 1)), (w * (i + 1), d * (j + 1)), (w * (i + 1), d * j)]
            faces.append(([(x, TOP, z) for x, z in at], pick))
    edge = [(w * i, 0.0) for i in range(count)] + [(LONG, d * j) for j in range(rows)] + [(LONG - w * i, DEEP - KERB) for i in range(count)] + [(0.0, DEEP - KERB - d * j) for j in range(rows)]
    for k, a in enumerate(edge):
        b = edge[(k + 1) % len(edge)]
        faces.append(([(a[0], TOP, a[1]), (b[0], TOP, b[1]), (b[0], -0.3, b[1]), (a[0], -0.3, a[1])], tones[0]))
    faces.append(([(x, -0.3, z) for x, z in edge], tones[0]))
    house.solid(faces)


start()
run, end = House(), House()
laid(run, 7, 7, SETTS)
for k in range(3):
    a, b = LONG * k / 3, LONG * (k + 1) / 3
    stone(run, (a + 0.006, DEEP - KERB), (b - 0.006, DEEP), GRANITE[k])
for k in range(3):
    a, b = DEEP * k / 3, DEEP * (k + 1) / 3
    stone(end, (-KERB, a + 0.006), (0.0, b - 0.006), GRANITE[(k + 1) % 3])
near = [run.node('run'), end.node('end')]
bake_shade(near, reach=0.3, darkest=0.85)
plain = House()
laid(plain, 1, 1, [SETTS[0]])
plain.box((0, -0.3, DEEP - KERB), (LONG, TOP + 0.02, DEEP), GRANITE[0])
made = far_node(plain, 'far.run')
seen_as([made], near[:1])
export('prop', __file__)
