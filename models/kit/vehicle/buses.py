"""Buses and coaches whose bodies are smooth skins (see .skin): the cage from a few curves of the
height, windows in rubber seals, doors that fold, the bright lips of wheel arches, a gutter, and
wheels with holes round their rims, twinned behind. And racing cars, whose bodies and cabins are one
smooth skin: their cages, thin painted pieces that lie on the skin, scoops, fins and spoked wheels.
"""
import math

import bmesh
from mathutils import Matrix, Vector

from .body import arch, arches
from .fittings import flip
from .skin import Skin, finer, shell, tidy_flat
from .solids import ink, join, lathe, mirrored, move, soften, sweep, turn
from .wheel import facing_left

SEAL, PANE, SEAM, METAL = '#191d1f', '#22323a', '#2b2f31', '#b9bdb9'
TYRE, WELL = '#2a2e30', '#1c1f21'


def coach_cage(heights, front, bow, half, back, stern, front_row, side_row, back_row, lid, foot=None, folds=(), narrow=None):
    """The cage of a bus. At each of the `heights`: how far forward the middle of its face is, how far
    its front corners stand behind that (`bow`), its half width, where the middle of its back is and
    how far its back corners stand ahead of that (`stern`), each a function of the height. `front_row` and
    `back_row` are the columns across the two ends as (share of the half width, share of the bow or stern),
    from the middle out and from the corner in; `side_row` the columns between them, as shares of the
    way from the one corner to the other. `foot(x, y, z)` may lift a place of the lowest belts, `narrow(y, z)` draws the side in.
    `lid(x, y, s, u)` is the roof."""
    belts = []
    for z in heights:
        nose, out, wide, tail, deep = front(z), bow(z), half(z), back(z), stern(z)
        belt = [(wide * a, nose - out * b, z) for a, b in front_row]
        start, end = nose - out, tail + deep
        belt += [(wide, start + (end - start) * t, z) for t in side_row]
        belt += [(wide * a, tail + deep * b, z) for a, b in back_row]
        if narrow:
            belt = [(x * narrow(y, w), y, w) for x, y, w in belt]
        if foot:
            belt = [(x, y, foot(x, y, w)) for x, y, w in belt]
        belts.append(belt)
    return shell(belts, len(front_row) - 1, len(back_row) - 1, lid, sharp=folds)


def oval_row(shares, power=2.2):
    """Columns across a rounded end for `coach_cage`: at each share of the half width, the share of the
    bow a smooth oval corner has fallen back by there."""
    return [(s, 1 - (1 - s**power) ** (1 / power)) for s in shares]


def ahead(body, x, z, way=1):
    """How far forward (or, with `way` -1, back) the skin reaches at a place seen from that end."""
    return body.tree.ray_cast(Vector((x, way * 9, z)), Vector((0, -way, 0)))[0].y


def flank(body, y, z):
    """How far out the skin reaches at a place seen from the side."""
    return body.tree.ray_cast(Vector((4, y, z)), Vector((-1, 0, 0)))[0].x


def above(body, x, y):
    """How high the skin is at a place seen from above."""
    return body.tree.ray_cast(Vector((x, y, 9)), Vector((0, 0, -1)))[0].z


def chip(m, part, solid, casts=False):
    """Adds a piece too small to show its edges: it shades as one round thing, which takes a third of the corners."""
    m.add(part, solid, 180, casts=casts)


def pane(y0, y1, z0, z1, r=0.08):
    """An upright window with round corners, between two places along and two heights."""
    return [(y0, z0, r), (y1, z0, r), (y1, z1, r), (y0, z1, r)]


def inset(outline, by):
    """An outline drawn in by about `by`, about its own middle."""
    middle = [(min(p[k] for p in outline) + max(p[k] for p in outline)) / 2 for k in (0, 1)]
    half = [(max(p[k] for p in outline) - min(p[k] for p in outline)) / 2 for k in (0, 1)]
    return [tuple(middle[k] + (p[k] - middle[k]) * (1 - by / half[k]) for k in (0, 1)) + tuple(max(0.0, r - by) for r in p[2:]) for p in outline]


