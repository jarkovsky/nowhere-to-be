"""What the four-wheel-drive family needs beyond the kit: a ladder frame and its beam axles, wings
that stand over a wheel on their own, a cargo bed, a frame of tubes with its seats, and the
things an expedition carries. Each takes the model and adds its pieces to the right parts; the
small ones leave the far shape alone.
"""
import math

from mathutils import Vector

from .body import SEAM, window
from .fittings import AMBER, DARK, METAL, RUBBER, STEEL
from .solids import bar, box, grid, join, lathe, mirrored, move, pipe, prism, rounded, slice_at, soften, sweep, turn

__all__ = [
    'CHASSIS', 'DECK', 'HOLE', 'OLIVE', 'SAND', 'SOFT', 'SPRING', 'axle', 'beacon', 'bed', 'can',
    'coil_over', 'ladder', 'let_in', 'locker', 'rails', 'sand_ladder', 'seat', 'sharp', 'side',
    'steering_wheel', 'tank', 'tilt', 'tubes', 'wing',
]

CHASSIS = '#26292b'
SAND = '#9aa39c'
OLIVE = '#667744'
HOLE = '#1b1d1f'
DECK = '#8f7350'
SPRING = '#b8452f'
# Small members added with this as their `sharper` shade as round bars and share their corners,
# which keeps the file small.
SOFT = 100


def sharp(edge):
    """Whether an edge is still sharp after the bold rounding: for a small rounding that follows it."""
    return edge.calc_face_angle(0) > math.radians(40)


def tank(m, at, length, radius, colour=STEEL, part='trim'):
    """A round tank lying along the vehicle, its middle `at`."""
    if m.far:
        return
    half = length / 2
    solid = lathe([(0, -half), (radius * 0.8, -half), (radius, -half + 0.05), (radius, half - 0.05), (radius * 0.8, half), (0, half)], 8, colour, axis=1)
    m.add(part, move(solid, at), 50)


def wing(m, part, path, inside, outside, colour, thick=0.04, lip=0.0, edge=0.015, both=True):
    """A wing that stands over a wheel on its own: a strip `thick` through, bent along `path`
    ((y, z) or (y, z, radius) points as seen from the side, front to back) and reaching from
    `inside` out to `outside`, its outer edge turned down by `lip`. On both sides unless told
    otherwise."""
    line = [Vector(point[:2]) for point in (path if m.far else rounded(path, 3, loop=False))]
    half = thick / 2
    if m.far:
        section = [(inside, half), (outside, half), (outside, -half - lip), (inside, -half)]
    elif lip:
        section = [(inside, half), (outside - edge, half), (outside, half - edge), (outside, -half - lip), (outside - 0.03, -half - lip), (outside - 0.03, -half), (inside, -half)]
    else:
        section = [(inside, half), (outside - edge, half), (outside, half - edge), (outside, -half), (inside, -half)]
    rings = []
    for i, at in enumerate(line):
        into = (at - line[i - 1]).normalized() if i else None
        out = (line[i + 1] - at).normalized() if i < len(line) - 1 else None
        way = ((into or out) + (out or into)).normalized()
        reach = 1 / max(0.3, way.dot(into or out))
        # Upwards from a line drawn front to back.
        normal = Vector((way.y, -way.x)) * reach
        rings.append([Vector((x, at.x + normal.x * d, at.y + normal.y * d)) for x, d in section])
    solid = sweep(rings, colour)
    m.add(part, mirrored(solid) if both else solid, 35)


def rails(m, front, back, x, low, high, width=0.16, colour=CHASSIS, cross=()):
    """The ladder frame: a rail each side from `front` to `back`, `x` out, and cross members at `cross`."""
    rail = box((width, front - back, high - low), (x, (front + back) / 2, (low + high) / 2), colour)
    m.add('trim', mirrored(rail))
    if m.far:
        return
    for y in cross:
        m.add('trim', box((x * 2, 0.12, (high - low) * 0.7), (0, y, (low + high) / 2), colour), SOFT)


