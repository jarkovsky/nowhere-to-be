"""The body of a vehicle as a few solid panels, each drawn from the side, pushed across the
vehicle, rounded, sliced and shaped; and what is cut into them: wheel arches, windows, the
grooves of doors and lids.
"""
import math

import bmesh
from mathutils import Vector

from .solids import (
    SIDE, arch, closed, copy, cut, grid, ink, mirrored, paint, prism, rounded, runs, shape, shrink, slice_at, soften,
    step, sweep, tidy,
)

__all__ = [
    'SEAL', 'SEAM', 'SHAPING', 'WELL', 'arches', 'badge', 'chequers', 'clipped', 'flare', 'groove',
    'grown', 'pane', 'panel', 'patch', 'raked_plane', 'region', 'rides', 'side_plane', 'star',
    'stripes', 'stroke', 'upright', 'window', 'wings',
]

SEAM = '#1c1e20'
WELL = '#232628'
SEAL = '#1e2123'
FAR_GLASS = '#16232a'
#: What shapes a panel, and whatever rides on it (see solids.shape).
SHAPING = ('plan', 'lean', 'swell', 'crown', 'bow', 'span')


def panel(
    profile, half, colour, far=False, edge=0.025, corners=(), cuts=None, slices=None, pitch=0.3, axes=(1, 2), steps=4, **shaping
):
    """A panel solid: `profile` is its outline from the side, nose to the right, as (y, z) or
    (y, z, radius) points; it reaches `half` to each side. `corners` are (where, width, pieces)
    for edges rounded more boldly than the rest, which are rounded by `edge`. Then `cuts(solid)`
    cuts what it likes into the solid while it is still straight (windows, grooves, the lines
    of a livery); it is sliced at `slices` (axis: places) and about `pitch` apart along `axes`;
    and at last it is shaped (see solids.shape: `plan`, `lean`, `swell`, `crown`, `bow`, `span`),
    taking its cuts with it. Where it stays flat the slices leave nothing behind, and the
    pockets of the wheel arches, which are out of sight, are not sliced at all. The far shape
    is left plain."""
    solid = prism(rounded(profile, 2 if far else steps), -half, half, colour)
    if not far:
        for where, width, pieces in corners:
            soften(solid, width, pieces, where=where)
        if edge:
            soften(solid, edge, 2)
    if cuts:
        cuts(solid)
    if not far:
        well = ink(WELL)
        for axis, places in (slices or {}).items():
            slice_at(solid, axis, places, lambda face: face.material_index != well)
        if pitch:
            grid(solid, pitch, axes, lambda face: face.material_index != well)
    return tidy(shape(solid, half, **shaping))


def rides(solid, half, slices=None, **shaping):
    """Shapes a fitting made on a straight panel the way the panel itself was shaped, so that it
    stays on it. Give it the panel's own `slices` and it bends in the same places."""
    for axis, places in (slices or {}).items():
        low = min(v.co[axis] for v in solid.verts) + 1e-3
        high = max(v.co[axis] for v in solid.verts) - 1e-3
        slice_at(solid, axis, [at for at in places if low < at < high])
    return tidy(shape(solid, half, **{k: v for k, v in shaping.items() if k in SHAPING}))


def region(outline, inside, outside, frame=SIDE, origin=(0, 0, 0), both=True):
    """A stretch of space to take a patch from: `outline` drawn on `frame`, from `inside` to `outside` along its third direction."""
    solid = prism(outline, inside, outside, SEAM, frame, origin)
    return mirrored(solid) if both else solid


def patch(body, regions, proud, colour):
    """A piece of a straight panel's skin standing `proud` of it, as a lamp or an insert that follows
    the panel round its corners: what of `body` lies within every one of `regions`. The body is
    left as it was."""
    piece = copy(body)
    for cutter in regions:
        cut(piece, cutter, operation='INTERSECT')
    paint(piece, colour)
    return shrink(piece, -proud)


