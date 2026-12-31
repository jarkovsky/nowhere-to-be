"""What the fjord village and the Lofoten shore are made with, on top of the House of kit/house: roofs of
shingles that run round a building and turn its corners, walls of upright boards, of lapped ones and of shingles,
windows set on a boarded wall, crosses, footings of field stones, roofs of turf.

An outline is a list of (x, z) corners in the building's frame (see kit/house), walked either way round.
"""
import math

from mathutils import Vector

from ..house import Place, chance, rect, toned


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


def fieldstones(house, place, u0, u1, top, bands, tones, size=0.55, out=0.08, back=0.14, joint=0.007, salt=0, pairs=0.5, clear=()):
    """A footing of field stones laid dry along the foot of a wall drawn on `place`, from `u0` to `u1` and down from
    `top`: each of `bands` is how high one course is, from the top one down, and the stones grow with the course they are
    in. The top course mixes stones as high as itself with two smaller ones, one on the other (`pairs` is how often).
    Every stone has its own size and tone, and one in six stands proud of the rest. They want something dark behind
    them, which is what shows in the joints. None is laid within any of `clear`, each (x, z, how far round it): where
    a step stands against the wall."""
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
            at += wide
            k += 1
        high -= band
    return house


def stone_foot(house, outline, top, bands, tones, salt=0, out=0.08, **how):
    """Field stones all round the foot of an `outline`: see fieldstones. `bands` can be a function of the number of the
    wall (counted along the outline walked with the building on the right), for a foot that shows more on one side
    than on another. The stones of two walls meet round a corner that juts out."""
    walk = outline if turning(outline) < 0 else outline[::-1]
    count = len(walk)
    ways = [(Vector(walk[(i + 1) % count]) - Vector(walk[i])).normalized() for i in range(count)]
    # How far a wall's stones go on past each of its ends: out round a corner, and short of one that turns in.
    past = [-max(-1.0, min(1.0, ways[i - 1].x * ways[i].y - ways[i - 1].y * ways[i].x)) * out * 0.8 for i in range(count)]
    for i in range(count):
        (x0, z0), (x1, z1) = walk[i], walk[(i + 1) % count]
        long = math.hypot(x1 - x0, z1 - z0)
        place = Place((x0, 0, z0), (x1 - x0, 0, z1 - z0))
        fieldstones(house, place, -past[i], long + past[(i + 1) % count], top, bands(i) if callable(bands) else bands, tones, salt=salt + i * 13,
                    out=out, **how)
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