def sheet(body, faces, proud, colour, flat=4.0, deep=0.02):
    """A thin piece lying on faces of the skin, `proud` of them, with as few faces as may be: its
    outside, joined where it is as good as flat, and under it a blunt point sunk in the body, which closes it."""
    solid = bmesh.new()
    spots = {}
    for face in faces:
        for v in face.verts:
            if v not in spots:
                spots[v] = solid.verts.new(v.co + (body.normal(v.co) or v.normal) * proud)
        solid.faces.new([spots[v] for v in face.verts]).material_index = ink(colour)
    solid.normal_update()
    bmesh.ops.dissolve_limit(solid, angle_limit=math.radians(flat), use_dissolve_boundaries=False, verts=solid.verts[:], edges=solid.edges[:])
    straight = [v for v in solid.verts if len(v.link_edges) == 2 and (v.link_edges[0].other_vert(v).co - v.co).angle(v.co - v.link_edges[1].other_vert(v).co) < math.radians(2.5)]
    bmesh.ops.dissolve_verts(solid, verts=straight)
    solid.normal_update()
    # A piece in two halves gets a point for each.
    left = set(solid.faces)
    while left:
        first = min(left, key=lambda f: tuple(round(c, 4) for c in f.calc_center_median()))
        piece, queue = {first}, [first]
        while queue:
            for edge in queue.pop().edges:
                for other in edge.link_faces:
                    if other not in piece:
                        piece.add(other)
                        queue.append(other)
        left -= piece
        area = sum(f.calc_area() for f in piece)
        middle = sum((f.calc_center_median() * f.calc_area() for f in piece), Vector()) / area
        way = sum((f.normal * f.calc_area() for f in piece), Vector()).normalized()
        point = solid.verts.new(middle - way * (proud + deep))
        for edge in [e for f in piece for e in f.edges if len(e.link_faces) == 1]:
            loop = edge.link_loops[0]
            solid.faces.new((loop.link_loop_next.vert, loop.vert, point)).material_index = ink(colour)
    solid.normal_update()
    return solid


def windows(m, body, outlines, view='side', both=True, rim=0.022, seal=SEAL, colour=PANE, facing=0.35, flat=4.0, steps=2, panes=None, where=None, sunk=0.0, proud=0.008):
    """Windows on the skin: each a rubber seal `rim` broad with one flat pane of glass in it (or the
    `panes` given), let in by `sunk` if there is triangles to spare for that. The far shape has the openings alone, in the colour
    glass has from there."""
    for outline in outlines:
        faces = body.region(outline, view, both, facing, 1 if m.far else steps, where)
        if m.far:
            body.ink(faces, '#4b5964')
            continue
        if sunk:
            body.sink(faces, sunk, seal, seal)
        else:
            body.ink(faces, seal)
        for glass in panes or [inset(outline, rim)]:
            m.add('glass', sheet(body, body.region(glass, view, both, facing, steps, where), proud, colour, flat, sunk + 0.02), 60, casts=False)


def belt_print(body, low, high, colour):
    """A band of one colour all the way round the body."""
    for view in ('side', 'front', 'back'):
        body.print([(-9, low), (9, low), (9, high), (-9, high)], view, colour, both=view == 'side', facing=0.05)


def lines(body, strokes, view='side', both=True, width=0.012, colour=SEAM, facing=0.3):
    for points in strokes:
        body.seam(points, view, colour, width, both=both, facing=facing)


def laid(m, body, strokes, view='side', both=True, width=0.014, proud=0.004, colour=SEAM, off=0.005, part='trim'):
    """Lines that lie on the skin as thin ridges of their own, which follow it as closely as they must: a
    gap between two panels, a moulding. They cut nothing, so they take a fraction of the corners `lines` takes."""
    way = -1 if view in ('left', 'back') else 1

    def spot(a, b):
        if view in ('side', 'left'):
            return Vector((way * flank(body, a, b), a, b))
        if view == 'top':
            return Vector((a, b, above(body, a, b)))
        return Vector((a, ahead(body, a, b, way), b))

    def between(p, q, left=5):
        half = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        if not left or (spot(*half) - (spot(*p) + spot(*q)) / 2).length < off:
            return []
        return [*between(p, half, left - 1), half, *between(half, q, left - 1)]

    for stroke in strokes:
        path = [stroke[0]]
        for p, q in zip(stroke, stroke[1:]):
            path += [*between(p, q), q]
        spots = [spot(*p) for p in path]
        rings = []
        for i, at in enumerate(spots):
            along = (spots[min(i + 1, len(spots) - 1)] - spots[max(i - 1, 0)]).normalized()
            out = body.normal(at) or Vector((way, 0, 0))
            across = along.cross(out).normalized() * (width / 2)
            rings.append([at + across - out * 0.006, at + out * proud, at - across - out * 0.006])
        solid = sweep(rings, colour)
        bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
        chip(m, part, mirrored(solid) if both and view in ('side', 'top') else solid)


