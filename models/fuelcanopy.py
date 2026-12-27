# The petrol station's canopy: a flat roof with a red band round it on two square columns, over the
# island the pumps stand on, and beside it in the file the tall sign for the road, a red slab with a
# pump on it over the lit rows of its prices. The pumps are models/fuelpump.py.
#
#   canopy     the roof with its lamps' frames, and the island
#   column, …  one of its two columns, with its footing
#   lamp, …    a lamp's frame under the roof, and `glow.lamp` its lens
#   sign       the slab by the road, looking both ways along X from its own origin
#   face, …    what is on each of its two faces, and `glow.price` the lit rows
#
# Blender -b --factory-startup -P models/fuelcanopy.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403

RED, WHITE, SOFFIT = '#c8402f', '#f2efe6', '#e6e6df'
ROOF, KERB, PAVING = '#c3c6c1', '#dad7cc', '#b3b0a5'
STEEL, DARK, LIT, BLUE = '#9aa3a5', '#33383a', '#f6f2e2', '#2f6bb8'
SOFT = 50


def oblong(x, y, corner, steps=2):
    return rounded([(-x, -y, corner), (x, -y, corner), (x, y, corner), (-x, y, corner)], steps)


def canopy(b):
    # From below: a pale ceiling, a white lip, the red band and a white rim, with the roof sunk behind it.
    wide, deep = 6.5, 4.0
    b.add('canopy', slab(oblong(wide - 0.08, deep - 0.08, 0.3), (4.86, 5.2), SOFFIT), SOFT)
    b.add('canopy', slab(oblong(wide, deep, 0.35), (4.94, 5.42), RED), SOFT)
    b.add('canopy', ring(oblong(wide + 0.05, deep + 0.05, 0.38), oblong(wide - 0.25, deep - 0.25, 0.2), 5.38, 5.56, WHITE, ABOVE), SOFT, casts=False)
    b.add('canopy', ribs((-wide + 0.2, wide - 0.2), 1.05, 0.05, lambda x: deep - 0.24, lambda x: -deep + 0.24, 0.06, ROOF, ABOVE, (0, 0, 5.44), rib=0.09))
    # A thin white line round the band.
    b.add('canopy', ring(oblong(wide + 0.02, deep + 0.02, 0.37), oblong(wide - 0.1, deep - 0.1, 0.3), 5.04, 5.1, WHITE, ABOVE), SOFT)
    for x in (-2.2, 2.2):
        b.add('canopy', block((x - 0.015, x + 0.015), (-3.9, 3.9), (4.852, 4.9), STEEL), casts=False)
    # The island: a kerb with round ends and paving in it.
    b.add('canopy', slab(oblong(4.0, 0.75, 0.7, 4), (-0.3, 0.19), KERB, soft=0.03, where=lambda e: middle(e).z > 0.1 and abs(e.verts[0].co.z - e.verts[1].co.z) < 0.01), SOFT)
    b.add('canopy', slab(oblong(3.82, 0.58, 0.55, 3), (0.1, 0.2), PAVING), SOFT)


