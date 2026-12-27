"""Vans whose bodies are smooth skins (see .skin), each traced from one real van and shared by
several vehicles: `one_box`, a rounded camper of the sixties with its engine in the tail, a
windscreen in two flat panes and a V down its face; and `LoadVan`, a high-roofed panel van of today.
"""
import math

import bmesh
from mathutils import Vector

from .body import arches
from .fittings import AMBER, RED, WARM, WHITE, aerial, flip
from .skin import Skin, curve, shell, thinned, tidy_flat, whole
from .solids import ABOVE, bar, box, ink, join, lathe, mirrored, move, paint, pipe, prism, rounded, soften, sweep
from .wheel import facing_left, wheel

# --- The camper of the sixties ----------------------------------------------------------------
# Its wheels, and the openings over them: a round one in front, a low flat one behind.
OLD_AXLE, OLD_TRACK, OLD_RADIUS, OLD_TYRE, OLD_RIM = 1.2, 0.685, 0.345, 0.175, 0.2
FRONT_ARCH = dict(half=0.405, rise=0.415, power=2.15)
REAR_ARCH = dict(half=0.435, rise=0.275, power=4.2)
# The line round its waist, where its two colours meet, and how low the upper one comes down the
# face: seen from the front, from the middle out.
WAIST = 1.205
VEE = [(0, 0.560), (0.030, 0.566), (0.055, 0.590), (0.085, 0.640), (0.125, 0.71), (0.19, 0.80), (0.28, 0.905), (0.40, 1.01), (0.53, 1.095), (0.66, 1.160), (0.78, 1.198), (0.86, WAIST)]

# How far forward the middle of its front reaches at each height, how far its corners stand
# behind that, half its width, and where its back is.
OLD_FRONT = curve((0.36, 2.035), (0.46, 2.055), (0.60, 2.066), (0.80, 2.058), (0.935, 2.04), (1.035, 2.012), (1.16, 1.970), (1.26, 1.930), (1.32, 1.905), (1.36, 1.872), (1.72, 1.665), (1.745, 1.675), (1.81, 1.625), (1.885, 1.45))
OLD_BOW = curve((0.36, 0.38), (0.80, 0.40), (1.20, 0.37), (1.36, 0.22), (1.72, 0.18), (1.81, 0.24), (1.885, 0.30))
OLD_HALF = curve((0.36, 0.838), (0.55, 0.86), (0.90, 0.875), (1.20, 0.872), (1.34, 0.852), (1.72, 0.772), (1.745, 0.785), (1.81, 0.755), (1.885, 0.62))
OLD_BACK = curve((0.36, -1.935), (0.54, -1.96), (0.91, -1.972), (1.21, -1.955), (1.36, -1.93), (1.60, -1.875), (1.73, -1.835), (1.745, -1.845), (1.81, -1.79), (1.885, -1.60))
OLD_HEIGHTS = (0.36, 0.46, 0.63, 0.84, 1.035, 1.22, 1.315, 1.365, 1.55, 1.715, 1.745, 1.81, 1.885)
OLD_FOLDS = {6: curve((1.5, 0), (1.7, 0.45)), 7: curve((1.5, 0), (1.7, 0.45)), 10: 0.5}
# Its columns: across the front as shares of the half width and of the bow, round below the
# screen (the first share) and flat in two halves beside it (the second), then along the side.
OLD_FRONT_ROW = [(0, 0, 0), (0.25, 0.035, 0.12), (0.50, 0.14, 0.27), (0.73, 0.32, 0.43), (0.90, 0.56, 0.60), (0.978, 0.80, 0.80)]
OLD_SIDE_ROW = [0.0, 0.10, 0.34, 0.62, 0.88, 1.0]
OLD_BACK_ROW = [(0.965, 0.13), (0.88, 0.05), (0.62, 0.012), (0.30, 0), (0, 0)]


def old_shell():
    belts = []
    flat = curve((1.30, 0.0), (1.40, 1.0), (1.72, 1.0), (1.85, 0.2))
    for z in OLD_HEIGHTS:
        front, bow, half, back = OLD_FRONT(z), OLD_BOW(z), OLD_HALF(z), OLD_BACK(z)
        f = flat(z)
        belt = [(half * a, front - bow * (b * (1 - f) + c * f), z) for a, b, c in OLD_FRONT_ROW]
        start, end = front - bow * 1.12, back + 0.30
        belt += [(half, start + (end - start) * t, z) for t in OLD_SIDE_ROW]
        belt += [(half * a, back + b, z) for a, b in OLD_BACK_ROW]
        belts.append(belt)
    return shell(belts, 4, 4, lambda x, y, s, u: 1.885 + 0.075 * (1 - u**2.2) * min(1.0, 4 * s + 0.3, 4 * (1 - s) + 0.3), sharp=OLD_FOLDS)


# --- What is printed on it and stands on it, seen from the side (y, z), the front or the back (x, z).
OLD_SCREEN = [(0.030, 1.392, 0.03), (0.700, 1.385, 0.06), (0.648, 1.690, 0.06), (0.030, 1.697, 0.03)]
OLD_DOOR_GLASS = [(0.830, 1.352, 0.03), (0.830, 1.688, 0.03), (1.525, 1.688, 0.03), (1.685, 1.352, 0.03)]
OLD_DOOR_PANES = [
    [(0.845, 1.367, 0.02), (0.845, 1.673, 0.02), (1.352, 1.673), (1.478, 1.367)],
    [(1.505, 1.367), (1.380, 1.673), (1.515, 1.673, 0.02), (1.660, 1.367, 0.02)],
]
OLD_SIDE_GLASS = [[(y, 1.350, 0.045), (y, 1.690, 0.045), (y + 0.465, 1.690, 0.045), (y + 0.465, 1.350, 0.045)] for y in (0.220, -0.380, -0.980)]
OLD_BACK_GLASS = whole([(0, 1.370), (0.545, 1.370, 0.07), (0.525, 1.672, 0.07), (0, 1.678)])
CHROME, SEAL, OLD_GLASS, UNDER = '#c8cccb', '#23282b', '#22323a', '#202325'


