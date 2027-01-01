"""What the stone ruins of the lakeland are made with, on top of the House of kit/house: walls laid in courses
of blocks. Of a round wall every course is a solid of its own, a slice of the wall one block high, so it can be
broken off anywhere, stand to a different height all the way round, lean, and have things let into it course
by course: a doorway, a slit, the scar where a piece of it was torn away. A straight length of wall is one
shell: each course is set back a little from the one under it and breaks off where it will, at either end or in
the middle of the wall, where an opening is.

Angles are in radians round the Y axis from the front, +Z, going by the right as seen from the front, +X.
"""
import math

from mathutils import Vector

from ..house import chance, toned

TURN = math.pi * 2


def joints(count, turn=0.0, start=0.0, end=TURN, slack=0.12, salt=0):
    """Where the blocks of a course meet: `count` blocks to the full round, the first joint at `turn`, each a
    little off its place. For an arc from `start` to `end`, those of them that lie between, and the two ends."""
    step = TURN / count
    if end - start >= TURN - 1e-6:
        return [turn + (k + slack * (chance(k, salt, 1.7) - 0.5)) * step for k in range(count)]
    first = math.ceil((start - turn) / step)
    between = [turn + (k + slack * (chance(k, salt, 1.7) - 0.5)) * step for k in range(first, first + count)]
    return [start] + [a for a in between if start + 0.3 * step < a < end - 0.3 * step] + [end]


def course(house, low, high, radius, joints, tones, cap, top=None, centre=(0.0, 0.0), inner=None, lining=None,
           broken=None, notches=(), longs=(), wobble=0.02, salt=0, at=None):
    """One course of a round wall about (`centre`, the Y axis) from `low` to `high`, `radius` to its face: a block
    between each two of `joints`. `tones` are the colours to take one from for each, or a function that gives the
    colour of the block that begins at an angle (the angle, which block it is); a block now and then is the colour
    of the one before it, as a longer stone is. Without `inner` it is the whole round, solid through; with it, the
    arc from the first joint to the last, `inner` to its inside face in `lining`, its two ends `broken`. Under it
    and over it it is `cap`, or `top` over it, where that shows.
    `notches` are let into its face: (the angle of its middle, how wide, how deep, the colour of its cheeks, that
    of its back), and after those, for a broad one, in how many lengths its back follows the round of the wall: a
    bite out of it and not a slot. `longs` are single stones laid across several blocks' places: (from, to,
    colour), angles.
    `at` moves every corner: a wall that has fallen away from where it stood."""
    closed = inner is None
    cx, cz = centre
    pick = tones if callable(tones) else lambda angle, i: tones[int(chance(i, salt, 3.3) * len(tones))]

    def near(a, b):
        return (a - b + math.pi) % TURN - math.pi

    def within(angle):
        """An angle as the arc counts it, from its first joint on round."""
        return angle if closed else joints[0] + (angle - joints[0]) % TURN

    # Round the outside, in order: (where it comes in that order, its angle, how far out, the colour of the face
    # from here to the next).
    outer = []
    last = None
    for i, a in enumerate(joints if closed else joints[:-1]):
        tone = pick(a, i)
        if last and chance(salt, i, 5.9) < 0.22:
            tone = last
        last = tone
        outer.append((a, a, radius + wobble * (2 * chance(i, salt, 8.1) - 1), toned(tone, 0.96 + 0.08 * chance(salt, i, 2.3))))
    if not closed:
        outer.append((joints[-1], joints[-1], radius, broken))
    for a0, a1, colour in longs:
        middle, half = (a0 + a1) / 2, (a1 - a0) / 2
        outer = [one for one in outer if abs(near(one[0], middle)) > half + 0.03]
        outer += [(within(a0), within(a0), radius, colour), (within(a1), within(a1), radius, pick(a1, len(outer)))]
    for middle, wide, deep, cheek, back, *lengths in notches:
        half = math.asin(wide / 2 / radius)
        # The stone a notch is cut in goes on past it in its own colour.
        before = [one for one in outer if near(one[0], middle) < 0]
        after = max(before, key=lambda one: near(one[0], middle))[3] if before else pick(middle, 0)
        outer = [one for one in outer if abs(near(one[0], middle)) > half + 0.04]
        middle = within(middle)
        if lengths and lengths[0] > 1:
            # A bite: its back is as far in all the way round, and its cheeks lean in towards each other.
            count = lengths[0]
            bite = [(middle - half, middle - half, radius, cheek)]
            for i in range(count + 1):
                along = 2 * i / count - 1
                bite.append((middle + along * half * 0.9, middle + along * half * 0.84, radius - deep, back if i < count else cheek))
            outer += bite + [(middle + half, middle + half, radius, after)]
            continue
        # Its cheeks are square to its back, so the corners of its back are further round than those of its mouth.
        narrow = math.asin(wide / 2 / (radius - deep))
        outer += [(middle - half, middle - half, radius, cheek), (middle - half / 2, middle - narrow, radius - deep, back),
                  (middle + half / 2, middle + narrow, radius - deep, cheek), (middle + half, middle + half, radius, after)]
    if closed:
        outline = sorted(outer, key=lambda one: one[0] % TURN)
    else:
        outer.sort(key=lambda one: one[0])
        outer[-1] = (*outer[-1][:3], broken)
        inside = [(a, a, inner, lining) for a in reversed(joints)]
        inside[-1] = (*inside[-1][:3], broken)
        outline = outer + inside

    def ring(y):
        points = [Vector((cx + math.sin(a) * r, y, cz + math.cos(a) * r)) for _, a, r, _ in outline]
        return [at(p) for p in points] if at else points

    under, over = ring(low), ring(high)
    faces = [(under, cap), (over, top or cap)]
    count = len(outline)
    for i in range(count):
        j = (i + 1) % count
        faces.append(([under[i], under[j], over[j], over[i]], outline[i][3]))
    return house.solid(faces)


