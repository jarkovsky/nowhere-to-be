# The skeleton in the wall: a big meat-eater of the age of lizards, 7 m of it, laid bare on a slab of pale sandstone
# that has broken from its bed and leans back. It lies on its side as it was buried: the neck drawn into an S, the
# jaws apart, ribs in a row, one hind leg out and the tail curling up. Traced from photographs of the bones left in
# their rock in the quarries of this country. It is seen from its front, along Y.
#
#   slab    the rock and the bones in it
#   print   one of its footprints, 0.46 m long, to lay along a slab: its toes point to the front
#   far     the slab and the main bones
#
#   Blender -b --factory-startup -P models/fossil.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector, noise
from mathutils.geometry import tessellate_polygon

from kit import export, start
from kit.animal import _mesh, shade_by_rays
from kit.canyonlands import rock
from kit.forms import Shape, at

COLOURS = ['#6a4a38', '#825f49', '#2e211b', '#a88a6c', '#c9a883']
BONE, WORN, DARK, TOOTH, STONE = range(5)
#: The slab's face: it lies back by this much from upright, and its middle is here.
LEAN, MIDDLE = 38, Vector((0, 0.42, 1.95))


def spline(points, steps):
    """A smooth line through `points`, (x, y) or longer, `steps` to each stretch."""
    out = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = (points[max(0, min(len(points) - 1, i + k))] for k in (-1, 0, 1, 2))
        for s in range(steps):
            t = s / steps
            out.append([0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(p0, p1, p2, p3)])
    return out + [list(points[-1])]


#: The spine from the back of the skull to the end of the tail: x, y, how thick a bone is there, how long the blade on it.
SPINE = [(-2.62, 1.05, 0.07, 0.05), (-2.3, 1.16, 0.075, 0.06), (-2.02, 0.94, 0.085, 0.08), (-1.86, 0.55, 0.095, 0.12), (-1.5, 0.28, 0.1, 0.17), (-0.85, 0.24, 0.105, 0.22), (-0.2, 0.22, 0.11, 0.24),
         (0.5, 0.1, 0.1, 0.22), (1.2, -0.06, 0.085, 0.19), (1.9, -0.06, 0.068, 0.14), (2.55, 0.2, 0.05, 0.08), (2.95, 0.66, 0.036, 0.04), (3.0, 1.12, 0.024, 0.0)]


def plate(shape, outline, low, high, slot, rim=None):
    """A flat piece with the outline `outline`, from `low` to `high` out of the rock, its top edge drawn in a little."""
    n = len(outline)
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1])) < 0:
        outline = outline[::-1]
    base = len(shape.points)
    middle = Vector((sum(p[0] for p in outline) / n, sum(p[1] for p in outline) / n))
    shape.points += [Vector((*p, low)) for p in outline] + [Vector((*p, high * 0.55)) for p in outline] + [Vector((*Vector(p).lerp(middle, 0.09), high)) for p in outline]
    flat = tessellate_polygon([[Vector((*p, 0)) for p in outline]])
    for tri in flat:
        a, b, c = tri
        turn = (Vector(outline[b]) - Vector(outline[a])).cross(Vector(outline[c]) - Vector(outline[a]))
        if turn < 0:
            a, b, c = c, b, a
        shape.faces += [(base + 2 * n + a, base + 2 * n + b, base + 2 * n + c), (base + c, base + b, base + a)]
        shape.slots += [slot, slot]
    for row in (0, 1):
        for i in range(n):
            j = (i + 1) % n
            a, b, c, d = base + row * n + i, base + row * n + j, base + (row + 1) * n + j, base + (row + 1) * n + i
            shape.faces += [(a, b, c), (a, c, d)]
            shape.slots += [rim if rim is not None else slot] * 2


def bone(shape, points, sides=4, slot=BONE, end='flat', sub=1, lift=0.03):
    """A long bone lying in the rock, through (x, y, half its width) or with a height of its own as a fourth number."""
    stations = [at(p[1], p[3] if len(p) > 3 else lift, p[2], p[2] * 0.9, p[2] * 0.9, x=p[0]) for p in points]
    shape.tube(stations, sides=sides, sub=sub, start='flat', end=end, side=(0, 0, 1), slot=slot, far=(3, [0, len(points) - 1]))


