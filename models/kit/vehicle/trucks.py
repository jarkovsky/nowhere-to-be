"""Pickups of the fifties to the seventies drawn from life, each body a few smooth skins (see .skin): a
hull from the nose to the back of the cab, the cabin standing on it, and the bed behind it, a hull
of its own. What they are made of is here; each vehicle's own lines are in its script.
"""
import math

import bmesh
from mathutils import Vector

from .body import WELL, grown
from .fittings import WARM
from .skin import FAR_PANE, Skin, curve, shell, thinned, tidy_flat, whole
from .solids import ABOVE, box, cut, ink, join, lathe, mirrored, move, prism, rounded, soften, sweep
from .wheel import facing_left, road_tyre

__all__ = [
    'BRIGHT', 'ahead', 'bead', 'blade', 'cabin', 'capped_wheels', 'coarse', 'glazed', 'grid_bars', 'hull', 'inlay', 'on_top', 'opened', 'pocket', 'ring_of', 'room',
    'tidied', 'rounded_front', 'rounded_wings', 'underneath',
]

BRIGHT = '#c6cbca'
# The frame of an outline seen from the front: across, up, and through towards the nose.
ACROSS = (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))


def _of(value, y):
    return value(y) if callable(value) else value


def hull(belts, sides, across, back, lid, pivot, sharp=(), folds=()):
    """The cage of a body from its nose to its tail. Each belt, from the lowest up, is a dict: `z` its
    height, `half` half its width, either a number or a function of y; `nose` how far forward its
    middle reaches, `tail` how far back. `across` are the points over the nose and round its
    corner, as (share of the half width, how far behind the middle of the nose), and `back` the
    same over the tail, from the corner to the middle; the lid spans the first four steps of the
    one and the last four of the other. `sides` are the places along between them: those ahead of
    `pivot` draw back with the corner of the nose, so that no belt folds over."""
    made = []
    reach = max(b['nose'] for b in belts) - across[-1][1]
    for b in belts:
        corner = b['nose'] - across[-1][1]
        belt = []

        def put(share, y):
            belt.append((share * _of(b['half'], y), y, _of(b['z'], y)))

        for share, behind in across:
            put(share, b['nose'] - behind)
        for y in sides:
            put(1.0, y if y < pivot else pivot + (y - pivot) * (corner - pivot) / (reach - pivot))
        for share, ahead in back:
            put(share, b['tail'] + ahead)
        # Over the nose and the tail a belt runs level, at the height it has at the corner's middle.
        made.append(belt)
    return shell(made, 4, 4, lid, sharp=dict(sharp), folds=folds)


