"""What the fjord village and the Lofoten shore are made with, on top of the House of kit/house: roofs of
shingles that run round a building and turn its corners, walls of upright boards and of shingles, crosses.

An outline is a list of (x, z) corners in the building's frame (see kit/house), walked either way round.
"""
import math

from mathutils import Vector

from ..house import chance, toned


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
    neighbours, each in one of `tones`. It is `back` through behind its face."""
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
    return house.loft([[place(u, v, d) for u, d in ring] for v in (v0, v1)], around, ends=groove)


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
    house.beam((x, y - 0.15, z), (x, y + high, z), wide, thick, colour, up=tuple(side.cross(Vector((0, 1, 0)))), soft=False)
    at = Vector((x, y + high * 0.68, z))
    house.beam(tuple(at - side * arm), tuple(at + side * arm), thick, wide, colour, soft=False)
    return house
