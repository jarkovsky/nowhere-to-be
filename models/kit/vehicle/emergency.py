"""What the emergency vehicles and the vans need that the kit's fittings lack: a light bar with a
middle piece of its own colour, a push bar, liveries drawn as slanted blocks and chequers,
roller shutters, a ladder, glass set into a window, lamps and wheels of few faces, and three
whole builders shared by more than one vehicle: the camper of the sixties, the van with a
short bonnet, and a canoe on roof bars. Each takes the model and adds its pieces to the right
parts; the small ones leave the far shape alone.
"""
import math

import bmesh
from mathutils import Vector

from .body import arches, clipped, groove, panel, patch, raked_plane, region, rides, side_plane, window
from .fittings import AMBER, BLUE, DARK, RED, RUBBER, WARM, WHITE, bumper, flip, handle, mirror, wipers
from .solids import ABOVE, FRONT, SIDE, bar, box, cut, ease, ink, join, lathe, mirrored, move, paint, pipe, placed, prism, rounded, slice_at, soften, step, sweep
from .wheel import SHADOW, facing_left, tyre, wheel

__all__ = [
    'CHROME', 'GLASS', 'PLASTIC', 'ROUND', 'arm_mirror', 'axle', 'beacon_bar', 'blocks', 'camper',
    'canoe', 'capped_wheel', 'chequers_across', 'clean', 'disc', 'drum', 'fit_capped_wheels',
    'grown', 'ladder', 'pane', 'panel_van', 'plain_lamp', 'pointed_star', 'push_bar', 'road_wheels',
    'shutter', 'slanted',
]

PLASTIC = '#26292c'


# The angle to give Model.add for a thin bar to be shaded as a round one: its corners are not
# kept sharp, so each of them is one point and not three.
ROUND = 100


def clean(solid):
    """Welds corners that fell together and drops faces without area. A bold rounding that meets a
    rounded outline leaves both behind, and a cut made into them can come out with open edges."""
    bmesh.ops.remove_doubles(solid, verts=solid.verts[:], dist=2e-5)
    bmesh.ops.dissolve_degenerate(solid, dist=2e-5, edges=solid.edges[:])
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return solid


def slanted(front, back, low, high, slope):
    """The outline of a block that leans back: its foot runs from `front` to `back` along the
    vehicle at height `low`, and its top stands `slope` further back for every metre up."""
    lean = slope * (high - low)
    return [(front, low), (back, low), (back - lean, high), (front - lean, high)]


def blocks(solid, pieces, frame, origin, depth=0.003, both=True):
    """A livery's blocks of flat colour, sunk a few millimetres into a plane of a straight panel:
    `pieces` are (outline, colour), cut one after another. Where two meet, draw the later one a
    millimetre or more into the earlier, which keeps its edge."""
    for outline, colour in pieces:
        # A block clipped down to nothing is left out.
        area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1])) / 2
        if len(outline) < 3 or abs(area) < 1e-5:
            continue
        cutter = prism(outline, -depth, 0.5, colour, frame, origin)
        cut(solid, mirrored(cutter) if both else cutter)
    return solid


def chequers_across(solid, y, rows, columns, colours, start=0):
    """Paints chequers on an upright end of a straight panel, the flat face at `y`: `rows` are the
    heights and `columns` the places across the vehicle of the lines between them, which are cut
    in first (the rows all round the panel, the columns into the end alone). The blocks take
    `colours` by turns. Blocks cut in one by one would meet at their corners and leave the panel
    open there."""

    def on_end(face):
        return abs(face.normal.y) > 0.99 and abs(face.calc_center_median().y - y) < 1e-3

    slice_at(solid, 2, rows)
    slice_at(solid, 0, columns, on_end)
    numbers = [ink(colour) for colour in colours]
    columns = sorted(columns)
    for face in solid.faces:
        if not on_end(face):
            continue
        at = face.calc_center_median()
        row = sum(1 for z in rows if z < at.z) - 1
        column = sum(1 for x in columns if x < at.x) - 1
        if 0 <= row < len(rows) - 1 and 0 <= column < len(columns) - 1:
            face.material_index = numbers[(row + column + start) % len(numbers)]
    return solid


def pointed_star(points, outer, inner, turn=0.0):
    """The outline of a star of `points` points reaching `outer`, with its notches at `inner`."""
    outline = []
    for k in range(points * 2):
        a = turn + math.pi * k / points
        r = inner if k % 2 else outer
        outline.append((math.cos(a) * r, math.sin(a) * r))
    return outline


def disc(radius, sides=16):
    """The outline of a disc, as a polygon of `sides` sides."""
    return [(math.cos(2 * math.pi * k / sides) * radius, math.sin(2 * math.pi * k / sides) * radius) for k in range(sides)]


def beacon_bar(m, at, half, depth=0.27, height=0.1, middle=DARK, lens=BLUE, feet=0.62, drop=0.02, pieces=2):
    """A light bar across a roof, its foot's middle `at`: a dark foot and ends, a middle piece of
    its own colour and a blue lens either side of it. The lenses are the two banks that flash
    by turns, `lamp.blue.a` on the left and `lamp.blue.b` on the right. `feet` is how far out its
    clamps stand, as a share of `half`, and `drop` how far they reach down to the roof. `pieces`
    is how finely its edges are rounded."""
    x, y, z = at
    m.add('trim', box((half * 2 * 0.96, depth * 0.84, 0.035), (x, y, z + 0.0175), DARK))
    if not m.far:
        for side in (-1, 1):
            m.add('trim', box((0.07, depth * 0.5, 0.03 + drop), (x + side * half * feet, y, z - drop / 2), DARK))
            end = box((0.045, depth * 0.96, height * 0.92), (x + side * (half - 0.0225), y, z + 0.03 + height * 0.46), DARK)
            m.add('trim', soften(end, 0.015, 1))
    core = box((half * 0.32, depth, height), (x, y, z + 0.03 + height / 2), middle)
    if not m.far:
        soften(core, 0.018, pieces)
    m.add('trim', core)
    wide = half * 0.84 - 0.04
    for side, name in ((-1, 'lamp.blue.a'), (1, 'lamp.blue.b')):
        bank = box((wide, depth, height), (x + side * (half * 0.16 + wide / 2), y, z + 0.03 + height / 2), lens)
        if not m.far:
            soften(bank, 0.028, pieces)
        m.add(name, bank)