def cabin(foot, head, low, cant, roof, bulge=0.012, lip=(0.03, 0.03), rows=(0.12, 0.4, 0.7, 0.94)):
    """The cage of a cabin whose walls rise from the outline `foot`, at the height `low`, to `head`, at
    `cant` (a number, or a function of y), corner for corner; `roof(y)` is the height of the
    roof's middle. The walls swell by `bulge` between, and at the top they turn in by the first
    of `lip` as they rise by the second."""

    def outwards(line, c):
        if c in (0, len(line) - 1):
            return (0.0, 1.0 if line[c][1] > line[len(line) // 2][1] else -1.0)
        (x0, y0), (x1, y1) = line[c - 1], line[c + 1]
        long = math.hypot(x1 - x0, y1 - y0)
        return (-(y1 - y0) / long, (x1 - x0) / long)

    belts = []
    for t in (0.0, *rows, 1.0):
        top = t == 1.0
        out = -lip[0] if top else bulge * 4 * t * (1 - t)
        belt = []
        for c, ((x0, y0), (x1, y1)) in enumerate(zip(foot, head)):
            nx, ny = outwards(foot, c)
            z = low + (_of(cant, y1) - low) * t + (lip[1] if top else 0.0)
            belt.append((max(x0 + (x1 - x0) * t + nx * out, 0), y0 + (y1 - y0) * t + ny * out, z))
        belts.append(belt)

    def crown(x, y, s, u):
        edge = _of(cant, y) + lip[1]
        return edge + (roof(y) - edge) * (1 - abs(u) ** 2.6)

    return shell(belts, 4, 4, crown)


def opened(solid, outline, inner):
    """Cuts a wheel arch of any outline, drawn (y, z) from its front foot over to its back one, into a
    skin, as a pocket that reaches in to `inner` from the middle of the vehicle."""
    shape = [(outline[0][0], -0.2), *outline, (outline[-1][0], -0.2)]
    return cut(solid, mirrored(prism(shape, inner, 3.0, WELL)))


def pocket(solid, outline, floor, colour, out=3.0, both=False):
    """Cuts a dark box with straight walls into the nose (or, with `out` behind `floor`, the tail), drawn
    (x, z) from in front, back to `floor`: for a grille or a lamp to stand in."""
    low, high = sorted((floor, out))
    shape = prism(outline, low, high, colour, ACROSS)
    return cut(solid, mirrored(shape) if both else shape)


def ring_of(outline, by):
    """An arch's outline moved out by `by`: the line its lip or its colour ends on."""
    out = []
    for i, at in enumerate(outline):
        a, b = Vector(outline[max(i - 1, 0)][:2]), Vector(outline[min(i + 1, len(outline) - 1)][:2])
        way = (b - a).normalized()
        out.append((at[0] + way.y * by, at[1] - way.x * by))
    return out


def room(solid, front, back, half, floor, colour):
    """Opens a load bed from above, its walls in `colour`."""
    return cut(solid, box((half * 2, front - back, 3.0 - floor), (0, (front + back) / 2, (3.0 + floor) / 2), colour))


def ahead(skin, x, z, way=1):
    """How far forward (or, with `way` -1, how far back) a skin reaches at a place across and a height."""
    return skin.tree.ray_cast((x, way * 9.0, z), (0, -way, 0))[0].y


def on_top(skin, x, y):
    """How high a skin stands over a place."""
    return skin.tree.ray_cast((x, y, 9.0), (0, 0, -1))[0].z


def bead(skin, points, view, width, proud, colour, pitch=0.0, loop=False, both=True):
    """A narrow bright strip lying on a skin along a line drawn from the 'side', the 'front' or the 'back':
    a trim's edge, a rain rail. Where the skin curves between two points, `pitch` puts more in."""
    line = [Vector(p[:2]) for p in (rounded(points, 2, loop) if any(len(p) > 2 for p in points) else points)]
    if pitch:
        fuller = []
        for i, at in enumerate(line):
            after = line[(i + 1) % len(line)] if i + 1 < len(line) or loop else None
            fuller.append(at)
            if after is not None:
                many = max(1, round((after - at).length / pitch))
                fuller += [at.lerp(after, k / many) for k in range(1, many)]
        line = fuller
    spots = []
    for a, b in line:
        if view == 'side':
            start, way = (9.0, a, b), (-1, 0, 0)
        else:
            facing = 1 if view == 'front' else -1
            start, way = (a, 9.0 * facing, b), (0, -facing, 0)
        at = skin.tree.ray_cast(start, way)[0]
        spots.append((at, skin.normal(at)))
    rings = []
    for i, (at, normal) in enumerate(spots):
        before = spots[i - 1][0] if i or loop else at
        after = spots[(i + 1) % len(spots)][0] if i + 1 < len(spots) or loop else at
        along = (after - before).normalized()
        side = along.cross(normal).normalized()
        if i and i + 1 < len(spots) or loop:
            side *= 1 / max(0.6, abs((at - before).normalized().dot(along)))
        rings.append([at + side * w * width / 2 + normal * up for w, up in ((-1, -0.004), (-0.6, proud), (0.6, proud), (1, -0.004))])
    solid = sweep(rings, colour, loop)
    return mirrored(solid) if both and view == 'side' else solid


def inlay(m, part, skin, faces, proud, colour, ground=None, flat=3.0, casts=False, **how):
    """Lays a piece of another colour on faces of a skin, `proud` of it. The skin under it, which no
    longer shows, takes the colour `ground` of what is round it, so that it can be drawn with less."""
    piece = skin.lift(faces, proud, colour, **how)
    if ground:
        skin.ink(faces, ground)
    m.add(part, tidy_flat(piece, flat) if flat else piece, 60, casts=casts)


def glazed(m, skin, band, view, panes, seal, colour, both=True, facing=0.35, flat=0, deep=0.016):
    """Windows, as `Skin.glaze` makes them, but let in deeper, for screens that are bent more.
    Panes that are as good as `flat` (degrees) are drawn with fewer triangles, and the `deep`er the
    windows are let in, the more roughly their floors may be drawn (see `tidied`)."""
    faces = skin.region(band, view, both, facing)
    if m.far:
        return skin.ink(faces, FAR_PANE)
    skin.sink(faces, deep, seal, seal)
    for pane in panes:
        glass = skin.lift(skin.region(pane, view, both, facing), deep - 0.007, colour, thick=0.003)
        m.add('glass', tidy_flat(glass, flat) if flat else glass, 60)


def tidied(solid, flat=2.0, spare=(), least=0.7):
    """`tidy_flat`, which is more careful, to `least` degrees, with the faces of the colours `spare`: a
    bent window's floor must keep its bend, not to come through the glass."""
    kept = {ink(colour) for colour in spare}
    for careful, angle in ((True, least), (False, flat)):
        solid.normal_update()
        chosen = {f for f in solid.faces if (f.material_index in kept) == careful}
        edges = [e for e in solid.edges if all(f in chosen for f in e.link_faces)]
        verts = [v for v in solid.verts if all(f in chosen for f in v.link_faces)]
        bmesh.ops.dissolve_limit(solid, angle_limit=math.radians(angle), use_dissolve_boundaries=False, verts=verts, edges=edges, delimit={'MATERIAL'})
    return solid


def coarse(solid, triangles):
    """A skin with windows printed on it, for the far shape, in at most so many triangles: it gives up its
    small bends one by one, but keeps the outlines of what is printed, which thinning tears."""
    for angle in range(3, 40, 2):
        tidy_flat(solid, angle)
        if sum(len(f.verts) - 2 for f in solid.faces) <= triangles:
            break
    return solid


def blade(half, y, wrap, profile, colour, facing=1, bow=0.03, corner=0.1, pieces=3, edge=0.0):
    """A pressed bumper across the vehicle: `profile`, a closed outline of (how far out, height), is drawn
    along a line `half` to each side, which bows back by `bow` to its ends and turns round the
    corners of the body for `wrap`. `y` is where the middle of that line is."""
    flat = half * 0.4
    curve = [(p[0], p[1]) for p in rounded([(0, 0), (flat, 0), (half * 0.75, -bow * 0.4), (half, -bow, corner), (half, -bow - corner - wrap)], pieces, loop=False)]
    path = [(-a, b) for a, b in reversed(curve[1:])] + curve
    rings = []
    for i, (x, back) in enumerate(path):
        a, b = Vector(path[max(i - 1, 0)]), Vector(path[min(i + 1, len(path) - 1)])
        way = (b - a).normalized()
        out = Vector((-way.y, way.x))
        before = (Vector(path[i]) - a).normalized() if i else way
        stretch = 1 / max(0.5, before.dot(way))
        rings.append([Vector((x + out.x * d * stretch, y + facing * (back + out.y * d * stretch), z)) for d, z in profile])
    solid = sweep(rings, colour)
    return soften(solid, edge, 1) if edge else solid


def grid_bars(m, xs, zs, low, high, half, at, colour, thick=0.018, deep=0.03, part='trim'):
    """A grille of upright and level bars: uprights at `xs` (and at -x), level ones at `zs`; `low(x)` and
    `high(x)` are where an upright ends, `half(z)` how far out a level bar goes, and `at(x, z)`
    how far forward the grille stands there."""
    for x in xs:
        for side in (1, -1) if x else (1,):
            a, b = low(x), high(x)
            front = [(at(x, a), a), (at(x, b), b)]
            solid = prism([front[0], front[1], (front[1][0] - deep, b), (front[0][0] - deep, a)], side * x - thick / 2, side * x + thick / 2, colour)
            m.add(part, solid)
    for z in zs:
        reach = half(z)
        line = [(-reach, at(reach, z)), (0, at(0, z)), (reach, at(reach, z))]
        outline = line + [(x, y - deep) for x, y in reversed(line)]
        m.add(part, prism(outline, z - thick / 2, z + thick / 2, colour, ABOVE))


def underneath(m, axles, radius, track, front, back, low, high, colour='#26292b', half=0.42, plain=False):
    """The frame of a truck seen under its body: two long rails, an axle with its housing between each
    pair of wheels, and the engine's sump. `plain` is for those only seen in traffic."""
    if m.far:
        m.add('trim', box((half * 2, front - back, high - low), (0, (front + back) / 2, (low + high) / 2), colour))
        return
    if plain:
        m.add('trim', box((half * 2 + 0.09, front - back, high - low), (0, (front + back) / 2, (low + high) / 2), colour))
        for y in axles:
            m.add('trim', box((track * 2 - 0.1, 0.09, 0.09), (0, y, radius), colour))
        return
    m.add('trim', mirrored(box((0.09, front - back, high - low), (half, (front + back) / 2, (low + high) / 2), colour)))
    m.add('trim', box((half * 2, axles[0] - axles[1] - 0.5, 0.05), (0, (axles[0] + axles[1]) / 2, high - 0.03), colour))
    m.add('trim', soften(box((0.42, 0.7, high - low + 0.1), (0, axles[0] - 0.25, (low + high) / 2), colour), 0.04, 1))
    for y in axles:
        m.add('trim', move(lathe([(0, -track + 0.1), (0.045, -track + 0.1), (0.045, track - 0.1), (0, track - 0.1)], 8, colour, axis=0), (0, y, radius)))
        ball = lathe([(0, -0.14), (0.10, -0.10), (0.145, 0.0), (0.10, 0.10), (0, 0.14)], 8, colour, axis=1)
        m.add('trim', move(ball, (0.12, y, radius)))


def capped_wheels(m, axles, x, radius, width, rim, colour, cap=BRIGHT, hub=0.095, sides=20, grooves=2):
    """Stands the wheels of an old truck: road tyres on plain dished steel wheels in one `colour`, with a
    bright cap over each hub. `axles` and `x` are as for `fit_wheels`."""

    def made():
        if m.far:
            solid = lathe([(0, -width / 2), (radius, -width / 2), (radius, width / 2), (0, width / 2)], 10, '#2a2e30', turn=-math.pi / 2)
            return join(solid, lathe([(0, 0), (rim, 0), (rim, width / 2 + 0.01), (0, width / 2 + 0.01)], 8, colour))
        lip = width / 2 - 0.028
        solid = road_tyre(radius, width, rim, grooves=grooves, sides=sides, shoulder=0.035)
        dish = [(0, lip - 0.09), (rim + 0.004, lip - 0.09), (rim + 0.012, lip + 0.006), (rim - 0.006, lip + 0.008), (rim - 0.030, lip - 0.030), (rim - 0.055, lip - 0.050), (hub + 0.010, lip - 0.022), (0, lip - 0.022)]
        knob = [(0, lip - 0.03), (hub, lip - 0.03), (hub - 0.006, lip + 0.002), (hub * 0.62, lip + 0.020), (0, lip + 0.026)]
        return join(solid, lathe(dish, sides, colour), lathe(knob, sides // 4 * 3, cap))

    for index, (letter, y) in enumerate(axles):
        for side, sign in (('r', 1), ('l', -1)):
            name, at = 'wheel.%s%s' % (letter, side), (sign * x, y, radius)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.%s%s' % (axles[0][0], side))
            else:
                m.stand(name, facing_left(made()) if sign < 0 else made(), at)


# --- The rounded truck of the late forties ----------------------------------------------------
# Its front is three skins: the wings with the wide nose between them, the bonnet on that, a long
# egg that narrows forwards, and the cab, one rounded shell. They are drawn with the front axle at
# 1.473 and the ground as it is under a wheel of 0.355, and stood where the vehicle needs them.
AXLE = 1.473
SEAL, PANE, GRILLE = '#17191b', '#1c2a33', '#121416'

_FOOT = curve((0.69, 0.330), (1.03, 0.322), (1.15, 0.36), (1.9, 0.425), (2.02, 0.45))
_WINGS = [
    dict(z=_FOOT, half=0.905, nose=1.990, tail=0.690),
    dict(z=lambda y: _FOOT(y) + 0.10, half=0.920, nose=2.004, tail=0.705),
    dict(z=0.62, half=0.930, nose=2.012, tail=0.733),
    dict(z=0.76, half=0.932, nose=2.016, tail=0.770),
    dict(z=0.88, half=0.926, nose=2.014, tail=0.835),
    dict(z=0.965, half=0.905, nose=2.000, tail=0.930),
    dict(z=1.022, half=0.865, nose=1.965, tail=1.050),
    dict(z=1.050, half=0.800, nose=1.905, tail=1.170),
]
_OVER_WINGS = [(0, 0), (0.30, 0), (0.60, 0), (0.84, 0.008), (0.940, 0.036), (0.985, 0.088), (1.0, 0.17)]
_BEHIND_WINGS = [(1.0, 0.12), (0.985, 0.055), (0.94, 0.015), (0.70, 0), (0.45, 0), (0.22, 0), (0, 0)]
_ARCH = [(1.930, 0.20), (1.918, 0.44), (1.875, 0.540), (1.800, 0.640), (1.690, 0.722), (1.570, 0.762), (1.450, 0.775), (1.340, 0.760), (1.230, 0.700), (1.145, 0.605), (1.085, 0.500), (1.052, 0.400), (1.040, 0.20)]

_NARROW = curve((0.6, 0.786), (0.9, 0.768), (1.2, 0.712), (1.5, 0.625), (1.8, 0.530), (2.12, 0.440))
_CROWN = curve((0.6, 1.436), (0.86, 1.438), (1.20, 1.430), (1.50, 1.418), (1.75, 1.400), (1.95, 1.372))
_BONNET = [
    dict(z=0.62, half=_NARROW, nose=1.72, tail=0.60),
    dict(z=0.895, half=lambda y: _NARROW(y) - 0.01, nose=1.76, tail=0.60),
    dict(z=0.930, half=lambda y: _NARROW(y) + 0.004, nose=2.140, tail=0.60),
    dict(z=1.01, half=_NARROW, nose=2.146, tail=0.60),
    dict(z=1.11, half=lambda y: _NARROW(y) * 0.985, nose=2.128, tail=0.60),
    dict(z=1.21, half=lambda y: _NARROW(y) * 0.962, nose=2.090, tail=0.60),
    dict(z=1.300, half=lambda y: _NARROW(y) * 0.905, nose=2.030, tail=0.60),
    dict(z=lambda y: _CROWN(y) - 0.048, half=lambda y: _NARROW(y) * 0.785, nose=1.955, tail=0.60),
]
_OVER_BONNET = [(0, 0), (0.30, 0.008), (0.58, 0.036), (0.80, 0.090), (0.92, 0.155), (0.98, 0.235), (1.0, 0.34)]
_BEHIND_BONNET = [(1.0, 0.02), (0.98, 0.006), (0.94, 0), (0.70, 0), (0.45, 0), (0.22, 0), (0, 0)]

_CAB = [
    dict(z=0.465, half=0.765, nose=0.845, tail=-0.395),
    dict(z=0.56, half=0.790, nose=0.860, tail=-0.432),
    dict(z=0.76, half=0.808, nose=0.870, tail=-0.456),
    dict(z=1.02, half=0.812, nose=0.885, tail=-0.464),
    dict(z=1.25, half=0.804, nose=0.905, tail=-0.444),
    dict(z=1.38, half=0.788, nose=0.915, tail=-0.424),
    dict(z=1.55, half=0.742, nose=0.838, tail=-0.414),
    dict(z=1.70, half=0.688, nose=0.752, tail=-0.402),
    dict(z=1.785, half=0.640, nose=0.690, tail=-0.375),
    dict(z=1.842, half=0.560, nose=0.600, tail=-0.318),
]
_OVER_CAB = [(0, 0), (0.30, 0.016), (0.58, 0.058), (0.80, 0.125), (0.915, 0.195), (0.978, 0.285), (1.0, 0.40)]
_BEHIND_CAB = [(1.0, 0.24), (0.975, 0.125), (0.90, 0.055), (0.70, 0.014), (0.45, 0.004), (0.22, 0), (0, 0)]
_ROOF = curve((0.62, 1.855), (0.50, 1.876), (0.333, 1.914), (0.055, 1.925), (-0.166, 1.908), (-0.33, 1.862))

_DOOR_WINDOW = [(0.535, 1.345, 0.03), (0.515, 1.42), (0.392, 1.665), (0.335, 1.712, 0.04), (-0.130, 1.712, 0.05), (-0.182, 1.65), (-0.190, 1.345, 0.03)]
_SCREENS = [(0.026, 1.470), (0.50, 1.460), (0.682, 1.452, 0.05), (0.552, 1.735, 0.07), (0.30, 1.755), (0.026, 1.760)]
_BACK_WINDOW = whole([(0, 1.375), (0.430, 1.375, 0.06), (0.405, 1.650, 0.07), (0, 1.656)])


def rounded_front(m, colour, axle, lift, seams=True, flat=5.0, deep=0.02, few=(230, 190, 170), bars='#c6cbca', lamp='lamp.head', signal='trim', signal_colour='#e8e4d6'):
    """The front half of a rounded truck of the late forties, from its nose to the back of its cab, with its
    screens, its face of five bright bars that step forwards in the middle, and its lamps in the
    noses of the wings. `axle` is where the front axle is, and `lift` how much higher than its own
    drawing it all stands. `flat` and `deep` are for `tidied` and `glazed`, and `few` the triangles of
    the far shapes of its wings, bonnet and cab. The small lamps at the ends of the grille go to the
    part `signal`. Hands back the three skins and the places the vehicle needs."""
    along = axle - AXLE

    def side(points):
        return [(p[0] + along, p[1] + lift, *p[2:]) for p in points]

    def up(points):
        return [(p[0], p[1] + lift, *p[2:]) for p in points]

    def stood(cage):
        return Skin(move(cage, (0, along, lift)), colour)

    wings = stood(hull(_WINGS, [1.80, 1.62, 1.44, 1.32], _OVER_WINGS, _BEHIND_WINGS, lambda x, y, s, u: 1.050 + 0.012 * (1 - u ** 2), 1.3, folds=()))
    bonnet = stood(hull(_BONNET, [1.62, 1.30, 0.98, 0.75], _OVER_BONNET, _BEHIND_BONNET, lambda x, y, s, u: _CROWN(y) - 0.048 * abs(u) ** 2.2, 1.0))
    cab = stood(hull(_CAB, [0.32, 0.15, 0.0, -0.10], _OVER_CAB, _BEHIND_CAB, lambda x, y, s, u: 1.842 + (_ROOF(y) - 1.842) * (1 - abs(u) ** 2.2), 0.1))
    m.skins += [wings, bonnet, cab]
    far = m.far

    if seams and not far:
        for points in (
            [(0.640, 1.33), (0.655, 1.10), (0.655, 0.44)],
            [(-0.262, 1.33), (-0.272, 1.10), (-0.262, 0.44)],
            [(0.640, 1.33), (0.480, 1.66), (0.395, 1.758), (0.31, 1.775), (-0.13, 1.775), (-0.215, 1.72), (-0.245, 1.62), (-0.262, 1.33)],
        ):
            cab.seam(side(points), 'side', facing=0.15)
    opened(wings.solid, side(_ARCH), 0.52)

    # The windows; the screen is two panes with a bright bar between them.
    glazed(m, cab, side(grown(rounded(_DOOR_WINDOW, 2), 0.018)), 'side', [side(_DOOR_WINDOW)], SEAL, PANE, facing=0.25, flat=flat * 0.8, deep=deep)
    around = whole([(0, 1.452), (0.50, 1.442), (0.708, 1.432, 0.06), (0.572, 1.764, 0.08), (0.30, 1.784), (0, 1.789)])
    faces = cab.region(up(around), 'front', both=False, facing=0.15)
    if far:
        cab.ink(faces, FAR_PANE)
    else:
        cab.sink(faces, deep, SEAL, SEAL)
        for hand in (1, -1):
            pane = cab.lift(cab.region(up([(hand * p[0], *p[1:]) for p in _SCREENS]), 'front', both=False, facing=0.15), deep - 0.007, PANE, thick=0.003)
            m.add('glass', tidy_flat(pane, flat * 0.6), 60)
        post = [Vector((0, ahead(cab, 0, z + lift) + 0.002, z + lift)) for z in (1.448, 1.61, 1.785)]
        m.add('trim', sweep([[p + Vector(q) for q in ((-0.014, -0.03, 0), (-0.014, 0.006, 0), (0.014, 0.006, 0), (0.014, -0.03, 0))] for p in post], BRIGHT), casts=False)
    glazed(m, cab, up(grown(rounded(_BACK_WINDOW, 2), 0.014)), 'back', [up(_BACK_WINDOW)], SEAL, PANE, both=False, facing=0.25, flat=flat * 0.8, deep=deep)

    # The face: a dark mouth the width of the nose, and in it five bright bars, each stepping forwards for its middle half.
    front, half = 2.016 + along, 0.640
    middles = [0.905, 0.817, 0.729, 0.641, 0.553]
    if far:
        m.add('trim', box((half * 2, 0.05, 0.40), (0, front + 0.005, 0.73 + lift), GRILLE))
        for z in middles[::2]:
            m.add('trim', box((half * 2, 0.05, 0.05), (0, front + 0.03, z + lift), bars))
    else:
        pocket(wings.solid, up([(-half, 0.512), (half, 0.512), (half, 0.932), (-half, 0.932)]), front - 0.13, GRILLE)
        plan = [(half + 0.012, -0.018), (0.362, 0.032), (0.325, 0.078), (0.0, 0.124)]
        plan = plan + [(-x, y) for x, y in reversed(plan[:-1])]
        for z in middles:
            rows = []
            for x, y in plan:
                rows.append([Vector((x, front + y + d, z + lift + h)) for d, h in ((-0.055, -0.019), (0.010, -0.020), (0.022, 0.0), (0.006, 0.020), (-0.055, 0.019))])
            m.add('trim', sweep(rows, bars), 35)
        m.add(signal, mirrored(box((0.150, 0.04, 0.046), (0.550, front + 0.012, 0.861 + lift), signal_colour)), casts=False)
        # A bright plate on the bonnet's nose, and the rib along its middle.
        ridge = [Vector((0, y + along, on_top(bonnet, 0, y + along))) for y in (1.00, 1.35, 1.70, 1.88)]
        ridge += [Vector((0, ahead(bonnet, 0, z + lift), z + lift)) for z in (1.29, 1.20, 1.10, 1.02)]
        out = [Vector((0, 0.2, 1)), Vector((0, 0.2, 1)), Vector((0, 0.3, 1)), Vector((0, 0.6, 0.8)), Vector((0, 0.8, 0.6)), Vector((0, 0.9, 0.4)), Vector((0, 1, 0.1)), Vector((0, 1, 0))]
        m.add('painted', sweep([[p - n * 0.02 + Vector((-0.015, 0, 0)), p - n * 0.02 + Vector((0.015, 0, 0)), p + n * 0.013] for p, n in zip(ridge, out)], colour), 25)
        y = ahead(bonnet, 0.10, 1.0 + lift)
        m.add('trim', soften(box((0.36, 0.05, 0.048), (0, y - 0.004, 0.998 + lift), BRIGHT), 0.012, 1, where=lambda e: abs(e.verts[0].co.y - e.verts[1].co.y) > 0.01), casts=False)

    # Round lamps in bright rims, let into the wings' noses.
    x, z = 0.788, 0.905 + lift
    y = ahead(wings, x, z) - 0.012
    if far:
        m.add(lamp, mirrored(move(lathe([(0, 0), (0.105, 0), (0.105, 0.03), (0, 0.03)], 7, WARM, axis=1), (x, y - 0.006, z))))
    else:
        rim = lathe([(0.094, -0.09), (0.122, -0.09), (0.120, 0.024), (0.094, 0.034)], 14, BRIGHT, axis=1)
        m.add('trim', mirrored(move(rim, (x, y, z))), 50)
        lens = lathe([(0, 0), (0.096, 0), (0.094, 0.024), (0, 0.047)], 14, WARM, axis=1)
        m.add(lamp, mirrored(move(lens, (x, y, z))), 50)
    for skin, triangles in zip((wings, bonnet, cab), few):
        if far:
            solid = coarse(skin.solid, triangles) if skin is cab else thinned(skin.solid, triangles)
        else:
            solid = tidied(skin.solid, flat, [SEAL], flat * 1.6 if deep > 0.02 else 1.5)
        m.add('painted', solid, 50)
    return dict(wings=wings, bonnet=bonnet, cab=cab, lamp=(x, y + 0.04, z), side=side, up=up, front=front, along=along)


_REAR_WINGS = [
    dict(z=0.355, half=0.915, nose=0.552, tail=-0.745),
    dict(z=0.46, half=0.928, nose=0.545, tail=-0.788),
    dict(z=0.62, half=0.938, nose=0.532, tail=-0.782),
    dict(z=0.77, half=0.938, nose=0.485, tail=-0.738),
    dict(z=0.88, half=0.924, nose=0.402, tail=-0.650),
    dict(z=0.955, half=0.890, nose=0.300, tail=-0.535),
    dict(z=0.995, half=0.835, nose=0.190, tail=-0.410),
]
_OVER_REAR = [(0, 0), (0.30, 0), (0.60, 0), (0.84, 0.010), (0.94, 0.030), (0.985, 0.064), (1.0, 0.11)]
_REAR_ARCH = [(0.372, 0.20), (0.350, 0.40), (0.300, 0.535), (0.215, 0.650), (0.100, 0.722), (-0.016, 0.740), (-0.130, 0.722), (-0.250, 0.650), (-0.345, 0.545), (-0.415, 0.43), (-0.450, 0.20)]


def rounded_wings(m, colour, axle, lift, inner, few=200, flat=5.0):
    """The back wings that go with `rounded_front`: a dome over each back wheel, open between them for a
    bed `inner` to each side."""
    solid = hull(_REAR_WINGS, [0.05, -0.10, -0.25], _OVER_REAR, [(a, b) for a, b in reversed(_OVER_REAR)], lambda x, y, s, u: 0.995 + 0.012 * (1 - u ** 2), 9)
    skin = Skin(move(solid, (0, axle, lift)), colour)
    m.skins.append(skin)
    opened(skin.solid, [(y + axle, z + lift) for y, z in _REAR_ARCH], 0.60)
    cut(skin.solid, box((inner * 2, 3, 3), (0, axle, 1.9 + lift), '#26292b'))
    m.add('painted', thinned(skin.solid, few) if m.far else tidied(skin.solid, flat), 50)
    return skin
