# The forester's lodge: a long low plastered house under a hipped roof of red tiles, and before its door a porch on four
# columns of granite, its gable boarded dark, with a pair of antlers on it. Green gutters, flowers in every window.
#
# Traced from the forester's house at Zaječiny by Kunvald in the Eagle Mountains (three photographs on Wikimedia Commons:
# along its front from either side of the porch, and across the field). What was measured from them, its windows being
# 0.95 m wide:
#   the walls     3.85 m high on a footing of 0.55 with a green band over it; a white band of 0.65 under the eaves and
#                 white strips at the corners and beside the porch; the windows 1.5 m high, in two lights and a top light
#   the porch     5.9 m across and 3 m deep: columns of 0.42 m, thinner towards the top under a square capital, 3 m high;
#                 over them boards upright from 3 m to the roof, cut in points along their foot, a small dark window in the
#                 gable and the antlers under it; the door in an arch of sandstone
#   the roof      38 degrees, hipped at both ends, the porch's ridge running back into it with a broad green valley on
#                 either side; two stacks of pale brick, one with a lid on four legs
#   the shed      of grey boards with two doors under patched sheets of tin, at the house's left
# The real one has nine windows in a row and is 20 m long: here it has three fewer, to stand in its yard. Its back and its
# left end are not in the photographs: they have the same windows, and a plank door at the back.
#
#   house     all of it but
#   shed      the shed, whose own ground it stands on
#   far.*     the same walls and roofs in plain shapes, the porch on its columns
#
# Its origin is on the ground in the middle of the walls, which are 15.2 m by 9; the porch towards +Z.
#
# Blender -b --factory-startup -P models/forestlodge.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Opening, Place, chance, rect, toned, walls, window  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLASTER, WHITE, FOOTING, GREEN = '#ebe2bd', '#f4f0e4', '#a8a298', '#34704f'
TILES, RIDGE, SOFFIT = ['#b9623f', '#c26b46', '#ad5a3a', '#bd6742'], '#a4593d', '#8f6f4e'
BOARD, BATTEN, STONE, CAPITAL = '#43352c', '#35291f', '#aaa294', '#b5ad9f'
SANDSTONE, DOOR, FRAME, BRICK, TIN = '#bfa67e', '#5c3a29', '#f2efe6', '#bfa684', '#5b5a57'
ANTLER, SKULL = '#d9cdb6', '#ece5d5'
LEAF, RED, PINK, POT, TROUGH = ['#4f7a3c', '#5f8a45', '#456d37'], '#c8392f', '#d9697c', '#b0663f', '#8d7a62'
OLD, SHEET, RUST = ['#7b7066', '#857a6e', '#70665c'], '#9aa0a0', '#96705a'

W, D = 7.6, 4.5                    # half the walls
BASE, EAVE, OVER = 0.55, 3.85, 0.5
RISE = 0.78                        # how much the roof climbs for each metre in
TOP = EAVE + RISE * (D + OVER)
PX, PZ, HEAD = 2.95, D + 3.0, 3.0  # the porch: half its width, its front, the heads of its columns
PSLOPE, PWIDE = 0.66, PX + 0.35
PEAK = 5.95
PLOW = PEAK - PSLOPE * PWIDE
BACKTO = D + OVER - (PEAK - EAVE) / RISE
Y = Vector((0, 1, 0))
PLACES = walls(W * 2, D * 2)

start()
house = House()


# --- The walls, with their windows and the ways in.
def light(place, u, pick, v=2.05, width=0.95, height=1.5):
    """One window: two lights and a top light in a white frame, set back in the plaster over a green sill."""
    opening, finish = window(place, u, v, width, height, PANES[pick % len(PANES)] if pick is not None else DARK, FRAME, border=0.08, wall=toned(PLASTER, 0.9), deep=0.13, plain=True)

    def both():
        finish(house)
        deep = -0.13
        house.bar(place(u - width / 2, v + 0.3, deep), place(u + width / 2, v + 0.3, deep), place.out, 0.09, 0.05, FRAME)
        house.bar(place(u, v - height / 2, deep), place(u, v + height / 2, deep), place.out, 0.07, 0.04, FRAME)
        house.sill(place, u - width / 2 - 0.12, u + width / 2 + 0.12, v - height / 2 - 0.08, 0.1, GREEN, thick=0.05)
    return opening, both


