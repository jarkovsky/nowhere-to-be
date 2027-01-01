"""What the fjord village and the Lofoten shore are made with, on top of the House of kit/house: roofs of
shingles that run round a building and turn its corners, walls of upright boards, of lapped ones and of shingles,
windows set on a boarded wall, crosses, footings of field stones, roofs of turf.

An outline is a list of (x, z) corners in the building's frame (see kit/house), walked either way round.
"""
import math

from mathutils import Vector

from ..house import DARK, LAMP, PANES, Place, chance, rect, toned
from ..surface import BASE, SHADE, linear
from ..works.base import model_matrix


def turning(outline):
    """Twice the area of an outline: above 0 when it is walked from +X round to +Z."""
    return sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(outline, outline[1:] + outline[:1]))


def moved(outline, by):
    """The outline with every edge moved out by `by`, or by its own share of a list of them (edge i runs from corner i
    to the next), and the corners where the moved edges meet."""
    count = len(outline)
    each = list(by) if isinstance(by, (list, tuple)) else [by] * count
    turn = 1 if turning(outline) > 0 else -1
    lines = []
    for i in range(count):
        a, b = Vector(outline[i]), Vector(outline[(i + 1) % count])
        way = (b - a).normalized()
        lines.append((a + Vector((way.y, -way.x)) * (turn * each[i]), way))
    out = []
    for i in range(count):
        (p, d), (q, e) = lines[i - 1], lines[i]
        cross = d.x * e.y - d.y * e.x
        if abs(cross) < 1e-6:
            out.append(tuple(q))
        else:
            out.append(tuple(p + d * (((q.x - p.x) * e.y - (q.y - p.y) * e.x) / cross)))
    return out


def arc(centre, radius, start, end, steps):
    """Points round (x, z) `centre` from the angle `start` to `end`, in degrees from +X towards +Z."""
    out = []
    for k in range(steps + 1):
        a = math.radians(start + (end - start) * k / steps)
        out.append((centre[0] + math.cos(a) * radius, centre[1] + math.sin(a) * radius))
    return out


def rise(low, high, count, bell=0.0):
    """The courses of a roof from the height `low` at its eaves to `high`, `count` of them: (share of the way in, height).
    With `bell` it flares out towards its foot, by that share of its height."""
    return [(k / count, low + (high - low) * (k / count - bell * math.sin(math.pi * k / count))) for k in range(count + 1)]


def skirt(house, eaves, tops, courses, tones, pieces=1, step=0.05, thick=0.09, under=None, edge=None, salt=0, crease=None, flat=False):
    """A roof that leans in all round: from the corners `eaves` (x, z) up to the corners `tops`, one for each, laid in
    `courses` of (share of the way in, height) that each stand `step` out over the one below. A side has `pieces` tones
    to a course (a number, or one for each side). It is `thick` through, its underside following it up, or `flat`
    under its eaves: a spire, a cap. `edge` colours the eaves' edge. Corners are hips, or valleys where the outline
    turns in; where the tops are one point it is a pyramid."""
    count = len(eaves)
    each = pieces if isinstance(pieces, (list, tuple)) else [pieces] * count
    under = under or toned(tones[0], 0.6)

    def at(i, share, y):
        p = Vector(eaves[i % count]).lerp(Vector(tops[i % count]), share)
        return Vector((p.x, y, p.y))

    faces = []
    low, top = courses[0][1] - thick, courses[-1][1]
    for c, ((s0, y0), (s1, y1)) in enumerate(zip(courses, courses[1:])):
        lip = y0 + step
        for i in range(count):
            n = each[i]
            for p in range(n):
                shift = 0.3 if c % 2 else -0.2
                a, b = [0.0 if q == 0 else 1.0 if q == n else (q + shift) / n for q in (p, p + 1)]
                tone = tones[int(chance(i * 3 + p, c, salt) * len(tones))]
                foot, lower, upper = ([at(i, s, y).lerp(at(i + 1, s, y), t) for t in (a, b)]
                                      for s, y in ((s0, y0 if c else low), (s0, lip), (s1, y1)))
                faces.append(([foot[0], foot[1], lower[1], lower[0]], tone if c else edge or tone))
                faces.append(([lower[0], lower[1], upper[1], upper[0]], tone))
    if flat:
        faces.append(([at(i, 0, low) for i in range(count)], under))
        faces.append(([at(i, 1, top) for i in range(count)], tones[0]))
    else:
        for i in range(count):
            faces.append(([at(i, 0, low), at(i + 1, 0, low), at(i + 1, 1, top - thick), at(i, 1, top - thick)], under))
            faces.append(([at(i, 1, top - thick), at(i + 1, 1, top - thick), at(i + 1, 1, top), at(i, 1, top)], under))
    return house.solid(faces, crease)


