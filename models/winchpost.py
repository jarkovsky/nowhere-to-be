# What a winch rope goes round where no tree grows: seven old piles driven in close together and bound with an iron hoop, stout as a big trunk. The game
# puts its orange strap round them, 1.26 m across and from 0.84 to 1.26 m up (see src/world/winch.js), so they fill that and no more.
#
# Traced from the old piles in the tidal rivers of Oregon, silver above and dark below: the photograph with a bald eagle on one of them by the state's
# Department of Fish & Wildlife (Wikimedia Commons, "bald eagle swart ODFW"), and those of the piles of Astoria's canneries there. What was
# measured: a pile is a seventh as thick as the longest stands high; neighbours stand 0.75 to 1.0 of that; the lower third is dark and
# wet; each has split along its grain in five or six deep lines, narrows by a tenth to its top, and ends in splinters on a slant,
# not in a cut; grass and moss have taken hold in the tops of the short ones.
#
# Blender -b --factory-startup -P models/winchpost.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance  # noqa: E402
from kit.wayside import MOSS, mound, rock  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

SILVER = ['#a39a8a', '#948a7a', '#afa695', '#8c8375']
DARK = ['#574c40', '#5f5446', '#4d4439']
SPLIT, CUT, RUST = '#6d6355', '#b3a78f', '#5f4437'
#: Each pile: where it stands, how high, and which way its top slants.
RING = 0.4
TALL = [1.98, 1.62, 2.12, 1.55, 1.8, 1.5]
PILES = [(RING * math.sin(math.pi * k / 3 + 0.2), RING * math.cos(math.pi * k / 3 + 0.2), high, 1.1 * k) for k, high in enumerate(TALL)] + [(0.0, 0.0, 2.36, 4.0)]


def pile(house, x, z, high, way, salt):
    """One pile: ten corners round, every other one sunk where the wood has split, more of it the higher it stands."""
    sides = 10
    rings = []
    for y, r, deep in ((-0.9, 0.2, 0.04), (0.42, 0.198, 0.1), (0.7, 0.195, 0.15), (high * 0.86, 0.19, 0.2), (high, 0.165, 0.24)):
        ring = []
        for i in range(sides):
            a = 2 * math.pi * (i + 0.3 * (chance(i, salt) - 0.5)) / sides + salt
            reach = r * (1 - (deep if i % 2 else 0) * (0.5 + chance(i, salt, 3)))
            up = y
            if y == high:
                # One long splinter on the high side of it, and the rest worn down.
                up += 0.085 * math.cos(a - way) + (0.03 * chance(i, salt, 6) if i % 2 == 0 else -0.015) + (0.1 if i == int(sides * (way - salt) / (2 * math.pi)) % sides else 0)
            elif y > 0.4:
                up += 0.16 * (chance(i, salt, y) - 0.5)
            ring.append(Vector((x + math.sin(a) * reach, up, z + math.cos(a) * reach)))
        rings.append(ring)
    pale, wet = SILVER[int(salt * 1.7) % 4], DARK[int(salt * 2.3) % 3]
    faces = [(rings[0], wet)]
    for n, (one, two) in enumerate(zip(rings, rings[1:])):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], wet if n < 2 else pale))
    heart = Vector((x, high - 0.02, z))
    faces += [([rings[-1][i], rings[-1][(i + 1) % sides], heart], CUT if i % 3 else SPLIT) for i in range(sides)]
    house.solid(faces, 34)


start()
house = House()
for k, (x, z, high, way) in enumerate(PILES):
    pile(house, x, z, high, way, k + 1.0)


def round_them(y, out, sides=18):
    """A hoop lying against the piles: it bends round each of the six and runs straight to the next."""
    ring = []
    for i in range(sides):
        a = 2 * math.pi * i / sides + 0.2
        near = math.cos(3 * (a - 0.2)) ** 2
        ring.append(Vector((math.sin(a) * (0.565 + 0.035 * near + out), y, math.cos(a) * (0.565 + 0.035 * near + out))))
    return ring


for y, high in ((1.4, 0.05), (0.62, 0.04)):
    house.loft([round_them(y - high, -0.05), round_them(y - high, 0.012), round_them(y + high, 0.012), round_them(y + high, -0.05)], RUST)
# Two of its short ones have moss in their tops, and stones are packed round the foot of them all.
for k in (3, 5):
    x, z, high, _ = PILES[k]
    mound(house, (x, high - 0.02, z), (0.13, 0.09, 0.12), MOSS, k, 7, rings=2)
for k in range(9):
    a = 2 * math.pi * (k + 0.5 * chance(k, 1.4)) / 9
    size = 0.15 + 0.09 * chance(k, 5.1)
    rock(house, (math.sin(a) * 0.72, 0.0, math.cos(a) * 0.72), (size, size * 0.8, size), ['#6a6467', '#7b7472', '#5a5557'][k % 3], k + 3.0)
near = house.node('post')
bake_shade([near], reach=0.5, darkest=0.42)
simple = House()
for k, (x, z, high, _) in enumerate(PILES):
    simple.lathe((x, 0, z), [(0.2, -0.9, DARK[k % 3]), (0.2, 0.56, SILVER[k % 4]), (0.175, high)], DARK[k % 3], 5, phase=k)
seen_as([far_node(simple, 'far')], [near])
export('prop', __file__)
