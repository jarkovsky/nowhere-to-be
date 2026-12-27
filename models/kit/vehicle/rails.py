"""What rolls on rails: flanged wheels in pairs or one by one, buffers and the hook between them,
the round lamps of a railway, steps to a high door, fine lines painted round a panel, and
sheets and roofs with an arch across them. Everything here stands on the top of the rails, which is
the ground of the model, and a vehicle's origin is midway between the faces of its buffers.
"""
import math

import bmesh
from mathutils import Vector

from .body import pane, side_plane
from .solids import ABOVE, FRONT, bar, box, ink, join, lathe, mirrored, move, pipe, prism, sweep

#: How far out the middle of a tread runs, on standard gauge.
TREAD = 0.745
#: Where buffers are on every railway here: how far out, and how high.
BUFFER_OUT, BUFFER_UP = 0.875, 1.05

STEEL, IRON, SOOT = '#aeb3b0', '#34393b', '#1f2325'


def small(m, solid, part='trim', casts=False):
    """Adds a piece too small to show its edges: it is lit as one round thing, which takes a third of the
    corners, and is not looked at when the rest is shaded."""
    m.add(part, solid, 180, casts=casts)


def tyred(radius, sides, colour, steel='#878d8b', rim=0.075, plain=False):
    """The tyre of a wheel facing +X, its tread on the rail and its flange inside it, and the ring that carries it."""
    if plain:
        return lathe([(0, -0.07), (radius, -0.07), (radius, 0.06), (0, 0.06)], sides, colour, turn=math.pi / 2)
    inner = radius - rim
    solid = lathe(
        [(inner, 0.045), (radius - 0.035, 0.055), (radius, 0.055), (radius, -0.062), (radius + 0.02, -0.088), (inner, -0.088)],
        sides, colour, turn=math.pi / 2)
    number = ink(steel)
    for face in solid.faces:
        at = face.calc_center_median()
        if math.hypot(at.y, at.z) > radius - 0.036:
            face.material_index = number
    return solid


def spoked_wheel(radius, spokes, colour, crank=0.0, sides=18, plain=False):
    """A driven wheel facing +X round its own middle: spokes, a hub, and with a `crank` the pin
    straight up from the hub at that distance, and the weight across from it."""
    wheel = tyred(radius, sides, colour, plain=plain)
    if plain:
        return wheel
    rim = radius - 0.07
    for k in range(spokes):
        a = math.pi / 2 + 2 * math.pi * (k + 0.5) / spokes
        way = Vector((0, math.cos(a), math.sin(a)))
        side = Vector((0, -way.z, way.y)) * 0.03
        # Three-sided, with an edge to the front, which catches the light as a round spoke does.
        ends = [(way * 0.07, 0.045), (way * rim, 0.02)]
        join(wheel, sweep([[at + side + Vector((-0.025, 0, 0)), at + Vector((out, 0, 0)), at - side + Vector((-0.025, 0, 0))] for at, out in ends], colour))
    join(wheel, lathe([(0, -0.07), (0.1, -0.07), (0.09, 0.07), (0, 0.07)], 8, colour))
    if crank:
        join(wheel, prism([(-0.075, -0.04), (0.075, -0.04), (0.062, crank + 0.06), (-0.062, crank + 0.06)], -0.03, 0.066, colour))
        join(wheel, move(lathe([(0, 0.03), (0.042, 0.03), (0.042, 0.33), (0, 0.33)], 6, STEEL), (0, 0, crank)))
        arc = rim + 0.01
        angles = [math.radians(d) for d in (-142, -120, -90, -60, -38)]
        outline = [(arc * math.cos(a), arc * math.sin(a)) for a in angles] + [(0.10, -0.20), (-0.10, -0.20)]
        join(wheel, prism(outline, -0.03, 0.05, colour))
    return wheel


def wheelset(radius, colour, sides=16, spokes=0, axle=IRON, plain=False):
    """Two wheels on their axle, round its middle."""
    if spokes and not plain:
        half = spoked_wheel(radius, spokes, colour, sides=sides)
    else:
        half = tyred(radius, sides, colour, plain=plain)
        if not plain:
            rim = radius - 0.07
            join(half, lathe([(0, -0.05), (rim, -0.05), (rim, 0.0), (rim * 0.62, 0.03), (0.13, -0.005), (0.11, 0.075), (0, 0.075)], sides, colour, turn=math.pi / 2))
    pair = mirrored(move(half, (TREAD, 0, 0)))
    if not plain:
        join(pair, lathe([(0, -0.70), (0.07, -0.70), (0.07, 0.70), (0, 0.70)], 8, axle))
    return pair