def arch(u, low, width, spring, rise, steps=6):
    half = width / 2
    return [(u - half, low), (u + half, low)] + [(u + math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * rise) for k in range(steps + 1)]


FRONT = [-6.45, -4.35, -1.75, 2.15, 4.35, 6.45]
openings, finish = {n: [] for n in PLACES}, []
for k, u in enumerate(FRONT):
    opening, both = light(PLACES['front'], u, k)
    openings['front'].append(opening)
    finish.append(both)
way = Opening(arch(0.35, BASE - 0.1, 1.12, 2.2, 0.56), [(0.2, 0.0, SANDSTONE), (0.2, 0.05, SANDSTONE), (0.0, 0.05, SANDSTONE), (0.0, -0.16, SANDSTONE)], DOOR, foot=False, arch=True)
openings['front'].insert(3, way)
for name, places in (('right', (-2.6, 0.3)), ('left', (-0.5, 2.6)), ('back', (-5.6, -3.2, 1.4, 5.2))):
    for k, u in enumerate(places):
        opening, both = light(PLACES[name], u, None if name == 'back' and k % 2 else k + 1)
        openings[name].append(opening)
        finish.append(both)
plank = Opening(rect(3.0, BASE - 0.1, 3.95, 2.5), [(0.1, 0.0, WHITE), (0.1, 0.03, WHITE), (0.0, 0.03, WHITE), (0.0, -0.1, WHITE)], GREEN, foot=False)
openings['back'].insert(3, plank)
faces = []
for name, place in PLACES.items():
    half = W if name in ('front', 'back') else D
    house.surface(faces, place, [(BASE - 0.1, -half, half), (EAVE, -half, half)], openings[name], PLASTER, ())
for y, flip in ((BASE - 0.1, 1), (EAVE, -1)):
    faces.append(([(-W, y, -D), (W, y, -D), (W, y, D), (-W, y, D)][::flip], PLASTER))
house.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])
for both in finish:
    both()


def ring(out, low, high, tone, top=None):
    house.box((-W - out, low, -D - out), (W + out, high, D + out), tone, top=top)


ring(0.1, -1.35, BASE, FOOTING, toned(FOOTING, 1.08))
ring(0.096, BASE, BASE + 0.07, GREEN)
# The band under the eaves and its moulding, and the strips at the corners and beside the porch.
ring(0.045, 3.2, EAVE - 0.01, WHITE)
ring(0.11, 3.58, 3.7, toned(WHITE, 0.97))
for name, place in PLACES.items():
    half = W if name in ('front', 'back') else D
    for u in [-half, half] + ([-PX - 0.1, PX + 0.1] if name == 'front' else []):
        s = 1 if u > 0 else -1
        near, far_ = (u - s * 0.4, u + s * 0.036) if abs(u) == half else (u - 0.17, u + 0.17)
        house.box((min(near, far_), BASE + 0.05, -0.05), (max(near, far_), 3.25, 0.032), WHITE, place)
# The door: its two leaves, a light over them and its step.
front = PLACES['front']
house.bar(front(0.35, BASE - 0.02, -0.16), front(0.35, 2.2, -0.16), front.out, 0.06, 0.05, toned(DOOR, 0.7))
house.box((-0.24, 2.17, -0.16), (0.94, 2.27, -0.08), toned(DOOR, 1.25), front)
for u in (0.07, 0.63):
    for v0, v1 in ((BASE + 0.1, 1.15), (1.3, 2.05)):
        house.box((u - 0.18, v0, -0.16), (u + 0.18, v1, -0.13), toned(DOOR, 1.2), front)
