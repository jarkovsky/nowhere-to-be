# The old mountain hotel at the end of the road: a steep gabled house of fieldstone and weathered boards with a long
# wing of logs, deep in snow.
#
# Traced from the hostel on Hala Ornak in the Western Tatras, built in 1948 (fourteen photographs on Wikimedia Commons:
# the front square on in summer and in deep snow, the gable from near, the side with the way in, the wing and its back).
# What was measured from them, the stone walls of the house being 12 m across the front:
#   the house    12 m by 10.6; fieldstone up to 3.3 m; over it a roof of 54 degrees with its ridge at 12.6 m, front to
#                back, which runs on round the front and the back as a skirt up to 6.6 m, where the boarded gable begins
#   the front    a pair of windows, a third, and at the right the arched way in; over them a balcony in the skirt with
#                two double windows, and a broad window in the gable
#   its side     two arched ways, and in the roof a long low dormer
#   the wing     11 m by 7.8 of round logs, its ridge at 8.2 m, hipped over a sheltered end on two posts; three low
#                dormers in either slope, and broad windows with frames the colour of honey
# The terrace, the gear by the door and the icicles are the game's.
#
#   loghotel   all of it
#   far        the same walls and roofs in plain blocks; the game sets the windows' glass on them
#
# Its frame is that of HOTEL in src/world/alpine.js: the origin on the ground in the middle of its 23 m by 10.6, the
# front to +Z, the terrace at its right.
#
# Blender -b --factory-startup -P models/loghotel.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block, offset  # noqa: E402
from kit.house import DARK, PANES, House, Opening, Place, chance, rect, toned, window  # noqa: E402
from kit.peaks import logstack, masonry  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.peaks.winter import fieldstone, icicles, log_wall, mantle  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#a2978a', '#ada193', '#968b7e', '#b4a897', '#9d8f83']
MORTAR, FOOTING, CAP = '#7b7268', '#8b8276', '#b3a998'
LOGS = ['#704d36', '#7b563d', '#66462f', '#744f35']
CHINK, BEAM, DARKWOOD = '#3b2b20', '#4d3626', '#45352a'
BOARDS = ['#7f6d5b', '#8a7764', '#756452']
SHINGLES, SOFFIT = '#50463d', '#6a543f'
HONEY, CASING = '#b06a33', '#9c6537'
SNOW, IRON = '#eef3f8', '#3c3a38'
LIT = [PANES[0], PANES[1], PANES[2], PANES[0], DARK]
Y = Vector((0, 1, 0))

# The house: its middle across, half its walls, and its roof from the eaves (how far out, how high) up at SLOPE.
CX, HALF, DEEP = 5.45, 6.05, 5.3
OUT, BACK, EAVE, RIDGE = 7.05, 6.3, 3.0, 12.6
SLOPE = (RIDGE - EAVE) / OUT
BASE = 6.6  # where the gables begin over the skirt
RUN = (BASE - EAVE) / SLOPE
VERGE = BACK - RUN + 0.6
# The wing: its walls, and its roof.
WEST, WALL_BACK, WALL_FRONT = -10.6, -4.6, 3.2
TIP, WZ, WIDE, TOP = -12.0, -0.7, 4.8, 8.2
WING_SLOPE = (TOP - EAVE) / WIDE
MEET = (CX - OUT, CX - OUT + (TOP - EAVE) / SLOPE)  # where the valleys begin at the eaves and end at the ridge


def main_y(x):
    return EAVE + SLOPE * (OUT - abs(x - CX))


def skirt_y(z):
    return EAVE + SLOPE * (BACK - abs(z))


def wing_y(z):
    return EAVE + WING_SLOPE * (WIDE - abs(z - WZ))


