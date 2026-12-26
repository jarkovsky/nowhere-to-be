"""What the road cars and the racing cars need beyond the kit: rims with a hub cap and with wire
spokes, a smooth tyre for the road, and wheels stood on them; lamps, bright strips and plates
that ride on a shaped panel; a body turned out of rings for a car that is round all the way
round, and bands round it; seats, a steering wheel, plain people and a windscreen in a frame
for the open cars; a racing car's wing; seams over a rounded shoulder; and stripes and discs
of colour laid on a body.
"""
import math

import bmesh
from mathutils import Vector

from .body import patch
from .fittings import DARK, RED
from .solids import bar, box, copy, cut, ink, join, lathe, mirrored, move, paint, pipe, prism, rounded, shape, shrink, soften, sweep, turn
from .wheel import GROOVE, RUBBER, SHADOW, TREAD, facing_left, tyre, wheel

__all__ = [
    'CHROME', 'SKIN', 'band', 'boxed_lamp', 'capped_rim', 'disc', 'loft', 'oval', 'plate_holder',
    'riding_lamp', 'road_tyre', 'rod', 'screen_frame', 'seams', 'seat', 'shaped_place', 'sitter',
    'slab', 'stand_wheels', 'steering_wheel', 'strip', 'stripe', 'wing', 'wire_rim',
]

CHROME = '#c9cdc6'
SKIN = '#d9a884'


# Wheels.


def capped_rim(rim, width, colour, cap=CHROME, ring=None, slots=True, dish=0.05, segments=14):
    """A pressed steel wheel under a bright hub cap: a lip (bright too, with `ring`), a dished disc
    of `colour` with dark slots round it, and a domed cap over its middle."""
    lip = width / 2 - 0.035
    back = lip - dish - 0.07
    solid = lathe(
        [
            (0, back),
            (rim + 0.016, back),
            (rim + 0.016, lip),
            (rim - 0.012, lip + 0.008),
            (rim * 0.86, lip - dish * 0.7),
            (rim * 0.72, lip - dish),
            (rim * 0.58, lip - dish + 0.014),
            (rim * 0.44, lip + 0.004),
            (rim * 0.16, lip + 0.02),
            (0, lip + 0.024),
        ],
        segments,
        colour,
        turn=math.pi / segments,
    )

    def reach(at):
        return math.hypot(at.y, at.z)

    paint(solid, SHADOW, lambda at: at.x < back + 0.001 or (reach(at) > rim and at.x < lip - 0.002))
    paint(solid, cap, lambda at: reach(at) < rim * 0.58 and at.x > lip - dish)
    if ring:
        paint(solid, ring, lambda at: reach(at) > rim * 0.86 and at.x > lip - 0.03)
    if slots:
        pitch = 2 * math.pi / segments
        paint(
            solid,
            SHADOW,
            lambda at: rim * 0.72 < reach(at) < rim * 0.86 and at.x > back + 0.01 and round(math.atan2(at.z, at.y) / pitch - 0.5) % 2 == 0,
        )
    return solid


def rod(start, end, width, colour):
    """A thin three-sided rod from one place to another, one flat towards +X: a wire spoke."""
    start, end = Vector(start), Vector(end)
    along = (end - start).normalized()
    side = along.cross(Vector((1, 0, 0))).normalized()
    out = side.cross(along).normalized()
    rings = [[at + side * (width / 2), at - side * (width / 2), at - out * (width * 0.8)] for at in (start, end)]
    return sweep(rings, colour)