def planks(house, place, u0, u1, v0, v1, tones, wide=0.45, proud=0.028, back=0.07, groove=None, salt=0):
    """A wall of upright boards on `place` from `u0` to `u1` and `v0` up to `v1`, every other one standing `proud` of its
    neighbours, each in one of `tones`. It is `back` through behind its face. `v1` can be a function of how far
    along the wall, for the boards up a gable, whose tops are cut to the roof."""
    top = v1 if callable(v1) else (lambda u: v1)
    count = max(1, round((u1 - u0) / wide))
    groove = groove or toned(tones[0], 0.6)
    ring, around = [(u0, -back)], [tones[0]]
    for k in range(count):
        a, b = u0 + (u1 - u0) * k / count, u0 + (u1 - u0) * (k + 1) / count
        d = proud if k % 2 else 0.0
        tone = tones[int(chance(k, salt, 3.1) * len(tones))]
        ring += [(a, d), (b, d)]
        # The side of the board that stands proud, then the face of the next.
        around += [tone, groove]
    ring.append((u1, -back))
    around[-1] = tones[0]
    around.append(tones[0])
    return house.loft([[place(u, v0, d) for u, d in ring], [place(u, top(u), d) for u, d in ring]], around, ends=groove)


def clad(house, place, half, heights, tones, proud=0.06, lip=0.012, back=0.03, pieces=1, salt=0, middle=0.0):
    """Shingles up a wall in courses, each standing out at its foot over the one below. `half(v)` is how far the wall reaches
    to each side of `middle` at the height `v`, and `heights` are where the courses meet, from the bottom up."""
    for k, (v0, v1) in enumerate(zip(heights, heights[1:])):
        for p in range(pieces):
            a, b = [-1 + 2 * (0.0 if q == 0 else 1.0 if q == pieces else (q + (0.25 if k % 2 else -0.2)) / pieces) for q in (p, p + 1)]
            tone = tones[int(chance(k, p, salt) * len(tones))]
            rings = [[place(middle + half(v0) * a, v0, d), place(middle + half(v0) * b, v0, d),
                      place(middle + half(v1) * b, v1, e), place(middle + half(v1) * a, v1, e)]
                     for d, e in ((-back, -back), (proud, lip))]
            house.loft(rings, tone)
    return house


def cross(house, foot, high, arm, colour, across=(1, 0, 0), thick=0.07, wide=0.1):
    """A cross standing `high` over `foot`, its arms `arm` to each side along `across`."""
    x, y, z = foot
    side = Vector(across).normalized()
    house.beam((x, y - 0.15, z), (x, y + high, z), wide, thick, colour, up=tuple(side.cross(Vector((0, 1, 0)))))
    at = Vector((x, y + high * 0.68, z))
    # A little thinner than the upright, so that no face of one lies in a face of the other.
    house.beam(tuple(at - side * arm), tuple(at + side * arm), thick - 0.016, wide, colour)
    return house


