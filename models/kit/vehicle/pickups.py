"""What the pickups and the small lorries need beyond the kit: an open load bed and what lines
it, a roll bar with a row of lamps, a step under the doors, and the lean every one of their
body sides shares.
"""
import math

import bmesh
from mathutils import Vector

from .body import arches, flare, groove, panel, raked_plane, rides, side_plane, upright, window
from .fittings import DARK, METAL, WARM, bumper, handle, mirror, mud_flap, round_lamp, square_lamp, wipers
from .solids import ABOVE, FRONT, bar, box, cut, ease, join, lathe, line, middle, mirrored, move, pipe, placed, prism, rounded, runs, shrink, soften, step, sweep, turn

__all__ = [
    'CHROME', 'OLD_GLASS', 'SHADOW', 'bale', 'band', 'beacon', 'bed_liner', 'bed_pocket',
    'bed_rails', 'cab_over', 'chassis', 'churn', 'flank', 'lamp_pod', 'old_front', 'plain_bumper',
    'plain_lamp', 'pontoon', 'roll_bar', 'sheepdog', 'spar', 'step_bar',
]


def flank(sill, shoulder, top, tuck=0.05, tip=0.035):
    """How far a body side stands in at each height, for `lean`: widest along the `shoulder`, where
    it creases, tucked under by `tuck` at the `sill` and tipped in by `tip` at the `top`."""

    def lean(z):
        if z > shoulder:
            return tip * (z - shoulder) / (top - shoulder)
        return tuck * (max(0.0, shoulder - z) / (shoulder - sill)) ** 1.7

    return lean


def bed_pocket(solid, front, back, half, floor, colour, top=3.0):
    """Opens a load bed in a straight panel from above: the space between `front` and `back`,
    `half` to each side, down to `floor`. Its walls and floor take `colour`."""
    room = box((half * 2, front - back, top - floor), (0, (front + back) / 2, (top + floor) / 2), colour)
    return cut(solid, room)


def bed_liner(m, front, back, half, floor, thick=0.03, ribs=9, colour='#5c5148', part='trim'):
    """The floor of a load bed, lying on the pocket's own floor with its top at `floor`: a sheet
    pressed into `ribs` running along the vehicle."""
    low, crest, valley = floor - thick, floor, floor - 0.012
    if m.far:
        m.add(part, box((half * 2, front - back, thick), (0, (front + back) / 2, floor - thick / 2), colour))
        return
    pitch = half * 2 / ribs
    outline = [(half, low), (-half, low)]
    for k in range(ribs):
        left = -half + pitch * k
        outline += [(left, valley), (left + pitch * 0.2, valley), (left + pitch * 0.3, crest), (left + pitch * 0.9, crest)]
    outline += [(half, valley)]
    m.add(part, prism(outline, back, front, colour, FRONT), 30)


def bed_rails(m, front, back, x, z, colour, width=0.1, height=0.045, part='painted', ends=True):
    """A rolled rail along the top of each side of a bed, and across its front."""
    for side in (-1, 1):
        rail = box((width, front - back, height), (side * x, (front + back) / 2, z + height / 2 - 0.005), colour)
        m.add(part, rail if m.far else soften(rail, 0.014, 2))
    if ends:
        across = box((x * 2 - width, width * 0.8, height), (0, front - width * 0.4, z + height / 2 - 0.005), colour)
        m.add(part, across if m.far else soften(across, 0.014, 2))


def roll_bar(m, y, half, foot, top, stay, colour=METAL, radius=0.045, lamps=(0.22, 0.62), lamp_radius=0.105):
    """A roll bar behind a cab: a hoop of tube standing at `y` from `foot` up to `top`, a stay
    from each shoulder back and down to `stay`, a (y, z), and a row of lamps along its top, at
    `lamps` out from the middle on both sides."""
    if m.far:
        m.add('trim', box((half * 2, radius * 2, radius * 2), (0, y, top), colour))
        m.add('trim', mirrored(box((radius * 2, radius * 1.7, top - foot), (half, y, (top + foot) / 2), colour)))
    else:
        outline = rounded([(-half, foot), (-half, top, 0.16), (half, top, 0.16), (half, foot)], 3, loop=False)
        m.add('trim', pipe(placed(outline, FRONT, depth=y), radius, colour, 8), 70)
        shoulder = top - 0.2
        m.add('trim', mirrored(pipe([(half, y - 0.01, shoulder), (half, stay[0], stay[1])], radius * 0.8, colour, 6)), 70)
        # A plate under each foot.
        for at_y, at_z in ((y, foot), stay):
            m.add('trim', mirrored(box((0.11, 0.16, 0.02), (half, at_y, at_z + 0.008), colour)))
    for x in lamps:
        if not m.far:
            m.add('trim', mirrored(box((0.04, 0.04, 0.07), (x, y, top + radius + 0.02), colour)))
        round_lamp(m, 'lamp.head', (x, y - 0.03, top + radius + lamp_radius + 0.04), lamp_radius, 1, DARK, WARM, 0.06)


