"""What the odd family adds to the kit: wheels that are not a car's (a tractor's lugged and ribbed
ones, a racing slick, a motorcycle's wire wheel), plates bent along a line and mudguards round
a wheel, bodies drawn as a row of cross-sections, wings, and the balls figures are made of.
"""
import math

import bmesh
from mathutils import Matrix, Vector

from .solids import bar, closed, ink, join, lathe, move, prism, rounded, soften, sweep
from .body import stroke

__all__ = [
    'GROOVE', 'HUB', 'RUBBER', 'SHADOW', 'TREAD', 'ball', 'blade', 'curves', 'flowing', 'guard',
    'hull', 'key', 'left', 'lug_wheel', 'over', 'plain_wheel', 'plate', 'ribbed_wheel', 'section',
    'slick_wheel', 'spun', 'stack', 'stand_wheels', 'stripe', 'wire_wheel',
]

RUBBER = '#2a2e30'
TREAD = '#33383a'
GROOVE = '#1d2022'
SHADOW = '#1b1d1f'
HUB = '#8b938f'


def spun(profile, segments, turn=0.0):
    """A wheel's outline turned round its axle, which lies along X: `profile` is (radius, along,
    colour) from the middle of its outer face round to the middle of its back, and each band
    takes the colour of the point it starts from."""
    solid = bmesh.new()

    def place(radius, along, k):
        a = turn + 2 * math.pi * k / segments
        return solid.verts.new((along, radius * math.cos(a), radius * math.sin(a)))

    rings = [[place(0, x, 0)] if r < 1e-6 else [place(r, x, k) for k in range(segments)] for r, x, _ in profile]
    bands = []
    for i in range(len(rings) - 1):
        a, b = rings[i], rings[i + 1]
        for k in range(segments):
            n = (k + 1) % segments
            corners = []
            for v in (a[k % len(a)], a[n % len(a)], b[n % len(b)], b[k % len(b)]):
                if v not in corners:
                    corners.append(v)
            if len(corners) >= 3:
                bands.append((solid.faces.new(corners), profile[i][2]))
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    for face, colour in bands:
        face.material_index = ink(colour)
    return solid


def plain_wheel(radius, width, rim, colour):
    """A wheel for the far shape: a drum with a disc of the rim's colour on its face."""
    solid = lathe([(0, -width / 2), (radius, -width / 2), (radius, width / 2), (0, width / 2)], 10, RUBBER)
    return join(solid, lathe([(0, 0), (rim, 0), (rim, width / 2 + 0.01), (0, width / 2 + 0.01)], 8, colour))


def lug_wheel(radius, width, rim, colour, lugs=11, depth=0.055, bar=0.11, slant=17.0, dish=0.13, segments=18, plain=False):
    """A tractor's driving wheel, its face towards +X: a tyre with `lugs` bars a side, set aslant
    so that their inner ends lead as it rolls forward, on a deep dished wheel of `colour`.
    `slant` is how far round, in degrees, a bar's outer end trails its inner one."""
    if plain:
        return plain_wheel(radius, width, rim, colour)
    half = width / 2
    floor = radius - depth
    flange = half - 0.05
    disc = flange - dish
    belly = rim + (floor - rim) * 0.5
    solid = spun(
        [
            (0, disc + 0.07, HUB),
            (0.11, disc + 0.07, HUB),
            (0.13, disc - 0.03, colour),
            (rim - 0.075, disc + 0.035, colour),
            (rim - 0.055, flange - 0.015, colour),
            (rim + 0.012, flange, colour),
            (rim + 0.022, flange + 0.02, RUBBER),
            (belly, half, RUBBER),
            (floor - 0.05, half - 0.012, RUBBER),
            (floor, half - 0.07, GROOVE),
            (floor, -(half - 0.07), RUBBER),
            (belly, -half, RUBBER),
            (rim, -flange, SHADOW),
            (0, -(flange - 0.03), SHADOW),
        ],
        segments,
    )
    pitch = 2 * math.pi / lugs
    trail = math.radians(slant)
    for side in (1, -1):
        for k in range(lugs):
            lead = pitch * k + (pitch / 2 if side < 0 else 0)
            # A bar's two ends, each (along, radius at the top, radius at the foot), its inner one first.
            ends = [(-side * 0.02, radius, floor - 0.03, lead), (side * (half - 0.03), radius - 0.004, floor - 0.07, lead + trail)]
            lug = bmesh.new()
            rings = []
            for index, (x, top, foot, angle) in enumerate(ends):
                out = side * 0.018 if index else 0.0
                ring = []
                for r, thick, along in ((top, bar, x), (foot, bar * 1.5, x + out)):
                    for way in (-1, 1):
                        a = angle + way * thick / 2 / radius
                        ring.append(lug.verts.new((along, r * math.cos(a), r * math.sin(a))))
                # Round the bar: leading top, trailing top, trailing foot, leading foot.
                rings.append([ring[0], ring[1], ring[3], ring[2]])
            lug.faces.new(rings[0])
            lug.faces.new(rings[1])
            for i in range(4):
                j = (i + 1) % 4
                lug.faces.new((rings[0][i], rings[0][j], rings[1][j], rings[1][i]))
            closed(lug, RUBBER)
            top = max(lug.faces, key=lambda face: sum(v.co.yz.length for v in face.verts))
            top.material_index = ink(TREAD)
            join(solid, lug)
    return solid