def push_bar(m, y, z, half, wing, colour=DARK, uprights=0.37, tall=0.4, radius=0.03, pad=RUBBER):
    """A push bar on the nose: a tube across at height `z`, standing at `y` and `half` wide, with
    wings swept back to `wing`, an (x, y, z) inside the body's corner on the right; and two padded
    uprights `uprights` out from the middle, `tall` high, with stays back into the bumper."""
    if m.far:
        return
    wx, wy, wz = wing
    right = [(half, y, z), (half + (wx - half) * 0.6, y - 0.07, z + (wz - z) * 0.3), (wx, wy + (y - wy) * 0.45, wz), (wx, wy, wz)]
    line = [(-px, py, pz) for px, py, pz in reversed(right)] + right
    m.add('trim', pipe(line, radius, colour, 8), 70)
    for side in (-1, 1):
        x = side * uprights
        post = box((0.1, 0.085, tall), (x, y + 0.005, z + tall / 2 - 0.05), colour)
        m.add('trim', soften(post, 0.02, 2))
        strip = box((0.06, 0.03, tall - 0.1), (x, y + 0.05, z + tall / 2 - 0.05), pad)
        m.add('trim', soften(strip, 0.01, 1))
        for height in (z + 0.02, z + tall - 0.13):
            m.add('trim', bar((x, y, height), (x, y - 0.2, height), 0.05, 0.05, colour))


def grown(outline, by):
    """An outline of (a, b) points with no hollows, made bigger all round by `by` (smaller if negative)."""
    points = [Vector(p[:2]) for p in outline]
    count = len(points)
    area = sum(points[i].x * points[(i + 1) % count].y - points[(i + 1) % count].x * points[i].y for i in range(count))
    way = 1 if area > 0 else -1
    made = []
    for i, at in enumerate(points):
        into = (at - points[i - 1]).normalized()
        out = (points[(i + 1) % count] - at).normalized()
        # The outward side of each of the two edges that meet here, and the corner between them moved out.
        a, b = Vector((into.y, -into.x)) * way, Vector((out.y, -out.x)) * way
        mitre = a + b
        if mitre.length < 1e-6:
            made.append(tuple(at + a * by))
            continue
        mitre.normalize()
        made.append(tuple(at + mitre * (by / max(0.3, mitre.dot(a)))))
    return made


def pane(straight, outline, frame=SIDE, origin=(0, 0, 0), reach=(0.6, 3.0), both=True, sunk=0.018, colour='#16232a', grow=0.04):
    """The glass behind a window sunk into a straight panel: the panel's own skin within `outline`
    and a little beyond it, standing `sunk` inside the surface. `reach` is how far the piece
    runs along the third direction of `frame`. Shape it as the panel is shaped."""
    wider = grown(rounded(outline, 3), grow)
    return patch(straight, [region(wider, reach[0], reach[1], frame, origin, both)], -sunk, colour)


def shutter(solid, low, high, frame, origin, pitch=0.07, depth=0.022, both=True, light='#bdc1c0', dark='#a6abaa', rim='#6f7573'):
    """A roller shutter sunk into a flat face of a straight solid: the box from `low` to `high` drawn
    on the plane of `frame` and `origin`. Its slats are bands of two tones across its floor,
    `pitch` high; its edge is `rim`."""
    (a0, b0), (a1, b1) = low, high
    cutter = prism([(a0, b0), (a1, b0), (a1, b1), (a0, b1)], -depth, 0.5, rim, frame, origin)
    cut(solid, mirrored(cutter) if both else cutter)
    across, up, out = frame
    origin = Vector(origin)

    def place(face):
        """Where a face of the shutter's floor is on the plane, or nothing for any other face."""
        at = face.calc_center_median()
        for sign in (1, -1) if both else (1,):
            turn = Vector((sign, 1, 1))
            offset = at - origin * turn
            a, b = offset.dot(across * turn), offset.dot(up)
            if abs(offset.dot(out * turn) + depth) < 1e-4 and abs(face.normal.dot(out * turn)) > 0.99 and a0 < a < a1 and b0 < b < b1:
                return a, b
        return None

    count = max(1, round((b1 - b0) / pitch))
    for k in range(1, count):
        faces = [face for face in solid.faces if place(face)]
        edges = list(dict.fromkeys(e for face in faces for e in face.edges))
        geom = faces + edges + list(dict.fromkeys(v for face in faces for v in face.verts))
        bmesh.ops.bisect_plane(solid, geom=geom, dist=2e-4, plane_co=origin + up * (b0 + (b1 - b0) * k / count), plane_no=up)
    tones = [ink(light), ink(dark)]
    for face in solid.faces:
        at = place(face)
        if at:
            face.material_index = tones[int((at[1] - b0) / (b1 - b0) * count) % 2]
    return solid


def ladder(m, foot, top, width, rungs, colour, rail=(0.035, 0.055), rung=0.03, across=(1, 0, 0), part='trim'):
    """A ladder from `foot` to `top`, the middles of its two ends: `width` between its rails along
    `across`, with `rungs` rungs. Its bars are shaded as round ones, which also makes them light."""
    if m.far:
        return
    foot, top, across = Vector(foot), Vector(top), Vector(across).normalized()
    thick = across.cross(top - foot).normalized()
    for side in (-1, 1):
        out = across * (side * width / 2)
        m.add(part, bar(foot + out, top + out, rail[0], rail[1], colour, up=thick), ROUND)
    for k in range(rungs):
        at = foot + (top - foot) * ((k + 0.5) / rungs)
        m.add(part, bar(at - across * (width / 2), at + across * (width / 2), rung, rung, colour, up=thick), ROUND)