def buffers(m, beam, face, colour=IRON, head='#4a5052', radius=0.22, out=BUFFER_OUT, up=BUFFER_UP, sides=11):
    """The pair of buffers at one end, from the `beam` they stand on to the `face` that meets the next vehicle's."""
    way = 1 if face > beam else -1
    long = abs(face - beam)
    if m.far:
        profile = [(0, -0.02), (0.09, -0.02), (0.09, long - 0.04), (radius, long - 0.03), (0, long)]
        solid = lathe(profile, 5, colour, axis=1)
    else:
        case = long * 0.56
        profile = [(0, -0.02), (0.125, -0.02), (0.1, case), (0.065, case), (0.065, long - 0.06), (radius, long - 0.03), (radius, long - 0.006), (0, long)]
        solid = lathe(profile, sides, colour, axis=1)
        number = ink(head)
        for face_ in solid.faces:
            if face_.calc_center_median().y > case - 0.001:
                face_.material_index = number
    if way < 0:
        for v in solid.verts:
            v.co.y = -v.co.y
        bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    m.add('trim', mirrored(move(solid, (out, beam, up))), 180 if m.far else 75)


def hook(m, beam, way, colour=IRON, up=BUFFER_UP):
    """The drawhook in the middle of a beam with its screw coupling hanging from it, and the air hose beside it."""
    if m.far:
        return
    small(m, pipe([(0, beam, up), (0, beam + way * 0.2, up), (0, beam + way * 0.27, up + 0.07), (0, beam + way * 0.21, up + 0.12)], 0.036, colour, 5))
    small(m, mirrored(bar((0.05, beam + way * 0.2, up + 0.02), (0.06, beam + way * 0.17, up - 0.34), 0.03, 0.03, colour, up=(1, 0, 0))))
    small(m, box((0.2, 0.06, 0.06), (0, beam + way * 0.17, up - 0.35), colour))
    small(m, pipe([(0.34 * way, beam, up - 0.08), (0.34 * way, beam + way * 0.15, up - 0.14), (0.3 * way, beam + way * 0.1, up - 0.56)], 0.026, SOOT, 5))


def rail_lamp(m, part, at, radius=0.13, way=1, case=IRON, ring='#b8923a', lens='#fff0c8', deep=0.2, foot=0.0):
    """A round lamp with a glass as wide as itself: `at` is the middle of its glass. `foot` is how far down its stand goes."""
    x, y, z = at
    if m.far:
        return m.add(part, box((radius * 1.8, 0.3, radius * 1.8), (x, y - way * 0.15, z), lens), 180)
    sides = 11
    body = [(0, -deep), (radius * 0.86, -deep), (radius * 1.06, -deep * 0.3), (radius * 1.08, 0.0), (radius * 0.84, 0.0), (0, -0.02)]
    solid = lathe(body, sides, case, axis=1)
    number = ink(ring)
    for face in solid.faces:
        if face.calc_center_median().y > -deep * 0.32:
            face.material_index = number
    glass = lathe([(0, -0.03), (radius * 0.86, -0.03), (radius * 0.86, 0.004), (0, 0.024)], sides, lens, axis=1)
    for piece in (solid, glass):
        if way < 0:
            for v in piece.verts:
                v.co.y = -v.co.y
            bmesh.ops.reverse_faces(piece, faces=piece.faces[:])
        move(piece, at)
    m.add('trim', solid, 70)
    m.add(part, glass, 90)
    back = y - way * deep * 0.6
    small(m, box((radius * 0.9, deep * 0.5, 0.06), (x, back, z + radius + 0.015), case))
    if foot:
        small(m, prism([(-radius * 0.95, z - radius - foot), (radius * 0.95, z - radius - foot), (radius * 0.6, z - radius * 0.6), (-radius * 0.6, z - radius * 0.6)], back - 0.05, back + 0.05, case, FRONT, (x, 0, 0)))


def treads(m, y, wide, top, levels, out, colour=IRON, board='#6d5a44', deep=0.2, both=True):
    """Steps under a door in the side, on two hangers: `levels` are the heights of the boards and how far
    out each one's middle is; `top` is where the hangers are fixed, `out` how far out that is."""
    if m.far:
        return
    lowest = levels[-1]
    parts = []
    for end in (-wide / 2 + 0.02, wide / 2 - 0.02):
        parts.append(bar((out - 0.03, y + end, top), (lowest[1] - 0.04, y + end, lowest[0] - 0.02), 0.04, 0.02, colour, up=(0, 1, 0)))
    for up, x in levels:
        parts.append(box((deep, wide, 0.035), (x, y, up), board))
    for part in parts:
        small(m, mirrored(part) if both else part)


