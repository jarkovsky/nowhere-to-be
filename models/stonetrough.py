# A trough for beasts hewn from one block of granite, water standing in it, a low wall left across it so that it has
# two basins, rust run down its end under the hole it is emptied by.
#
# Traced from the trough in the yard of the Kapplhof in the open-air museum at Finsterau (Bavarian Forest), one
# photograph on Wikimedia Commons, three-quarter from its end: "Freilichtmuseum Finsterau Kapplhof 4.jpg". Taken
# from it, with the flagstones' joints and the steps beside it as the measure: 2.4 m long by 0.85 m, 0.62 m high, its
# sides a hand thick and leaning in a little to the foot, the water a hand under the rim, the cross wall a third of
# the way from the far end and lower than the rim. The far side is taken to be as the near one.
#
# It lies across: X to the right, Y up, Z out of the front (see kit/house). It goes 0.45 m into the ground, for
# ground that slopes.
#
# Blender -b --factory-startup -P models/stonetrough.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

X, Z, HIGH, THICK, WATER = 1.2, 0.425, 0.62, 0.11, 0.5
GRANITE, RIM, RUST, DAMP = '#a19a8d', '#b0a99b', '#8a5f40', '#6f8f8c'


def ring(x, z, y):
    return [Vector((a, y, b)) for a, b in ((-x, -z), (x, -z), (x, z), (-x, z))]


def trough(made, plain=False):
    faces = []
    rings = [(ring(X - 0.05, Z - 0.05, -0.45), GRANITE), (ring(X - 0.015, Z - 0.015, HIGH - 0.03), GRANITE), (ring(X - 0.04, Z - 0.04, HIGH), RIM),
             (ring(X - THICK, Z - THICK, HIGH), RIM), (ring(X - THICK - 0.03, Z - THICK - 0.03, WATER), toned(GRANITE, 0.7))]
    if plain:
        rings = [rings[0], rings[1], rings[3], rings[4]]
    faces.append((rings[0][0], GRANITE))
    for (one, _), (two, tone) in zip(rings, rings[1:]):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    faces.append((rings[-1][0], DAMP))
    made.solid(faces)


start()
house = House()
trough(house)
house.box((-0.45, WATER - 0.1, -Z + THICK - 0.01), (-0.33, HIGH - 0.05, Z - THICK + 0.01), RIM)
house.plate(lambda u, v, d: Vector((X - 0.03 + d, v, u)), [(-0.05, 0.0), (0.06, 0.0), (0.03, 0.38), (-0.03, 0.38)], -0.05, 0.022, RUST)
body = house.node('body')
bake_shade([body], reach=0.6, darkest=0.62)
darken_low(body, 0.0, 0.4, 0.14)
trough(house, plain=True)
far = house.node('far')
bake_shade([far], reach=0.6, darkest=0.62)
darken_low(far, 0.0, 0.4, 0.14)
export('prop', __file__)