def roofs(eave=0.0, eave_in=0.0, verge=0.0, verge_in=0.0, waver=0.0):
    """The slopes of both roofs for mantle(), the outer edges `eave` and `verge` in from the roof's own, in plan, and
    those of the top `eave_in` and `verge_in`; `waver` is how much the eaves of the snow wander."""
    def corner(at):
        return at(eave, verge), at(eave_in, verge_in)

    def edge(a, b, over, count, salt):
        """Corners along an eave between the corners `a` and `b`, further up the roof by what `over` gives."""
        out = []
        for k in range(count if waver else 0):
            t, by = (k + 1) / (count + 1), waver * chance(k, salt, 4.4)
            out.append(tuple(p.lerp(q, t) + over(by) for p, q in zip(a, b)) + (True,))
        return out

    def hip(sx, sz):
        return corner(lambda a, b: Vector((CX + sx * (OUT - a), EAVE + SLOPE * a, sz * (BACK - a))))

    def gable(sx, sz):
        return corner(lambda a, b: Vector((CX + sx * (OUT - RUN + b), BASE - SLOPE * b, sz * (BACK - RUN + b))))

    def foot(sx, sz):
        return corner(lambda a, b: Vector((CX + sx * (OUT - RUN - b * 0.3), BASE + SLOPE * b * 0.3, sz * (VERGE - b))))

    def peak(sz):
        return corner(lambda a, b: Vector((CX, RIDGE, sz * (VERGE - b))))

    def valley(sz):
        return corner(lambda a, b: Vector((MEET[0] + a / SLOPE * WING_SLOPE, EAVE + WING_SLOPE * a, WZ + sz * (WIDE - a))))

    def tip(sz):
        return corner(lambda a, b: Vector((TIP + a, EAVE + WING_SLOPE * a, WZ + sz * (WIDE - a))))

    def up(sx, slope):
        return lambda by: Vector((-sx * by, slope * by, 0))

    def up_z(sz, slope):
        return lambda by: Vector((0, slope * by, -sz * by))

    top = (Vector((MEET[1], TOP, WZ)),) * 2
    end = (Vector((TIP + WIDE, TOP, WZ)),) * 2
    shut, open_ = (False,), (True,)
    right = [hip(1, 1) + open_] + edge(hip(1, 1), hip(1, -1), up(1, SLOPE), 6, 1) + [
        hip(1, -1) + shut, gable(1, -1) + open_, foot(1, -1) + open_, peak(-1) + shut, peak(1) + open_, foot(1, 1) + open_, gable(1, 1) + shut]
    left = [hip(-1, -1) + open_, valley(-1) + shut, top + shut, valley(1) + open_, hip(-1, 1) + shut, gable(-1, 1) + open_, foot(-1, 1) + open_,
            peak(1) + shut, peak(-1) + open_, foot(-1, -1) + open_, gable(-1, -1) + shut]
    skirts = []
    for sz in (1, -1):
        skirts.append([hip(-sz, sz) + open_] + edge(hip(-sz, sz), hip(sz, sz), up_z(sz, SLOPE), 8 if sz > 0 else 4, 3 + sz) + [
            hip(sz, sz) + shut, gable(sz, sz) + open_, gable(-sz, sz) + shut])
    wing = [[tip(1) + open_] + edge(tip(1), valley(1), up_z(1, WING_SLOPE), 7, 5) + [valley(1) + shut, top + shut, end + shut],
            [valley(-1) + open_] + edge(valley(-1), tip(-1), up_z(-1, WING_SLOPE), 4, 6) + [tip(-1) + shut, end + shut, top + shut],
            [tip(-1) + open_] + edge(tip(-1), tip(1), up(-1, WING_SLOPE), 4, 7) + [tip(1) + shut, end + shut]]
    return [right, left, *skirts, *wing]


def along(wall, x=None, z=None):
    """How far along a wall the point x or z is."""
    at = wall(0, 0)
    return (x - at.x) / wall.right.x if x is not None else (z - at.z) / wall.right.z


def lidded(house, front, half, low, high, back, rise, over=0.28, snow=0.42, plain=False):
    """A dormer under a lid that leans up into the roof: its front on the place `front`, `half` to each side, from `low`
    to `high`; the lid runs `back` in and climbs by `rise` for each metre, with snow on it."""
    house.box((-half, low, -back + 0.2), (half, high, 0.0), BOARDS[2], front)
    # The lid and the snow on it are one piece, the snow rounded off over the edge.
    def at(d, by):
        return d, high - rise * d + by

    if plain:
        ring, tones = [at(over, 0.0), at(over, snow + 0.08), at(-back, snow + 0.08), at(-back, 0.0)], [SNOW] * 4
    else:
        ring = [at(over, 0.0), at(over, 0.1), at(over - 0.02, snow * 0.65 + 0.1), at(over - 0.2, snow + 0.1), at(-back, snow + 0.1), at(-back, 0.0)]
        tones = [SHINGLES, SNOW, SNOW, SNOW, SHINGLES, SOFFIT]
    house.loft([[front(u, v, d) for d, v in ring] for u in (-half - 0.2, half + 0.2)], tones, None if plain else 42, ends=SNOW)


