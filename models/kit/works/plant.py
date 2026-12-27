"""The parts that works machines share: wheels with deep tread, crawler tracks, hydraulic rams,
pins, lamps and rails. Each adds its solids to a Shape (see solids.py)."""
import math

import bmesh
from mathutils import Matrix, Vector

from .solids import FLAT, ROUND, SIDE, along_x, arc, ink

RUBBER = '#2b2f2e'
TREAD = '#343938'
STEEL = '#33373a'
DARK = '#26292b'
WORN = '#5d6366'
CHROME = '#c9cdc6'
GLASS = '#1f2c33'
RIM = '#cfccc0'
HUB = '#8f928c'
AMBER = '#f0a020'
LENS = '#f6efd6'
RED = '#c8382c'


def wheel(shape, radius, width, rim, lugs=14, depth=0.04, stagger=False, dish=0.08, hub=0.12, proud=0.0,
          rim_colour=RIM, hub_colour=HUB, sides=16):
    """A wheel round the origin with its axle along X, the same on both faces so that one mesh
    serves both sides of a machine: a tyre with `lugs` blocks of tread standing `depth` proud,
    in bars right across or in two rows that `stagger`, on a rim dished in by `dish` round a
    hub of radius `hub` that stands `proud` of the tyre's side."""
    half = width / 2
    floor = radius - depth
    wall = rim + (floor - rim) * 0.5
    if shape.simple:
        shape.lathe([(radius, -half), (radius, half)], RUBBER, 10)
        shape.lathe([(rim, -half - 0.01), (rim, half + 0.01)], rim_colour, 8)
        return
    shape.lathe(
        [
            (rim, -half * 0.8), (wall, -half, True), (floor, -half * 0.84, True),
            (floor, half * 0.84, True), (wall, half, True), (rim, half * 0.8),
        ],
        RUBBER, sides, ring=True)
    pitch = 2 * math.pi / lugs
    reach = half * 0.9
    # The blocks reach down past the shoulder, where the tyre has fallen away under their ends.
    foot = floor - (floor - wall) * 0.45
    for k in range(lugs):
        rows = ((-reach, half * 0.12, 0.0, 0.32), (-half * 0.12, reach, 0.5, -0.32)) if stagger else ((-reach, reach, 0.0, 0.0),)
        for x0, x1, shift, skew in rows:
            # A block of tread: its two ends may sit at different turns of the wheel, for a chevron.
            ring = []
            for x, lean in ((x0, -skew), (x1, skew)):
                middle = pitch * (k + shift) + lean * pitch * 0.5
                ends = []
                for a in (middle - pitch * 0.27, middle + pitch * 0.27):
                    ends.append((Vector((x, foot * math.cos(a), foot * math.sin(a))),
                                 Vector((x, radius * math.cos(a), radius * math.sin(a)))))
                ring.append([ends[0][0], ends[1][0], ends[1][1], ends[0][1]])
            # Soft all round, as nub() is: there are too many of them to pay for crisp edges.
            for face in shape.loft(ring, TREAD, [True] * 4, [True] * 4, [True, True])[-1]:
                face[shape.weight] = ROUND
    lip = half * 0.8 + 0.012
    deep = lip - dish
    out = max(deep + 0.05, half + proud) if proud else deep + 0.05
    faces = shape.lathe(
        [
            (0, -out), (hub, -out), (hub, -deep), (rim * 0.8, -deep), (rim + 0.01, -lip),
            (rim + 0.01, lip), (rim * 0.8, deep), (hub, deep), (hub, out), (0, out),
        ],
        rim_colour, 12)
    for band in (faces[0], faces[1], faces[7], faces[8]):
        for face in band:
            face.material_index = ink(hub_colour)


def nub(shape, outline, low, high, colour, axes=SIDE):
    """A small plate with no crisp edge at all, so that it costs a third of what a crisp one
    does: for the many little things, a track's bars and a tyre's blocks."""
    a, b, through = axes
    rings = [[a * p[0] + b * p[1] + through * level for p in outline] for level in (low, high)]
    count = len(outline)
    bands = shape.loft(rings, colour, [True] * count, [True] * count, [True, True])
    for face in bands[-1]:
        face[shape.weight] = ROUND
    return bands