def arm_mirror(m, at, reach=0.2, size=(0.15, 0.36), colour=DARK, glass='#b9cfd0'):
    """Door mirrors on both sides of a van or a lorry: a tall head held out on two arms from `at`,
    the middle of its bracket on the right-hand side, with its glass facing back."""
    if m.far:
        return
    x, y, z = at
    w, h = size
    out = x + reach + w / 2
    for lift in (h * 0.3, -h * 0.3):
        m.add('trim', mirrored(bar((x - 0.03, y, z + lift * 0.6), (out - w * 0.25, y + 0.02, z + lift), 0.04, 0.04, colour)))
    head = box((w, 0.1, h), (out, y + 0.03, z), colour)
    m.add('trim', mirrored(soften(head, 0.025, 1)))
    m.add('trim', mirrored(box((w - 0.045, 0.014, h - 0.06), (out, y - 0.02, z), glass)))


def axle(m, y, z, half, colour=DARK, tube=0.075, pot=0.2, sides=8):
    """A beam axle across the vehicle at `y`, its middle `z` high, with the housing of its differential."""
    if m.far:
        return
    profile = [(0, -half), (tube, -half), (tube, -pot * 1.5), (pot, -pot * 0.5), (pot, pot * 0.5), (tube, pot * 1.5), (tube, half), (0, half)]
    m.add('trim', move(lathe(profile, sides, colour, axis=0), (0, y, z)), 50)


def drum(m, start, end, radius, colour, sides=10, part='trim', edge=0.03):
    """A round tank lying along the vehicle from `start` to `end`, both (x, y, z) on its middle line."""
    if m.far:
        return
    x, y0, z = start
    y1 = end[1]
    low, high = min(y0, y1), max(y0, y1)
    profile = [(0, low), (radius - edge, low), (radius, low + edge), (radius, high - edge), (radius - edge, high), (0, high)]
    m.add(part, move(lathe(profile, sides, colour, axis=1), (x, 0, z)), 50)


def plain_lamp(m, part, at, size, facing=1, housing=DARK, lens=RED, proud=0.02, rim=0.02, both=True):
    """A lamp of few faces on an upright face: a lens with square corners standing out of a flat housing."""
    x, y, z = at
    w, h = size
    lit = box((w, proud + 0.03, h), (x, y + facing * (proud - 0.03) / 2, z), lens)
    m.add(part, mirrored(lit) if both else lit)
    if not m.far and rim:
        case = box((w + rim * 2, proud + 0.02, h + rim * 2), (x, y + facing * (proud - 0.03) / 2, z), housing)
        m.add('trim', mirrored(case) if both else case)


CHROME = '#cfd3d2'
GLASS = '#16232a'


def capped_wheel(radius, width, rim, tyre_like, colour, cap=CHROME, sides=14):
    """A wheel of the sixties: a painted steel rim with a domed cap of bright metal over its middle."""
    solid = tyre(radius, width, rim, **(tyre_like or {}))
    lip = width / 2 - 0.035
    back = lip - 0.15
    profile = [
        (0, back),
        (rim + 0.016, back),
        (rim + 0.016, lip),
        (rim - 0.012, lip + 0.006),
        (rim * 0.88, lip - 0.05),
        (rim * 0.6, lip - 0.035),
        (rim * 0.56, lip - 0.008),
        (rim * 0.34, lip + 0.022),
        (0, lip + 0.032),
    ]
    disc = lathe(profile, sides, colour, axis=0)
    bmesh.ops.recalc_face_normals(disc, faces=disc.faces[:])
    paint(disc, cap, lambda at: math.hypot(at.y, at.z) < rim * 0.59 and at.x > lip - 0.04)
    paint(disc, SHADOW, lambda at: at.x < back + 0.08 and math.hypot(at.y, at.z) < rim)
    return join(solid, disc)


def fit_capped_wheels(m, axles, x, radius, width, rim, tyre_like=None, colour='#eee4c8', cap=CHROME, sides=14):
    """Stands capped wheels as the kit stands its own: `axles` are (letter, y), and the wheels of each side share one mesh."""
    for index, (letter, y) in enumerate(axles):
        for side, sign in (('r', 1), ('l', -1)):
            name = 'wheel.%s%s' % (letter, side)
            at = (sign * x, y, radius)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.%s%s' % (axles[0][0], side))
                continue
            if m.far:
                solid = wheel(radius, width, rim, tyre_like, dict(colour=colour), plain=True)
            else:
                solid = capped_wheel(radius, width, rim, tyre_like, colour, cap, sides)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)