def glazed(place, u, v, width, height, lights, pick, casing=0.13, rail=0):
    """A broad window with a casing of boards, `lights` panes across: its Opening and what lays its bars."""
    return window(place, u, v, width, height, LIT[pick % len(LIT)], HONEY, border=0.07, casing=(casing, CASING), out=0.05, bars=(lights - 1, rail), deep=0.08, plain=True)


def glass(house, place, u0, v0, u1, v1, out, tone):
    """A pane of glass laid on a wall, `out` from it: only its face is glass, so that the game can set it on the far shape."""
    house.plate(place, rect(u0, v0, u1, v1), 0.0, out, HONEY, face=tone)


def hole_of(opening, by=0.0):
    us, vs = zip(*opening.outer)
    return min(us) - by, min(vs) - by, max(us) + by, max(vs) + by


def arched(u, low, width, spring, rise, steps=6):
    half = width / 2
    return [(u - half, low), (u + half, low)] + [(u + math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * rise) for k in range(steps + 1)]


start()
house = House()

# --- The house of stone ---------------------------------------------------------------------------------------------------
HOUSE = [(CX - HALF, DEEP), (CX + HALF, DEEP), (CX + HALF, -DEEP), (CX - HALF, -DEEP)]
front = Place((CX - HALF, 0, DEEP), (1, 0, 0))
right = Place((CX + HALF, 0, DEEP), (0, 0, -1))
back = Place((CX + HALF, 0, -DEEP), (-1, 0, 0))
left = Place((CX - HALF, 0, -DEEP), (0, 0, 1))
openings, finish, holes = {0: [], 1: [], 2: [], 3: []}, [], {0: [], 1: [], 2: [], 3: []}
WALLS = {0: front, 1: right, 2: back, 3: left}


def light(n, at, v, width, height, lights, pick, arch=0.0):
    opening, bars = window(WALLS[n], at, v, width, height, LIT[pick % len(LIT)], HONEY, border=0.08, wall=CAP, arch=arch, bars=(lights - 1, 1), deep=0.16, plain=True)
    openings[n].append(opening)
    finish.append(bars)
    holes[n].append(hole_of(opening, 0.05))


def way(n, at, width, spring, rise, deep, fill):
    opening = Opening(arched(at, 0.16, width, spring, rise), [(0.0, 0.0, FOOTING), (0.0, -deep, FOOTING)], fill, foot=True, arch=True)
    openings[n].append(opening)
    holes[n].append(hole_of(opening, 0.05))


for k, x in enumerate((0.95, 2.55, 6.35)):
    light(0, along(front, x=x), 1.78, 0.95, 1.3, 2, k)
way(0, along(front, x=9.5), 2.0, 1.75, 0.72, 1.15, DARKWOOD)
for z in (2.6, 0.1):
    way(1, along(right, z=z), 1.6, 1.8, 0.6, 1.0, DARKWOOD)
light(1, along(right, z=-3.2), 1.85, 0.9, 1.0, 2, 3)
for k, x in enumerate((9.3, 6.6, 3.9, 1.2)):
    light(2, along(back, x=x), 1.9, 0.95, 1.05, 2, k + 1)
block(house, HOUSE, -0.9, 3.4, MORTAR, openings)
for bars in finish:
    bars(house)
for n, place in WALLS.items():
    length = (HALF if n % 2 == 0 else DEEP) * 2
    outline = rect(-0.05, -0.15, length + 0.05, 3.3)
    if n == 1:
        outline = rect(-0.05, 0.9, length + 0.05, 3.3)  # the terrace lies against the rest of it
        fieldstone(house, place, rect(6.5, -0.15, length + 0.05, 0.88), [], STONES, size=1.2, salt=8)
    if n == 3:
        outline = rect(length - 2.15, -0.15, length + 0.05, 3.3)
    fieldstone(house, place, outline, holes[n], STONES, size=(1.08, 1.3, 2.2, 1.35)[n], salt=n * 3 + 1)
# The course it stands on, mostly in the ground and the snow, and the beam the roof lies on.
block(house, offset(HOUSE, 0.09), -0.95, 0.1, FOOTING)
block(house, offset(HOUSE, 0.14), 3.28, 3.44, BEAM)