house.lamp(front, 1.35, 2.5, '#2f2f2c')


# --- The roofs.
def slopes(into, length, reach, rise, over, courses, pieces, tones):
    """A hipped roof over walls `length` and `reach` (half of each), its four slopes."""
    half = {0: length + over, 1: reach + over}
    slant = (reach + over) * math.hypot(1, rise)
    for n, (right, out) in enumerate(((Vector((1, 0, 0)), Vector((0, 0, 1))), (Vector((0, 0, -1)), Vector((1, 0, 0))),
                                      (Vector((-1, 0, 0)), Vector((0, 0, -1))), (Vector((0, 0, 1)), Vector((-1, 0, 0))))):
        along, run = half[n % 2], reach + over
        top = out * (half[1 - n % 2] - run) + Y * (EAVE - 0.02 + rise * run)
        into.slope(top - right * along, right, out * run - Y * (rise * run), along * 2, slant, tones, courses, pieces=pieces[n % 2], thick=0.07, step=0.045,
                   under=WHITE, edge=tones[2], salt=n * 7, trim=lambda s: run * (1 - s / slant))


slopes(house, W, D, RISE, OVER, 8, (4, 2), TILES)
# The round tiles on the ridge and down the hips.
LIFT = 0.11
ends = [Vector((s * (W - D), TOP + LIFT, 0)) for s in (-1, 1)]


def round_tiles(a, b, count, size=0.13):
    a, b = Vector(a), Vector(b)
    along = (b - a).normalized()
    side = along.cross(Y).normalized()
    up = side.cross(along)
    for k in range(count):
        rings = []
        for t, r in ((k / count - 0.01, size), ((k + 1) / count + 0.01, size * 0.84)):
            at = a + (b - a) * t
            rings.append([at + side * math.cos(q * math.pi / 3) * r * 1.2 + up * (math.sin(q * math.pi / 3) * r - 0.05 - 0.012 * (k % 2)) for q in range(4)])
        house.loft(rings, RIDGE if k % 2 else toned(RIDGE, 1.08), 70)


round_tiles(ends[0], ends[1], 5)
for s, at in zip((-1, 1), ends):
    for z in (-1, 1):
        round_tiles((s * (W + OVER), EAVE + LIFT + 0.04, z * (D + OVER)), at, 4)
# The porch's two slopes, running back under the tiles of the house.
slant = PWIDE * math.hypot(1, PSLOPE)
for s in (-1, 1):
    house.slope((0, PEAK, BACKTO - 0.2), (0, 0, 1), (s * PWIDE, -PSLOPE * PWIDE, 0), PZ + 0.42 - BACKTO + 0.2, slant, TILES, 6, pieces=2, thick=0.07, step=0.045,
                under=SOFFIT, edge=TILES[2], salt=30 + s)
    # The green sheet in the valley, a fold on either roof.
    low, high = Vector((s * (PEAK - EAVE) / PSLOPE, EAVE + 0.13, D + OVER)), Vector((0, PEAK + 0.13, BACKTO))
    to_house, to_porch = Vector((s * 0.34, 0, 0)), Vector((-s * 0.3, PSLOPE * 0.3, 0))
    rings = [[p + to_house + Y * 0.03, p - Y * 0.14, p + to_porch + Y * 0.03, p + Y * 0.05] for p in (low, high)]
    house.loft(rings, GREEN)
round_tiles((0, PEAK + LIFT - 0.01, BACKTO + 0.1), (0, PEAK + LIFT - 0.01, PZ + 0.44), 4, 0.12)