def skeleton(coarse):
    out = Shape(coarse)
    line = spline(SPINE, 2 if not coarse else 1)
    if coarse:
        out.tube([at(p[1], 0.02, p[2] * 1.1, x=p[0]) for p in line], sides=8, sub=1, side=(0, 0, 1), start='flat', end='point', far=(4, list(range(0, len(line), 2))))
    else:
        for i, (x, y, thick, blade) in enumerate(line):
            a, b = line[max(0, i - 1)], line[min(len(line) - 1, i + 1)]
            way = Vector((b[0] - a[0], b[1] - a[1], 0)).normalized()
            gap = (Vector(b[:2]) - Vector(a[:2])).length / (2 if 0 < i < len(line) - 1 else 1)
            up = Vector((-way.y, way.x, 0))
            here = Vector((x, y, 0.035))
            # Its body, waisted, and the blade that stands up from it.
            ends = [here - way * gap * 0.42, here, here + way * gap * 0.42]
            out.tube([at(p.y, p.z, thick * w, x=p.x, hard=True) for p, w in zip(ends, (1.0, 0.78, 1.0))], sides=5, start='flat', end='flat', side=(0, 0, 1), slot=WORN if i % 4 == 1 else BONE)
            if blade > 0.03:
                top = here + up * (thick + blade) - way * blade * 0.35
                out.tube([at(*(here + up * thick * 0.6)[1:], 0.03, thick * 0.62, x=(here + up * thick * 0.6).x), at(*top[1:], 0.02, thick * 0.5, x=top.x)], sides=4, start='flat', end='flat', side=(0, 0, 1), slot=BONE, turn=0.5)
            if i > 14 and blade > 0.06:
                low = here - up * (thick + blade * 0.8) + way * blade * 0.5
                out.tube([at(*(here - up * thick * 0.6)[1:], 0.024, x=(here - up * thick * 0.6).x), at(*low[1:], 0.014, x=low.x)], sides=4, start='flat', end='flat', side=(0, 0, 1), slot=BONE)
    # The ribs, longest in the middle, each bowed, their ends free.
    ribs = 11 if not coarse else 5
    for k in range(ribs):
        t = k / (ribs - 1)
        x, y = -1.72 + 1.62 * t, 0.36 - 0.14 * t - (0.1 if k == 0 else 0)
        long = 0.62 + 0.62 * math.sin(math.pi * min(1, t * 1.05 + 0.12)) ** 0.8
        slip = 0.1 * math.sin(k * 2.3)
        bone(out, [(x, y, 0.03), (x - 0.07 + 0.02 * slip, y - long * 0.35, 0.034, 0.075), (x + 0.02 + slip * 0.5, y - long * 0.72, 0.03, 0.07), (x + 0.2 + slip, y - long, 0.018, 0.02)], sides=4, slot=WORN if k % 3 == 1 else BONE, sub=1)
    # Shoulder blade, the short arm and its claws.
    bone(out, [(-1.1, 0.12, 0.05), (-1.45, -0.02, 0.055), (-1.8, -0.25, 0.09)], lift=0.1)
    bone(out, [(-1.82, -0.28, 0.065), (-1.96, -0.48, 0.045), (-2.02, -0.7, 0.06)])
    bone(out, [(-2.02, -0.72, 0.045), (-2.24, -0.9, 0.035)])
    bone(out, [(-1.98, -0.74, 0.03), (-2.2, -0.96, 0.028)])
    for dx, dy in ((-0.32, -0.02), (-0.28, -0.16), (-0.16, -0.24)):
        bone(out, [(-2.23, -0.93, 0.03), (-2.23 + dx * 0.6, -0.93 + dy * 0.6, 0.025), (-2.23 + dx, -0.93 + dy - 0.05, 0.02)], end='point', sub=1)
    # The hips: a blade above the spine, two rods below it, one of them ending in a boot.
    hip = [(-0.42, 0.28), (-0.32, 0.56), (0.02, 0.68), (0.4, 0.58), (0.52, 0.32), (0.2, 0.2), (0.12, 0.02), (-0.12, 0.02), (-0.16, 0.2)]
    plate(out, hip, -0.05, 0.13, WORN)
    bone(out, [(-0.08, 0.08, 0.07), (-0.36, -0.42, 0.045), (-0.5, -0.8, 0.05)])
    if not coarse:
        plate(out, [(-0.72, -0.78), (-0.66, -0.9), (-0.28, -0.96), (-0.3, -0.84), (-0.5, -0.74)], -0.05, 0.08, BONE)
    bone(out, [(0.12, 0.08, 0.06), (0.38, -0.36, 0.035), (0.56, -0.74, 0.05)])
    # The hind leg that lies on top, thigh to claws, and the other, half in the rock.
    bone(out, [(0.05, 0.14, 0.12, 0.09), (0.0, -0.28, 0.075, 0.12), (-0.12, -0.66, 0.08, 0.12), (-0.18, -0.84, 0.12, 0.1)], sides=5, sub=2)
    bone(out, [(-0.16, -0.9, 0.11, 0.09), (0.16, -1.22, 0.06, 0.1), (0.44, -1.52, 0.09, 0.07)], sides=5, sub=2)
    bone(out, [(-0.06, -0.96, 0.04, 0.05), (0.3, -1.3, 0.025, 0.06), (0.5, -1.48, 0.035, 0.05)], sides=4)
    for k in range(3):
        bone(out, [(0.44 + 0.05 * k, -1.56 + 0.04 * k, 0.05), (0.24 + 0.08 * k, -1.86 + 0.02 * k, 0.045)], sides=4)
    for (x, y), (dx, dy) in (((0.22, -1.9), (-0.42, 0.02)), ((0.32, -1.89), (-0.34, -0.17)), ((0.42, -1.87), (-0.1, -0.26))):
        bone(out, [(x, y, 0.05), (x + dx * 0.4, y + dy * 0.4, 0.042), (x + dx * 0.75, y + dy * 0.75, 0.042), (x + dx, y + dy - 0.05, 0.02)], end='point', sub=1)
    bone(out, [(0.5, -0.12, 0.09), (0.86, -0.5, 0.07), (1.0, -0.82, 0.1)], lift=0.0)
    bone(out, [(1.0, -0.88, 0.09), (0.98, -1.2, 0.055), (1.12, -1.5, 0.07)], lift=0.0)
    # The skull: long and deep, a horn over the eye, big windows in its side, the jaw fallen open.
    skull = [(-2.68, 1.2), (-2.72, 0.98), (-2.78, 0.82), (-2.98, 0.84), (-3.3, 0.86), (-3.62, 0.9), (-3.73, 0.98), (-3.72, 1.12), (-3.55, 1.24), (-3.28, 1.34), (-3.1, 1.46), (-3.0, 1.42), (-2.82, 1.42)]
    jaw = [(-2.72, 0.8), (-2.7, 0.62), (-2.86, 0.5), (-3.2, 0.42), (-3.5, 0.4), (-3.62, 0.46), (-3.58, 0.54), (-3.2, 0.62), (-2.95, 0.7)]
    plate(out, skull, -0.05, 0.17, BONE)
    plate(out, jaw, -0.05, 0.12, WORN)
    holes = [[(-2.96, 1.3), (-3.04, 1.14), (-2.98, 1.02), (-2.88, 1.1), (-2.86, 1.26)], [(-3.12, 1.26), (-3.4, 1.12), (-3.38, 1.0), (-3.12, 1.0)], [(-2.8, 1.16), (-2.82, 0.94), (-2.9, 0.92), (-2.86, 1.08)], [(-3.5, 1.14), (-3.62, 1.08), (-3.6, 1.02), (-3.5, 1.04)]]
    for hole in holes[:4 if not coarse else 2]:
        plate(out, hole, 0.1, 0.178, DARK)
    if not coarse:
        for k in range(6):
            x = -3.66 + k * 0.125
            out.tube([at(0.9 - 0.01 * k, 0.09, 0.024, x=x), at(0.78 - 0.01 * k + 0.03 * (k % 2), 0.09, 0.006, x=x + 0.015)], sides=4, start='flat', end='point', side=(0, 0, 1), slot=TOOTH)
        for k in range(4):
            x = -3.52 + k * 0.14
            out.tube([at(0.54 + 0.015 * k, 0.07, 0.02, x=x), at(0.63 + 0.015 * k, 0.07, 0.005, x=x)], sides=4, start='flat', end='point', side=(0, 0, 1), slot=TOOTH)
    return out