def wire_rim(rim, width, colour, spokes=14, well='#3c4144', nut='#c2a15a', hub=0.07, dish=0.06, segments=14):
    """A wire wheel: a bright rim round a dark well, spokes laced from a long hub out to the rim,
    each leaning the other way from the one beside it, and a knock-off nut with two ears."""
    lip = width / 2 - 0.03
    floor = lip - dish
    solid = lathe(
        [
            (0, floor - 0.03),
            (rim + 0.016, floor - 0.03),
            (rim + 0.016, lip),
            (rim - 0.01, lip + 0.008),
            (rim - 0.04, lip - 0.012),
            (rim - 0.055, floor),
            (0, floor),
        ],
        segments,
        well,
    )
    paint(solid, colour, lambda at: at.x > lip - 0.02)
    paint(solid, SHADOW, lambda at: at.x < floor - 0.02)
    join(solid, lathe([(0, floor - 0.01), (hub, floor - 0.01), (hub * 0.8, lip + 0.02), (0, lip + 0.02)], 8, colour))
    for k in range(spokes):
        a = 2 * math.pi * k / spokes
        lace = 0.45 if k % 2 else -0.45
        # Every other spoke leaves the hub's foot instead of its head, so that they cross.
        foot = lip + 0.012 if k % 2 else floor + 0.012
        start = (foot, math.cos(a + lace) * hub * 0.8, math.sin(a + lace) * hub * 0.8)
        end = (lip - 0.016, math.cos(a) * (rim - 0.035), math.sin(a) * (rim - 0.035))
        join(solid, rod(start, end, 0.011, colour))
    join(solid, lathe([(0, lip + 0.01), (hub * 0.55, lip + 0.01), (hub * 0.4, lip + 0.05), (0, lip + 0.058)], 6, nut))
    ears = box((0.018, hub * 2.3, 0.024), (lip + 0.034, 0, 0), nut)
    return join(solid, ears)


def road_tyre(radius, width, rim, segments=20, grooves=2, shoulder=0.04, wall=0.5):
    """A tyre for the road, round and smooth: a flat tread with `grooves` dark bands round it, a
    rounded `shoulder`, and sides that swell out to the full `width` `wall` of the way up from
    the `rim`."""
    half = width / 2
    tread = half - shoulder
    belly = rim + (radius - rim) * wall
    profile = [(rim, -half + 0.03), (belly, -half), (radius - shoulder * 0.55, -half + 0.01), (radius, -tread)]
    band = tread * 0.16
    for k in range(grooves):
        centre = tread * (2 * (k + 1) / (grooves + 1) - 1)
        profile += [(radius, centre - band), (radius, centre + band)]
    profile += [(radius, tread), (radius - shoulder * 0.55, half - 0.01), (belly, half), (rim, half - 0.03)]
    solid = lathe(profile, segments, RUBBER)
    for face in solid.faces:
        if all(v.co.yz.length > radius - 1e-4 for v in face.verts):
            centre = face.calc_center_median().x
            dark = any(abs(centre - tread * (2 * (k + 1) / (grooves + 1) - 1)) < band * 0.5 for k in range(grooves))
            face.material_index = ink(GROOVE if dark else TREAD)
    return solid


def stand_wheels(m, axles, x, radius, width, rim, tyre_like, maker, **rim_like):
    """Stands the wheels of each axle, (letter, y) from the front, `x` out from the middle, on rims
    made by `maker(rim, width, **rim_like)`. A `tyre_like` that counts `segments` asks for a road
    tyre, any other for the kit's tyre with lugs. The wheels of each side share one mesh."""
    for index, (letter, y) in enumerate(axles):
        for side, sign in (('r', 1), ('l', -1)):
            name = 'wheel.%s%s' % (letter, side)
            at = (sign * x, y, radius)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.%s%s' % (axles[0][0], side))
                continue
            if m.far:
                solid = wheel(radius, width, rim, None, dict(colour=rim_like.get('colour', CHROME)), plain=True)
            else:
                rubber = road_tyre if 'segments' in tyre_like else tyre
                solid = join(rubber(radius, width, rim, **tyre_like), maker(rim, width, **rim_like))
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)


# What rides on a shaped panel.


def boxed_lamp(m, part, at, size, facing=1, housing=DARK, lens=RED, proud=0.03, rim=0.022, ride=None, both=True, deep=0.02):
    """A lamp with corners on an upright face, as the kit's, but handed through `ride` before it is
    added, so that it follows a panel that was shaped: `at` is its place on the straight panel."""
    x, y, z = at
    w, h = size
    ride = ride or (lambda solid: solid)
    lit = box((w, proud + deep + 0.012, h), (x, y + facing * (proud - deep + 0.012) / 2, z), lens)
    if m.far:
        m.add(part, ride(mirrored(lit) if both else lit))
        return
    soften(lit, min(0.012, h * 0.2), 1)
    m.add(part, ride(mirrored(lit) if both else lit))
    if housing:
        case = box((w + rim * 2, proud + deep, h + rim * 2), (x, y + facing * (proud - deep) / 2, z), housing)
        soften(case, 0.01, 1)
        m.add('trim', ride(mirrored(case) if both else case))