def inset(outline, by):
    """An outline drawn in by about `by`, about its own middle."""
    middle = [(min(p[k] for p in outline) + max(p[k] for p in outline)) / 2 for k in (0, 1)]
    half = [(max(p[k] for p in outline) - min(p[k] for p in outline)) / 2 for k in (0, 1)]
    return [tuple(middle[k] + (p[k] - middle[k]) * (1 - by / half[k]) for k in (0, 1)) + tuple(max(0.0, r - by) for r in p[2:]) for p in outline]


def foot_of_upper(x):
    """How low the upper colour comes down the face at `x` from the middle."""
    x = abs(x)
    for (x0, z0), (x1, z1) in zip(VEE, VEE[1:]):
        if x < x1:
            return z0 + (z1 - z0) * (x - x0) / (x1 - x0)
    return WAIST


def is_upper(at):
    return at.z > (foot_of_upper(at.x) if at.y > 1.2 else WAIST)


def in_two(solid, upper):
    """Parts a skin in two closed solids along a line already printed on it: the faces whose
    middles `upper` accepts, and the rest. What closes them lies inside, out of sight."""
    other = solid.copy()
    for part, keep in ((solid, False), (other, True)):
        gone = [f for f in part.faces if upper(f.calc_center_median()) != keep]
        bmesh.ops.delete(part, geom=gone, context='FACES')
        rim = [e for e in part.edges if len(e.link_faces) == 1]
        # A fan from one place in the middle: no line of it can fall on an edge of the skin.
        middle = part.verts.new((0, 0, WAIST - 0.1))
        for edge in rim:
            loop = edge.link_loops[0]
            made = part.faces.new((loop.link_loop_next.vert, loop.vert, middle))
            made.material_index = edge.link_faces[0].material_index
        part.normal_update()
    return solid, other


def band_of(body, low, high):
    """The faces of a skin between two heights, all the way round it."""
    line = [(-4, low), (4, low), (4, high), (-4, high)]
    faces = []
    for view in ('side', 'front', 'back'):
        faces += body.region(line, view, both=view == 'side', facing=0.05)
    return [f for f in dict.fromkeys(faces) if f.is_valid]


def round_blade(at, low, high, colour, far, fine=True):
    """A bumper bar that follows `at`, points (x, y, out x, out y) from the middle round to one side:
    its section is rounded and it stands out by about 7 cm."""
    middle, half = (low + high) / 2, (high - low) / 2
    section = [(-0.03, -half * 0.8), (0.03, -half), (0.065, -half * 0.55), (0.075, 0), (0.065, half * 0.55), (0.03, half), (-0.03, half * 0.8)]
    if not fine:
        section = [(-0.03, -half * 0.8), (0.045, -half * 0.9), (0.075, -half * 0.3), (0.075, half * 0.3), (0.045, half * 0.9), (-0.03, half * 0.8)]
    if far:
        section = [(-0.03, -half), (0.065, -half * 0.8), (0.065, half * 0.8), (-0.03, half)]
    if far:
        at = at[::2] + at[-1:]
    row = [(-x, y, -a, b) for x, y, a, b in reversed(at) if x > 1e-6] + list(at)
    rings = [[(x + a * out, y + b * out, middle + up) for out, up in section] for x, y, a, b in row]
    return sweep([[Vector(p) for p in ring] for ring in rings], colour)


def along_belt(z, ends, back=False):
    """Points along the skin's plan at height `z` from the middle of its front (or back) round to where
    the side reaches `ends`, with the way each faces."""
    half, bow = OLD_HALF(z), OLD_BOW(z)
    if back:
        plan = [(half * a, OLD_BACK(z) + b) for a, b in reversed(OLD_BACK_ROW)] + [(half, OLD_BACK(z) + 0.30), (half, ends)]
    else:
        plan = [(half * a, OLD_FRONT(z) - bow * b) for a, b, _ in OLD_FRONT_ROW] + [(half, OLD_FRONT(z) - bow * 1.12), (half, ends)]
    row = []
    for i, (x, y) in enumerate(plan):
        (x0, y0), (x1, y1) = plan[max(0, i - 1)], plan[min(len(plan) - 1, i + 1)]
        a, b = (y0 - y1, x1 - x0) if not back else (y1 - y0, x0 - x1)
        if i == 0:
            a = 0.0
        long = math.hypot(a, b)
        row.append((x, y, a / long, b / long))
    return row


def round_eye(m, part, body, at, radius, lens, rim, sides, front=True, dome=0.45, tall=1.0, out=0.0):
    """A round lamp in a bright rim on the face or the tail: `at` is (x, z), and it faces straight
    ahead or straight back, as the real one does, whatever way the skin turns there."""
    x, z = at
    y = surface(body, x, z, front) + (out if front else -out)
    glass = lathe([(0, -0.05), (radius * 0.93, -0.05), (radius * 0.93, 0.012), (radius * 0.6, 0.012 + radius * dome * 0.6), (0, 0.012 + radius * dome)], 8 if m.far else sides, lens, axis=1)
    solids = [(part, glass)]
    if rim and not m.far:
        solids.append(('trim', lathe([(radius * 0.9, -0.08), (radius * 1.14, -0.08), (radius * 1.12, 0.0), (radius, 0.022), (radius * 0.9, 0.012)], sides, rim, axis=1)))
    for name, solid in solids:
        for v in solid.verts:
            v.co.z *= tall
        if not front:
            flip(solid)
        m.add(name, mirrored(move(solid, (x, y, z))), 50, casts=False)


def surface(body, x, z, front=True):
    """How far forward (or back) the skin reaches at a place seen from the front."""
    way = 1 if front else -1
    hit = body.tree.ray_cast(Vector((x, way * 4, z)), Vector((0, -way, 0)))
    return hit[0].y


def glazed(m, body, band, view, panes, seal, colour=OLD_GLASS, both=True, facing=0.35, flat=1.2, steps=3):
    """Windows as Skin.glaze sets them, the glass standing a little clearer of the rubber it lies on:
    on a body as curved as these it would come through."""
    if m.far:
        return body.glaze(m, band, view, panes, seal, colour, both, facing)
    body.sink(body.region(band, view, both, facing, steps), 0.014, seal, seal)
    for pane in panes:
        m.add('glass', tidy_flat(body.lift(body.region(pane, view, both, facing, steps), 0.009, colour, thick=0.003), flat), 60)


def flank(body, y, z):
    """How far out the skin reaches at a place seen from the side."""
    return body.tree.ray_cast(Vector((4, y, z)), Vector((-1, 0, 0)))[0].x


