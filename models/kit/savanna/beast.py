"""One beast, from its melted skin and what is set into it to its file.

    beast = Beast(JOINTS)
    beast.skin(sculpt, 3000, colour, sway)
    beast.set(shape, colours, 'head')           # eyes, tusks, nails: solids that move with one joint
    beast.finish(__file__, 'beast')

A joint is a place the animal turns about, given by name with what it hangs from: {'leg.fl': ('body', (x, y, z))}. In
the file each is a point of that name, and the whole beast is one mesh, `body`. A corner of it has a number, `_JOINT`:
5 moves with the fifth of the file's list of joints, and 5.3 three parts in ten with the sixth and the rest with the
fifth. A thing with no chains at all, a tree, has neither. Only neighbours in the list can share a corner, so a joint others hang from is in it once for each of them."""
import math
import os

import bmesh
import bpy
import numpy
from mathutils import Matrix, Vector

from ..animal import shade_by_rays
from ..export import export
from ..forms import at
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


def lie(sculpt, shape, root, way, long, wide, thick=0.2, sunk=0.4, lift=1.0, sides=4, slot=0, steps=3, hold=1.2):
    """Lays a leaf on what is sculpted so far, a feather or a lock of hair: from `root`, a place near the skin, `long` metres
    along it the way `way`, broadest a third of the way and pointed. Its root is under the skin, so no end of it shows.
    `thick` is its thickness as a share of `wide`, and `lift` how far its tip stands off, in thicknesses. Past the end of the
    skin, where that is more than `hold` times `wide` away, it goes on straight."""
    thick = thick * wide
    way = numpy.array(way, dtype=float) / numpy.linalg.norm(way)

    def pressed(spot, off):
        for _ in range(4):
            away = float(sculpt._at(sculpt.field, spot[None])[0])
            if away > 2 * hold * wide:
                break
            spot = spot - sculpt.slope(spot[None])[0] * (away - off)
        return spot

    line = [pressed(numpy.array(root, dtype=float), -sunk * thick)]
    for step in range(1, steps + 1):
        going = way if step == 1 else line[-1] - line[-2]
        going = going / max(numpy.linalg.norm(going), 1e-9) * 0.6 + way * 0.4
        spot = line[-1] + going / numpy.linalg.norm(going) * long / steps
        off = (0.35 + lift * step / steps) * thick
        line.append(pressed(spot, off) if float(sculpt._at(sculpt.field, spot[None])[0]) < hold * wide else spot)
    out = sculpt.slope(line[1][None])[0]
    across = numpy.cross(line[-1] - line[0], out)
    if numpy.linalg.norm(across) < 1e-9:
        return shape
    broad = numpy.interp(numpy.linspace(0, 1, steps + 1), (0, 0.33, 0.67, 1), (0.45, 1.0, 0.85, 0.1))
    shape.tube([at(p[1], p[2], wide / 2 * w, thick / 2 * (0.4 + 0.6 * w), x=p[0]) for p, w in zip(line, broad)], sides=sides, side=tuple(across), start='flat', end='point', slot=slot)
    return shape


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

    def skin(self, sculpt, triangles, colour, sway, dense=None, marks=(), far=600, far_dense=None, bands=None, far_bands=None, patches=None, far_colour=None, far_patches=None, **options):
        """The melted skin. `colour` gives the linear colour of each point from (points, normals), and `sway` the
        joint number of each. Every one of `marks`, (inside, colour), is a patch with a clean edge: the skin is cut
        where `inside` of the points crosses nothing, and takes the colour (one, or a function) where it is more. `far` is
        how many triangles stand for it far away, and
        `far_colour` their colour where that is another: of a coat with patches, what those run together to. `bands` are stripes, (run, tint): `run` gives how many stripes along a
        point lies, 2.75 being in the dark half of the third, and `tint` the colour of the dark from (points, colours). `patches` are cells with
        straight sides and a gap between them, (wide, gap, tint): `wide` gives how far apart their middles lie at a point,
        nothing where there are none, `gap` the part of that which is bare, and `tint` their colour from (points, cells)."""
        self.pieces.append(self._skinned(sculpt, triangles, colour, sway, dense, marks, options, bands, patches))
        self.far.append(self._skinned(sculpt, far, far_colour or colour, None, far_dense or dense, (), options, far_bands, far_patches))
        return self

    def _skinned(self, sculpt, triangles, colour, sway, dense, marks, options, bands=None, patches=None):
        points, faces, normals = sculpt.skin(triangles, dense, **options)
        if patches:
            wide, gap, tint = patches
            points, faces, cells = _patched(points, faces, wide, gap)
            normals = sculpt.slope(points)
        painted = colour(points, normals)
        painted = painted[faces]
        if patches:
            within = cells >= 0
            painted[within] = tint(points[faces[within]].reshape(-1, 3), numpy.repeat(cells[within], 3)).reshape(-1, 3, 3)
        if bands:
            # Stripes: cut along every edge of every one, whatever the size of the triangles, and then painted between them.
            run, tint = bands
            points, faces, normals, painted, middles = _cut(points, faces, normals, painted, run, 0.5)
            dark = numpy.floor(middles * 2).astype(int) % 2 == 1
            painted[dark] = tint(points[faces[dark]].reshape(-1, 3), painted[dark].reshape(-1, 3)).reshape(-1, 3, 3)
        for inside, tint in marks:
            points, faces, normals, painted, middles = _cut(points, faces, normals, painted, inside)
            within = middles > 0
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
        sway = joint(points) if callable(joint) else numpy.full(len(points), float(joint if isinstance(joint, (int, float)) else self.number(joint) if self.list else 0))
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
        if name == 'body' and self.list:
            of_corner = numpy.concatenate(sway)[faces.ravel()]
            mesh.attributes.new(JOINT, 'FLOAT', 'CORNER').data.foreach_set('value', of_corner.astype(numpy.float32))
        turned = numpy.concatenate(normals).reshape(-1, 3)
        turned /= numpy.maximum(numpy.linalg.norm(turned, axis=1, keepdims=True), 1e-9)
        # One that points straight up is tipped by a hair: rounded, it can come out longer than 1, and shading has no root of that.
        turned[numpy.abs(turned[:, 2]) > 0.9999, 0] = 0.03
        mesh.normals_split_custom_set(turned.tolist())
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
        if self.list:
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


