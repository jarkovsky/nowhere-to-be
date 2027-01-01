# What is left of the old glassworks among the trees: one corner of its walls still standing twice as high as a man and
# stepping down to either side, lengths of wall broken off at the knee, and the ring of stones where the furnace stood,
# grown over.
#
# Traced from the upper glassworks at Soboth in Styria (six photographs on Wikimedia Commons: the standing corner from
# two sides, the row of walls along the slope from three places in the meadow, and the floor between them). What was
# measured from them, the chapel beside the corner being 1.9 m high:
#   the walls     split grey stone laid flat with hardly any mortar, 0.7 m thick, the stones 0.3 to 1.1 m long and 0.1 to
#                 0.3 m high, rusty here and there
#   the corner    4.3 m high where the walls meet, 1.5 m of it at that height, then down in steps to 2.9 and 1.6 m
#   the others    0.5 to 1.3 m high, 3 to 4 m of one at a time, stones lying where they fell at their feet
#   the floor     grass over everything, kerbs of stone coming through it
# The furnace's ring is laid out like the one dug up at the glassworks of Bedřichov in the Jizera mountains, 3.4 m across.
#
# The pieces are laid out by the code, each on the ground where it stands; their feet go 0.9 m into it.
#   corner        the standing corner: its walls run along +X and +Z from the origin, which is where they meet
#   run           a length of broken wall along X, the origin in its middle
#   end           a low corner with stones fallen from it: along -X and +Z from the origin
#   furnace       the ring and the mound in it, its mouth towards +Z
#   far.*         each from far off
#
# Blender -b --factory-startup -P models/glassruin.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, Place, chance, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#908b80', '#9c968a', '#827e75', '#a59d8e', '#8a8375', '#968f84', '#8f8470']
CORE, MOSS, GRASS = '#59554c', ['#7b7d57', '#84835e', '#747655'], ['#767c44', '#82854d']
SOOT = '#3a342d'
THICK, FOOT = 0.7, -0.9
Y = Vector((0, 1, 0))


def thick(salt):
    """How thick a wall is: none quite as the next, so that no two faces lie in one plane where they meet."""
    return THICK + 0.011 * salt


def courses(top, salt):
    """The heights of the courses up to `top`, none as high as the next."""
    levels = [FOOT, -0.12]
    while levels[-1] < top - 0.16:
        levels.append(levels[-1] + 0.29 + 0.14 * chance(len(levels), salt))
    levels[-1] = max(top, levels[-2] + 0.24)
    return levels


def slab(house, ring, low, high, tone, top=None, crease=None):
    """A flat stone lying: its outline seen from above, smaller at its head."""
    middle = sum(ring, Vector((0, 0, 0))) / len(ring)
    lower = [point + Y * low for point in ring]
    upper = [middle + (point - middle) * 0.9 + Y * (high + 0.03 * (chance(i, high, 2) - 0.5)) for i, point in enumerate(ring)]
    sides = [([lower[i], lower[(i + 1) % len(ring)], upper[(i + 1) % len(ring)], upper[i]], tone) for i in range(len(ring))]
    house.solid(sides + [(upper, top or tone), (list(reversed(lower)), tone)], crease)


def fallen(house, x, z, size, salt, low=-0.6):
    """A stone lying where it fell."""
    sides = 5
    ring = [Vector((x + size * (0.7 + 0.5 * chance(i, salt)) * math.sin(2 * math.pi * (i + chance(salt)) / sides) * 1.25, 0,
                    z + size * (0.7 + 0.5 * chance(i, salt, 3)) * math.cos(2 * math.pi * (i + chance(salt)) / sides))) for i in range(sides)]
    slab(house, ring, low, min(0.17, size * (0.35 + 0.35 * chance(salt, 9))), STONES[int(chance(salt, 5) * 7)], MOSS[1] if chance(salt, 6) < 0.3 else None, crease=180)