def one_box(m, colour, cream, fine=True):
    """The camper of the sixties up to the edge of its roof, whole: `colour` below the waist and `cream`
    above it and down the face to a point. `fine` is whether it carries the small details of one
    that is driven; its bumpers then have the uprights and tubes of the export model. What stands on the roof is
    the caller's. Hands back the body's skin."""
    far = m.far
    body = Skin(old_shell(), colour)
    m.skins.append(body)
    axles = ((OLD_AXLE, FRONT_ARCH), (-OLD_AXLE, REAR_ARCH))

    # The upper colour, down to the waist and, on the face, to the point of the V.
    body.print([(1.2, 4), (1.2, WAIST), (-4, WAIST), (-4, 4)], 'side', cream, facing=0.02)
    body.print([(-2, 4), (2, 4), (2, WAIST), (-2, WAIST)], 'back', cream, both=False, facing=0.02)
    body.print([(1.4, 4), *((x, z) for x, z in reversed(VEE)), *((-x, z) for x, z in VEE[1:]), (-1.4, 4)], 'front', cream, both=False, facing=0.02)
    for face in body.solid.faces:
        if is_upper(face.calc_center_median()):
            face.material_index = ink(cream)
        elif face.material_index == ink(cream):
            face.material_index = ink(colour)
    if not far:
        old_seams(body, fine)
    for y, like in axles:
        arches([body.solid], [(y, OLD_RADIUS)], inner=0.50, far=far, steps=14 if fine else 10, **like)

    # The windows: two flat panes in the face, the cab doors', three along each side and the tail's.
    pane, steps = [inset(OLD_SCREEN, 0.018)], 3 if fine else 2
    glazed(m, body, OLD_SCREEN, 'front', pane, SEAL, facing=0.2, flat=1.2 if fine else 3.0, steps=steps)
    glazed(m, body, OLD_DOOR_GLASS, 'side', OLD_DOOR_PANES, cream, flat=3.0 if fine else 6.0, steps=steps)
    for glass in OLD_SIDE_GLASS:
        glazed(m, body, glass, 'side', [inset(glass, 0.016)], SEAL, flat=4.0 if fine else 8.0, steps=steps)
    glazed(m, body, OLD_BACK_GLASS, 'back', [inset(OLD_BACK_GLASS, 0.018)], SEAL, both=False, flat=1.2 if fine else 3.0, steps=steps)
    if fine and not far:
        # Curtains drawn back at the windows behind the doors.
        for glass in OLD_SIDE_GLASS:
            y0, y1 = glass[0][0] + 0.016, glass[2][0] - 0.016
            for drape in ([(y0, 1.366), (y0, 1.674), (y0 + 0.13, 1.674), (y0 + 0.055, 1.366)], [(y1, 1.366), (y1, 1.674), (y1 - 0.13, 1.674), (y1 - 0.055, 1.366)]):
                m.add('trim', tidy_flat(body.lift(body.region(drape, 'side'), 0.013, '#d9cfb4', thick=0.002), 3.0), casts=False)

    # The moulding round the waist and the lip of the roof's gutter.
    if not far:
        waist = [f for f in band_of(body, WAIST - 0.004, WAIST + 0.034) if abs(f.calc_center_median().x) > 0.80 or f.calc_center_median().y < 0]
        m.add('trim', tidy_flat(body.lift(waist, 0.011, cream, thick=0.004, bevel=0.004 if fine else 0), 3.0 if fine else 6.0), 50, casts=False)
        m.add('trim', tidy_flat(body.lift(band_of(body, 1.722, 1.748), 0.020, cream, thick=0.01, bevel=0.004 if fine else 0), 3.0 if fine else 6.0), 50)

    old_lamps(m, body, fine)
    old_bumpers(m, body, cream, fine)

    # The underside, and the wheels: painted rims with a domed cap of bright metal.
    m.add('trim', prism([(1.93, 0.42), (1.60, 0.27), (-1.55, 0.27), (-1.90, 0.40), (-1.90, 0.48), (1.93, 0.48)], -0.52, 0.52, UNDER))
    old_wheels(m, cream, fine)
    if not far:
        old_fittings(m, body, colour, fine)

    if m.paintable:
        lower, upper = in_two(body.solid, is_upper)
        for part, solid in (('painted', lower), ('trim', upper)):
            m.add(part, thinned(solid, 300) if far else tidy_flat(solid), 50)
    else:
        m.add('trim', thinned(body.solid, 540) if far else tidy_flat(body.solid, 2.0 if fine else 6.8), 50)

    # The empty places: what the game stands on it and hangs from it.
    m.point('plate.front', (0, 2.166, 0.485))
    m.point('plate.rear', (0, -1.990, 0.80), (0, 0, 180))
    m.point('hitch', (0, -2.10, 0.42), (0, 0, 180))
    m.point('winch', (0, 2.13, 0.40))
    m.point('lamp.beam', (0, 2.10, 0.84))
    m.point('seat', (-0.40, 1.02, 1.12))
    return body