def lips(m, body, axles, radius, half, rise, power, colour, wide=0.035, proud=0.014, steps=10, foot=0.3):
    """The lip round each wheel arch: a flat band that follows the opening and the side."""
    for axle in axles:
        inner = arch(axle, radius, half - 0.006, rise - 0.006, power, steps, foot)
        outer = arch(axle, radius, half + wide, rise + wide, power, steps, foot)
        rings = []
        for (y0, z0), (y1, z1) in zip(inner, outer):
            x = flank(body, y1, max(z1, foot + 0.15))
            rings.append([Vector((x - 0.03, y0, z0)), Vector((x + proud, y0, z0)), *([Vector((x + proud * 0.8, y1 + (y0 - y1) * 0.25, z1 + (z0 - z1) * 0.25))] if wide > 0.05 else []), Vector((x - 0.006, y1, z1))])
        m.add('trim', mirrored(sweep(rings, colour)), 50, casts=False)


def openings(m, body, axles, radius, half, rise, power, inner=0.62, steps=10):
    arches([body.solid], [(axle, radius) for axle in axles], half=half, rise=rise, power=power, inner=inner, steps=steps, far=m.far)


def round_the_end(body, z, half, end, count=5, way=1, back=1.0):
    """Points of the skin at height `z` from the middle of an end round its corner to `end` along the
    side, with the way each faces: what a bumper follows."""
    spots = [Vector((half * k / count, ahead(body, half * k / count, z, way), 0)) for k in range(count + 1)]
    corner = flank(body, end, z)
    y = spots[-1].y
    spots += [Vector((corner - (corner - half) * 0.28, y + (end - y) * 0.30, 0)), Vector((corner, y + (end - y) * 0.68, 0)), Vector((corner, end, 0))]
    row = []
    for i, p in enumerate(spots):
        a, b = spots[max(0, i - 1)], spots[min(len(spots) - 1, i + 1)]
        along = (b - a).normalized()
        out = Vector((-along.y * way, along.x * way, 0))
        if i == 0:
            out = Vector((0, way, 0))
        row.append((p.x, p.y, out.x, out.y))
    return row


def blade(row, low, high, colour, deep=0.10, inside=0.05, section=None):
    """A bumper along `row` (see `round_the_end`), from `low` to `high`, standing `deep` out of it."""
    section = section or [(-inside, 0.0), (deep * 0.86, 0.0), (deep, 0.12), (deep, 0.88), (deep * 0.86, 1.0), (-inside, 1.0)]
    whole = [(-x, y, -a, b) for x, y, a, b in reversed(row) if x > 1e-6] + list(row)
    solid = sweep([[Vector((x + a * out, y + b * out, low + (high - low) * up)) for out, up in section] for x, y, a, b in whole], colour)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return solid


def disc_wheel(radius, width, rim, colour, twin=False, sides=16, hub=METAL, dish=0.05, dark=WELL):
    """A bus's wheel: a smooth tyre (two behind each other if `twin`), a pressed rim with a ring of
    holes and the hub standing out of it; a twinned rim is a deep bowl."""
    half = width / 2
    foot, lip = rim + 0.004, half - 0.03
    tread = [(radius, -half + 0.01)]
    if twin:
        tread += [(radius, -0.03), (rim + (radius - rim) * 0.45, 0.0), (radius, 0.03)]
    tread += [(radius, half - 0.03), (radius - 0.03, half - 0.004), (rim + 0.05, half), (foot, lip)]
    # The floor of the dish, and the ring of holes in it: every other piece of that ring is dark.
    deep = lip - 0.17 if twin else lip - dish
    out, near = (0.80, 0.56) if twin else (0.84, 0.66)
    rise = 0.0 if twin else dish * 0.5
    crown = deep + (0.09 if twin else dish * 0.7)
    disc = lathe([(0, -half + 0.03), *tread, (rim - 0.02, lip + 0.002), (rim * out, deep), (rim * near, deep + rise), (rim * 0.40, deep + rise + 0.004), (rim * 0.34, crown), (0, crown)], sides, TYRE, turn=-math.pi / 2)
    pressed = ink(colour)
    for face in disc.faces:
        at = face.calc_center_median()
        if at.x > deep - 0.02 and math.hypot(at.y, at.z) < foot - 0.001:
            face.material_index = pressed
    number, low, high = ink(dark), (rim * near + rim * out) / 2 - rim * 0.06, (rim * near + rim * out) / 2 + rim * 0.06
    for face in disc.faces:
        at = face.calc_center_median()
        if low < math.hypot(at.y, at.z) < high and at.x > deep - 0.02 and int(((math.atan2(at.z, at.y) + math.pi / 2) % (2 * math.pi)) / (2 * math.pi) * sides) % 2:
            face.material_index = number
    cap = lathe([(0, crown - 0.02), (rim * 0.26, crown - 0.02), (rim * 0.22, crown + 0.05), (0, crown + 0.05)], 8, hub)
    return join(disc, cap)