def axle(m, y, z, half, colour=CHASSIS, tube=0.08, diff=0.22, offset=0.0, portal=0.0, steel=STEEL):
    """A beam axle across the vehicle at `y`, its tube at height `z` and `half` long each way,
    with the round housing of its differential `offset` from the middle. With `portal`, the
    gear cases at its ends that carry each wheel's hub that far below the tube."""
    if m.far:
        m.add('trim', box((half * 2, tube * 2, tube * 2), (0, y, z), colour))
        return
    m.add('trim', move(lathe([(0, -half), (tube, -half), (tube, half), (0, half)], 6, colour, axis=0), (0, y, z)), 70)
    d = diff
    housing = lathe([(0, -d * 0.95), (d * 0.6, -d * 0.85), (d, -d * 0.35), (d, d * 0.3), (d * 0.55, d * 0.75), (0, d * 0.8)], 8, steel, axis=1)
    m.add('trim', move(housing, (offset, y, z - 0.02)), 50)
    if portal:
        m.add('trim', mirrored(box((0.16, 0.34, portal + 0.3), (half - 0.08, y, z - portal / 2), steel)))


def can(m, part, at, colour=OLIVE, across=True):
    """A fuel can standing with the middle of its foot `at`, its broad face across the vehicle or along it."""
    x, y, z = at
    size = (0.36, 0.17, 0.46) if across else (0.17, 0.36, 0.46)
    body = box(size, (x, y, z + 0.23), colour)
    if m.far:
        m.add(part, body)
        return
    soften(body, 0.035, 1)
    way = Vector((1, 0, 0)) if across else Vector((0, 1, 0))
    top = Vector((x, y, z + 0.47))
    join(body, bar(top - way * 0.15, top - way * 0.01, 0.05, 0.05, DARK))
    join(body, move(lathe([(0, 0), (0.035, 0), (0.035, 0.05), (0, 0.05)], 6, '#b9bdb3', axis=2), top + way * 0.11 - Vector((0, 0, 0.02))))
    m.add(part, body)


def side(sign):
    """The directions of an upright plane along the vehicle that faces right (1) or left (-1), for outlines drawn as (y, z)."""
    return (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((sign, 0, 0)))


def sand_ladder(m, at, length, sign=1, height=0.32, colour=SAND, slots=6, off=0.05):
    """A sand ladder hung on a side wall: a pale plate with a row of slots, standing `off` the wall
    on three brackets. `at` is the middle of its place on the wall, which faces right (`sign` 1) or left."""
    if m.far:
        return
    x, y, z = at
    plate = box((0.03, length, height), (x + sign * (off + 0.015), y, z), colour)
    pitch = length / (slots + 0.4)
    for k in range(slots):
        middle = y + (k - (slots - 1) / 2) * pitch
        low, high, left, right = z - height * 0.24, z + height * 0.24, middle - pitch * 0.3, middle + pitch * 0.3
        outline = [(left, low, 0.03), (right, low, 0.03), (right, high, 0.03), (left, high, 0.03)]
        window(plate, outline, side(sign), (x + sign * (off + 0.03), 0, 0), 0.012, both=False, steps=1, colour=HOLE)
    m.add('trim', plate)
    for k in (-1, 0, 1):
        m.add('trim', box((off + 0.02, 0.07, 0.07), (x + sign * (off / 2 - 0.01), y + k * length * 0.4, z), DARK), SOFT)


def ladder(m, at, height, width=0.4, colour=METAL, rungs=6, off=0.07, facing=-1):
    """A ladder standing against an upright face across the vehicle: `at` is the middle of its foot on the face."""
    if m.far:
        return
    x, y, z = at
    out = y + facing * off
    solid = None
    for sign in (-1, 1):
        pieces = [box((0.05, 0.04, height), (x + sign * width / 2, out, z + height / 2), colour)]
        pieces += [box((0.04, off, 0.04), (x + sign * width / 2, y + facing * off / 2, z + lift), colour) for lift in (0.12, height - 0.12)]
        solid = join(solid, *pieces) if solid else join(*pieces)
    join(solid, *[box((width, 0.035, 0.03), (x, out, z + height * (k + 0.5) / rungs), colour) for k in range(rungs)])
    m.add('trim', solid, SOFT)