def old_seams(body, fine):
    """The edges of the doors and lids."""
    dark = dict(width=0.010)
    # The cab doors: down behind the front corner, back over the wheel and up behind the glass.
    body.seam([(1.775, 1.17), (1.812, 0.93), (1.825, 0.60)], 'side', facing=0.2, width=0.0045)
    body.seam([(1.46, 0.80), (0.79, 0.80), (0.79, 1.715)], 'side', **dark)
    # The two doors of the cabin, on the right alone.
    body.seam([(0.79, 0.80), (0.79, 0.44), (-0.52, 0.44), (-0.52, 1.715)], 'side', both=False, **dark)
    body.seam([(0.135, 0.44), (0.135, 1.715)], 'side', both=False, **dark)
    # The tail: the window's hatch, and the lid of the engine under it.
    hatch = rounded(whole([(0, 0.965), (0.640, 0.965, 0.08), (0.650, 1.20), (0.600, 1.712)]), 2)
    body.seam(hatch[len(hatch) // 2 :] + hatch[: len(hatch) // 2 + 1], 'back', both=False, **dark)
    lid = rounded([(0.475, 0.56), (0.475, 0.93, 0.04), (-0.475, 0.93, 0.04), (-0.475, 0.56)], 2, False)
    body.seam(lid, 'back', both=False, **dark)
    if fine:
        # The flap of the filler, on the right.
        body.seam([(-1.10, 1.01), (-1.27, 1.01), (-1.27, 0.86), (-1.10, 0.86), (-1.10, 1.01)], 'side', both=False, width=0.007)


def old_lamps(m, body, fine):
    sides = 18 if fine else 12
    round_eye(m, 'lamp.head', body, (0.545, 0.840), 0.108, WARM, CHROME, sides, dome=0.30, out=0.030)
    if not m.far:
        round_eye(m, 'lamp.amber', body, (0.640, 1.060), 0.058, AMBER, CHROME, sides - (6 if fine else 2), dome=0.4, out=0.020)
    # Upright ovals at the tail, with the white of the reversing lamps in bright frames over them.
    round_eye(m, 'lamp.tail', body, (0.665, 0.745), 0.056, RED, CHROME, sides - (6 if fine else 2), False, tall=1.5, out=0.012)
    if not m.far:
        white = box((0.105, 0.03, 0.05), (0.665, surface(body, 0.665, 0.885, False) - 0.012, 0.885), WHITE)
        frame = box((0.125, 0.03, 0.07), (0.665, surface(body, 0.665, 0.885, False) - 0.004, 0.885), CHROME)
        m.add('lamp.reverse', mirrored(eased(white, fine)), casts=False)
        m.add('trim', mirrored(eased(frame, fine)), casts=False)


def old_bumpers(m, body, cream, fine):
    """Broad blades that follow the face and the tail round; on the `fine` one with uprights and a tube over each corner."""
    front, back = along_belt(0.50, 1.615), along_belt(0.48, -1.690, True)
    low, high = 0.390, 0.525
    for row in (front, back):
        m.add('trim', round_blade(row, low, high, cream, m.far, fine), 50)
    if not fine or m.far:
        return
    for row, way, end in ((front, 1, 1.66), (back, -1, -1.72)):
        rail = [(x + a * 0.075, y + b * 0.075, 0.665) for x, y, a, b in row if x > 0.40 and abs(y) > abs(end) + 0.1]
        x, y, _ = rail[0]
        start = (0.44, y + way * 0.012, 0.665)
        x1, y1, _ = rail[-1]
        m.add('trim', mirrored(pipe([start, *rail[1:], (x1 + 0.012, end + way * 0.05, 0.655), (x1 + 0.012, end, 0.545)], 0.019, cream, 8)), 70)
        post = prism(rounded([(0.385, 0.375, 0.02), (0.385, 0.70, 0.025), (0.450, 0.70, 0.025), (0.450, 0.375, 0.02)], 2), 0.02, 0.10, cream, FACING, (0, 0, 0))
        for v in post.verts:
            v.co.y = y + way * (v.co.y - 0.02) - way * 0.012
        bmesh.ops.recalc_face_normals(post, faces=post.faces[:])
        m.add('trim', mirrored(soften(post, 0.012, 1)))


FACING = (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0)))


def eased(solid, fine):
    """A small box with its edges cut back, where that will be seen."""
    return soften(solid, 0.006, 1) if fine else solid


def old_wheel(cream, fine):
    """A smooth road tyre on a pressed rim, with a domed cap of bright metal over its middle."""
    sides = 22 if fine else 16
    r, half, rim = OLD_RADIUS, OLD_TYRE / 2, OLD_RIM
    rubber = lathe([(rim - 0.01, -half + 0.03), (r - 0.022, -half), (r, -half + 0.028), (r, half - 0.028), (r - 0.022, half - 0.006), (rim + 0.045, half), (rim - 0.01, half - 0.025)], sides, '#2a2e30', turn=-math.pi / 2)
    lip = half - 0.022
    disc = lathe([(0, -half + 0.05), (rim, -half + 0.05), (rim + 0.004, lip), (rim - 0.012, lip + 0.006), (rim * 0.86, lip - 0.028), (rim * 0.68, lip - 0.022), (0, lip - 0.022)], sides, cream)
    cap = lathe([(rim * 0.68, lip - 0.03), (rim * 0.66, lip - 0.004), (rim * 0.50, lip + 0.020), (rim * 0.24, lip + 0.031), (0, lip + 0.033), (0, lip - 0.03)], sides - 4, CHROME)
    return join(rubber, disc, cap)


def old_wheels(m, cream, fine):
    for index, y in enumerate((OLD_AXLE, -OLD_AXLE)):
        for side, sign in (('r', 1), ('l', -1)):
            name, at = 'wheel.%s%s' % ('fr'[index], side), (sign * OLD_TRACK, y, OLD_RADIUS)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.f%s' % side)
                continue
            solid = wheel(OLD_RADIUS, OLD_TYRE, OLD_RIM, None, dict(colour=cream), plain=True) if m.far else old_wheel(cream, fine)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)


def old_fittings(m, body, colour, fine):
    # A plain ring on the face, of the body's colour.
    ring = lathe([(0.128, -0.10), (0.150, -0.10), (0.150, 0.014), (0.128, 0.014)], 24 if fine else 16, colour, axis=1)
    y = surface(body, 0, 1.085)
    slope = (surface(body, 0, 1.18) - surface(body, 0, 0.99)) / 0.19
    for v in ring.verts:
        v.co.y += y + slope * v.co.z
        v.co.z += 1.085
    m.add('painted', ring, 50, casts=False)
    # Round mirrors on thin stalks from the front of the doors.
    foot = Vector((0.845, 1.765, 1.255))
    head = Vector((1.005, 1.735, 1.415))
    m.add('trim', mirrored(pipe([foot, foot + Vector((0.055, 0.0, 0.03)), head], 0.008, CHROME, 4)), 100)
    glass = lathe([(0, -0.012), (0.074, -0.012), (0.078, 0.004), (0.05, 0.026), (0, 0.034)], 14 if fine else 10, CHROME, axis=1)
    paint(glass, '#8fa3ad', lambda at: at.y < -0.01)
    m.add('trim', mirrored(move(glass, head + Vector((0.01, 0, 0.02)))), 50)
    # Handles: the cab doors', and that of the doors behind on the right.
    for y, sides in ((0.90, (1, -1)), (0.24, (1,))):
        for side in sides:
            m.add('trim', eased(box((0.045, 0.135, 0.022), (side * 0.892, y, 1.095), CHROME), fine))
    # The post between the panes stands proud, and two wipers lie across them.
    for x0, x1 in ((0.06, 0.40), (-0.62, -0.28)):
        low, high = 1.405, 1.60
        a = Vector((max(x0, x1) if x0 < 0 else x1, surface(body, x1, low - 0.02) + 0.012, low - 0.02))
        b = Vector((x0, surface(body, x0, high) + 0.014, high))
        m.add('trim', bar(a, b, 0.016, 0.012, '#17191b'), casts=False)
    # The engine's louvres, high behind the back wheels.
    count = 9 if fine else 6
    for k in range(count):
        z = 1.155 - k * 0.29 / (count - 1)
        out = flank(body, -1.47, z)
        m.add('trim', mirrored(box((0.02, 0.26, 0.013), (out - 0.007, -1.47, z), '#2c3336')), casts=False)
    # The handles of the hatch and of the engine's lid.
    for z in (1.02, 0.60):
        m.add('trim', eased(box((0.05, 0.035, 0.035), (0, surface(body, 0, z, False) - 0.012, z), CHROME), fine), casts=False)