def columns(b):
    parts = [
        (block((-0.32, 0.32), (-0.32, 0.32), (-0.3, 0.3), KERB, soft=0.04), SOFT),
        (block((-0.19, 0.19), (-0.19, 0.19), (0.28, 4.88), WHITE, soft=0.045, where=upright_edges), SOFT),
        (block((-0.215, 0.215), (-0.215, 0.215), (0.28, 0.42), STEEL, soft=0.045, where=upright_edges), SOFT),
        (block((-0.205, 0.205), (-0.205, 0.205), (0.95, 1.25), RED, soft=0.045, where=upright_edges), SOFT),
        (block((-0.27, 0.27), (-0.27, 0.27), (4.74, 4.88), STEEL, soft=0.04, where=upright_edges), SOFT),
    ]
    twins(b, 'column', parts, places=[(-4.6, 0, 0), (4.6, 0, 0)])
    # The lamps let into the ceiling, in two rows.
    places = [(x, y, 4.86) for x in (-4.3, 0, 4.3) for y in (-2.0, 2.0)]
    twins(b, 'lamp', [ring(square(0.46), square(0.36), -0.03, 0.03, STEEL, ABOVE)], places=places, casts=False)
    twins(b, 'glow.lamp', [block((-0.37, 0.37), (-0.37, 0.37), (-0.015, 0.03), LIT)], places=places)
    # In the middle of the island, a can of water with a brush for the windscreen, and paper towels.
    b.add('canopy', block((-0.16, 0.16), (-0.13, 0.13), (0.19, 0.95), DARK, soft=0.03), SOFT)
    b.add('canopy', block((-0.2, 0.2), (-0.16, 0.16), (0.92, 1.24), BLUE, soft=0.04), SOFT)
    b.add('canopy', block((-0.12, 0.12), (-0.165, 0.165), (0.99, 1.11), WHITE), casts=False)
    b.add('canopy', pipe([(0.1, 0.05, 1.2), (0.16, 0.05, 1.55)], 0.014, STEEL, sides=4))
    b.add('canopy', turn(block((0.06, 0.26), (0.03, 0.07), (1.53, 1.6), RED), 'Y', 10, (0.16, 0.05, 1.56)))


def square(a):
    return [(-a, -a), (a, -a), (a, a), (-a, a)]


def sign(b):
    at = (12, 0, 0)
    stem = [(-0.44, -0.5), (0.44, -0.5), (0.36, 0.25), (0.36, 1.6), (-0.36, 1.6), (-0.36, 0.25)]
    body = [
        (prism(stem, -0.13, 0.13, STEEL, SIDE), 40),
        (soften(prism(rounded([(-0.95, 1.5, 0.1), (0.95, 1.5, 0.1), (0.95, 7.0, 0.3), (-0.95, 7.0, 0.3)], 3), -0.17, 0.17, WHITE, SIDE), 0.03, segments=1, where=lambda e: not runs(e, 0)), SOFT),
    ]
    twins(b, 'sign', body, places=[at])
    out = 0.17
    face = [
        (prism(rounded([(-0.87, 4.95), (0.87, 4.95), (0.87, 6.92, 0.24), (-0.87, 6.92, 0.24)], 3), out - 0.02, out + 0.012, RED, SIDE), 40),
        (prism([(-0.87, 1.6), (0.87, 1.6), (0.87, 4.9), (-0.87, 4.9)], out - 0.02, out + 0.012, DARK, SIDE), 40),
        # The pump: its body on a foot, its window, and the hose round its side to a nozzle.
        (prism([(-0.42, 5.28), (0.24, 5.28), (0.24, 5.36), (0.17, 5.36), (0.17, 6.5), (0.09, 6.58), (-0.27, 6.58), (-0.35, 6.5), (-0.35, 5.36), (-0.42, 5.36)], out, out + 0.03, WHITE, SIDE), 40),
        (block((out, out + 0.045), (-0.24, 0.06), (6.06, 6.4), RED), 40),
        (prism(stroke([(0.15, 5.85), (0.33, 5.85), (0.33, 5.5), (0.47, 5.5), (0.47, 6.12), (0.3, 6.4)], 0.07), out, out + 0.03, WHITE, SIDE), 40),
    ]
    rows = []
    for k in range(4):
        z = 4.18 - k * 0.72
        face.append((block((out, out + 0.03), (-0.74, -0.42), (z, z + 0.46), ('#3f8f5a', '#e0b23c', RED, BLUE)[k]), 40))
        # Three figures and a small one, which are only lit bars.
        for y, w, h in ((-0.27, 0.22, 0.46), (0.06, 0.22, 0.46), (0.42, 0.22, 0.3)):
            rows.append(block((out, out + 0.024), (y, y + w), (z + 0.46 - h, z + 0.46), LIT))
    twins(b, 'face', face, places=[at], casts=False)
    twins(b, 'glow.price', rows, places=[at])
    for name in ('face', 'glow.price'):
        b.stand(name + '.b', None, at, like=name, turn=(0, 0, 180))


def build(b):
    canopy(b)
    columns(b)
    sign(b)


raise_up(build, __file__)
