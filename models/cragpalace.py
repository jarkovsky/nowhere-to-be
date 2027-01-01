# The palace of the castle on the crag over the reservoir: two lengths of plastered wing that meet at a blunt angle along
# the curtain wall, their foot rubble, under one roof of brown shingles. Over the courtyard it is open: an arcade of wide
# arches below and over it a gallery, whose pointed openings are each filled with three lights and a round of tracery.
#
# Traced from the arcaded court of the palace of Zvíkov (see kit/cragstone for the photographs). What they give, with a
# bay of the arcade as 1:
#   - the openings of the gallery take seven tenths of a bay, and are as tall to the spring of the arch as they are wide
#   - two slender shafts stand in each, their lights closed by little pointed arches, and a ring over the middle one
#   - a moulding runs round the arch; the piers between have a capital at its spring and a course at the gallery's floor
#   - from the arch's point to the eaves it is half a bay of plain plaster; the roof over it is as tall as the gallery
#   - the ground floor's arches are wider and lower, nearly round, with no tracery
#   - towards the water the wall is plaster over a rubble foot, with few and small windows, high up
#
# Its places are those of src/world/landmarks/gorgecastle.js: the castle's middle is 17.5 m out along +Z, over the
# courtyard; Y up from the courtyard; +X towards the keep, whose wall its front runs into.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.cragstone import DAMP, GRANITE, MORTAR, OAK, PLASTER, UNDER, arch, granite, rubble  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.grand import hip_roof, shares  # noqa: E402
from kit.house import DARK, PANES, House, Opening, Place, even_walls, rect, toned  # noqa: E402
from kit.lakestone import stone, triangles, weather  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

BUDGET = 4560
SHINGLES = ['#74483b', '#6a4237', '#7d5042', '#704639']
#: How far the castle's middle is, the wing's two faces from it, and how far each length is turned from the middle of both.
MIDDLE, INNER, OUTER, BEND = 17.5, 15.5, 19.25, 0.25
BOTTOM, RUBBLE_TOP, FLOOR, EAVE, RIDGE = -5.0, 3.3, 4.05, 8.25, 12.0
#: Where the lengths meet, along the front and along the back of each, and where each ends.
FRONT, BACK = INNER * math.tan(BEND), OUTER * math.tan(BEND)
LEFT, RIGHT = -4.745, 5.1
#: The middles of the arcade's bays along each length.
BAYS = {-1: (-3.15, -0.3, 2.55), 1: (-2.55, 0.3, 3.1)}
SHADED, INSIDE = toned(PLASTER, 0.86), toned(PLASTER, 0.64)


def length(side, r, back=False):
    """The wall of a length `r` from the castle's middle: the left one (-1) or the right one (1)."""
    b = side * BEND
    way = -1 if back else 1
    return Place((r * math.sin(b), 0, MIDDLE - r * math.cos(b)), (way * math.cos(b), 0, way * math.sin(b)))


def plan(u, side, r):
    p = length(side, r)(u, 0)
    return (p.x, p.z)


def end(side, u0, u1):
    """The wall across a length, from `u0` along its front to `u1` along its back: at its end, or where the two meet."""
    a, b = length(side, INNER)(u0, 0), length(side, OUTER)(u1, 0)
    way = (a - b) if side * (u0 + u1) < 0 else (b - a)
    return Place((a + b) / 2, way), way.length / 2


def shell(house, plain=False):
    """The walls of both lengths, each a shell of its own, so that what is solid of them is what is seen."""
    steps = 4 if plain else 6
    deep = -1.5
    moulding = [] if plain else [(0.13, 0.0, GRANITE[1]), (0.13, 0.05, GRANITE[1]), (0.0, 0.05, GRANITE[1])]
    inside = [(0.0, 0.0 if plain else -0.04, SHADED), (0.0, deep, SHADED)]
    for side in (-1, 1):
        faces = []
        # Each a hair into the other, so that they are two solids with no light between them.
        left, right = ((LEFT, LEFT), (FRONT + 0.006, BACK + 0.006)) if side < 0 else ((-FRONT, -BACK), (RIGHT, RIGHT))
        edge = (left[0], right[0])
        holes = []
        for u in BAYS[side]:
            holes.append(Opening(arch(u, -0.6, 2.2, 1.95, 1.05, steps), moulding + inside, INSIDE, arch=True))
            holes.append(Opening(arch(u, 4.5, 2.0, 5.7, 1.25, steps), moulding + inside, INSIDE, arch=True))
        house.surface(faces, length(side, INNER), [(BOTTOM, *edge), (EAVE, *edge)], holes, PLASTER, (-0.3, 1.2, 3.6))
        edge = (-right[1], -left[1])
        on = length(side, OUTER, back=True)
        high = []
        if not plain:
            for k, u in enumerate((-3.2, -0.2, 2.8)):
                glass = (PANES[(k + side + 1) % 4] if (k + (side > 0)) % 2 else DARK)
                high.append(Opening(rect(u - 0.36, 5.3, u + 0.36, 6.5), [(0.14, 0.0, GRANITE[1]), (0.14, 0.05, GRANITE[1]), (0.0, 0.05, GRANITE[1]), (0.0, -0.16, GRANITE[1])], glass))
        house.surface(faces, on, [(BOTTOM, *edge), (RUBBLE_TOP, *edge)], [], MORTAR, (-2.0, 0.8))
        house.surface(faces, on, [(RUBBLE_TOP, *edge), (EAVE, *edge)], high, PLASTER, ())
        for ends in (left, right):
            on, half = end(side, *ends)
            for low, top, colour in ((BOTTOM, RUBBLE_TOP, MORTAR), (RUBBLE_TOP, EAVE, PLASTER)):
                house.surface(faces, on, [(low, -half, half), (top, -half, half)], [], colour, (-2.0, 0.8))
        outline = [plan(left[0], side, INNER), plan(right[0], side, INNER), plan(right[1], side, OUTER), plan(left[1], side, OUTER)]
        for y in (BOTTOM, EAVE):
            faces.append(([Vector((x, y, z)) for x, z in outline], MORTAR if y < 0 else UNDER))
        house.solid(faces)