def stadium(front, rear, radius, count, offset=0.0):
    """`count` points evenly round the path of a crawler track seen from the side (forward,
    up): a belt round two wheels of `radius` whose middles are `front` and `rear`, starting
    under the middle and going forwards. Each comes with the way out from the belt there."""
    straight = front[0] - rear[0]
    around = 2 * straight + 2 * math.pi * radius
    middle = (front[0] + rear[0]) / 2
    out = []
    for k in range(count):
        s = ((k + 0.5) / count + offset) % 1 * around
        if s < straight / 2:
            at, way = (middle + s, front[1] - radius), -math.pi / 2
        elif s < straight / 2 + math.pi * radius:
            way = -math.pi / 2 + (s - straight / 2) / radius
            at = (front[0] + radius * math.cos(way), front[1] + radius * math.sin(way))
        elif s < straight * 1.5 + math.pi * radius:
            at, way = (front[0] - (s - straight / 2 - math.pi * radius), front[1] + radius), math.pi / 2
        elif s < straight * 1.5 + 2 * math.pi * radius:
            way = math.pi / 2 + (s - straight * 1.5 - math.pi * radius) / radius
            at = (rear[0] + radius * math.cos(way), rear[1] + radius * math.sin(way))
        else:
            at, way = (rear[0] + (s - straight * 1.5 - 2 * math.pi * radius), front[1] - radius), -math.pi / 2
        out.append((Vector(at), Vector((math.cos(way), math.sin(way)))))
    return out


def track(shape, x, width, front, rear, radius, shoes=40, thick=0.07, bar=0.035, colour=DARK, bar_colour=STEEL):
    """A crawler track: a belt of `shoes` flat plates round two wheels, each plate with a bar
    across it that stands `bar` proud. `radius` is out to the plates, so the bars reach the
    ground when the wheels' middles are `radius + bar` up."""
    x0, x1 = x - width / 2, x + width / 2
    if shape.simple:
        path = stadium(front, rear, radius + bar * 0.5, 14)
        shape.prism([(at.x, at.y) for at, _ in path], x0, x1, colour)
        return
    path = stadium(front, rear, radius, shoes)
    # The belt: a ring of plates with a hole through it, closed along both edges.
    slot = ink(colour)
    rings = [
        [shape._point((x0, at.x, at.y)) for at, _ in path],
        [shape._point((x1, at.x, at.y)) for at, _ in path],
        [shape._point((x1, at.x - out.x * thick, at.y - out.y * thick)) for at, out in path],
        [shape._point((x0, at.x - out.x * thick, at.y - out.y * thick)) for at, out in path],
    ]
    faces = []
    for j in range(4):
        one, two = rings[j], rings[(j + 1) % 4]
        for k in range(shoes):
            n = (k + 1) % shoes
            faces.append(shape._face((one[k], one[n], two[n], two[k]), slot, ROUND if j == 2 else FLAT))
    bmesh.ops.recalc_face_normals(shape.bm, faces=faces)
    for k in range(shoes):
        for j in range(4):
            shape._crisp(rings[j][k], rings[j][(k + 1) % shoes])
        # Each plate is flat: the belt is crisp from plate to plate on the outside.
        shape._crisp(rings[0][k], rings[1][k])
    for k in range(shoes):
        a, b = path[k][0], path[(k + 1) % shoes][0]
        along = b - a
        out = Vector((along.y, -along.x)).normalized()
        if out.dot(path[k][1]) < 0:
            out = -out
        foot0, foot1 = a + along * 0.52, a + along * 0.9
        top0, top1 = a + along * 0.64 + out * bar, a + along * 0.8 + out * bar
        nub(shape, [(foot0.x, foot0.y), (foot1.x, foot1.y), (top1.x, top1.y), (top0.x, top0.y)], x0, x1, bar_colour)


def pin(shape, at, x0, x1, radius, colour=STEEL, sides=10, bevel=0.012):
    """A pin or a boss across the machine at the side-view point `at` (forward, up)."""
    return shape.cylinder((x0, at[0], at[1]), (x1, at[0], at[1]), radius, colour, sides, bevel)


def ram_body(shape, length, radius, x=(0.0,), eye=None, colour=DARK, band=STEEL):
    """The cylinder of a hydraulic ram in its own frame: its pin through the origin, its barrel
    along +Y for `length`, with the gland it slides the rod through at the far end. `x` lists
    where across the pin a barrel lies: two for a pair of rams on one pin."""
    eye = eye or radius * 1.25
    for across in x:
        pin(shape, (0, 0), across - radius * 0.9, across + radius * 0.9, eye, colour, 10, 0.01)
        shape.cylinder((across, eye * 0.5, 0), (across, length - 0.08, 0), radius, colour, 10, 0.012)
        shape.cylinder((across, length - 0.1, 0), (across, length, 0), radius * 1.14, band, 10, 0.012)