def raised_roof(m, cream, canvas='#c9ae72', up=True):
    """The camper's lifting roof: a lid with turned-down edges, raised on a skirt of canvas with a window in each side, or shut."""
    middle, long, half = -0.10, 2.05, 0.60
    low, top = 1.88, 2.38 if up else 2.055
    if up:
        skirt = prism([(-half + 0.07, middle - long / 2 + 0.10), (half - 0.07, middle - long / 2 + 0.10), (half - 0.07, middle + long / 2 - 0.10), (-half + 0.07, middle + long / 2 - 0.10)], low, top - 0.06, canvas, ABOVE)
        m.add('trim', skirt)
        if not m.far:
            wide = half - 0.066
            for y in (-0.62, 0.0, 0.62):
                m.add('trim', mirrored(box((0.012, 0.42, 0.22), (wide, middle + y, (low + top) / 2 + 0.03), '#2d3a40')), casts=False)
                m.add('trim', mirrored(box((0.016, 0.022, top - low - 0.10), (wide, middle + y + 0.31, (low + top) / 2), '#a98f57')), casts=False)
            for y, way in ((middle + long / 2 - 0.10, 1), (middle - long / 2 + 0.10, -1)):
                m.add('trim', box((0.72, 0.012, 0.22), (0, y + way * 0.004, (low + top) / 2 + 0.03), '#2d3a40'), casts=False)
    base = box((half * 2, long, 0.07), (0, middle, 1.935), cream)
    lid = prism(rounded([(-half, middle - long / 2, 0.14), (half, middle - long / 2, 0.14), (half, middle + long / 2, 0.14), (-half, middle + long / 2, 0.14)], 1 if m.far else 4), top - 0.085, top, cream, ABOVE)
    if not m.far:
        soften(lid, 0.035, 2, where=lambda e: min(v.co.z for v in e.verts) > top - 0.01)
        soften(base, 0.02, 1)
        # Three ribs pressed along it.
        for x in (-0.28, 0.0, 0.28):
            m.add('trim', soften(box((0.10, long - 0.36, 0.024), (x, middle, top + 0.004), cream), 0.008, 1))
    m.add('trim', base)
    m.add('trim', lid)
    m.point('rack', (0, middle, top + 0.016))
    m.point('flag', (0.48, middle - long / 2 + 0.16, top))
    m.point('teddy', (-0.28, middle + long / 2 - 0.34, top + 0.016))


def roof_canoe(m, long=4.5, beam=0.86, depth=0.34, colour='#b5533c', bars=(0.85, -0.95)):
    """A canoe keel up on two bars that stand on the camper's gutters, tied down at each of them."""
    middle, rest = -0.05, 2.015
    for along in bars:
        y = middle + along
        m.add('trim', box((1.50, 0.045, 0.045), (0, y, rest - 0.0225), '#2a2e33'))
        if not m.far:
            m.add('trim', mirrored(box((0.03, 0.06, 0.28), (0.745, y, 1.875), '#2a2e33')))
    count, places = (7, 4) if m.far else (13, 6)
    rings = []
    for i in range(count):
        t = -math.cos(math.pi * i / (count - 1))
        # Full in the middle and drawn to a blade at each end, where the stems sweep up to the ground's side.
        full = max(0.035, (1 - abs(t) ** 2.2) ** 0.95)
        sheer = 0.10 * abs(t) ** 4
        high = (depth - sheer * 0.4) * (0.62 + 0.38 * full)
        rings.append([Vector((-math.cos(math.pi * j / places) * beam / 2 * full, middle + t * long / 2, rest - sheer + 0.004 + math.sin(math.pi * j / places) ** 0.75 * high)) for j in range(places + 1)])
    m.add('trim', sweep(rings, colour), 60)
    if m.far:
        return
    # Its gunwales, of pale wood, and the ropes over it.
    edge = [r[-1] + Vector((0.004, 0, 0.004)) for r in rings]
    m.add('trim', mirrored(pipe(edge, 0.017, '#d8c39a', 3)), 100)
    for along in bars:
        y, half = middle + along, beam / 2
        full = (1 - abs(along / (long / 2)) ** 2.2) ** 0.95
        high = depth * (0.62 + 0.38 * full)
        line = [Vector((-math.cos(math.pi * j / 8) * (half * full + 0.008), y + 0.05, rest + math.sin(math.pi * j / 8) ** 0.75 * (high + 0.012))) for j in range(9)]
        rope = [[p + Vector((0, w, 0)) + (p - Vector((0, p.y, rest))).normalized() * h for w, h in ((-0.017, -0.012), (-0.017, 0.004), (0.017, 0.004), (0.017, -0.012))] for p in line]
        m.add('trim', sweep(rope, '#e9e2cf'), 60, casts=False)
    m.point('rack', (0, middle, 1.95))