def lapped(house, place, u0, u1, heights, tones, proud=0.055, lip=0.02, back=0.02, salt=0):
    """Boards laid along a wall from `u0` to `u1`, each lapping over the one below it and standing out at its foot, as one
    solid. `heights` are where they meet, from the bottom up; each is in one of `tones`, and darker underneath. `u0` and
    `u1` can each be a function of the height, for an end that is not upright: the boards up a gable, under its roof."""
    left = u0 if callable(u0) else (lambda v: u0)
    right = u1 if callable(u1) else (lambda v: u1)
    faces = []
    profile = [(heights[0], -back)]
    for k, (v0, v1) in enumerate(zip(heights, heights[1:])):
        tone = tones[int(chance(k, salt) * len(tones))]
        faces.append(([place(left(v0), v0, proud), place(right(v0), v0, proud), place(right(v1), v1, lip), place(left(v1), v1, lip)], tone))
        low = lip if k else -back
        faces.append(([place(left(v0), v0, low), place(right(v0), v0, low), place(right(v0), v0, proud), place(left(v0), v0, proud)],
                      toned(tone, 0.72)))
        profile += [(v0, proud), (v1, lip)]
    top = heights[-1]
    profile.append((top, -back))
    faces.append(([place(left(top), top, lip), place(right(top), top, lip), place(right(top), top, -back), place(left(top), top, -back)], tones[0]))
    faces.append(([place(left(heights[0]), heights[0], -back), place(right(heights[0]), heights[0], -back), place(right(top), top, -back),
                   place(left(top), top, -back)], tones[0]))
    for end in (left, right):
        faces.append(([place(end(v), v, d) for v, d in profile], tones[0]))
    return house.solid(faces)


def lapped_round(house, outline, heights, tones, proud=0.055, lip=0.02, back=0.02, salt=0, closed=True):
    """Lapped boards all round a building whose corners are square, as one solid: the boards of two walls meet in a
    mitre at each corner, where a corner board covers them. `outline` is its walls' feet, `heights` where the boards
    meet from the bottom up; see lapped. A wall's boards are numbered with it, so no two walls are toned alike. If not
    `closed`, there is no wall from the outline's last corner back to its first, and the boards end square at both:
    the walls of a lean-to against a house."""
    walk = outline if turning(outline) < 0 else outline[::-1]
    count = len(walk)
    sides = count if closed else count - 1
    faces = []
    low, top = heights[0], heights[-1]
    profile = [(low, -back)]
    for v0, v1 in zip(heights, heights[1:]):
        profile += [(v0, proud), (v1, lip)]
    profile.append((top, -back))
    for i in range(sides):
        (x0, z0), (x1, z1) = walk[i], walk[(i + 1) % count]
        long = math.hypot(x1 - x0, z1 - z0)
        place = Place((x0, 0, z0), (x1 - x0, 0, z1 - z0))
        # A mitred end goes as far past the wall's end as the board stands out of it; a square one stops at it.
        before, after = (0 if not closed and i == 0 else 1), (0 if not closed and i == sides - 1 else 1)

        def strip(v0, d0, v1, d1):
            return [place(-d0 * before, v0, d0), place(long + d0 * after, v0, d0), place(long + d1 * after, v1, d1), place(-d1 * before, v1, d1)]

        for k, (v0, v1) in enumerate(zip(heights, heights[1:])):
            tone = tones[int(chance(k, salt + i * 7) * len(tones))]
            faces.append((strip(v0, proud, v1, lip), tone))
            faces.append((strip(v0, lip if k else -back, v0, proud), toned(tone, 0.72)))
        faces.append((strip(top, lip, top, -back), tones[0]))
        faces.append((strip(low, -back, top, -back), tones[0]))
        for square, u in ((not before, 0), (not after, long)):
            if square:
                faces.append(([place(u, v, d) for v, d in profile], tones[0]))
    return house.solid(faces)


def board(house, place, low, high, tone, proud=0.055, lip=0.02, back=0.02):
    """One lapped board whose ends need not be square, as up a gable: `low` and `high` are (from, to, height) along its
    foot and its top."""
    (a0, b0, v0), (a1, b1, v1) = low, high
    rings = [[place(a0, v0, d), place(b0, v0, d), place(b1, v1, e), place(a1, v1, e)] for d, e in ((-back, -back), (proud, lip))]
    return house.loft(rings, [toned(tone, 0.72), tone, tone, tone], ends=tone)


