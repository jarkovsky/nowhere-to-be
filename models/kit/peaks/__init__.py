"""What the buildings of the hills and the mountains are made with, on top of kit/house and kit/grand: roofs of
sheet metal laid in diamonds, walls of stone in courses, pilasters that swell out of a wall, windows that stand out
of one in a box of their own, the nodes that set one window along many walls, and posts painted in bands.

Everything is in the frame of kit/house: X to the right as seen from the front, Y up, Z out of the front.
"""
import math

import bpy
from mathutils import Matrix, Vector

from ..grand import offset
from ..house import TO_MODEL, Opening, chance, rect, toned
from ..scene import _link
from ..wayside import squared

__all__ = ['banded', 'boxed', 'cased', 'logstack', 'masonry', 'panel_roof', 'rubble', 'seat', 'sheets', 'stairs', 'stand', 'swell', 'welded']


# --- Sheet metal ----------------------------------------------------------------------------------------------

def _area(flat):
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(flat, flat[1:] + flat[:1])) / 2


def _margin(point, flat):
    """How far inside the outline `flat`, which turns left, a point is."""
    least = math.inf
    for (ax, ay), (bx, by) in zip(flat, flat[1:] + flat[:1]):
        length = math.hypot(bx - ax, by - ay)
        if length > 1e-9:
            least = min(least, ((bx - ax) * (point[1] - ay) - (by - ay) * (point[0] - ax)) / length)
    return least


def _snapped(point, flat, near):
    """The point moved onto the outline `flat` if it lies within `near` of it: onto a corner, or else onto an edge."""
    for corner in flat:
        if math.hypot(point[0] - corner[0], point[1] - corner[1]) < near * 2:
            return corner
    for (ax, ay), (bx, by) in zip(flat, flat[1:] + flat[:1]):
        length = math.hypot(bx - ax, by - ay)
        if length < 1e-9:
            continue
        along = ((point[0] - ax) * (bx - ax) + (point[1] - ay) * (by - ay)) / length
        off = ((bx - ax) * (point[1] - ay) - (by - ay) * (point[0] - ax)) / length
        if abs(off) < near and 0 < along < length:
            return (ax + (bx - ax) * along / length, ay + (by - ay) * along / length)
    return point


def _clip(piece, flat):
    """What is left of the outline `piece` inside the outline `flat`, both turning left and neither bent inwards."""
    for (ax, ay), (bx, by) in zip(flat, flat[1:] + flat[:1]):
        def side(p):
            return (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax)

        kept = []
        for p, q in zip(piece, piece[1:] + piece[:1]):
            sp, sq = side(p), side(q)
            if sp >= 0:
                kept.append(p)
            if (sp > 0 and sq < 0) or (sp < 0 and sq > 0):
                t = sp / (sp - sq)
                kept.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
        piece = kept
        if len(piece) < 3:
            return []
    return piece


