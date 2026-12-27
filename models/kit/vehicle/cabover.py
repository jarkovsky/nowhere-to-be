"""Lorries whose cab sits over their front wheels, each cab one smooth skin (see .skin) drawn from
photographs of a real one: `Cab` makes the skin from a few curves, and `highway_cab` is a whole
cab of today's long hauls. With them what such lorries share: their wheels, with smooth
road tyres, single in front and twinned behind, and the pieces that hang on a frame.

The heights and the lengths of a cab are given from the ground and from its front axle, `axle`
being where that is along the lorry.
"""
import math

import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .body import WELL
from .fittings import AMBER, SILVERED, WARM, aerial
from .lorries import disc_rim
from .skin import FAR_PANE, Skin, curve, in_order, shell, thinned, tidy_flat, whole
from .solids import FRONT, bar, box, cut, ink, join, lathe, mirrored, move, paint, pipe, prism, rounded, soften, sweep
from .wheel import GROOVE, RUBBER, TREAD, facing_left

__all__ = [
    'ALLOY', 'BLACK', 'CLEAR', 'Cab', 'FRAME', 'Facets', 'GLASS', 'GLOSS', 'GRILLE', 'PLASTIC', 'PLATE', 'axle_blocks', 'box_tank', 'boxy_cab', 'city_cab', 'fit_road_wheels', 'glazed',
    'highway_cab', 'inside_edge', 'moved', 'quarry_cab', 'road_wheel', 'shelf', 'square_arch', 'square_guard', 'strip', 'wrapped',
]

PLASTIC, GLOSS, BLACK, GRILLE = '#2b2f32', '#121518', '#1a1d20', '#101214'
GLASS, HOUSING, CLEAR, PLATE = '#1c2a33', '#5b666b', '#dfe5e6', '#23272a'
FRAME, ALLOY = '#2b2f31', '#b9bfc0'
# The angle for a thin bar to be shaded as a round one, which also makes it light.
ROUND = 100
DARK_LINE = '#1c1f21'


def moved(points, by):
    """An outline drawn from the front axle, as it lies along the lorry whose axle is at `by`."""
    return [(p[0] + by, *p[1:]) for p in points]


def inside_edge(points, by):
    """An open line of points moved sideways by `by`, to its left as one goes along it."""
    points = [Vector(p[:2]) for p in points]
    out = []
    for i, at in enumerate(points):
        into = (at - points[i - 1]).normalized() if i else (points[1] - at).normalized()
        away = (points[i + 1] - at).normalized() if i < len(points) - 1 else into
        way = (into + away).normalized()
        out.append(tuple(at + Vector((-way.y, way.x)) * (by / max(0.4, way.dot(into)))))
    return out


class Cab:
    """The skin of a cab. Curves of the height give how far ahead of the front axle its middle
    reaches (`front`), how far its corners stand behind that (`bow`), half its width (`half`) and
    where its back is (`back`); `roof` is the height of its roof along its middle. `row` is the
    shape of its face seen from above, as (share of the half width, share of the bow)."""

    ACROSS = 4
    ROW = [(0, 0), (0.32, 0.03), (0.62, 0.12), (0.83, 0.30), (0.94, 0.54), (0.985, 0.78), (1.0, 1.08)]
    TAIL = [(0.985, 0.008), (0.945, 0), (0.7, 0), (0.45, 0), (0.22, 0), (0, 0)]

    def __init__(self, axle, heights, front, bow, half, back, roof, row=None, along=(0.22, 0.45, 0.68, 0.90), folds=None, taper=0.0, crown=2.6):
        self.axle, self.heights = axle, heights
        self.front, self.bow, self.half, self.back, self.roof = front, bow, half, back, roof
        self.row, self.along, self.folds, self.taper, self.crown = row or self.ROW, along, folds or {}, taper, crown

    def nose(self, x, z, proud=0.0):
        """How far along the lorry the face is at a place across and up."""
        share = min(1.0, abs(x) / self.half(z))
        for (a0, b0), (a1, b1) in zip(self.row, self.row[1:]):
            if share <= a1:
                break
        back = b0 + (b1 - b0) * min(1.0, (share - a0) / (a1 - a0))
        return self.axle + self.front(z) - self.bow(z) * back + proud

    def across(self, z, half, proud, steps=6, drop=0.0):
        """A line of places over the face from side to side, `proud` of it, at height z and `drop` lower at its ends."""
        spots = []
        for k in range(steps + 1):
            u = 2 * k / steps - 1
            spots.append((half * u, self.nose(half * u, z, proud), z - drop * u * u))
        return spots

    def skin(self, colour, levels=1):
        belts = []
        for z in self.heights:
            front, bow, half, back = self.front(z), self.bow(z), self.half(z), self.back(z)
            belt = [(half * a, front - bow * b, z) for a, b in self.row]
            corner = belt[-1][1]
            belt += [(half * (1 + self.taper * t), corner + (back - corner) * t, z) for t in self.along]
            belt += [(half * (1 + self.taper) * a, back + b, z) for a, b in self.TAIL]
            belts.append([(x, y + self.axle, z) for x, y, z in belt])
        top = self.heights[-1]
        return Skin(shell(belts, self.ACROSS, self.ACROSS, lambda x, y, s, u: top + (self.roof(y - self.axle) - top) * (1 - u**self.crown), sharp=self.folds), colour, levels)


