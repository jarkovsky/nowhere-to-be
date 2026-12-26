"""A car's body as one smooth skin drawn through curves, instead of a block with its edges rounded.

A `shell` is a run of belts, one above another, each going round half the car from the middle of
its nose to the middle of its tail, closed over the top by a lid. The belts are a cage: the skin
is the smooth surface they pull into shape, folded only along the belts marked sharp. The windows,
lamps, seams and livery are then printed on it (see `Skin`), so they follow every curve, and it
is lit as the finer surface it stands for, so that few triangles still look round.
"""
import bisect
import math

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

from .body import WELL, stroke
from .solids import ink, paint, rounded

__all__ = ['Skin', 'curve', 'finer', 'shell', 'thinned', 'tidy_flat', 'whole', 'without_slivers']


def curve(*points):
    """A smooth function through points (at, value), which never swings past them, and stays level
    beyond the ends. A value may be a tuple."""
    points = sorted(points)
    ats = [p[0] for p in points]
    many = isinstance(points[0][1], (tuple, list))
    rows = [tuple(p[1]) if many else (p[1],) for p in points]
    slopes = []
    for n in range(len(rows[0])):
        steps = [(rows[i + 1][n] - rows[i][n]) / (ats[i + 1] - ats[i]) for i in range(len(ats) - 1)]
        line = [steps[0]]
        for i in range(1, len(steps)):
            before, after = steps[i - 1], steps[i]
            near, far = ats[i] - ats[i - 1], ats[i + 1] - ats[i]
            if before * after <= 0:
                line.append(0.0)
            else:
                a, b = 2 * far + near, far + 2 * near
                line.append((a + b) / (a / before + b / after))
        slopes.append(line + [steps[-1]])

    def at(t):
        t = min(max(t, ats[0]), ats[-1])
        i = min(max(bisect.bisect_right(ats, t) - 1, 0), len(ats) - 2)
        wide = ats[i + 1] - ats[i]
        s = (t - ats[i]) / wide
        found = tuple(
            (2 * s**3 - 3 * s**2 + 1) * rows[i][n]
            + (s**3 - 2 * s**2 + s) * wide * slopes[n][i]
            + (3 * s**2 - 2 * s**3) * rows[i + 1][n]
            + (s**3 - s**2) * wide * slopes[n][i + 1]
            for n in range(len(rows[0]))
        )
        return found if many else found[0]

    return at


