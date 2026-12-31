"""What the stone ruins of the lakeland are made with, on top of the House of kit/house: round walls laid in
courses of blocks. Every course is a solid of its own, a slice of the wall one block high, so a wall can be
broken off anywhere, stand to a different height all the way round, lean, and have things let into it course
by course: a doorway, a slit, the scar where a piece of it was torn away.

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