def step_bar(m, front, back, x, z, hang, colour=DARK, radius=0.04):
    """A tube step under the doors on each side, from `front` to `back` at `x` out and `z` high,
    its ends turned in, hung on two brackets from (x, z) of `hang` under the body."""
    if m.far:
        return
    inner = hang[0]
    line = [(inner, front + 0.1, z + 0.02), (x, front, z), (x, back, z), (inner, back - 0.1, z + 0.02)]
    m.add('trim', mirrored(pipe(line, radius, colour, 6)), 70)
    for y in (front - (front - back) * 0.2, back + (front - back) * 0.2):
        m.add('trim', mirrored(bar((x - 0.01, y, z), (inner, y, hang[1]), 0.05, 0.03, colour, up=(0, 1, 0))))
    # The tread on top of the tube.
    m.add('trim', mirrored(box((radius * 1.5, (front - back) * 0.8, 0.012), (x, (front + back) / 2, z + radius), '#3d4347')))


def chassis(m, front, back, low, high, half=0.5, colour='#26292b', rake=0.25):
    """What shows under a body: a dark keel from `front` to `back`, cut back at both ends."""
    outline = [(front, high - 0.04), (front - rake, low), (back + rake, low), (back, high - 0.04), (back, high), (front, high)]
    m.add('trim', prism(outline, -half, half, colour))


# A truck of the fifties: a rounded bonnet between separate wings that run back into the boards
# under the doors, and a tall rounded cab with a windscreen in two panes.

CHROME = '#c9cdc6'
SHADOW = '#232628'
OLD_GLASS = '#16232a'


def pontoon(yc, zc, radius, inner, outer, colour, start=4, end=168, steps=14, skirt=0.2, thick=0.1, nose=True, fine=True, far=False):
    """A separate wing over a wheel on the right-hand side (mirror it for the other): a band from
    `inner` out to `outer` whose crown runs at `radius` round the middle of the wheel (yc, zc),
    from `start` degrees up from straight ahead over to `end`. With a `nose` it is fuller over
    the wheel than at its front end. It rolls down at its outer edge into a skirt `skirt` deep,
    and is `thick` elsewhere. Unless it is `fine` its section has fewer corners."""
    rings = []
    steps = 6 if far else steps
    for i in range(steps + 1):
        angle = start + (end - start) * i / steps
        a = math.radians(angle)
        # Drawn in and down towards its nose.
        k = 1 - step(0, 50, angle - start) if nose else 0.0
        r = radius - 0.08 * k * k
        out = outer - 0.09 * k * k
        wide = out - inner
        if far:
            section = [(inner, 0.0), (out, -0.05), (out, -skirt), (inner, -thick)]
        elif not fine:
            section = [(inner, -0.03), (inner + wide * 0.4, 0.0), (out - 0.07, -0.04), (out, -0.13), (out, -skirt), (out - 0.04, -skirt), (out - 0.06, -thick), (inner, -thick)]
        else:
            section = [
                (inner, -0.03),
                (inner + wide * 0.35, 0.0),
                (inner + wide * 0.68, -0.012),
                (out - 0.07, -0.045),
                (out - 0.012, -0.1),
                (out, -0.15),
                (out, -skirt),
                (out - 0.035, -skirt),
                (out - 0.06, -thick),
                (inner, -thick),
            ]
        rings.append([Vector((x, yc + (r + n) * math.cos(a), zc + (r + n) * math.sin(a))) for x, n in section])
    return sweep(rings, colour)