def let_in(m, part, solid, outline, frame, origin, colour, gap=0.014, depth=0.022, proud=0.004, seam=SEAM):
    """A door or a lid let into a face of a solid: `outline` is drawn on the plane given by `frame`
    and `origin` as for a window. A dark gap is left all round it."""
    if m.far:
        return
    low = (min(p[0] for p in outline), min(p[1] for p in outline))
    high = (max(p[0] for p in outline), max(p[1] for p in outline))
    middle = ((low[0] + high[0]) / 2, (low[1] + high[1]) / 2)
    grown = [(a + math.copysign(gap, a - middle[0]), b + math.copysign(gap, b - middle[1]), *rest) for a, b, *rest in outline]
    window(solid, grown, frame, origin, depth, both=False, steps=2, colour=seam)
    m.add(part, prism(rounded(outline, 2), -depth - 0.01, proud, colour, frame, origin), casts=False)


def locker(m, part, size, at, colour, sign=1, edge=0.03):
    """A locker hung under a body, with its lid in the face that looks out to the right (1) or left (-1)."""
    x, y, z = at
    w, l, h = size
    solid = box(size, at, colour)
    if m.far:
        m.add(part, solid)
        return
    soften(solid, edge, 1)
    lid = [(y - l / 2 + 0.07, z - h / 2 + 0.07, 0.03), (y + l / 2 - 0.07, z - h / 2 + 0.07, 0.03), (y + l / 2 - 0.07, z + h / 2 - 0.07, 0.03), (y - l / 2 + 0.07, z + h / 2 - 0.07, 0.03)]
    let_in(m, part, solid, lid, side(sign), (x + sign * w / 2, 0, 0), colour)
    m.add(part, solid)
    m.add('trim', box((0.03, 0.12, 0.03), (x + sign * (w / 2 + 0.012), y, z + h / 2 - 0.14), DARK))


def bed(m, part, front, back, half, floor, sides, colour, deck=DECK, head=0.0, thick=0.05, stakes=4):
    """An open cargo bed: a planked deck at height `floor` from `front` to `back`, boards `sides`
    high round it with stakes on their outer faces, and the board behind the cab `head` higher."""
    length, middle, inner, low = front - back, (front + back) / 2, half - thick, floor - 0.1
    m.add('trim', box((inner * 2, length - thick * 2, 0.08), (0, middle, floor - 0.04), deck))
    boards = mirrored(box((thick, length, floor + sides - low), (half - thick / 2, middle, (floor + sides + low) / 2), colour))
    join(boards, box((inner * 2, thick, floor + sides + head - low), (0, front - thick / 2, (floor + sides + head + low) / 2), colour))
    join(boards, box((inner * 2, thick, floor + sides - low), (0, back + thick / 2, (floor + sides + low) / 2), colour))
    if m.far:
        m.add(part, boards)
        return
    # Sliced so that the shade the boards throw on one another lies evenly.
    slice_at(grid(boards, 0.5, axes=(0, 1)), 2, [floor + sides / 2] + [floor + sides + head * k / 2 for k in range(2 if head else 0)])
    m.add(part, soften(boards, 0.012, 1))
    ribs = [box((0.03, 0.09, sides + 0.06), (half + 0.012, front - (k + 0.5) * length / stakes, floor + sides / 2 - 0.03), colour) for k in range(stakes)]
    m.add(part, mirrored(join(*ribs)), SOFT)
    m.add(part, mirrored(box((0.09, 0.03, sides + 0.06), (half * 0.5, back - 0.012, floor + sides / 2 - 0.03), colour)), SOFT)


