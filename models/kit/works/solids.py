"""The solids a machine is put together from: plates pushed through from an outline, shapes turned
on a lathe, pipes, and blocks with softened edges.

Every solid is closed. Each face carries its colour and a weight that says how it takes the light:
a FLAT face keeps one normal all over, a ROUND face shares its normals with its neighbours, and a
FILL face (the narrow strip that softens an edge) takes the normals of the faces it lies between,
so the big faces stay flat and the edge between them catches a soft highlight. An edge is crisp
where it was made so. Shape.to_mesh() works the normals out from that.
"""
import math
from contextlib import contextmanager

import bmesh
import bpy
from mathutils import Matrix, Vector

FLAT, ROUND, FILL = 2, 1, 0

#: How an outline drawn on paper lies in the machine: its two axes, and the way it is pushed through.
SIDE = (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)))
FRONT = (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))
ABOVE = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))

#: Every face carries the number of its colour in this list until its mesh is made.
PALETTE = []


def ink(colour):
    """The number of a colour given as '#rrggbb'."""
    if colour not in PALETTE:
        PALETTE.append(colour)
    return PALETTE.index(colour)


def linear(colour):
    """The linear red, green and blue of an sRGB colour written '#rrggbb': files hold linear colour."""
    values = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values)


# Outlines. A point of an outline is (a, b, soft, curved): `soft` says the edge that runs through
# it is not crisp, `curved` that the side from it to the next point is part of a curve.


def outline(points):
    """An outline from points given as (a, b) with whatever of (soft, curved) follows."""
    return [(p[0], p[1], bool(p[2]) if len(p) > 2 else False, bool(p[3]) if len(p) > 3 else False) for p in points]


def rounded(points, steps=3):
    """An outline with its corners rounded. Each point is (a, b) or (a, b, radius); `steps` is
    how many pieces a right-angled corner is made of."""
    out = []
    count = len(points)
    for i, point in enumerate(points):
        here = Vector(point[:2])
        radius = point[2] if len(point) > 2 else 0
        before = Vector(points[i - 1][:2]) - here
        after = Vector(points[(i + 1) % count][:2]) - here
        angle = before.angle(after) if radius else 0
        if not radius or angle < 1e-3 or math.pi - angle < 1e-3:
            out.append((here.x, here.y, False, False))
            continue
        reach = min(radius / math.tan(angle / 2), 0.49 * before.length, 0.49 * after.length)
        radius = reach * math.tan(angle / 2)
        first, last = here + before.normalized() * reach, here + after.normalized() * reach
        centre = here + (before.normalized() + after.normalized()).normalized() * (radius / math.sin(angle / 2))
        a0 = math.atan2(first.y - centre.y, first.x - centre.x)
        a1 = math.atan2(last.y - centre.y, last.x - centre.x)
        sweep = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        pieces = max(1, round(steps * (math.pi - angle) / (math.pi / 2)))
        for k in range(pieces + 1):
            a = a0 + sweep * k / pieces
            out.append((centre.x + radius * math.cos(a), centre.y + radius * math.sin(a), True, k < pieces))
    return out


def arc(centre, radius, start, end, steps, closing=False):
    """Points along an arc from the angle `start` to `end`, in degrees. The side after the last
    point is curved only if the arc is `closing` onto another curve."""
    out = []
    for k in range(steps + 1):
        a = math.radians(start + (end - start) * k / steps)
        out.append((centre[0] + radius * math.cos(a), centre[1] + radius * math.sin(a), True, k < steps or closing))
    return out


def inset(points, by):
    """The outline moved `by` inwards all round."""
    count = len(points)
    area = sum(points[i][0] * points[(i + 1) % count][1] - points[(i + 1) % count][0] * points[i][1] for i in range(count))
    turn = 1 if area > 0 else -1
    out = []
    for i, point in enumerate(points):
        here = Vector(point[:2])
        d0 = (here - Vector(points[i - 1][:2])).normalized()
        d1 = (Vector(points[(i + 1) % count][:2]) - here).normalized()
        n0, n1 = Vector((-d0.y, d0.x)), Vector((-d1.y, d1.x))
        moved = here + (n0 + n1) * (turn * by / max(1 + n0.dot(n1), 0.2))
        out.append((moved.x, moved.y) + tuple(point[2:]))
    return out