# --- The gutters and their pipes.
for s in (-1, 1):
    z = D + OVER
    house.gutter((s * (W + OVER), EAVE + 0.02, z + 0.02), (s * (PWIDE + 0.02), EAVE + 0.02, z + 0.02), (0, 0, 1), GREEN, 0.075)
    house.gutter((s * (W + OVER + 0.02), EAVE + 0.02, -z), (s * (W + OVER + 0.02), EAVE + 0.02, z), (s, 0, 0), GREEN, 0.075)
    house.gutter((s * (PWIDE + 0.02), PLOW + 0.02, D + OVER - 0.1), (s * (PWIDE + 0.02), PLOW + 0.02, PZ + 0.44), (s, 0, 0), GREEN, 0.07)
house.gutter((-W - OVER, EAVE + 0.02, -D - OVER - 0.02), (W + OVER, EAVE + 0.02, -D - OVER - 0.02), (0, 0, -1), GREEN, 0.075)
for x, z, sz in ((W - 0.14, D, 1), (-W + 0.14, -D, -1), (PX + 0.34, D, 1)):
    top = EAVE - 0.03 if abs(x) > 5 else PLOW
    house.pipe([(x, top, z + sz * (OVER + 0.03)), (x, top - 0.25, z + sz * 0.3), (x, top - 0.55, z + sz * 0.13), (x, 0.25, z + sz * 0.13), (x, 0.1, z + sz * 0.3)], 0.05, GREEN, 6)


# --- The stacks.
def stack(x, z, low, top, lid):
    house.box((x - 0.5, low, z - 0.36), (x + 0.5, top - 0.14, z + 0.36), BRICK)
    house.box((x - 0.56, top - 0.16, z - 0.42), (x + 0.56, top, z + 0.42), toned(BRICK, 1.08), top='#3a3531')
    if lid:
        for sx in (-1, 1):
            for sz in (-1, 1):
                house.box((x + sx * 0.44 - 0.025, top - 0.02, z + sz * 0.3 - 0.025), (x + sx * 0.44 + 0.025, top + 0.3, z + sz * 0.3 + 0.025), TIN)
        house.loft([[(x - 0.66, top + 0.28, z - 0.5), (x + 0.66, top + 0.28, z - 0.5), (x + 0.66, top + 0.28, z + 0.5), (x - 0.66, top + 0.28, z + 0.5)],
                    [(x - 0.3, top + 0.42, z - 0.15), (x + 0.3, top + 0.42, z - 0.15), (x + 0.3, top + 0.42, z + 0.15), (x - 0.3, top + 0.42, z + 0.15)]], TIN)
    # The green sheet round its foot.
    y = EAVE + RISE * (D + OVER - abs(z) - 0.36) + 0.1
    s = 1 if z > 0 else -1
    house.box((x - 0.6, y - 0.28, z - 0.46), (x + 0.6, y + 0.12, z + 0.46), GREEN)


stack(3.6, 1.0, 5.6, TOP + 0.75, True)
stack(-3.4, -0.9, 5.6, TOP + 0.6, False)

# --- The porch: columns, the boards over them, and a floor of slabs.
for x in (-2.62, -0.95, 0.95, 2.62):
    z = PZ - 0.22
    house.lathe((x, 0, z), [(0.25, -0.5), (0.25, 0.16), (0.215, 0.2), (0.215, 1.1), (0.185, HEAD - 0.2), (0.215, HEAD - 0.17), (0.215, HEAD - 0.12)], STONE, 9, 42)
    house.box((x - 0.29, HEAD - 0.12, z - 0.29), (x + 0.29, HEAD + 0.03, z + 0.29), CAPITAL, bevel=0.03)
house.box((-PX - 0.05, -0.5, D), (PX + 0.05, 0.16, PZ + 0.1), toned(FOOTING, 1.02), top='#b7b1a4')
house.box((-PX + 0.03, HEAD + 0.035, D - 0.05), (PX - 0.03, HEAD + 0.12, PZ - 0.05), SOFFIT)
gable = Place((0, 0, PZ), (1, 0, 0))
TEETH = 13
each = PX * 2 / TEETH
foot = []
for k in range(TEETH):
    u = -PX + each * k
    foot += [(u, HEAD + 0.04), (u + each / 2, HEAD - 0.07)]