def camper(
    m,
    colour='#ffffff',
    cream='#eee4c8',
    lid='#e2d7b8',
    canvas='#c3b184',
    half=1.065,
    track=0.95,
    axles=(1.45, -1.45),
    radius=0.47,
    tyre_width=0.22,
    rim=0.27,
    nose=2.17,
    tail=-2.17,
    sill=0.52,
    waist=1.54,
    roof=2.56,
    top=3.0,
    corner=0.12,
    fine=True,
):
    """A camper of the sixties, whole: a one-box body with a rounded nose and a windscreen in two
    panes, `colour` below the waist and `cream` above it, the cream coming down the face to a
    point; round lamps in bright rims, blade bumpers, a sliding door on the right, and a pop-top
    with a canvas skirt up to `top`. `nose` and `tail` are the ends of the body on the middle
    line, `corner` how boldly the body's corners are rounded, and `fine` whether it carries its
    small details (the garage's does, the traffic's does not)."""
    far = m.far
    front, rear = axles
    ahead, astern, rise = 0.1, 0.07, 0.05
    face, back = nose - ahead, tail + astern
    tip, elbow = waist - 0.6, 0.8
    low, high = waist + 0.17, roof - 0.2
    shaping = dict(
        # The sides lean in above the waist and tuck in a little at the sill, the roof is crowned,
        # and the nose and the tail are rounded as seen from above.
        lean=lambda y, z: 0.09 * (z - waist) / (roof - waist) if z > waist else 0.015 * ((waist - z) / (waist - sill)) ** 2,
        crown=lambda y: rise,
        bow=lambda u, y, z: (1 - u * u) * (ahead * step(0.3, face, y) - astern * (1 - step(back, -0.3, y))),
        span=(sill, roof),
    )
    slices = {0: [-0.7, -0.35, 0.0, 0.35, 0.7] if fine else [-0.55, 0.0, 0.55], 1: [-1.5, -0.9, 0.9, 1.5] if fine else [-1.2, 1.2], 2: [(sill + waist) / 2]}
    ride = {0: slices[0], 1: slices[1], 2: [waist] + slices[2]}

    def on_body(solid):
        return rides(solid, half, None if far else ride, **shaping)

    # The outline from the side: up the nose to the foot of the windscreen, over the roof and
    # down the back.
    kink, brow = (face + 0.02, waist - 0.08), (face - 0.25, roof - rise - 0.1)
    hip, stern = (back, waist - 0.08), (back + 0.04, roof - rise - 0.14)
    outline = [
        (face - 0.14, sill, 0.06),
        (face, sill + 0.16, 0.12),
        (*kink, 0.3),
        (*brow, 0.14),
        (face - 0.72, roof - rise, 0.4),
        (back + 0.5, roof - rise, 0.35),
        (*stern, 0.16),
        (*hip, 0.3),
        (back, sill + 0.16, 0.12),
        (back + 0.12, sill, 0.06),
    ]

    def bold(edge):
        return all(abs(v.co.x) > half - 1e-4 for v in edge.verts) and min(v.co.z for v in edge.verts) > sill + 0.06

    rounding = dict(edge=0, corners=[(bold, corner, 4 if fine else 3)], pitch=0, steps=4 if fine else 3)
    side, origin = side_plane(half, 0, 0)
    screen, screen_origin, screen_length = raked_plane(kink, brow, 1)
    hatch, hatch_origin, hatch_length = raked_plane(hip, stern, -1)
    lower_back, lower_back_origin, _ = raked_plane((back, 0), (back, 1), -1)

    # The windows: each pane of the windscreen, the cab doors', three along each side and one in the back.
    screen_pane = [(0.045, 0.24, 0.03), (0.86, 0.24, 0.06), (0.84, screen_length - 0.135, 0.1), (0.045, screen_length - 0.135, 0.03)]
    door_glass = [(face - 0.22, low, 0.04), (face - 0.4, high, 0.08), (face - 0.86, high, 0.05), (face - 0.86, low, 0.05)]
    first, last = face - 1.07, back + 0.4
    wide = (first - last - 0.24) / 3
    side_glass = []
    for k in range(3):
        y1 = first - k * (wide + 0.12)
        side_glass.append([(y1, low, 0.06), (y1, high, 0.06), (y1 - wide, high, 0.06), (y1 - wide, low, 0.06)])
    back_glass = [(-0.72, 0.26, 0.07), (0.72, 0.26, 0.07), (0.7, hatch_length - 0.14, 0.1), (-0.7, hatch_length - 0.14, 0.1)]
    # The cream comes down the face in a V from the waist at `elbow` to `tip` in the middle.
    reach = elbow * (waist + 0.05 - tip) / (waist - tip)
    vee = [(-reach, waist + 0.05), (0, tip), (reach, waist + 0.05)]
    door_back = face - 0.93

    def common(solid):
        clean(solid)
        window(solid, screen_pane, screen, screen_origin, far=far)
        window(solid, door_glass, side, origin, far=far)
        for glass in side_glass:
            window(solid, glass, side, origin, far=far)
        window(solid, back_glass, hatch, hatch_origin, both=False, far=far)
        if not far:
            # The seams: the cab doors, the sliding door on the right with the slot of its rail,
            # and the engine's lid at the back.
            groove(solid, rounded([(door_back, sill + 0.03), (door_back, high + 0.08, 0.06), (face - 0.36, high + 0.08)], 2, False), side, origin)
            groove(solid, [(face - 0.17, waist - 0.04), (face - 0.17, sill + 0.2)], side, origin)
            slide = rounded([(door_back - 0.1, sill + 0.03), (door_back - 0.1, high + 0.08, 0.06), (first - 2 * wide - 0.18, high + 0.08, 0.06), (first - 2 * wide - 0.18, sill + 0.03)], 2, False)
            groove(solid, slide, side, origin, both=False)
            groove(solid, [(first - 2 * wide - 0.22, waist - 0.12), (back + 0.2, waist - 0.12)], side, origin, width=0.026, both=False)
            groove(solid, rounded([(-0.6, sill + 0.22), (-0.6, waist - 0.14, 0.07), (0.6, waist - 0.14, 0.07), (0.6, sill + 0.22)], 2, False), lower_back, lower_back_origin, both=False)
            if fine:
                # Slots for fresh air in the face, louvres in the engine's lid and behind the last windows.
                for z in (waist - 0.2, waist - 0.12):
                    groove(solid, [(-0.34, z), (0.34, z)], FRONT, (0, face, 0), width=0.03, both=False)
                for k in range(4):
                    z = waist - 0.26 - 0.07 * k
                    groove(solid, [(-0.38, z), (0.38, z)], lower_back, lower_back_origin, width=0.024, both=False)
                for k in range(4):
                    y = back + 0.17 + 0.05 * k
                    groove(solid, [(y, low + 0.14), (y, high - 0.12)], side, origin, width=0.02)
        arches([solid], [(front, radius), (rear, radius)], half=radius + 0.028, rise=radius + 0.05, power=2.0, inner=track - tyre_width / 2 - 0.08, steps=10 if fine else 8, far=far)

    def above():
        return box((6, 12, 4), (0, 0, waist + 2), cream)

    def wedge():
        return prism(vee, face - 0.5, face + 1.0, cream, FRONT)

    def lower(solid):
        common(solid)
        cut(solid, above())
        cut(solid, wedge())

    def upper(solid):
        common(solid)
        cut(solid, above(), operation='INTERSECT')

    def point(solid):
        common(solid)
        cut(solid, wedge(), operation='INTERSECT')
        cut(solid, above())

    m.add('painted', panel(outline, half, colour, far, cuts=lower, slices=slices, **rounding, **shaping))
    m.add('trim', panel(outline, half, cream, far, cuts=upper, slices=slices, **rounding, **shaping))
    m.add('trim', panel(outline, half, cream, far, cuts=point, slices=slices, **rounding, **shaping))
    m.add('trim', prism([(face - 0.25, 0.4), (back + 0.25, 0.4), (back + 0.25, sill + 0.04), (face - 0.25, sill + 0.04)], -0.62, 0.62, '#202325'))

    # The pop-top: a canvas skirt standing on the roof and a lid over it.
    middle, length = -0.3, 3.2
    m.add('trim', box((1.7, length, top - 0.12 - roof + 0.08), (0, middle, (top - 0.12 + roof - 0.08) / 2), canvas))
    cover = box((1.9, length + 0.2, 0.1), (0, middle, top - 0.09), lid)
    m.add('trim', cover if far else soften(cover, 0.035, 2))
    m.add('trim', box((1.66, length - 0.1, 0.04), (0, middle, top - 0.02), cream))

    # The bumpers: blades that follow the nose and the tail round.
    for y0, y1 in ((face + 0.03, face + 0.13), (back - 0.13, back - 0.03)):
        blade = prism(rounded([(-half + 0.01, y0, 0.05), (half - 0.01, y0, 0.05), (half - 0.01, y1, 0.05), (-half + 0.01, y1, 0.05)], 2), 0.56, 0.76, cream, ABOVE)
        m.add('trim', on_body(blade if far else soften(blade, 0.02, 1)))

    def lamp(part, at, size, lens, facing=1, rimmed=True, sides=12):
        """A round lamp on the face or the tail, in a bright rim, bent with the body."""
        glass = lathe([(0, 0.0), (size * 0.97, 0.0), (size * 0.97, 0.02), (size * 0.6, 0.045), (0, 0.055)], 8 if far else sides, lens, axis=1)
        ring = lathe([(0, -0.02), (size * 1.16, -0.02), (size * 1.16, 0.02), (size, 0.034), (size * 0.96, 0.012), (0, 0.012)], sides, CHROME, axis=1)
        for solid, name in ((glass, part), (ring, 'trim')):
            if name == 'trim' and (far or not rimmed):
                solid.free()
                continue
            if facing < 0:
                flip(solid)
            m.add(name, on_body(mirrored(move(solid, at))), 50)

    count = 14 if fine else 10
    lamp('lamp.head', (0.68, face, 1.04), 0.19, WARM, sides=count)
    lamp('lamp.tail', (0.78, back, 1.24), 0.1, RED, -1, sides=count - 2)
    if not far:
        lamp('lamp.amber', (0.86, face, 1.36), 0.05, AMBER, rimmed=False, sides=8)
        lamp('lamp.reverse', (0.78, back, 1.0), 0.05, WHITE, -1, rimmed=False, sides=8)

    fit_capped_wheels(m, [('f', front), ('r', rear)], track, radius, tyre_width, rim, dict(lugs=14 if fine else 10, depth=0.012, land=0.72, shoulder=0.04), cream, sides=count)

    m.point('plate.front', (0, nose + 0.151, 0.66))
    m.point('plate.rear', (0, tail - 0.019, 0.9), (0, 0, 180))
    m.point('hitch', (0, tail - 0.15, 0.56), (0, 0, 180))
    m.point('winch', (0, nose + 0.15, 0.5))
    m.point('lamp.beam', (0, nose + 0.05, 1.04))
    m.point('seat', (-0.5, face - 0.85, 1.3))
    m.point('rack', (0, middle, top))
    m.point('flag', (0.7, middle - length / 2 + 0.2, top))
    m.point('teddy', (-0.35, middle + length / 2 - 0.6, top))
    if far:
        return

    straight = panel(outline, half, cream, far, cuts=clean, **rounding)

    def piece(part, tint, proud, *regions, casts=False):
        m.add(part, on_body(patch(straight, regions, proud, tint)), casts=casts)

    def oblong(a0, b0, a1, b1):
        return [(a0, b0), (a1, b0), (a1, b1), (a0, b1)]

    # The glass, a little inside each window.
    m.add('glass', on_body(pane(straight, screen_pane, screen, screen_origin, (-0.3, 0.3), colour=GLASS)))
    m.add('glass', on_body(pane(straight, door_glass, colour=GLASS)))
    for glass in side_glass:
        m.add('glass', on_body(pane(straight, glass, colour=GLASS)))
    m.add('glass', on_body(pane(straight, back_glass, hatch, hatch_origin, (-0.3, 0.3), False, colour=GLASS)))
    # A moulding along the waist and down the V, of the body's colour.
    piece('painted', colour, 0.008, region(oblong(back - 1, waist - 0.03, face - 0.1, waist + 0.025), -3.0, 3.0, both=False))
    wing = region([(-0.02, tip - 0.04), (elbow, waist - 0.03), (elbow, waist + 0.025), (-0.02, tip + 0.03)], face - 0.3, 3.0, FRONT, both=False)
    m.add('painted', on_body(mirrored(patch(straight, [wing], 0.008, colour))), casts=False)
    piece('painted', colour, 0.008, region(oblong(elbow - 0.02, waist - 0.03, 1.3, waist + 0.025), face - 0.12, 3.0, FRONT))
    if fine:
        # Pale curtains drawn back in the two windows behind the doors.
        for glass in side_glass[1:]:
            y1, y0 = glass[0][0] - 0.015, glass[2][0] + 0.015
            piece('trim', '#e9e2cf', -0.012, region(oblong(y0, high - 0.14, y1, high - 0.01), 0.6, 3.0))
            piece('trim', '#e9e2cf', -0.012, region([(y0, low + 0.015), (y0 + 0.08, low + 0.015), (y0 + 0.3, high - 0.13), (y0, high - 0.13)], 0.6, 3.0))
            piece('trim', '#e9e2cf', -0.012, region([(y1 - 0.08, low + 0.015), (y1, low + 0.015), (y1, high - 0.13), (y1 - 0.3, high - 0.13)], 0.6, 3.0))
        # Folds down the canvas.
        for k in range(5):
            y = middle - length / 2 + 0.3 + (length - 0.6) * k / 4
            m.add('trim', mirrored(box((0.03, 0.05, top - 0.2 - roof), (0.85, y, (top - 0.16 + roof) / 2), '#a8976c')))
    straight.free()

    # Over-riders on the bumpers, the bar between the panes of the windscreen, the wipers,
    # mirrors and handles.
    for y in (face + 0.135, back - 0.135) if fine else ():
        rider = box((0.09, 0.06, 0.27), (0.55, y, 0.665), CHROME)
        m.add('trim', on_body(mirrored(soften(rider, 0.02, 1))))
    start, end = screen_origin + screen[1] * 0.2, screen_origin + screen[1] * (screen_length - 0.1)
    m.add('trim', on_body(bar(start + screen[2] * 0.004, end + screen[2] * 0.004, 0.06, 0.02, cream, up=screen[2])))
    wipers(m, screen, screen_origin + screen[1] * 0.21, 0.84, shaped=on_body)
    mirror(m, (half - 0.03, face - 0.3, waist + 0.3), 0.15, (0.13, 0.2), CHROME)
    handle(m, (half - 0.004, door_back + 0.14, waist - 0.14), 0.16, CHROME)
    handle(m, (half - 0.004, door_back - 0.26, waist - 0.14), 0.16, CHROME, both=False)
    # Flat holders for the number plates.
    m.add('trim', box((0.56, 0.03, 0.15), (0, nose + 0.135, 0.66), '#26292c'))
    m.add('trim', box((0.56, 0.03, 0.15), (0, tail - 0.003, 0.9), '#26292c'))