# The doors in the arches: planks, with a light; and the bent branches that close half of the first, as in the photographs.
for place, at, deep, wide, pick in ((front, along(front, x=9.85), 1.15, 1.15, 0), (right, along(right, z=2.6), 1.0, 1.05, 2)):
    here = place.moved(u=at, d=-deep)
    house.box((-wide / 2 - 0.1, 0.1, -0.02), (wide / 2 + 0.1, 2.22, 0.06), CASING, here)
    house.box((-wide / 2, 0.16, 0.0), (wide / 2, 2.12, 0.1), '#8a5330', here)
    glass(house, here, -0.3, 1.25, 0.3, 1.9, 0.125, LIT[pick])
    for v in (0.5, 1.08):
        house.bar(here(-wide / 2 + 0.05, v, 0.1), here(wide / 2 - 0.05, v, 0.1), here.out, 0.1, 0.03, DARKWOOD)
    house.box((wide / 2 - 0.16, 1.0, 0.08), (wide / 2 - 0.1, 1.14, 0.17), IRON, here, soft=True)
window_way = right.moved(u=along(right, z=0.1), d=-1.0)
house.box((-0.62, 0.75, -0.02), (0.62, 2.15, 0.07), CASING, window_way)
glass(house, window_way, -0.52, 0.85, 0.52, 2.05, 0.085, LIT[1])
house.bars(window_way, -0.52, 0.85, 0.52, 2.05, (1, 1), 0.085, HONEY)
for k, (u0, v0, u1, v1) in enumerate(((-0.95, 0.5, -0.2, 0.75), (-0.98, 1.0, -0.15, 1.02), (-0.95, 1.75, -0.18, 1.45), (-0.2, 0.2, -0.16, 2.38))):
    here = front.moved(u=along(front, x=9.5), d=-0.2)
    middle = here((u0 + u1) / 2 + 0.05 * (k == 3), (v0 + v1) / 2 + 0.12, 0.03)
    house.pipe([here(u0, v0), middle, here(u1, v1)], 0.05, LOGS[1], 4, 180)
house.lamp(front, along(front, x=8.2), 2.25)
house.lamp(right, along(right, z=1.35), 2.35)
# The slab before the front door, swept clear, and the bench under the windows: a plank on piers of stone.
house.box((8.15, -0.5, DEEP + 0.02), (10.85, 0.16, DEEP + 1.55), CAP, bevel=0.05)
for k in range(5):
    x = -0.1 + 1.75 * k
    house.box((x - 0.16, -0.3, DEEP + 0.03), (x + 0.16, 0.43, DEEP + 0.46), STONES[k % 5])
house.box((-0.45, 0.42, DEEP + 0.08), (7.25, 0.5, DEEP + 0.52), LOGS[1], soft=True)
house.loft([[Vector((x, y, z)) for z, y in ((DEEP + 0.1, 0.49), (DEEP + 0.5, 0.49), (DEEP + 0.46, 0.6), (DEEP + 0.2, 0.62))] for x in (-0.35, 7.1)], SNOW, 60)

# --- The wing of logs -------------------------------------------------------------------------------------------------------
WING = [(WEST, WALL_FRONT), (CX - HALF + 0.1, WALL_FRONT), (CX - HALF + 0.1, WALL_BACK), (WEST, WALL_BACK)]
LOW, HIGH = 0.35, 3.35  # eight logs
wing = {0: Place((WEST, 0, WALL_FRONT), (1, 0, 0)), 2: Place((CX - HALF + 0.1, 0, WALL_BACK), (-1, 0, 0)), 3: Place((WEST, 0, WALL_BACK), (0, 0, 1))}
cut, finish = {0: [], 1: [], 2: [], 3: []}, []
for n, at, width, lights, pick in ((0, along(wing[0], x=-8.75), 1.75, 4, 0), (0, along(wing[0], x=-5.6), 1.75, 4, 1), (0, along(wing[0], x=-2.55), 1.2, 3, 4),
                                   (3, along(wing[3], z=-2.6), 1.0, 2, 3)):
    opening, bars = glazed(wing[n].moved(d=0.1), at, 1.85, width, 1.2, lights, pick, rail=1)
    opening.rings[0] = (opening.rings[0][0], -0.1, CASING)
    cut[n].append(opening)
    finish.append(bars)
laid = [along(wing[2], x=x) for x in (-2.4, -4.7, -7.0, -9.2)]
# The wall behind the logs, and the logs, which stop at the casings.
faces_at = {n: [Opening(o.outline, o.rings, o.fill) for o in found] for n, found in cut.items()}
moved = {}
for n, found in faces_at.items():
    moved[n] = [Opening(o.outline, [(by, out + 0.1, tone) for by, out, tone in o.rings], o.fill) for o in found]
block(house, WING, LOW - 0.1, HIGH, CHINK, moved)
for bars in finish:
    bars(house)
