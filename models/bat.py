# A noctule bat in flight: a brown furry body, round ears, and wings of bare skin stretched between long fingers, hollow
# along the back edge from one finger to the next. Five of them flit about together, so each is a few dozen triangles.
#
# Traced from photographs of two flying overhead (iNaturalist, under open licences): each wing as long as the body twice
# over and half as deep as it is long, bent at the wrist a third of the way out. Larger than life (0.9 m from tip to tip).
#
# Its nodes: body, wing.r and wing.l. It flies at 0.5 m here.
#
#   Blender -b --factory-startup -P models/bat.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at
from kit.swamp.birds import feathers, left

COLOURS = ['#6b4630', '#3a3036', '#4a3d44', '#2a2226']
FUR, SKIN, THIN, DARK = range(4)

HIGH = 0.5
SHOULDER = (0.04, 0.05, HIGH + 0.01)


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([at(-0.13, z, 0.02), at(-0.05, z, 0.05, 0.04), at(0.05, z, 0.056, 0.046), at(0.11, z + 0.01, 0.042, 0.038), at(0.16, z + 0.005, 0.02)], sides=6, start='cone', end='dome', slot=FUR, far=(4, [0, 2, 4]))
    if not coarse:
        ear = Shape().ball((0.03, 0.1, z + 0.045), (0.019, 0.009, 0.026), sides=5, rings=3, slot=DARK)
        body.add(ear.mirror())
        # The skin between its hind legs.
        feathers(body, [[(-0.035, -0.1, z), (0.035, -0.1, z)], [(-0.05, -0.2, z - 0.01), (0.05, -0.2, z - 0.01)]], [SKIN], thick=0.004)
    wing = Shape(coarse)
    front = [(0.03, 0.06), (0.15, 0.13), (0.28, 0.08), (0.45, -0.06)]
    back = [(0.03, -0.11), (0.17, -0.09), (0.3, -0.13), (0.455, -0.075)]
    if coarse:
        feathers(wing, [[(x, y, z) for x, y in front[::3]], [(x, y, z) for x, y in back[::3]]], [SKIN], thick=0.004)
    else:
        rows = []
        for t in (0, 0.42, 1):
            row = []
            for k, ((fx, fy), (bx, by)) in enumerate(zip(front, back)):
                row.append((fx + (bx - fx) * t, fy + (by - fy) * t, z + 0.02 * (k % 2) * (1 - t)))
                if k < 3:
                    # Between two fingers the skin runs in.
                    (gx, gy), (cx, cy) = front[k + 1], back[k + 1]
                    row.append(((fx + gx) / 2 * (1 - t) + (bx + cx) / 2 * t, (fy + gy) / 2 * (1 - t) + ((by + cy) / 2 + 0.035) * t, z))
            rows.append(row)
        feathers(wing, rows, [SKIN, THIN], thick=0.005)
    return {'body': body, 'wing.r': wing, 'wing.l': Shape(coarse).add(wing).mirror_only()}


assemble(__file__, COLOURS, build, kind='alone', origins={'wing.r': SHOULDER, 'wing.l': left(SHOULDER)},
         shade={one: dict(reach=0.1, floor=False) for one in ('body', 'wing.r', 'wing.l')})