def caps(house, at, along, marks, near, salt):
    """The flat stones on what shows of each course where the next stops short, moss on some."""
    out = along.cross(Y)
    for k, (_, high, a, b) in enumerate(marks):
        nexts = marks[k + 1] if k + 1 < len(marks) else None
        spans = [(nexts[3] - 0.05, b)] if nexts else [(a, b)]
        if nexts and near:
            spans.append((a, nexts[2] + 0.05))
        for n, (c, d) in enumerate(spans):
            count = max(1, round((d - c) / 0.95))
            if d - c < 0.12:
                continue
            for m in range(count):
                mark = salt * 7 + k * 5 + m + n * 3
                u, w = c + (d - c) * (m + 0.02) / count, c + (d - c) * (m + 0.98) / count
                deep = thick(salt) / 2 + 0.005 - 0.1 * chance(mark, 1)
                ring = [at + along * p + out * q for p, q in ((u, deep), (w, deep - 0.05), (w - 0.04, -deep), (u + 0.03, 0.04 - deep))]
                ring = [ring[0], ring[1], ring[2], ring[3]]
                slab(house, list(ring), high - 0.1, high + 0.05 + 0.07 * chance(mark, 3), STONES[int(chance(mark, 4) * 6)], MOSS[int(chance(mark, 6) * 3)] if chance(mark, 5) < 0.45 else None, crease=180)


def wall(house, at, along, levels, reach, salt, near=None):
    """A wall of split stone from `at` along `along`, as far as `reach(v)` at a height: in steps, a step a course. Its
    near end is hidden in another wall unless `near`, which says how far it goes the other way."""
    at, along = Vector(at), Vector(along)
    out = along.cross(Y)
    deep = thick(salt)
    front, back = Place(at + out * deep / 2, along), Place(at - out * deep / 2, -along)
    start = near or (lambda v: 0.0)
    marks = [(levels[k], levels[k + 1], start((levels[k] + levels[k + 1]) / 2), reach((levels[k] + levels[k + 1]) / 2)) for k in range(len(levels) - 1)]
    marks = [mark for mark in marks if mark[3] - mark[2] > 0.45]
    right = [(b - 0.05, v) for low, high, _, b in marks for v in (low, high - 0.02)]
    left = [(a + (0.05 if near else 0), v) for low, high, a, _ in marks for v in (low, high - 0.02)]
    outline = right + list(reversed(left))
    outline = [spot for k, spot in enumerate(outline) if spot != outline[k - 1]]
    house.loft([[front(u, v, -deep + 0.03) for u, v in outline], [front(u, v, -0.03) for u, v in outline]], CORE)
    low, high, a, b = marks[0]
    house.loft([[front(u, v, d) for u, v in ((a + 0.02, low), (b, low), (b, high - 0.01), (a + 0.02, high - 0.01))] for d in (-deep - 0.062, 0.062)], CORE)
    caps(house, at, along, marks, near, salt)
    for k, (low, high, a, b) in enumerate(marks):
        for side, place in enumerate((front, back)):
            u0, u1 = (a, b) if side == 0 else (-b, -a)
            cuts = [u0]
            while cuts[-1] < u1 - 0.05:
                cuts.append(cuts[-1] + 0.5 + 0.8 * chance(k, len(cuts), side, salt))
                if u1 - cuts[-1] < 0.42:
                    cuts[-1] = u1
            for m, (c, d) in enumerate(zip(cuts, cuts[1:])):
                mark = salt * 31 + k * 11 + m * 3 + side * 5
                share = 0.35 + 0.3 * chance(mark, 1)
                cells = [(low, low + (high - low) * share), (low + (high - low) * share, high)] if chance(mark, 2) < 0.34 and k and high - low > 0.3 else [(low, high)]
                for part, (v0, v1) in enumerate(cells):
                    tone = toned(STONES[int(chance(mark, part, 4) * 6.4)], 0.95 + 0.1 * chance(mark, part, 8))
                    proud = 0.015 + 0.055 * chance(mark, part, 5) if k else 0.078 + 0.006 * chance(mark, 5)
                    gap = 0.012
                    ring = [(c + gap, v0 + gap), (d - gap, v0 + gap), (d - gap, v1 - gap), (c + gap, v1 - gap)]
                    face = [(u + (0.035 if i in (0, 3) else -0.035) * (0.4 + chance(mark, part, i, 6)), v + (max(0.012 + 0.03 * chance(mark, part, i, 7), (0.07 + proud) * 0.36) if i < 2 else -0.012 - 0.03 * chance(mark, part, i, 7)))
                            for i, (u, v) in enumerate(ring)]
                    house.loft([[place(u, v, -0.07) for u, v in ring], [place(u, v, proud) for u, v in face]], tone, crease=180)
        for end, u in (((1, b),) if not near else ((1, b), (-1, a))):
            e = at + along * (u - end * 0.06)
            more = 0 if k else 0.07      # the one in the ground reaches out under the others
            ring = [e + along * p * end + out * q for p, q in ((-0.06, deep / 2 - 0.06), (0.06 + 0.05 * chance(k, salt, end) + more, deep / 2 - 0.1 + more), (0.07 + 0.05 * chance(k, salt, 8) + more, 0.1 - deep / 2 - more), (-0.06, 0.06 - deep / 2))]
            if end > 0:
                ring.reverse()
            ring.reverse()
            slab(house, ring, low + 0.02, high - 0.02, STONES[int(chance(k, salt, end, 3) * 6)], crease=180)