def stand_axles(m, axles, radius, rim, colour, **like):
    """Stands a bus's wheels: `axles` are (letter, y, how far out, width, whether twinned). The far shape has plain drums."""
    for letter, y, x, width, twin in axles:
        for side, sign in (('r', 1), ('l', -1)):
            if m.far:
                out = width / 2
                solid = lathe([(0, -out), (radius, -out), (radius, out), (0, out)], 10, TYRE)
            else:
                solid = disc_wheel(radius, width, rim, colour, twin, **like)
            m.stand('wheel.%s%s' % (letter, side), facing_left(solid) if sign < 0 else solid, (sign * x, y, radius), 58)


def ring(body, outline, view_way, thick, out, colour, inside=0.03):
    """A rounded frame that follows an outline on one of the ends: `thick` wide, standing `out` of the skin."""
    middle = Vector((0, sum(z for _, z in outline) / len(outline)))
    rings = []
    count = len(outline)
    for i, (x, z) in enumerate(outline):
        a, b = outline[i - 1], outline[(i + 1) % count]
        along = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        away = Vector((along.y, -along.x))
        if away.dot(Vector((x, z)) - middle) < 0:
            away = -away
        y = ahead(body, x, z, view_way)
        spots = [(-0.5, -inside), (-0.42, out * 0.8), (0.1, out), (0.5, out * 0.3), (0.5, -inside)]
        rings.append([Vector((x + away.x * thick * a, y + view_way * b, z + away.y * thick * a)) for a, b in spots])
    solid = sweep(rings, colour, loop=True)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return solid


def eye(m, part, body, x, z, radius, lens, rim, way=1, sides=12, dome=0.3, out=0.012, both=True, turn=0.0):
    """A round lamp in a rim on one of the ends, facing straight ahead or straight back, or turned outwards by `turn`."""
    y = ahead(body, x, z, way) + way * (out + (0.04 if m.far else 0))
    glass = lathe([(0, -0.05), (radius * 0.95, -0.05), (radius * 0.95, 0.006), (radius * 0.6, 0.006 + radius * dome * 0.6), (0, 0.006 + radius * dome)], 8 if m.far else sides, lens, axis=1)
    solids = [(part, glass)]
    if rim and not m.far:
        solids.append(('trim', lathe([(radius * 0.92, -0.07), (radius * 1.18, -0.07), (radius * 1.15, 0.0), (radius * 1.02, 0.018), (radius * 0.92, 0.006)], sides, rim, axis=1)))
    for name, solid in solids:
        if way < 0:
            flip(solid)
        if turn:
            bmesh.ops.rotate(solid, verts=solid.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(-turn * way, 3, 'Z'))
        move(solid, (x, y, z))
        m.add(name, mirrored(solid) if both and x else solid, 50, casts=False)


# What the racing cars share: a body and its cabin in one smooth skin.


def coupe_cage(rows, across, lid, sharp=(), folds=()):
    """The cage of a car whose cabin grows out of its body: `rows` are its belts from the sill up to the
    edge of the roof, each a list of points of the right half from the middle of the nose round to the
    middle of the tail, corner for corner."""
    return shell(rows, across, across, lid, sharp=dict(sharp), folds=folds)