def stood(shape):
    """Lays what was drawn flat on the slab's face, its right to the left of one who looks at it from the front."""
    lean = math.radians(LEAN)
    out = []
    for p in shape.points:
        # u to the viewer's right is -X; v goes up the slope and back; the way out of the rock is up and to the front.
        out.append(MIDDLE + Vector((-p.x, 0, 0)) + Vector((0, -math.sin(lean), math.cos(lean))) * p.y + Vector((0, math.cos(lean), math.sin(lean))) * p.z)
    shape.points = out
    return shape


def slab():
    """The rock: a thick bed broken off and tipped, thinner beds behind it, rubble at its foot."""
    flat = Shape()
    outline = [(-4.3, -1.9), (-3.0, -2.75), (0.4, -2.9), (2.6, -2.8), (3.9, -1.6), (4.05, 0.6), (3.7, 1.75), (2.3, 2.0), (0.6, 1.62), (-0.9, 1.72), (-2.2, 2.1), (-3.9, 1.95), (-4.4, 0.6)]
    plate(flat, outline, -0.95, 0.0, 0)
    behind = Shape()
    plate(behind, [(x * 0.93 + 0.2, y * 0.9 - 0.35) for x, y in outline], -1.9, -0.8, 0)
    heap = Shape()
    for x, y, r, high in ((3.6, 1.9, 0.75, 0.55), (-3.9, 2.2, 0.9, 0.7), (1.4, 2.5, 0.45, 0.35), (-1.8, -1.9, 2.6, 1.7), (2.0, -2.0, 2.4, 1.5)):
        heap.ball((x, y, -0.2), (r, r * 0.8, high + 0.2), sides=8, rings=5)
    return [stood(flat), stood(behind), heap]