def hull(points):
    """The outline stretched round `points`, each (a, b) or (a, b, tag): points that carry the
    same tag lie on one curve (see ring()), and the outline is soft through them."""
    spots = sorted(set((round(p[0], 6), round(p[1], 6), p[2] if len(p) > 2 else None) for p in points), key=lambda p: p[:2])

    def half(row):
        out = []
        for p in row:
            while len(out) > 1 and (out[-1][0] - out[-2][0]) * (p[1] - out[-2][1]) - (out[-1][1] - out[-2][1]) * (p[0] - out[-2][0]) <= 1e-12:
                out.pop()
            out.append(p)
        return out[:-1]

    around = half(spots) + half(spots[::-1])
    count = len(around)
    return [(p[0], p[1], p[2] is not None, p[2] is not None and p[2] == around[(i + 1) % count][2]) for i, p in enumerate(around)]


def ring(centre, radius, tag, steps=12):
    """Points round a circle, tagged for hull()."""
    turns = [2 * math.pi * k / steps for k in range(steps)]
    return [(centre[0] + radius * math.cos(turn), centre[1] + radius * math.sin(turn), tag) for turn in turns]


def capsule(start, end, radius, radius_end=None, steps=12):
    """The outline of a link: a bar with a round end about each of two points."""
    return hull(ring(start, radius, 'a', steps) + ring(end, radius if radius_end is None else radius_end, 'b', steps))


def along_x(angle):
    """A turn about X, as a matrix: what lifts an arm built along +Y."""
    return Matrix.Rotation(angle, 4, 'X')