def riding_lamp(m, part, at, radius, facing=1, bezel=CHROME, lens=RED, proud=0.03, ride=None, both=True, sides=12):
    """A round lamp on an upright face, as the kit's, but handed through `ride` before it is added:
    `at` is its place on the straight panel, and `sides` how round it is."""
    x, y, z = at
    ride = ride or (lambda solid: solid)
    lit = lathe([(0, -0.03), (radius, -0.03), (radius, proud * 0.6), (radius * 0.6, proud), (0, proud * 1.15)], 6 if m.far else sides, lens, axis=1)
    if facing < 0:
        turn(lit, 'Z', 180)
    move(lit, (x, y, z))
    m.add(part, ride(mirrored(lit) if both else lit))
    if bezel and not m.far:
        ring = lathe([(0, -0.03), (radius + 0.022, -0.03), (radius + 0.022, proud * 0.5), (radius + 0.004, proud * 0.75), (0, proud * 0.75)], sides, bezel, axis=1)
        if facing < 0:
            turn(ring, 'Z', 180)
        move(ring, (x, y, z))
        m.add('trim', ride(mirrored(ring) if both else ring))


def strip(m, start, end, size, colour, ride=None, part='trim', both=True, edge=0.0, casts=False):
    """A bright strip or a rubbing strip along a panel: a box from `start` to `end` (both on the
    right-hand side), `size` across and upright, shaped by `ride`."""
    if m.far:
        return
    start, end = Vector(start), Vector(end)
    middle = (start + end) / 2
    span = end - start
    solid = box((max(size[0], abs(span.x)), max(abs(span.y), 0.001), max(size[1], abs(span.z))), middle, colour)
    if edge:
        soften(solid, edge, 1)
    if both:
        solid = mirrored(solid)
    m.add(part, ride(solid) if ride else solid, casts=casts)


def plate_holder(m, at, facing=1, colour=DARK, size=(0.58, 0.16), thick=0.03, name=None):
    """A flat upright patch for a number plate, its outer face `at`, and the point the plate goes by."""
    x, y, z = at
    if not m.far:
        m.add('trim', box((size[0], thick, size[1]), (x, y - facing * thick / 2, z), colour))
    m.point(name or ('plate.front' if facing > 0 else 'plate.rear'), (x, y + facing * 0.002, z), (0, 0, 0 if facing > 0 else 180))


# Bodies that are round all the way round.


def oval(half, low, high, count=14, power=2.4):
    """The corners of a body's cross-section, from the middle of its underside round its right side
    and back: an oval squared off by `power` between `low` and `high`, `half` wide to each side."""
    middle, tall = (low + high) / 2, (high - low) / 2
    points = []
    for k in range(count):
        a = -math.pi / 2 + 2 * math.pi * k / count
        c, s = math.cos(a), math.sin(a)
        points.append((math.copysign(abs(c) ** (2 / power), c) * half, middle + math.copysign(abs(s) ** (2 / power), s) * tall))
    return points


def loft(stations, colour, count=14, power=2.4):
    """A body through `stations` along the vehicle, each (y, half width, low, high) or with a fifth
    number for how square its corners are: closed at both ends."""
    rings = []
    for station in stations:
        y, half, low, high = station[:4]
        squared = station[4] if len(station) > 4 else power
        rings.append([Vector((x, y, z)) for x, z in oval(half, low, high, count, squared)])
    return sweep(rings, colour)


def band(section, start, end, colour, grow=0.006, count=14, power=2.4):
    """A band round a body that was turned out of rings, from `start` to `end` along it and `grow`
    proud of it: a strap, or a stripe of colour. `section(y)` gives the body's half width, low
    and high there."""
    stations = []
    for y in (start, end):
        half, low, high = section(y)
        stations.append((y, half + grow, low - grow, high + grow))
    return loft(stations, colour, count, power)


# The open cars: seats, a wheel to steer by, and the people in them.


