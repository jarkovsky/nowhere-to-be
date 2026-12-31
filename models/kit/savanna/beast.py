"""One beast, from its melted skin and what is set into it to its file.

    beast = Beast(JOINTS)
    beast.skin(sculpt, 3000, colour, sway)
    beast.set(shape, colours, 'head')           # eyes, tusks, nails: solids that move with one joint
    beast.finish(__file__, 'beast')

A joint is a place the animal turns about, given by name with what it hangs from: {'leg.fl': ('body', (x, y, z))}. In
the file each is a point of that name, and the whole beast is one mesh, `body`. A corner of it has a number, `_JOINT`:
5 moves with the fifth of the file's list of joints, and 5.3 three parts in ten with the sixth and the rest with the
fifth. Only neighbours in the list can share a corner, so a joint others hang from is in it once for each of them."""
import math
import os

import bpy
import numpy
from mathutils import Matrix

from ..animal import shade_by_rays
from ..export import export
from ..scene import _link, add_point
from ..surface import BASE, SHADE, linear

JOINT = '_JOINT'


def smooth(value, low, high):
    """0 at `low` and below, 1 at `high` and above, easing between: of numbers or arrays."""
    t = numpy.clip((numpy.asarray(value, dtype=float) - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def mixed(one, other, share):
    """Colours between two: '#rrggbb' or arrays of linear ones, `share` of the way to the other."""
    one, other = (numpy.array(linear(c)) if isinstance(c, str) else c for c in (one, other))
    share = numpy.asarray(share, dtype=float)[..., None]
    return one * (1 - share) + other * share


def noise(points, size, seed=0):
    """A soft unevenness from -1 to 1 over the points, its patches about `size` across."""
    total = numpy.zeros(len(points))
    turns = numpy.random.RandomState(seed)
    for k in range(6):
        way = turns.normal(size=3)
        way *= (1 + 0.5 * k / 5) * 2.2 / (size * numpy.linalg.norm(way))
        total += numpy.sin(points @ way + turns.uniform(0, 6.3))
    return total / 3.2


class Beast:
    def __init__(self, joints, chains):
        """`joints` are as above, parents first. `chains` are the lists of neighbours, each joint after the one it
        shares its skin with: [['body', 'leg.fl', 'knee.fl'], ['body', 'head', 'trunk.1', ...]]."""
        self.joints = joints
        self.list = [name for chain in chains for name in chain]
        self.chains = chains
        self.pieces = []
        self.far = []

    def number(self, name, chain=None):
        """The place of a joint in the list: in the chain that has it furthest along, or the one asked for."""
        at = 0
        found = None
        for which, one in enumerate(self.chains):
            if name in one and (chain is None or chain == which):
                found = at + one.index(name)
                if one.index(name) > 0:
                    return found
            at += len(one)
        return found

    def skin(self, sculpt, triangles, colour, sway, dense=None, marks=(), far=600, far_dense=None, **options):
        """The melted skin. `colour` gives the linear colour of each point from (points, normals), and `sway` the
        joint number of each. Every one of `marks`, (inside, colour), is a patch with a clean edge: the skin is cut
        where `inside` of the points crosses nothing, and takes the colour (one, or a function) where it is more. `far` is
        how many triangles stand for it far away."""
        self.pieces.append(self._skinned(sculpt, triangles, colour, sway, dense, marks, options))
        self.far.append(self._skinned(sculpt, far, colour, None, far_dense or dense, (), options))
        return self

    def _skinned(self, sculpt, triangles, colour, sway, dense, marks, options):
        points, faces, normals = sculpt.skin(triangles, dense, **options)
        painted = colour(points, normals)
        painted = painted[faces]
        for inside, tint in marks:
            points, faces, normals, painted = _split(points, faces, normals, painted, inside)
            middle = points[faces].mean(axis=1)
            within = inside(middle) > 0
            shade = numpy.array(linear(tint)) if isinstance(tint, str) else tint(points[faces[within]].reshape(-1, 3)).reshape(-1, 3, 3)
            painted[within] = shade
        return points, faces, normals[faces], painted, sway(points) if sway else numpy.zeros(len(points))

    def set(self, shape, colours, joint, crease=50, far=None):
        """Solids of forms.py that move with one joint, or, where `joint` is a function of the points, as it says.
        `colours` is one, a list by slot, or a function of (points, slots), a corner of a face each.
        `far` is what stands for them far away: a simpler shape, or True for the same."""
        self.pieces.append(self._solid(shape, colours, joint, crease))
        if far:
            self.far.append(self._solid(shape if far is True else far, colours, 0, crease))
        return self

    def _solid(self, shape, colours, joint, crease):
        points = numpy.array([tuple(p) for p in shape.points])
        faces = numpy.array(shape.faces)
        slots = numpy.array(shape.slots)
        if callable(colours):
            painted = colours(points[faces].reshape(-1, 3), numpy.repeat(slots, 3)).reshape(-1, 3, 3)
        else:
            table = numpy.array([linear(c) for c in ([colours] if isinstance(colours, str) else colours)])
            painted = numpy.repeat(table[slots][:, None], 3, axis=1)
        sway = joint(points) if callable(joint) else numpy.full(len(points), float(joint if isinstance(joint, (int, float)) else self.number(joint)))
        return points, faces, _creased(points, faces, crease), painted, sway

    def scaled(self, size):
        """All of it `size` times as large about the ground under its middle: its joints are given at their size already."""
        for pieces in (self.pieces, self.far):
            pieces[:] = [(points * size, *rest) for points, *rest in pieces]
        return self

    def _node(self, name, pieces):
        """One mesh node of the pieces."""
        points, faces, normals, colours, sway, base = [], [], [], [], [], 0
        for p, f, n, c, s in pieces:
            points.append(p)
            faces.append(f + base)
            normals.append(n)
            colours.append(c)
            sway.append(s)
            base += len(p)
        points, faces = numpy.concatenate(points), numpy.concatenate(faces)
        points[:, 2] = numpy.maximum(points[:, 2], 0)
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(points.tolist(), [], faces.tolist())
        mesh.polygons.foreach_set('use_smooth', [True] * len(faces))
        layer = mesh.color_attributes.new(BASE, 'FLOAT_COLOR', 'CORNER')
        flat = numpy.ones((len(faces) * 3, 4), dtype=numpy.float32)
        flat[:, :3] = numpy.clip(numpy.concatenate(colours).reshape(-1, 3), 0, 1)
        layer.data.foreach_set('color', flat.ravel())
        mesh.color_attributes.active_color = layer
        mesh.attributes.new(SHADE, 'FLOAT', 'CORNER').data.foreach_set('value', numpy.ones(len(faces) * 3, dtype=numpy.float32))
        if name == 'body':
            of_corner = numpy.concatenate(sway)[faces.ravel()]
            mesh.attributes.new(JOINT, 'FLOAT', 'CORNER').data.foreach_set('value', of_corner.astype(numpy.float32))
        mesh.normals_split_custom_set(numpy.concatenate(normals).reshape(-1, 3).tolist())
        return _link(bpy.data.objects.new(name, mesh), name, Matrix.Identity(4), None)

    def finish(self, source, kind, shade=None, tone=None):
        """Shades the beast and what stands for it far away, and writes it. `shade` are options for `shade_by_rays`, and
        `tone` a function of (points, normals) that darkens the beast further, corner by corner: folds, and what is
        always in the shade."""
        body, far = self._node('body', self.pieces), self._node('far', self.far)
        shade = dict(dict(reach=0.9, darkest=0.5, under=0.2), **(shade or {}))
        for node in (body, far):
            shade_by_rays(node, **shade)
            if tone is None:
                continue
            mesh = node.data
            values = numpy.empty(len(mesh.loops), dtype=numpy.float32)
            mesh.attributes[SHADE].data.foreach_get('value', values)
            points = numpy.array([tuple(v.co) for v in mesh.vertices])
            corners = numpy.empty(len(mesh.loops), dtype=int)
            mesh.loops.foreach_get('vertex_index', corners)
            normals = numpy.empty(len(mesh.loops) * 3, dtype=numpy.float32)
            mesh.corner_normals.foreach_get('vector', normals)
            values = numpy.clip(values * tone(points[corners], normals.reshape(-1, 3)), 0.32, 1)
            mesh.attributes[SHADE].data.foreach_set('value', (numpy.round(values * 255) / 255).astype(numpy.float32))
        nodes = {'body': body}
        for name, (parent, at) in self.joints.items():
            if name != 'body':
                nodes[name] = add_point(name, at, parent=nodes[parent])
        bpy.context.scene['joints'] = ','.join(self.list)
        path = export(kind, source)
        print('MODEL %s triangles %d far %d bytes %d' % (
            os.path.basename(path), len(body.data.polygons), len(far.data.polygons), os.path.getsize(path)))
        return nodes


def _creased(points, faces, degrees):
    """A normal for each corner of each face: smooth across it unless the faces there meet at more than `degrees`."""
    a, b, c = (points[faces[:, k]] for k in range(3))
    flat = numpy.cross(b - a, c - a)
    area = numpy.maximum(numpy.linalg.norm(flat, axis=1, keepdims=True), 1e-12)
    unit = flat / area
    around = {}
    for face, corners in enumerate(faces):
        for corner in corners:
            around.setdefault(corner, []).append(face)
    least = math.cos(math.radians(degrees))
    out = numpy.empty((len(faces), 3, 3))
    for face, corners in enumerate(faces):
        for k, corner in enumerate(corners):
            total = sum(flat[other] for other in around[corner] if unit[face] @ unit[other] >= least)
            length = numpy.linalg.norm(total)
            out[face, k] = total / length if length > 1e-12 else unit[face]
    return out


def _split(points, faces, normals, colours, inside):
    """The skin cut along the line where `inside` is nothing, so a mark has an edge of its own."""
    value = inside(points)
    value = numpy.where(numpy.abs(value) < 1e-9, 1e-9, value)
    points, normals = list(points), list(normals)
    cuts = {}

    def cut(a, b):
        key = (min(a, b), max(a, b))
        if key not in cuts:
            low, high = key
            # Where along the edge: looked for, as the line need not run straight between the corners.
            near, far_ = 0.0, 1.0
            for _ in range(8):
                half = (near + far_) / 2
                spot = points[low] * (1 - half) + points[high] * half
                if (inside(spot[None])[0] > 0) == (value[low] > 0):
                    near = half
                else:
                    far_ = half
            share = min(0.88, max(0.12, (near + far_) / 2))
            points.append(points[low] * (1 - share) + points[high] * share)
            normal = normals[low] * (1 - share) + normals[high] * share
            normals.append(normal / max(numpy.linalg.norm(normal), 1e-9))
            cuts[key] = (len(points) - 1, share)
        return cuts[key]

    made, painted = [], []
    for face, colour in zip(faces, colours):
        marks = [value[corner] > 0 for corner in face]
        if sum(marks) in (0, 3):
            made.append(tuple(face))
            painted.append(colour)
            continue
        odd = marks.index(sum(marks) == 1)
        order = [odd, (odd + 1) % 3, (odd + 2) % 3]
        a, b, c = (int(face[k]) for k in order)
        ca, cb, cc = (colour[k] for k in order)
        (ab, s), (ac, t) = cut(a, b), cut(a, c)
        cab = ca * (1 - s) + cb * s if a < b else cb * (1 - s) + ca * s
        cac = ca * (1 - t) + cc * t if a < c else cc * (1 - t) + ca * t
        made += [(a, ab, ac), (ab, b, c), (ab, c, ac)]
        painted += [numpy.array((ca, cab, cac)), numpy.array((cab, cb, cc)), numpy.array((cab, cc, cac))]
    return numpy.array(points), numpy.array(made), numpy.array(normals), numpy.array(painted)