def lamp_pod(m, at, radius, colour, length=0.34, rim=CHROME, fine=True):
    """A headlamp in a bullet-shaped pod standing on each wing, its lens at `at` on the right-hand
    side. Unless it is `fine`, the pod itself is the lamp's rim."""
    x, y, z = at
    if not m.far:
        shell = lathe(
            [(0, -length), (radius * 0.45, -length * 0.9), (radius * 0.85, -length * 0.55), (radius * 1.08, -0.06), (radius * 1.08, 0.0), (0, 0.0)],
            12 if fine else 8,
            colour,
            axis=1,
        )
        m.add('painted', mirrored(move(shell, (x, y, z))), 50)
        # The stalk it stands on.
        m.add('painted', mirrored(box((0.09, 0.14, 0.16), (x, y - length * 0.4, z - radius * 0.95), colour)))
    if fine or m.far:
        round_lamp(m, 'lamp.head', (x, y, z), radius * 0.92, 1, rim, WARM, 0.03)
    else:
        lens = lathe([(0, -0.01), (radius * 0.9, -0.01), (radius * 0.9, 0.012), (0, 0.035)], 8, WARM, axis=1)
        m.add('lamp.head', mirrored(move(lens, (x, y, z))), 50)


def old_front(
    m,
    paint,
    axle,
    radius,
    tyre_out,
    nose,
    cowl,
    back,
    sill,
    belt,
    roof,
    board,
    half=0.92,
    cowl_half=0.76,
    bonnet=(0.62, 0.5, 1.56, 1.4, 0.84),
    wing=(0.8, 0.5),
    lamp=0.14,
    rake=0.2,
    grille=CHROME,
    boards='#303a35',
    fine=True,
):
    """The front of a truck of the fifties, from its nose to the back of its cab. `axle` is where
    the front axle is along it and `radius` its wheels' size, `tyre_out` how far out the tyres
    reach. The bonnet runs from `nose` to `cowl` and the cab on to `back`; `sill`, `belt` and
    `roof` are the cab's heights, `board` the running board's. `bonnet` is its half width at the
    cowl and at the nose, its height at each, and its foot; `wing` the radius of the wings' crown
    round the wheel and how far in they start; `rake` how far the windscreen leans back. A
    vehicle only ever seen in traffic is not `fine`: its curves are of fewer pieces. Returns
    what rides on the cab needs to know of it."""
    far = m.far
    wide, narrow, high, low_top, foot = bonnet
    reach, inner = wing
    outer = tyre_out + 0.045

    # The bonnet: rounded along both shoulders and round its nose, narrowing to the nose, domed.
    # Its back end stands well inside the front of the cab.
    def bold(edge):
        at = middle(edge)
        on_top = at.z > (foot + low_top) / 2 and (runs(edge, 1, 0.5) or (runs(edge, 0) and at.y > nose - 0.01))
        return (on_top and at.y > cowl + 0.05) or (upright(edge) and at.y > nose - 0.01)

    def taper(y):
        return wide - (wide - narrow) * max(0.0, (y - cowl) / (nose - cowl)) ** 1.7

    m.add(
        'painted',
        panel(
            [(nose, foot), (nose, low_top), (cowl - 0.04, high), (cowl - 0.04, foot)],
            wide,
            paint,
            far,
            edge=0.02,
            corners=[(bold, 0.17, 4 if fine else 3)],
            slices={0: [-wide * 0.5, 0.0, wide * 0.5]},
            pitch=0.3,
            axes=(1,),
            plan=taper,
            crown=lambda y: 0.035,
        ),
    )

    # The grille: a bright shell on the nose with upright bars in it.
    shell_half, shell_low, shell_top = narrow * 0.86, foot - 0.02, low_top - 0.14
    lean = shell_half * 0.08
    shell = prism(
        rounded([(-shell_half, shell_low, 0.06), (shell_half, shell_low, 0.06), (shell_half - lean, shell_top, 0.12), (-shell_half + lean, shell_top, 0.12)], 3),
        nose - 0.16,
        nose + 0.03,
        grille,
        FRONT,
    )
    if not far:
        soften(shell, 0.015, 2)
        window(
            shell,
            [
                (-shell_half + 0.05, shell_low + 0.05, 0.04),
                (shell_half - 0.05, shell_low + 0.05, 0.04),
                (shell_half - lean - 0.05, shell_top - 0.05, 0.09),
                (-shell_half + lean + 0.05, shell_top - 0.05, 0.09),
            ],
            FRONT,
            (0, nose + 0.03, 0),
            0.035,
            both=False,
            colour='#1b1d1f',
        )
    if fine or not far:
        m.add('trim', shell)
    if not far:
        bars = 7 if fine else 5
        for k in range(bars):
            x = (k - (bars - 1) / 2) * (shell_half * 2 - 0.16) / bars
            m.add('trim', box((0.03, 0.03, shell_top - shell_low - 0.14), (x, nose + 0.004, (shell_top + shell_low) / 2 - 0.01), grille))
        # Louvres along the bonnet's sides behind the wings.
        for k in range(3 if fine else 0):
            louvre = mirrored(box((0.02, 0.3, 0.028), (wide - 0.002, cowl + 0.27, high - 0.36 + k * 0.07), '#1b1d1f'))
            m.add('trim', rides(louvre, wide, plan=taper))

    # The wings, with a lamp in a pod on each, and the boards they run back into.
    m.add('painted', mirrored(pontoon(axle, radius, reach, inner, outer, paint, steps=14 if fine else 9, fine=fine, far=far)), 50)
    pod = math.radians(60)
    lamp_at = ((inner + outer) / 2 + 0.03, axle + (reach + lamp * 0.2) * math.cos(pod) + 0.08, radius + (reach + lamp * 0.8) * math.sin(pod))
    lamp_pod(m, lamp_at, lamp, paint, fine=fine)
    tail = axle - reach * math.cos(math.radians(12))
    board_out = outer - 0.02
    step_board = box((board_out - half + 0.12, tail + 0.2 - back + 0.1, 0.06), ((board_out + half - 0.12) / 2, (tail + 0.2 + back - 0.1) / 2, board - 0.03), boards)
    m.add('trim', mirrored(step_board if far else soften(step_board, 0.015, 1)))
    # What is under the bonnet and behind the wheels, in shadow.
    if fine or not far:
        m.add('trim', box((inner * 2 + 0.04, nose - 0.25 - cowl, foot + 0.02 - radius * 0.9), (0, (nose - 0.25 + cowl) / 2, (foot + 0.02 + radius * 0.9) / 2), SHADOW))

    # The cab: its lower half with the doors, narrowing to the bonnet, and the cabin on it. The
    # windscreen is two flat panes meeting at a post in the middle, which stands furthest forward.
    plan = ease((cowl - 0.45, half), (cowl, cowl_half))
    front_top = (cowl - rake, roof - 0.03)
    back_top = (back + 0.02, roof - 0.05)
    slices = {0: [-half * 0.5, 0.0, half * 0.5], 1: [cowl - 0.45, cowl - 0.33, cowl - 0.22, cowl - 0.11] if fine else [cowl - 0.45, cowl - 0.22]}

    def vee(u, y, z):
        return (1 - abs(u)) * 0.07 * step(cowl - rake - 0.25, cowl - rake, y)

    def lower_cuts(solid):
        side, origin = side_plane(half, 0, 0)
        door = [(cowl - 0.16, belt - 0.02), (cowl - 0.16, sill + 0.1, 0.06), (back + 0.18, sill + 0.1, 0.06), (back + 0.18, belt - 0.02)]
        groove(solid, rounded(door, 2, False), side, origin)

    m.add(
        'painted',
        panel(
            [(cowl, sill), (cowl, belt), (back, belt), (back, sill)],
            half,
            paint,
            far,
            edge=0.022,
            corners=[(lambda e: upright(e) and middle(e).y < back + 0.01, 0.09, 3)],
            cuts=None if far else lower_cuts,
            slices=slices,
            pitch=0,
            plan=plan,
            bow=vee,
        ),
    )
    shape = dict(plan=plan, lean=line((belt, 0.0), (roof, 0.09)), crown=lambda y: 0.035, bow=vee, span=(belt, roof))
    screen, screen_origin, screen_length = raked_plane((cowl, belt), front_top, 1)
    rear, rear_origin, rear_length = raked_plane((back, belt), back_top, -1)
    height = roof - belt

    def cabin_cuts(solid):
        side, origin = side_plane(half, belt, 0)
        window(solid, [(0.06, 0.09, 0.04), (half - 0.16, 0.09, 0.05), (half - 0.17, screen_length - 0.13, 0.07), (0.06, screen_length - 0.13, 0.04)], screen, screen_origin, far=far)
        window(
            solid,
            [(cowl - 0.17, 0.07, 0.05), (cowl - rake - 0.17, height - 0.2, 0.09), (back + 0.2, height - 0.2, 0.09), (back + 0.2, 0.07, 0.05)],
            side,
            origin,
            far=far,
        )
        window(solid, [(-half * 0.46, 0.17, 0.06), (half * 0.46, 0.17, 0.06), (half * 0.46, rear_length - 0.24, 0.06), (-half * 0.46, rear_length - 0.24, 0.06)], rear, rear_origin, both=False, far=far)

    def soft(edge):
        return all(abs(v.co.x) > half - 1e-4 for v in edge.verts) and middle(edge).z > belt + 0.02

    m.add(
        'painted',
        panel(
            [(cowl, belt), (*front_top, 0.12), ((front_top[0] + back_top[0]) / 2, roof), (*back_top, 0.2), (back, belt)],
            half,
            paint,
            far,
            edge=0.022,
            corners=[(soft, 0.1, 4 if fine else 3)],
            cuts=cabin_cuts,
            slices=slices,
            pitch=0,
            **shape,
        ),
    )
    top = roof - 0.12
    k = (top - belt) / (roof - 0.03 - belt)
    pane = prism([(cowl, belt), (cowl + (front_top[0] - cowl) * k, top), (back + 0.012, top), (back, belt)], -half, half, OLD_GLASS)
    if not far:
        # In the far shape the windows' own floors are dark.
        soften(pane, 0.1, 3 if fine else 2, where=soft)
        m.add('glass', rides(shrink(pane, 0.02), half, slices, **shape))
        # A wiper on each pane.
        for side in (-1, 1):
            a = screen_origin + screen[0] * side * 0.12 + screen[1] * 0.12 + screen[2] * 0.014
            b = screen_origin + screen[0] * side * (half * 0.62) + screen[1] * 0.17 + screen[2] * 0.014
            m.add('trim', rides(bar(a, b, 0.022, 0.014, '#17191b', up=screen[2]), half, slices, **shape))
    return dict(shape=shape, slices=slices, front_top=front_top, back_top=back_top, tail=tail, board_out=board_out, lamp=lamp_at)