def uprights(cage, rows, folds):
    """Folds a cage along lines that run up it: `folds` are (corner, first belt, last belt, how sharp)."""
    sharp = cage.edges.layers.float['crease_edge']
    spots = {tuple(round(n, 4) for n in v.co): v for v in cage.verts}
    for c, low, high, much in folds:
        for a, b in zip(rows[low:high], rows[low + 1 : high + 1]):
            for way in (1, -1):
                ends = [spots.get(tuple(round(n, 4) for n in (p[c][0] * way, p[c][1], p[c][2]))) for p in (a, b)]
                edge = all(ends) and cage.edges.get(ends)
                if edge:
                    edge[sharp] = much
    return cage


def between(low, high, share, height=None):
    """A belt part of the way from one to another, corner for corner; `height(c, x, y, z)` may set its heights."""
    made = []
    for c, (a, b) in enumerate(zip(low, high)):
        x, y, z = (p + (q - p) * share for p, q in zip(a, b))
        made.append((x, y, height(c, x, y, z) if height else z))
    return made


def scoop(skin, faces, deep, floor, wall):
    """Lets faces into the skin by `deep(place)`, so that a hollow may run out into the surface at one end."""
    skin.sink(faces, 0.004, floor, wall)
    numbers = {ink(floor)}
    floors = [f for f in skin.solid.faces if f.material_index in numbers]
    spots = {v for f in floors for v in f.verts}
    moves = [(v, skin.normal(v.co, 0.2) or v.normal, max(0.0, deep(v.co) - 0.004)) for v in spots]
    for vert, way, much in moves:
        vert.co -= way * much
    skin.solid.normal_update()


def through(cage, least=0.0, rounds=3, share=0.8):
    """Swells a cage until its smooth skin runs through the places its corners were drawn at, where
    it would otherwise cut every corner short: `share` of the difference is made up in each round.
    What lies below the height `least` is left alone."""
    wanted = [v.co.copy() for v in cage.verts]
    for _ in range(rounds):
        smooth = finer(cage, 1)
        smooth.verts.ensure_lookup_table()
        off = [at - smooth.verts[i].co for i, at in enumerate(wanted)]
        smooth.free()
        for vert, by in zip(cage.verts, off):
            if vert.co.z > least:
                vert.co += by * share
    return cage


def painted(m, body, faces, proud=0.008, colour='#ffffff', part='painted', flat=1.5, thick=0.012, bevel=0.0):
    """A thin piece lying on faces of the skin, in a colour (the driver's own, for a stripe) or of a part (a lamp's glass) of its own."""
    under = [(face, face.material_index) for face in faces]
    piece = body.lift(faces, proud, colour, thick=thick, bevel=0.0 if m.far else bevel)
    for face, number in under:
        # The skin keeps its own colour below, not to show beside it.
        face.material_index = number
    m.add(part, tidy_flat(piece, 14.0 if m.far else flat), 80 if m.far else 50, casts=False)


def fin(body, points, wide, thick, colour, view='side'):
    """A blade that stands out of the flank along `points` (y, z), `wide(share)` of the way out: a dive
    plane, a skirt. Hands back the right one."""
    rings = []
    for i, (y, z) in enumerate(points):
        share = i / (len(points) - 1)
        at = Vector((flank(body, y, z), y, z))
        out = body.normal(at)
        out = Vector((out.x, out.y, 0)).normalized()
        rings.append([at - out * 0.03 - Vector((0, 0, thick)), at + out * wide(share) - Vector((0, 0, thick)), at + out * wide(share), at - out * 0.03])
    solid = sweep(rings, colour)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return solid


