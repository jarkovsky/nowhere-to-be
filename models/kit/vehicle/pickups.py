"""What the pickups and the small lorries need beyond the kit: an open load bed and what lines
it, a roll bar with a row of lamps, and the lean every one of their
body sides shares.
"""
import math

import bmesh
from mathutils import Vector

from .fittings import DARK, METAL, WARM, round_lamp
from .solids import ABOVE, FRONT, box, cut, join, lathe, mirrored, move, pipe, placed, prism, rounded, soften, step, sweep, turn

__all__ = [
    'CHROME', 'OLD_GLASS', 'SHADOW', 'bale', 'band', 'beacon', 'bed_liner', 'bed_pocket', 'chassis', 'churn', 'flank',
    'plain_lamp', 'pontoon', 'roll_bar', 'sheepdog', 'spar',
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
