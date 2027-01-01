"""What the buildings that are still going up share: walls laid in courses of blocks, with holes that go right through
them and tops that are not finished yet, and thin tubes.
"""
import math

from mathutils import Vector

from ..house import chance, toned


def _without(spans, holes):
    """The stretches `spans` with the stretches `holes` cut out of them."""
    for a, b in holes:
        spans = [piece for lo, hi in spans for piece in ((lo, min(hi, a)), (max(lo, b), hi)) if piece[1] - piece[0] > 1e-4]
    return spans


def block_wall(house, place, half, rows, tones, holes=(), top=None, thick=0.3, long=1.0, inner=None, seed=0.0, mortar=None, corner=None):
    """A wall of blocks on `place`, from -`half` to `half` along it and `thick` through behind its face, closed all round.

    `rows` are the heights of its bed joints from its foot up. Each course is laid in pieces about `long`, every other
    course half a piece along, each piece in one of `tones`. `holes` are (left, foot, right, head, the tone of the
    course over it or None), their foot and head on bed joints; they go right through. `top(u)` is how high the wall is
    at `u` so far: a course that would stand over it is not laid yet, a whole piece at a time. `inner` is the colour of
    the face behind. `mortar` is the colour of a line along the foot of each course, and `corner` that of the blocks at
    the wall's two ends, every other course, where they are of another baking. Neighbours of one tone are one face, so a far shape is the same wall in a single tone."""
    at = lambda u, v, d: place(u, v, d)
    inner = inner or toned(tones[0], 0.92)
    faces, laid, front = [], [], []
    for r, (low, high) in enumerate(zip(rows, rows[1:])):
        middle = (low + high) / 2
        gaps = [(a, b) for a, v0, b, v1, _ in holes if v0 < middle < v1]
        over = [(a - 0.2, b + 0.2, tone) for a, _, b, v1, tone in holes if tone and abs(v1 - low) < 1e-3]
        joints, u = [-half], -half + long * (0.5 if r % 2 else 1.0)
        while u < half - long * 0.3:
            joints.append(u)
            u += long
        joints.append(half)
        there, course = [], []
        for k, (a, b) in enumerate(zip(joints, joints[1:])):
            if top and high > top((a + b) / 2) + 1e-3:
                continue
            tone = tones[int(chance(r, k, seed + half) * len(tones))]
            if corner and (r % 2 if a == -half else not r % 2 if b == half else False):
                tone = corner
            for a1, b1 in _without([(a, b)], gaps):
                pieces = [(a2, b2, tone) for a2, b2 in _without([(a1, b1)], [(x, y) for x, y, _ in over])]
                pieces += [(max(a1, x), min(b1, y), lintel) for x, y, lintel in over if min(b1, y) - max(a1, x) > 1e-4]
                for a2, b2, colour in sorted(pieces):
                    if course and course[-1][2] == colour and abs(course[-1][1] - a2) < 1e-4:
                        course[-1] = (course[-1][0], b2, colour)
                    else:
                        course.append((a2, b2, colour))
                if there and abs(there[-1][1] - a1) < 1e-4:
                    there[-1] = (there[-1][0], b1)
                else:
                    there.append((a1, b1))
        laid.append(there)
        if front and front[-1][2] == course:
            front[-1][1] = high
        else:
            front.append([low, high, course])
    if mortar:
        lines = []
        for low, high, course in front:
            whole = []
            for a, b, _ in course:
                if whole and abs(whole[-1][1] - a) < 1e-4:
                    whole[-1] = (whole[-1][0], b, mortar)
                else:
                    whole.append((a, b, mortar))
            lines += [[low, low + 0.022, whole], [low + 0.022, high, course]]
        front = lines
    for low, high, course in front:
        faces += [([at(a, low, 0), at(b, low, 0), at(b, high, 0), at(a, high, 0)], colour) for a, b, colour in course]
    # Two courses that end at the same places are one as seen from behind.
    rows, laid = list(rows), list(laid)
    for r in range(len(laid) - 1, 0, -1):
        if laid[r] == laid[r - 1]:
            del laid[r], rows[r]
    for r, there in enumerate(laid):
        low, high = rows[r], rows[r + 1]
        for a, b in there:
            faces.append(([at(b, low, -thick), at(a, low, -thick), at(a, high, -thick), at(b, high, -thick)], inner))
            for u in (a, b):
                faces.append(([at(u, low, 0), at(u, low, -thick), at(u, high, -thick), at(u, high, 0)], tones[-1]))
        under, over = laid[r - 1] if r else [], laid[r + 1] if r + 1 < len(laid) else []
        for a, b in _without(there, over):
            faces.append(([at(a, high, 0), at(b, high, 0), at(b, high, -thick), at(a, high, -thick)], tones[-1]))
        for a, b in _without(there, under):
            faces.append(([at(a, low, 0), at(b, low, 0), at(b, low, -thick), at(a, low, -thick)], tones[-1]))
    return house.solid(faces)


def _across(a, b):
    """Two directions across the way from `a` to `b`, the second as near upright as it can be."""
    along = (b - a).normalized()
    upright = abs(along.y) > 0.9
    side = along.cross(Vector((1, 0, 1)) if upright else Vector((0, 1, 0))).normalized()
    return side, side.cross(along)


def tube(house, a, b, colour, radius=0.032, sides=3):
    """A thin tube from `a` to `b`, soft all round. One of three sides that doesn't stand upright ends at `b` in an
    upright edge: as high there as it is elsewhere, and three quarters of the triangles."""
    a, b = Vector(a), Vector(b)
    if sides > 3 or abs((b - a).normalized().y) > 0.9:
        return house.pipe([a, b], radius, colour, sides, 180)
    side, up = _across(a, b)
    one = [a + (side * math.cos(t) + up * math.sin(t)) * radius for t in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6)]
    top, foot = b + up * radius, b - up * radius * 0.6
    left, right = one[1], one[2]
    faces = [one, [one[0], left, top], [left, foot, top], [left, right, foot], [right, top, foot], [right, one[0], top]]
    return house.solid([(face, colour) for face in faces], 180)


def rib(house, low, high, colour, place):
    """A ridge pressed into the wall `place`, upright from `low` to `high`: as far out along its middle as `high` is."""
    (u0, v0, _), (u1, v1, d) = low, high
    line = [(u0, -0.008), ((u0 + u1) / 2, d), (u1, -0.008)]
    return house.loft([[Vector(place(u, v, out)) for u, out in line] for v in (v0, v1)], colour, 180)


def wire(house, a, b, colour, radius=0.01):
    """A wire or a thin bar from `a` to `b`, which runs out to a point at `b`: half the triangles of a pipe, and too thin for that to show."""
    a, b = Vector(a), Vector(b)
    side, up = _across(a, b)
    ring = [a + (side * math.cos(2 * math.pi * k / 3) + up * math.sin(2 * math.pi * k / 3)) * radius for k in range(3)]
    return house.solid([(ring, colour)] + [([ring[k], ring[(k + 1) % 3], b], colour) for k in range(3)], 180)