def _patched(points, faces, wide, gap):
    """The skin cut into cells about middles spread evenly over it, each a little smaller than its place: the points, the
    triangles, and for each the number of its cell, -1 in the gaps."""
    chance = numpy.random.default_rng(7)
    corners = points[faces]
    area = numpy.linalg.norm(numpy.cross(corners[:, 1] - corners[:, 0], corners[:, 2] - corners[:, 0]), axis=1)
    at = numpy.sort(chance.choice(len(faces), 9000, p=area / area.sum()))
    shares = chance.dirichlet((1, 1, 1), len(at))
    spots = (corners[at] * shares[:, :, None]).sum(axis=1)
    apart = numpy.maximum(wide(spots), 0)
    spots, apart = spots[apart > 0], apart[apart > 0]
    # The next middle is always the place that is furthest from all of them, by the size cells have there.
    middles, sizes = [spots[0]], [apart[0]]
    room = numpy.linalg.norm(spots - spots[0], axis=1) / apart
    while room.max() > 1:
        k = int(room.argmax())
        middles.append(spots[k])
        sizes.append(apart[k])
        room = numpy.minimum(room, numpy.linalg.norm(spots - spots[k], axis=1) / apart)
    middles, sizes = numpy.array(middles), numpy.array(sizes)
    mesh = bmesh.new()
    made = [mesh.verts.new(p) for p in points]
    for face in faces:
        mesh.faces.new([made[k] for k in face])
    number = mesh.faces.layers.int.new('cell')
    for i, (middle, size) in enumerate(zip(middles, sizes)):
        reach = size * 1.15
        inside = [f for f in mesh.faces if f[number] == 0 and min((v.co - Vector(middle)).length for v in f.verts) < reach]
        away = numpy.linalg.norm(middles - middle, axis=1)
        for j in numpy.argsort(away)[1:]:
            if away[j] > 2.3 * size or not inside:
                break
            way = Vector(middles[j] - middle).normalized()
            spot = Vector((middles[j] + middle) / 2) - way * (size * gap / 2)
            geometry = list({e for f in inside for e in f.edges}) + list({v for f in inside for v in f.verts}) + inside
            found = bmesh.ops.bisect_plane(mesh, geom=geometry, dist=size * 0.02, plane_co=spot, plane_no=way)
            inside = [f for f in found['geom'] if isinstance(f, bmesh.types.BMFace) and (f.calc_center_median() - spot).dot(way) < 0]
        for f in inside:
            if (f.calc_center_median() - Vector(middle)).length < reach:
                f[number] = i + 1
                f.material_index = i + 1
    bmesh.ops.dissolve_limit(mesh, angle_limit=0.09, verts=mesh.verts, edges=mesh.edges, delimit={'MATERIAL'})
    bmesh.ops.triangulate(mesh, faces=mesh.faces, quad_method='BEAUTY', ngon_method='BEAUTY')
    mesh.verts.index_update()
    out = numpy.array([tuple(v.co) for v in mesh.verts])
    corners = numpy.array([[v.index for v in f.verts] for f in mesh.faces])
    cells = numpy.array([f[number] - 1 for f in mesh.faces])
    mesh.free()
    return out, corners, cells


