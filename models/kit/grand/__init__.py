"""What the bigger buildings are made with, on top of the House of kit/house: walls round any outline,
mouldings that run along them, roofs that turn the corners of a building, towers and their domes.

An outline is a list of (x, z) corners in the building's frame, walked with the building on the left hand
as seen on a map with its front down the page: along the front from left to right, then away up its
right side. Every wall then has its Place, `right` along it, as those of walls() have.
"""
import math

from mathutils import Vector

from ..house import Opening, Place, chance, grown, toned


def edges_of(outline, closed=True):
    """The Place at the start of every wall of an outline, and how long the wall is."""
    out = []
    count = len(outline)
    for i in range(count if closed else count - 1):
        (x0, z0), (x1, z1) = outline[i], outline[(i + 1) % count]
        out.append((Place((x0, 0, z0), (x1 - x0, 0, z1 - z0)), math.hypot(x1 - x0, z1 - z0)))
    return out


def block(house, outline, base, top, colour, openings=None, levels=(), roof=None):
    """Walls round `outline` from `base` to `top`, closed over and under. `openings` lists the Openings of a wall by its
    number, measured along it from its start."""
    openings = openings or {}
    faces = []
    for i, (place, length) in enumerate(edges_of(outline)):
        house.surface(faces, place, [(base, 0, length), (top, 0, length)], openings.get(i, []), colour, levels)
    faces.append(([Vector((x, base, z)) for x, z in outline], colour))
    faces.append(([Vector((x, top, z)) for x, z in outline], roof or colour))
    return house.solid(faces)


def offset(outline, by, closed=True):
    """The outline moved out by `by`, corners mitred."""
    out = []
    count = len(outline)
    for i in range(count):
        here = Vector(outline[i])
        ways = []
        if closed or i > 0:
            ways.append((here - Vector(outline[i - 1])).normalized())
        if closed or i + 1 < count:
            ways.append((Vector(outline[(i + 1) % count]) - here).normalized())
        normals = [Vector((-d.y, d.x)) for d in ways]
        if len(normals) == 1:
            out.append(tuple(here + normals[0] * by))
        else:
            out.append(tuple(here + (normals[0] + normals[1]) * (by / max(1 + normals[0].dot(normals[1]), 0.2))))
    return out


def moulding(house, outline, profile, colour, closed=False, crease=None):
    """A moulding along the walls of `outline`: its `profile` a ring of (out, height), swept round the corners."""
    lines = [offset(outline, d, closed) for d, _ in profile]
    rings = [[Vector((line[i][0], h, line[i][1])) for line, (_, h) in zip(lines, profile)] for i in range(len(outline))]
    if not closed:
        return house.loft(rings, colour, crease)
    faces = []
    count = len(profile)
    for one, two in zip(rings, rings[1:] + rings[:1]):
        for i in range(count):
            j = (i + 1) % count
            faces.append(([one[i], one[j], two[j], two[i]], colour))
    return house.solid(faces, crease)


def sweep_roof(house, stations, courses, tones, pieces, under, step=0.05, salt=0):
    """A roof over a range of a building that turns its corners. `stations` are the places it is cut at along the way, each a
    pair of points (x, z), the eaves on one side and on the other; `courses` are (share of the way in from the eaves to the
    ridge, height) from the eaves up, a line of tiles from each to the next. `pieces` is how many tones each course
    has between two stations."""
    faces = []

    def at(k, side, share, y):
        a, b = Vector(stations[k][side]), Vector(stations[k][1 - side])
        p = a + (b - a) * (share / 2)
        return Vector((p.x, y, p.y))

    last = len(stations) - 1
    ends = {0: [], last: []}
    for side in (0, 1):
        chain = {0: [], last: []}
        for c, ((s0, y0), (s1, y1)) in enumerate(zip(courses, courses[1:])):
            # Each course stands out over the one under it: a lip along its lower edge.
            lip = y0 + step
            for k in range(last):
                n = pieces[k]
                for p in range(n):
                    shift = (0.3 if c % 2 else -0.2)
                    a, b = [0.0 if q == 0 else 1.0 if q == n else (q + shift) / n for q in (p, p + 1)]
                    tone = tones[int(chance(k * 3 + p, c, side + salt) * len(tones))]
                    low = [at(k, side, s0, lip).lerp(at(k + 1, side, s0, lip), t) for t in (a, b)]
                    high = [at(k, side, s1, y1).lerp(at(k + 1, side, s1, y1), t) for t in (a, b)]
                    faces.append(([low[0], low[1], high[1], high[0]], tone))
                    foot = [at(k, side, s0, y0).lerp(at(k + 1, side, s0, y0), t) for t in (a, b)]
                    faces.append(([foot[0], foot[1], low[1], low[0]], tone))
            for k in chain:
                chain[k] += [at(k, side, s0, y0), at(k, side, s0, lip), at(k, side, s1, y1)]
        for k in chain:
            ends[k].append(chain[k])
    for k in range(last):
        a, b = (at(k, 0, 0, courses[0][1]), at(k, 1, 0, courses[0][1]))
        c, d = (at(k + 1, 1, 0, courses[0][1]), at(k + 1, 0, 0, courses[0][1]))
        faces.append(([a, b, c, d], under))
    for k, (one, two) in ends.items():
        faces.append((one + two[::-1][1:], toned(tones[0], 0.7)))
    return house.solid(faces)


