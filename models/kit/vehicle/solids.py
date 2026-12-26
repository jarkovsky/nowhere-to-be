"""The solids a vehicle is put together from, and the ways of shaping them: a solid is made from
an outline (pushed through, turned on a lathe or swept along a line), its edges are rounded, it
is sliced where it has to bend, bent by plain arithmetic on its corners, and cut with other
solids. Everything is in metres, Z up, the front of the vehicle towards +Y, its right towards +X.
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

__all__ = [
    'ABOVE', 'FRONT', 'PALETTE', 'SIDE', 'arch', 'bar', 'bend', 'box', 'closed', 'copy', 'crisp',
    'cut', 'ease', 'grid', 'ink', 'join', 'lathe', 'line', 'middle', 'mirrored', 'move', 'paint',
    'pipe', 'placed', 'prism', 'rounded', 'runs', 'settled', 'shape', 'shrink', 'slice_at', 'soften',
    'step', 'sweep', 'tidy', 'triangles', 'turn',
]

# Every face carries the number of its colour in this list until the model is written.
PALETTE = []

# How an outline drawn on paper lies in the vehicle: across, up and through.
SIDE = (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0)))
FRONT = (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))
ABOVE = (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))


def ink(colour):
    """The number of a colour given as '#rrggbb'."""
    if colour not in PALETTE:
        PALETTE.append(colour)
    return PALETTE.index(colour)


def paint(solid, colour, where=None):
    """Colours a solid's faces: all of them, or those whose middle `where` accepts."""
    number = ink(colour)
    for face in solid.faces:
        if where is None or where(face.calc_center_median()):
            face.material_index = number
    return solid


def closed(solid, colour=None):
    """Turns a freshly made solid's faces outwards and colours it."""
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    if colour is not None:
        paint(solid, colour)
    return solid


# Outlines.


def rounded(points, steps=4, loop=True):
    """An outline with its corners rounded. Each point is (a, b) or (a, b, radius); `steps` is how
    many pieces a right-angled corner is made of."""
    out = []
    count = len(points)
    for i, point in enumerate(points):
        here = Vector(point[:2])
        ends = not loop and i in (0, count - 1)
        if len(point) < 3 or not point[2] or ends:
            out.append(tuple(here))
            continue
        before = Vector(points[i - 1][:2]) - here
        after = Vector(points[(i + 1) % count][:2]) - here
        angle = before.angle(after)
        if angle < 1e-3 or math.pi - angle < 1e-3:
            out.append(tuple(here))
            continue
        reach = min(point[2] / math.tan(angle / 2), 0.49 * before.length, 0.49 * after.length)
        radius = reach * math.tan(angle / 2)
        start, end = here + before.normalized() * reach, here + after.normalized() * reach
        centre = here + (before.normalized() + after.normalized()).normalized() * (radius / math.sin(angle / 2))
        a0 = math.atan2(start.y - centre.y, start.x - centre.x)
        a1 = math.atan2(end.y - centre.y, end.x - centre.x)
        sweep = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        pieces = max(1, round(steps * (math.pi - angle) / (math.pi / 2)))
        for k in range(pieces + 1):
            a = a0 + sweep * k / pieces
            out.append((centre.x + radius * math.cos(a), centre.y + radius * math.sin(a)))
    return out


def arch(middle, axle, half, rise, power=2.6, steps=12, foot=0.0):
    """The opening of a wheel arch seen from the side: half an oval squared off by `power`, `half`
    wide either side of the wheel's `middle` and `rise` above its `axle`, with legs down to `foot`."""
    points = [(middle + half, foot)]
    for i in range(steps + 1):
        a = math.pi * i / steps
        c, s = math.cos(a), math.sin(a)
        points.append(
            (
                middle + math.copysign(abs(c) ** (2 / power), c) * half,
                axle + abs(s) ** (2 / power) * rise,
            )
        )
    points.append((middle - half, foot))
    return points


def ease(*knots):
    """A function through (at, value) knots, level at each knot and smooth between them."""

    def value(t):
        if t <= knots[0][0]:
            return knots[0][1]
        for (t0, v0), (t1, v1) in zip(knots, knots[1:]):
            if t <= t1:
                k = (t - t0) / (t1 - t0)
                return v0 + (v1 - v0) * k * k * (3 - 2 * k)
        return knots[-1][1]

    return value