def seat(m, at, width=0.46, colour='#3d4247', back=0.56, lean=14, rest=True, part='trim', fine=True):
    """A seat with its cushion's middle `at` (on the floor), its back leaning by `lean` degrees; less rounded if not `fine`."""
    if m.far:
        return
    x, y, z = at
    cushion = box((width, 0.48, 0.12), (x, y + 0.02, z + 0.06), colour)
    soften(cushion, 0.035, 2 if fine else 1)
    upright = box((width, 0.12, back), (x, y - 0.2, z + 0.08 + back / 2), colour)
    soften(upright, 0.04, 2 if fine else 1)
    turn(upright, 'X', lean, (x, y - 0.2, z + 0.1))
    join(cushion, upright)
    if rest:
        head = box((width * 0.6, 0.09, 0.16), (x, y - 0.2, z + 0.1 + back + 0.07), colour)
        soften(head, 0.03, 2)
        turn(head, 'X', lean, (x, y - 0.2, z + 0.1))
        join(cushion, head)
    m.add(part, cushion)


def steering_wheel(m, at, radius=0.17, lean=24, colour=DARK, spoke=None, column=0.3):
    """A steering wheel with its middle `at`, leaning back by `lean` degrees, on its column."""
    if m.far:
        return
    x, y, z = at
    a = math.radians(lean)
    across, up = Vector((1, 0, 0)), Vector((0, math.sin(a), math.cos(a)))
    ahead = Vector((0, math.cos(a), -math.sin(a)))
    middle = Vector(at)
    ring = [middle + across * (math.cos(t) * radius) + up * (math.sin(t) * radius) for t in [2 * math.pi * k / 12 for k in range(12)]]
    m.add('trim', pipe(ring, 0.017, colour, 5, loop=True), 70)
    for t in (math.radians(-20), math.radians(200), math.radians(90)):
        end = middle + across * (math.cos(t) * radius) - up * (math.sin(t) * radius)
        m.add('trim', bar(middle, end, 0.03, 0.012, spoke or colour, up=ahead))
    m.add('trim', pipe([middle - ahead * 0.01, middle + ahead * column], 0.028, DARK, 6), 70)


def sitter(m, at, coat, head=SKIN, hair=None, cap=None, reach=0.36, hands=None, part='trim', fine=True):
    """Someone sitting with their hips `at`, facing ahead, as a few plain forms: a body, a head
    with hair or a cap, and arms held out to `reach` ahead (or to `hands`, a place). Someone in
    the traffic is not `fine`: the same in fewer faces."""
    if m.far:
        return
    x, y, z = at
    body = box((0.4, 0.24, 0.5), (x, y, z + 0.27), coat)
    soften(body, 0.07, 3 if fine else 2)
    round = 10 if fine else 8
    m.add(part, body)
    neck = lathe([(0, z + 0.5), (0.05, z + 0.5), (0.05, z + 0.58), (0, z + 0.58)], 8, head, axis=2)
    m.add(part, move(neck, (x, y, 0)))
    skull = lathe([(0, -0.15), (0.075, -0.125), (0.118, -0.06), (0.128, 0.01), (0.112, 0.08), (0.06, 0.128), (0, 0.14)], round, head, axis=2)
    m.add(part, move(skull, (x, y + 0.01, z + 0.68)), 80)
    top = cap or hair
    if top:
        lid = lathe([(0, 0.0), (0.136, 0.0), (0.139, 0.05), (0.12, 0.11), (0.065, 0.15), (0, 0.158)], round, top, axis=2)
        m.add(part, move(lid, (x, y - 0.012, z + 0.7)), 80)
        if cap:
            peak = box((0.2, 0.12, 0.02), (x, y + 0.12, z + 0.715), cap)
            m.add(part, soften(peak, 0.008, 1))
    for side in (-1, 1):
        shoulder = Vector((x + side * 0.2, y, z + 0.44))
        hand = Vector(hands) + Vector((side * 0.13, 0, 0)) if hands else Vector((x + side * 0.15, y + reach, z + 0.3))
        m.add(part, pipe([shoulder, (shoulder + hand) / 2 + Vector((side * 0.03, 0, -0.06)), hand], 0.048, coat, 6 if fine else 5), 70)
        m.add(part, move(lathe([(0, -0.05), (0.045, -0.02), (0.045, 0.02), (0, 0.05)], 6 if fine else 5, head, axis=1), hand), 80)