def spire(house, centre, profile, colour, crease=35, turn=0.0):
    """A dome or a spire on a square tower: `profile` lists (half its width, how much of each corner is cut off, height) from the
    foot up, so that it can start square and end with eight sides."""
    x, y, z = centre
    rings = []
    for half, cut, h in profile:
        cut = min(cut, half * 0.999)
        points = []
        for q in range(4):
            a = math.pi / 2 * q + turn
            c, s = round(math.cos(a), 9), round(math.sin(a), 9)
            for u, v in ((half, -(half - cut)), (half, half - cut)):
                points.append(Vector((x + u * c - v * s, y + h, z + u * s + v * c)))
        rings.append(points)
    return house.loft(rings, colour, crease)


def arched(u, v, width, height, rise=None, steps=6):
    """The outline of an opening with a round head: `width` wide, `height` to where its arch springs, from `v` up."""
    w = width / 2
    rise = w if rise is None else rise
    radius = (w * w + rise * rise) / (2 * rise)
    half = math.asin(min(w / radius, 1.0)) if rise < w else math.pi / 2
    middle = v + height + rise - radius
    curve = [(u + math.sin(half * (1 - 2 * k / steps)) * radius, middle + math.cos(half * (1 - 2 * k / steps)) * radius)
             for k in range(steps + 1)]
    return [(u - w, v), (u + w, v)] + curve


def framed(outline, glass, band=None, reveal=None, frame=None, border=0.0, deep=0.12, out=0.035, foot=True, arch=False):
    """An opening in a plastered wall: a `band` (width, colour) of plaster round it that slopes up `out` from the wall to its inner
    edge, the sides of the hole in `reveal` going `deep` in, and a wooden `frame` `border` wide round the glass."""
    rings = []
    if band:
        wide, tone = band
        rings += [(border + wide, 0.0, tone), (border, out, reveal or tone)]
    else:
        rings += [(border, 0.0, reveal)]
    if border:
        rings += [(border, -deep, frame), (0.0, -deep, frame)]
    else:
        rings += [(0.0, -deep, frame)]
    return Opening(outline, rings, glass, foot=foot, arch=arch)


def casement(house, place, outline, band, tone, glass, sash, bars=(1, 1), out=0.08, sill=0.05, pane=0.015):
    """A window laid on a wall, for the walls that have dozens of them alike: a `band` of plaster in `tone` that slopes up from the wall
    to `out` from it, a little further along its foot where the sill is, and falls back to the glass; with glazing
    bars in the colour `sash`. It takes a third of the triangles a window let into its wall does."""
    outer = grown(outline, band)
    level = outline[0][1]
    outer = [(u * 1.0, v - (sill if v < level else 0)) for u, v in outer]
    count = len(outline)
    one = [place(u, v, -0.012) for u, v in outer]
    two = [place(u, v, out + (sill if k < 2 else 0)) for k, (u, v) in enumerate(outline)]
    three = [place(u, v, pane) for u, v in outline]
    faces = [(one, tone), (three, glass)]
    for a, b in ((one, two), (two, three)):
        for i in range(count):
            j = (i + 1) % count
            faces.append(([a[i], a[j], b[j], b[i]], tone))
    house.solid(faces)
    us, vs = [u for u, _ in outline], [v for _, v in outline]
    house.bars(place, min(us), level, max(us), max(vs) - 0.02, bars, pane, sash, wide=0.075, thick=0.035)
    return house


def disc(house, place, radius, low, high, colour, sides=12, face=None, crease=None):
    """A round plate on a wall: a clock's face, the ring round a window."""
    outline = [(math.sin(2 * math.pi * k / sides) * radius, math.cos(2 * math.pi * k / sides) * radius) for k in range(sides)][::-1]
    return house.plate(place, outline, low, high, colour, crease, face)


def clock(house, place, radius, dial, gold, hour=1.2, minute=5.4, sides=14):
    """A clock on a wall: a dial with a mark for every hour, and two hands."""
    disc(house, place, radius, -0.02, 0.05, gold, sides)
    disc(house, place, radius * 0.93, 0.03, 0.065, dial, sides)
    for k in range(12):
        a = math.pi * k / 6
        s, c = math.sin(a), math.cos(a)
        long = 0.72 if k % 3 else 0.62
        # Each a flat spike of three faces, its base to the rim.
        half = radius * 0.05
        foot = [place(s * radius * 0.88 + q * c * half, c * radius * 0.88 - q * s * half, 0.055) for q in (-1, 1)]
        tip = place(s * radius * long, c * radius * long, 0.055)
        ridge = place(s * radius * 0.84, c * radius * 0.84, 0.085)
        house.solid([(foot + [tip], gold), ([foot[0], tip, ridge], gold), ([tip, foot[1], ridge], gold), ([foot[1], foot[0], ridge], gold)])
    for a, long, wide in ((hour * math.pi / 6, 0.45, 0.13), (minute * math.pi / 6, 0.7, 0.09)):
        s, c = math.sin(a), math.cos(a)
        house.bar(place(-s * radius * 0.12, -c * radius * 0.12, 0.07), place(s * radius * long, c * radius * long, 0.07), place.out,
                  radius * wide, 0.02, gold)
    return house