def line(*knots):
    """A function through (at, value) knots with straight runs between them."""

    def value(t):
        if t <= knots[0][0]:
            return knots[0][1]
        for (t0, v0), (t1, v1) in zip(knots, knots[1:]):
            if t <= t1:
                return v0 + (v1 - v0) * (t - t0) / (t1 - t0)
        return knots[-1][1]

    return value


def step(low, high, t):
    """0 below `low`, 1 above `high`, smooth between."""
    k = min(1.0, max(0.0, (t - low) / (high - low)))
    return k * k * (3 - 2 * k)


# Solids.


def prism(outline, low, high, colour, frame=SIDE, origin=(0, 0, 0)):
    """An outline pushed through from `low` to `high` along the third direction of `frame`."""
    across, up, through = frame
    origin = Vector(origin)
    outline = [p for i, p in enumerate(outline) if (Vector(p) - Vector(outline[i - 1])).length > 1e-6]
    solid = bmesh.new()
    rings = [[solid.verts.new(origin + across * a + up * b + through * d) for a, b in outline] for d in (low, high)]
    solid.faces.new(rings[0])
    solid.faces.new(rings[1])
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        solid.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    return closed(solid, colour)


def box(size, at, colour):
    """A box of `size` (x, y, z) with its middle `at`."""
    solid = bmesh.new()
    bmesh.ops.create_cube(solid, size=1)
    for v in solid.verts:
        v.co = Vector((v.co.x * size[0] + at[0], v.co.y * size[1] + at[1], v.co.z * size[2] + at[2]))
    return closed(solid, colour)


def bar(start, end, width, height, colour, up=(0, 0, 1)):
    """A straight bar of `width` by `height` from one point to another."""
    start, end = Vector(start), Vector(end)
    along = (end - start).normalized()
    side = along.cross(Vector(up))
    side = side.normalized() if side.length > 1e-6 else along.orthogonal().normalized()
    lift = side.cross(along).normalized()
    solid = bmesh.new()
    rings = []
    for at in (start, end):
        rings.append(
            [
                solid.verts.new(at + side * (sx * width / 2) + lift * (sz * height / 2))
                for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))
            ]
        )
    solid.faces.new(rings[0])
    solid.faces.new(rings[1])
    for i in range(4):
        j = (i + 1) % 4
        solid.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
    return closed(solid, colour)


def lathe(profile, segments, colour, axis=0, turn=0.0):
    """A profile of (radius, along) points turned round an axis through the origin. The profile is a
    closed loop, or starts and ends on the axis."""
    solid = bmesh.new()
    others = [i for i in range(3) if i != axis]

    def place(radius, along, k):
        a = turn + 2 * math.pi * k / segments
        co = [0.0, 0.0, 0.0]
        co[axis] = along
        co[others[0]] = radius * math.cos(a)
        co[others[1]] = radius * math.sin(a)
        return solid.verts.new(co)

    rings = []
    for radius, along in profile:
        if radius < 1e-6:
            rings.append([place(0, along, 0)])
        else:
            rings.append([place(radius, along, k) for k in range(segments)])
    pairs = list(zip(rings, rings[1:]))
    if len(rings[0]) > 1 or len(rings[-1]) > 1:
        pairs.append((rings[-1], rings[0]))
    for a, b in pairs:
        for k in range(segments):
            n = (k + 1) % segments
            corners = []
            for v in (a[k % len(a)], a[n % len(a)], b[n % len(b)], b[k % len(b)]):
                if v not in corners:
                    corners.append(v)
            if len(corners) >= 3:
                solid.faces.new(corners)
    return closed(solid, colour)