def steps(*pairs):
    """How far a wall goes at a height: `pairs` of (up to this height, this far)."""
    return lambda v: next((far for high, far in pairs if v < high), 0.0)


CORNER_X = steps((0.9, 4.4), (1.35, 3.7), (1.7, 3.1), (2.3, 2.5), (2.95, 2.2), (3.4, 1.5), (3.9, 1.15), (9, 0.8))
CORNER_Z = steps((1.2, 3.1), (1.65, 2.6), (2.5, 2.0), (2.9, 1.5), (3.6, 0.95), (9, 0.62))
RUN = steps((0.3, 1.95), (0.55, 1.5), (0.8, 0.9), (1.2, 0.35))
RUN_BACK = steps((0.3, -1.8), (0.55, -1.7), (0.8, -1.35), (1.2, -1.0))
END_X = steps((0.35, 2.6), (0.65, 1.8), (1.0, 1.3), (1.4, 0.7))
END_Z = steps((0.3, 2.3), (0.6, 1.5), (1.0, 0.9), (1.4, 0.5))
HIGH = {'corner': 4.3, 'run': 1.12, 'end': 1.25}
LYING = {
    'corner': [(4.9, 0.3, 0.32), (4.3, 0.95, 0.24), (3.2, -0.8, 0.3), (1.6, 0.9, 0.34), (2.4, 1.05, 0.22), (0.8, 3.1, 0.3), (-0.7, 2.4, 0.26), (0.2, 3.6, 0.36)],
    'run': [(2.4, 0.2, 0.3), (1.3, 0.75, 0.28), (-0.6, -0.8, 0.34), (-2.3, 0.1, 0.26), (0.5, 1.0, 0.2), (-1.4, 0.8, 0.22)],
    'end': [(-3.0, 0.1, 0.34), (-1.7, 0.8, 0.3), (-1.0, 1.1, 0.4), (-0.9, 1.8, 0.24), (0.1, 2.8, 0.3), (0.8, 1.2, 0.26), (-2.2, -0.7, 0.24)],
}


def lay(house, name, build):
    """The walls of a piece, made by `build`."""
    half = THICK / 2
    if name == 'corner':
        levels = courses(HIGH[name], 1)
        build(house, (-half, 0, 0), (1, 0, 0), levels, lambda v: CORNER_X(v) + half, 1, near=lambda v: 0.0)
        build(house, (0, 0, half), (0, 0, 1), levels, lambda v: CORNER_Z(v) - half, 2)
    elif name == 'run':
        build(house, (0, 0, 0), (1, 0, 0), courses(HIGH[name], 3), RUN, 3, near=RUN_BACK)
    else:
        levels = courses(HIGH[name], 4)
        build(house, (half, 0, 0), (-1, 0, 0), levels, lambda v: END_X(v) + half, 4, near=lambda v: 0.0)
        build(house, (0, 0, half), (0, 0, 1), levels, lambda v: END_Z(v) - half, 5)