def roof(house, courses, pieces):
    out = 0.5
    near, far = INNER - out, OUTER + out
    turn = math.tan(BEND)
    eaves = [plan(LEFT - out, -1, near), plan(near * turn, -1, near), plan(RIGHT + 0.05, 1, near), plan(RIGHT + 0.05, 1, far), plan(-far * turn, 1, far), plan(LEFT - out, -1, far)]
    r = (INNER + OUTER) / 2
    first, bend, last = plan(LEFT + 1.9, -1, r), plan(r * turn, -1, r), plan(RIGHT + 0.05, 1, r)
    ridge = [first, bend, last, last, bend, first]
    line = shares(EAVE - 0.3, RIDGE, courses, 0.08)
    hip_roof(house, eaves, ridge, line, SHINGLES, pieces, UNDER, step=0.055, plain={2: PLASTER})
    return ridge


def traced(house, at, points, wide, thick, d, loop=False):
    """A moulded bar of stone that follows `points` on the wall `at`, its middle `d` out of it."""
    points = [Vector(p) for p in points]
    count = len(points)
    rows = []
    for i, p in enumerate(points):
        before = points[i - 1] if i or loop else p
        after = points[(i + 1) % count] if i < count - 1 or loop else p
        way = ((p - before).normalized() + (after - p).normalized()).normalized()
        across = Vector((-way.y, way.x)) * (wide / 2)
        rows.append([at(*(p + across), d - thick / 2), at(*(p + across), d + thick / 2), at(*(p - across), d + thick / 2), at(*(p - across), d - thick / 2)])
    faces = []
    for i in range(count if loop else count - 1):
        a, b = rows[i], rows[(i + 1) % count]
        faces += [([a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]], GRANITE[1]) for k in range(4)]
    if not loop:
        faces += [(rows[0], GRANITE[1]), (rows[-1], GRANITE[1])]
    house.solid(faces, 50)


start()
house = House()
shell(house)
ridge = roof(house, 9, (4, 4, 1, 5, 5, 2))
ridge_line = [Vector((x, RIDGE + 0.02, z)) for x, z in ridge[:3]]
# Out past the gable, whose face its end would lie level with.
ridge_line[2] += (ridge_line[2] - ridge_line[1]).normalized() * 0.05
house.pipe(ridge_line, 0.1, SHINGLES[1], 5)
for side, u, r, top in ((-1, 0.9, 18.1, 13.3), (1, 1.6, 18.2, 13.0)):
    x, z = plan(u, side, r)
    house.chimney(x, z, 9.0, top, 0.9, 0.7, PLASTER, GRANITE[1])

for side in (-1, 1):
    at = length(side, INNER)
    edge = (LEFT, FRONT) if side < 0 else (-FRONT, RIGHT - 0.01)
    # The course at the gallery's floor and the plinth between the arches below.
    house.box((edge[0] - 0.02, FLOOR, -0.06), (edge[1], FLOOR + 0.14, 0.09), GRANITE[0], at)
    for k, u in enumerate(BAYS[side]):
        # The tracery: two shafts, the heads of the three lights, and the ring.
        for s in (-1, 1):
            traced(house, at, [(u + s * 0.34, 4.5), (u + s * 0.34, 5.72), (u + s * 0.4, 6.05), (u + s * 0.34, 6.3)], 0.12, 0.14, -0.2)
        for middle, half, spring, point in ((-0.67, 0.3, 5.5, 5.95), (0.0, 0.3, 5.5, 5.88), (0.67, 0.3, 5.5, 5.95)):
            traced(house, at, [(u + middle - half, spring), (u + middle - half * 0.62, spring + 0.27), (u + middle, point), (u + middle + half * 0.62, spring + 0.27), (u + middle + half, spring)], 0.09, 0.1, -0.2)
        traced(house, at, [(u + 0.3 * math.cos(math.pi * (n + 0.5) / 4), 6.27 + 0.3 * math.sin(math.pi * (n + 0.5) / 4)) for n in range(8)], 0.1, 0.12, -0.2, loop=True)
        # A sill under it.
        house.box((u - 1.08, 4.41, -0.12), (u + 1.08, 4.52, 0.1), GRANITE[1], at)
        # What is in the gallery and the arcade: doors, and windows lit or dark.
        n = k + (side > 0) * 3
        if n in (1, 2, 4):
            house.box((u - 0.45, 4.9, -1.52), (u + 0.45, 6.2, -1.42), PANES[n % 4], at)
        else:
            house.box((u - 0.48, 4.52, -1.52), (u + 0.48, 6.4, -1.42), OAK, at)
        if n in (0, 3):
            house.box((u - 0.6, -0.05, -1.52), (u + 0.6, 2.2, -1.42), OAK, at)
    # The piers: a flat shaft from the yard to the spring of the gallery's arches, with a capital and a foot.
    bays = BAYS[side]
    piers = [(a + b) / 2 for a, b in zip(bays, bays[1:])] + ([bays[0] - 1.4] if side < 0 else [bays[-1] + 1.4])
    for p in piers:
        house.box((p - 0.2, -0.5, -0.05), (p + 0.2, FLOOR - 0.005, 0.1), GRANITE[1], at)
        house.box((p - 0.19, FLOOR + 0.145, -0.05), (p + 0.19, 5.66, 0.1), SHADED, at)
        house.box((p - 0.27, 5.67, -0.05), (p + 0.27, 5.84, 0.17), GRANITE[0], at)