def pipe(points, radius, colour, sides=8, loop=False, turn=0.0):
    """A round tube along a line of points, mitred at its bends and capped at its ends. `turn`
    (radians) turns its section about the line: a tube of four sides lying along the vehicle,
    across it or upright has flat faces, and stands on its corner with a turn of pi / 4."""
    points = [Vector(p) for p in points]
    count = len(points)
    solid = bmesh.new()
    rings = []
    reference = None
    for i, at in enumerate(points):
        before = points[i - 1] if (i or loop) else None
        after = points[(i + 1) % count] if (i < count - 1 or loop) else None
        into = (at - before).normalized() if before is not None else None
        out = (after - at).normalized() if after is not None else None
        along = ((into if into is not None else out) + (out if out is not None else into)).normalized()
        if reference is None:
            reference = along.orthogonal().normalized()
        reference = (reference - along * reference.dot(along)).normalized()
        other = along.cross(reference)
        # A mitre is wider across the bend than the tube is.
        stretch = 1.0
        bend = None
        if into is not None and out is not None and into.dot(out) < 0.9999:
            bend = (out - into).normalized()
            stretch = 1 / max(0.3, math.sqrt((1 + into.dot(out)) / 2))
        ring = []
        for k in range(sides):
            a = turn + 2 * math.pi * k / sides
            offset = reference * math.cos(a) * radius + other * math.sin(a) * radius
            if bend is not None:
                offset += bend * offset.dot(bend) * (stretch - 1)
            ring.append(solid.verts.new(at + offset))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if loop else [])
    for a, b in pairs:
        for k in range(sides):
            n = (k + 1) % sides
            solid.faces.new((a[k], a[n], b[n], b[k]))
    if not loop:
        solid.faces.new(rings[0])
        solid.faces.new(rings[-1])
    return closed(solid, colour)


def sweep(rings, colour, loop=False):
    """A solid through a row of rings (each the same number of places), capped at its two ends."""
    solid = bmesh.new()
    made = [[solid.verts.new(at) for at in ring] for ring in rings]
    count = len(made[0])
    for a, b in list(zip(made, made[1:])) + ([(made[-1], made[0])] if loop else []):
        for k in range(count):
            n = (k + 1) % count
            solid.faces.new((a[k], a[n], b[n], b[k]))
    if not loop:
        solid.faces.new(made[0])
        solid.faces.new(made[-1])
    return closed(solid, colour)


def placed(points, frame=SIDE, origin=(0, 0, 0), depth=0.0):
    """Points of an outline as places in the vehicle."""
    across, up, through = frame
    return [Vector(origin) + across * a + up * b + through * depth for a, b in points]


# Shaping.


def slice_at(solid, axis, positions, where=None):
    """Cuts a solid's faces along planes across an axis, so that it can bend there or take another
    colour from there on: all its faces, or those `where` accepts."""
    normal = Vector([1.0 if i == axis else 0.0 for i in range(3)])
    for position in positions:
        if where:
            faces = [face for face in solid.faces if where(face)]
            # Each edge and corner once, in the order the faces give them, so that two builds agree.
            edges = list(dict.fromkeys(e for face in faces for e in face.edges))
            geom = faces + edges + list(dict.fromkeys(v for face in faces for v in face.verts))
        else:
            geom = solid.verts[:] + solid.edges[:] + solid.faces[:]
        bmesh.ops.bisect_plane(solid, geom=geom, dist=2e-4, plane_co=normal * position, plane_no=normal)
    return solid


def grid(solid, pitch, axes=(1, 2), where=None):
    """Slices a solid evenly, about `pitch` apart, along each of `axes`: all its faces, or those
    `where` accepts."""
    for axis in axes:
        low = min(v.co[axis] for v in solid.verts)
        high = max(v.co[axis] for v in solid.verts)
        cells = max(1, round((high - low) / pitch))
        slice_at(solid, axis, [low + (high - low) * k / cells for k in range(1, cells)], where)
    return solid


def bend(solid, move):
    """Moves every corner of a solid: `move(x, y, z)` gives its new place."""
    for v in solid.verts:
        v.co = Vector(move(*v.co))
    return solid


def _takes(function):
    """How many things a shaping function is given."""
    return function.__code__.co_argcount