def chequers(solid, half, rows, columns, colour, start=0, around=True):
    """Paints a livery's chequers on both sides of a straight panel: `rows` are the heights and
    `columns` the places along the vehicle of the lines between them, which are cut in first:
    the columns into its sides alone, the rows all round the panel, or into its sides alone if
    not `around`. `colour` is one colour or one for each row, from the lowest. The first block
    of the lowest row is painted if `start` is 0."""

    def side(face):
        return abs(face.normal.x) > 0.99 and abs(face.calc_center_median().x) > half - 1e-3

    slice_at(solid, 2, rows, None if around else side)
    slice_at(solid, 1, columns, side)
    numbers = [ink(c) for c in ([colour] * len(rows) if isinstance(colour, str) else colour)]
    columns = sorted(columns, reverse=True)
    for face in solid.faces:
        at = face.calc_center_median()
        if not side(face):
            continue
        row = sum(1 for z in rows if z < at.z) - 1
        column = sum(1 for y in columns if y > at.y) - 1
        if 0 <= row < len(rows) - 1 and 0 <= column < len(columns) - 1 and (row + column + start) % 2 == 0:
            face.material_index = numbers[row]
    return solid


def upright(edge):
    """Whether an edge stands upright: for rounding a body's corners as they are seen from above."""
    return runs(edge, 2, 0.35)


def arches(solids, wheels, half, rise, power=2.6, inner=0.5, steps=10, far=False):
    """Cuts the wheel arches into solids. `wheels` are (y, axle height) of each axle; the opening is
    `half` wide either side of the wheel and `rise` above its axle, and the pocket behind it
    reaches in to `inner` from the middle of the vehicle."""
    for solid in solids:
        for y, z in wheels:
            outline = arch(y, z, half, rise, power, 5 if far else steps, foot=-0.2)
            cut(solid, mirrored(prism(outline, inner, 3.0, WELL)))


def flare(
    y, z, half, rise, thick, inside, outside, colour, power=2.6, steps=10, feet=(0.0, 0.0), edge=0.018, far=False, lip=0.014, droop=None
):
    """The flare round one wheel arch on the right-hand side (mirror it for the other): a band
    `thick` round the opening, standing from `inside` out to `outside`, with its outer edges
    cut back by `edge`. `feet` are the heights its front and back legs come down to. Its inner
    face stands `lip` into the opening, clear of the wall of the arch's pocket. With `droop`,
    a (fall, reach), its top falls by so much over the last `reach` of the way out, as a
    wing's does."""
    steps = 6 if far else steps

    def run(reach, height):
        ends = [math.asin(min(1.0, max(0.0, (foot - z) / height)) ** (power / 2)) for foot in feet]
        points = []
        for i in range(steps + 1):
            a = ends[0] + (math.pi - ends[0] - ends[1]) * i / steps
            c, s = math.cos(a), math.sin(a)
            points.append((y + math.copysign(abs(c) ** (2 / power), c) * reach, z + abs(s) ** (2 / power) * height))
        return points

    fall, slope = droop or (0, 0)
    if far or not edge:
        section = [(0, inside), (0, outside), (thick - fall, outside), (thick, inside)]
    else:
        section = [(0, inside), (0, outside - edge), (edge, outside), (thick - fall - edge, outside), (thick - fall, outside - edge)]
        if fall:
            section.append((thick, outside - slope))
        section.append((thick, inside))
    rings = []
    for (y0, z0), (y1, z1) in zip(run(half - lip, rise - lip), run(half + thick, rise + thick)):
        rings.append([Vector((x, y0 + (y1 - y0) * d / thick, z0 + (z1 - z0) * d / thick)) for d, x in section])
    return sweep(rings, colour)


