# The chapel of the Visitation on the ridge of the Orlické hory (Kunštátská kaple, 1671): a round chapel of rubble
# stone, limewashed, under a cone of shingles with a cross, its door in a small gabled porch.
#
# Traced from sixteen photographs of it on Wikimedia Commons: the door square on, the three-quarter views from
# either side of it, and the back with its pier. What was measured from them, the grille in the door being 2.15 m
# high:
#   the walls      round, 6.7 m across at the foot and 6.4 m under the roof; 3.7 m high on a grey footing of 0.4 m
#   the roof       a cone 4.2 m high that comes 0.45 m over the walls, in thirteen courses of shingles,
#                  a cap of sheet at its point and an iron cross 0.8 m high on that
#   the porch      1.7 m wide, 0.7 m out of the wall and 2.9 m to its ridge, an arched doorway 1 m wide in it behind
#                  an iron grille; its roof a few grey boards
#   the windows    one to either side, a quarter of the way round from the door: arched, 0.5 m by 1.5 m, deep in a
#                  splayed reveal over a sloping sill of sheet
#   the pier       against the back, 0.75 m wide and 2.3 m high, under a cap of sheet
#
#   chapel   all of it
#   far      the same outline, plain
#
# Its frame is that of src/world/landmarks/chapel.js: the origin on the ground in its middle, the door to the front.
#
# Blender -b --factory-startup -P models/rotunda.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import PANES, House, Opening, Place, chance, even_walls, toned  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WHITE, FOOTING, SHEET, IRON, INSIDE = '#efeadb', '#a39c8d', '#77756d', '#4a4843', '#2b2723'
SHINGLES = ['#5f4f42', '#54453a', '#6a5949', '#5a4a3d']
SOFFIT, STEP = '#4a3d33', '#99938a'

SIDES = 16
FOOT, HEAD = 3.42, 3.26  # how far out the corners of the walls are, at the ground and under the roof
GROUND, EAVE = 0.34, 3.74
ROOF, POINT, REACH = 3.84, 8.08, 3.82  # the foot of the roof, its point, and how far out its foot is
COURSES = 13
HALF = math.cos(math.pi / SIDES)  # the middle of a side is this much nearer than its corners


def round_about(radius, height, sides=SIDES):
    """The corners of a ring of `sides`, walked as an outline is (see kit/grand), the middle of its first side to the front."""
    step = 2 * math.pi / sides
    return [Vector((math.sin((k - 0.5) * step) * radius, height, math.cos((k - 0.5) * step) * radius)) for k in range(sides)]


def arched(u, low, width, spring, steps=6):
    """The outline of an arched opening `width` wide about `u`, from `low` up to where its round head springs."""
    half = width / 2
    return [(u - half, low), (u + half, low)] + [(u + math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * half) for k in range(steps + 1)]


def sides_of(low, high):
    """The sides of the round wall, which leans in a little as it rises: each one's Place (across its foot, up its
    face), the length of its foot, and its edges for House.surface."""
    foot, head = round_about(FOOT, low), round_about(HEAD, high)
    sides = []
    for i in range(SIDES):
        j = (i + 1) % SIDES
        long, short = (foot[j] - foot[i]).length, (head[j] - head[i]).length
        up = (head[i] + head[j]) / 2 - (foot[i] + foot[j]) / 2
        sides.append((Place(foot[i], foot[j] - foot[i], up), long, [(0.0, 0.0, long), (up.length, (long - short) / 2, (long + short) / 2)]))
    return sides, foot, head


def drum(house, low, high, colour, openings=None, levels=()):
    """The round wall, smooth from one side to the next. `openings` lists a side's by its number, measured along its
    foot and up its face."""
    sides, foot, head = sides_of(low, high)
    faces = []
    for i, (place, _, edges) in enumerate(sides):
        house.surface(faces, place, edges, (openings or {}).get(i, []), colour, [level - low for level in levels])
    faces += [(foot, colour), (head, colour)]
    return house.solid(faces, 35)


def window(house, place, long):
    """An arched window in the middle of a side: the reveal splayed, the glass deep in it behind its bars."""
    u, low, spring = long / 2, 1.5 - GROUND, 2.75 - GROUND
    outline = arched(u, low, 0.5, spring)
    opening = Opening(outline, [(0.17, 0.0, WHITE), (0.045, -0.3, IRON), (0.0, -0.3, IRON), (0.0, -0.34, IRON)], PANES[0], arch=True)

    def finish():
        for k in (-1, 1):
            at = u + k * 0.085
            house.bar(place(at, low, -0.34), place(at, spring + 0.23, -0.34), place.out, 0.03, 0.03, IRON)
        for v in (low + 0.42, low + 0.84, spring):
            house.bar(place(u - 0.25, v, -0.34), place(u + 0.25, v, -0.34), place.out, 0.03, 0.025, IRON)
        # The sill: a sheet that falls from the foot of the glass to just out of the wall.
        ring = [(-0.33, low + 0.01), (0.09, low - 0.21), (0.09, low - 0.25), (-0.33, low - 0.25)]
        house.loft([[place(at, v, d) for d, v in ring] for at in (u - 0.4, u + 0.4)], SHEET)
    return opening, finish