foot.append((PX, HEAD + 0.04))
under = lambda u: PEAK - PSLOPE * abs(u) - 0.03
house.plate(gable, foot + [(PX, under(PX)), (0, under(0)), (-PX, under(PX))], -0.07, 0.0, BOARD)
for k in range(1, TEETH):
    u = -PX + each * k
    top = under(u) - 0.06
    for v0, v1 in ([(HEAD + 0.06, top)] if abs(u) > 0.42 else [(HEAD + 0.06, 4.38), (5.12, top)]):
        house.bar(gable(u, v0), gable(u, v1), gable.out, 0.05, 0.02, BATTEN)
for s in (-1, 1):
    side = Place((s * PX, 0, 0), (0, 0, -s))
    house.box((0.06 - PZ if s > 0 else D, HEAD + 0.02, -0.078), (-D if s > 0 else PZ - 0.06, PLOW + 0.22, -0.008), BOARD, side)
    for k in range(1, 7):
        u = -s * (D + (PZ - D) * k / 7)
        house.bar(side(u, HEAD + 0.05), side(u, PLOW + 0.1), side.out, 0.05, 0.02, BATTEN)
    # The tiles' edge up the gable, on a board.
    low, high = Vector((s * (PWIDE - 0.02), PLOW - 0.1, PZ + 0.36)), Vector((0, PEAK - 0.1, PZ + 0.36))
    house.loft([[p, p + Vector((0, 0, 0.05)), p + Vector((0, 0.17, 0.05)), p + Y * 0.17] for p in (low, high)], BATTEN)
# The little window in the gable, and the antlers on their shield under it.
house.box((-0.34, 4.4, 0.0), (0.34, 5.1, 0.05), '#4c5b48', gable)
house.plate(gable, rect(-0.27, 4.47, 0.27, 5.03), 0.04, 0.06, '#4c5b48', face=DARK)
house.bar(gable(0, 4.47, 0.055), gable(0, 5.03, 0.055), gable.out, 0.05, 0.03, '#4c5b48')
house.plate(gable, [(0, 3.5), (0.15, 3.68), (0.16, 3.95), (0, 4.05), (-0.16, 3.95), (-0.15, 3.68)], 0.0, 0.05, '#6a4a32')
house.loft([[gable(u, v, d) for u, v in ((-0.06, 3.62), (0.06, 3.62), (0.085, 3.86), (-0.085, 3.86))] for d in (0.03, 0.14)], SKULL, 60)
for s in (-1, 1):
    beam = [(0.05, 3.84, 0.1), (0.2, 3.9, 0.2), (0.42, 4.02, 0.28), (0.58, 4.2, 0.26), (0.64, 4.42, 0.2)]
    house.pipe([gable(s * u, v, d) for u, v, d in beam], 0.026, ANTLER, 5)
    for a, b in (((0.14, 3.88, 0.17), (0.17, 4.06, 0.34)), ((0.33, 3.97, 0.26), (0.36, 4.2, 0.36)), ((0.56, 4.18, 0.26), (0.77, 4.32, 0.28))):
        house.loft([[gable(s * (u + du), v + dv, d) for du, dv in ((-r, -r), (r, -r), (0, r))] for (u, v, d), r in ((a, 0.022), (b, 0.006))], ANTLER, 120)