def road_wheels(m, axles, track, radius, width, rim, colour='#c9ccca', lugs=10, windows=5):
    """Stands the kit's steel wheels with a road tyre of few faces, for the vehicles of the traffic."""
    # The kit loads its modules before this one is asked for, so it is only reached for here.
    from . import fit_wheels

    tyres = dict(lugs=lugs, depth=0.01, land=0.76, bulge=False, shoulder=0.04)
    fit_wheels(m, axles, track, radius, width, rim, tyres, dict(style='steel', colour=colour, windows=windows, dish=0.06, hub=0.085, slot=0.46))


def panel_van(
    m,
    colour,
    half,
    nose,
    tail,
    roof,
    axles,
    radius,
    track,
    tyre_width=0.22,
    sill=0.38,
    clad=0.56,
    brow=0.95,
    cowl=(0.7, 1.28),
    brim=(1.42, 2.0),
    band=None,
    cab=False,
    grey='#8e8b80',
    back_glass=True,
    livery=None,
):
    """A van with a short bonnet, in one piece: the nose, the windscreen and the cab doors, and
    behind them the load space up to `roof` with a sliding door on the right and two doors at
    the back; or, as a `cab`, only as far back as `tail` and no higher than the windscreen, for
    a body of another kind to stand behind (the back wheels are stood all the same). `brow` is the height of the bonnet's front edge,
    `cowl` and `brim` the foot and the top of the windscreen as (distance behind the nose,
    height). `band` is a stripe along the sides as (foot, top, colour, front, back), and
    `livery(solid, far)` cuts anything else into the straight body. Returns what bends a
    fitting with the body."""
    far = m.far
    front, rear = axles
    foot, top = (nose - cowl[0], cowl[1]), (nose - brim[0], brim[1])
    waist = cowl[1] + 0.06
    k = half / 1.03
    if cab:
        outline = [
            (nose - 0.14, sill, 0.05),
            (nose, sill + 0.12, 0.08),
            (nose, brow, 0.1),
            (*foot, 0.05),
            (*top, 0.2),
            (top[0] - 0.4, roof, 0.3),
            (tail, roof, 0.03),
            (tail, sill, 0.03),
        ]
    else:
        outline = [
            (nose - 0.14, sill, 0.05),
            (nose, sill + 0.12, 0.08),
            (nose, brow, 0.1),
            (*foot, 0.05),
            (*top, 0.22),
            (top[0] - 0.6, roof - 0.04, 0.45),
            (tail + 0.8, roof),
            (tail, roof - 0.02, 0.07),
            (tail, sill + 0.12, 0.05),
            (tail + 0.1, sill + 0.02, 0.04),
        ]
    shaping = dict(
        # The nose is drawn in and rounded as seen from above; the sides lean in above the waist.
        plan=ease((nose - 0.62, half), (nose + 0.04, half - 0.09 * k)),
        lean=lambda y, z: 0.05 * (z - waist) / (max(roof, top[1]) - waist) if z > waist else 0.02 * ((waist - z) / (waist - sill)) ** 2,
        crown=lambda y: 0.04,
        bow=lambda u, y, z: (1 - u * u) * 0.08 * step(nose - 1.95, nose - 0.45, y),
        span=(sill, roof),
    )
    slices = {0: [-0.6 * k, 0.0, 0.6 * k], 1: [nose - 1.6, nose - 1.1, nose - 0.62, nose - 0.4, nose - 0.2, nose - 0.08], 2: []}
    ride = {0: slices[0], 1: slices[1], 2: [waist]}

    def on_body(solid):
        return rides(solid, half, None if far else ride, **shaping)

    def bold(edge):
        return all(abs(v.co.x) > half - 1e-4 for v in edge.verts) and min(v.co.z for v in edge.verts) > sill + 0.06

    rounding = dict(edge=0, corners=[(bold, 0.08, 3)], pitch=0, steps=3)
    side, origin = side_plane(half, 0, 0)
    screen, screen_origin, screen_length = raked_plane(foot, top, 1)
    back, back_origin, _ = raked_plane((tail, 0), (tail, 1), -1)
    screen_glass = [(-0.86 * k, 0.09, 0.06), (0.86 * k, 0.09, 0.06), (0.82 * k, screen_length - 0.07, 0.1), (-0.82 * k, screen_length - 0.07, 0.1)]
    door_glass = [(foot[0] - 0.21, waist + 0.05, 0.03), (top[0] - 0.03, top[1] - 0.07, 0.05), (top[0] - 0.38, top[1] - 0.07, 0.05), (top[0] - 0.38, waist + 0.05, 0.04)]
    rear_glass = [(0.12, waist + 0.2, 0.04), (0.78 * k, waist + 0.2, 0.04), (0.78 * k, waist + 0.56, 0.04), (0.12, waist + 0.56, 0.04)]
    door_back = top[0] - 0.47

    def cuts(solid):
        clean(solid)
        if band:
            low, high, tint, start, end = band
            slice_at(solid, 2, [low, high])
            slice_at(solid, 1, [y for y in (start, end) if tail + 0.2 < y < nose - 0.2])
            paint(solid, tint, lambda at: low < at.z < high and abs(at.x) > half - 1e-3 and end < at.y < start)
        if livery:
            livery(solid, far)
        window(solid, screen_glass, screen, screen_origin, both=False, far=far)
        window(solid, door_glass, side, origin, far=far)
        if back_glass and not cab:
            window(solid, rear_glass, back, back_origin, far=far)
        if not far:
            window(solid, [(-0.5 * k, brow - 0.23, 0.03), (0.5 * k, brow - 0.23, 0.03), (0.56 * k, brow - 0.02, 0.03), (-0.56 * k, brow - 0.02, 0.03)], FRONT, (0, nose, 0), 0.04, both=False, colour='#17191b')
            # The seams: the bonnet, the cab doors, and behind them the sliding door and the back doors.
            bonnet, bonnet_origin, bonnet_length = raked_plane((nose, brow), foot)
            groove(solid, [(0.9 * k, bonnet_length + 0.02), (0.86 * k, 0.06), (-0.86 * k, 0.06), (-0.9 * k, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
            groove(solid, rounded([(door_back, sill + 0.07), (door_back, top[1] + 0.04, 0.06), (top[0] - 0.06, top[1] + 0.04)], 2, False), side, origin)
            groove(solid, [(foot[0] - 0.02, waist - 0.03), (foot[0] - 0.06, brow - 0.07)], side, origin)
            if not cab:
                slide = rounded([(door_back - 0.14, sill + 0.07), (door_back - 0.14, roof - 0.42, 0.06), (door_back - 1.3, roof - 0.42, 0.06), (door_back - 1.3, sill + 0.07)], 2, False)
                groove(solid, slide, side, origin, both=False)
                groove(solid, [(0, sill + 0.28), (0, roof - 0.12)], back, back_origin, both=False)
                groove(solid, rounded([(-0.9 * k, sill + 0.28), (-0.9 * k, roof - 0.12, 0.05), (0.9 * k, roof - 0.12, 0.05), (0.9 * k, sill + 0.28)], 2, False), back, back_origin, both=False)
        paint(solid, PLASTIC, lambda at: at.z < clad)
        wheels = [(front, radius)] if cab else [(front, radius), (rear, radius)]
        arches([solid], wheels, half=radius + 0.075, rise=radius + 0.08, power=2.3, inner=track - tyre_width / 2 - 0.1, steps=8, far=far)

    m.add('painted', panel(outline, half, colour, far, cuts=cuts, slices=slices, **rounding, **shaping))
    under = tail + 0.06 if not cab else tail
    m.add('trim', prism([(nose - 0.16, sill + 0.06), (nose - 0.46, sill - 0.1), (under + 0.3, sill - 0.1), (under, sill + 0.06), (under, sill + 0.1), (nose - 0.16, sill + 0.1)], -0.55 * k, 0.55 * k, '#202325'))

    straight = panel(outline, half, colour, far, cuts=clean, **rounding)

    def piece(part, tint, proud, *regions, casts=False):
        m.add(part, on_body(patch(straight, regions, proud, tint)), casts=casts)

    # The front bumper, of the body's own skin, and the lamps wrapped round the corners of the nose.
    piece('trim', grey, 0.02, region([(nose - 0.47, sill - 0.1), (nose + 0.3, sill - 0.1), (nose + 0.3, brow - 0.27), (nose - 0.47, brow - 0.27)], -3.0, 3.0, both=False), casts=True)
    lens_side = [(nose - 0.2, brow - 0.13), (nose + 0.3, brow - 0.17), (nose + 0.3, brow - 0.01), (nose - 0.16, brow + 0.02)]
    lens_face = [(0.66 * k, brow - 0.16), (1.4, brow - 0.17), (1.4, brow + 0.03), (0.66 * k, brow - 0.04)]
    piece('lamp.head', WARM, 0.009, region(lens_side, 0.5, 3.0), region(lens_face, nose - 0.56, nose + 0.3, FRONT))
    if not cab:
        tall = [(0.84 * k, sill + 0.2), (1.3, sill + 0.2), (1.3, waist + 0.04), (0.84 * k, waist + 0.04)]
        piece('lamp.tail', RED, 0.008, region([(tail + 0.3, sill + 0.5), (tail - 0.2, sill + 0.5), (tail - 0.2, waist - 0.06), (tail + 0.3, waist - 0.06)], 0.5, 3.0), region(tall, tail - 0.3, tail + 0.07, FRONT))
        bumper(m, tail + 0.02, 0.12, sill + 0.05, 0.2, half - 0.04, grey, facing=-1, corner=0.06)
        m.add('trim', box((0.56, 0.02, 0.15), (0, tail - 0.008, sill + 0.5), PLASTIC))
        m.point('plate.rear', (0, tail - 0.019, sill + 0.5), (0, 0, 180))
        m.point('hitch', (0, tail - 0.12, sill + 0.08), (0, 0, 180))
    m.add('trim', on_body(box((0.56, 0.03, 0.15), (0, nose + 0.012, sill + 0.24), PLASTIC)))
    m.point('plate.front', (0, nose + 0.11, sill + 0.24))
    m.point('lamp.beam', (0, nose + 0.1, brow - 0.07))
    m.point('seat', (-0.45 * k, top[0] - 0.3, waist - 0.16))
    if not far:
        piece('lamp.amber', AMBER, 0.008, region([(nose - 0.39, brow - 0.12), (nose - 0.23, brow - 0.14), (nose - 0.19, brow + 0.035), (nose - 0.26, brow + 0.042)], 0.5, 3.0))
        m.add('glass', on_body(pane(straight, screen_glass, screen, screen_origin, (-0.3, 0.3), False, colour=GLASS)))
        m.add('glass', on_body(pane(straight, door_glass, colour=GLASS)))
        if not cab:
            piece('lamp.reverse', WHITE, 0.008, region([(tail + 0.3, sill + 0.35), (tail - 0.2, sill + 0.35), (tail - 0.2, sill + 0.47), (tail + 0.3, sill + 0.47)], 0.5, 3.0), region(tall, tail - 0.3, tail + 0.07, FRONT))
            if back_glass:
                m.add('glass', on_body(pane(straight, rear_glass, back, back_origin, (-0.3, 0.3), colour='#31454e')))
            m.add('trim', box((0.03, 0.03, 0.2), (0.06, tail - 0.012, waist - 0.2), PLASTIC))
        for z in (brow - 0.175, brow - 0.12, brow - 0.065):
            m.add('trim', on_body(box((1.0 * k, 0.03, 0.022), (0, nose - 0.022, z), '#646a6c')))
        m.add('trim', on_body(box((1.8 * k, 0.1, 0.03), (0, foot[0] + 0.03, foot[1] - 0.004), PLASTIC)))
        wipers(m, screen, screen_origin + screen[1] * 0.07, 0.84 * k, shaped=on_body)
        mirror(m, (half - 0.05, foot[0] - 0.22, waist + 0.16), 0.17, (0.14, 0.24), PLASTIC)
    straight.free()
    road_wheels(m, [('f', front), ('r', rear)], track, radius, tyre_width, radius * 0.6)
    return on_body


def canoe(m, at, length=4.9, beam=0.88, depth=0.3, colour='#b5533c', bars=(0.8, -0.8), wide=1.5):
    """A canoe carried keel up on two bars across a roof, strapped down to them. `at` is the middle
    of the roof under it, and `bars` are where the bars lie along the vehicle from there."""
    x, y, z = at
    lift = 0.09
    for along in bars:
        m.add('trim', box((wide, 0.08, 0.06), (x, y + along, z + lift - 0.03), DARK))
        if not m.far:
            for way in (-1, 1):
                m.add('trim', box((0.06, 0.06, lift - 0.02), (x + way * (wide / 2 - 0.1), y + along, z + (lift - 0.06) / 2), DARK))
    stations = 5 if m.far else 9
    places = 4 if m.far else 6
    rings = []
    for i in range(stations):
        t = -1 + 2 * i / (stations - 1)
        # Full in the middle and drawn to a point at each end, where the stems stand a little higher.
        full = max(0.04, (1 - abs(t) ** 2.4) ** 0.8)
        high = depth * (0.55 + 0.45 * full) if abs(t) < 0.99 else depth * 0.62
        ring = []
        for j in range(places + 1):
            a = math.pi * j / places
            ring.append(Vector((x - math.cos(a) * beam / 2 * full, y + t * length / 2, z + lift + math.sin(a) ** 0.8 * high)))
        rings.append(ring)
    hull = sweep(rings, colour)
    bmesh.ops.recalc_face_normals(hull, faces=hull.faces[:])
    m.add('trim', hull, 60)
    if not m.far:
        m.add('trim', box((0.05, length * 0.7, 0.03), (x, y, z + lift + depth + 0.002), '#8e3f2e'))
        for along in bars:
            belt = [(x - beam * 0.52, y + along + 0.06, z + lift), (x - beam * 0.4, y + along + 0.06, z + lift + depth * 0.8), (x, y + along + 0.06, z + lift + depth + 0.03), (x + beam * 0.4, y + along + 0.06, z + lift + depth * 0.8), (x + beam * 0.52, y + along + 0.06, z + lift)]
            for a, b in zip(belt, belt[1:]):
                m.add('trim', bar(a, b, 0.05, 0.016, '#e9e2cf', up=(0, 1, 0)), ROUND)