def print_():
    """A footprint: three toes and a heel pressed into mud, the mud pushed up round them."""
    out = Shape()
    half = [(0.0, -0.2), (0.07, -0.18), (0.085, -0.06), (0.21, 0.09), (0.225, 0.15), (0.17, 0.13), (0.07, 0.04), (0.055, 0.1), (0.05, 0.2), (0.0, 0.29)]
    outline = [Vector(p) for p in half] + [Vector((-x, y)) for x, y in half[-2:0:-1]]
    n = len(outline)
    rows = []
    for by, z in ((0.075, -0.03), (0.075, 0.004), (0.03, 0.04), (-0.004, 0.012)):
        row = []
        for i, p in enumerate(outline):
            a, b = outline[i - 1], outline[(i + 1) % n]
            way = (b - a).normalized()
            row.append(p + Vector((way.y, -way.x)) * by)
        rows.append([Vector((*p, z)) for p in row])
    base = len(out.points)
    for row in rows:
        out.points += row
    for r in range(3):
        for i in range(n):
            j = (i + 1) % n
            a, b, c, d = base + r * n + i, base + r * n + j, base + (r + 1) * n + j, base + (r + 1) * n + i
            out.faces += [(a, b, c), (a, c, d)]
            out.slots += [STONE if r < 2 else BONE] * 2
    for tri in tessellate_polygon([[Vector((*p, 0)) for p in outline]]):
        a, b, c = tri
        if (outline[b] - outline[a]).cross(outline[c] - outline[a]) < 0:
            a, b, c = c, b, a
        out.faces += [(base + 3 * n + a, base + 3 * n + b, base + 3 * n + c), (base + c, base + b, base + a)]
        out.slots += [BONE, STONE]
    return out


start()
pale = ('#cdb28c', '#bd9d79', '#d8c19d')
for name, coarse in (('slab', False), ('far', True)):
    bones = _mesh('bones' if not coarse else 'bones.far', stood(skeleton(coarse)), COLOURS, (0, 0, 0))
    # Bones are round: only the sharpest edges on them are crisp.
    bones.data.set_sharp_from_angle(angle=math.radians(95))
    stone = rock(name, slab(), voxel=0.16 if not coarse else 0.3, triangles=340 if not coarse else 100, base=300.0, rough=0.09, grain=1.1, groove=0, foot=-0.3, salt=4.0, streaks=0.15, dust=0.3, reach=1.6,
                 tone=lambda p: (pale[int(3 * abs(noise.noise(p * 0.5))) % 3], 0.93))
    shade_by_rays(bones, [stone], darkest=0.45, reach=0.35, under=0.1, rays=40, floor=False)
    # The bones and their rock are one mesh.
    import bpy
    with bpy.context.temp_override(active_object=stone, selected_editable_objects=[stone, bones], selected_objects=[stone, bones], object=stone):
        bpy.ops.object.join()
node = _mesh('print', print_(), COLOURS, (0, 0, 0))
shade_by_rays(node, darkest=0.6, reach=0.12, rays=32, floor=False)
export('prop', __file__)