def shell(belts, front, back, lid, sharp=(), folds=()):
    """The cage of a skin. `belts` are the belts from the lowest up, each a list of points (x, y, z)
    of the right half from the middle of the nose to the middle of the tail, as many in each. The
    first `front` steps of a belt go across the nose and the last `back` steps across the tail,
    and these two are equal, so that the lid can span them. `lid(x, y, s, across)` is the height
    of the lid at a point: `s` runs from the nose to the tail and `across` from the middle to the edge.
    `sharp` gives a fold, up to 1, to the belts of these numbers (or a function of y, for one that fades), and `folds` is a list of
    (across number, fold) along the lid."""
    if front != back:
        raise ValueError('the lid needs as many steps across the nose as across the tail')
    mesh = bmesh.new()
    crease = mesh.edges.layers.float.new('crease_edge')
    count = len(belts[0])
    made = {}

    def spot(x, y, z):
        key = (round(x, 5), round(y, 5), round(z, 5))
        if key not in made:
            made[key] = mesh.verts.new((x, y, z))
        return made[key]

    def quad(points):
        for way in (1, -1):
            corners = [spot(p[0] * way if p[0] else 0.0, p[1], p[2]) for p in (points if way == 1 else reversed(points))]
            corners = list(dict.fromkeys(corners))
            if len(corners) > 2 and not mesh.faces.get(corners):
                mesh.faces.new(corners)

    def fold(a, b, much):
        for way in (1, -1):
            edge = mesh.edges.get((spot(a[0] * way if a[0] else 0.0, a[1], a[2]), spot(b[0] * way if b[0] else 0.0, b[1], b[2])))
            if edge:
                edge[crease] = much

    for low, high in zip(belts, belts[1:]):
        for c in range(count - 1):
            quad([low[c], low[c + 1], high[c + 1], high[c]])
    top = belts[-1]
    long = count - 1 - front - back
    grid = {}
    for i in range(long + 1):
        side = top[front + i]
        for k in range(front + 1):
            u, s = k / front, i / long
            nose, tail = top[k], top[count - 1 - k]
            if i == 0:
                grid[i, k] = nose
            elif i == long:
                grid[i, k] = tail
            elif k == front:
                grid[i, k] = side
            else:
                # Between the four edges, as a patch stretched over them.
                x = side[0] * ((1 - s) * nose[0] / top[front][0] + s * tail[0] / top[count - 1 - back][0])
                bow = (1 - s) * (nose[1] - top[front][1]) + s * (tail[1] - top[count - 1 - back][1])
                y = side[1] + bow
                grid[i, k] = (x, y, lid(x, y, s, u))
    for i in range(long):
        for k in range(front):
            quad([grid[i, k], grid[i, k + 1], grid[i + 1, k + 1], grid[i + 1, k]])
    # A flat floor closes it underneath, so that it is a solid that arches can be cut out of.
    foot = belts[0]
    floor = min(p[2] for p in foot)
    ring = [spot(*p) for p in foot] + [spot(-p[0], p[1], p[2]) for p in reversed(foot[1:-1])]
    under = [mesh.verts.new((v.co.x * 0.96, v.co.y * 0.98, floor)) for v in ring]
    for i, vert in enumerate(ring):
        n = (i + 1) % len(ring)
        mesh.faces.new([vert, ring[n], under[n], under[i]])
        fixed = mesh.edges.get((vert, ring[n]))
        fixed[crease] = 1.0
    mesh.faces.new(under)
    for number, much in dict(sharp).items():
        for a, b in zip(belts[number], belts[number][1:]):
            fold(a, b, much((a[1] + b[1]) / 2) if callable(much) else much)
    for k, much in folds:
        for i in range(long):
            fold(grid[i, k], grid[i + 1, k], much)
    bmesh.ops.recalc_face_normals(mesh, faces=mesh.faces)
    return mesh


def finer(cage, levels):
    """The smooth skin of a cage, each of its faces parted in four `levels` times. The cage stays."""
    data = bpy.data.meshes.new('cage')
    cage.to_mesh(data)
    thing = bpy.data.objects.new('cage', data)
    bpy.context.scene.collection.objects.link(thing)
    smooth = thing.modifiers.new('smooth', 'SUBSURF')
    smooth.levels = smooth.render_levels = levels
    smooth.use_limit_surface = True
    smooth.boundary_smooth = 'PRESERVE_CORNERS'
    bpy.context.view_layer.update()
    done = bmesh.new()
    done.from_mesh(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh())
    bpy.data.objects.remove(thing)
    bpy.data.meshes.remove(data)
    return done


def whole(half):
    """An outline drawn on the right half only, from the middle to the middle, made whole."""
    return list(half) + [(-p[0], *p[1:]) for p in reversed(half) if abs(p[0]) > 1e-6]


#: How things are drawn on a skin: which way one looks at it, and the two directions of the drawing.
VIEWS = {'side': (0, 1, 1, 2), 'left': (0, -1, 1, 2), 'front': (1, 1, 0, 2), 'back': (1, -1, 0, 2), 'top': (2, 1, 0, 1)}


#: The windows of a far shape, as the game paints them: where it finds this colour it lays no panes of its own.
FAR_PANE = '#4b5964'