def sash(house, place, u, v, width, height, glass, frame, bars=(1, 2), casing=0.09, out=0.12, deep=0.065, lead=0.04, leads=None):
    """A window set on a boarded wall, whose boards go on behind it: glass `width` by `height` with its middle at (u, v),
    `deep` out of the wall, in a casing of boards `casing` wide that stand `out` of it, under glazing bars (upright,
    level) in the colour `leads`, or the casing's. A door is one without bars."""
    w, h = width / 2, height / 2
    inner = rect(u - w, v - h, u + w, v + h)
    outer = rect(u - w - casing, v - h - casing, u + w + casing, v + h + casing)
    # Its back is a little way into the wall, not in the wall's face.
    faces = [([place(*at, deep) for at in inner], glass), ([place(*at, -0.015) for at in outer], frame)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([place(*outer[i], out), place(*outer[j], out), place(*inner[j], out), place(*inner[i], out)], frame))
        faces.append(([place(*outer[i], -0.015), place(*outer[j], -0.015), place(*outer[j], out), place(*outer[i], out)], frame))
        faces.append(([place(*inner[i], deep), place(*inner[j], deep), place(*inner[j], out), place(*inner[i], out)], toned(frame, 0.86)))
    house.solid(faces)
    house.bars(place, u - w, v - h, u + w, v + h, bars, deep, leads or frame, wide=lead, thick=0.03)
    return house


def stone(house, place, u0, u1, v0, v1, tone, out=0.08, back=0.14, salt=0):
    """One field stone in the foot of a wall: a soft lump between two corners on `place`, leaning in a little towards a
    face that stands `out` of it, more at one corner than at the next."""
    lean = min(0.04, 0.16 * min(u1 - u0, v1 - v0))
    front = []
    for i, (u, v) in enumerate(rect(u0, v0, u1, v1)):
        su, sv = (1 if i in (0, 3) else -1), (1 if i < 2 else -1)
        front.append(place(u + su * lean * (0.4 + chance(salt, i, 1)), v + sv * lean * (0.4 + chance(salt, i, 2)), out * (0.6 + 0.7 * chance(salt, i, 3))))
    return house.loft([[place(u, v, -back) for u, v in rect(u0, v0, u1, v1)], front], tone, crease=180)


def fieldstones(house, place, u0, u1, top, bands, tones, size=0.55, out=0.08, back=0.14, joint=0.007, salt=0, pairs=0.5, clear=(),
                laid=None):
    """A footing of field stones laid dry along the foot of a wall drawn on `place`, from `u0` to `u1` and down from
    `top`: each of `bands` is how high one course is, from the top one down, and the stones grow with the course they are
    in. The top course mixes stones as high as itself with two smaller ones, one on the other (`pairs` is how often).
    Every stone has its own size and tone, and one in six stands proud of the rest. They want something dark behind
    them, which is what shows in the joints. None is laid within any of `clear`, each (x, z, how far round it): where
    a step stands against the wall. `laid`, a list, is given where each stone lies: (its course, from, to) along the wall."""
    high = top
    for course, band in enumerate(bands):
        length = size * (1 + 0.6 * course)
        at, k = u0, 0
        while at < u1 - 1e-6:
            wide = length * (0.5 + 1.1 * chance(k, salt, course) ** 1.5)
            if u1 - at - wide < length * 0.5:
                wide = u1 - at
            middle = place(at + wide / 2, 0, 0)
            split = [0.0, 1.0]
            if not course and wide < length * 1.1 and chance(k, salt, 7) < pairs:
                split = [0.0, 0.36 + 0.28 * chance(k, salt, 8), 1.0]
            if any(math.hypot(middle.x - x, middle.z - z) < reach for x, z, reach in clear):
                split = []
            for part, (a, b) in enumerate(zip(split, split[1:])):
                mark = k * 3 + part + course * 101 + salt * 977
                tone = tones[int(chance(mark, 4) * len(tones))]
                proud = 1.9 if chance(mark, 5) < 0.17 else 1.0
                # No two tops or feet are at one height, and the top one stops short of what stands on it.
                foot = high - band * (1 - a) + (joint if a else -0.05 * chance(mark, 6))
                head = high - band * (1 - b) - joint - (0.03 * chance(mark, 9) if b == 1.0 else 0)
                stone(house, place, at + joint, at + wide - joint, foot, head, tone, out * proud, back, mark)
            if laid is not None and split:
                laid.append((course, at, at + wide))
            at += wide
            k += 1
        high -= band
    return house