def spar(start, end, first, last, colour, up=(0, 0, 1), edge=0.0):
    """A straight box-section spar from one point to another, `first` (width, height) at its start and `last` at its end."""
    start, end = Vector(start), Vector(end)
    along = (end - start).normalized()
    side = along.cross(Vector(up)).normalized()
    lift = side.cross(along).normalized()
    rings = [
        [at + side * (sx * w / 2) + lift * (sz * h / 2) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        for at, (w, h) in ((start, first), (end, last))
    ]
    solid = sweep(rings, colour)
    return soften(solid, edge, 1) if edge else solid


def beacon(m, at, part, lens='#e8962e', base=DARK):
    """A turning beacon standing `at`: a dark foot and cap, and between them a lens of eight sides
    with a pale reflector on two of them, which is a part of its own (`part`) that turns about
    its upright axis."""
    x, y, z = at
    if m.far:
        m.add('trim', move(lathe([(0, 0), (0.1, 0), (0.1, 0.2), (0, 0.2)], 6, lens, axis=2), at))
        return
    m.add('trim', move(lathe([(0, 0), (0.12, 0), (0.12, 0.04), (0, 0.04)], 10, base, axis=2), at))
    m.add('trim', move(lathe([(0, 0.186), (0.07, 0.186), (0.06, 0.22), (0, 0.22)], 8, base, axis=2), at))
    glass = lathe([(0, 0.035), (0.1, 0.035), (0.1, 0.19), (0, 0.19)], 8, lens, axis=2, turn=math.pi / 8)
    face = 0.1 * math.cos(math.pi / 8)
    for end in (-1, 1):
        join(glass, box((0.07, 0.012, 0.12), (0, end * (face + 0.002), 0.1125), '#fff1c4'))
    m.stand(part, glass, at)


# A lorry with its cab over the front wheels: a tall square cab with rounded corners, a big
# windscreen over a grille, and a bumper that carries the lamps.


def band(front, back, half, low, high, colour, corner=0.16, proud=0.006, steps=4):
    """A stripe right round the front and sides of a square cab whose front corners are rounded by
    `corner`: a slab of the cab's own plan from `low` to `high`, standing `proud` of it."""
    out = half + proud
    outline = [(-out, back), (-out, front + proud, corner + proud), (out, front + proud, corner + proud), (out, back)]
    return prism(rounded(outline, steps), low, high, colour, ABOVE)


def cab_over(
    m,
    paint,
    face,
    back,
    half,
    floor,
    belt,
    top,
    axle,
    radius,
    cap=None,
    rake=0.12,
    stripe='#eee4c8',
    bright='#c9cdc6',
    lamps=0.76,
    visor=True,
    horns=True,
    glass='#16232a',
    corner=0.16,
    bar=None,
    step=None,
    fine=True,
):
    """The cab of a lorry that sits over its front wheels. Its front is at `face` and its back at
    `back`; `floor`, `belt` and `top` are the heights of its underside, of the foot of its
    windows and of its roof, and `cap` that of a raised roof, if it has one. `axle` is where the
    front axle is and `radius` its wheels' size. A `stripe` of that colour runs round it at the
    belt; `lamps` is the height of the lamps in its bumper, which is of the cab's colour unless
    `bar` gives it one. Its front corners and its roof are rounded by `corner`. The steps are
    behind the front wheel unless `step` says where they are. A cab only ever seen in traffic
    is not `fine`. Returns the windscreen's plane."""
    far = m.far
    pieces = 4 if fine else 3
    arch = dict(half=radius + 0.1, rise=radius + 0.22, power=2.6)
    door = (face - 0.34, back + 0.45)

    def nose(edge):
        return upright(edge) and middle(edge).y > face - 0.3

    def lower_cuts(solid):
        arches([solid], [(axle, radius)], inner=0.5, far=far, **arch)
        wide, low, high = half * 0.72, max(floor + 0.1, belt - 0.82), belt - 0.12
        window(solid, [(-wide, low, 0.05), (wide, low, 0.05), (wide, high, 0.05), (-wide, high, 0.05)], FRONT, (0, face, 0), 0.04, both=False, colour='#1b1d1f', far=far)
        if far:
            return
        side, origin = side_plane(half, 0, 0)
        foot = radius * 2 + 0.34
        groove(solid, rounded([(door[0], belt - 0.02), (door[0], foot, 0.08), (door[1], foot, 0.08), (door[1], belt - 0.02)], 2, False), side, origin)

    m.add(
        'painted',
        panel(
            [(face - 0.04, floor), (face, floor + 0.14), (face, belt), (back, belt), (back, floor)],
            half,
            paint,
            far,
            edge=0.022,
            corners=[(nose, corner, pieces)],
            cuts=lower_cuts,
            pitch=0,
        ),
    )
    if not far:
        guard = flare(axle, radius, colour=DARK, thick=0.06, inside=half - 0.2, outside=half + 0.03, feet=(floor, floor), **arch)
        m.add('trim', mirrored(guard), 50)

    # The cabin, its windscreen leaning back a little, and the glass inside it.
    front_top = (face - rake, top)
    shape = dict(lean=line((belt, 0.0), (top, 0.04)), crown=lambda y: 0.02, span=(belt, top))
    slices = {0: [-half * 0.5, 0.0, half * 0.5]}
    screen, screen_origin, length = raked_plane((face, belt), front_top, 1)
    height = top - belt

    def cabin_cuts(solid):
        reach = half - 0.2
        high = length - corner - 0.09
        window(solid, [(-reach, 0.1, 0.07), (reach, 0.1, 0.07), (reach - 0.02, high, 0.09), (-reach + 0.02, high, 0.09)], screen, screen_origin, both=False, far=far)
        side, origin = side_plane(half, belt, 0)
        window(
            solid,
            [(face - 0.36, 0.2, 0.06), (face - rake - 0.3, height - corner - 0.11, 0.08), (back + 0.55, height - corner - 0.11, 0.08), (back + 0.55, 0.2, 0.06)],
            side,
            origin,
            far=far,
        )

    # The front corners and every edge of the roof are rounded together, as one.
    def rounded_off(edge):
        return nose(edge) or middle(edge).z > top - 0.01

    m.add(
        'painted',
        panel(
            [(face, belt), front_top, (back, top), (back, belt)],
            half,
            paint,
            far,
            edge=0.022,
            corners=[(rounded_off, corner, pieces)],
            cuts=cabin_cuts,
            slices=slices,
            pitch=0,
            **shape,
        ),
    )
    high = top - corner + 0.01
    pane = prism([(face, belt), (face - rake * (high - belt) / height, high), (back + 0.01, high), (back, belt)], -half, half, glass)
    if not far:
        # In the far shape the windows' own floors are dark.
        soften(pane, corner, pieces, where=nose)
        m.add('glass', rides(shrink(pane, 0.018), half, slices, **shape))
    if cap:
        m.add(
            'painted',
            panel(
                [(face - rake - 0.08, top - 0.06), (face - rake - 0.44, cap, 0.3), (back, cap, 0.08), (back, top - 0.06)],
                half - 0.07,
                paint,
                far,
                edge=0.07,
                pitch=0,
                lean=line((top, 0.0), (cap, 0.05)),
            ),
        )
    if stripe:
        m.add('trim', band(face, back + 0.02, half, belt - 0.07, belt + 0.07, stripe, corner, steps=2 if far else pieces))

    # The bumper under it with the lamps in it, and a dark lip below.
    bumper(m, face - 0.12, 0.23, lamps - 0.22, 0.42, half - 0.01, bar or paint, corner=0.14, part='trim' if bar else 'painted')
    m.add('trim', box((half * 2 - 0.3, 0.24, 0.14), (0, face - 0.04, lamps - 0.28), DARK))
    square_lamp(m, 'lamp.head', (0.72, face + 0.11, lamps), (0.36, 0.18), 1, lens=WARM)
    square_lamp(m, 'lamp.amber', (0.995, face + 0.11, lamps), (0.1, 0.14), 1, lens='#e8962e')
    if far:
        return screen, screen_origin
    # The grille's bright bars, the visor with its row of small lamps, wipers, mirrors on arms,
    # handles, the steps behind the wheel with the flap over them, and two horns on the roof.
    low, high = max(floor + 0.1, belt - 0.82), belt - 0.12
    for k in range(int((high - low - 0.08) / 0.17) + 1):
        m.add('trim', box((half * 1.44 - 0.06, 0.03, 0.05), (0, face - 0.027, high - 0.1 - k * 0.17), bright))
    if visor:
        low, out = top - 0.14, face + 0.26
        m.add('trim', prism([(face - rake - 0.02, top - 0.02), (out, low - 0.05), (out, low - 0.11), (face - rake + 0.02, low - 0.06)], -half + 0.1, half - 0.1, DARK))
        for k in range(-2, 3):
            m.add('trim', box((0.14, 0.02, 0.045), (k * (half - 0.25) / 2, out + 0.008, low - 0.08), '#f2c14e'))
    wipers(m, screen, screen_origin, half - 0.3)
    tall = min(0.52, height * 0.42)
    mirror(m, (half - 0.03, face - 0.26, belt + height * 0.62), 0.3, (0.13, tall), shell=('painted', paint))
    handle(m, (half + 0.004, door[1] + 0.2, belt - 0.2), 0.22, bright)
    step_y = axle - radius - 0.42 if step is None else step
    for z in (floor - 0.52, floor - 0.2):
        m.add('trim', mirrored(box((0.32, 0.32, 0.05), (half - 0.15, step_y, z), DARK)))
    m.add('trim', mirrored(box((0.04, 0.34, 0.56), (half - 0.01, step_y, floor - 0.24), DARK)))
    mud_flap(m, (half - 0.2, axle - radius - 0.16, floor), (0.38, floor - 0.42))
    if horns:
        roof = (cap or top) + 0.02
        for x in (-0.25, 0.25):
            horn = lathe([(0, 0), (0.03, 0), (0.035, 0.34), (0.1, 0.5), (0, 0.46)], 8, bright, axis=1)
            m.add('trim', move(horn, (x, face - rake - 1.2, roof + 0.07)), 50)
            m.add('trim', box((0.05, 0.1, 0.1), (x, face - rake - 1.1, roof + 0.03), DARK))
    return screen, screen_origin


def bale(at, size=(0.84, 0.6, 0.42), colour='#e0c46a', twine='#c9a94f', yaw=0.0, far=False):
    """A bale of hay or straw with its middle `at`, bound by two bands of twine, turned by `yaw` degrees."""
    w, d, h = size
    solid = box(size, (0, 0, 0), colour)
    if not far:
        soften(solid, 0.035, 1)
        for x in (-w * 0.24, w * 0.24):
            join(solid, box((0.025, d + 0.008, h + 0.008), (x, 0, 0), twine))
    if yaw:
        turn(solid, 'Z', yaw)
    return move(solid, at)


def plain_bumper(m, y, depth, z, height, half, colour, facing=1, corner=0.06):
    """A bar bumper with its ends cut back, left sharp: for a vehicle only ever seen in traffic."""
    out = y + depth * facing
    back = out - corner * facing
    outline = [(-half, y), (half, y), (half, back), (half - corner, out), (-half + corner, out), (-half, back)]
    m.add('trim', prism(outline, z, z + height, colour, ABOVE))


def plain_lamp(m, part, at, radius, facing=1, lens='#b82a1c', case=DARK):
    """A small round lamp on both sides, of few pieces: a lens in a square case."""
    x, y, z = at
    if m.far:
        return
    m.add('trim', mirrored(box((radius * 2.6, 0.04, radius * 2.6), (x, y + facing * 0.012, z), case)))
    glass = lathe([(0, 0.0), (radius, 0.0), (radius, 0.04), (0, 0.05)], 8, lens, axis=1)
    if facing < 0:
        for v in glass.verts:
            v.co.y = -v.co.y
        bmesh.ops.reverse_faces(glass, faces=glass.faces[:])
    m.add(part, mirrored(move(glass, at)), 50)


def churn(at, colour='#c9cdc6', segments=10):
    """A milk churn standing `at`: a tall can with a shoulder, a neck and a lid with a rim."""
    profile = [(0, 0), (0.19, 0), (0.2, 0.04), (0.18, 0.4), (0.12, 0.5), (0.12, 0.56), (0.145, 0.57), (0.145, 0.61), (0, 0.62)]
    return move(lathe(profile, segments, colour, axis=2), at)


def sheepdog(at, black='#26272a', white='#f2efe6'):
    """A sheepdog sitting up with its feet `at`, black with a white chest and muzzle, looking back over the tailgate."""
    x, y, z = at
    solid = spar((x, y + 0.14, z + 0.16), (x, y - 0.04, z + 0.5), (0.26, 0.3), (0.22, 0.2), black, up=(0, 1, 0), edge=0.04)
    join(solid, box((0.24, 0.3, 0.14), (x, y + 0.1, z + 0.07), black))
    join(solid, spar((x, y - 0.13, z + 0.1), (x, y - 0.12, z + 0.44), (0.17, 0.05), (0.19, 0.06), white, up=(0, 1, 0)))
    for side in (-0.07, 0.07):
        join(solid, box((0.06, 0.08, 0.3), (x + side, y - 0.12, z + 0.15), white))
    head = soften(box((0.2, 0.22, 0.19), (x, y - 0.08, z + 0.62), black), 0.04, 1)
    join(solid, head)
    join(solid, soften(box((0.11, 0.15, 0.1), (x, y - 0.24, z + 0.585), white), 0.025, 1))
    join(solid, box((0.05, 0.03, 0.04), (x, y - 0.32, z + 0.61), black))
    for side in (-0.075, 0.075):
        join(solid, spar((x + side, y - 0.03, z + 0.7), (x + side * 1.15, y - 0.02, z + 0.8), (0.07, 0.04), (0.03, 0.02), black, up=(0, 1, 0)))
    join(solid, spar((x, y + 0.24, z + 0.05), (x + 0.05, y + 0.5, z + 0.12), (0.07, 0.07), (0.04, 0.04), black))
    return solid