block(house, offset(WING, 0.16), -0.9, LOW, FOOTING)
fieldstone(house, wing[0].moved(d=0.16), rect(0.0, -0.15, 9.9, LOW + 0.02), [], STONES, size=1.15, flat=0.6, salt=31, gap=0.02)
for n, length, shift in ((0, CX - HALF - WEST, False), (2, CX - HALF - WEST, False), (3, WALL_FRONT - WALL_BACK, True)):
    gone = [hole_of(o) for o in cut[n]] + [(u - 0.66, 1.15, u + 0.66, 2.55) for u in laid if n == 2]
    if n == 3:
        gone.append((along(wing[3], z=0.9) - 0.6, LOW, along(wing[3], z=0.9) + 0.6, 2.35))
    ends = {0: (0.26, 0.0), 2: (0.0, 0.26), 3: (0.26, 0.26)}[n]
    log_wall(house, wing[n], 0.0, length, LOW, HIGH, gone, LOGS, course=0.375, shift=shift, ends=ends, salt=n * 5 + 2)
for k, u in enumerate(laid):
    house.box((u - 0.68, 1.13, -0.02), (u + 0.68, 2.57, 0.13), CASING, wing[2])
    glass(house, wing[2], u - 0.5, 1.3, u + 0.5, 2.4, 0.145, LIT[(1, 4, 0, 2)[k]])
    house.bars(wing[2], u - 0.5, 1.3, u + 0.5, 2.4, (1, 0), 0.145, HONEY)
# The door under the sheltered end, its two posts on stones, the beam they carry, and the firewood.
here = wing[3].moved(u=along(wing[3], z=0.9))
house.box((-0.6, LOW - 0.02, -0.02), (0.6, 2.35, 0.1), CASING, here)
house.box((-0.48, LOW, 0.05), (0.48, 2.25, 0.13), '#8a5330', here)
glass(house, here, -0.28, 1.45, 0.28, 2.05, 0.15, LIT[2])
house.box((WEST - 1.0, -0.4, 0.2), (WEST - 0.14, 0.33, 1.6), FOOTING, bevel=0.04)
for z in (WALL_FRONT + 0.35, WALL_BACK - 0.35):
    house.box((TIP + 0.34, -0.5, z - 0.3), (TIP + 0.94, 0.3, z + 0.3), STONES[1], bevel=0.05)
    house.lathe((TIP + 0.64, 0, z), [(0.15, 0.28), (0.14, 3.2)], LOGS[2], 7, 180)
house.beam((TIP + 0.64, 3.18, WALL_BACK - 0.6), (TIP + 0.64, 3.18, WALL_FRONT + 0.6), 0.2, 0.2, BEAM)
logstack(house, Place((WEST - 0.15, 0.0, WALL_BACK + 0.1), (0, 0, 1)), 6, 3, ['#b98d5d', '#c79b69', '#a97e50'], '#6a4c36', width=0.25, deep=0.4, salt=4)

# --- The roofs, and the snow on them ------------------------------------------------------------------------------------------
mantle(house, roofs(), -0.2, 0.0, SHINGLES, under=SOFFIT)
mantle(house, roofs(0.1, 0.34, 0.1, 0.34, 0.22), -0.02, 0.5, SNOW, lip=0.2, crease=42)
# The gables: boards standing side by side, a window in the front one and one at the back.
for sz in (1, -1):
    at = Place((CX, 0, sz * (BACK - RUN)), (sz, 0, 0))
    low, top = BASE - 0.5, RIDGE - 0.12
    house.plate(at, [(-(top - low) / SLOPE, low), ((top - low) / SLOPE, low), (0, top)], -0.3, 0.0, BOARDS[0])
    pane = (-1.05, 8.05, 1.05, 9.0) if sz > 0 else (-0.55, 8.1, 0.55, 9.0)
    for k in range(-9, 10) if sz > 0 else range(-5, 6):
        u = k * (0.45 if sz > 0 else 0.8)
        peak = RIDGE - 0.3 - SLOPE * (abs(u) + 0.06)
        for v0, v1 in (((BASE - 0.3, pane[1] - 0.1), (pane[3] + 0.1, peak)) if pane[0] - 0.15 < u < pane[2] + 0.15 else ((BASE - 0.3, peak),)):
            if v1 - v0 > 0.25:
                house.bar(at(u, v0), at(u, v1), at.out, 0.13, 0.05, BOARDS[int(chance(k, sz) * 3)])
    house.box((pane[0] - 0.13, pane[1] - 0.13, -0.02), (pane[2] + 0.13, pane[3] + 0.13, 0.09), CASING, at)
    glass(house, at, pane[0], pane[1], pane[2], pane[3], 0.105, LIT[1 if sz > 0 else 4])
    house.bars(at, *pane, (3 if sz > 0 else 1, 1), 0.105, HONEY, wide=0.07)
    house.sill(at, pane[0] - 0.2, pane[2] + 0.2, pane[1] - 0.1, 0.2, CASING)