class Skin:
    """A body's skin, to print on. What is drawn is drawn as it is seen from the 'side' (y, z),
    or from the 'left' alone, from the 'front' or the 'back' (x, z) or from the 'top' (x, y), and lands on the faces that
    look that way."""

    def __init__(self, cage, colour, levels=1):
        self.solid = paint(finer(cage, levels), colour)
        fine = finer(cage, 3)
        bmesh.ops.triangulate(fine, faces=fine.faces[:])
        fine.normal_update()
        fine.faces.ensure_lookup_table()
        self.tree = BVHTree.FromBMesh(fine)
        self.corners = [[(v.co.copy(), v.normal.copy()) for v in f.verts] for f in fine.faces]
        fine.free()

    def normal(self, at, within=0.06):
        """Which way the smooth skin faces nearest to a place, or None if it is not near it."""
        spot, _, index, _ = self.tree.find_nearest(at, within)
        if spot is None:
            return None
        (a, na), (b, nb), (c, nc) = self.corners[index]
        return barycentric_transform(spot, a, b, c, na, nb, nc).normalized()

    def depth(self, at):
        """How far a place is from the smooth skin."""
        return self.tree.find_nearest(at)[3]

    def region(self, outline, view, both=True, facing=0.3, steps=3, where=None):
        """Parts the skin along an outline, whose corners may have a radius, and hands back the
        faces inside it: on both sides of the car if `both`. `facing` is how squarely a face must
        look at whoever draws, from 0 to 1, and `where` can refuse faces by their middles."""
        axis, way, across, up = VIEWS[view]
        drawn = rounded(outline, steps)
        drawn = [p for i, p in enumerate(drawn) if math.dist(p, drawn[i - 1]) > 1e-4]
        found = []
        for sign in (1, -1) if both else (1,):
            line = drawn if across == 1 else [(sign * a, b) for a, b in drawn]
            look = way * (sign if view == 'side' else 1)
            found += self._inside(line, axis, look, across, up, facing, where)
        return found

    def corner(self, end, side, view='front', facing=0.42):
        """The faces of something that wraps round the corners of the nose (or, with `view` 'back', of the
        tail): its outline as seen from that end, and as seen from the side. Where the two meet,
        their upper and lower edges should run level at the same heights."""
        there = (lambda at: at.y > 0) if view == 'front' else (lambda at: at.y < 0)
        return list(dict.fromkeys(self.region(end, view, facing=facing) + self.region(side, 'side', facing=facing, where=there)))

    def glaze(self, m, band, view, panes, seal, colour, both=True, facing=0.35):
        """Windows: one dark `band` let in a little, with the panes of glass lying in it. The far
        shape has the band alone, in the colour glass has from there."""
        faces = self.region(band, view, both, facing)
        if m.far:
            return self.ink(faces, FAR_PANE)
        self.sink(faces, 0.007, seal, seal)
        for pane in panes:
            m.add('glass', tidy_flat(self.lift(self.region(pane, view, both, facing), 0.003, colour, thick=0.003), 3.0), 60)

    def _inside(self, line, axis, look, across, up, facing, where):
        solid = self.solid
        low = [min(p[k] for p in line) for k in (0, 1)]
        high = [max(p[k] for p in line) for k in (0, 1)]

        def spread(face):
            a, b = [v.co[across] for v in face.verts], [v.co[up] for v in face.verts]
            return min(a), max(a), min(b), max(b)

        # Nothing is printed inside the wheel arches.
        near, well = set(), ink(WELL)
        for face in solid.faces:
            if face.material_index == well or face.normal[axis] * look <= facing or (where and not where(face.calc_center_median())):
                continue
            a0, a1, b0, b1 = spread(face)
            if a1 > low[0] and a0 < high[0] and b1 > low[1] and b0 < high[1]:
                near.add(face)
        for i, end in enumerate(line):
            start = line[i - 1]
            along = Vector((end[0] - start[0], end[1] - start[1]))
            side = Vector((-along.y, along.x)).normalized()
            box = [min(start[0], end[0]), max(start[0], end[0]), min(start[1], end[1]), max(start[1], end[1])]
            split = []
            for face in near:
                a0, a1, b0, b1 = spread(face)
                if a1 < box[0] or a0 > box[1] or b1 < box[2] or b0 > box[3]:
                    continue
                off = [(v.co[across] - start[0]) * side.x + (v.co[up] - start[1]) * side.y for v in face.verts]
                if min(off) < -2e-4 and max(off) > 2e-4:
                    split.append(face)
            if not split:
                continue
            split.sort(key=lambda f: tuple(f.calc_center_median()))
            foot, normal = Vector((0, 0, 0)), Vector((0, 0, 0))
            foot[across], foot[up] = start
            normal[across], normal[up] = side
            geom = split + list(dict.fromkeys(e for f in split for e in f.edges)) + list(dict.fromkeys(v for f in split for v in f.verts))
            made = bmesh.ops.bisect_plane(solid, geom=geom, dist=1e-4, plane_co=foot, plane_no=normal)['geom']
            near.update(f for f in made if isinstance(f, bmesh.types.BMFace))
            near = {f for f in near if f.is_valid}
        inside = [f for f in near if _within(line, f.calc_center_median(), across, up)]
        return sorted(inside, key=lambda f: tuple(round(c, 5) for c in f.calc_center_median()))

    def ink(self, faces, colour):
        """Colours faces of the skin."""
        number = ink(colour)
        for face in faces:
            face.material_index = number
        return faces

    def print(self, outline, view, colour, **how):
        """Paints an outline on the skin."""
        return self.ink(self.region(outline, view, **how), colour)

    def seam(self, points, view, colour='#1c1f21', width=0.011, **how):
        """A dark line between two panels."""
        return self.print(stroke(points, width), view, colour, **how)

    def sink(self, faces, depth, floor, wall):
        """Lets faces into the body by `depth`, with the walls that leaves."""
        solid = self.solid
        made = bmesh.ops.extrude_face_region(solid, geom=faces)['geom']
        floors = [f for f in made if isinstance(f, bmesh.types.BMFace)]
        old = [f for f in faces if f.is_valid]
        if old:
            bmesh.ops.delete(solid, geom=old, context='FACES')
        loose = [e for e in solid.edges if not e.link_faces]
        if loose:
            bmesh.ops.delete(solid, geom=loose, context='EDGES')
        spots = {v for f in floors for v in f.verts}
        ways = {v: self.normal(v.co) or v.normal for v in spots}
        for vert, way in ways.items():
            vert.co -= way * depth
        inner = set(floors)
        for vert in spots:
            for face in vert.link_faces:
                if face not in inner:
                    face.material_index = ink(wall)
        self.ink(floors, floor)
        # Blender hands the pieces of this back in another order every time.
        in_order(solid)
        solid.normal_update()

    def lift(self, faces, proud, colour=None, thick=0.008, bevel=0.0):
        """A thin solid of its own lying on faces of the skin and standing `proud` of them: a lamp's
        glass, a badge, a trim. It keeps their colours unless given one. With `bevel` its upper
        edge is drawn in by that much, and the skin under it takes its colour, not to show there."""
        if colour:
            self.ink(faces, colour)
        made = bmesh.new()
        tops, feet = {}, {}
        count = {}
        for face in faces:
            for edge in face.edges:
                count[edge] = count.get(edge, 0) + 1
        inward = {}
        if bevel:
            for face in faces:
                for edge in face.edges:
                    if count[edge] == 1:
                        a, b = edge.verts
                        way = face.normal.cross(b.co - a.co).normalized()
                        if way.dot(face.calc_center_median() - a.co) < 0:
                            way = -way
                        for v in edge.verts:
                            inward[v] = inward.get(v, Vector()) + way
        for face in faces:
            for v in face.verts:
                if v not in tops:
                    way = self.normal(v.co) or v.normal
                    by = inward[v].normalized() * bevel if v in inward else Vector()
                    tops[v] = made.verts.new(v.co + way * proud + by)
                    feet[v] = made.verts.new(v.co - way * thick)
        for face in faces:
            number = ink(colour) if colour else face.material_index
            made.faces.new([tops[v] for v in face.verts]).material_index = number
            made.faces.new([feet[v] for v in reversed(face.verts)]).material_index = number
            for loop in face.loops:
                if count[loop.edge] == 1:
                    a, b = loop.vert, loop.link_loop_next.vert
                    made.faces.new([feet[a], feet[b], tops[b], tops[a]]).material_index = number
        # Where two of the faces met at one corner only, the walls are parted there.
        pinched = [v for v in made.verts if not v.is_manifold]
        for vert in pinched:
            bmesh.utils.vert_separate(vert, [e for e in vert.link_edges if not e.is_manifold])
        made.normal_update()
        return without_slivers(made)