def stone_foot(house, outline, top, bands, tones, salt=0, out=0.08, laid=None, **how):
    """Field stones all round the foot of an `outline`: see fieldstones. `bands` can be a function of the number of the
    wall (counted along the outline walked with the building on the right), for a foot that shows more on one side
    than on another. The stones of two walls meet round a corner that juts out. `laid`, a list, is given how each wall
    was laid, for foot_far: (its Place, its length, how far its stones go past each end, its courses, its stones)."""
    walk = outline if turning(outline) < 0 else outline[::-1]
    count = len(walk)
    ways = [(Vector(walk[(i + 1) % count]) - Vector(walk[i])).normalized() for i in range(count)]
    # How far a wall's stones go on past each of its ends: out round a corner, and short of one that turns in.
    past = [-max(-1.0, min(1.0, ways[i - 1].x * ways[i].y - ways[i - 1].y * ways[i].x)) * out * 0.8 for i in range(count)]
    for i in range(count):
        (x0, z0), (x1, z1) = walk[i], walk[(i + 1) % count]
        long = math.hypot(x1 - x0, z1 - z0)
        place = Place((x0, 0, z0), (x1 - x0, 0, z1 - z0))
        courses, stones = bands(i) if callable(bands) else bands, []
        fieldstones(house, place, -past[i], long + past[(i + 1) % count], top, courses, tones, salt=salt + i * 13, out=out, laid=stones, **how)
        if laid is not None:
            laid.append((place, long, (past[i], past[(i + 1) % count]), courses, stones))
    return house


def turfed(house, across, along, eave, ridge, turf, trim, axis='x', courses=4, pieces=4, hooks=4, teeth=13, crossed=True, x=0.0, z=0.0, salt=3,
           bark='#cfc5ad', earth='#4a3d2e', under='#7d6a52', log='#75644f', grass='#8ba558'):
    """A roof of turf over walls `across` wide under the ridge and `along` long: boards, the birch bark on them showing
    pale at their edge, and turf on that in `courses`; the boards up the gables that keep the turf in, which cross over
    the ridge if `crossed`; a log along each eave that keeps it from sliding off, lying in `hooks` of wood; and the long
    grass along the ridge against the sky, in `teeth` tufts. Returns the turf's roof (see gable_roof)."""
    house.gable_roof(across, along, eave - 0.02, ridge - 0.02, [bark], 1, x=x, z=z, axis=axis, over=0.5, ends=0.3, pieces=1, thick=0.045, step=0,
                     under=under, edge=bark)
    roof = house.gable_roof(across, along, eave, ridge, turf, courses, x=x, z=z, axis=axis, over=0.36, ends=0.3, pieces=pieces, thick=0.27,
                            step=0.012, under=under, edge=earth, salt=salt)
    house.barge(roof, trim, high=0.31, thick=0.045, up=0.05, foot=0.17)
    if crossed:
        for at, way in ((roof['start'], -1), (roof['end'], 1)):
            peak = at + roof['along'] * way * 0.0125
            peak.y += roof['top'] - 0.14
            for down in roof['down']:
                house.beam(tuple(peak), tuple(peak - down * 0.5), 0.045, 0.2, trim, soft=False)
    for down in roof['down']:
        out = roof['along'].cross(down)
        out = -out if out.y < 0 else out
        foot = roof['start'] + down * (roof['reach'] + 0.065) + out * 0.113
        house.pipe([foot + roof['along'] * 0.06, foot + roof['along'] * (roof['length'] - 0.06)], 0.085, log, sides=6)
        for k in range(hooks):
            hook = roof['start'] + roof['along'] * (roof['length'] * (k + 0.5) / hooks) + down * (roof['reach'] + 0.14)
            house.beam(tuple(hook - out * 0.02), tuple(hook + out * 0.2), 0.06, 0.05, toned(log, 0.8), up=tuple(down))
    top = Place(roof['start'] + roof['along'] * 0.04 + Vector((0, roof['top'] - 0.07, 0)), roof['along'])
    long = roof['length'] - 0.08
    blades = [(0, 0), (long, 0)]
    for k in range(teeth + 1):
        u = long * (1 - k / teeth)
        blades.append((u, 0.07 + 0.05 * chance(k, 1)))
        if k < teeth:
            blades.append((u - long * (0.35 + 0.3 * chance(k, 2)) / teeth, 0.17 + 0.17 * chance(k, 3)))
    house.plate(top, blades, -0.07, 0.07, grass, crease=50)
    return roof