def ribbed_wheel(radius, width, rim, colour, dish=0.05, segments=18, plain=False):
    """A wheel that only steers or carries, its face towards +X: a tyre with three ribs round it
    on a plain dished wheel of `colour` (a tractor's front wheel, a farm trailer's)."""
    if plain:
        return plain_wheel(radius, width, rim, colour)
    half = width / 2
    flange = half - 0.035
    disc = flange - dish
    belly = rim + (radius - rim) * 0.5
    return spun(
        [
            (0, disc + 0.06, HUB),
            (0.06, disc + 0.06, HUB),
            (0.075, disc - 0.012, colour),
            (rim - 0.05, disc + 0.012, colour),
            (rim - 0.036, flange - 0.012, colour),
            (rim + 0.01, flange, colour),
            (rim + 0.018, flange + 0.014, RUBBER),
            (belly, half, RUBBER),
            (radius - 0.022, half - 0.02, TREAD),
            (radius - 0.01, half * 0.54, GROOVE),
            (radius - 0.04, half * 0.44, GROOVE),
            (radius, half * 0.3, TREAD),
            (radius, -half * 0.3, GROOVE),
            (radius - 0.04, -half * 0.44, GROOVE),
            (radius - 0.01, -half * 0.54, TREAD),
            (radius - 0.022, -(half - 0.02), RUBBER),
            (belly, -half, RUBBER),
            (rim, -flange, SHADOW),
            (0, -(flange - 0.02), SHADOW),
        ],
        segments,
    )


def left(solid):
    """A wheel for the left-hand side: its mirror image, face towards -X."""
    for v in solid.verts:
        v.co.x = -v.co.x
    bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid


def stand_wheels(m, letter, y, x, radius, maker):
    """Stands the two wheels of an axle: `maker(plain)` makes the right-hand one."""
    for side, sign in (('r', 1), ('l', -1)):
        solid = maker(m.far)
        m.stand('wheel.%s%s' % (letter, side), left(solid) if sign < 0 else solid, (sign * x, y, radius))


def plate(points, thick, inside, outside, colour, far=False, edge=0.012, steps=3):
    """A plate bent along a line seen from the side, as a mudguard is: `points` are (y, z) or
    (y, z, radius) along its middle, and it reaches across from `inside` to `outside`."""
    path = rounded(points, 1 if far else steps, loop=False)
    solid = prism(stroke(path, thick), inside, outside, colour)
    if not far and edge:
        soften(solid, edge, 1, sharper=50)
    return solid


def stack(profile, segments, colour, at):
    """Something round standing upright `at`: `profile` is (radius, height) from its foot up."""
    return move(lathe(profile, segments, colour, axis=2), at)


def slick_wheel(radius, width, rim, band=None, colour='#3b4046', spoke='#565d63', nut='#c9cdc6', spokes=6, segments=24, plain=False):
    """A racing wheel, its face towards +X: a broad smooth tyre with round shoulders, a `band` of
    colour round its wall if it has one, on a dark wheel with flat spokes and one nut."""
    if plain:
        return plain_wheel(radius, width, rim, colour)
    half = width / 2
    lip = half - 0.022
    dish = lip - 0.075
    solid = spun(
        [
            (0, dish + 0.05, nut),
            (0.05, dish, SHADOW),
            (rim - 0.03, dish + 0.004, colour),
            (rim - 0.012, lip - 0.008, colour),
            (rim + 0.008, lip, RUBBER),
            (radius * 0.79, half - 0.003, band or RUBBER),
            (radius * 0.87, half, RUBBER),
            (radius - 0.008, half - 0.04, RUBBER),
            (radius, half - 0.09, TREAD),
            (radius, -(half - 0.09), RUBBER),
            (radius - 0.008, -(half - 0.04), RUBBER),
            (rim + 0.05, -half, RUBBER),
            (rim, -lip, SHADOW),
            (0, -(lip - 0.02), SHADOW),
        ],
        segments,
    )
    reach = rim - 0.015
    for k in range(spokes):
        flat = prism([(-0.02, 0.03), (0.02, 0.03), (0.032, reach), (-0.032, reach)], dish - 0.004, lip - 0.014, spoke)
        bmesh.ops.rotate(flat, verts=flat.verts[:], cent=Vector(), matrix=Matrix.Rotation(2 * math.pi * k / spokes, 3, 'X'))
        join(solid, flat)
    return solid


