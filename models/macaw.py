# A macaw in flight: a red parrot with a bare white face, a hooked bill, wings that go from red
# through yellow to blue, and a tail as long as the rest of it. The wings are in two parts, which
# turn at the shoulder and at the wrist. The game paints the same bird blue and gold for another
# kind. It flies at 1 m here.
#   Blender -b --factory-startup -P models/macaw.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.animal import assemble
from kit.forms import Shape, at

from mathutils import Vector

COLOURS = ['#c5342a', '#b92d25', '#f2ece0', '#2a2522', '#ecb32f', '#2f66b8', '#24508f', '#d8cdb4']
BACK, BELLY, FACE, DARK, GOLD, BLUE, TIP, BILL = range(8)

HIGH = 1.0
SHOULDER = (0.11, 0.14, HIGH + 0.07)
WRIST = (0.68, 0.16, HIGH + 0.075)


def sheet(shape, rows, slots, thick=0.016, z=HIGH + 0.07):
    """A wing's worth of feathers: a flat solid between `rows` of points (x, y) laid one behind the
    other, all with as many points, the strip between two rows in the colour of its slot. It is
    thickest along the first."""
    base = len(shape.points)
    wide, deep = len(rows[0]), len(rows)
    for side in (1, -1):
        for r, row in enumerate(rows):
            for x, y in row:
                shape.points.append(Vector((x, y, z + side * thick * (1 - 0.8 * r / (deep - 1)))))

    def index(side, r, k):
        return base + side * wide * deep + r * wide + k

    faces = []
    for r in range(deep - 1):
        for k in range(wide - 1):
            a, b, c, d = (index(0, *spot) for spot in ((r, k), (r, k + 1), (r + 1, k + 1), (r + 1, k)))
            e, f, g, h = (point + wide * deep for point in (a, b, c, d))
            faces += [((a, b, c), r), ((a, c, d), r), ((e, g, f), r), ((e, h, g), r)]
    rim = [(0, k) for k in range(wide)] + [(r, wide - 1) for r in range(1, deep)]
    rim += [(deep - 1, k) for k in range(wide - 2, -1, -1)] + [(r, 0) for r in range(deep - 2, 0, -1)]
    for one, two in zip(rim, rim[1:] + rim[:1]):
        a, b = index(0, *one), index(0, *two)
        c, d = a + wide * deep, b + wide * deep
        r = min(max(one[0], two[0]) - 1, deep - 2) if max(one[0], two[0]) else 0
        faces += [((a, c, b), r), ((b, c, d), r)]
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for (a, b, c), _ in faces)
    for face, r in faces:
        shape.faces.append(face if volume > 0 else face[::-1])
        shape.slots.append(slots[r])
    return shape


def build(coarse):
    z = HIGH
    body = Shape(coarse)
    body.tube([
        at(-0.5, z - 0.01, 0.04),
        at(-0.36, z - 0.005, 0.09, 0.07, 0.07),
        at(-0.1, z, 0.145, 0.11, 0.13),
        at(0.14, z, 0.15, 0.11, 0.14),
        at(0.32, z + 0.02, 0.12, 0.1, 0.11),
        at(0.45, z + 0.05, 0.12, 0.11, 0.11),
        at(0.56, z + 0.05, 0.1, 0.09, 0.095),
        at(0.62, z + 0.04, 0.05),
    ], sides=8, sub=2, start='cone', end='dome', far=(4, [0, 2, 3, 6, 7]),
        slot=lambda u, angle, p: FACE if 4.6 < u < 6.6 and 64 < angle < 160 else BELLY if angle > 100 else BACK)
    body.tube([at(0.56, z + 0.05, 0.055, 0.07, 0.07), at(0.68, z + 0.045, 0.045, 0.055, 0.055), at(0.75, z - 0.03, 0.026, 0.035, 0.035),
               at(0.75, z - 0.11, 0.006)], sides=6, slot=lambda u, angle, p: BILL if u < 1.6 and angle < 80 else DARK, start='cone', end='point', far=(3, None))
    # Its tail: the long red feathers over the shorter blue ones.
    body.tube([at(-0.42, z, 0.075, 0.03), at(-0.85, z + 0.0, 0.07, 0.018), at(-1.3, z + 0.01, 0.045, 0.012), at(-1.58, z + 0.02, 0.012, 0.006)],
              sides=4, slot=BACK, start='cone', end='point', far=(3, None))
    if not coarse:
        blue = Shape()
        blue.tube([at(-0.36, z - 0.01, 0.05, 0.02, x=0.05), at(-0.7, z - 0.012, 0.045, 0.012, x=0.09), at(-0.98, z - 0.01, 0.01, 0.006, x=0.12)],
                  sides=4, slot=BLUE, start='cone', end='point')
        blue.ball((0.108, 0.5, z + 0.07), (0.01, 0.018, 0.018), sides=4, rings=2, slot=DARK)
        body.add(blue.mirror())

    inner, outer = Shape(coarse), Shape(coarse)
    if coarse:
        sheet(inner, [[(0.1, 0.24), (0.7, 0.28)], [(0.1, -0.24), (0.7, -0.24)]], [GOLD])
        sheet(outer, [[(0.68, 0.28), (1.3, 0.0)], [(0.68, -0.24), (1.34, -0.2)]], [TIP], thick=0.01)
    else:
        sheet(inner, [
            [(0.08, 0.22), (0.22, 0.27), (0.38, 0.3), (0.54, 0.31), (0.7, 0.3)],
            [(0.08, 0.1), (0.22, 0.13), (0.38, 0.16), (0.54, 0.17), (0.7, 0.17)],
            [(0.08, -0.06), (0.22, -0.02), (0.38, -0.01), (0.54, 0.02), (0.7, 0.03)],
            [(0.08, -0.32), (0.22, -0.37), (0.38, -0.36), (0.54, -0.38), (0.7, -0.36)],
        ], [BACK, GOLD, BLUE])
        # Out to the finger feathers at its tip, each a point of its own; thinner, to lie inside the other where they meet.
        sheet(outer, [
            [(0.66, 0.3), (0.76, 0.3), (0.86, 0.29), (0.97, 0.26), (1.08, 0.2), (1.18, 0.12), (1.27, 0.03)],
            [(0.66, 0.16), (0.76, 0.16), (0.86, 0.15), (0.96, 0.12), (1.05, 0.08), (1.13, 0.02), (1.24, -0.03)],
            [(0.66, -0.36), (0.79, -0.42), (0.86, -0.28), (1.03, -0.38), (1.05, -0.2), (1.22, -0.29), (1.36, -0.14)],
        ], [BLUE, TIP], thick=0.01)
    left_inner = Shape(coarse).add(inner).mirror_only()
    left_outer = Shape(coarse).add(outer).mirror_only()
    return {'body': body, 'wing.r': inner, 'wing.l': left_inner, 'hand.r': outer, 'hand.l': left_outer}


def left(spot):
    return (-spot[0], spot[1], spot[2])


assemble(__file__, COLOURS, build, kind='alone', parents={'hand.r': 'wing.r', 'hand.l': 'wing.l'},
         origins={'wing.r': SHOULDER, 'wing.l': left(SHOULDER), 'hand.r': WRIST, 'hand.l': left(WRIST)},
         shade={one: dict(reach=0.3, floor=False) for one in ('body', 'wing.r', 'wing.l', 'hand.r', 'hand.l')})
