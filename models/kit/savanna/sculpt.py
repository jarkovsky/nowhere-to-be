"""Solids melted into one another.

`Sculpt` takes shapes of forms.py one after another, each with how softly it runs into what is there already, and
keeps for every point of a grid how far it is from the surface. `skin` then draws the surface with as many triangles
as it is allowed, more of them where it bends, and lights it by the true shape and not by the triangles: a few
thousand look as round as the thing itself."""
import bmesh
import bpy
import numpy
import openvdb

from ..scene import settle, start


def _triangles(shape):
    points = numpy.array([tuple(p) for p in shape.points], dtype=numpy.float32)
    faces = numpy.array(shape.faces, dtype=numpy.uint32)
    return points, faces


def melt(a, b, soft):
    """The nearer of two distances, run together where they are within `soft` of each other."""
    if soft <= 0:
        return numpy.minimum(a, b)
    h = numpy.maximum(soft - numpy.abs(a - b), 0) / soft
    return numpy.minimum(a, b) - h * h * soft * 0.25


class Sculpt:
    """`low` and `high` are the corners of the box the whole thing is in, and `fine` how far apart the grid's
    points are, in metres. It empties Blender first. Every shape is a list of (part, field): what `field_of` measures from later."""

    def __init__(self, low, high, fine=0.03, reach=0.3):
        start()
        self.fine = fine
        self.reach = reach
        self.low = numpy.floor(numpy.array(low) / fine).astype(int)
        self.size = tuple(int(n) for n in numpy.ceil(numpy.array(high) / fine).astype(int) - self.low + 1)
        self.field = None
        self.parts = {}

    def _distance(self, shape):
        points, faces = _triangles(shape)
        across = max(3, self.reach / self.fine)
        grid = openvdb.FloatGrid.createLevelSetFromPolygons(
            points, triangles=faces, transform=openvdb.createLinearTransform(self.fine), halfWidth=across)
        found = numpy.empty(self.size, dtype=numpy.float32)
        grid.copyToArray(found, ijk=tuple(int(n) for n in self.low))
        return found

    def add(self, part, shape, soft=0.1):
        """Melts `shape` in, as a piece of the part called `part`."""
        found = self._distance(shape)
        self.parts[part] = numpy.minimum(self.parts[part], found) if part in self.parts else found
        self.field = found if self.field is None else melt(self.field, found, soft)
        return self

    def cut(self, shape, soft=0.05):
        """Takes `shape` away, its edges rounded by `soft`."""
        self.field = -melt(-self.field, self._distance(shape), soft)
        return self

    def _at(self, field, points):
        """What `field` is at each of `points`, between the points of the grid."""
        spots = points / self.fine - self.low
        spots = numpy.clip(spots, 0, numpy.array(self.size) - 1.001)
        base = spots.astype(int)
        part = spots - base
        total = numpy.zeros(len(points))
        for corner in range(8):
            bits = numpy.array([(corner >> axis) & 1 for axis in range(3)])
            weight = numpy.prod(numpy.where(bits, part, 1 - part), axis=1)
            i, j, k = (base + bits).T
            total += weight * field[i, j, k]
        return total

    def distance(self, part, points):
        """How far each of `points` is from the part called `part`: less than nothing inside it."""
        return self._at(self.parts[part], points)

    def slope(self, points, step=None):
        """The way out of the surface at each of `points`."""
        step = step or self.fine * 1.2
        out = numpy.empty((len(points), 3))
        for axis in range(3):
            nudge = numpy.zeros(3)
            nudge[axis] = step
            out[:, axis] = self._at(self.field, points + nudge) - self._at(self.field, points - nudge)
        return out / numpy.maximum(numpy.linalg.norm(out, axis=1, keepdims=True), 1e-9)

    def skin(self, triangles, dense=None, snaps=3, even=1, twin=True):
        """The surface as (points, faces, normals), of about `triangles` triangles, the same on both sides, or, without `twin`, as
        each is.
        `dense` is a function of the points that says how much more of them a place gets: 1 as it comes, 0 as few as
        there can be."""
        grid = openvdb.FloatGrid(self.reach)
        field = self.field.astype(numpy.float32)
        grid.copyFromArray(field, ijk=tuple(int(n) for n in self.low))
        grid.transform = openvdb.createLinearTransform(self.fine)
        points, quads = grid.convertToQuads(isovalue=0)
        mesh = bpy.data.meshes.new('raw')
        mesh.from_pydata([tuple(map(float, p)) for p in points], [], [tuple(int(i) for i in quad) for quad in quads])
        # Only the right half is thinned, and then drawn over again on the left.
        half = bmesh.new()
        half.from_mesh(mesh)
        if twin:
            bmesh.ops.bisect_plane(half, geom=half.verts[:] + half.edges[:] + half.faces[:], dist=1e-5, plane_co=(0, 0, 0), plane_no=(-1, 0, 0), clear_outer=True)
        bmesh.ops.triangulate(half, faces=half.faces)
        settle(half)
        half.to_mesh(mesh)
        half.free()
        thing = bpy.data.objects.new('raw', mesh)
        bpy.context.scene.collection.objects.link(thing)
        thin = thing.modifiers.new('thin', 'DECIMATE')
        thin.decimate_type = 'COLLAPSE'
        if dense is not None:
            group = thing.vertex_groups.new(name='dense')
            wants = 1 - numpy.clip(dense(numpy.array([tuple(v.co) for v in mesh.vertices])), 0, 1)
            for index, want in enumerate(wants):
                group.add([index], float(want), 'REPLACE')
            thin.vertex_group = 'dense'
            thin.vertex_group_factor = 1.0
        # It does not hit the number asked for: close in on it from both sides.
        low, high = 0.0, 1.0
        made = None
        triangles /= 2 if twin else 1
        whole = len(mesh.polygons)
        guess = triangles / whole
        for _ in range(9):
            thin.ratio = guess
            tried = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            count = sum(face.loop_total - 2 for face in tried.polygons)
            if count <= triangles:
                low = guess
                if made:
                    bpy.data.meshes.remove(made)
                made = tried
                if count > triangles * 0.97:
                    break
            else:
                high = guess
                bpy.data.meshes.remove(tried)
            guess = (low + high) / 2 if high < 1 else guess * 1.6
            guess = min(guess, 1.0)
        if made is None:
            raise ValueError('cannot thin %d triangles down to %d: `dense` asks for too much' % (whole, triangles))
        made.calc_loop_triangles()
        spots = numpy.array([tuple(v.co) for v in made.vertices])
        corners = numpy.array([tuple(t.vertices) for t in made.loop_triangles])
        bpy.data.objects.remove(thing)
        bpy.data.meshes.remove(mesh)
        bpy.data.meshes.remove(made)
        spots, corners = _tidy(*(_doubled(spots, corners) if twin else (spots, corners)))
        middle = (numpy.abs(spots[:, 0]) < 1e-4) & twin
        for turn in range(snaps):
            if turn < even:
                # Points that crowd or straggle along the skin are drawn a little towards the middle of their neighbours.
                spots = _evened(spots, corners)
            spots = spots - self.slope(spots) * self._at(self.field, spots)[:, None]
            spots[middle, 0] = 0
        return spots, corners, self.slope(spots)