def sheets(faces, corners, tones, size=1.1, lift=0.03, salt=0, ref=None, rise=0.0):
    """One flat slope of a roof of sheet metal, as faces: square sheets laid on their points, as the tinsmiths of the
    mountains lay them, each a flat piece of one of `tones` that tilts a little against its neighbours, so that every
    seam is a fold in the roof. `corners` go round the slope, which must not be bent inwards, its lower edge first;
    `size` is a sheet from point to point (none makes the slope one plain face), `lift` how far the folds stand up.
    Where a slope goes on over a bend, give the first corner of the lowest part as `ref` and what this returns, how far up
    the slope has come, as the next `rise`: the sheets then run on over the bend."""
    ring = []
    for corner in corners:
        corner = Vector(corner)
        if not ring or (corner - ring[-1]).length > 1e-5:
            ring.append(corner)
    if len(ring) > 1 and (ring[0] - ring[-1]).length < 1e-5:
        ring.pop()
    if len(ring) < 3:
        return rise
    normal = Vector()
    for a, b in zip(ring[1:], ring[2:]):
        normal += (a - ring[0]).cross(b - ring[0])
    if normal.length < 1e-9:
        return rise
    normal.normalize()
    if normal.y < 0:
        normal = -normal
    across = Vector((0, 1, 0)).cross(normal)
    across = across.normalized() if across.length > 1e-6 else Vector((1, 0, 0))
    up = normal.cross(across)
    low = ring[0]
    start = (low - (low if ref is None else Vector(ref))).dot(across)
    flat = [((corner - low).dot(across) + start, (corner - low).dot(up) + rise) for corner in ring]
    if _area(flat) < 0:
        flat.reverse()
    reach = max(v for _, v in flat)

    def at(u, v, h=0.0):
        return low + across * (u - start) + up * (v - rise) + normal * h

    if not size:
        faces.append(([at(u, v) for u, v in flat], tones[0]))
        return reach
    half = size / 2
    # The sheets are set a little off the corners, so that no fold runs into one.
    shift = ((0.37 + 0.2 * chance(salt, 1.1)) * half, (0.21 + 0.2 * chance(salt, 2.3)) * half)
    spans = [(min(c[k] for c in flat) - shift[k], max(c[k] for c in flat) - shift[k]) for k in (0, 1)]

    def point(i, j):
        """Where the folds cross at (i, j), and how far it stands up: not at all on the edge of the slope, which a
        crossing that falls within a finger of it is moved onto, so that no sliver of a sheet is left there."""
        at_ = (i * half + shift[0], j * half + shift[1])
        moved = _snapped(at_, flat, 0.012)
        if moved != at_ or _margin(at_, flat) < 0.012:
            return moved, 0.0
        # One share for each of the two folds that cross here, so that the four points of a sheet lie flat.
        return at_, lift * (chance((i + j - 1) // 2, salt, 3.3) + chance((j - i - 1) // 2, salt, 9.1)) / 2

    for i in range(math.floor(spans[0][0] / half) - 1, math.ceil(spans[0][1] / half) + 2):
        for j in range(math.floor(spans[1][0] / half) - 1, math.ceil(spans[1][1] / half) + 2):
            if (i + j) % 2:
                continue
            corners = [point(i, j - 1), point(i + 1, j), point(i, j + 1), point(i - 1, j)]
            piece = _clip([at_ for at_, _ in corners], flat)
            if len(piece) < 3:
                continue
            made = []
            for u, v in piece:
                h = 0.0
                for (pu, pv), high in corners:
                    if abs(pu - u) + abs(pv - v) < 1e-7:
                        h = high
                made.append(at(u, v, h))
            faces.append((made, tones[int(chance(i, j, salt + 0.5) * len(tones))]))
    return reach


def welded(faces, anchors=(), near=0.004):
    """The faces with every corner that lies within `near` of an earlier one (of `anchors` first) moved onto that: the
    points where the folds of two slopes run into the hip between them, which would else leave a slit too fine to close."""
    cells = {}

    def home(point):
        point = Vector(point)
        key = tuple(math.floor(value / near) for value in point)
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for other in cells.get((key[0] + dx, key[1] + dy, key[2] + dz), ()):
                        if (other - point).length < near:
                            return other
        cells.setdefault(key, []).append(point)
        return point

    for anchor in anchors:
        home(anchor)
    return [([home(corner) for corner in corners], colour) for corners, colour in faces]


def panel_roof(house, eaves, tops, levels, tones, pitch=1.5, thick=0.12, step=0.04, under='#4a4f49', edge=None, salt=0):
    """A roof of sheet metal in long panels, whose slopes run up from the corners `eaves` (x, z) towards the points `tops` (x, z),
    one for each corner: the corners of the wall it leans against, for a skirt of roof round a building between two
    floors. `levels` are (share of the way up, height) from the eaves up, a course of panels from each to the next, which
    stands `step` out over the one below it; a panel is about `pitch` wide and of one of `tones`, its seams away from those of
    the course below. The edge of a side at its top must lie along that at its eaves. The eaves are `thick`, boarded
    under in `under`; the roof is closed over at its top, inside what stands on it."""
    count = len(eaves)

    def at(i, share, y):
        point = Vector(eaves[i % count]).lerp(Vector(tops[i % count]), share)
        return Vector((point.x, y, point.y))

    faces = []
    low = levels[0][1]
    dark = edge or toned(tones[0], 0.78)
    for i in range(count):
        n = max(1, round((Vector(eaves[(i + 1) % count]) - Vector(eaves[i])).length / pitch))
        for c, ((s0, y0), (s1, y1)) in enumerate(zip(levels, levels[1:])):
            lip = y0 + (step if c else 0.0)
            joints = [0.0] + [(q + (0.3 if c % 2 else -0.2) + 0.3 * (chance(i, q, c + salt) - 0.5)) / n for q in range(1, n)] + [1.0]
            last = None
            for q, (a, b) in enumerate(zip(joints, joints[1:])):
                pick = int(chance(i * 3 + q, c, salt + 0.7) * len(tones))
                if pick == last:
                    pick = (pick + 1) % len(tones)
                last = pick
                foot, lower, upper = ([at(i, s, y).lerp(at(i + 1, s, y), t) for t in (a, b)] for s, y in ((s0, y0), (s0, lip), (s1, y1)))
                if c:
                    faces.append(([foot[0], foot[1], lower[1], lower[0]], toned(tones[pick], 0.85)))
                faces.append(([lower[0], lower[1], upper[1], upper[0]], tones[pick]))
        faces.append(([at(i, 0, low - thick), at(i + 1, 0, low - thick), at(i + 1, 0, low), at(i, 0, low)], dark))
    faces.append(([at(i, 0, low - thick) for i in range(count)], under))
    share, top = levels[-1]
    faces.append(([at(i, share, top) for i in range(count)], under))
    return house.solid(faces)


# --- Stone ----------------------------------------------------------------------------------------------------

def rubble(house, outline, low, high, tones, rows=3, pitch=0.8, ledge=0.02, top=None, bed=None, salt=0, plain=()):
    """A wall of stone in courses round `outline` (see kit/grand) from `low` to `high`: `rows` courses, no two as high as
    each other, each of stones about `pitch` long in one or other of `tones`, their joints away from those of the course
    below, and each course standing back by `ledge` from the one under it. `top` colours what lies on it. The sides
    numbered in `plain` are against something, and are left as one stone to a course."""
    count = len(outline)
    rings = [offset(outline, ledge * (rows - 1 - k)) for k in range(rows)]
    levels = [low] + [low + (high - low) * (k + 0.3 * (chance(k, salt, 4.2) - 0.5)) / rows for k in range(1, rows)] + [high]
    faces = []
    for k in range(rows):
        ring, y0, y1 = rings[k], levels[k], levels[k + 1]
        for i in range(count):
            a, b = Vector(ring[i]), Vector(ring[(i + 1) % count])
            n = 1 if i in plain else max(1, round((b - a).length / pitch))
            away = 0.5 if k % 2 else 0.0
            joints = [0.0] + [(j + away + 0.3 * (chance(i, j, k + salt) - 0.5)) / n for j in range(0 if away else 1, n)] + [1.0]
            for j, (t0, t1) in enumerate(zip(joints, joints[1:])):
                p, q = a.lerp(b, t0), a.lerp(b, t1)
                tone = tones[int(chance(i * 5 + k, j, salt + 1.7) * len(tones))]
                faces.append(([(p.x, y0, p.y), (q.x, y0, q.y), (q.x, y1, q.y), (p.x, y1, p.y)], tone))
        if k + 1 < rows and ledge:
            inner = rings[k + 1]
            for i in range(count):
                j = (i + 1) % count
                faces.append(([(ring[i][0], y1, ring[i][1]), (ring[j][0], y1, ring[j][1]), (inner[j][0], y1, inner[j][1]), (inner[i][0], y1, inner[i][1])],
                              bed or toned(tones[0], 1.12)))
    faces.append(([(x, low, z) for x, z in rings[0]], tones[0]))
    faces.append(([(x, high, z) for x, z in rings[-1]], top or tones[0]))
    return house.solid(faces)


def masonry(house, outline, levels, tones, pitch=0.6, batter=0.0, top=None, salt=0, plain=(), proud=0.0, out=0.035, footing=2.2):
    """A wall of rubble stone round `outline` (see kit/grand): a course between each two of `levels`, of stones about
    `pitch` long (one length, or one for each side) in one or other of `tones`, no joint over one in the course below,
    the lowest course (the footing, mostly in the ground) of stones `footing` times as long. The wall leans in by
    `batter` from its foot to its top. A share `proud` of the stones of every other course from the third up stand
    `out` of its face, never two together (lower down, the ledge under one is taken for the foot of the wall, hanging
    over the ground). `top` colours what lies on it. The sides numbered in `plain` are against something, and are left
    as one stone to a course."""
    count = len(outline)
    low, high = levels[0], levels[-1]
    rings = [offset(outline, batter * (high - y) / (high - low)) for y in levels]
    wider = offset(outline, 1.0)
    faces = []
    below = [[] for _ in outline]
    for k, (y0, y1) in enumerate(zip(levels, levels[1:])):
        for i in range(count):
            j = (i + 1) % count
            a0, b0, a1, b1 = Vector(rings[k][i]), Vector(rings[k][j]), Vector(rings[k + 1][i]), Vector(rings[k + 1][j])
            away = (Vector(wider[i]) + Vector(wider[j]) - Vector(outline[i]) - Vector(outline[j])).normalized()
            long = (pitch[i] if isinstance(pitch, (list, tuple)) else pitch) * (footing if k == 0 else 0.85 + 0.3 * chance(k, salt, 9.1))
            n = 1 if i in plain else max(1, round((b0 - a0).length / long))
            shift = 0.5 if k % 2 else 0.0
            joints = [0.0]
            near = 0.06 / (b0 - a0).length
            for m in range(0 if shift else 1, n):
                at = (m + shift + 0.5 * (chance(i, m, k + salt) - 0.5)) / n
                # No joint over one in the course below, nor within a hand's breadth of it.
                while any(abs(at - other) < near for other in below[i]):
                    at += near * 1.5
                if joints[-1] + near < at < 1.0 - near:
                    joints.append(at)
            joints.append(1.0)
            below[i] = joints[1:-1]
            stood = False
            for m, (t0, t1) in enumerate(zip(joints, joints[1:])):
                flat = [(a0.lerp(b0, t0), y0), (a0.lerp(b0, t1), y0), (a1.lerp(b1, t1), y1), (a1.lerp(b1, t0), y1)]
                corners = [Vector((at.x, y, at.y)) for at, y in flat]
                tone = tones[int(chance(i * 5 + k, m, salt + 1.7) * len(tones))]
                inner = 0 < m < len(joints) - 2 and k >= 2 and k % 2 == 0 and k + 2 < len(levels) and i not in plain
                if inner and not stood and chance(i + 3.3, m + k * 7.7, salt + 0.4) < proud:
                    push = Vector((away.x, 0.0, away.y)) * out * (0.7 + 0.6 * chance(m, k, i, salt))
                    front = [corner + push for corner in corners]
                    faces.append((front, toned(tone, 1.07)))
                    faces += [([corners[e], corners[(e + 1) % 4], front[(e + 1) % 4], front[e]], toned(tone, 0.88)) for e in range(4)]
                    stood = True
                else:
                    faces.append((corners, tone))
                    stood = False
    faces.append(([(x, low, z) for x, z in rings[0]], tones[0]))
    faces.append(([(x, high, z) for x, z in rings[-1]], top or tones[0]))
    return house.solid(faces)


def logstack(house, place, across, rows, tones, bark, width=0.3, deep=0.6, top=(), proud=(), out=0.05, salt=0):
    """Firewood stacked against a wall and seen from its sawn ends. On `place`: u along the wall from the left end of the
    stack, v up from its foot, d out of the wall. `rows` rows of `across` logs, each `width` thick and lying in the
    hollow between two of the row below, their ends in one or other of the three `tones`, no two that touch alike;
    `top` lists more logs lying on those (row, which), and `proud` those (row, which) whose ends stand `out` of the
    stack. Its top follows the round of the logs, and is `bark`."""
    radius = width / math.sqrt(3)
    wide = across * width

    def middle(row, which):
        return (which * width if row % 2 else width / 2 + which * width, radius / 2 + row * 1.5 * radius)

    cells = [(row, which) for row in range(rows) for which in range(across + row % 2)] + list(top)
    shapes = {}
    for row, which in cells:
        u, v = middle(row, which)
        piece = [(u + radius * math.cos(math.radians(30 + 60 * k)), v + radius * math.sin(math.radians(30 + 60 * k))) for k in range(6)]
        # Cut off at the ends of the stack, and at the ground.
        for flat in (((0.0, 0.0), (1.0, 0.0)), ((wide, 0.0), (-1.0, 0.0)), ((0.0, 0.0), (0.0, 1.0))):
            piece = _cut(piece, *flat)
        if len(piece) > 2:
            shapes[(row, which)] = piece

    def key(at):
        return (round(at[0] * 2000), round(at[1] * 2000))

    # The outline of them all: the edges that only one log has, joined end to end.
    taken = {}
    for piece in shapes.values():
        for a, b in zip(piece, piece[1:] + piece[:1]):
            if key(a) != key(b):
                taken[(key(a), key(b))] = (a, b)
    onward = {a: (pa, pb) for (a, b), (pa, pb) in taken.items() if (b, a) not in taken}
    first = min(onward)
    loop, at = [], first
    while True:
        pa, pb = onward[at]
        loop.append(pa)
        at = key(pb)
        if at == first:
            break
    # Along the ground and up the ends it is one straight face.
    straight = []
    for i, at in enumerate(loop):
        before, after = loop[i - 1], loop[(i + 1) % len(loop)]
        turn = (at[0] - before[0]) * (after[1] - at[1]) - (at[1] - before[1]) * (after[0] - at[0])
        if abs(turn) > 1e-7:
            straight.append(at)
    faces = []
    for cell, piece in shapes.items():
        row, which = cell
        tone = toned(tones[(which - (row + 1) // 2 - row) % 3], 0.95 + 0.1 * chance(row, which, salt))
        if cell in proud and len(piece) == 6:
            front = [place(u, v, deep + out) for u, v in piece]
            back = [place(u, v, deep) for u, v in piece]
            faces.append((front, tone))
            faces += [([back[e], back[(e + 1) % 6], front[(e + 1) % 6], front[e]], bark) for e in range(6)]
        else:
            faces.append(([place(u, v, deep) for u, v in piece], tone))
    for a, b in zip(straight, straight[1:] + straight[:1]):
        faces.append(([place(a[0], a[1], deep), place(a[0], a[1], 0.0), place(b[0], b[1], 0.0), place(b[0], b[1], deep)], bark))
    faces.append(([place(u, v, 0.0) for u, v in straight], bark))
    return house.solid(faces, 70)


def _cut(piece, on, inside):
    """What is left of a flat `piece` on the side of the line through `on` that `inside` points to."""
    def depth(at):
        return (at[0] - on[0]) * inside[0] + (at[1] - on[1]) * inside[1]

    out = []
    for a, b in zip(piece, piece[1:] + piece[:1]):
        da, db = depth(a), depth(b)
        if da >= -1e-9:
            out.append(a)
        if (da < -1e-9) != (db < -1e-9) and abs(da - db) > 1e-12:
            t = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out


def stairs(house, place, wide, steps, going, rise, tone, top=None, foot=0.4):
    """Steps of stone that come down along `place` from its own point, the edge of what they lead up to: `steps` of them,
    each `going` deep and `rise` high, the highest that edge and the lowest the ground itself; `wide` across out of the
    place, and reaching `foot` into the ground. `top` colours the treads."""
    profile = [(0.0, -steps * rise - foot), ((steps - 1) * going, -steps * rise - foot)]
    around = [tone, tone]
    for k in range(steps - 1, 0, -1):
        profile += [(k * going, -k * rise), ((k - 1) * going, -k * rise)]
        around += [top or tone, tone]
    rings = [[place(u, v, d) for u, v in profile] for d in (0.0, wide)]
    return house.loft(rings, around, ends=tone)


def banded(house, x, z, wide, levels, cut=0.02, point=0.0):
    """An upright squared timber at (x, z) painted in bands: `levels` are (height, the colour from there up) from its foot,
    the last its top; with `point`, it is cut to one that much higher, for the rain to run off."""
    rings = [squared(x, y, z, wide, wide, cut) for y, _ in levels]
    faces = [(rings[0], levels[0][1])]
    for (_, tone), one, two in zip(levels, rings, rings[1:]):
        for i in range(8):
            j = (i + 1) % 8
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    tone = levels[-2][1]
    if point:
        tip = squared(x, levels[-1][0] + point, z, wide * 0.3, wide * 0.3, cut * 0.3)
        faces += [([rings[-1][i], rings[-1][(i + 1) % 8], tip[(i + 1) % 8], tip[i]], tone) for i in range(8)]
        faces.append((tip, tone))
    else:
        faces.append((rings[-1], tone))
    return house.solid(faces)


# --- What stands out of a wall ----------------------------------------------------------------------------------

def swell(house, place, u, low, high, wide, out, colour, sides=3, steps=3, slim=0.5, sunk=0.03, crease=50):
    """A pilaster that swells like the side of a cask: `wide` across and `out` from the wall at the middle of its height,
    drawn in to `slim` of that width at its head and its foot."""
    rings = []
    for k in range(steps + 1):
        s = k / steps
        full = math.sin(math.pi * (0.12 + 0.76 * s)) ** 0.8
        half = wide / 2 * (slim + (1 - slim) * full)
        deep = out * full
        rings.append([place(u - half * math.cos(math.pi * q / sides), low + (high - low) * s, (deep + sunk) * math.sin(math.pi * q / sides) - sunk)
                      for q in range(sides + 1)])
    return house.loft(rings, colour, crease)


def boxed(house, place, half, low, high, deep, pane, wall, frame, glass, bars=1, lid=None):
    """A window in a box of its own that stands `deep` out of a wall, from `low` to `high` and `half` to each side of the
    place's point: the windows of an upper floor that come forward through the roof under them. `pane` is the glass,
    (width, height, the height of its middle); it sits back in a frame of `frame` with `bars` uprights. With `lid`,
    (how far it stands out, its colour), a board lies on the box."""
    width, tall, middle = pane
    glazed = rect(-width / 2, middle - tall / 2, width / 2, middle + tall / 2)
    opening = Opening(glazed, [(0.1, 0.0, frame), (0.035, 0.03, frame), (0.0, -0.05, frame)], glass)
    front = place.moved(d=deep)
    faces = []
    house.surface(faces, front, [(low, -half, half), (high, -half, half)], [opening], wall, ())
    back = -0.03
    corners = [(-half, low), (half, low), (half, high), (-half, high)]
    faces.append(([place(u, v, back) for u, v in corners], wall))
    for (u0, v0), (u1, v1) in zip(corners, corners[1:] + corners[:1]):
        faces.append(([place(u0, v0, back), place(u1, v1, back), place(u1, v1, deep), place(u0, v0, deep)], wall))
    house.solid(faces)
    for k in range(1, bars + 1):
        u = -width / 2 + width * k / (bars + 1)
        house.bar(place(u, middle - tall / 2, deep - 0.05), place(u, middle + tall / 2, deep - 0.05), place.out, 0.06, 0.035, frame)
    if lid:
        reach, tone = lid
        house.box((-half - reach, high - 0.01, back), (half + reach, high + 0.07, deep + reach), tone, place)
    return house


def cased(house, place, width, tall, casing, frame, glass, bars=(1, 0), board=0.11, out=0.05, sill=None):
    """A window laid on a wall, its glass `width` by `tall` from the place's point up: the double windows of an old house, whose
    outer sashes lie level with the wall, in a casing of boards `board` wide that stand `out` from it. `bars` is how
    many uprights and how many rails cross it; `sill` (how far it stands out, its colour) puts a sill under it."""
    glazed = rect(-width / 2, 0.0, width / 2, tall)
    lines = [(board + 0.06, -0.03, casing), (board + 0.06, out, casing), (0.06, out, frame), (0.0, 0.015, frame)]
    loops = []
    for grow, depth, _ in lines:
        ring = [(u + (grow if u > 0 else -grow), v + (grow if v > 0 else -grow)) for u, v in glazed]
        loops.append([place(u, v, depth) for u, v in ring])
    faces = [(loops[0], casing), (loops[-1], glass)]
    for (_, _, tone), one, two in zip(lines, loops, loops[1:]):
        for i in range(4):
            j = (i + 1) % 4
            faces.append(([one[i], one[j], two[j], two[i]], tone))
    house.solid(faces)
    house.bars(place, -width / 2, 0.0, width / 2, tall, bars, 0.015, frame, wide=0.06, thick=0.035)
    if sill:
        reach, tone = sill
        house.sill(place, -width / 2 - board - 0.1, width / 2 + board + 0.1, -board - 0.04, reach, tone, thick=0.07, back=-0.02)
    return house


# --- One mesh, many places -----------------------------------------------------------------------------------------

def _stood(place, u, v, d):
    turn = Matrix((place.right, place.up, place.out)).transposed().to_4x4()
    turn.translation = place(u, v, d)
    frame = TO_MODEL.to_4x4()
    return frame @ turn @ frame.inverted()


def seat(node, place, u=0.0, v=0.0, d=0.0):
    """Moves a node that was drawn about the origin, on a place that faces the front, to the point (u, v, d) of `place`."""
    node.matrix_basis = _stood(place, u, v, d)
    return node


def stand(name, of, place, u=0.0, v=0.0, d=0.0):
    """Another node that draws the mesh of the node `of`, which was drawn about the origin on a place that faces the front,
    at the point (u, v, d) of `place` and turned to face out of it. The file then holds the mesh once."""
    return _link(bpy.data.objects.new(name, of.data), name, _stood(place, u, v, d), None)