# The balcony in the skirt at the front: a box under a lid, two double windows, and a parapet of boards.
loft = Place((CX, 0, 5.15), (1, 0, 0))
lidded(house, loft, 1.95, 4.2, 6.5, 1.6, 0.42, over=0.75)
for u, pick in ((-0.95, 1), (0.95, 0)):
    house.box((u - 0.78, 4.9, -0.02), (u + 0.78, 6.3, 0.07), CASING, loft)
    glass(house, loft, u - 0.66, 5.0, u + 0.66, 6.18, 0.085, LIT[pick])
    house.bars(loft, u - 0.66, 5.0, u + 0.66, 6.18, (3, 1), 0.085, HONEY, wide=0.07)
house.box((-2.05, 4.3, -0.3), (2.05, 4.42, 0.92), BEAM, loft)
house.box((-2.05, 4.12, 0.84), (2.05, 5.2, 0.89), DARKWOOD, loft)
for k in range(12):
    u = -1.9 + 3.8 * k / 11
    house.bar(loft(u, 4.14, 0.89), loft(u, 5.19, 0.89), loft.out, 0.16, 0.04, toned(DARKWOOD, 1.15 + 0.35 * chance(k, 8)))
for side in (-1, 1):
    house.box((side * 2.02 - 0.04, 4.12, -0.2), (side * 2.02 + 0.04, 5.16, 0.88), toned(DARKWOOD, 1.2), loft)
    house.box((side * 1.98 - 0.07, 4.3, 0.74), (side * 1.98 + 0.07, 6.2, 0.86), BEAM, loft, soft=True)
house.box((-2.12, 5.18, 0.78), (2.12, 5.27, 0.98), BEAM, loft, soft=True)
house.loft([[loft(u, v, d) for d, v in ((0.79, 5.26), (0.97, 5.26), (0.94, 5.38), (0.82, 5.38))] for u in (-2.08, 2.08)], SNOW, 60)
# The dormers: a long one over the side door, and three in each slope of the wing.
low, high = 5.3, 6.5
side = Place((CX + OUT - (low - EAVE) / SLOPE, 0, -0.2), (0, 0, -1))
lidded(house, side, 1.6, low - 0.5, high, 1.45, 0.55)
for u, pick in ((-0.78, 2), (0.78, 0)):
    house.box((u - 0.7, high - 0.82, -0.02), (u + 0.7, high - 0.1, 0.05), CASING, side)
    glass(house, side, u - 0.6, high - 0.72, u + 0.6, high - 0.2, 0.065, LIT[pick])
    house.bars(side, u - 0.6, high - 0.72, u + 0.6, high - 0.2, (2, 0), 0.065, HONEY, wide=0.07)
for sz in (1, -1):
    for k, x in enumerate((-8.0, -5.1, -2.2)):
        low, high = 4.5, 5.65
        here = Place((x, 0, WZ + sz * (WIDE - (low - EAVE) / WING_SLOPE)), (sz, 0, 0))
        lidded(house, here, 0.85, low - 0.4, high, 1.7, 0.4)
        house.box((-0.66, high - 0.72, -0.02), (0.66, high - 0.08, 0.05), CASING, here)
        glass(house, here, -0.56, high - 0.63, 0.56, high - 0.17, 0.065, LIT[k + (sz < 0)])
        if sz > 0:
            house.bars(here, -0.56, high - 0.63, 0.56, high - 0.17, (1, 0), 0.065, HONEY, wide=0.07)