# --- The flowers: a box in each window of the front, pots along the wall, and hollowed logs between the columns.
def plant(x, y, z, long, high, salt, bloom=RED, blooms=4, deep=0.2):
    """A low heap of leaves `long` along X, with flowers standing out of it."""
    rings = []
    for k in range(4):
        t = k / 3
        r = (0.55, 1.0, 0.92, 0.5)[k]
        rings.append([(x + (t - 0.5) * long, y + high * r * max(0.0, math.sin(a)) * (0.8 + 0.4 * chance(k, q, salt)), z + deep * r * math.cos(a) * (0.85 + 0.3 * chance(q, k, salt)))
                      for q, a in enumerate((-0.4, 0.5, 1.5, 2.6, 3.54))])
    house.loft(rings, [LEAF[(salt + q) % 3] for q in range(5)], 80)
    for k in range(blooms):
        t = (k + 0.5) / blooms
        r = 0.55 + 0.42 * math.sin(math.pi * t)
        at = Vector((x + (t - 0.5) * long * 0.85, y + high * r * (0.72 + 0.12 * chance(k, salt)), z + deep * r * (0.55 * chance(k, salt, 3) - 0.05)))
        r = 0.045 + 0.02 * chance(k, salt, 5)
        house.solid([([at + Vector(p) * r for p in tri], bloom) for tri in
                     (((1, 0, 0), (0, 0, -1), (0, 1, 0)), ((0, 0, -1), (-1, 0, 0), (0, 1, 0)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((1, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 0, -1)))], 180)


for k, u in enumerate(FRONT):
    house.box((u - 0.42, 1.23, D + 0.03), (u + 0.42, 1.39, D + 0.21), '#6b4a34')
    plant(u, 1.37, D + 0.13, 0.9, 0.26, k, PINK if k % 3 == 1 else RED, 3, 0.13)
for k, (x, z) in enumerate(((3.55, D + 0.38), (4.2, D + 0.42), (5.3, D + 0.36), (-3.7, D + 0.4))):
    r = 0.17 + 0.04 * chance(k, 6)
    house.lathe((x, 0, z), [(r * 0.75, -0.1), (r, 0.26), (r * 0.8, 0.27)], POT if k % 2 else '#9a958a', 7, 40)
    plant(x, 0.25, z, 0.46, 0.34, k + 9, RED, 2 * (k % 2), 0.2)
for k, x in enumerate((-1.78, 1.78)):
    y, z = 0.5, PZ - 0.25
    for s in (-1, 1):
        house.box((x + s * 0.3 - 0.09, 0.14, z - 0.14), (x + s * 0.3 + 0.09, 0.32, z + 0.14), STONE)
    house.pipe([(x - 0.48, y, z), (x + 0.48, y, z)], 0.21, TROUGH, 7)
    plant(x, y + 0.13, z, 0.86, 0.3, k + 15, PINK if k else RED, 4, 0.17)
body = house.node('house')

# --- The shed: old boards, two doors and a roof of tin sheets, some of them rusted.
SW, SD, SLOW, SHIGH = 2.6, 1.6, 2.15, 2.75
shed = House()
shed.solid([([Vector(p) for p in face], OLD[0]) for face in (
    [(-SW, -0.5, SD), (SW, -0.5, SD), (SW, SHIGH, SD), (-SW, SHIGH, SD)], [(SW, -0.5, -SD), (-SW, -0.5, -SD), (-SW, SLOW, -SD), (SW, SLOW, -SD)],
    [(SW, -0.5, SD), (SW, -0.5, -SD), (SW, SLOW, -SD), (SW, SHIGH, SD)], [(-SW, -0.5, -SD), (-SW, -0.5, SD), (-SW, SHIGH, SD), (-SW, SLOW, -SD)],
    [(-SW, SHIGH, SD), (SW, SHIGH, SD), (SW, SLOW, -SD), (-SW, SLOW, -SD)], [(-SW, -0.5, -SD), (SW, -0.5, -SD), (SW, -0.5, SD), (-SW, -0.5, SD)])])
for place, half, top, n in ((Place((0, 0, SD), (1, 0, 0)), SW, lambda u: SHIGH, 13), (Place((0, 0, -SD), (-1, 0, 0)), SW, lambda u: SLOW, 13),
                            (Place((SW, 0, 0), (0, 0, -1)), SD, lambda u: (SHIGH + SLOW) / 2 - u / SD * (SHIGH - SLOW) / 2, 8),
                            (Place((-SW, 0, 0), (0, 0, 1)), SD, lambda u: (SHIGH + SLOW) / 2 + u / SD * (SHIGH - SLOW) / 2, 8)):
    wide = half * 2 / n
    for k in range(n):
        if k % 3 == 1:
            continue
        u0, u1 = -half + wide * k + 0.012, -half + wide * (k + 1) - 0.012
        shed.plate(place, [(u0, -0.2), (u1, -0.2), (u1, top(u1) - 0.03), (u0, top(u0) - 0.03)], -0.01, 0.018 + 0.012 * chance(k, n), toned(OLD[k % 3], 0.94 + 0.12 * chance(k, half)))
doors = Place((0, 0, SD), (1, 0, 0))
for u in (-1.25, 1.2):
    shed.box((u - 0.62, 0.05, 0.0), (u + 0.62, 2.1, 0.06), toned(OLD[1], 0.9), doors)
    for v in (0.45, 1.65):
        shed.box((u - 0.6, v - 0.06, 0.05), (u + 0.6, v + 0.06, 0.09), OLD[2], doors)
    shed.box((u + 0.44, 1.02, 0.05), (u + 0.56, 1.1, 0.11), TIN, doors)
fall = (SHIGH - SLOW) / (2 * SD)
for k in range(5):
    x0, x1 = -SW - 0.25 + (SW * 2 + 0.5) * k / 5, -SW - 0.25 + (SW * 2 + 0.5) * (k + 1) / 5 + 0.05
    lift = 0.03 + 0.022 * (k % 2)
    a, b = SD + 0.35 - 0.012 * (k % 2), -SD - 0.3 + 0.012 * (k % 2)
    at = lambda z, by: SHIGH + (z - SD) * fall + lift + by
    shed.loft([[(x, at(z, by), z) for z, by in ((a, -0.03), (b, -0.03), (b, 0.02), (a, 0.02))] for x in (x0, x1)], (SHEET, RUST, toned(SHEET, 0.9), SHEET, toned(RUST, 1.1))[k])
shed_node = shed.node('shed')
bake_shade([body], reach=1.1, darkest=0.58)
bake_shade([shed_node], reach=1.0, darkest=0.58)

# --- From far off.
simple = House()
patch = lambda outline, tone: Opening(outline, [(0, 0, tone)], tone)
faces = []
for name, place in PLACES.items():
    half = W if name in ('front', 'back') else D
    holes = []
    for opening in openings[name]:
        us, vs = zip(*opening.outer)
        tone = SANDSTONE if opening is way else GREEN if opening is plank else FRAME
        holes.append(patch(rect(min(us), max(min(vs), BASE + 0.02), max(us), max(vs)), tone))
    simple.surface(faces, place, [(-1.35, -half, half), (BASE, -half, half)], [], FOOTING, ())
    simple.surface(faces, place, [(BASE, -half, half), (3.2, -half, half)], holes, PLASTER, ())
    simple.surface(faces, place, [(3.2, -half, half), (EAVE, -half, half)], [], WHITE, ())
for y, flip in ((-1.35, 1), (EAVE, -1)):
    faces.append(([(-W, y, -D), (W, y, -D), (W, y, D), (-W, y, D)][::flip], PLASTER))
simple.solid([([Vector(p) for p in corners], tone) for corners, tone in faces])


def lid(into, base, peak, tones, under, thick=0.12):
    """A roof in plain slopes: `base` its four corners at the eaves from the front left round, `peak` the two ends of its ridge, left and right."""
    (a, b, c, d), (l, r) = [Vector(p) for p in base], [Vector(p) for p in peak]
    up = Y * thick
    into.solid([([a + up, b + up, r + up, l + up], tones[0]), ([b + up, c + up, r + up], tones[1]), ([c + up, d + up, l + up, r + up], tones[0]), ([d + up, a + up, l + up], tones[1]),
                ([a, b, b + up, a + up], GREEN), ([b, c, c + up, b + up], GREEN), ([c, d, d + up, c + up], GREEN), ([d, a, a + up, d + up], GREEN), ([d, c, b, a], under)])


for sx in (-1, 1):
    for sz in (-1, 1):
        simple.box((min(sx * (W - 0.4), sx * (W + 0.036)), BASE, min(sz * (D - 0.4), sz * (D + 0.036))), (max(sx * (W - 0.4), sx * (W + 0.036)), 3.25, max(sz * (D - 0.4), sz * (D + 0.036))), WHITE)
X, Z = W + OVER, D + OVER
lid(simple, [(-X, EAVE, Z), (X, EAVE, Z), (X, EAVE, -Z), (-X, EAVE, -Z)], [(-(W - D), TOP, 0), (W - D, TOP, 0)], (TILES[0], TILES[3]), WHITE)
for s in (-1, 1):
    ring_ = [(0, PEAK), (s * PWIDE, PLOW), (s * PWIDE, PLOW + 0.12), (0, PEAK + 0.13)]
    simple.loft([[(x, y, z) for x, y in ring_] for z in (BACKTO, PZ + 0.42)], [SOFFIT, GREEN, TILES[0], TILES[0]], ends=BATTEN)
    low, high = Vector((s * (PEAK - EAVE) / PSLOPE, EAVE + 0.15, D + OVER)), Vector((0, PEAK + 0.15, BACKTO))
    simple.loft([[p + Vector((s * 0.34, 0.03, 0)), p - Y * 0.2, p + Vector((-s * 0.3, PSLOPE * 0.3, 0)), p + Y * 0.05] for p in (low, high)], GREEN)
simple.plate(gable, [(-PX, HEAD), (PX, HEAD), (PX, under(PX)), (0, under(0)), (-PX, under(PX))], -0.07, 0.01, BOARD)
simple.box((-PX, HEAD, D - 0.05), (PX, PLOW + 0.2, PZ - 0.06), BOARD)
for x in (-2.62, -0.95, 0.95, 2.62):
    simple.lathe((x, 0, PZ - 0.22), [(0.24, -0.5), (0.2, HEAD)], STONE, 6, 70)
simple.box((-PX - 0.05, -0.5, D), (PX + 0.05, 0.16, PZ + 0.1), FOOTING)
for x, z, top in ((3.6, 1.0, TOP + 0.98), (-3.4, -0.9, TOP + 0.6)):
    simple.box((x - 0.5, 5.6, z - 0.36), (x + 0.5, top, z + 0.36), BRICK)
for k, u in enumerate(FRONT):
    simple.box((u - 0.45, 1.24, D), (u + 0.45, 1.58, D + 0.24), LEAF[k % 3])
for x in (-1.78, 1.78):
    simple.box((x - 0.45, 0.16, PZ - 0.44), (x + 0.45, 0.9, PZ - 0.06), TROUGH, top=LEAF[0])
far = far_node(simple, 'far.house')
plain = House()
plain.loft([[(x, y, z) for z, y in ((SD + 0.03, -0.5), (SD + 0.03, SHIGH), (-SD - 0.03, SLOW), (-SD - 0.03, -0.5))] for x in (-SW - 0.02, SW + 0.02)], OLD[0])
for k in range(5):
    x0, x1 = -SW - 0.25 + (SW * 2 + 0.5) * k / 5, -SW - 0.25 + (SW * 2 + 0.5) * (k + 1) / 5
    plain.loft([[(x, SHIGH + (z - SD) * fall + by, z) for z, by in ((SD + 0.35, 0.01), (-SD - 0.3, 0.01), (-SD - 0.3, 0.07), (SD + 0.35, 0.07))] for x in (x0, x1)], (SHEET, RUST, SHEET, SHEET, RUST)[k])
far_shed = far_node(plain, 'far.shed')
seen_as([far], [body])
seen_as([far_shed], [shed_node])
export('landmark', __file__)