# Bodies drawn as a row of cross-sections.


def key(y, half, low, high, top=2.3, foot=2.3, waist=0.5, x=0.0):
    """One cross-section of a body, `y` along the vehicle: `half` its width, from `low` to `high`,
    widest `waist` of the way up; `top` and `foot` say how square its upper and lower halves
    are (2 is an oval, 4 nearly a box); `x` is its middle, for a body off the centre line."""
    return (y, half, low, high, top, foot, waist, x)


def section(y, half, low, high, top=2.3, foot=2.3, waist=0.5, x=0.0, count=16):
    """The places round a cross-section (see key), the same number at every one."""
    middle = low + (high - low) * waist
    places = []
    for k in range(count):
        a = 2 * math.pi * (k + 0.5) / count
        c, s = math.cos(a), math.sin(a)
        power = top if s > 0 else foot
        reach = (high - middle) if s > 0 else (middle - low)
        places.append(
            Vector(
                (
                    x + math.copysign(abs(c) ** (2 / power), c) * half,
                    y,
                    middle + math.copysign(abs(s) ** (2 / power), s) * reach,
                )
            )
        )
    return places


def curves(keys):
    """The cross-section of a body at any `y`, on smooth curves through its keys that never swing
    past one (so a body neither bulges nor pinches between two), as a function."""
    ys = [k[0] for k in keys]
    count = len(keys)
    spans = [ys[i + 1] - ys[i] for i in range(count - 1)]
    columns = []
    for values in zip(*keys):
        rises = [(values[i + 1] - values[i]) / spans[i] for i in range(count - 1)]
        slopes = [rises[0]] + [0.0] * (count - 2) + [rises[-1]]
        for i in range(1, count - 1):
            if rises[i - 1] * rises[i] > 0:
                w1, w2 = 2 * spans[i] + spans[i - 1], spans[i] + 2 * spans[i - 1]
                slopes[i] = (w1 + w2) / (w1 / rises[i - 1] + w2 / rises[i])
        columns.append((values, slopes))

    def at(y):
        i = 0
        while i < count - 2 and (y - ys[i + 1]) * spans[i] > 0:
            i += 1
        t = min(1.0, max(0.0, (y - ys[i]) / spans[i]))
        h00, h10 = 2 * t**3 - 3 * t**2 + 1, t**3 - 2 * t**2 + t
        h01, h11 = -2 * t**3 + 3 * t**2, t**3 - t**2
        return (y,) + tuple(
            h00 * values[i] + h10 * spans[i] * slopes[i] + h01 * values[i + 1] + h11 * spans[i] * slopes[i + 1]
            for values, slopes in columns[1:]
        )

    return at


def flowing(keys, pieces=3):
    """The keys of a body with `pieces - 1` more cross-sections in each stretch between two, on its curves."""
    at = curves(keys)
    out = []
    for a, b in zip(keys, keys[1:]):
        out.extend(at(a[0] + (b[0] - a[0]) * piece / pieces) for piece in range(pieces))
    out.append(tuple(keys[-1]))
    return out


def hull(keys, colour, count=16, pieces=3, far=False):
    """A body through its cross-sections (see key), closed at both ends. The far shape is left plain."""
    stations = list(keys) if far else flowing(keys, pieces)
    return sweep([section(*station, count=8 if far else count) for station in stations], colour)


def stripe(keys, start, end, half, out, colour, count=16, pieces=3):
    """A stripe along the top of a body (see hull) from `start` to `end`, each one of the body's
    own cross-sections: it lies on the flat a section has along its middle, `half` wide where
    there is room for it, and stands `out` from it."""
    corner = math.pi / 2 - math.pi / count
    rings = []
    for y, wide, low, high, top, foot, waist, x in flowing(keys, pieces):
        if not min(start, end) - 1e-6 <= y <= max(start, end) + 1e-6:
            continue
        middle = low + (high - low) * waist
        z = middle + math.sin(corner) ** (2 / top) * (high - middle)
        w = min(half, wide * math.cos(corner) ** (2 / top) * 0.8)
        rings.append([Vector((x - w, y, z + out)), Vector((x + w, y, z + out)), Vector((x + w, y, z - 0.004)), Vector((x - w, y, z - 0.004))])
    return sweep(rings, colour)