def wings(wheels, reach, out, crest=None, top=None):
    """A swell for `panel` and `rides`: the sides stand `out` further over each wheel, as wings
    do. `wheels` are the places of the axles along the vehicle. The swell is whole over an axle
    and eases to nothing `reach` ahead of it and behind. Given `crest` and `top`, it is whole up
    to the height `crest` and eases to nothing at `top`; otherwise it is the same at every
    height."""

    def swell(y, z):
        along = max(1 - step(0, reach, abs(y - wheel)) for wheel in wheels)
        return out * along * (1 if crest is None else 1 - step(crest, top, z))

    return swell


def window(solid, outline, frame, origin, depth=0.03, both=True, steps=3, colour=SEAL, far=False):
    """Sinks a window (or any recess) into a solid: `outline` is drawn on the plane through `origin`
    whose directions are `frame` (across, up, outwards), with (a, b, radius) for rounded corners. In the `far` shape its
    corners are square and it has no glass of its own: its floor is as dark as glass is."""
    if far:
        outline, colour = [p[:2] for p in outline], FAR_GLASS if colour == SEAL else colour
    cutter = prism(rounded(outline, steps), -depth, 0.6, colour, frame, origin)
    return cut(solid, mirrored(cutter) if both else cutter)


def grown(outline, by):
    """A closed outline moved outwards by `by` all round (inwards if negative), its corners
    mitred."""
    points = [Vector(p[:2]) for p in outline]
    count = len(points)
    # Which way round it runs decides which side is out.
    area = sum(points[i].x * points[(i + 1) % count].y - points[(i + 1) % count].x * points[i].y for i in range(count))
    side = 1 if area > 0 else -1
    out = []
    for i, at in enumerate(points):
        into = (at - points[i - 1]).normalized()
        away = (points[(i + 1) % count] - at).normalized()
        way = (into + away).normalized() if (into + away).length > 1e-6 else into
        normal = Vector((way.y, -way.x)) * side
        out.append(tuple(at + normal * (by / max(0.3, way.dot(into)))))
    return out


def pane(outline, frame, origin, colour, sunk=0.012, both=True, steps=3, margin=0.004, deep=0.2, slices=None):
    """The glass of a window: a pane lying `sunk` below the plane a window was sunk into with
    the same `outline`, `frame`, `origin` and `steps` (see `window`), and reaching `margin` in
    under the edges of the pocket. It is sliced at `slices` (axis: places), which should be the
    panel's own, so that shaped as the panel was shaped (`rides`, without slices) it lies in the
    pocket wherever the panel bends. Behind, it is drawn in to a point `deep` inside the body,
    so it costs little."""
    across, up, out = frame
    origin = Vector(origin)
    solid = bmesh.new()
    points = grown(rounded(outline, steps), margin)
    ring = [solid.verts.new(origin + across * a + up * b - out * sunk) for a, b in points]
    middle = sum((vert.co for vert in ring), Vector()) / len(ring)
    solid.faces.new(ring)
    for axis, places in (slices or {}).items():
        low = min(v.co[axis] for v in solid.verts) + 1e-3
        high = max(v.co[axis] for v in solid.verts) - 1e-3
        slice_at(solid, axis, [at for at in places if low < at < high])
    # The back is closed from the pane's edge, each stretch of it once, the way its face runs.
    point = solid.verts.new(middle - out * deep)
    for face in solid.faces[:]:
        for loop in face.loops:
            if loop.edge.is_boundary:
                solid.faces.new((loop.link_loop_next.vert, loop.vert, point))
    closed(solid, colour)
    return mirrored(solid) if both else solid


def stroke(points, width):
    """The outline of a line of points drawn `width` wide, with mitred corners."""
    points = [Vector(p) for p in points]
    left, right = [], []
    for i, at in enumerate(points):
        into = (at - points[i - 1]).normalized() if i else None
        out = (points[i + 1] - at).normalized() if i < len(points) - 1 else None
        if into is None:
            way, reach = out, width / 2
            at = at - out * (width / 2)
        elif out is None:
            way, reach = into, width / 2
            at = at + into * (width / 2)
        else:
            way = (into + out).normalized()
            reach = width / 2 / max(0.3, way.dot(into))
        normal = Vector((-way.y, way.x))
        left.append(tuple(at + normal * reach))
        right.append(tuple(at - normal * reach))
    return left + right[::-1]