def roof(house, courses, sides=SIDES):
    """The cone of shingles: each course lies on the one below, its foot standing off it. A course is in pieces of one
    tone or another, and the courses are lighter towards the point."""
    rise, run = POINT - ROOF, REACH
    slope = math.hypot(rise, run)
    out = (rise / slope * 0.05, run / slope * 0.05)
    profile = [(REACH - 0.03, ROOF - 0.07)]
    for k in range(courses):
        # The last course stops short of the point, under the cap.
        t0, t1 = 0.97 * k / courses, 0.97 * (k + 1) / courses
        profile += [(run * (1 - t0) + out[0], ROOF + rise * t0 + out[1]), (run * (1 - t1), ROOF + rise * t1)]
    profile.append((0.0, POINT - 0.02))
    if courses == 1:
        return house.lathe((0, 0, 0), profile, SHINGLES[0], sides, 40, math.pi / sides)
    rings = [round_about(r, h, sides) for r, h in profile]
    faces = [(rings[0], SOFFIT)]
    for band, (one, two) in enumerate(zip(rings, rings[1:])):
        row = band // 2
        for i in range(sides):
            tone = SHINGLES[int(chance((i + row * 2) % sides // 3, row, 7.7) * len(SHINGLES))]
            faces.append(([one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]], toned(tone, 0.9 + 0.22 * row / courses)))
    return house.solid(faces, 40)


start()
house = House()

# --- The walls on their footing, and the moulding under the roof -----------------------------------------------------------
house.lathe((0, 0, 0), [(FOOT + 0.1, -0.5), (FOOT + 0.07, GROUND - 0.05), (FOOT + 0.01, GROUND + 0.02)], FOOTING, SIDES, 40, math.pi / SIDES)
openings, finishes = {}, []
sides = sides_of(GROUND, EAVE)[0]
for side in (SIDES // 4, 3 * SIDES // 4):
    opening, finish = window(house, *sides[side][:2])
    openings[side] = [opening]
    finishes.append(finish)
drum(house, GROUND, EAVE, WHITE, openings, levels=(GROUND + 0.7, EAVE - 0.7))
for finish in finishes:
    finish()
house.lathe((0, 0, 0), [(HEAD - 0.03, EAVE - 0.34), (HEAD + 0.05, EAVE - 0.3), (HEAD + 0.07, EAVE - 0.2), (HEAD + 0.13, EAVE - 0.14), (HEAD + 0.15, EAVE - 0.02), (HEAD + 0.1, EAVE + 0.02)],
            WHITE, SIDES, 80, math.pi / SIDES)

# --- The roof, the cap at its point and the cross ---------------------------------------------------------------------------
roof(house, COURSES)
house.lathe((0, 0, 0), [(0.33, POINT - 0.34), (0.345, POINT - 0.31), (0.05, POINT + 0.03), (0.03, POINT + 0.3), (0.075, POINT + 0.36), (0.03, POINT + 0.42), (0.0, POINT + 0.44)],
            SHEET, 8, 50)
house.box((-0.03, POINT + 0.4, -0.022), (0.03, POINT + 1.22, 0.022), IRON, soft=True)
house.box((-0.24, POINT + 0.9, -0.013), (0.24, POINT + 0.96, 0.013), IRON, soft=True)

# The lightning conductor: a wire from the cap down the roof and the wall, between the door and a window.
WIRE = math.radians(52)
house.pipe([(math.sin(WIRE) * r, y, math.cos(WIRE) * r) for r, y in ((0.3, POINT - 0.22), (REACH + 0.06, ROOF + 0.05), (HEAD * HALF + 0.19, EAVE - 0.05), (HEAD * HALF + 0.06, EAVE - 0.4),
                                                                  (FOOT * HALF + 0.05, 0.0))], 0.018, IRON, 4)

# --- The porch: an arched doorway behind its grille, under a few boards -------------------------------------------------------
FRONT = FOOT * HALF + 0.66
walls = house.gabled(1.7, 1.9, -0.4, 2.5, 2.9, WHITE, {'front': [Opening(arched(0.0, 0.14, 1.0, 1.72), [(0.06, 0.0, WHITE), (0.0, -0.3, WHITE)], INSIDE, foot=False, arch=True)]},
                     z=FRONT - 0.95, levels=(0.9, 1.8))
front = walls['front']
for u in (-0.3, -0.1, 0.1, 0.3):
    house.bar(front(u, 0.14, -0.2), front(u, 1.72 + math.sqrt(0.25 - u * u) - 0.01, -0.2), front.out, 0.035, 0.03, IRON)
for v in (0.5, 1.2, 1.72):
    house.bar(front(-0.5, v, -0.2), front(0.5, v, -0.2), front.out, 0.04, 0.03, IRON)
boards = [(-1.0, 2.414), (0.0, 2.885), (1.0, 2.414), (1.0, 2.484), (0.0, 2.955), (-1.0, 2.484)]
house.loft([[Vector((x, y, z)) for x, y in boards] for z in (FOOT * HALF - 0.35, FRONT + 0.16)], SHEET)
# The step at the door, a slab of stone.
house.box((-0.8, -0.3, FRONT - 0.1), (0.8, 0.13, FRONT + 0.55), STEP, bevel=0.03)

# --- The pier against the back, under its cap of sheet -----------------------------------------------------------------------
BACK = -(FOOT * HALF + 0.55)
pier = [(BACK, -0.4), (BACK + 1.0, -0.4), (BACK + 1.0, 2.3), (BACK + 0.04, 2.08)]
house.loft([[Vector((x, y, z)) for z, y in pier] for x in (-0.38, 0.38)], WHITE)
cap = [(BACK - 0.08, 2.035), (BACK + 0.9, 2.265), (BACK + 0.9, 2.32), (BACK - 0.08, 2.09)]
house.loft([[Vector((x, y, z)) for z, y in cap] for x in (-0.45, 0.45)], SHEET)
body = house.node('chapel')

# --- The far shape -------------------------------------------------------------------------------------------------------------
# The same round wall on its footing, with a plain niche where each window is: the game sets the window's own glass
# on a far shape, and deep in its reveal is where it is seen from the side. Then the roof as one course with its cap,
# the porch under its boards with the dark of the doorway, the step and the pier. It takes its colours from the chapel.
house.lathe((0, 0, 0), [(FOOT + 0.1, -0.5), (FOOT + 0.04, GROUND + 0.02)], FOOTING, SIDES, 40, math.pi / SIDES)
niches = {}
for side in (SIDES // 4, 3 * SIDES // 4):
    u, low, top = sides[side][1] / 2, 1.5 - GROUND, 3.0 - GROUND
    niches[side] = [Opening([(u - 0.25, low), (u + 0.25, low), (u + 0.25, top), (u - 0.25, top)], [(0.17, 0.0, WHITE), (0.0, -0.4, WHITE)], WHITE)]
drum(house, GROUND, EAVE, WHITE, niches)
house.lathe((0, 0, 0), [(HEAD + 0.1, EAVE - 0.2), (REACH - 0.03, ROOF - 0.07), (REACH + 0.04, ROOF + 0.03), (0.345, POINT - 0.36, SHEET), (0.0, POINT + 0.05)],
            SHINGLES[0], SIDES, 40, math.pi / SIDES)
house.box((-0.03, POINT - 0.1, -0.03), (0.03, POINT + 1.2, 0.03), IRON)
gable = [(-0.85, -0.4), (0.85, -0.4), (0.85, 2.5), (0.0, 2.9), (-0.85, 2.5)]
house.loft([[Vector((x, y, z)) for x, y in gable] for z in (2.2, FRONT)], WHITE)
house.loft([[Vector((x, y, z)) for x, y in boards] for z in (FOOT * HALF - 0.35, FRONT + 0.16)], SHEET)
house.box((-0.5, 0.14, FRONT - 0.02), (0.5, 2.08, FRONT + 0.02), INSIDE)
house.box((-0.8, -0.3, FRONT - 0.1), (0.8, 0.13, FRONT + 0.55), STEP)
house.loft([[Vector((x, y, z)) for z, y in pier] for x in (-0.38, 0.38)], WHITE)
far = house.node('far')

bake_shade([body], reach=1.0, darkest=0.55)
bake_shade([far], reach=1.2, darkest=0.6)
even_walls(body, WHITE, [(GROUND, 0.8), (GROUND + 0.7, 1.0), (EAVE - 0.7, 1.0), (EAVE - 0.1, 0.78)])
take_after(far, [body])
for node in (body, far):
    print('NOTE', node.name, sum(len(f.vertices) - 2 for f in node.data.polygons))
export('landmark', __file__)