def lining(corners, out, width, colour, proud=0.004):
    """A fine line painted round a panel, through its `corners` (in 3D, in order), on a face that looks
    towards `out`: a ridge too low to see as one, but nothing is cut for it."""
    out = Vector(out).normalized()
    corners = [Vector(c) for c in corners]
    rings = []
    for i, at in enumerate(corners):
        into = (at - corners[i - 1]).normalized()
        away = (corners[(i + 1) % len(corners)] - at).normalized()
        side = (out.cross(into).normalized() + out.cross(away).normalized())
        side = side / max(0.25, side.length_squared / 2) * (width / 2)
        rings.append([at + side + out * proud, at - side + out * proud, at - out * 0.006])
    return sweep(rings, colour, loop=True)


def arched(half, eaves, crown, steps=8):
    """The top of a wall across the vehicle, from its left to its right: at the height `eaves` at the sides, `crown` in the middle."""
    rise = crown - eaves
    reach = (half * half + rise * rise) / (2 * rise)
    most = math.asin(half / reach)
    return [(reach * math.sin(a), crown - reach + reach * math.cos(a)) for a in (most * (2 * k / steps - 1) for k in range(steps + 1))]


def roof_sheet(half, eaves, crown, thick, back, front, colour, steps=8, droop=0.0, ends=0.0):
    """A roof bent across the vehicle, `thick`, from `back` to `front`. With `droop` its two ends fall by that much over the length `ends`."""
    top = arched(half, eaves, crown, steps)
    under = [(x * (half - thick) / half, z - thick) for x, z in reversed(top)]
    places = [back, front]
    if droop:
        places = [back, back + ends * 0.35, back + ends, front - ends, front - ends * 0.35, front]
    rings = []
    for y in places:
        near = min(y - back, front - y)
        fall = droop * (1 - min(1.0, near / ends)) ** 2 if droop else 0.0
        rings.append([Vector((x, y, z - fall)) for x, z in top + under])
    return sweep(rings, colour)


def oval(x, z, half, tall, sides=14):
    """An upright oval as an outline."""
    return [(x + half * math.cos(2 * math.pi * k / sides), z + tall * math.sin(2 * math.pi * k / sides)) for k in range(sides)]


# --- Small wooden coaches and vans on two axles --------------------------------------------------
#: Glass as the sky lights it, for a far shape, which has none of its own.
FAR_PANE = '#4b5964'
PANE = '#22323a'


def underframe(m, beam, face, axle, radius, colour=IRON, beams='#93302a', wheel='#4a4f50'):
    """What a small coach stands on: its frame between two buffer beams, two axles in their guards with a leaf
    spring over each box, buffers and hooks. The wheels are `wheel.front` and `wheel.rear`."""
    far = m.far
    long = beam - 0.08
    m.add('trim', mirrored(box((0.09, long * 2, 0.22), (1.02, 0, 0.98), colour)), 180 if far else 40)
    if not far:
        m.add('trim', box((1.96, long * 2, 0.05), (0, 0, 1.03), SOOT))
    for way in (1, -1):
        m.add('trim', box((2.44, 0.09, 0.3), (0, way * (beam - 0.045), 1.03), beams))
        buffers(m, way * beam, way * face, colour)
        hook(m, way * beam, way, colour)
    for name, y in (('wheel.front', axle), ('wheel.rear', -axle)):
        if far:
            m.stand(name, wheelset(radius, wheel, 8, plain=True), (0, y, radius), 180)
            m.add('trim', mirrored(prism([(y - 0.42, 0.92), (y - 0.13, 0.42), (y + 0.13, 0.42), (y + 0.42, 0.92)], 0.93, 1.02, colour)), 180)
            continue
        if name == 'wheel.front':
            m.stand(name, wheelset(radius, wheel, 15), (0, y, radius), 40)
        else:
            m.stand(name, None, (0, y, radius), like='wheel.front')
        small(m, mirrored(prism([(y - 0.46, 0.9), (y - 0.16, 0.34), (y + 0.16, 0.34), (y + 0.46, 0.9)], 0.93, 0.96, colour)))
        m.add('trim', mirrored(box((0.17, 0.22, 0.24), (1.02, y, radius), '#454c4e')))
        leaf = [(y - 0.62, 0.86), (y - 0.3, 0.75), (y + 0.3, 0.75), (y + 0.62, 0.86), (y + 0.2, 0.62), (y - 0.2, 0.62)]
        small(m, mirrored(prism(leaf, 0.98, 1.06, '#3e4547')))