def groove(solid, points, frame, origin, width=0.014, depth=0.012, both=True, colour=SEAM):
    """Cuts a thin dark groove (a door's or a lid's edge) along a line drawn on a plane of the solid."""
    cutter = prism(stroke(points, width), -depth, 0.4, colour, frame, origin)
    return cut(solid, mirrored(cutter) if both else cutter)


def side_plane(half, foot, lean):
    """The plane of a side that leans in by `lean` degrees from (x = half, z = foot), on the right:
    its origin and directions, for windows and grooves drawn as (y, height up the side)."""
    a = math.radians(lean)
    return (
        (Vector((0, 1, 0)), Vector((-math.sin(a), 0, math.cos(a))), Vector((math.cos(a), 0, math.sin(a)))),
        Vector((half, 0, foot)),
    )


def raked_plane(foot, top, facing=1):
    """The plane of a windscreen (`facing` 1) or a back window (-1) running from `foot` to `top`,
    each (y, z): its directions and origin, for outlines drawn as (x, distance up the glass),
    and its length."""
    up = Vector((0, top[0] - foot[0], top[1] - foot[1]))
    length = up.length
    up.normalize()
    outward = Vector((0, up.z, -up.y))
    if outward.y * facing < 0:
        outward = -outward
    return (Vector((1, 0, 0)), up, outward), Vector((0, foot[0], foot[1])), length


def star(arms, reach, half, turn=0.0):
    """The outline of a star of straight arms (six for the star of life), each `half` wide and `reach` long."""
    points = []
    for k in range(arms):
        a = turn + 2 * math.pi * k / arms
        out, side = Vector((math.cos(a), math.sin(a))), Vector((-math.sin(a), math.cos(a)))
        points.append(tuple(out * reach - side * half))
        points.append(tuple(out * reach + side * half))
        b = a + math.pi / arms
        points.append((math.cos(b) * half / math.sin(math.pi / arms), math.sin(b) * half / math.sin(math.pi / arms)))
    return points


def badge(outline, frame, origin, at, proud, colour, thick=0.004):
    """A thin flat shape standing just proud of a plane: `outline` is drawn round `at` on it."""
    return prism([(a + at[0], b + at[1]) for a, b in outline], proud - thick, proud, colour, frame, origin)


def clipped(outline, low, high):
    """An outline of (a, b) points cut down to what lies inside the box from `low` to `high`."""
    for axis, value, keep in ((0, low[0], 1), (0, high[0], -1), (1, low[1], 1), (1, high[1], -1)):
        kept = []
        for i, at in enumerate(outline):
            before = outline[i - 1]
            inside, was = (at[axis] - value) * keep >= 0, (before[axis] - value) * keep >= 0
            if inside != was:
                t = (value - before[axis]) / (at[axis] - before[axis])
                kept.append((before[0] + (at[0] - before[0]) * t, before[1] + (at[1] - before[1]) * t))
            if inside:
                kept.append(tuple(at[:2]))
        outline = kept
    return outline


def stripes(low, high, width, pitch, slant=1.0):
    """Slanted stripes filling the box from `low` to `high` on a plane, as outlines: each `width`
    across, `pitch` apart, leaning `slant` across for every one up (negative to lean the other way)."""
    height = high[1] - low[1]
    reach = abs(slant) * height
    outlines = []
    start = low[0] - reach
    while start < high[0] + reach:
        foot, top = (start, start + slant * height) if slant > 0 else (start + reach, start + reach + slant * height)
        outline = clipped([(foot, low[1]), (foot + width, low[1]), (top + width, high[1]), (top, high[1])], low, high)
        if len(outline) > 2:
            outlines.append(outline)
        start += pitch
    return outlines