def ram_rod(shape, length, radius, x=(0.0,), eye=None, colour=CHROME, end=STEEL):
    """The rod of a hydraulic ram in its own frame: its pin through the origin, its length
    along +Y, back into the cylinder that is aimed at it."""
    eye = eye or radius * 2.1
    for across in x:
        pin(shape, (0, 0), across - radius * 1.5, across + radius * 1.5, eye, end, 10, 0.01)
        shape.cylinder((across, eye * 0.6, 0), (across, length, 0), radius, colour, 8)


def lamp(body, lens, at, facing, size=0.09, depth=0.09, colour=DARK, lit=LENS, square=False):
    """A work lamp: a dark housing at `at` and, in another shape, the lit face it shows the way
    it is `facing`."""
    at, facing = Vector(at), Vector(facing).normalized()
    back = at - facing * depth
    if square:
        side = facing.cross(Vector((0, 0, 1)))
        side = side.normalized() if side.length > 1e-4 else Vector((1, 0, 0))
        up = side.cross(facing)
        for target, start, end, half in ((body, back, at, size), (lens, at - facing * 0.01, at + facing * 0.012, size * 0.8)):
            ring = [[p + side * half * sx + up * half * sy for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for p in (start, end)]
            target.loft(ring, colour if target is body else lit)
        return
    body.cylinder(back, at, size, colour, 10, 0.012, radius_end=size)
    lens.cylinder(at - facing * 0.01, at + facing * 0.012, size * 0.8, lit, 10)


def beacon(body, light, at, radius=0.07, height=0.13):
    """A warning beacon standing at `at`: a dark foot, and its amber dome in another shape."""
    x, y, z = at
    body.cylinder((x, y, z), (x, y, z + 0.035), radius * 1.15, DARK, 10)
    light.lathe(
        [(radius, 0), (radius, height * 0.55, True), (radius * 0.7, height * 0.9, True), (0, height, True)],
        AMBER, 10, (x, y, z + 0.03), (0, 0, 1))


def slats(shape, corner, along, up, count, proud, colour=DARK, share=0.5, facing=None):
    """A grille: `count` slats across the panel that starts at `corner` and runs `along` one
    way and `up` the other, each standing `proud` of it."""
    corner, along, up = Vector(corner), Vector(along), Vector(up)
    out = (facing and Vector(facing) or along.cross(up)).normalized()
    step = up / count
    for k in range(count):
        foot = corner + step * (k + (1 - share) / 2)
        ring = [
            [foot - out * 0.02, foot + along - out * 0.02, foot + along + step * share - out * 0.02, foot + step * share - out * 0.02],
            [foot + out * proud, foot + along + out * proud, foot + along + step * share + out * proud, foot + step * share + out * proud],
        ]
        shape.loft(ring, colour)


def turned(point, angle):
    """A side-view point (forward, up) turned about the origin."""
    c, s = math.cos(angle), math.sin(angle)
    return (point[0] * c - point[1] * s, point[0] * s + point[1] * c)


def plus(a, b):
    return (a[0] + b[0], a[1] + b[1])


def apart(a, b):
    return math.hypot(a[0] - b[0], a[1] - b[1])


def span(side, near, far):
    """The low and the high X of a slab on one side of a machine (`side` -1 or 1) that runs
    from `near` the middle out to `far`."""
    return min(side * near, side * far), max(side * near, side * far)


def side_frame(at, angle=0.0, x=0.0):
    """The frame of a part that turns about X: its origin at the side-view point `at`, `x`
    across the machine, and its own forward lifted by `angle`."""
    return Matrix.Translation((x, at[0], at[1])) @ along_x(angle)


def aimed(start, end, x=0.0):
    """The frame of one half of a ram: on its pin at `start`, pointing at the other pin."""
    return side_frame(start, math.atan2(end[1] - start[1], end[0] - start[0]), x)


def ram_halves(name, spans):
    """How long the cylinder and the rod of a ram must be to stay one inside the other while
    its pins are anywhere from the least to the most of `spans` apart."""
    short, long = min(spans), max(spans)
    body = short - 0.14
    rod = min(short - 0.04, long - body + 0.3)
    if body + rod - long < 0.14:
        raise ValueError('the %s ram cannot reach: from %.2f to %.2f m' % (name, short, long))
    print('RAM %s: pins from %.3f to %.3f m apart, cylinder %.3f, rod %.3f' % (name, short, long, body, rod))
    return body, rod


__all__ = [
    'AMBER', 'CHROME', 'DARK', 'FLAT', 'GLASS', 'HUB', 'LENS', 'RED', 'RIM', 'RUBBER', 'STEEL', 'TREAD', 'WORN',
    'aimed', 'apart', 'arc', 'beacon', 'lamp', 'nub', 'pin', 'plus', 'ram_body', 'ram_halves', 'ram_rod', 'side_frame',
    'slats', 'span', 'stadium', 'track', 'turned', 'wheel',
]