def in_order(solid):
    """Makes a solid anew with its corners and faces in an order that depends only on where they are."""
    made = bmesh.new()
    corners = sorted(solid.verts, key=lambda v: (tuple(v.co), sorted(tuple(e.other_vert(v).co) for e in v.link_edges)))
    rank = {vert: n for n, vert in enumerate(corners)}
    new = [made.verts.new(vert.co) for vert in corners]
    rows = []
    for face in solid.faces:
        ring = [rank[vert] for vert in face.verts]
        first = ring.index(min(ring))
        rows.append((ring[first:] + ring[:first], face.material_index))
    for ring, colour in sorted(rows):
        made.faces.new([new[n] for n in ring]).material_index = colour
    data = bpy.data.meshes.new('in order')
    made.to_mesh(data)
    made.free()
    solid.clear()
    solid.from_mesh(data)
    bpy.data.meshes.remove(data)


def without_slivers(solid, least=4e-7):
    """The same solid without the pieces that enclose next to nothing (six times their volume under
    `least`), which cutting and drawing in leave behind."""
    seen, bad = set(), []
    for first in solid.faces[:]:
        if first in seen:
            continue
        seen.add(first)
        piece, volume = [first], 0.0
        for face in piece:
            corners = [v.co for v in face.verts]
            volume += sum(corners[0].dot(corners[i].cross(corners[i + 1])) for i in range(1, len(corners) - 1))
            for edge in face.edges:
                for other in edge.link_faces:
                    if other not in seen:
                        seen.add(other)
                        piece.append(other)
        if volume < least:
            bad += piece
    if bad:
        bmesh.ops.delete(solid, geom=bad, context='FACES')
    return solid