# The chimneys: stone, a cap on four short legs, and snow on that.
STACKS = [(3.3, -2.9, 9.3, 13.3, 0.62), (-4.6, -0.7, 7.9, 10.2, 0.5)]
for n, (x, z, low, top, half) in enumerate(STACKS):
    ring = [(x - half, z + half), (x + half, z + half), (x + half, z - half), (x - half, z - half)]
    count = round((top - low) / 0.7)
    masonry(house, ring, [low + (top - low) * k / count for k in range(count + 1)], STONES, pitch=1.3, salt=n + 11, footing=1.0)
    block(house, offset(ring, 0.1), top - 0.02, top + 0.12, CAP)
    block(house, offset(ring, -0.16), top + 0.1, top + 0.4, '#2f2a27')
    block(house, offset(ring, 0.08), top + 0.38, top + 0.5, CAP)
    house.loft([[Vector((x + sx * s, y, z + sz * s)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for s, y in ((half + 0.05, top + 0.49), (half + 0.04, top + 0.66), (half - 0.15, top + 0.76))], SNOW, 50)
# Two aerials on the ridge, as in the photographs.
for z, tall in ((3.2, 2.9), (2.7, 1.9)):
    house.pipe([(CX, RIDGE + 0.3, z), (CX, RIDGE + 0.4 + tall, z)], 0.03, '#70757a', 3, 180)
# Icicles along the eaves, where the warm of the house comes through.
icicles(house, (-11.6, EAVE - 0.18, WZ + WIDE - 0.08), (-1.9, EAVE - 0.18, WZ + WIDE - 0.08), 12, 1)
icicles(house, (-1.2, EAVE - 0.18, BACK - 0.08), (12.1, EAVE - 0.18, BACK - 0.08), 12, 2)
icicles(house, (CX + OUT - 0.08, EAVE - 0.18, 5.8), (CX + OUT - 0.08, EAVE - 0.18, -5.8), 8, 3)

# --- The terrace at the right, snowed in, and what stands by the door -----------------------------------------------------------
X0, X1, Z0, Z1, DECK = 11.5, 19.0, -1.1, 5.6, 0.7
TERRACE = [(X0 + 0.02, Z1), (X1, Z1), (X1, Z0), (X0 + 0.02, Z0)]
masonry(house, TERRACE, [-0.8, 0.1, DECK], STONES, pitch=1.8, plain=(3,), salt=6, footing=4.0)
house.loft([[Vector((x, y, z)) for x, z in offset([(X0 + 0.15, Z1), (X1, Z1), (X1, Z0), (X0 + 0.15, Z0)], by)] for by, y in ((-0.02, DECK - 0.03), (0.04, DECK + 0.12), (-0.12, DECK + 0.27))], SNOW, 60)
FLOOR = DECK + 0.25
for (ax, az), (bx, bz) in (((X0 + 0.35, Z1 - 0.15), (X1 - 0.15, Z1 - 0.15)), ((X1 - 0.15, Z1 - 0.15), (X1 - 0.15, Z0 + 0.15)), ((X1 - 0.15, Z0 + 0.15), (X0 + 0.35, Z0 + 0.15))):
    length = math.hypot(bx - ax, bz - az)
    count = round(length / 1.8)
    for k in range(count + (bz == Z0 + 0.15 and bx < X1 - 1)):
        x, z = ax + (bx - ax) * k / count, az + (bz - az) * k / count
        house.lathe((x, 0, z), [(0.085, DECK - 0.1), (0.075, FLOOR + 1.0)], LOGS[k % 4], 5, 180)
    for h, r in ((0.95, 0.07), (0.5, 0.055)):
        house.pipe([(ax, FLOOR + h, az), (bx, FLOOR + h, bz)], r, LOGS[1], 5, 180)
    way_out = Vector((-(bz - az), 0, bx - ax)).normalized() * 0.07
    a, b = Vector((ax, FLOOR + 1.0, az)), Vector((bx, FLOOR + 1.0, bz))
    house.loft([[p - way_out, p + way_out, p + Y * 0.1] for p in (a, b)], SNOW, 180)
# A way trodden from the side door, and a heap shovelled from it.
house.loft([[Vector((x, y, z)) for x, y, z in ((X0 + 0.1, FLOOR - 0.06, 3.2), (X0 + 1.9, FLOOR - 0.06, 3.5), (X0 + 2.1, FLOOR - 0.06, 2.0), (X0 + 0.1, FLOOR - 0.06, 1.95))],
            [Vector((x, y, z)) for x, y, z in ((X0 + 0.1, FLOOR + 0.03, 3.2), (X0 + 1.9, FLOOR + 0.03, 3.5), (X0 + 2.1, FLOOR + 0.03, 2.0), (X0 + 0.1, FLOOR + 0.03, 1.95))]], '#d5dde6')
# The skis leaning by the door, a shovel, and a sledge on end against the wing.
for k, tone in enumerate(('#c4402f', '#2f6aa8', '#e0b23a', '#3f8a5a')):
    for j in (0, 1):
        x = 7.42 + k * 0.17 + j * 0.075
        house.beam((x, 0.0, DEEP + 0.62 + 0.04 * (k % 2)), (x + 0.02, 1.78 + 0.06 * (k % 3), DEEP + 0.1), 0.065, 0.025, tone, up=(0, 0, 1))
house.beam((11.15, 0.1, DEEP + 0.6), (11.1, 1.5, DEEP + 0.1), 0.05, 0.05, '#a47a4c', up=(0, 0, 1))
house.beam((11.17, -0.1, DEEP + 0.68), (11.15, 0.34, DEEP + 0.54), 0.3, 0.03, IRON, up=(0, 0, 1))
for x in (-1.3,):
    foot, head = Vector((x, 0.0, WALL_FRONT + 0.62)), Vector((x + 0.05, 1.1, WALL_FRONT + 0.2))
    for s in (-0.17, 0.17):
        house.beam(foot + Vector((s, 0, 0)), head + Vector((s, 0, 0)), 0.035, 0.07, '#a8382c', up=(0, 0, 1))
    for t in (0.2, 0.4, 0.6, 0.8):
        here = foot.lerp(head, t) + Vector((0, 0.02, 0.04))
        house.beam(here + Vector((-0.2, 0, 0)), here + Vector((0.2, 0, 0)), 0.02, 0.1, '#b98d5d')
whole = house.node('loghotel')

# --- The far shape --------------------------------------------------------------------------------------------------------------
plain = House()
# The arched ways are niches here too, so that their doors and the glass in them lie as deep.
niches = {n: [Opening(rect(at - wide / 2, 0.16 if n == 0 else 0.95, at + wide / 2, 2.25), [(0.0, 0.0, FOOTING), (0.0, -deep, FOOTING)], DARKWOOD) for at, wide, deep in found]
          for n, found in ((0, [(along(front, x=9.5), 2.0, 1.15)]), (1, [(along(right, z=2.6), 1.6, 1.0), (along(right, z=0.1), 1.6, 1.0)]))}
block(plain, offset(HOUSE, 0.05), -0.95, 3.4, STONES[4], niches)
block(plain, offset(WING, 0.1), LOW - 0.05, 3.4, LOGS[0])
block(plain, offset(WING, 0.16), -0.9, LOW, FOOTING)
for z in (WALL_FRONT + 0.35, WALL_BACK - 0.35):
    plain.box((TIP + 0.34, -0.5, z - 0.3), (TIP + 0.94, 0.3, z + 0.3), STONES[1])
    plain.box((TIP + 0.5, 0.2, z - 0.14), (TIP + 0.78, 3.0, z + 0.14), LOGS[2], soft=True)
plain.box((WEST - 1.0, -0.4, 0.2), (WEST - 0.14, 0.33, 1.6), FOOTING)
mantle(plain, roofs(0.1, 0.1, 0.1, 0.1), -0.25, 0.45, SNOW)
for sz in (1, -1):
    at = Place((CX, 0, sz * (BACK - RUN)), (sz, 0, 0))
    plain.plate(at, [(-4.2, BASE - 0.3), (4.2, BASE - 0.3), (0, RIDGE - 0.15)], -0.3, 0.03, BOARDS[0])
lidded(plain, loft, 1.95, 4.2, 6.5, 1.6, 0.42, over=0.75, plain=True)
plain.box((-2.05, 4.12, 0.0), (2.05, 4.85, 0.92), DARKWOOD, loft)
lidded(plain, side, 1.6, 4.8, 6.5, 1.45, 0.55, plain=True)
for sz in (1, -1):
    for x in (-8.0, -5.1, -2.2):
        lidded(plain, Place((x, 0, WZ + sz * (WIDE - 1.5 / WING_SLOPE)), (sz, 0, 0)), 0.85, 4.1, 5.65, 1.7, 0.4, plain=True)
for x, z, low, top, half in STACKS:
    plain.box((x - half, low, z - half), (x + half, top + 0.72, z + half), STONES[0])
block(plain, TERRACE, -0.8, DECK + 0.24, STONES[0])
plain.box((8.15, -0.5, DEEP), (10.85, 0.16, DEEP + 1.55), CAP)
plain.box((-0.45, -0.3, DEEP), (7.25, 0.58, DEEP + 0.5), STONES[0])
far = plain.node('far')

bake_shade([whole], reach=1.3, darkest=0.5)
bake_shade([far], reach=1.5, darkest=0.6)
take_after(far, [whole], finest=2.5)
export('landmark', __file__)