# --- The panel van of today --------------------------------------------------------------------
# The body of models/ambulance.py as it leaves the works, drawn with fewer lines: no windows
# behind the cab, and a dark bumper at each end. Its measurements are for the middle length; a shorter
# one has its back moved forward.
VAN_AXLE, VAN_TRACK, VAN_RADIUS, VAN_TYRE, VAN_RIM = 1.8325, 0.865, 0.35, 0.225, 0.215
VAN_ARCH = dict(half=0.41, rise=0.41, power=2.3)
VAN_FRONT = curve((0.27, 2.68), (0.36, 2.78), (0.50, 2.845), (0.62, 2.84), (0.78, 2.80), (0.95, 2.79), (1.07, 2.75), (1.16, 2.64), (1.25, 2.45), (1.33, 2.23), (1.40, 2.01), (1.60, 1.80), (1.85, 1.55), (2.12, 1.285), (2.22, 1.19), (2.33, 1.07), (2.43, 0.91), (2.50, 0.70))
VAN_BOW = curve((0.27, 0.60), (0.95, 0.62), (1.07, 0.60), (1.40, 0.46), (2.12, 0.33), (2.50, 0.22))
VAN_HALF = curve((0.27, 0.935), (0.36, 0.98), (0.45, 0.988), (0.75, 1.0), (1.05, 1.005), (1.40, 0.985), (1.85, 0.94), (2.20, 0.90), (2.33, 0.872), (2.43, 0.81), (2.50, 0.71))
VAN_BACK = curve((0.27, -3.03), (0.45, -3.055), (0.9, -3.05), (1.4, -3.03), (2.2, -2.965), (2.35, -2.94), (2.43, -2.90), (2.50, -2.80))
VAN_HEIGHTS = (0.27, 0.36, 0.50, 0.68, 0.86, 1.02, 1.10, 1.19, 1.31, 1.41, 1.62, 1.90, 2.16, 2.31, 2.42, 2.50)
VAN_FOLDS = {2: 0.3, 5: curve((2.2, 0), (2.5, 0.55)), 9: curve((1.4, 0), (1.7, 0.5))}
VAN_FRONT_ROW = [(0, 0), (0.28, 0.035), (0.54, 0.13), (0.76, 0.31), (0.905, 0.55), (0.98, 0.82)]
VAN_BACK_ROW = [(0.985, 0.10), (0.93, 0.025), (0.70, 0.004), (0.35, 0), (0, 0)]
VAN_ROOF = curve((0.75, 2.50), (0.4, 2.555), (-0.2, 2.585), (-1.5, 2.59), (-2.6, 2.575), (-2.8, 2.555))
PLASTIC, GLOSS, GRILLE, VAN_GLASS = '#383d40', '#17191b', '#0e1012', '#1c2a33'