class Facets(Skin):
    """A body of flat plates, as a cab folded from sheet is: the plates that span `points`, given on
    the right-hand side only, their edges rounded by `edge`. It is printed on as any skin is."""

    def __init__(self, points, colour, edge=0.03, segments=2):
        solid = bmesh.new()
        for x, y, z in points:
            solid.verts.new((x, y, z))
            if x:
                solid.verts.new((-x, y, z))
        bmesh.ops.convex_hull(solid, input=solid.verts[:])
        loose = [v for v in solid.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(solid, geom=loose, context='VERTS')
        paint(solid, colour)
        tidy_flat(solid, 1.0)
        if edge:
            soften(solid, edge, segments, 12)
        in_order(solid)
        solid.normal_update()
        self.solid = solid
        self.tree = BVHTree.FromBMesh(solid)

    def normal(self, at, within=0.06):
        """Which way the plate at a place faces; where plates meet, between them."""
        close = self.tree.find_nearest_range(at, 0.0015)
        if not close:
            spot, normal, _, _ = self.tree.find_nearest(at, within)
            return normal
        ways = []
        for _, normal, _, _ in close:
            if all(normal.dot(other) < 0.999 for other in ways):
                ways.append(normal)
        ways.sort(key=lambda n: tuple(round(c, 4) for c in n))
        return sum(ways, Vector()).normalized()


def strip(m, places, width, depth, colour, part='trim', casts=False):
    """A flat bar along a line of places over a cab's face, `width` high and `depth` deep."""
    rings = []
    for x, y, z in places:
        rings.append([(x, y - depth / 2, z - width / 2), (x, y + depth / 2, z - width / 2), (x, y + depth / 2, z + width / 2), (x, y - depth / 2, z + width / 2)])
    m.add(part, sweep(rings, colour), ROUND, casts)


def shelf(m, cab, section, half, colour, part='trim', steps=8):
    """A visor or a lip across a cab's face: `section` is its outline as (how far proud of the face,
    height), and it runs out to `half` either side, bent as the face is."""
    rings = []
    for k in range((4 if m.far else steps) + 1):
        x = half * (2 * k / (4 if m.far else steps) - 1)
        fade = 1.0 - 0.5 * max(0.0, abs(x) / half - 0.85) / 0.15
        rings.append([(x, cab.nose(x, z, out * fade if out > 0 else out), z) for out, z in section])
    m.add(part, sweep(rings, colour), 35)


def glazed(m, body, band, view, panes, both=True, facing=0.3, seal=GLOSS, colour=GLASS, flat=1.0, where=None):
    """Windows, as Skin.glaze makes them, for panes that wrap far round a face."""
    faces = body.region(band, view, both, facing, where=where)
    if m.far:
        body.ink(faces, FAR_PANE)
        return
    body.sink(faces, 0.007, seal, seal)
    for pane in panes:
        glass = body.lift(body.region(pane, view, both, facing, where=lambda at: body.depth(at) > 0.0055 and (not where or where(at))), 0.003, colour, thick=0.003)
        m.add('glass', tidy_flat(glass, flat) if flat else glass, 60)


def spared(solid, flat):
    """Joins a plain cab's nearly flat faces, up to `flat` degrees, but keeps the curve of the dark seals behind
    its glass, through which a flat one would show."""
    seal = ink(GLOSS)
    solid.normal_update()
    loose = [e for e in solid.edges if all(f.material_index != seal for v in e.verts for f in v.link_faces)]
    bmesh.ops.dissolve_limit(solid, angle_limit=math.radians(flat), use_dissolve_boundaries=False, verts=list({v for e in loose for v in e.verts}), edges=loose, delimit={'MATERIAL'})
    return tidy_flat(solid, 7.0)


def cover(m, body, faces, colour, plain, proud=0.006, bevel=0.0):
    """A thin cover lying on the body, or on a plain cab its outline drawn there."""
    if plain:
        body.ink(faces, colour)
    else:
        m.add('trim', tidy_flat(body.lift(faces, proud, colour, bevel=bevel)), casts=False)


def wrapped(body, end, side, axle, facing=0.2, ahead=0.9):
    """The faces of a lamp that is drawn back round the corner of a cab's nose: its outline from the front,
    and from the side, there measured from the front axle."""
    near = lambda at: at.y > axle + ahead  # noqa: E731
    return list(dict.fromkeys(body.region(end, 'front', facing=facing, where=near) + body.region(moved(side, axle), 'side', facing=facing, where=lambda at: near(at) and abs(at.x) > 0.95)))


# --- Wheels ----------------------------------------------------------------------------------


def _tyre(radius, width, rim, sides, shift=0.0, bead=0.035):
    """A lorry's road tyre: a tread with a dark groove round it, and tall sides that swell a little."""
    half = width / 2
    tread = half - 0.03
    profile = [(rim, -(half - bead)), (radius, -tread), (radius, -0.012), (radius, 0.012), (radius, tread), (radius * 0.97, half - 0.004), (rim + (radius - rim) * 0.5, half), (rim, half - bead)]
    solid = lathe([(r, x + shift) for r, x in profile], sides, RUBBER, turn=-math.pi / 2)
    for face in solid.faces:
        if min(math.hypot(v.co.y, v.co.z) for v in face.verts) > radius * 0.995 * math.cos(math.pi / sides):
            xs = [v.co.x for v in face.verts]
            face.material_index = ink(GROOVE if max(xs) - min(xs) < 0.03 else TREAD)
    return solid


def road_wheel(radius, width, rim, colour=ALLOY, twin=False, windows=10, sides=21, plain=False, drawn=False):
    """A lorry's wheel: single, its disc standing out past the lip, or two side by side, `width` over
    both, the disc of the outer one a deep dish with the hub in it."""
    if plain:
        solid = lathe([(0, -width / 2), (radius, -width / 2), (radius, width / 2), (0, width / 2)], 9, RUBBER, turn=-math.pi / 2)
        return join(solid, lathe([(0, 0), (rim, 0), (rim, width / 2 + 0.01), (0, width / 2 + 0.01)], 7, colour))
    if not twin:
        return join(_tyre(radius, width, rim, sides), disc_rim(rim, width, colour, windows=windows, dish=0.035, crown=0.07, hub=0.1, cap=0.05, sunk=0 if drawn else 0.03))
    # The inner of the two is seen only by its tread: a plain drum behind the outer.
    each = width * 0.46
    solid = _tyre(radius, each, rim, sides, (width - each) / 2)
    join(solid, lathe([(0, -width / 2), (radius * 0.97, -width / 2), (radius, -width / 2 + 0.03), (radius, -width / 2 + each - 0.02), (0, -width / 2 + each - 0.02)], sides // 2, RUBBER, turn=-math.pi / 2))
    return join(solid, disc_rim(rim, width, colour, windows=min(windows, 8), dish=0.16, crown=0.03, hub=0.11, cap=0.12, sunk=0 if drawn else 0.03, slot=0.45))


def fit_road_wheels(m, axles, radius, rim, colour=ALLOY, **how):
    """Stands the wheels: `axles` are (letter, y, how far out, width, whether twinned) from the front.
    Wheels of one kind on one side share a mesh."""
    made = {}
    for letter, y, x, width, twin in axles:
        for side, sign in (('r', 1), ('l', -1)):
            name, at, kind = 'wheel.%s%s' % (letter, side), (sign * x, y, radius), (side, width, twin)
            if kind in made and not m.far:
                m.stand(name, None, at, like=made[kind])
                continue
            solid = road_wheel(radius, width, rim, colour, twin, plain=m.far, **how)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at, 60 if m.far else 40)
            made[kind] = name


# --- What hangs on the frame -------------------------------------------------------------------


def axle_blocks(m, y, low, high, x=0.42):
    """The blocks a steered axle's beam at the height `low` carries the frame's rails on, whose foot is at `high`."""
    if not m.far:
        m.add('trim', mirrored(box((0.08, 0.20, high - low + 0.04), (x, y, (low + high) / 2), FRAME)), ROUND)


def box_tank(m, front, back, low, high, out, deep=0.62, colour=ALLOY, straps=2, sides=(1, -1), cap=True):
    """A square-shouldered fuel tank along the side of the frame, held by dark straps."""
    outline = rounded([(out - deep, low, 0.06), (out, low, 0.12), (out, high, 0.12), (out - deep, high, 0.06)], 3)

    for side in sides:
        if m.far:
            m.add('trim', box((deep, front - back, high - low), (side * (out - deep / 2), (front + back) / 2, (low + high) / 2), colour))
            continue
        solid = prism([(a * side, b) for a, b in outline], back, front, colour, FRONT)
        m.add('trim', solid, 50)
        for k in range(straps):
            y = back + (front - back) * (k + 0.5) / straps
            band = prism([(a * side, b) for a, b in rounded([(out - deep - 0.01, low - 0.01, 0.06), (out + 0.01, low - 0.01, 0.13), (out + 0.01, high + 0.01, 0.13), (out - deep - 0.01, high + 0.01, 0.06)], 3)], y - 0.03, y + 0.03, FRAME, FRONT)
            m.add('trim', band, 50, casts=False)
        if cap:
            m.add('trim', move(lathe([(0, 0), (0.06, 0), (0.06, 0.04), (0, 0.04)], 8, BLACK, axis=2), (side * (out - deep * 0.4), front - 0.14, high - 0.005)))


# --- The cab of a long-haul tractor ------------------------------------------------------------

HIGHWAY = dict(
    heights=(0.36, 0.46, 0.60, 0.90, 1.18, 1.33, 1.62, 1.90, 2.18, 2.30, 2.62, 2.98, 3.18, 3.40, 3.54, 3.63),
    front=curve((0.36, 1.33), (0.50, 1.365), (1.33, 1.365), (1.90, 1.36), (2.20, 1.35), (2.32, 1.32), (3.0, 1.175), (3.2, 1.12), (3.42, 1.02), (3.55, 0.88), (3.63, 0.64)),
    bow=curve((0.36, 0.30), (1.9, 0.31), (2.3, 0.30), (3.0, 0.27), (3.63, 0.26)),
    half=curve((0.36, 1.235), (0.9, 1.25), (1.9, 1.25), (2.2, 1.242), (3.0, 1.185), (3.2, 1.165), (3.42, 1.125), (3.55, 1.06), (3.63, 0.95)),
    back=curve((0.36, -0.88), (1.5, -0.88), (2.6, -0.855), (3.2, -0.81), (3.5, -0.79), (3.63, -0.74)),
    roof=curve((0.64, 3.66), (0.2, 3.73), (-0.3, 3.765), (-0.75, 3.76)),
    taper=0.004,
)
# Seen from the side, from the front axle: the opening over the wheel and the foot of the cab behind it.
OPENING = [(0.68, 0.0), (0.68, 0.58), (0.65, 0.80), (0.58, 0.98), (0.44, 1.14), (0.24, 1.25), (0.0, 1.29), (-0.22, 1.28), (-0.38, 1.20), (-0.50, 1.09), (-0.60, 1.08), (-1.2, 1.13)]
DOOR_BAND = [(0.045, 3.00, 0.04), (0.50, 2.985), (0.76, 2.93), (0.90, 2.80), (1.02, 2.20), (1.06, 1.88), (0.86, 1.98), (0.74, 2.12), (0.045, 2.30, 0.03)]
DOOR_PANE = [(0.085, 2.96, 0.03), (0.50, 2.945), (0.73, 2.89), (0.85, 2.77), (0.94, 2.24), (0.76, 2.165), (0.085, 2.345, 0.03)]
REAR_BAND = [(-0.045, 2.995, 0.04), (-0.40, 2.995, 0.05), (-0.67, 2.62, 0.06), (-0.62, 2.50, 0.05), (-0.045, 2.355, 0.03)]
REAR_PANE = [(-0.075, 2.965, 0.03), (-0.385, 2.965, 0.04), (-0.635, 2.615, 0.05), (-0.595, 2.525, 0.03), (-0.075, 2.395, 0.02)]
# Seen from the front.
SCREEN = whole([(0, 2.30), (1.4, 2.325), (1.4, 3.005), (0, 3.005)])
SCREEN_BAND = whole([(0, 2.285), (1.4, 2.31), (1.4, 3.02), (0, 3.02)])
COWL = whole([(0, 1.80), (0.86, 1.80), (1.05, 1.86), (1.4, 1.94), (1.4, 2.31), (0, 2.285)])
BROW = whole([(0, 3.02), (1.4, 3.02), (1.4, 3.40), (1.02, 3.455, 0.08), (0, 3.485)])
UPPER = whole([(0, 1.625), (0.875, 1.612, 0.02), (0.845, 1.325), (0, 1.325)])
LOWER = whole([(0, 1.30), (0.84, 1.30), (0.805, 1.12), (0.685, 0.60, 0.05), (0.60, 0.535), (0, 0.515)])
LAMP = ([(0.905, 1.235), (1.4, 1.275), (1.4, 0.715), (0.735, 0.690)], [(1.085, 1.275), (1.6, 1.215), (1.6, 0.65), (1.05, 0.735)])
FOG = ([(0.79, 0.665), (1.4, 0.69), (1.4, 0.555), (0.735, 0.545)], [(1.02, 0.69), (1.6, 0.68), (1.6, 0.54), (1.02, 0.55)])


def highway_cab(m, axle, colour, part='painted', plain=False, livery=None):
    """The cab of a long-haul tractor of today: a tall upright box with rounded corners, a dark brow
    over the windscreen with a visor under it, a dark belt below the glass, a grille that narrows
    downwards between two lamps drawn back round the corners, and door windows whose sill falls
    away forwards. `plain` leaves out what only shows close by; `livery(body, cab)` prints on it
    before anything is fitted. Returns the cab."""
    far, few = m.far, 2 if plain else 4
    cab = Cab(axle, folds={5: 0.35, 8: 0.35}, **HIGHWAY)
    body = cab.skin(colour)
    m.skins.append(body)

    def side(points):
        return moved(points, axle)

    if livery:
        livery(body, cab)
    body.print(COWL, 'front', BLACK, both=False, facing=0.12, where=lambda at: at.y > axle + 0.9)
    body.print(side([(1.02, 1.93), (1.4, 1.93), (1.4, 2.32), (0.99, 2.32)]), 'side', BLACK, facing=0.2)
    body.print(BROW, 'front', BLACK if plain else GLOSS, both=False, facing=0.12, where=lambda at: at.y > axle + 0.78)
    if not far:
        lines = (
            [(0.0, 3.065), (0.0, 1.30)],
            [(-0.86, 3.13), (0.0, 3.065), (0.55, 3.045), (0.83, 2.98), (0.965, 2.82), (1.07, 2.30)],
            [(1.085, 1.90), (1.085, 1.33), (1.05, 1.24)],
            [(1.085, 1.33), (0.0, 1.615), (-0.86, 1.80)],
            [(1.05, 1.24), (0.35, 1.375), (0.0, 1.425), (-0.86, 1.52)],
        )
        for line in lines[:4] if plain else lines:
            body.seam(side(line), 'side', width=0.012)
        body.seam([(-1.4, 1.31), (-0.84, 1.31)], 'front', both=False)
        body.seam([(0.84, 1.31), (1.4, 1.31)], 'front', both=False)
        for z in () if plain else (1.6, 2.4, 3.1):
            body.seam([(-1.05, z), (1.05, z)], 'back', both=False, width=0.018)
    # The foot of the nose and the step behind it.
    body.print(side([(1.02, 0.0), (1.02, 0.74), (0.5, 0.74), (0.5, 0.0)]), 'side', PLASTIC, facing=0.3)
    body.print(whole([(0, 0.0), (1.4, 0.0), (1.4, 0.40), (0, 0.40)]), 'front', PLASTIC, both=False, facing=0.1)
    # The dark lip over the wheel, and then the opening itself, cut right through.
    lip = inside_edge(OPENING[1:-1], -0.05) + inside_edge(OPENING[1:-1], 0.006)[::-1]
    faces = body.region(side(lip), 'side', facing=0.2)
    if far:
        body.ink(faces, PLASTIC)
    else:
        lip = body.lift(body.ink(faces, PLASTIC), 0.016, thick=0.05, bevel=0 if plain else 0.006)
        m.add('trim', tidy_flat(lip, 10.0) if plain else lip, 50)
    cut(body.solid, prism(side([*OPENING, (-1.2, 0.0)]), -3, 3, WELL))

    glazed(m, body, side(DOOR_BAND), 'side', [side(DOOR_PANE)])
    glazed(m, body, side(REAR_BAND), 'side', [side(REAR_PANE)])
    glazed(m, body, SCREEN_BAND, 'front', [SCREEN], both=False, facing=0.12, where=lambda at: at.y > axle + 0.85)
    if far:
        body.print(UPPER, 'front', GRILLE, both=False)
        body.print(LOWER, 'front', GRILLE, both=False)
        body.ink(wrapped(body, *LAMP, axle), CLEAR)
    else:
        _highway_face(m, cab, body, plain)
        # The hollow the door's handle lies in.
        hollow = side([(0.36, 1.60), (0.05, 1.67), (0.04, 1.79), (0.24, 1.755)])
        cover(m, body, body.region(hollow, 'side'), GLOSS, plain, 0.004)
    m.add(part, thinned(body.solid, 340 if plain else 560) if far else spared(body.solid, 14.0) if plain else tidy_flat(body.solid, 2.6), 50)

    # The visor under the brow, in the colour of the cab, with a dark edge.
    shelf(m, cab, [(-0.02, 3.03), (0.07, 2.99), (0.115, 3.015), (0.075, 3.14), (-0.02, 3.17)], 1.10, colour, part)
    # The dark housings along the edges of the roof behind.
    side_edge = side([(0.02, 3.70), (-0.02, 3.57), (-0.20, 3.47), (-0.80, 3.455), (-0.80, 3.70)])
    wedge = prism(side_edge, 1.02, 1.165, BLACK)
    for v in wedge.verts:
        v.co.x -= 0.45 * max(0.0, v.co.z - 3.46)
    m.add('trim', mirrored(wedge if far or plain else soften(wedge, 0.03, 2)))
    if far:
        return cab
    if not plain:
        # Flaps that lead the wind from the cab's back to what is behind.
        flap = prism(side([(-0.84, 1.20), (-1.12, 1.30), (-1.06, 3.40), (-0.80, 3.50)]), 1.195, 1.225, colour)
        for v in flap.verts:
            v.co.x -= 0.085 * max(0.0, v.co.z - 1.9)
        m.add(part, mirrored(flap))
        for x in (-0.62, 0.62):
            m.add('trim', soften(box((0.10, 0.14, 0.05), (x, axle + 0.42, 3.73), BLACK), 0.012, 1))
        aerial(m, (0.62, axle + 0.40, 3.74), 0.4, 20)
        for x in (-0.86, 0.86):
            m.add('trim', box((0.17, 0.02, 0.075), (x, cab.nose(x, 3.33, 0.004), 3.33), CLEAR), casts=False)
    # The big mirrors: a rounded arm from the foot of the door's window up and round to its head.
    reach = 1.44
    m.add('trim', mirrored(pipe([(1.17, axle + 1.06, 1.98), (reach - 0.03, axle + 1.20, 2.20), (reach, axle + 1.20, 2.75), (reach - 0.06, axle + 1.14, 2.90), (1.13, axle + 1.02, 2.92)], 0.034, BLACK, 5 if plain else 6)), 70)
    for low, high in ((2.13, 2.40), (2.44, 2.86)):
        head = box((0.235, 0.12, high - low), (reach - 0.10, axle + 1.15, (low + high) / 2), colour if not plain and low > 2.4 else BLACK)
        for v in head.verts:
            if v.co.y > axle + 1.15:
                v.co.x = reach - 0.10 + (v.co.x - reach + 0.10) * 0.8
        m.add(part if not plain and low > 2.4 else 'trim', mirrored(head if plain else soften(head, 0.028, 2)))
        m.add('trim', mirrored(box((0.195, 0.01, high - low - 0.05), (reach - 0.10, axle + 1.085, (low + high) / 2), SILVERED)), ROUND if plain else 40)
    # The door handle, the wipers and the bright line under them.
    m.add('trim', mirrored(bar((1.262, axle + 0.30, 1.655), (1.262, axle + 0.08, 1.72), 0.03, 0.045, ALLOY)))
    for x0, x1 in ((-0.98, -0.12), (0.02, 0.88)):
        m.add('trim', bar((x0, cab.nose(x0, 2.40, 0.02), 2.375), (x1, cab.nose(x1, 2.36, 0.025), 2.36), 0.026, 0.02, GLOSS))
        m.add('trim', bar((x1, cab.nose(x1, 2.36, 0.02), 2.37), (x1 + 0.07, cab.nose(x1, 2.18, 0.02), 2.17), 0.045, 0.035, GLOSS))
        middle = (x0 + x1) / 2
        if not plain:
            m.add('trim', box((0.44, 0.05, 0.05), (middle, cab.nose(middle, 2.2, -0.005), 2.20), PLASTIC), casts=False)
    strip(m, cab.across(2.105, 0.90, 0.006, few), 0.022, 0.02, CLEAR)
    # The steps in the side of the nose.
    for z in (0.42, 0.72):
        m.add('trim', mirrored(soften(box((0.30, 0.36, 0.035), (1.115, axle + 0.84, z), ALLOY), 0.008, 1) if not plain else box((0.30, 0.36, 0.035), (1.115, axle + 0.84, z), ALLOY)))
    return cab


def _highway_face(m, cab, body, plain):
    """The grille in its two pieces, the lamps, and the small ones under them."""
    axle, few = cab.axle, 2 if plain else 4
    # The upper piece of the grille, with a bright edge along its top, ribbed across.
    body.sink(body.region(UPPER, 'front', both=False), 0.03, GRILLE, GRILLE)
    body.sink(body.region(LOWER, 'front', both=False), 0.035, GRILLE, GRILLE)
    strip(m, cab.across(1.605, 0.86, 0.004, few), 0.045, 0.03, CLEAR)
    ribs = (1.38, 1.44, 1.50, 1.555) if not plain else (1.45,)
    for z in ribs:
        strip(m, cab.across(z, 0.80, -0.018, few), 0.016, 0.02, '#4a5257')
    for z, half in ((1.245, 0.79), (1.185, 0.78)) if not plain else ((1.215, 0.78),):
        strip(m, cab.across(z, half, -0.022, few), 0.016, 0.02, '#4a5257')
    # The two mouths in the lower piece, each in a frame that narrows downwards.
    for top, foot, wide, narrow in ((1.115, 0.885, 0.70, 0.585), (0.815, 0.605, 0.60, 0.50)):
        line = [(-wide, top), (-narrow, foot), (narrow, foot), (wide, top)]
        places = [(x, cab.nose(x, z, -0.012), z) for x, z in line]
        m.add('trim', pipe([Vector(p) for p in places], 0.021, '#8e979b', 4, loop=True, turn=math.pi / 4), 70)
        for k in (1,) if plain else (1, 2):
            z = foot + (top - foot) * k / (2 if plain else 3)
            strip(m, cab.across(z, narrow + (wide - narrow) * k / (2 if plain else 3) - 0.03, -0.02, 2), 0.018, 0.02, '#3c4347')
    # The lamps: a clear cover drawn back round the corner, a bright line over it and down its inner
    # edge, and two lenses one above the other.
    cover(m, body, wrapped(body, *LAMP, axle), HOUSING, plain, bevel=0.004)
    line = wrapped(body, [(0.895, 1.262), (1.4, 1.302), (1.4, 1.225), (0.985, 1.190), (0.945, 1.10), (0.80, 0.72), (0.725, 0.690)], [(1.075, 1.30), (1.6, 1.245), (1.6, 1.175), (1.075, 1.225)], axle)
    cover(m, body, line, CLEAR, plain, 0.014)
    for outline in (
        [(0.985, 1.150), (1.135, 1.165), (1.115, 0.985), (0.925, 0.970)],
        [(0.905, 0.935), (1.105, 0.950), (1.085, 0.770), (0.840, 0.760)],
    ):
        m.add('lamp.head', tidy_flat(body.lift(body.region(outline, 'front', facing=0.2), 0.013, WARM), 3.0), casts=False)
    cover(m, body, wrapped(body, *FOG, axle), BLACK, plain)
    cover(m, body, body.region([(0.84, 0.645), (1.02, 0.655), (1.02, 0.575), (0.81, 0.565)], 'front', facing=0.2), CLEAR, plain, 0.012)
    cover(m, body, body.region(moved([(1.155, 1.07), (1.115, 1.075), (1.10, 0.90), (1.14, 0.895)], axle), 'side', facing=0.25), AMBER, plain, 0.012)


# --- The cab of a delivery lorry -----------------------------------------------------------------


def city_cab(m, axle, colour, low=0.24, lift=0.0, shift=0.0, back=-0.38, radius=0.39, bumper=None, brow=False, part='painted', plain=False, mirror=None):
    """The narrow cab of a delivery lorry of the 2010s: an upright face with a great windscreen, under it
    a black grille that narrows downwards below a bright chevron, a slim slot either side, and a
    deep bumper with two lamps one above the other at each end; the doors' windows step down
    towards the front. Heavier lorries wear the same cab `lift` higher, over bigger wheels, on a
    bumper as deep as that leaves room for and with steps in its side. `low` is the foot of the
    bumper, `shift` how far ahead of its place over the axle the cab stands, `back` where its
    back wall is, `bumper` the colour of the bumper and of the arches if not the cab's own, and
    `brow` puts a black visor over the windscreen. Returns the cab."""
    far, tall = m.far, lift > 0.2
    at = axle + shift
    own = bumper or colour
    seat = 0.66 + lift
    heights = [low, low + 0.10, (low + seat) / 2, seat - 0.02, seat + 0.025] + [z + lift for z in (0.90, 1.15, 1.36, 1.44, 1.80, 2.14, 2.27, 2.37, 2.43)]
    cab = Cab(
        at,
        heights,
        curve((low, 1.17), (low + 0.10, 1.265), (seat - 0.02, 1.27), (seat + 0.025, 1.238), (1.36 + lift, 1.228), (1.44 + lift, 1.205), (2.14 + lift, 1.045), (2.27 + lift, 0.985), (2.37 + lift, 0.88), (2.43 + lift, 0.70)),
        curve((low, 0.24), (1.4 + lift, 0.24), (2.43 + lift, 0.20)),
        curve((low, 1.11), (low + 0.1, 1.155), (seat - 0.02, 1.16), (seat + 0.025, 1.125), (1.44 + lift, 1.12), (2.14 + lift, 1.055), (2.27 + lift, 1.035), (2.37 + lift, 0.975), (2.43 + lift, 0.86)),
        curve((low, back), (1.6 + lift, back), (2.27 + lift, back + 0.02), (2.43 + lift, back + 0.08)),
        curve((0.70, 2.455 + lift), (0.2, 2.49 + lift), (-0.4, 2.49 + lift)),
        folds={3: 0.7, 4: 0.7, 8: 0.4, 11: 0.3},
        along=(0.16, 0.42, 0.70, 0.92),
        crown=3.2,
    )
    body = cab.skin(colour)
    m.skins.append(body)

    def side(points):
        return [(y + at, z + lift, *r) for y, z, *r in points]

    def front(points):
        return whole([(x, z + lift, *r) for x, z, *r in points])

    ahead = lambda spot: spot.y > at + 0.55  # noqa: E731
    # The bumper's colour, and the plain foot of the cab behind it.
    body.ink([f for f in body.solid.faces if max(v.co.z for v in f.verts) < seat + 0.004], own)
    if tall:
        body.print([(axle + 0.3, 0.0), (at + 0.99, 0.0), (at + 0.99, seat + 0.03), (axle + 0.3, seat + 0.03)], 'side', PLASTIC, facing=0.3)
    # The black about the windscreen and under it.
    edge = 1.37
    band = front([(0, edge), (0.95, edge + 0.01), (1.3, edge + 0.03), (1.3, 2.19), (0.90, 2.205, 0.05), (0, 2.215)])
    if brow:
        body.print(front([(0, 2.19), (1.3, 2.17), (1.3, 2.375), (0, 2.40)]), 'front', BLACK if plain else GLOSS, both=False, facing=0.12, where=lambda s: s.y > at + 0.72)
    if not far:
        for line in (
            [(-0.10, 2.255), (-0.10, 0.80)],
            [(1.03, 0.70), (1.03, 1.34), (1.02, 1.50), (0.88, 2.10), (0.80, 2.255)],
            [(1.03, 0.80), (0.42, 0.80)] if not tall else [(1.03, 0.76), (-0.10, 0.76)],
            [(1.03, 1.315), (back, 1.315)],
        ):
            body.seam(side(line), 'side', width=0.011)
        if not plain:
            # The dark gutter over the door.
            body.print(side([(back - 0.1, 2.262), (0.90, 2.262), (0.90, 2.29), (back - 0.1, 2.29)]), 'side', PLASTIC, facing=0.2)
        for way in (1, -1):
            body.seam([(way * 0.0, 1.305 + lift), (way * 1.3, 1.305 + lift)], 'front', both=False, width=0.009)
        for z in () if plain else (1.1, 1.8):
            body.seam([(-0.95, z + lift), (0.95, z + lift)], 'back', both=False, width=0.018)

    # The arch over the wheel, a piece of its own that stands out from the cab, and the room for it.
    grow = radius - 0.39
    r = radius + 0.10
    top = radius * 2 + (0.13 if not tall else 0.12)
    inner = [(r + 0.02, low + 0.06), (r + 0.02, radius), (r * 0.86, radius + (top - radius) * 0.62), (r * 0.52, top - 0.05), (0.0, top), (-r * 0.55, top - 0.03), (-r * 0.92, radius + (top - radius) * 0.62), (-r - 0.04, radius + 0.06)]
    outer = inside_edge(inner, 0.10 + grow * 0.25)
    cut(body.solid, prism(moved([*inside_edge(inner, 0.02), (-r - 0.8, radius + 0.06), (-r - 0.8, 0.0), (r + 0.02, 0.0)], axle), -3, 3, WELL))
    if back + at > axle - r - 0.05 or tall:
        cut(body.solid, prism([(at + back - 0.2, 0.0), (axle, 0.0), (axle, top), (axle - 0.1, 0.80 + lift - (0.0 if tall else 0.02)), (at + back - 0.2, 0.80 + lift - (0.0 if tall else 0.02))], -3, 3, WELL))
    arch = prism(moved(outer + inner[::-1], axle), 0.80, 1.17 + grow * 0.35, own)
    m.add(part, mirrored(arch if plain or far else soften(arch, 0.025, 2, 40)), 50)
    if not far:
        m.add('trim', mirrored(prism(moved(inside_edge(inner, 0.004) + inside_edge(inner, -0.02)[::-1], axle), 0.70, 1.12, PLASTIC)), 50)

    # The windows.
    glazed(m, body, band, 'front', [front([(0, 1.545), (0.95, 1.55), (1.3, 1.565), (1.3, 2.165), (0.90, 2.18, 0.04), (0, 2.19)])], both=False, facing=0.12, where=lambda s: s.y > at + 0.72, flat=7.0 if plain else 2.0)
    glazed(
        m,
        body,
        side([(-0.045, 2.215, 0.05), (0.78, 2.215, 0.04), (0.975, 1.47, 0.05), (0.575, 1.465, 0.10), (0.41, 1.645, 0.10), (-0.045, 1.645, 0.05)]),
        'side',
        [side([(-0.01, 2.18, 0.04), (0.755, 2.18, 0.03), (0.93, 1.505, 0.04), (0.595, 1.50, 0.08), (0.43, 1.68, 0.08), (-0.01, 1.68, 0.04)])],
    )

    # The face.
    grille = front([(0, 1.215), (0.66, 1.225), (0.71, 1.215), (0.575, 0.835, 0.03), (0, 0.815)])
    slot = [(0.905, 1.215 + lift), (0.955, 1.215 + lift), (0.915, 0.90 + lift), (0.89, 0.86 + lift), (0.775, 0.83 + lift)]
    chin = whole([(0, seat + 0.03), (0.75, seat + 0.03), (0.69, seat - 0.055), (0, seat - 0.075)])
    body.print(chin, 'front', colour, both=False)
    mouth = whole([(0, seat - 0.09), (0.70, seat - 0.07), (0.60 if tall else 0.68, low + 0.15), (0, low + 0.15)])
    body.print(slot, 'front', GRILLE, facing=0.2)
    lamp_top = seat - 0.07 if not tall else seat - 0.10
    lamp_foot = lamp_top - (0.125 if not tall else 0.19)
    lamp = [(0.74 if not tall else 0.77, lamp_top), (1.4, lamp_top + 0.005), (1.4, lamp_foot), (0.755 if not tall else 0.70, lamp_foot)]
    under = [(0.735, lamp_foot - 0.055), (1.4, lamp_foot - 0.05), (1.4, lamp_foot - 0.145), (0.70, lamp_foot - 0.145)] if not tall else [(0.70, lamp_foot - 0.11), (1.4, lamp_foot - 0.10), (1.4, lamp_foot - 0.22), (0.665, lamp_foot - 0.22)]
    if far:
        body.print(grille, 'front', GRILLE, both=False)
        body.print(mouth, 'front', PLASTIC, both=False)
        m.add('lamp.head', body.lift(body.region(lamp, 'front', facing=0.3), 0.008, WARM))
    else:
        body.sink(body.region(grille, 'front', both=False), 0.022, GRILLE, GRILLE)
        body.sink(body.region(mouth, 'front', both=False), 0.04, PLASTIC, PLASTIC)
        cover(m, body, body.region(lamp, 'front', facing=0.12, where=ahead), '#a3aeb3', plain, 0.004, 0.004)
        for x0, x1 in ((0.80, 0.915), (0.94, 1.055)):
            z0, z1 = lamp_foot + 0.02, lamp_top - 0.02
            m.add('lamp.head', tidy_flat(body.lift(body.region([(x0, z1), (x1, z1), (x1, z0), (x0, z0)], 'front', facing=0.12), 0.012, WARM), 3.0), casts=False)
        cover(m, body, body.region(under, 'front', facing=0.12, where=ahead), PLASTIC if tall else CLEAR, plain, 0.004)
        cover(m, body, body.region([(at + 1.0, lamp_top), (at + 1.045, lamp_top), (at + 1.045, lamp_foot), (at + 1.0, lamp_foot)], 'side', facing=0.2), AMBER, plain, 0.012)
    m.add(part, thinned(body.solid, 270 if plain else 420) if far else spared(body.solid, 14.0) if plain else tidy_flat(body.solid, 3.2), 50)

    # The bright chevron along the top of the grille, deepest in the middle.
    rings = []
    count = 4 if far or plain else 8
    for k in range(count + 1):
        x = 0.685 * (2 * k / count - 1)
        deep = 0.028 + 0.075 * (1 - abs(x) / 0.685) ** 0.8
        z = 1.222 + lift
        y = cab.nose(x, z, 0.008)
        rings.append([(x, y - 0.04, z - deep), (x, y, z - deep), (x, y + 0.004, z), (x, y - 0.04, z + 0.006)])
    m.add('trim', sweep(rings, '#8e9aa1'), ROUND if far else 40)
    if brow:
        shelf(m, cab, [(-0.02, 2.175 + lift), (0.075, 2.15 + lift), (0.10, 2.17 + lift), (0.055, 2.36 + lift), (-0.03, 2.42 + lift)], 1.0, GLOSS, steps=6 if plain else 8)
    if far:
        for x in (-1, 1):
            m.add('trim', box((0.2, 0.1, 0.62), (x * 1.30, at + 0.98, 1.86 + lift), BLACK))
        return cab
    # The ribs in the mouth of the bumper.
    for k in range(4 if tall else 2):
        z = seat - 0.16 - k * 0.085 if tall else low + 0.20 + k * 0.06
        wide = 0.66 - k * 0.012 if tall else 0.42
        strip(m, cab.across(z, wide, -0.02, 2 if plain else 4), 0.035 if tall else 0.016, 0.03, BLACK if tall else '#3c4347')
    # The mirrors: a tall head over a small one, on an arm that comes out of a black foot across the door's edge.
    y, reach, foot = at + 1.02, 1.30, 1.385 + lift
    foot_ = box((0.05, 0.36, 0.085), (1.125, at + 1.0, foot), BLACK)
    m.add('trim', mirrored(foot_ if plain else soften(foot_, 0.015, 1)))
    m.add('trim', mirrored(pipe([(1.12, y - 0.10, foot), (reach, y, foot + 0.03), (reach, y, 2.20 + lift), (1.03, y - 0.14, 2.22 + lift)], 0.019, BLACK, 5)), 70)
    heads = ((1.50, 1.70), (1.74, 2.13)) if not mirror else ((1.50, 2.13),)
    for z0, z1 in heads:
        head = box((0.215, 0.13, z1 - z0), (reach + 0.01, y + 0.01, (z0 + z1) / 2 + lift), mirror or BLACK)
        if not plain:
            soften(head, 0.03, 2)
        m.add('trim', mirrored(head))
        m.add('trim', mirrored(box((0.175, 0.01, z1 - z0 - 0.05), (reach + 0.01, y - 0.06, (z0 + z1) / 2 + lift), SILVERED)), ROUND if plain else 40)
    if not plain:
        m.add('trim', bar((0.98, at + 0.98, 2.20 + lift), (0.86, at + 1.22, 2.15 + lift), 0.035, 0.035, BLACK))
        m.add('trim', soften(box((0.22, 0.09, 0.13), (0.84, at + 1.24, 2.11 + lift), BLACK), 0.03, 1))
    # The door's handle, the wipers on their black sill, and the steps.
    handle = box((0.024, 0.10, 0.17), (1.124, at - 0.02, 1.14 + lift), BLACK)
    m.add('trim', mirrored(handle if plain else soften(handle, 0.01, 1)), casts=False)
    for x0, x1 in ((0.94, 0.12), (-0.02, -0.84)):
        m.add('trim', bar((x0, cab.nose(x0, 1.58 + lift, 0.02), 1.575 + lift), (x1, cab.nose(x1, 1.56 + lift, 0.025), 1.565 + lift), 0.026, 0.02, GLOSS))
        m.add('trim', bar((x0, cab.nose(x0, 1.57 + lift, 0.02), 1.58 + lift), (x0 - 0.12, cab.nose(x0, 1.45 + lift, 0.02), 1.42 + lift), 0.04, 0.03, GLOSS))
        middle = x0 - 0.32
        if not plain:
            m.add('trim', box((0.30, 0.05, 0.045), (middle, cab.nose(middle, 1.45 + lift, -0.004), 1.455 + lift), PLASTIC), casts=False)
    if tall:
        for z in (low + 0.12, low + 0.44, low + 0.74):
            m.add('trim', mirrored(soften(box((0.34, 0.34, 0.04), (1.02, at + 0.80, z), ALLOY), 0.008, 1)))
    else:
        m.add('trim', mirrored(box((0.12, 0.34, 0.03), (1.115, axle + 0.74, low + 0.14), ALLOY)))
    for x in (-0.78, 0.78):
        if not brow:
            m.add('trim', soften(box((0.12, 0.05, 0.035), (x, cab.nose(x, 2.31 + lift, 0.0), 2.31 + lift), BLACK), 0.01, 1), casts=False)
    return cab


# --- Two older cabs, folded from plates ------------------------------------------------------------


def square_arch(m, body, axle, opening, flange, colour, part='painted', proud=0.035, depth=3):
    """A flange standing out round a wheel's arch that is cut in straight lines, and then the arch itself:
    both outlines from the axle, the opening from foot to foot and the flange from edge to edge."""
    faces = body.region(moved(flange + opening[1:-1][::-1], axle), 'side', facing=0.5)
    if not m.far:
        m.add(part, tidy_flat(body.lift(faces, proud, colour, thick=0.03, bevel=proud * 0.6), 1.0), 30)
    cut(body.solid, prism(moved(opening, axle), -depth, depth, WELL))


def square_guard(m, body, axle, opening, flange, half, colour, part='painted'):
    """An arch cut in straight lines and the guard that frames it, a piece of its own that reaches
    below the cab's foot at either end and stands out to `half`."""
    guard = prism(moved(flange + opening[1:-1][::-1], axle), half - 0.42, half, colour)
    m.add(part, mirrored(guard if m.far else soften(guard, 0.02, 1, 40)), 30)
    # The hole in the body is a few millimetres wider than the guard's own, so that only the guard's edge shows.
    wider = [(y * 1.01, 0.5 + (z - 0.5) * 1.01) for y, z in opening]
    cut(body.solid, prism(moved(wider, axle), -3, 3, WELL))


def quarry_cab(m, axle, colour, bumper='#e6e3d8', guard=None, radius=0.52, part='painted'):
    """The cab of a heavy lorry for quarries and forests, of the 1980s: a face of slightly bent plates
    leaning back above and below its waist, one wide windscreen with round corners, three slots
    pressed into the panel under it, a slatted plate on each corner, a deep pale bumper with
    round lamps, and arches cut square. Returns how far ahead the bumper reaches."""
    far = m.far
    guard = guard or colour
    sit = radius - 0.52
    waist = [
        # height, middle of the face, its corner (across, along), the side (across, along)
        (0.94, 1.36, (1.05, 1.27), (1.21, 1.04)),
        (1.42, 1.42, (1.07, 1.33), (1.24, 1.08)),
        (1.86, 1.33, (1.07, 1.24), (1.24, 1.00)),
        (2.66, 1.05, (0.99, 0.96), (1.12, 0.76)),
        (2.84, 0.87, (0.86, 0.80), (1.00, 0.62)),
    ]
    points = []
    for z, middle, corner, side in waist:
        points += [(0.45, axle + middle, z + sit), (corner[0], axle + corner[1], z + sit), (side[0], axle + side[1], z + sit), (side[0] - 0.01, axle - 0.36, z + sit)]
    points.append((0.5, axle + 0.2, 2.875 + sit))
    points.append((0.5, axle - 0.3, 2.875 + sit))
    body = Facets(points, colour, 0 if far else 0.035, 1)

    def side(line):
        return [(y + axle, z + sit, *r) for y, z, *r in line]

    def front(line):
        return whole([(x, z + sit, *r) for x, z, *r in line])

    opening = [(-0.80, 0.0), (-0.80, radius + 0.22), (-0.38, radius * 2 + 0.12), (0.38, radius * 2 + 0.12), (0.78, radius + 0.26), (0.78, 0.0)]
    flange = [(-0.86, radius + 0.12), (-0.91, radius + 0.26), (-0.43, radius * 2 + 0.23), (0.43, radius * 2 + 0.23), (0.90, radius + 0.32), (0.90, radius + 0.10)]
    opening[1:1] = [(-0.80, radius + 0.12)]
    opening[-1:-1] = [(0.80, radius + 0.10)]
    if not far:
        for line in (
            [(0.10, 2.73), (0.10, 1.24), (0.40, 1.24)],
            [(1.00, 1.05), (1.02, 1.42), (0.94, 1.86), (0.70, 2.62), (0.62, 2.73), (-0.34, 2.73)],
        ):
            body.seam(side(line), 'side', width=0.013, facing=0.2)
        body.seam(front([(1.05, 1.86), (0, 1.86)])[:3], 'front', both=False, width=0.012)
        for z in (1.485, 1.325, 1.165, 1.005):
            body.print(front([(0, z), (1.0, z), (1.0, z + 0.014), (0, z + 0.014)]), 'front', DARK_LINE, both=False)
        # The slats in the corner plates.
        for k in range(6):
            z = 1.50 + k * 0.045 + sit
            body.print([(1.09, z), (1.21, z), (1.21, z + 0.018), (1.09, z + 0.018)], 'front', DARK_LINE, facing=0.2)
    # The slots under the windscreen, each a little narrower than the one above.
    for k, half in enumerate((0.42, 0.40, 0.38)):
        z = 1.355 - 0.16 * k
        slot = body.region(front([(0, z + 0.05), (half, z + 0.05), (half - 0.02, z - 0.045), (0, z - 0.045)]), 'front', both=False)
        if far:
            body.ink(slot, GRILLE)
        else:
            body.sink(slot, 0.03, GRILLE, GRILLE)
    square_guard(m, body, axle, opening, flange, 1.262, guard, part)
    glazed(m, body, front([(0, 1.90), (1.045, 1.90, 0.12), (0.965, 2.69, 0.12), (0, 2.69)]), 'front', [front([(0, 1.935), (1.01, 1.935, 0.10), (0.93, 2.655, 0.10), (0, 2.655)])], both=False)
    glazed(m, body, side([(0.14, 1.92, 0.04), (0.14, 2.63, 0.06), (0.63, 2.63, 0.05), (0.88, 1.92, 0.04)]), 'side', [side([(0.17, 1.95, 0.02), (0.17, 2.60, 0.04), (0.50, 2.60), (0.50, 1.95)]), side([(0.54, 1.95), (0.54, 2.60), (0.61, 2.60, 0.02), (0.835, 1.95, 0.02)])])
    m.add(part, body.solid if far else tidy_flat(body.solid, 1.0), 25)

    # The bumper: a deep channel whose ends are drawn back, with a lamp and an amber one let into each.
    low, high, ahead = 0.60 + sit, 0.92 + sit, axle + 1.50
    beam = Facets([(1.06, ahead, high), (1.06, ahead - 0.03, low), (1.24, ahead - 0.22, high), (1.22, ahead - 0.24, low), (1.24, ahead - 0.46, high), (1.22, ahead - 0.46, low), (0.95, ahead - 0.2, high), (0.95, ahead - 0.2, low)], bumper, 0 if far else 0.02, 1)
    if far:
        m.add('trim', beam.solid, 30)
        m.add('lamp.head', mirrored(box((0.2, 0.03, 0.2), (0.80, ahead + 0.005, (low + high) / 2), WARM)))
        return 1.50
    beam.print([(-0.30, low + 0.09), (0.30, low + 0.09), (0.30, low + 0.24), (-0.30, low + 0.24)], 'front', PLATE, both=False)
    beam.print([(0.40, low + 0.15), (0.56, low + 0.15), (0.56, low + 0.21), (0.40, low + 0.21)], 'front', GRILLE)
    m.add('trim', tidy_flat(beam.solid, 1.0), 30)
    for x, r, colour_ in ((0.76, 0.10, WARM), (0.945, 0.062, AMBER)):
        back = 0.0
        ring = lathe([(0, 0), (r + 0.014, 0), (r + 0.010, 0.012), (0, 0.012)], 12, BLACK, axis=1)
        m.add('trim', mirrored(move(ring, (x, ahead - 0.012 - back, low + 0.165))), 50, casts=False)
        lens = lathe([(0, 0), (r, 0), (r * 0.92, 0.020), (0, 0.028)], 12, colour_, axis=1)
        m.add('lamp.head' if colour_ == WARM else 'trim', mirrored(move(lens, (x, ahead - 0.006 - back, low + 0.165))), 50)
    # A flap behind the wheel, which hides what stands on the frame.
    m.add('trim', mirrored(box((0.84, 0.02, 0.74), (0.79, axle - 0.70, radius + 0.40), PLASTIC)), ROUND)
    # Three wipers, steps under the doors, and mirrors on bowed tubes.
    slope = (1.33 - 1.05) / (2.66 - 1.86)
    for x in (0.78, 0.18, -0.42):
        foot, tip = (x, 1.90), (x - 0.38, 2.12)
        ends = [Vector((a, axle + 1.33 - (z - 1.86) * slope + (0.02 if abs(a) < 0.5 else 0.01), z + sit)) for a, z in (foot, tip)]
        m.add('trim', bar(*ends, 0.024, 0.018, GLOSS), ROUND)
    m.add('trim', mirrored(box((0.22, 0.34, 0.03), (1.10, axle + 0.98, 0.60 + sit), FRAME)), ROUND)
    m.add('trim', mirrored(box((0.03, 0.30, 0.42), (1.18, axle + 0.98, 0.78 + sit), FRAME)))
    m.add('trim', mirrored(box((0.02, 0.15, 0.055), (1.243, axle + 0.24, 1.66 + sit), BLACK)))
    y, reach = axle + 1.04, 1.38
    m.add('trim', mirrored(pipe([(1.20, y - 0.06, 1.80 + sit), (reach, y, 1.86 + sit), (reach, y, 2.56 + sit), (1.10, y - 0.24, 2.60 + sit)], 0.016, BLACK, 4)), ROUND)
    m.add('trim', mirrored(soften(box((0.19, 0.08, 0.40), (reach - 0.01, y + 0.01, 2.22 + sit), BLACK), 0.03, 1)))
    m.add('trim', mirrored(box((0.155, 0.01, 0.35), (reach - 0.01, y - 0.035, 2.22 + sit), SILVERED)))
    return 1.50


def boxy_cab(m, axle, colour, bumper='#b8bcb5', guard=None, radius=0.48, part='painted'):
    """The square cab of a delivery lorry of the 1980s: flat plates with crisp edges, a windscreen nearly
    as wide as the cab, a plain panel under it, then a ribbed black grille right across with an
    amber lamp on top of a square one at each end, and a strip of glass at the front of each door
    that runs down below the window. Returns how far ahead the bumper reaches."""
    far = m.far
    guard = guard or colour
    waist = [(0.92, 1.20, 1.12), (1.30, 1.225, 1.15), (1.64, 1.19, 1.15), (2.46, 0.95, 1.07), (2.60, 0.80, 1.00)]
    points = []
    for z, ahead, half in waist:
        points += [(0.6, axle + ahead + 0.02, z), (half - 0.10, axle + ahead, z), (half, axle + ahead - 0.12, z), (half, axle - 0.40, z)]
    points += [(0.5, axle + 0.3, 2.64), (0.5, axle - 0.3, 2.64)]
    body = Facets(points, colour, 0 if far else 0.03, 1)

    def side(line):
        return [(y + axle, z, *r) for y, z, *r in line]

    if not far:
        body.seam(side([(-0.06, 2.50), (-0.06, 1.14), (0.62, 1.14)]), 'side', width=0.012, facing=0.2)
        body.seam(side([(1.04, 1.0), (1.05, 1.62), (0.79, 2.50), (-0.38, 2.50)]), 'side', width=0.012, facing=0.2)
        body.seam([(-1.3, 1.635), (1.3, 1.635)], 'front', both=False, width=0.012)
    # The grille from side to side, and the lamps in its ends.
    band = body.region(whole([(0, 1.285), (1.045, 1.285), (1.045, 0.945), (0, 0.945)]), 'front', both=False)
    opening = [(-0.74, 0.0), (-0.74, radius + 0.18), (-0.40, radius * 2 + 0.10), (0.36, radius * 2 + 0.10), (0.70, radius + 0.22), (0.74, 0.0)]
    flange = [(-0.72, radius + 0.06), (-0.78, radius + 0.20), (-0.44, radius * 2 + 0.21), (0.42, radius * 2 + 0.21), (0.80, radius + 0.27), (0.86, radius + 0.04)]
    opening[1:3] = [(-0.62, radius + 0.04), (-0.67, radius + 0.17), (-0.38, radius * 2 + 0.10)]
    opening[-2:] = [(0.70, radius + 0.22), (0.76, radius + 0.04), (0.76, 0.0)]
    if far:
        body.ink(band, GRILLE)
        m.add('lamp.head', mirrored(box((0.2, 0.03, 0.15), (0.90, axle + 1.215, 1.03), WARM)))
    else:
        body.sink(band, 0.02, GRILLE, PLASTIC)
        for z in (0.985, 1.05, 1.115, 1.18, 1.245):
            m.add('trim', box((1.52, 0.03, 0.034), (0, axle + 1.214, z), '#33383b'), ROUND, casts=False)
        m.add('trim', mirrored(box((0.25, 0.04, 0.325), (0.905, axle + 1.195, 1.115), '#8e979b')), casts=False)
        m.add('lamp.head', mirrored(soften(box((0.205, 0.03, 0.16), (0.905, axle + 1.215, 1.045), WARM), 0.012, 1)))
        m.add('trim', mirrored(box((0.225, 0.03, 0.085), (0.905, axle + 1.213, 1.215), AMBER)), casts=False)
    square_guard(m, body, axle, opening, flange, 1.195, guard, part)
    screen = [(0, 1.70), (1.03, 1.70, 0.04), (0.955, 2.455, 0.05), (0, 2.455)]
    pane = [(0, 1.735), (0.995, 1.735, 0.03), (0.925, 2.42, 0.04), (0, 2.42)]
    glazed(m, body, whole(screen), 'front', [whole(pane)], both=False)
    glazed(m, body, side([(-0.02, 1.77, 0.03), (-0.02, 2.42, 0.05), (0.56, 2.42), (0.565, 1.77)]), 'side', [side([(0.01, 1.80, 0.02), (0.01, 2.39, 0.03), (0.53, 2.39), (0.53, 1.80)])])
    glazed(m, body, side([(0.60, 1.30, 0.03), (0.60, 2.42, 0.02), (0.715, 2.42, 0.03), (0.885, 1.75), (0.80, 1.30, 0.04)]), 'side', [side([(0.625, 1.33, 0.02), (0.625, 2.39), (0.70, 2.39, 0.02), (0.855, 1.75), (0.775, 1.33, 0.03)])])
    m.add(part, body.solid if far else tidy_flat(body.solid, 1.0), 25)
    low, high, ahead = 0.57, 0.87, axle + 1.42
    beam = Facets([(1.02, ahead, high), (1.02, ahead - 0.02, low), (1.19, ahead - 0.12, high), (1.18, ahead - 0.14, low), (1.19, ahead - 0.36, high), (1.18, ahead - 0.36, low)], bumper, 0 if far else 0.02, 1)
    if far:
        m.add('trim', beam.solid, 30)
        return 1.42
    beam.print([(-0.14, low + 0.12), (0.14, low + 0.12), (0.14, low + 0.19), (-0.14, low + 0.19)], 'front', GRILLE, both=False)
    m.add('trim', tidy_flat(beam.solid, 1.0), 30)
    m.add('trim', mirrored(box((0.16, 0.34, 0.03), (1.08, axle + 0.93, 0.56), FRAME)), ROUND)
    m.add('trim', box((2.0, 0.10, 0.30), (0, axle + 1.08, 0.84), PLASTIC))
    m.add('trim', mirrored(box((0.02, 0.13, 0.12), (1.153, axle + 0.05, 1.47), BLACK)))
    slope = (1.19 - 0.95) / (2.46 - 1.64)
    for x in (0.55, -0.35):
        ends = [Vector((a, axle + 1.22 - (z - 1.64) * slope + 0.015, z)) for a, z in ((x, 1.70), (x - 0.52, 1.83))]
        m.add('trim', bar(*ends, 0.022, 0.018, GLOSS), ROUND)
        m.add('trim', box((0.05, 0.04, 0.05), ends[0], GLOSS), ROUND)
    y, reach = axle + 0.96, 1.33
    m.add('trim', mirrored(pipe([(1.14, y - 0.06, 1.72), (reach, y, 1.76), (reach, y, 2.0)], 0.018, BLACK, 4)), ROUND)
    m.add('trim', mirrored(soften(box((0.19, 0.09, 0.38), (reach - 0.01, y + 0.01, 2.02), BLACK), 0.025, 1)))
    m.add('trim', mirrored(box((0.155, 0.01, 0.33), (reach - 0.01, y - 0.04, 2.02), SILVERED)))
    return 1.42