def plain(house, at, along, levels, reach, salt, near=None):
    """The same wall from far off: its outline in one piece."""
    at, along = Vector(at), Vector(along)
    out = along.cross(Y)
    marks = [(a, b, near((a + b) / 2) if near else 0.0, reach((a + b) / 2)) for a, b in zip(levels, levels[1:])]
    marks = [mark for mark in marks if mark[3] - mark[2] > 0.45]
    caps(house, at, along, marks, near, salt)
    for k, (low, high, a, b) in enumerate(marks):
        # Each a little narrower than the one it stands on, and a little way into it.
        out1 = thick(salt) / 2 + 0.035 - 0.0033 * k
        ring = [(a + 0.004 * k, out1), (b - 0.004 * k, out1), (b - 0.004 * k, -out1), (a + 0.004 * k, -out1)]
        house.loft([[at + along * u + out * d + Y * v for u, d in ring] for v in (low - (0.03 if k else 0), high)], STONES[1])


start()
made = []
for name in ('corner', 'run', 'end'):
    house, simple = House(), House()
    lay(house, name, wall)
    for k, (x, z, size) in enumerate(LYING[name]):
        fallen(house, x, z, size, k + 7 * len(name))
    body = house.node(name)
    lay(simple, name, plain)
    for k, (x, z, size) in enumerate(LYING[name]):
        if name != 'run' or size > 0.23:      # the smallest by the low wall are not missed from far off
            fallen(simple, x, z, size, k + 7 * len(name))
    made.append((body, far_node(simple, f'far.{name}')))

# --- The furnace: a ring of squared stones, broken open at its mouth, round a mound of its own rubble and grass.
ROUND, MOUTH = 1.7, 0.42


def hearth(house, count, near):
    rings = []
    for r, h in ((1.42, -1.0), (1.42, 0.3), (1.05, 0.62), (0.45, 0.78)):
        rings.append([Vector((r * math.sin(2 * math.pi * k / 10) * (0.94 + 0.12 * chance(k, r)), h + (0.1 * chance(k, r, 2) if h > 0 else 0), r * math.cos(2 * math.pi * k / 10) * (0.94 + 0.12 * chance(k, r)))) for k in range(10)])
    house.loft(rings, GRASS[0], 50)
    for row in range(2):
        gone = MOUTH if row == 0 else 0.9
        span = 2 * math.pi - 2 * gone
        number = count - 3 * row
        for k in range(number):
            a, b = (gone + span * (k + t) / number for t in (0.02, 0.98))
            if row and chance(k, 3.7) < 0.4:
                continue
            inner, outer = ROUND - 0.42 + 0.04 * chance(k, row), ROUND + 0.06 * (chance(k, row, 2) - 0.5) - 0.05 * row
            ring = [Vector((r * math.sin(t), 0, r * math.cos(t))) for r, t in ((outer, a), (outer, b), (inner, b), (inner, a))]
            low, high = (-1.0, 0.36 + 0.07 * chance(k, 4)) if row == 0 else (0.3, 0.66 + 0.16 * chance(k, 6))
            slab(house, ring, low, high, STONES[int(chance(k, row, 5) * 6)], MOSS[k % 3] if chance(k, row, 7) < 0.4 else None)
    # The mouth: two stones on end and the lintel that has slid off them, soot between.
    for s in (-1, 1):
        house.box((s * 0.52 - 0.14, -0.5, 1.3), (s * 0.52 + 0.14, 0.62 - 0.1 * s, 1.84), toned(STONES[1], 1 + 0.05 * s), bevel=0.04 if near else 0)
    house.box((-0.4, -0.5, 1.2), (0.4, 0.5, 1.5), SOOT)
    house.beam((-0.64, 0.74, 1.6), (0.64, 0.52, 1.62), 0.34, 0.2, STONES[3], soft=False)


house, simple = House(), House()
hearth(house, 13, True)
SPILT = [(1.8, 1.4, 0.28), (-1.35, 1.95, 0.32), (0.5, 2.4, 0.22), (-2.2, -0.6, 0.26), (1.1, -2.1, 0.3)]
for k, (x, z, size) in enumerate(SPILT):
    fallen(house, x, z, size, k + 50)
body = house.node('furnace')
hearth(simple, 13, False)
for k, (x, z, size) in enumerate(SPILT):
    fallen(simple, x, z, size, k + 50)
made.append((body, far_node(simple, 'far.furnace')))

for body, far in made:
    bake_shade([body], reach=1.0, darkest=0.5)
    seen_as([far], [body])
export('landmark', __file__)