def blade(stations, colour):
    """A wing across the vehicle: `stations` are (x, front y, front z, back y, back z, thick)
    from one tip to the other, and its section is a lens `thick` deep, full a third of the way back."""
    rings = []
    for x, y0, z0, y1, z1, thick in stations:
        front, back = Vector((x, y0, z0)), Vector((x, y1, z1))
        along = back - front
        up = Vector((0, -along.z, along.y)).normalized() * thick
        if up.z < 0:
            up = -up
        rings.append(
            [
                front,
                front + along * 0.3 + up * 0.62,
                front + along * 0.72 + up * 0.42,
                back,
                front + along * 0.72 - up * 0.2,
                front + along * 0.3 - up * 0.38,
            ]
        )
    return sweep(rings, colour)


def ball(radius, at, colour, scale=(1, 1, 1), segments=10, rings=6):
    """A ball, or one squashed by `scale`, with its middle `at`."""
    profile = [(radius * math.sin(math.pi * k / rings), -radius * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    profile[0], profile[-1] = (0, -radius), (0, radius)
    solid = lathe(profile, segments, colour, axis=2)
    for v in solid.verts:
        v.co = Vector((v.co.x * scale[0] + at[0], v.co.y * scale[1] + at[1], v.co.z * scale[2] + at[2]))
    return solid


def over(keys, y, x):
    """How high the top of a body (see hull) is at `y` along it and `x` across the vehicle."""
    _, half, low, high, top, _, waist, middle = curves(keys)(y)
    across = min(1.0, abs(x - middle) / half)
    belt = low + (high - low) * waist
    return belt + (high - belt) * (1 - across**top) ** (1 / top)


def wire_wheel(radius, width, rim, colour='#b8bcb5', hub='#8e9490', spokes=12, segments=16, plain=False):
    """A motorcycle's wheel: a round tyre on a narrow bright rim, laced with wire spokes to a
    small drum in the middle, the spokes of each side leaning their own way."""
    if plain:
        return plain_wheel(radius, width, rim, colour)
    half = width / 2
    tyre = [(-half, rim + 0.03), (-half * 0.8, radius - 0.025), (-half * 0.3, radius), (half * 0.3, radius)]
    tyre += [(half * 0.8, radius - 0.025), (half, rim + 0.03), (half * 0.55, rim - 0.004), (-half * 0.55, rim - 0.004)]
    band = [(-half * 0.75, rim + 0.012), (half * 0.75, rim + 0.012), (half * 0.45, rim - 0.022), (-half * 0.45, rim - 0.022)]

    def round_the_axle(outline):
        turns = [2 * math.pi * k / segments for k in range(segments)]
        return [[Vector((x, r * math.cos(a), r * math.sin(a))) for x, r in outline] for a in turns]

    solid = sweep(round_the_axle(tyre), RUBBER, loop=True)
    join(solid, sweep(round_the_axle(band), colour, loop=True))
    drum = half * 0.9
    ends = drum + 0.012
    join(solid, spun([(0, ends, hub), (0.03, ends, hub), (0.07, drum - 0.01, hub), (0.07, 0.01 - drum, hub), (0.03, -ends, hub), (0, -ends, hub)], 8))
    for k in range(spokes):
        side = 1 if k % 2 else -1
        a = 2 * math.pi * k / spokes
        b = a + side * 0.55
        start = (side * (drum - 0.015), 0.062 * math.cos(a), 0.062 * math.sin(a))
        join(solid, bar(start, (0, (rim - 0.012) * math.cos(b), (rim - 0.012) * math.sin(b)), 0.011, 0.011, colour, up=(1, 0, 0)))
    return solid


def guard(centre, radius, start, end, half, colour, steps=6, deep=0.035):
    """A mudguard round a wheel whose middle is `centre`, `radius` out from it and `half` wide:
    from `start` to `end` degrees (0 is straight ahead, 90 over the top), rounded across and
    turned down `deep` at its edges."""
    x, y, z = centre
    outline = [(-half, -deep), (-half * 0.88, 0.0), (0, 0.012), (half * 0.88, 0.0), (half, -deep)]
    outline += [(half - 0.012, -deep), (0, -0.004), (0.012 - half, -deep)]
    rings = []
    for k in range(steps + 1):
        a = math.radians(start + (end - start) * k / steps)
        rings.append([Vector((x + dx, y + (radius + dr) * math.cos(a), z + (radius + dr) * math.sin(a))) for dx, dr in outline])
    return sweep(rings, colour)