class Shape:
    """Solids gathered into what will be one mesh."""

    def __init__(self, simple=False):
        self.bm = bmesh.new()
        self.weight = self.bm.faces.layers.int.new('weight')
        self.frame = Matrix.Identity(4)
        #: A simple shape leaves out softened edges and takes fewer sides: for the far shape.
        self.simple = simple

    @contextmanager
    def at(self, matrix):
        """Solids made inside are placed by `matrix`, within whatever frame is already set."""
        kept = self.frame
        self.frame = kept @ matrix
        try:
            yield self
        finally:
            self.frame = kept

    def _point(self, at):
        return self.bm.verts.new(self.frame @ Vector(at))

    def _face(self, corners, slot, weight):
        face = self.bm.faces.new(corners)
        face.material_index = slot
        face[self.weight] = weight
        face.smooth = True
        return face

    def _crisp(self, a, b):
        self.bm.edges.get((a, b)).smooth = False

    def mark(self):
        """Where the shape has got to: hand it to sliced() to cut what is made after this."""
        return len(self.bm.faces)

    def sliced(self, since, planes):
        """Cuts every solid made since `since` along `planes`, each a point on it and the way it
        faces. Nothing is seen of a cut: it gives a broad flat panel points of its own in the
        middle, so that the shade baked at its corners does not smear right across it."""
        for at, facing in planes:
            self.bm.faces.ensure_lookup_table()
            faces = self.bm.faces[since:]
            parts = set(faces) | {edge for face in faces for edge in face.edges} | {vert for face in faces for vert in face.verts}
            bmesh.ops.bisect_plane(
                self.bm, geom=list(parts), dist=1e-5, plane_co=self.frame @ Vector(at), plane_no=self.frame.to_3x3() @ Vector(facing))

    def loft(self, rings, colour, soft=None, curved=None, across=None, fill=None):
        """A solid skinned over `rings`, each the same number of points going the same way round,
        and closed with a flat face at each end. `soft[i]` says the edge running the length of
        the solid through point i is not crisp, `curved[i]` that the side from point i to the
        next is part of a curve; `across[j]` says the edge round ring j is not crisp, and
        `fill[j]` that the band after ring j is the strip softening an edge. Returns the faces
        of each band, with the two end faces last."""
        count = len(rings[0])
        soft = soft or [False] * count
        curved = curved or [False] * count
        across = across or [False] * len(rings)
        fill = fill or [False] * (len(rings) - 1)
        slot = ink(colour)
        points = [[self._point(at) for at in ring] for ring in rings]
        bands = []
        for j in range(len(rings) - 1):
            bands.append([
                self._face(
                    (points[j][i], points[j][(i + 1) % count], points[j + 1][(i + 1) % count], points[j + 1][i]),
                    slot, FILL if fill[j] else ROUND if curved[i] else FLAT)
                for i in range(count)
            ])
        bands.append([self._face(points[0][::-1], slot, FLAT), self._face(points[-1], slot, FLAT)])
        bmesh.ops.recalc_face_normals(self.bm, faces=[face for band in bands for face in band])
        for i in range(count):
            if not soft[i]:
                for j in range(len(rings) - 1):
                    self._crisp(points[j][i], points[j + 1][i])
        for j, ring in enumerate(points):
            if not across[j]:
                for i in range(count):
                    self._crisp(ring[i], ring[(i + 1) % count])
        return bands

    def prism(self, shape, low, high, colour, axes=SIDE, bevel=0.0, taper=None):
        """A plate: the outline `shape`, drawn on `axes`, pushed through from `low` to `high`,
        with the edges round its two faces softened by `bevel`. `taper` (a, b, scale) draws the
        far face smaller or larger about the point (a, b)."""
        shape = outline(shape)
        a, b, through = axes
        bevel = 0.0 if self.simple else bevel

        def ring(points, level, far):
            out = []
            for point in points:
                x, y = point[0], point[1]
                if far and taper:
                    x, y = taper[0] + (x - taper[0]) * taper[2], taper[1] + (y - taper[1]) * taper[2]
                out.append(a * x + b * y + through * level)
            return out

        soft = [point[2] for point in shape]
        curved = [point[3] for point in shape]
        if not bevel:
            return self.loft([ring(shape, low, False), ring(shape, high, True)], colour, soft, curved)
        smaller = inset(shape, bevel)
        step = bevel if high > low else -bevel
        rings = [ring(smaller, low, False), ring(shape, low + step, False), ring(shape, high - step, True), ring(smaller, high, True)]
        return self.loft(rings, colour, soft, curved, across=[True] * 4, fill=[True, False, True])

    def box(self, low, high, colour, bevel=0.0):
        """A block between two opposite corners, all twelve of its edges softened by `bevel`."""
        (x0, y0, z0), (x1, y1, z1) = low, high
        corners = [(y0, z0), (y1, z0), (y1, z1), (y0, z1)]
        if bevel and not self.simple:
            return self.prism(rounded([corner + (bevel,) for corner in corners], steps=1), x0, x1, colour, SIDE, bevel)
        return self.prism(corners, x0, x1, colour)

    def lathe(self, profile, colour, sides=16, centre=(0, 0, 0), axis=(1, 0, 0), phase=0.0, fill=(), ring=False):
        """A solid turned about `axis` through `centre`. `profile` runs from one end to the other
        as (radius, distance along the axis) with `soft` after if the edge round it there is
        not crisp; a radius of 0 closes an end in a point. `fill` lists the bands (counted from
        0) that are strips softening an edge. A `ring` joins the end of the profile to its
        start, leaving a hole through the middle: a tyre. Returns the faces of each band."""
        axis = Vector(axis).normalized()
        side = axis.orthogonal().normalized()
        turn = Matrix.Translation(Vector(centre)) @ Matrix((axis, side, axis.cross(side))).transposed().to_4x4()
        slot = ink(colour)
        if self.simple:
            sides = max(6, sides // 2)
        rings = []
        for point in profile:
            if point[0] < 1e-6:
                rings.append([self._point(turn @ Vector((point[1], 0, 0)))])
            else:
                rings.append([
                    self._point(turn @ Vector((
                        point[1],
                        point[0] * math.cos(phase + 2 * math.pi * k / sides),
                        point[0] * math.sin(phase + 2 * math.pi * k / sides))))
                    for k in range(sides)
                ])
        bands = []
        for j in range(len(rings) if ring else len(rings) - 1):
            one, two = rings[j], rings[(j + 1) % len(rings)]
            level = abs(profile[j][1] - profile[(j + 1) % len(rings)][1]) < 1e-6
            weight = FILL if j in fill else FLAT if level else ROUND
            band = []
            for k in range(sides):
                n = (k + 1) % sides
                if len(one) == 1 and len(two) == 1:
                    continue
                if len(one) == 1:
                    band.append(self._face((one[0], two[k], two[n]), slot, weight))
                elif len(two) == 1:
                    band.append(self._face((one[k], one[n], two[0]), slot, weight))
                else:
                    band.append(self._face((one[k], one[n], two[n], two[k]), slot, weight))
            bands.append(band)
        ends = []
        if len(rings[0]) > 1 and not ring:
            ends.append(self._face(rings[0][::-1], slot, FLAT))
        if len(rings[-1]) > 1 and not ring:
            ends.append(self._face(rings[-1], slot, FLAT))
        bands.append(ends)
        bmesh.ops.recalc_face_normals(self.bm, faces=[face for band in bands for face in band])
        for j, circle in enumerate(rings):
            if len(circle) > 1 and not (len(profile[j]) > 2 and profile[j][2]):
                for k in range(sides):
                    self._crisp(circle[k], circle[(k + 1) % sides])
        return bands

    def cylinder(self, start, end, radius, colour, sides=12, bevel=0.0, radius_end=None, phase=0.0):
        """A cylinder from one point to another, or a cone if it is given a second radius,
        with the rims of its two ends softened by `bevel`."""
        start, end = Vector(start), Vector(end)
        length = (end - start).length
        other = radius if radius_end is None else radius_end
        if bevel and not self.simple:
            profile = [
                (radius - bevel, 0, True), (radius, bevel, True), (other, length - bevel, True), (other - bevel, length, True)]
            return self.lathe(profile, colour, sides, start, end - start, phase, fill=(0, 2))
        return self.lathe([(radius, 0), (other, length)], colour, sides, start, end - start, phase)

    def pipe(self, points, radius, colour, sides=6):
        """A round pipe through `points`, mitred where it turns: a handrail, a hose."""
        points = [Vector(point) for point in points]
        legs = [(points[i + 1] - points[i]).normalized() for i in range(len(points) - 1)]
        side = legs[0].orthogonal().normalized()
        rings, across = [], []
        for i, at in enumerate(points):
            # Each ring lies square to the pipe at its ends, and across the bend where it turns.
            way = (legs[max(i - 1, 0)] + legs[min(i, len(legs) - 1)]).normalized()
            if i:
                # Carried round each bend without twisting.
                side = (side - way * side.dot(way)).normalized()
            up = way.cross(side)
            bend = legs[i - 1].angle(legs[i]) if 0 < i < len(legs) else 0
            # A ring leaning across a bend is stretched, so the pipe keeps its width either side.
            wide = radius / max(math.cos(bend / 2), 0.5)
            lean = (legs[i] - legs[i - 1]).normalized() if bend > 1e-3 else None
            ring = []
            for k in range(sides):
                spoke = side * math.cos(2 * math.pi * k / sides) + up * math.sin(2 * math.pi * k / sides)
                if lean is not None:
                    spoke = spoke + lean * (spoke.dot(lean) * (wide / radius - 1))
                ring.append(at + spoke * radius)
            rings.append(ring)
            across.append(0 < i < len(legs) and bend < math.radians(50))
        return self.loft(rings, colour, [True] * sides, [True] * sides, across)

    def pane(self, corners, facing, colour, proud=0.006, sunk=0.02):
        """A flat pane standing just `proud` of the face it lies on: glass in a wall, a plate
        on a panel. `corners` go round it on that face, which looks the way `facing`."""
        out = Vector(facing).normalized()
        corners = [Vector(corner) for corner in corners]
        return self.loft([[corner - out * sunk for corner in corners], [corner + out * proud for corner in corners]], colour)

    def to_mesh(self, name):
        """The mesh of everything gathered: triangles, each corner with its normal, its base
        colour and a shade of 1. The shape is used up."""
        bm = self.bm
        bmesh.ops.triangulate(bm, faces=bm.faces[:], quad_method='BEAUTY', ngon_method='EAR_CLIP')
        bm.normal_update()
        bm.verts.index_update()
        bm.faces.index_update()
        normals = {}
        for vert in bm.verts:
            faces = list(vert.link_faces)
            group = {face: face for face in faces}

            def root(face):
                while group[face] is not face:
                    face = group[face]
                return face

            for edge in vert.link_edges:
                if edge.smooth and len(edge.link_faces) == 2:
                    group[root(edge.link_faces[0])] = root(edge.link_faces[1])
            fans = {}
            for corner in vert.link_loops:
                fans.setdefault(root(corner.face), []).append(corner)
            for corners in fans.values():
                # The heaviest faces round the point decide its normal there.
                top = max(corner.face[self.weight] for corner in corners)
                normal = Vector()
                for corner in corners:
                    if corner.face[self.weight] == top:
                        normal += corner.face.normal * corner.calc_angle()
                if normal.length < 1e-9:
                    normal = sum((corner.face.normal for corner in corners), Vector())
                normal.normalize()
                for corner in corners:
                    normals[(corner.face.index, vert.index)] = normal
        ordered, colours = [], []
        shades = [linear(colour) + (1.0,) for colour in PALETTE]
        for face in bm.faces:
            for corner in face.loops:
                ordered.append(normals[(face.index, corner.vert.index)])
                colours.extend(shades[face.material_index])
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        mesh.polygons.foreach_set('material_index', [0] * len(mesh.polygons))
        mesh.attributes.remove(mesh.attributes['weight'])
        mesh.normals_split_custom_set(ordered)
        layer = mesh.color_attributes.new('base', 'FLOAT_COLOR', 'CORNER')
        layer.data.foreach_set('color', colours)
        mesh.color_attributes.active_color = layer
        mesh.color_attributes.render_color_index = 0
        mesh.attributes.new('_SHADE', 'FLOAT', 'CORNER').data.foreach_set('value', [1.0] * len(mesh.loops))
        return mesh