def shape(solid, half, plan=None, lean=None, crown=None, bow=None, span=None, swell=None):
    """Shapes a solid that was pushed through from -half to +half across the vehicle.
    `plan(y)` is its half width along its length; `lean(z)` or `lean(y, z)` how far its sides
    stand in at each height; `swell(y, z)` how far they stand out again, as wings do over the
    wheels (see body.wings); `crown(y)` how far its top rises along the middle, falling away to
    nothing at the sides, or `crown(u, y)` the rise at each place across; and `bow(u, y, z)` how
    far a place is pushed ahead, for a rounded nose or tail. `u` is -1 at the left side and 1 at
    the right. The crown fades to nothing at the solid's foot: `span` is the height of the foot
    and of the top, if they are not the solid's own."""
    low, high = span or (min(v.co.z for v in solid.verts), max(v.co.z for v in solid.verts))
    for v in solid.verts:
        x, y, z = v.co
        u = x / half
        width = plan(y) if plan else half
        if lean:
            width -= lean(y, z) if _takes(lean) == 2 else lean(z)
        if swell:
            width += swell(y, z)
        if crown:
            rise = crown(u, y) if _takes(crown) == 2 else crown(y) * (1 - u * u)
            z += rise * step(low, high, z)
        if bow:
            y += bow(u, y, z)
        v.co = Vector((u * width, y, z))
    return solid


def tidy(solid, flat=0.4):
    """Joins faces of one colour that lie flat with each other (within `flat` degrees), so that
    slices made for bending leave nothing behind where the solid did not bend."""
    # Whoever bent it moved its corners only: which way its faces look is worked out again first.
    solid.normal_update()
    bmesh.ops.dissolve_limit(
        solid,
        angle_limit=math.radians(flat),
        use_dissolve_boundaries=False,
        verts=solid.verts[:],
        edges=solid.edges[:],
        delimit={'MATERIAL'},
    )
    return solid


def soften(solid, width, segments=2, sharper=30, where=None, profile=0.5):
    """Rounds a solid's edges that are sharper than `sharper` degrees (those `where` accepts)."""
    edges = [
        e
        for e in solid.edges
        if e.is_manifold and e.calc_face_angle(0) > math.radians(sharper) and (where is None or where(e))
    ]
    if edges:
        # The new faces take the colour of the face beside the edge they replace.
        colours = {}
        for e in edges:
            for v in e.verts:
                colours[v.co.copy().freeze()] = e.link_faces[0].material_index
        made = bmesh.ops.bevel(
            solid,
            geom=edges,
            offset=width,
            offset_type='OFFSET',
            segments=segments,
            profile=profile,
            affect='EDGES',
            clamp_overlap=True,
        )
        usual = max(set(colours.values()), key=list(colours.values()).count)
        for face in made['faces']:
            face.material_index = usual
    return solid


def middle(edge):
    return (edge.verts[0].co + edge.verts[1].co) / 2


def runs(edge, axis, within=0.3):
    """Whether an edge runs along an axis (0 across, 1 along, 2 upright), to within a slope."""
    way = (edge.verts[1].co - edge.verts[0].co).normalized()
    return abs(way[axis]) > 1 - within


def shrink(solid, distance):
    """Moves a solid's whole surface inwards by `distance`."""
    solid.normal_update()
    moves = [(v, v.normal * (distance * v.calc_shell_factor())) for v in solid.verts]
    for v, by in moves:
        v.co -= by
    return solid


def move(solid, by):
    bmesh.ops.translate(solid, verts=solid.verts[:], vec=Vector(by))
    return solid


def turn(solid, axis, angle, about=(0, 0, 0)):
    """Turns a solid by `angle` degrees round an axis ('X', 'Y' or 'Z') through `about`."""
    bmesh.ops.rotate(
        solid, verts=solid.verts[:], cent=Vector(about), matrix=Matrix.Rotation(math.radians(angle), 3, axis)
    )
    return solid


def copy(solid):
    return solid.copy()


def join(solid, *others):
    """Puts other solids into one, as they are (they stay separate shells); the others are used up."""
    for other in others:
        data = bpy.data.meshes.new('join')
        other.to_mesh(data)
        other.free()
        solid.from_mesh(data)
        bpy.data.meshes.remove(data)
    return solid


def mirrored(solid):
    """A solid and its mirror image on the other side of the vehicle, as one."""
    twin = solid.copy()
    for v in twin.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(twin, faces=twin.faces[:])
    return join(solid, twin)


def _object(solid, name):
    data = bpy.data.meshes.new(name)
    solid.to_mesh(data)
    # A cut keeps each face's colour number only if the meshes have that many material slots.
    for number in range(len(PALETTE)):
        label = 'ink %d' % number
        data.materials.append(bpy.data.materials.get(label) or bpy.data.materials.new(label))
    made = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(made)
    return made