def stockfish(house, at, long, tone, across=(1, 0, 0)):
    """A stockfish hung by its tail from `at`, `long` down: split and dried flat, narrow at the tail and widest two
    thirds of the way down, its flat sides along `across`."""
    side = Vector(across).normalized()
    face = side.cross(Vector((0, 1, 0)))
    top = Vector(at)
    rings = [[top + Vector((0, -long * share, 0)) + side * (a * wide) + face * (b * thick) for a, b in ((-1, 0), (0, -1), (1, 0), (0, 1))]
             for share, wide, thick in ((0.0, 0.018, 0.012), (0.66, 0.075, 0.03), (1.0, 0.045, 0.02))]
    return house.loft(rings, tone, 180)


# --- For the shape a building is drawn with from far off ---------------------------------------------------------------

def blend(tones):
    """The colour midway between `tones`: what a wall of boards or a roof of shingles in those tones is from far off."""
    parts = [[int(tone[k:k + 2], 16) for k in (1, 3, 5)] for tone in tones]
    return '#' + ''.join('%02x' % round(sum(part[k] for part in parts) / len(parts)) for k in range(3))


def banded(house, outline, heights, tones, top=None, under=None):
    """A solid round `outline` (x, z) in bands, one over another: from each of `heights` up to the next in one of `tones`,
    each a colour or a function of the wall's number (wall i runs from corner i to the next) for a band that is not the
    same all round. Closed over in `top` and below in `under`. The rows of corners between the bands are also where
    the shade can change: under an eave, at a foot."""
    count = len(outline)

    def at(i, y):
        x, z = outline[i % count]
        return Vector((x, y, z))

    def of(tone, i):
        return tone(i) if callable(tone) else tone

    faces = []
    for tone, low, high in zip(tones, heights, heights[1:]):
        for i in range(count):
            faces.append(([at(i, low), at(i + 1, low), at(i + 1, high), at(i, high)], of(tone, i)))
    faces.append(([at(i, heights[0]) for i in range(count)], under or of(tones[0], 0)))
    faces.append(([at(i, heights[-1]) for i in range(count)], top or of(tones[-1], 0)))
    return house.solid(faces)


