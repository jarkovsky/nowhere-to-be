"""What is turned on a lathe, sawn or sewn, in named parts.

    shape = lathe([(0.29, 0.0), (0.29, 0.88)], 16)          # (radius, height) up the outside
    together(__file__, 'prop', COLOURS, {'body': shape})
"""
import math
import os

import bpy
from mathutils import Matrix, Vector

from ..animal import _mesh, shade_by_rays
from ..export import export
from ..forms import Shape
from ..scene import start
from ..shape import triangle_count


def chance(*of):
    """A number from 0 to 1, always the same for the same `of`."""
    value = math.sin(sum(v * k for v, k in zip(of, (12.9898, 78.233, 37.719, 9.151)))) * 43758.5453
    return value - math.floor(value)


def _outward(shape, faces, slots):
    volume = sum(shape.points[a].dot(shape.points[b].cross(shape.points[c])) for a, b, c in faces)
    shape.faces += [face if volume > 0 else face[::-1] for face in faces]
    shape.slots += slots
    return shape


def lathe(profile, sides, slots=0, closed=False, place=None, turn=0.0):
    """A solid turned about the Z axis. `profile` are (radius, height) from its foot up its outside to its top, where it is
    closed by a flat end; or with `closed`, all the way round a ring: up the outside and down the inside. `slots` is one colour
    slot or one for each stretch of the profile (the ends take the nearest). `place(radius, angle, height)` moves a point."""
    count = len(profile)
    of = slots if isinstance(slots, (list, tuple)) else [slots] * count
    shape = Shape()
    for radius, height in profile:
        for k in range(sides):
            angle = 2 * math.pi * (k + turn) / sides
            r, a, z = place(radius, angle, height) if place else (radius, angle, height)
            shape.points.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    faces, chosen = [], []
    for r in range(count if closed else count - 1):
        for k in range(sides):
            a, b = r * sides + k, r * sides + (k + 1) % sides
            c, d = (b + sides) % (count * sides), (a + sides) % (count * sides)
            faces += [(a, b, c), (a, c, d)]
            chosen += [of[r]] * 2
    if not closed:
        for r, slot in ((0, of[0]), (count - 1, of[count - 2])):
            ring = range(r * sides, (r + 1) * sides)
            shape.points.append(sum((shape.points[i] for i in ring), Vector()) / sides)
            for k in range(sides):
                pair = (ring[k], ring[(k + 1) % sides])
                faces.append((len(shape.points) - 1, *(pair[::-1] if r == 0 else pair)))
                chosen.append(slot)
    return _outward(shape, faces, chosen)


def board(size, at, slot=0, turn=(0, 0, 0), worn=0.0, salt=0.0):
    """A sawn board: `size` across, along and up, its middle at `at`, turned by `turn` in degrees about X, Y and Z. `worn` takes its
    long edges off by that much, and its corners stand a little out of true by `salt`."""
    half = Vector(size) / 2
    long = max(range(3), key=lambda k: half[k])
    a, b = [k for k in range(3) if k != long]
    outline = []
    for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
        if worn:
            first, second = ((0, 1), (1, 0)) if sa * sb > 0 else ((1, 0), (0, 1))
            outline += [(sa * (half[a] - worn * p), sb * (half[b] - worn * q)) for p, q in (first, second)]
        else:
            outline.append((sa * half[a], sb * half[b]))
    shape, wide = Shape(), len(outline)
    turned = Matrix.Rotation(math.radians(turn[2]), 3, 'Z') @ Matrix.Rotation(math.radians(turn[1]), 3, 'Y') @ Matrix.Rotation(math.radians(turn[0]), 3, 'X')
    for end in (-1, 1):
        for k, (p, q) in enumerate(outline):
            point = Vector((0, 0, 0))
            point[a], point[b] = p, q
            point[long] = end * half[long] * (1 - 0.012 * chance(salt, end, k // 2))
            shape.points.append(turned @ point + Vector(at))
    faces = []
    for k in range(wide):
        n = (k + 1) % wide
        faces += [(k, n, n + wide), (k, n + wide, k + wide)]
    faces += [(0, k + 1, k) for k in range(1, wide - 1)] + [(wide, wide + k, wide + k + 1) for k in range(1, wide - 1)]
    return _outward(shape, faces, [slot] * len(faces))


def bar(a, b, thick, end=None, sides=6, slot=0):
    """A round bar from `a` to `b`, `thick` at one end and `end` at the other, square to its own line at both."""
    a, b = Vector(a), Vector(b)
    shape = lathe([(thick, 0), (thick if end is None else end, (b - a).length)], sides, slot)
    turn = Vector((0, 0, 1)).rotation_difference((b - a).normalized())
    shape.points = [turn @ p + a for p in shape.points]
    return shape


def together(source, kind, colours, parts, origins=None, parents=None, shade=None, alone=(), crease=62):
    """Makes a node of each of `parts`, shades it by all the others (but for those in `alone`, which move about, each by itself)
    and writes the file. Edges that turn by more than `crease` degrees are crisp."""
    start()
    nodes = {}
    for name, shape in parts.items():
        nodes[name] = _mesh(name, shape, colours, (origins or {}).get(name, (0, 0, 0)), nodes.get((parents or {}).get(name)))
        nodes[name].data.set_sharp_from_angle(angle=math.radians(crease))
    still = [node for name, node in nodes.items() if name not in alone]
    for name, node in nodes.items():
        shade_by_rays(node, [] if name in alone else still, **dict(dict(floor=name not in alone), **(shade or {})))
    bpy.context.view_layer.update()
    path = export(kind, source)
    print('MODEL %s triangles %d bytes %d' % (os.path.basename(path), sum(map(triangle_count, nodes.values())), os.path.getsize(path)))