def stack(house, x, z, low, top, wide, deep, colour, cap):
    """A plain chimney: its shaft, a cap, and the dark of the flue."""
    w, d = wide / 2, deep / 2
    house.box((x - w, low, z - d), (x + w, top - 0.12, z + d), colour)
    house.box((x - w - 0.08, top - 0.14, z - d - 0.08), (x + w + 0.08, top, z + d + 0.08), cap, bevel=0.03)
    house.box((x - w * 0.6, top - 0.04, z - d * 0.6), (x + w * 0.6, top + 0.015, z + d * 0.6), '#2b2724')
    return house


def hip_roof(house, eaves, ridge, courses, tones, pieces=1, under='#c9bfa4', step=0.05, salt=0, plain=()):
    """A roof whose slopes run up from the corners `eaves` (x, z) to the points `ridge` (x, z), one for each corner, laid in `courses`
    as those of sweep_roof are: (share of the way up to the ridge, height). Sides that lead to one point are the hips. `pieces` is how many
    tones a course has along a side (a number, or a list of them); the sides numbered in `plain` are walls, {number: colour}, with no tiles."""
    faces = []
    count = len(eaves)
    each = pieces if isinstance(pieces, (list, tuple)) else [pieces] * count
    plain = plain or {}

    def at(i, share, y):
        a, b = Vector(eaves[i % count]), Vector(ridge[i % count])
        p = a.lerp(b, share)
        return Vector((p.x, y, p.y))

    for c, ((s0, y0), (s1, y1)) in enumerate(zip(courses, courses[1:])):
        lip = y0 + step
        for i in range(count):
            if i in plain:
                faces.append(([at(i, s0, y0), at(i + 1, s0, y0), at(i + 1, s0, lip), at(i, s0, lip)], plain[i]))
                faces.append(([at(i, s0, lip), at(i + 1, s0, lip), at(i + 1, s1, y1), at(i, s1, y1)], plain[i]))
                continue
            n = each[i]
            for p in range(n):
                shift = 0.3 if c % 2 else -0.2
                a, b = [0.0 if q == 0 else 1.0 if q == n else (q + shift) / n for q in (p, p + 1)]
                tone = tones[int(chance(i * 3 + p, c, salt) * len(tones))]
                foot, low, high = ([at(i, s, y).lerp(at(i + 1, s, y), t) for t in (a, b)] for s, y in ((s0, y0), (s0, lip), (s1, y1)))
                faces.append(([foot[0], foot[1], low[1], low[0]], tone))
                faces.append(([low[0], low[1], high[1], high[0]], tone))
    faces.append(([at(i, 0, courses[0][1]) for i in range(count)], under))
    return house.solid(faces)


def shares(low, high, count, bell=0.0):
    """The courses of a slope from the height `low` to `high`, `count` of them, all alike; with `bell`, its foot flares out by that
    much of its height, as the eaves of old roofs do."""
    return [(k / count, low + (high - low) * (k / count - bell * math.sin(math.pi * min(1, 2 * k / count)) * 0.5)) for k in range(count + 1)]


def crown(house, place, reach, top, hub, inner, outer, colour, out=0.34, back=0.5, thick=0.34, steps=6, open_at=62):
    """The cornice along one side of a tower, `reach` to each side at the height `top`, which arches up over what is at the height
    `hub` in the middle of it: between two circles of the radii `inner` and `outer` round that."""
    arc = [math.radians(-open_at + 2 * open_at * j / steps) for j in range(steps + 1)]
    low = [(math.sin(a) * inner, hub + math.cos(a) * inner) for a in arc]
    high = [(math.sin(a) * outer, hub + math.cos(a) * outer) for a in arc]
    half = steps // 2
    for side in (-1, 1):
        a, b = (low[:half + 1], high[:half + 1]) if side < 0 else (low[half:][::-1], high[half:][::-1])
        ring = [(side * (reach - 0.01), top)] + a + b[::-1][:-1] + [(b[0][0] * 1.0, top + thick), (side * (reach - 0.01), top + thick)]
        ring = [p for i, p in enumerate(ring) if i == 0 or (abs(p[0] - ring[i - 1][0]) + abs(p[1] - ring[i - 1][1])) > 1e-3]
        house.plate(place, ring if side < 0 else ring[::-1], -back, out, colour)
    return house