def _cut(points, faces, normals, colours, run, step=None):
    """The skin cut along the lines where `run` of the points crosses a whole number of `step` (or nothing, without one), so
    what is painted between them has an edge of its own. Corners that lie nearly on a line are moved onto it, which keeps
    slivers away. Gives the value in the middle of every triangle as well."""
    points, normals, value = points.copy(), [n for n in normals], numpy.array(run(points), dtype=float)
    near = numpy.round(value / step) * step if step else numpy.zeros(len(value))
    edges = numpy.unique(numpy.sort(numpy.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1), axis=0)
    best, goal = numpy.full(len(points), 0.3), {}
    for a, b in numpy.concatenate([edges, edges[:, ::-1]]):
        rise = value[b] - value[a]
        share = (near[a] - value[a]) / rise if abs(rise) > 1e-9 else 9
        if 0 <= share < best[a]:
            best[a], goal[a] = share, (b, share)
    moved = {a: points[a] * (1 - share) + points[b] * share for a, (b, share) in goal.items()}
    for a, spot in moved.items():
        points[a], value[a] = spot, near[a]
    points, cuts = list(points), {}

    def between(p, q, level):
        (a, va, ca), (b, vb, cb) = p, q
        share = (level - va) / (vb - va)
        key = (min(a, b), max(a, b), level)
        if key not in cuts:
            points.append(points[a] * (1 - share) + points[b] * share)
            normal = normals[a] * (1 - share) + normals[b] * share
            normals.append(normal / max(numpy.linalg.norm(normal), 1e-9))
            cuts[key] = len(points) - 1
        return cuts[key], level, ca * (1 - share) + cb * share

    made, painted, middles = [], [], []

    def keep(corners):
        middle = sum(corner[1] for corner in corners) / len(corners)
        for k in range(1, len(corners) - 1):
            made.append((corners[0][0], corners[k][0], corners[k + 1][0]))
            painted.append(numpy.array((corners[0][2], corners[k][2], corners[k + 1][2])))
            middles.append(middle)

    for face, colour in zip(faces, colours):
        rest = [(int(corner), value[corner], tint) for corner, tint in zip(face, colour)]
        low, high = value[face].min(), value[face].max()
        levels = numpy.arange(math.floor(low / step) + 1, math.ceil(high / step)) * step if step else [0.0]
        for level in levels:
            if not low < level < high:
                continue
            under, over = [], []
            for p, q in zip(rest, rest[1:] + rest[:1]):
                if p[1] <= level:
                    under.append(p)
                if p[1] >= level:
                    over.append(p)
                if (p[1] - level) * (q[1] - level) < 0:
                    corner = between(p, q, level)
                    under.append(corner)
                    over.append(corner)
            keep(under)
            rest = over
        keep(rest)
    return numpy.array(points), numpy.array(made), numpy.array(normals), numpy.array(painted), numpy.array(middles)