def leaning(foot, toward, by):
    """What `at` of course() takes: every point turned `by` (radians) over about the level line through `foot`
    that lies across `toward` (an angle), so that what stood upright there leans that way."""
    foot = Vector(foot)
    way = Vector((math.sin(toward), 0, math.cos(toward)))
    axis = Vector((0, 1, 0)).cross(way)
    cos, sin = math.cos(by), math.sin(by)

    def at(point):
        p = point - foot
        return foot + p * cos + axis.cross(p) * sin + axis * axis.dot(p) * (1 - cos)

    return at



def bond(k, start, end, block, salt=0):
    """Where the blocks of course `k` of a straight wall meet between `start` and `end`: each from the shortest
    to the longest of `block` long, begun anew for every course so that no joint stands over another for long."""
    at, found, i = start - block[1] * chance(k, salt, 6.7), [], 0
    while at < end:
        found.append(at)
        at += block[0] + (block[1] - block[0]) * chance(k, i, salt, 4.3)
        i += 1
    return found


def length(house, at, runs, levels, halves, tone, top, joint, core, cheek=None, under=None, block=(0.45, 1.0),
           dressed=None, longs=None, salt=0):
    """A straight length of wall as one shell. `at(u, y, w)` is the point `u` along it, `y` up and `w` across from
    its middle line. Its courses lie between the heights `levels`, from its foot up. Course k stands where
    `runs[k]` says: (from, to), or several of those with openings between them, each resting on the course under
    it or not, as a lintel does not. It is `halves[k]` thick to either side of the middle line, or (to the one
    side, to the other).
    `tone(k, i, side)` is the colour of block i of course k on the face of one side (-1) or the other (1). What
    lies open to the sky is `top`, the narrow ledge a course leaves on the one under it is `joint`, the broken
    end of a course is `core`, the side of an opening is `cheek` and what hangs over one is `under`.
    `dressed` gives an end a corner of cut stone, a long one and a short one turn about: {0: colours} for the
    first end of every course, {1: colours} for the last. `longs` lays single stones across
    several blocks' places: {course: [(from, to, colour)]}. `block` is how long a stone is at the shortest and
    the longest, or a function that says so for a course."""
    cheek, under = cheek or core, under or core
    dressed, longs = dressed or {}, longs or {}
    count = len(levels) - 1
    runs = [sorted([one] if isinstance(one[0], (int, float)) else list(one)) for one in runs]
    halves = [one if isinstance(one, (tuple, list)) else (one, one) for one in halves]
    first = min(a for course in runs for a, _ in course)
    last = max(b for course in runs for _, b in course)
    faces = []

    def flat(u0, u1, w0, w1, y, colour):
        if u1 - u0 > 1e-4 and w1 - w0 > 1e-4:
            faces.append(([at(u0, y, w0), at(u1, y, w0), at(u1, y, w1), at(u0, y, w1)], colour))

    def covered(course, u):
        return any(a - 1e-6 < u < b + 1e-6 for a, b in course)

    for k, course in enumerate(runs):
        y0, y1 = levels[k], levels[k + 1]
        inner, outer = halves[k]
        joints = bond(k, first, last, block(k) if callable(block) else block, salt)
        for r, (a, b) in enumerate(course):
            ends = {0: r == 0 and 0 in dressed, 1: r == len(course) - 1 and 1 in dressed}
            cuts = {a: None, b: None}
            if ends[0]:
                cuts[min(b, a + (0.62 if k % 2 else 0.36))] = None
            if ends[1]:
                cuts[max(a, b - (0.36 if k % 2 else 0.62))] = None
            fixed = sorted(cuts)
            stones = [(u0, u1, colour) for u0, u1, colour in longs.get(k, ()) if a - 1e-6 <= u0 and u1 <= b + 1e-6]
            for u0, u1, _ in stones:
                cuts[u0] = cuts[u1] = None
            held = sorted(cuts)
            for i, u in enumerate(joints):
                if fixed[0] + 0.2 < u < fixed[-1] - 0.2 and all(abs(u - one) > 0.22 for one in held) \
                        and not any(u0 < u < u1 for u0, u1, _ in stones) and not (ends[0] and u < fixed[1]) \
                        and not (ends[1] and u > fixed[-2]):
                    cuts[u] = i
            order = sorted(cuts)
            for n, (u0, u1) in enumerate(zip(order, order[1:])):
                which = next((i for i, u in enumerate(joints) if u > u0 + 1e-6), len(joints))
                for side, w in ((-1, -inner), (1, outer)):
                    colour = tone(k, which, side)
                    for stone0, stone1, stone in stones:
                        if stone0 - 1e-6 <= u0 and u1 <= stone1 + 1e-6:
                            colour = stone
                    if ends[0] and n == 0:
                        colour = dressed[0][k % len(dressed[0])]
                    if ends[1] and n == len(order) - 2:
                        colour = dressed[1][(k + 1) % len(dressed[1])]
                    faces.append(([at(u0, y0, w), at(u1, y0, w), at(u1, y1, w), at(u0, y1, w)], colour))
            for end, u in ((0, a), (1, b)):
                # Between two runs of one course is an opening; past the first and the last the wall is broken off.
                broken = r == (0 if end == 0 else len(course) - 1)
                colour = dressed[end][(k + end) % len(dressed[end])] if ends[end] else core if broken else cheek
                faces.append(([at(u, y0, -inner), at(u, y0, outer), at(u, y1, outer), at(u, y1, -inner)], colour))

    # What lies level between each course and the next: the top of the one where the other does not stand on
    # it, the underside of the other where it hangs over, and the ledges where one is thicker than the other.
    for k in range(-1, count):
        y = levels[k + 1]
        lower, upper = runs[k] if k >= 0 else [], runs[k + 1] if k + 1 < count else []
        (li, lo), (ui, uo) = halves[max(k, 0)], halves[min(k + 1, count - 1)]
        marks = sorted({u for course in (lower, upper) for run in course for u in run})
        spans = []
        for u0, u1 in zip(marks, marks[1:]):
            kind = (covered(lower, (u0 + u1) / 2), covered(upper, (u0 + u1) / 2))
            if spans and spans[-1][2] == kind and abs(spans[-1][1] - u0) < 1e-9:
                spans[-1] = (spans[-1][0], u1, kind)
            else:
                spans.append((u0, u1, kind))
        for u0, u1, (below, above) in spans:
            if below and not above:
                flat(u0, u1, -li, lo, y, top if k >= 0 else core)
            elif above and not below:
                flat(u0, u1, -ui, uo, y, under)
            elif below and above:
                flat(u0, u1, -li, -ui, y, joint)
                flat(u0, u1, -ui, -li, y, under)
                flat(u0, u1, uo, lo, y, joint)
                flat(u0, u1, lo, uo, y, under)
    return house.solid(faces)
