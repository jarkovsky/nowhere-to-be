# The stone of the quarry: the blocks it sells and the rock it blasts.
#
# The blocks are traced from grey ones photographed on a quarry's yard: split from the rock along a row of drilled
# holes, so that one or two of their faces carry half of each hole as a flute from top to bottom, while the others are as the rock broke;
# a corner is knocked off here and there, and each has its number on it in red paint.
#
#   block.a, block.b   2.1 and 1.9 m long, 1.2 high and 1.3 deep, as they are stacked
#   block.small        1.7 by 1 by 1.1 m, as the crane lifts them
#   rock.a to rock.c   broken rock, a metre across
#
# Each has its origin in the middle of its foot, its drilled face to +Z.
#
# Blender -b --factory-startup -P models/quarrystone.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CUT, BROKEN, FRESH, FLUTE, PAINT = '#b9b09b', '#a79e8b', '#c6beab', '#a0967f', '#b0402e'
ROCK = ['#a39b8a', '#9a9384', '#8f8979']
PITCH, BORE = 0.19, 0.036
#: The strokes of the numbers, each from (across, up) to (across, up) in a figure one wide and two high.
FIGURES = {'1': [((0.5, 0), (0.5, 2))], '4': [((0.1, 2), (0, 0.8)), ((0, 0.8), (1, 0.8)), ((0.75, 1.5), (0.75, 0))], '7': [((0, 2), (1, 2)), ((1, 2), (0.35, 0))], '2': [((0, 1.6), (0.25, 2)), ((0.25, 2), (0.8, 2)), ((0.8, 2), (1, 1.5)), ((1, 1.5), (0, 0)), ((0, 0), (1, 0))]}

start()


def outline(wide, deep, second):
    """The block from above, as (x, z, whether it is part of a flute, colour of the side from there on): flutes along
    its front, and along its right side too if `second`; the other sides are broken, in a few pieces."""
    w, d = wide / 2, deep / 2
    out = []

    def fluted(at, length, along, outward):
        count = int((length - 0.1) / PITCH)
        for k in range(count):
            middle = (k + 0.5 - count / 2) * PITCH
            for off, sunk, tone in ((-BORE, 0.0, FLUTE), (0.0, BORE, FLUTE), (BORE, 0.0, CUT)):
                p = at + along * (middle + off) - outward * sunk
                out.append((p.x, p.y, True, tone))

    def rough(a, b, count, salt):
        for k in range(1, count):
            p = a.lerp(b, k / count)
            out.append((p.x, p.y, False, BROKEN if chance(k, salt) < 0.6 else FRESH))

    corners = [Vector((-w, d)), Vector((w, d)), Vector((w, -d)), Vector((-w, -d))]
    out.append((*corners[0], False, CUT))
    fluted(Vector((0, d)), wide, Vector((1, 0)), Vector((0, 1)))
    out.append((*corners[1], False, CUT if second else BROKEN))
    if second:
        fluted(Vector((w, 0)), deep, Vector((0, -1)), Vector((1, 0)))
    else:
        rough(corners[1], corners[2], 3, 1)
    out.append((*corners[2], False, BROKEN))
    rough(corners[2], corners[3], 4, 2)
    out.append((*corners[3], False, BROKEN))
    rough(corners[3], corners[0], 3, 3)
    return out


def block(name, size, number, second=False, salt=0, chipped=1):
    wide, high, deep = size
    house = House()
    ring = outline(wide, deep, second)
    w, d = wide / 2, deep / 2
    levels = [0, 0.52, 1]
    rings = []
    for level, t in enumerate(levels):
        row = []
        for k, (x, z, bored, _) in enumerate(ring):
            y = high * t
            if bored:
                row.append(Vector((x, y, z)))
                continue
            corner = abs(abs(x) - w) < 1e-6 and abs(abs(z) - d) < 1e-6
            # The broken sides are never quite true; nowhere do they stand out past the size the block goes by.
            by = (0.012 if corner else 0.05) * chance(k, level, salt)
            x, z = x - math.copysign(by, x) * (abs(x) > w - 1e-6), z - math.copysign(by, z) * (abs(z) > d - 1e-6)
            if corner and t == 1 and k and int(chance(k, salt, 9) * 3) < chipped:
                x, z = x - math.copysign(0.09, x), z - math.copysign(0.05, z)
            row.append(Vector((x, y, z)))
        rings.append(row)
    tones = [tone for *_, tone in ring]
    faces = [(rings[0], BROKEN), (rings[-1], FRESH)]
    for level, (one, two) in enumerate(zip(rings, rings[1:])):
        for k in range(len(one)):
            j = (k + 1) % len(one)
            tone = tones[k] if ring[k][2] else toned(tones[k], 0.94 + 0.12 * chance(k, level, salt))
            if ring[k][2] or ring[j][2]:
                faces.append(([one[k], one[j], two[j], two[k]], tone))
            else:
                faces += [([one[k], one[j], two[j]], tone), ([one[k], two[j], two[k]], toned(tone, 1.05))]
    house.solid(faces)
    # The number, on the back where the face has no flutes: strokes of paint a few millimetres thick.
    u = -0.1 * len(number)
    for figure in number:
        for (u0, v0), (u1, v1) in FIGURES[figure]:
            at = lambda a, b: Vector((w * 0.1 - (u + a * 0.13), high * 0.56 + b * 0.13, -d + 0.02))
            house.beam(at(u0, v0), at(u1, v1), 0.026, 0.05, PAINT, up=(0, 0, 1))
        u += 0.2
    near = house.node(name)
    bake_shade([near], reach=0.35, darkest=0.6)
    plain = House()
    plain.box((-w + 0.01, 0, -d + 0.02), (w - 0.01, high - 0.01, d - 0.005), CUT)
    return near, plain


def rock(name, tone, salt):
    """A piece of rock: what is left when a lump is cut off flat on ten or so sides."""
    bm = bmesh.new()
    for k in range(15):
        up = 1 - 2 * (k + 0.5) / 15
        a = k * 2.399963 + salt
        r = math.sqrt(1 - up * up)
        long = 0.82 + 0.3 * chance(k, salt)
        bm.verts.new(Vector((0.56 * r * math.cos(a), 0.4 * up, 0.47 * r * math.sin(a))) * long)
    made = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.dissolve_limit(bm, angle_limit=0.3, verts=bm.verts, edges=bm.edges)
    low = min(v.co.y for v in bm.verts)
    faces = [([v.co + Vector((0, -low, 0)) for v in face.verts], toned(tone, 0.9 + 0.22 * chance(k, salt, 3))) for k, face in enumerate(bm.faces)]
    bm.free()
    flat = []
    for ring, shade in faces:
        # What is left with more than three corners need not be quite flat.
        flat += [([ring[0], b, c], shade) for b, c in zip(ring[1:], ring[2:])]
    house = House()
    house.solid(flat)
    bake_shade([house.node(name)], reach=0.3, darkest=0.65)


plains = [block('block.a', (2.1, 1.2, 1.3), '14', second=True, salt=1), block('block.b', (1.9, 1.2, 1.3), '27', salt=4), block('block.small', (1.7, 1.0, 1.1), '41', salt=7)]
for k, name in enumerate('abc'):
    rock('rock.' + name, ROCK[k], k * 1.7 + 0.4)
for (near, plain), name in zip(plains[:2], 'ab'):
    far = far_node(plain, 'far.block.' + name)
    seen_as([far], [near])
export('prop', __file__)