def pane(house, place, u0, v0, u1, v1, glass, frame, out=0.03, back=0.0):
    """A pane of glass set on a door or a board drawn on `place`, from `back` out of it to `out`: only its face is
    glass, its edges and its back being the `frame`'s, so that no glass looks into the wall behind it."""
    low = rect(u0, v0, u1, v1)
    faces = [([place(u, v, out) for u, v in low], glass), ([place(u, v, back) for u, v in low], frame)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(([place(*low[i], back), place(*low[j], back), place(*low[j], out), place(*low[i], out)], frame))
    return house.solid(faces)


def lantern(house, place, u, v, metal='#3a3632'):
    """A lantern on a bracket, as the kit's lamp, but with a back of iron to the wall and wider than it is deep. Its
    pane away from the wall is then its largest, and that is the way the game takes a lantern to face when it sets
    the glass on a far shape: one glazed all round can be taken to face the wall it hangs on, and is refused."""
    house.box((u - 0.03, v + 0.05, -0.03), (u + 0.03, v + 0.1, 0.2), metal, place, soft=True)
    house.loft([[place(u + a * s, v + h, 0.2 + b * s) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                for s, h in ((0.13, 0.02), (0.05, 0.12))], metal)
    house.loft([[place(u + a * s * 1.15, v + h, 0.2 + b * s * 0.75) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                for s, h in ((0.06, -0.2), (0.09, 0.025))], [metal, LAMP, LAMP, LAMP], ends=metal)


def foot_far(house, laid, top, low, core, tone, out=0.08, least=0.4):
    """The far shape of a footing that stone_foot laid (its `laid`), down to `low`: one solid round the building with a
    surface for every stone of a course that is `least` high or more, since each of those has a tone of its own that is
    seen from far off, one for each lower course of a wall, and the dark `core` below the stones."""
    faces, tops, feet = [], [], []
    for place, long, past, courses, stones in laid:
        a, b = -past[0] / 0.8, long + past[1] / 0.8
        high = top
        for course, band in enumerate(courses):
            cuts = [a, b]
            if band >= least:
                cuts += [u for one, u0, u1 in stones if one == course for u in (u0, u1) if a + 0.15 < u < b - 0.15]
            cuts = sorted(cuts)
            cuts = [u for k, u in enumerate(cuts) if not k or u - cuts[k - 1] > 0.05]
            # A course that stands in the ground is lit otherwise below it than above: a row of surfaces for each.
            rows = [high - band, high]
            if band >= least and high - band < -0.1 and high > 0.1:
                rows.insert(1, 0.0)
            for v0, v1 in zip(rows, rows[1:]):
                for u0, u1 in zip(cuts, cuts[1:]):
                    faces.append(([place(u0, v0, out), place(u1, v0, out), place(u1, v1, out), place(u0, v1, out)], tone))
            high -= band
        faces.append(([place(a, low, out), place(b, low, out), place(b, high, out), place(a, high, out)], core))
        tops.append(place(a, top, out))
        feet.append(place(a, low, out))
    faces += [(tops, tone), (feet, core)]
    return house.solid(faces)


def far_node(house, name, **how):
    """The node of a far shape, as house.node gives it, with every surface of it (a face as it was drawn, before it was
    cut into triangles) numbered for seen_as."""
    layer = house.shape.faces.layers.int.new('surface')
    for number, face in enumerate(house.shape.faces):
        face[layer] = number + 1
    return house.node(name, **how)


def seen_as(nodes, among, reach=1.0, proud=0.3, painted=(), hollow=0.6, fine=0.35, near=23, tell=6):
    """Gives each surface of the far shape `nodes` (made with far_node) the colour and the shade that the building
    `among` shows there: what is seen of it looking square on to the surface, from `proud` before it to `reach` behind
    it, glass left out (the game sets a building's glass on its far shape). What stands further before a wall than
    `proud`, a porch or a rail, is the far shape's to have as a part of its own, and what another part of the far shape
    hides is not counted. Where nothing of the building is behind a surface, under an open porch, it keeps the colour
    it was drawn in, in the shade `hollow`.

    A surface comes out as light as suits the most of the patches `fine` across that the building shows there: those
    within `near` of 255 of it, so that the joints of a footing do not count and no stone of it is far off. Where the
    patches are too far apart for one colour to stand for them all, the far shape needs a surface of its own for each:
    a door, a footing, the dark under an eave. The `tell` worst of those are printed, in the frame the script draws in.

    The nodes `painted` keep the colour they were drawn in, which is the game's to paint, and take the shade alone."""
    from mathutils.bvhtree import BVHTree

    def gathered(these):
        points, rounds = [], []
        for node in these:
            matrix, mesh = model_matrix(node), node.data
            first = len(points)
            points.extend(matrix @ vert.co for vert in mesh.vertices)
            rounds.extend(tuple(first + index for index in face.vertices) for face in mesh.polygons)
        return BVHTree.FromPolygons(points, rounds)

    bases, opens, clear = [], [], []
    glass = [linear(colour) for colour in (*PANES, DARK, LAMP)]
    for node in among:
        mesh = node.data
        base, shade = mesh.color_attributes[BASE].data, mesh.attributes[SHADE].data
        for face in mesh.polygons:
            colour = Vector(base[face.loop_start].color[:3])
            bases.append(colour)
            opens.append(sum(shade[i].value for i in face.loop_indices) / face.loop_total)
            clear.append(any((colour - Vector(pane)).length < 0.004 for pane in glass))
    tree, veil = gathered(among), gathered(nodes)

    def light(colour):
        return 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]

    def screen(value):
        """How light the screen shows it, of 255."""
        return 255 * (value * 12.92 if value <= 0.0031308 else 1.055 * value ** (1 / 2.4) - 0.055)

    def unscreen(value):
        value /= 255
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4

    spreads = []
    for node in nodes:
        matrix, mesh = model_matrix(node), node.data
        turn = matrix.to_3x3()
        base = mesh.color_attributes[BASE].data
        values = [1.0] * len(mesh.loops)
        mesh.attributes[SHADE].data.foreach_get('value', values)
        numbers = mesh.attributes['surface'].data
        surfaces = {}
        for face in mesh.polygons:
            surfaces.setdefault(numbers[face.index].value, []).append(face)
        for faces in surfaces.values():
            across = (turn @ faces[0].normal).normalized().orthogonal().normalized()
            along = (turn @ faces[0].normal).normalized().cross(across)
            patches, seen, count, middle = {}, [], 0, Vector((0, 0, 0))
            for face in faces:
                normal = (turn @ face.normal).normalized()
                a, b, c = (matrix @ mesh.vertices[i].co for i in face.vertices)
                each = min(600, max(8, int(face.area * 90)))
                for k in range(each):
                    # Spread evenly over the triangle, the same every time.
                    u, v = (k + 0.5) / each, (k * 0.6180339887 + 0.31) % 1.0
                    root = math.sqrt(u)
                    spot = a * (1 - root) + b * (root * (1 - v)) + c * (root * v)
                    eye = spot + normal * proud
                    # Not what another part of the far shape stands before, nor what is inside one.
                    if veil.ray_cast(eye, -normal, proud - 0.004)[0] is not None:
                        continue
                    out = veil.ray_cast(eye, normal, 4.0)
                    if out[0] is not None and out[1].dot(normal) > 0:
                        continue
                    hit = tree.ray_cast(eye, -normal, proud + reach)
                    if hit[0] is not None and clear[hit[2]]:
                        continue
                    # Where nothing of the building is behind it, it is a hollow: the colour it was drawn in, in shade.
                    tone, open_ = (bases[hit[2]], opens[hit[2]]) if hit[0] is not None else (Vector(base[face.loop_start].color[:3]), hollow)
                    patch = patches.setdefault((math.floor(spot.dot(across) / fine), math.floor(spot.dot(along) / fine)), [0.0, 0])
                    shown = screen(light(tone) * open_)
                    patch[0] += shown
                    patch[1] += 1
                    seen.append((shown, tone))
                    middle += spot
                    count += 1
            if not count:
                continue
            middle = middle / count
            full = max(patch[1] for patch in patches.values())
            lit = [(patch[0] / patch[1], patch[1]) for patch in patches.values() if patch[1] >= max(3, full * 0.4)]
            lit = lit or [(sum(patch[0] for patch in patches.values()) / count, count)]
            # As light as suits the most patches: those no more than `near` of 255 from it, which the eye takes for it.
            lit.sort()
            best, most, fit = lit[0][0], 0, 0
            for k, (low, _) in enumerate(lit):
                those = [one for one in lit[k:] if one[0] - low <= 2 * near]
                within = sum(samples for _, samples in those)
                if within >= most:
                    best, most, fit = (low + those[-1][0]) / 2, within, len(those)
            spreads.append((len(lit) - fit, node.name, middle, (turn @ faces[0].normal).normalized(), lit[0][0], lit[-1][0], len(lit)))
            # Its colour is that of what is about as light as it: not the white of a picture on a blue sign.
            alike = [tone for shown, tone in seen if abs(shown - best) <= 2 * near] or [tone for _, tone in seen]
            plain = sum(alike, Vector((0, 0, 0))) / len(alike)
            own = plain if node not in painted else Vector(base[faces[0].loop_start].color[:3])
            value = min(1.0, unscreen(best) / max(light(own), 1e-6))
            for face in faces:
                for i in face.loop_indices:
                    values[i] = value
                    if node not in painted:
                        base[i].color = (*plain, 1.0)
        mesh.attributes[SHADE].data.foreach_set('value', [round(min(max(v, 0.0), 1.0) * 255) / 255 for v in values])
        mesh.attributes.remove(mesh.attributes['surface'])
    for off, name, at, facing, low, high, patches in sorted(spreads, key=lambda one: -one[0])[:tell]:
        if off > 1:
            print('NOTE %d of the %d patches of a surface of %s are another colour than it (they go from %d to %d of 255): '
                  'at x %.1f, y %.1f, z %.1f, facing %.1f, %.1f, %.1f' % (off, patches, name, low, high, -at.x, at.z, at.y, -facing.x, facing.z, facing.y))