def cut(solid, cutter, colour=None, operation='DIFFERENCE'):
    """Cuts `cutter` out of a solid (or joins or intersects them, by `operation`). The faces the cut
    leaves keep the cutter's colour, or take `colour`. The cutter is used up."""
    if colour is not None:
        paint(cutter, colour)
    target, tool = _object(solid, 'target'), _object(cutter, 'tool')
    cutter.free()
    modifier = target.modifiers.new('cut', 'BOOLEAN')
    modifier.operation = operation
    modifier.solver = 'EXACT'
    modifier.material_mode = 'INDEX'
    modifier.object = tool
    # On a body with much printed on it the solver now and then gives up and hands back a scrap;
    # its slower, more careful ways are for those.
    for careful in (None, 'use_hole_tolerant', 'use_self'):
        if careful:
            setattr(modifier, careful, True)
        result = bpy.data.meshes.new_from_object(target.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        if len(result.polygons) > len(target.data.polygons) / 4 or operation == 'INTERSECT':
            break
        bpy.data.meshes.remove(result)
    else:
        raise ValueError('a cut left next to nothing')
    solid.clear()
    solid.from_mesh(result)
    for made in (target, tool):
        data = made.data
        bpy.data.objects.remove(made)
        bpy.data.meshes.remove(data)
    bpy.data.meshes.remove(result)
    bmesh.ops.remove_doubles(solid, verts=solid.verts[:], dist=2e-5)
    # Now and then Blender's cut drops a sliver of a long thin face (the rounded edge of a sill,
    # where an arch crosses it). What that leaves is a hole with edges all round it, and it is
    # closed again here, in the colour of a face beside it.
    gaps = [e for e in solid.edges if e.is_boundary]
    if gaps:
        for face in bmesh.ops.holes_fill(solid, edges=gaps, sides=0)['faces'] + _bridged(solid):
            beside = [other for e in face.edges for other in e.link_faces if other is not face]
            if beside:
                face.material_index = beside[0].material_index
        bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return settled(solid)


def _bridged(solid):
    """Closes the holes that Blender will not fill, slivers that all but fold over themselves, each
    with one face round its edge."""
    ahead = {loop.link_loop_next.vert: loop.vert for e in solid.edges if e.is_boundary for loop in e.link_loops}
    made = []
    while ahead:
        ring = [next(iter(ahead))]
        while ring[-1] in ahead:
            ring.append(ahead.pop(ring[-1]))
        if len(ring) > 3 and ring[-1] == ring[0]:
            made.append(solid.faces.new(ring[:-1]))
    return made


def settled(solid):
    """Puts a solid's corners on a grid of a hundredth of a millimetre, and its corners and faces
    in an order that depends on nothing but where they are. Blender does not hand a cut back
    quite the same from one run to the next, and what is done to the solid afterwards (joining
    flat faces, baking the shade) would then come out a little differently in every build."""

    def place(vert):
        return (round(vert.co.x, 5), round(vert.co.y, 5), round(vert.co.z, 5))

    for vert in solid.verts:
        vert.co = place(vert)
    bmesh.ops.remove_doubles(solid, verts=solid.verts[:], dist=1e-6)
    made = bmesh.new()
    new = {vert: made.verts.new(vert.co) for vert in sorted(solid.verts, key=place)}
    rows = []
    for face in solid.faces:
        places = [place(vert) for vert in face.verts]
        first = places.index(min(places))
        rows.append((places[first:] + places[:first], face, first))
    for _, face, first in sorted(rows, key=lambda row: row[0]):
        corners = [new[vert] for vert in face.verts]
        # Two faces back to back on the same corners are a fold of no thickness, and neither is kept.
        folded = made.faces.get(corners)
        if folded:
            made.faces.remove(folded)
            continue
        made.faces.new(corners[first:] + corners[:first]).material_index = face.material_index
    data = bpy.data.meshes.new('settled')
    made.to_mesh(data)
    made.free()
    solid.clear()
    solid.from_mesh(data)
    bpy.data.meshes.remove(data)
    return solid


def crisp(solid, sharper=40):
    """Marks which of a solid's edges shade as creases: those sharper than `sharper` degrees."""
    limit = math.radians(sharper)
    for e in solid.edges:
        e.smooth = not (e.is_manifold and e.calc_face_angle(0) > limit)
    return solid


def triangles(solid):
    return sum(len(face.verts) - 2 for face in solid.faces)