def tubes(m, part, paths, radius, colour, sides=6, both=False):
    """A frame of round tubes: each path is a line of points. On both sides if told so. Far off
    a tube has four sides and stands on its corner, so that two tubes that cross at one height
    share no face."""
    solid = None
    for path in paths:
        piece = pipe(path, radius, colour, 4, turn=math.pi / 4) if m.far else pipe(path, radius, colour, sides)
        solid = join(solid, piece) if solid else piece
    m.add(part, mirrored(solid) if both else solid, 70)


def seat(m, at, colour=RUBBER, width=0.46, height=0.62, lean=14, part='trim'):
    """A bucket seat facing forwards, the middle of its cushion's foot `at`."""
    x, y, z = at
    back = box((width, 0.11, height), (x, y - 0.24, z + height / 2 + 0.02), colour)
    if not m.far:
        soften(back, 0.035, 1)
        join(back, soften(box((width, 0.46, 0.12), (x, y, z + 0.06), colour), 0.035, 1))
    m.add(part, turn(back, 'X', lean, (x, y - 0.24, z + 0.05)))


def steering_wheel(m, at, radius=0.17, lean=28, colour=HOLE, part='trim'):
    """A steering wheel with its middle `at`, on a column that runs forwards and down."""
    if m.far:
        return
    ring = pipe([(math.cos(i * math.tau / 10) * radius, 0, math.sin(i * math.tau / 10) * radius) for i in range(10)], 0.018, colour, 4, loop=True)
    join(ring, box((radius * 2, 0.02, 0.035), (0, 0, 0), colour), bar((0, 0, 0), (0, 0.5, 0), 0.04, 0.04, colour))
    m.add(part, move(turn(ring, 'X', -lean), at), 70)


def coil_over(m, top, bottom, radius=0.07, coils=6, colour=SPRING, part='trim'):
    """A damper with a coil spring round it, from one mounting to the other."""
    if m.far:
        return
    top, bottom = Vector(top), Vector(bottom)
    length = (top - bottom).length
    start, pitch = length * 0.14, length * 0.72 / coils
    profile = [(0, start)]
    for k in range(coils):
        profile += [(radius * 0.72, start + k * pitch), (radius, start + (k + 0.5) * pitch)]
    profile += [(radius * 0.72, start + coils * pitch), (0, start + coils * pitch)]
    solid = lathe(profile, 6, colour, axis=2)
    join(solid, lathe([(0, 0), (radius * 0.5, 0), (radius * 0.5, length), (0, length)], 6, STEEL, axis=2))
    solid.transform(Vector((0, 0, 1)).rotation_difference(top - bottom).to_matrix().to_4x4())
    m.add(part, move(solid, bottom), 50)


def beacon(m, at, radius=0.07, height=0.14):
    """An amber beacon standing with the middle of its foot `at`."""
    if not m.far:
        m.add('trim', move(lathe([(0, 0), (radius + 0.015, 0), (radius + 0.015, 0.03), (0, 0.03)], 8, DARK, axis=2), at))
    dome = lathe([(0, 0.03), (radius, 0.03), (radius, height * 0.75), (radius * 0.6, height), (0, height)], 8, AMBER, axis=2)
    m.add('lamp.amber', move(dome, at), 50)


def tilt(m, part, front, back, half, foot, top, colour, bows=4, sag=0.025, corner=0.2):
    """A canvas cover over a load bed: stretched over `bows` hoops from `front` to `back`, its
    shoulders rounded by `corner`, and sagging a little between one hoop and the next."""
    outline = [(-half, foot), (-half, top, corner), (half, top, corner), (half, foot)]
    section = [point[:2] for point in outline] if m.far else rounded(outline, 3, loop=False)
    count = 1 if m.far else (bows - 1) * 2
    rings = []
    for i in range(count + 1):
        y = front + (back - front) * i / count
        drop = sag if i % 2 and not m.far else 0.0
        rings.append([Vector((x * (1 - drop / half), y, z - drop * (z - foot) / (top - foot))) for x, z in section])
    m.add(part, sweep(rings, colour), 50)