def matchboard(m, x, y0, y1, low, high, pitch, colour, part='trim'):
    """The joints between upright boards on both sides of a coach, as thin dark ridges, which cut nothing."""
    if m.far:
        return
    count = max(1, round((y1 - y0) / pitch))
    for k in range(1, count):
        y = y0 + (y1 - y0) * k / count
        # Three-sided: only its edge shows.
        small(m, mirrored(prism([(x - 0.004, y - 0.008), (x + 0.004, y), (x - 0.004, y + 0.008)], low, high, colour, ABOVE)), part)


def side_pane(m, x, y0, y1, low, high, frame, wide=0.06, bar_at=None):
    """A window in both sides of a wooden coach: a pane in a frame of `wide` wood standing a little proud, with
    a glazing bar across it at the height `bar_at`."""
    if m.far:
        return small(m, mirrored(box((0.03, y1 - y0, high - low), (x, (y0 + y1) / 2, (low + high) / 2), FAR_PANE)))
    small(m, mirrored(lining([(x, y0, low), (x, y1, low), (x, y1, high), (x, y0, high)], (1, 0, 0), wide, frame, 0.022)))
    m.add('glass', pane([(y0, low), (y1, low), (y1, high), (y0, high)], *side_plane(x, 0, 0), PANE, sunk=-0.006, margin=0, deep=0.05), 60, casts=False)
    if bar_at:
        small(m, mirrored(box((0.02, y1 - y0, 0.035), (x + 0.007, (y0 + y1) / 2, bar_at), frame)))


def end_pane(m, y, way, x0, x1, low, high, frame, wide=0.06):
    """A window in the end wall of a coach that stands at `y` and looks `way`."""
    if m.far:
        return small(m, box((x1 - x0, 0.03, high - low), ((x0 + x1) / 2, y, (low + high) / 2), FAR_PANE))
    ring = [(x0, y, low), (x1, y, low), (x1, y, high), (x0, y, high)]
    small(m, lining(ring, (0, way, 0), wide, frame, 0.022))
    plane = (Vector((-way, 0, 0)), Vector((0, 0, 1)), Vector((0, way, 0)))
    outline = [(-way * x0, low), (-way * x1, low), (-way * x1, high), (-way * x0, high)]
    m.add('glass', pane(outline if way < 0 else outline[::-1], plane, (0, y, 0), PANE, sunk=-0.006, both=False, margin=0, deep=0.05), 60, casts=False)


def verandah(m, wall, end, half, floor, eaves, colour=IRON, gap=0.34, board='#6d5a44', high=1.0, bars=4, steps=True):
    """An open platform between the end `wall` of a coach and the `end` of its frame: its floor, the posts that carry the
    roof, a railing with a gap in the middle to walk through (none if 0), and steps down on both sides."""
    way = 1 if end > wall else -1
    y = end - way * 0.07
    m.add('trim', box((half * 2, abs(end - wall), 0.09), (0, (wall + end) / 2, floor - 0.045), board), 180 if m.far else 40)
    if m.far:
        small(m, mirrored(box((0.09, 0.09, eaves - floor), (half - 0.05, y, (eaves + floor) / 2), colour)))
        return small(m, mirrored(box((half - gap, 0.05, high - 0.1), ((half + gap) / 2, y, floor + high * 0.55), colour)))
    small(m, mirrored(pipe([(half - 0.05, y, floor - 0.05), (half - 0.05, y, eaves + 0.05)], 0.036, colour, 5)))
    top = floor + high
    small(m, mirrored(bar((max(gap, 0), y, top), (half - 0.05, y, top), 0.05, 0.045, colour)))
    small(m, mirrored(bar((max(gap, 0), y, floor + 0.12), (half - 0.05, y, floor + 0.12), 0.03, 0.03, colour)))
    if gap:
        small(m, mirrored(pipe([(gap, y, floor - 0.05), (gap, y, top)], 0.026, colour, 5)))
    for k in range(1, bars + 1):
        x = max(gap, 0) + (half - 0.05 - max(gap, 0)) * k / (bars + 1)
        small(m, mirrored(prism([(x - 0.012, y - 0.01), (x + 0.012, y - 0.01), (x, y + 0.014)], floor + 0.12, top, colour, ABOVE)))
    if steps:
        middle, wide = (wall + end) / 2 - way * 0.05, abs(end - wall) - 0.2
        treads(m, middle, wide, floor - 0.02, [(0.76, half - 0.05), (0.44, half + 0.02)], half - 0.06, colour, board)
        near = wall + way * 0.03
        small(m, mirrored(pipe([(half + 0.02, near, floor + 0.1), (half + 0.05, near, floor + 0.2), (half + 0.05, near, floor + 1.2), (half + 0.02, near, floor + 1.3)], 0.018, '#b8923a', 5)))