# The shaft in the corner where the two lengths meet.
x, z = plan(FRONT, -1, INNER)
house.lathe((x, 0, z), [(0.2, -0.5), (0.2, 5.66), (0.28, 5.7), (0.28, 5.84), (0.0, 5.86)], GRANITE[1], 8)

count = max(0, (BUDGET - triangles(house)) // 6)
for side in (-1, 1):
    at = length(side, OUTER, back=True)
    edge = (-BACK, -LEFT) if side < 0 else (-RIGHT, BACK)

    def face(u, y, which, sunk=0.0, at=at):
        return at(u, y, -sunk)

    marks = [(u, y) for u in edge for y in (-2.0, 0.8, RUBBLE_TOP)]
    rubble(house, face, edge[0] + 0.1, edge[1] - 0.1, -2.6, RUBBLE_TOP - 0.1, count // 2, marks, salt=5 + side)

body = house.node('body')
bake_shade([body], floor=False, reach=1.5, darkest=0.5)
stops = [(BOTTOM, 0.62), (-2.0, 0.74), (0.8, 0.92), (RUBBLE_TOP, 1.0), (7.2, 1.0), (EAVE, 0.84)]
even_walls(body, PLASTER, [(BOTTOM, 0.7), (-0.3, 0.82), (1.2, 0.95), (3.6, 1.0), (7.0, 1.0), (EAVE, 0.84), (RIDGE, 1.0)])
even_walls(body, MORTAR, stops)
weather(body, lambda p: (p.x, p.y), lambda u: EAVE + 20, DAMP, foot=-0.2, reach=(1.6, 1.0), strength=(0.35, 0.0), mottle=0.05, salt=3)

# --- From far off: the walls with their arches set in them, and the roof -----------------------------------------------
shell(house, plain=True)
roof(house, 3, 1)
for side, u, r, top in ((-1, 0.9, 18.1, 13.3), (1, 1.6, 18.2, 13.0)):
    x, z = plan(u, side, r)
    house.box((x - 0.5, 9.0, z - 0.4), (x + 0.5, top, z + 0.4), PLASTER)
for side in (-1, 1):
    at = length(side, INNER)
    house.box((LEFT if side < 0 else -FRONT, FLOOR, -0.06), (FRONT if side < 0 else RIGHT - 0.01, FLOOR + 0.2, 0.09), GRANITE[0], at)
    bays = BAYS[side]
    for p in [(a + b) / 2 for a, b in zip(bays, bays[1:])] + [bays[0] - 1.4 if side < 0 else bays[-1] + 1.4]:
        house.box((p - 0.22, -0.5, -0.05), (p + 0.22, FLOOR, 0.1), GRANITE[1], at)
        # With the mouldings either side of it a pier of the gallery leaves no plaster to be seen.
        house.box((p - 0.34, FLOOR, -0.05), (p + 0.34, 5.84, 0.1), GRANITE[1], at)
    for k, u in enumerate(bays):
        n = k + (side > 0) * 3
        house.box((u - 1.1, 4.34, -0.12), (u + 1.1, 4.56, 0.1), GRANITE[1], at)
        if n in (0, 3):
            house.box((u - 0.6, -0.05, -1.52), (u + 0.6, 2.2, -1.42), OAK, at)
        if n in (0, 3, 5):
            house.box((u - 0.48, 4.52, -1.52), (u + 0.48, 6.4, -1.42), OAK, at)
x, z = plan(FRONT, -1, INNER)
house.box((x - 0.2, -0.5, z - 0.1), (x + 0.2, 5.84, z + 0.2), GRANITE[1])
far = far_node(house, 'far')
seen_as([far], [body])
not_too_dark([far])

export('landmark', __file__)