class LoadVan:
    """The panel van, whole: `colour` all over, `short` metres shorter than the middle length between its
    wheels, and `livery(body)`, if given, prints on it before anything is let into it."""

    def __init__(self, m, colour, short=0.0, livery=None):
        self.m, self.colour = m, colour
        self.fore, self.aft = -short / 2, short / 2
        body = self.body = Skin(self.shell(), colour)
        m.skins.append(body)
        if not m.far:
            self.pressings()
        if livery:
            livery(body)
        self.plastics()
        if not m.far:
            self.seams()
        self.wheels()
        self.windows()
        # The lamps first: the walls of the grille's opening face the side as well.
        self.lamps()
        self.face()
        m.add('painted', thinned(body.solid, 640) if m.far else tidy_flat(body.solid, 6.6), 50)
        if not m.far:
            self.fittings()
        self.places()

    def ahead(self, points):
        """What was measured from the front axle, moved with it."""
        return [(p[0] + self.fore, *p[1:]) for p in points]

    def behind(self, points):
        return [(p[0] + self.aft, *p[1:]) for p in points]

    def shell(self):
        belts = []
        for z in VAN_HEIGHTS:
            front, bow, half, back = VAN_FRONT(z), VAN_BOW(z), VAN_HALF(z), VAN_BACK(z)
            corner, low = front - bow, 2.845 - 0.62
            belt = [(half * a, front - bow * b + self.fore, z) for a, b in VAN_FRONT_ROW]
            belt.append((half * (1 - 0.018 * max(0.0, corner - 0.4)), corner + self.fore, z))
            for y in (1.55, 0.95, 0.4):
                # Ahead of the cab door's back edge the columns draw back with the corner.
                there = 0.4 + (y - 0.4) * (corner - 0.4) / (low - 0.4)
                belt.append((half * (1 - 0.018 * max(0.0, there - 0.4)), there + self.fore, z))
            belt += [(half, y + self.aft, z) for y in (-1.3, -2.45, -2.80)]
            belt += [(half * a, back + b + self.aft, z) for a, b in VAN_BACK_ROW]
            belts.append(belt)
        return shell(belts, 4, 4, lambda x, y, s, u: 2.50 + (VAN_ROOF(y - self.fore if y > 0 else y - self.aft) - 2.50) * (1 - u**2.4), sharp=folds_at(self.fore))

    def plastics(self):
        """The dark bumpers, and the rubbing strip between them."""
        body = self.body
        body.print(self.ahead([(3.0, 0.0), (3.0, 0.955), (2.30, 0.975), (2.17, 0.745), (2.17, 0.0)]), 'side', PLASTIC, facing=0.25)
        body.print(whole([(0, 0.667), (0.355, 0.677), (0.43, 0.712), (0.533, 0.90), (0.553, 1.07), (0.61, 1.07), (0.61, 0.935), (1.1, 0.965), (1.1, 0), (0, 0)]), 'front', PLASTIC, both=False, facing=0.2)
        body.print([(2.3 + self.fore, 0.535), (2.3 + self.fore, 0.755), (-2.80 + self.aft, 0.755), (-2.80 + self.aft, 0.535)], 'side', PLASTIC, facing=0.3)
        body.print(self.behind([(-2.68, 0.0), (-2.68, 0.545), (-2.80, 0.755), (-3.3, 0.755), (-3.3, 0.0)]), 'side', PLASTIC, facing=0.25)
        body.print(whole([(0, 0.52), (0.83, 0.52), (0.88, 0.58), (0.88, 0.755), (1.1, 0.755), (1.1, 0), (0, 0)]), 'back', PLASTIC, both=False, facing=0.2)

    def pressings(self):
        body, front, back = self.body, 0.36 + self.fore, -1.13 + self.aft
        # The panels pressed into the blind side, where another has its windows: lines in a darker shade of the paint.
        for high, low in ((front - 0.09, back + 0.05), (back - 0.05, -2.66 + self.aft)):
            frame = rounded([(high, 1.40, 0.07), (high, 2.06, 0.07), (low, 2.06, 0.07), (low, 1.40, 0.07)], 2)
            body.seam(frame + frame[:1], 'side', darker(self.colour), width=0.016)
        for way in (1, -1):
            frame = rounded([(0.07, 1.36), (0.55, 1.36, 0.14), (0.79, 1.52, 0.14), (0.76, 2.08, 0.06), (0.07, 2.08)], 2)
            body.seam([(way * x, z) for x, z in frame + frame[:1]], 'back', darker(self.colour), width=0.016, both=False)

    def seams(self):
        body = self.body
        for line in (
            [(0.47, 2.18), (0.47, 0.98), (0.40, 0.82), (0.40, 0.30)],
            [(1.62, 1.29), (1.60, 1.05), (1.44, 0.80), (1.42, 0.52)],
        ):
            body.seam(self.ahead(line), 'side')
        # Thinner along the pillar, where the body turns away to the front and would draw it out.
        body.seam(self.ahead([(0.47, 2.18), (0.95, 2.17), (1.20, 2.02), (1.78, 1.40)]), 'side', width=0.006)
        # The sliding door is on the right only, with the rail it runs on behind it.
        front, back = 0.36 + self.fore, -1.13 + self.aft
        for line in ([(front, 0.30), (front, 2.24), (back, 2.24), (back, 0.30)],):
            body.seam(line, 'side', both=False)
        body.seam([(back - 0.03, 1.37), (-2.50 + self.aft, 1.37)], 'side', width=0.026, both=False)
        # The back doors.
        body.seam([(0, 0.53), (0, 2.33)], 'back', width=0.014, both=False)
        body.seam([(0.86, 0.56), (0.86, 2.20), (0.80, 2.33), (0, 2.345), (-0.80, 2.33), (-0.86, 2.20), (-0.86, 0.56)], 'back', both=False)
        # The bonnet, between the lamps and the windscreen, and the two dark grilles at its foot.
        body.seam([(x, y + self.fore) for x, y in ((0.80, 1.90), (0.815, 2.20), (0.66, 2.60), (0.57, 2.70))], 'top', facing=0.25)
        body.print([(x, y + self.fore) for x, y in ((0.36, 2.10), (0.72, 1.97), (0.74, 2.07), (0.40, 2.20))], 'top', GLOSS, facing=0.25)

    def wheels(self):
        m, body = self.m, self.body
        axles = (VAN_AXLE + self.fore, -VAN_AXLE + self.aft)
        arches([body.solid], [(y, VAN_RADIUS) for y in axles], inner=0.55, far=m.far, steps=10, **VAN_ARCH)
        tread = dict(tread='road', sides=20, shoulder=0.04, grooves=1)
        fit = dict(style='steel', colour='#8f9696', windows=9, dish=0.05, hub=0.085, slot=0.5)
        for index, y in enumerate(axles):
            for side, sign in (('r', 1), ('l', -1)):
                name, at = 'wheel.%s%s' % ('fr'[index], side), (sign * VAN_TRACK, y, VAN_RADIUS)
                if index and not m.far:
                    m.stand(name, None, at, like='wheel.f%s' % side)
                    continue
                solid = wheel(VAN_RADIUS, VAN_TYRE, VAN_RIM, tread, fit, plain=m.far)
                m.stand(name, facing_left(solid) if sign < 0 else solid, at)

    def windows(self):
        m, body = self.m, self.body
        body.print(whole([(0, 1.415), (0.80, 1.415), (0.80, 1.52), (0, 1.52)]), 'front', GLOSS, both=False, facing=0.2)
        band = self.ahead([(0.565, 2.04, 0.05), (1.02, 2.03, 0.05), (1.17, 1.94), (1.80, 1.275), (1.60, 1.30), (1.15, 1.345), (0.63, 1.455, 0.06)])
        panes = [
            self.ahead([(0.595, 2.015, 0.04), (1.02, 2.005, 0.03), (1.125, 1.925), (1.125, 1.368), (0.66, 1.475, 0.05)]),
            self.ahead([(1.155, 1.895), (1.60, 1.42), (1.60, 1.325), (1.155, 1.362)]),
        ]
        glazed(m, body, band, 'side', panes, GLOSS, VAN_GLASS, flat=5.0, steps=2)
        screen = whole([(0, 1.475), (0.45, 1.475), (0.775, 1.485, 0.03), (0.715, 2.03, 0.07), (0.42, 2.085), (0, 2.10)])
        glazed(m, body, screen, 'front', [screen], GLOSS, VAN_GLASS, both=False, facing=0.2, flat=4.0, steps=2)

    def face(self):
        """The grille of three broad slats in its frame, and the intake under it."""
        m, body = self.m, self.body
        mesh = whole([(0, 1.065), (0.40, 1.055), (0.51, 1.035, 0.02), (0.495, 0.90, 0.03), (0.405, 0.735, 0.05), (0.34, 0.715), (0, 0.705)])
        if m.far:
            body.print(mesh, 'front', GRILLE, both=False)
            return
        surround = whole([(0, 1.115), (0.40, 1.105), (0.565, 1.075, 0.03), (0.545, 0.89, 0.04), (0.44, 0.70, 0.06), (0.36, 0.665), (0, 0.655)])
        body.region(mesh, 'front', both=False, steps=2)
        around = body.region(surround, 'front', both=False, steps=2)
        hole = set(body.region(mesh, 'front', both=False, steps=2))
        m.add('painted', tidy_flat(body.lift([f for f in around if f.is_valid and f not in hole], 0.016, self.colour, bevel=0.005), 6.0))
        body.sink(body.region(mesh, 'front', both=False, steps=2), 0.05, GRILLE, GRILLE)
        for z, half in ((1.000, 0.49), (0.905, 0.48), (0.810, 0.42)):
            line = [(x, surface(body, x, z) - 0.036, z) for x in (-half, -half * 0.5, 0, half * 0.5, half)]
            section = ((0.017, -0.032), (0.022, 0.020), (0.004, 0.034), (-0.017, -0.032))
            m.add('trim', sweep([[Vector((x, y + a, up + b)) for a, b in section] for x, y, up in line], PLASTIC))
        body.sink(body.region(whole([(0, 0.605), (0.40, 0.605), (0.50, 0.635), (0.44, 0.52, 0.02), (0.36, 0.505), (0, 0.50)]), 'front', both=False, steps=2), 0.03, GRILLE, GRILLE)
        body.print([(0.60, 0.635), (0.80, 0.665), (0.83, 0.56), (0.62, 0.52)], 'front', GRILLE, facing=0.2)

    def lamps(self):
        m, body = self.m, self.body
        clear = '#d9dedd'
        head = ([(0.600, 1.068), (0.578, 0.955), (0.62, 0.915), (1.1, 0.945), (1.1, 1.105), (0.80, 1.095)], self.ahead([(2.05, 1.150), (2.17, 1.02), (2.30, 0.950), (3.0, 0.925), (3.0, 1.095), (2.40, 1.108)]))
        tail = ([(0.885, 0.76), (1.1, 0.76), (1.1, 1.335), (0.885, 1.335)], self.behind([(-2.835, 0.76), (-3.2, 0.76), (-3.2, 1.335), (-2.835, 1.335)]))
        if m.far:
            body.ink(body.corner(*head), clear)
            body.ink(body.corner(*tail, 'back'), RED)
            m.add('lamp.head', mirrored(box((0.2, 0.02, 0.09), (0.76, surface(body, 0.76, 1.0) + 0.002, 1.0), WARM)))
            return
        # The head lamps: a clear cover over a bright bowl, with two lenses, and the amber at its outer end.
        m.add('trim', tidy_flat(body.lift(body.corner(*head), 0.004, '#aeb6b8', bevel=0.003), 5.0), casts=False)
        for outline in ([(0.625, 1.045), (0.612, 0.950), (0.71, 0.945), (0.725, 1.06)], [(0.755, 1.066), (0.745, 0.948), (0.85, 0.955), (0.87, 1.078)]):
            m.add('lamp.head', tidy_flat(body.lift(body.region(outline, 'front', facing=0.3), 0.010, WARM), 5.0), casts=False)
        m.add('lamp.amber', tidy_flat(body.lift(body.region(self.ahead([(2.16, 1.105), (2.24, 1.015), (2.35, 0.985), (2.32, 1.095)]), 'side', facing=0.4), 0.010, AMBER), 5.0), casts=False)
        # The tail lamps, tall at the corners, with the reversing lamp let into their inner edge.
        m.add('trim', tidy_flat(body.lift(body.corner(*tail, 'back'), 0.012, '#8e1a15', bevel=0.004), 5.0), casts=False)
        for low, high in ((0.785, 0.90), (1.08, 1.31)):
            lit = body.corner([(0.90, low), (1.1, low), (1.1, high), (0.90, high)], self.behind([(-2.86, low), (-3.2, low), (-3.2, high), (-2.86, high)]), 'back')
            m.add('lamp.tail', tidy_flat(body.lift(lit, 0.018, RED), 5.0), casts=False)
        m.add('lamp.reverse', body.lift(body.region([(0.90, 0.93), (0.955, 0.93), (0.955, 1.05), (0.90, 1.05)], 'back', facing=0.4), 0.018, WHITE), casts=False)
        for y in (0.27 + self.fore, -1.24 + self.aft, -2.62 + self.aft):
            m.add('trim', mirrored(box((0.02, 0.085, 0.04), (flank(body, y - 0.04, 0.645) + 0.002, y - 0.04, 0.645), AMBER)), casts=False)
        m.add('trim', box((0.36, 0.05, 0.035), (0, -2.90 + self.aft, 2.455), '#a01f18'))

    def fittings(self):
        m, fore, aft = self.m, self.fore, self.aft
        # The big mirrors on their arms.
        case = box((0.20, 0.13, 0.36), (1.135, 1.44, 1.46), GLOSS)
        for v in case.verts:
            if v.co.y > 1.44:
                v.co.x = 1.135 + (v.co.x - 1.135) * 0.72 - 0.014
                v.co.z = 1.46 + (v.co.z - 1.46) * 0.84
        m.add('trim', mirrored(move(soften(case, 0.04, 1), (0, fore, 0))))
        m.add('trim', mirrored(box((0.155, 0.008, 0.29), (1.135, 1.373 + fore, 1.46), '#8fa3ad')))
        m.add('trim', mirrored(bar((0.92, 1.50 + fore, 1.31), (1.08, 1.45 + fore, 1.32), 0.10, 0.055, GLOSS)))
        for y, sides in ((0.69, (1, -1)), (0.19, (1,))):
            for side in sides:
                m.add('trim', soften(box((0.05, 0.235, 0.045), (side * 1.018, y + fore, 1.20), GLOSS), 0.014, 1))
        # Behind: the handle, the hood over the plate, the hinges and the step.
        m.add('trim', box((0.20, 0.045, 0.045), (0.20, -3.055 + aft, 1.10), GLOSS))
        m.add('trim', box((0.62, 0.06, 0.045), (-0.45, -3.066 + aft, 0.80), GLOSS))
        for z, y in ((0.78, -3.035), (1.80, -2.985)):
            m.add('trim', mirrored(box((0.10, 0.05, 0.06), (0.915, y + aft, z), '#dfe2e0')))
        m.add('trim', soften(box((1.5, 0.26, 0.05), (0, -3.10 + aft, 0.36), PLASTIC), 0.012, 1))
        for a, b in (((-0.66, 1.80, 1.445), (0.0, 1.985, 1.47)), ((0.03, 2.0, 1.455), (0.66, 1.76, 1.50))):
            m.add('trim', bar((a[0], a[1] + fore, a[2]), (b[0], b[1] + fore, b[2]), 0.024, 0.016, GLOSS))
        aerial(m, (0.0, 0.62 + fore, 2.535), 0.34, 14)

    def places(self):
        m, fore, aft = self.m, self.fore, self.aft
        m.point('plate.front', (0, 2.852 + fore, 0.44))
        m.point('plate.rear', (-0.45, -3.070 + aft, 0.70), (0, 0, 180))
        m.point('hitch', (0, -3.24 + aft, 0.42), (0, 0, 180))
        m.point('lamp.beam', (0, 2.82 + fore, 0.99))
        m.point('seat', (-0.42, 0.85 + fore, 1.22))


def folds_at(fore):
    """The folds, wherever its front stands."""
    return {belt: (lambda y, much=much: much(y - fore)) if callable(much) else much for belt, much in VAN_FOLDS.items()}


def darker(colour, by=0.86):
    """A shade of a colour, for a line pressed into a panel of it."""
    return '#' + ''.join('%02x' % round(int(colour[i : i + 2], 16) * by) for i in (1, 3, 5))