def screen_frame(m, foot, top, half, narrow=0.04, colour=CHROME, pane='#16232a', thick=0.035, lean=None):
    """An open car's windscreen: a pane from `foot` to `top` (each (y, z)), `half` wide at its foot
    and `narrow` less at its top, in a frame of `colour`. The pane goes to the glass."""
    (y0, z0), (y1, z1) = foot, top
    up = Vector((0, y1 - y0, z1 - z0)).normalized()
    out = Vector((0, up.z, -up.y))
    corners = [Vector((half, y0, z0)), Vector((half - narrow, y1, z1)), Vector((-half + narrow, y1, z1)), Vector((-half, y0, z0))]
    glass = sweep([[c - out * 0.008 for c in corners], [c + out * 0.008 for c in corners]], pane)
    m.add('glass', glass)
    if m.far:
        return
    for a, b in ((corners[0], corners[1]), (corners[1], corners[2]), (corners[2], corners[3])):
        m.add('trim', bar(a - (b - a).normalized() * thick * 0.4, b + (b - a).normalized() * thick * 0.4, thick, thick, colour, up=out))


# Racing cars.


def wing(m, at, span, chord, colour, plates=None, tilt=8, thick=0.035, part='trim', plate_part=None, plate_size=(0.5, 0.26)):
    """A wing across the tail: a blade `span` wide and `chord` deep with its middle `at`, its back
    edge tilted up by `tilt` degrees, and an end plate of colour `plates` at each tip."""
    x, y, z = at
    blade = prism(
        rounded([(-chord / 2, 0.0), (-chord * 0.2, -thick * 0.55, 0.02), (chord / 2, -thick * 0.1), (chord / 2, thick * 0.35), (-chord * 0.1, thick * 0.55, 0.03), (-chord / 2, thick * 0.3)], 2),
        -span / 2,
        span / 2,
        colour,
    )
    # The outline was drawn nose to the right; the wing's back edge is the high one.
    turn(blade, 'X', -tilt)
    move(blade, (x, y, z))
    m.add(part, blade)
    if m.far:
        # Far off, plain posts carry it, whatever a vehicle's own are like.
        m.add(part, mirrored(box((0.04, 0.1, 0.34), (x + span * 0.3, y + 0.05, z - 0.17), colour)))
        return
    if plates:
        long, tall = plate_size
        plate = prism(
            rounded([(long / 2, -tall * 0.5, 0.03), (long / 2, tall * 0.42, 0.05), (-long * 0.3, tall * 0.5, 0.05), (-long / 2, tall * 0.2, 0.03), (-long / 2, -tall * 0.5, 0.03)], 2),
            span / 2 - 0.005,
            span / 2 + 0.02,
            plates,
        )
        move(plate, (x, y, z))
        m.add(plate_part or part, mirrored(plate))


# Seams on a body that is round at its shoulders.


def seams(solid, slabs, depth=0.012, colour='#1c1e20'):
    """Cuts seams into a solid wherever any of `slabs` (solids, used up) passes through its skin,
    `depth` deep all the way: unlike the kit's groove they follow a rounded shoulder. The slabs
    are made one before they cut, so they may cross and meet."""
    cutter = slabs[0]
    for other in slabs[1:]:
        cut(cutter, other, operation='UNION')
    cut(cutter, shrink(copy(solid), depth))
    return cut(solid, cutter, colour)


def slab(low, high, colour='#1c1e20', both=False):
    """A box from one corner to the other, for a seam; with `both`, its mirror image too."""
    size = [abs(b - a) for a, b in zip(low, high)]
    middle = [(a + b) / 2 for a, b in zip(low, high)]
    solid = box(size, middle, colour)
    return mirrored(solid) if both else solid


def shaped_place(at, half, **shaping):
    """Where a place on a straight panel ends up once the panel is shaped."""
    probe = bmesh.new()
    corner = probe.verts.new(at)
    shape(probe, half, **{k: v for k, v in shaping.items() if k in ('plan', 'lean', 'crown', 'bow', 'span')})
    place = corner.co.copy()
    probe.free()
    return place


# Liveries.


def stripe(m, straight, regions, colour, ride=None, proud=0.003, part='trim'):
    """A stripe or a field of colour laid on a body: what of the `straight` body's skin lies within
    every one of `regions` (see the kit's patch), standing a hair proud and shaped by `ride`."""
    if m.far:
        for cutter in regions:
            cutter.free()
        return
    piece = patch(straight, regions, proud, colour)
    m.add(part, ride(piece) if ride else piece, casts=False)


def disc(radius, sides=14):
    """The outline of a round patch."""
    return [(math.cos(2 * math.pi * k / sides) * radius, math.sin(2 * math.pi * k / sides) * radius) for k in range(sides)]