def race_rim(rim, width, colour, spokes=10, dark='#17191b', nut='#b9bdb9', twin=0.0, thin=0.017, hub=0.055, sunk=0.05, edge=None, dish=0.0):
    """A racing wheel: many thin spokes, single or parting towards the rim by `twin` (wide enough and they
    cross into a mesh), over a dark well, a narrow edge and one nut in the middle. The edge may have a
    colour of its own and a `dish`, how wide it is."""
    lip = width / 2 - 0.022
    solid = lathe([(0, lip - 0.105), (rim + 0.014, lip - 0.105), (rim + 0.014, lip), (rim - 0.006, lip + 0.004), (rim - 0.020 - dish, lip - 0.05), (0, lip - 0.09)], 16, dark)
    for face in solid.faces:
        if face.calc_center_median().x > lip - 0.03:
            face.material_index = ink(edge or colour)
    for k in range(spokes):
        for way in (-1, 1) if twin else (1,):
            rings = []
            for out, aside, half, x in ((hub * 0.7, 0.0, thin * 0.8, lip - sunk), (rim - 0.012 - dish, way * twin, thin * 0.75, lip - 0.012 - dish * 0.7)):
                rings.append([Vector((x - 0.02, aside + half, out)), Vector((x, aside, out)), Vector((x - 0.02, aside - half, out))])
            spoke = sweep(rings, colour)
            bmesh.ops.recalc_face_normals(spoke, faces=spoke.faces[:])
            join(solid, turn(spoke, 'X', 360 * k / spokes))
    join(solid, lathe([(0, lip - sunk - 0.03), (hub, lip - sunk - 0.03), (hub * 0.9, lip - sunk + 0.012), (0, lip - sunk + 0.012)], 10, colour))
    return join(solid, lathe([(0, lip - sunk), (hub * 0.5, lip - sunk), (hub * 0.42, lip - 0.012), (0, lip - 0.010)], 6, nut))


def far_skin(cage, colour):
    """The skin of a far shape: its cage as it is, printed on without rounded corners."""
    body = Skin(cage, colour, 0)
    region = body.region
    body.region = lambda outline, view, *rest, **how: region([p[:2] for p in outline], view, *rest, **how)
    return body


def outwards(plan, c):
    """Which way a corner of a half outline seen from above faces."""
    if c in (0, len(plan) - 1):
        return (0.0, 1.0 if c == 0 else -1.0)
    (x0, y0), (x1, y1) = plan[c - 1], plan[c + 1]
    long = math.dist((x0, y0), (x1, y1))
    return (-(y1 - y0) / long, (x1 - x0) / long)


def car_belt(plan, heights, insets):
    """A belt of a car's lower body round the half outline `plan`: its height, and how far in from the
    outline, at the nose, along the side and at the tail (each a number or a function of the place along)."""
    row = []
    for c, (x, y) in enumerate(plan):
        nx, ny = outwards(plan, c)
        end, k = ny * ny, 0 if y > 0 else 2
        ups = [h(y) if callable(h) else h for h in heights]
        ins = [i(y) if callable(i) else i for i in insets]
        by = end * ins[k] + (1 - end) * ins[1]
        row.append((max(x - nx * by, 0), y - ny * by, end * ups[k] + (1 - end) * ups[1]))
    return row


def hood_scoop(m, body, base, top, mouth, colour, part='painted', dark='#0f1113', view=above):
    """An air scoop on a bonnet or a roof: `base` and `top` are the right halves of its foot and of its
    upper edge seen from above, from the front corner back, `top` with its height over the skin; `mouth` is
    the half width and the two heights of its opening."""
    corners = [Vector((x * s, y, view(body, x, y) - 0.012)) for x, y in base for s in (1, -1)]
    corners += [Vector((x * s, y, view(body, x, y) + up)) for x, y, up in top for s in (1, -1)]
    solid = bmesh.new()
    for at in corners:
        solid.verts.new(at)
    bmesh.ops.convex_hull(solid, input=solid.verts[:])
    bmesh.ops.dissolve_limit(solid, angle_limit=math.radians(1), verts=solid.verts[:], edges=solid.edges[:])
    for face in solid.faces:
        face.material_index = ink(colour)
    m.add(part, soften(solid, 0.012, 2) if not m.far else solid, 50)
    if m.far:
        return
    half, low, high = mouth
    (bx, by), (tx, ty, up) = base[0], top[0]
    z0, z1 = view(body, 0, by) - 0.012, view(body, 0, ty) + up
    def front(z):
        return by + (ty - by) * (z - z0) / (z1 - z0) + 0.004
    foot = view(body, 0, by)
    lip = [Vector((x * half, front(foot + z) + d, foot + z)) for d in (0, -0.02) for x, z in ((-1, low), (1, low), (0.88, high), (-0.88, high))]
    hole = bmesh.new()
    for at in lip:
        hole.verts.new(at)
    bmesh.ops.convex_hull(hole, input=hole.verts[:])
    for face in hole.faces:
        face.material_index = ink(dark)
    m.add('trim' if part == 'painted' else part, hole, 30, casts=False)