def _within(line, at, across, up):
    a, b = at[across], at[up]
    inside = False
    for i, (a1, b1) in enumerate(line):
        a0, b0 = line[i - 1]
        if (b0 > b) != (b1 > b) and a < (a1 - a0) * (b - b0) / (b1 - b0) + a0:
            inside = not inside
    return inside


def tidy_flat(solid, flat=2.0):
    """Joins faces of one colour that lie as good as flat with each other: their light comes from the smooth
    skin, so it does not show."""
    solid.normal_update()
    bmesh.ops.dissolve_limit(solid, angle_limit=math.radians(flat), use_dissolve_boundaries=False, verts=solid.verts[:], edges=solid.edges[:], delimit={'MATERIAL'})
    return solid


def thinned(solid, triangles):
    """The same solid drawn with about so many triangles, for the far shape."""
    bmesh.ops.triangulate(solid, faces=solid.faces[:])
    data = bpy.data.meshes.new('thin')
    solid.to_mesh(data)
    thing = bpy.data.objects.new('thin', data)
    bpy.context.scene.collection.objects.link(thing)
    thin = thing.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1.0, triangles / len(data.polygons))
    result = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    solid.clear()
    solid.from_mesh(result)
    bpy.data.objects.remove(thing)
    bpy.data.meshes.remove(data)
    bpy.data.meshes.remove(result)
    return solid