def _evened(spots, corners):
    total, count = numpy.zeros_like(spots), numpy.zeros(len(spots))
    for a, b in ((0, 1), (1, 2), (2, 0)):
        for one, other in ((a, b), (b, a)):
            numpy.add.at(total, corners[:, one], spots[corners[:, other]])
            numpy.add.at(count, corners[:, one], 1)
    return spots * 0.7 + 0.3 * total / numpy.maximum(count, 1)[:, None]


def _doubled(spots, corners):
    """The right half of a thing with its left half: the points along the open edge between them are shared."""
    edges = {}
    for face in corners:
        for k in range(3):
            edge = tuple(sorted((int(face[k]), int(face[(k + 1) % 3]))))
            edges[edge] = edges.get(edge, 0) + 1
    middle = numpy.zeros(len(spots), dtype=bool)
    for edge, count in edges.items():
        if count == 1:
            middle[list(edge)] = True
    # An edge from one of them to another that does not lie on the middle line would be there twice: a point is set in it.
    for (a, b), count in edges.items():
        if count == 2 and middle[a] and middle[b]:
            new = len(spots)
            spots = numpy.vstack((spots, (spots[a] + spots[b]) / 2 + (0.01, 0, 0)))
            middle = numpy.append(middle, False)
            made = []
            for face in corners:
                k = next((k for k in range(3) if {int(face[k]), int(face[(k + 1) % 3])} == {a, b}), None)
                if k is None:
                    made.append(face)
                else:
                    one, two, three = (face[(k + j) % 3] for j in range(3))
                    made += [(one, new, three), (new, two, three)]
            corners = numpy.array(made)
    spots = spots.copy()
    spots[middle, 0] = 0
    spots[~middle, 0] = numpy.maximum(spots[~middle, 0], 2e-3)
    left = spots[~middle] * (-1, 1, 1)
    places = numpy.arange(len(spots))
    places[~middle] = len(spots) + numpy.arange(len(left))
    return numpy.concatenate((spots, left)), numpy.concatenate((corners, places[corners][:, ::-1]))


def _tidy(spots, corners):
    """Points and faces in an order that depends only on where they are, facing out."""
    order = numpy.lexsort(numpy.round(spots, 5).T[::-1])
    rank = numpy.empty(len(order), dtype=int)
    rank[order] = numpy.arange(len(order))
    spots, corners = spots[order], rank[corners]
    first = numpy.argmin(corners, axis=1)
    corners = numpy.array([numpy.roll(face, -turn) for face, turn in zip(corners, first)])
    corners = corners[numpy.lexsort(corners.T[::-1])]
    a, b, c = (spots[corners[:, k]] for k in range(3))
    if numpy.einsum('ij,ij->', a, numpy.cross(b, c)) < 0:
        corners = corners[:, ::-1]
    return spots, corners
