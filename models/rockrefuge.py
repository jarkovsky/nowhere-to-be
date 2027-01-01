# The small refuge out on the plateau: one room of fieldstone under a hipped roof deep in snow, a porch before its door.
#
# Traced from the Rainer hut in the High Tatras, built in 1863 (ten photographs on Wikimedia Commons: the front from the
# path and from its corner, the porch and its doors from near, the whole of it from above in winter). What was measured
# from them, a door being 2 m high:
#   the walls    6.4 m by 5.2, of pale granite boulders, 2.35 m high and leaning in a little; no window in the front
#   the roof     hipped, at 36 degrees, with a short ridge and eaves 0.75 m out, boards of pale pine under them
#   the porch    a gable of its own on four dark posts with braces, its front closed with pale boards over the way in
#   the doors    dark shutters folded back from a pair of honey-coloured doors with six panes each
#   the chimney  a short one of stone at the back of the ridge
# The woodpile and the bench of a split log stand where they do there; the skis and the lamp are the game's, and so are
# the lit windows in its sides, which are shuttered in the photographs.
#
#   rockrefuge   all of it
#   far          the same walls and roofs in plain blocks; the game sets the windows' glass on them
#
# Its frame is that of REFUGE in src/world/alpine.js: the origin on the ground in its middle, the door to +Z.
#
# Blender -b --factory-startup -P models/rockrefuge.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block, offset  # noqa: E402
from kit.house import PANES, House, Opening, Place, chance, rect, window  # noqa: E402
from kit.peaks import logstack, masonry  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.peaks.winter import fieldstone, icicles, mantle  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#a9a599', '#b2ada0', '#a19d92', '#b5afa1', '#a6a094']
MORTAR, FOOTING = '#8c877c', '#8b867b'
DARKWOOD, BEAM = '#47352a', '#54402f'
PINE, HONEY = '#c39a66', '#b06a33'
SHINGLES, SNOW, IRON = '#50463d', '#eef3f8', '#3c3a38'

W, D, TOP = 3.2, 2.6, 2.58
OVER, EAVE, SLOPE = 0.75, 2.2, 0.76
RIDGE = EAVE + SLOPE * (D + OVER)
HALF_RIDGE = W - D  # the ridge runs as far as the hips at 45 degrees leave it
# The porch: half its width at the eaves, how far out it goes, where its eaves are and how steep it is.
PW, POUT, PEAVE, PSLOPE = 1.55, D + 1.75, 2.02, 0.62
PRIDGE = PEAVE + PSLOPE * PW


def hipped(by=0.0, by_in=0.0, waver=0.0):
    """The four slopes of the roof for mantle(), their edge `by` in from the eaves and that of the top `by_in`."""
    def corner(sx, sz):
        return tuple(Vector((sx * (W + OVER - b), EAVE + SLOPE * b, sz * (D + OVER - b))) for b in (by, by_in))

    def peak(sx):
        return (Vector((sx * HALF_RIDGE, RIDGE, 0)),) * 2

    out = []
    for n, (a, b, tops) in enumerate((((-1, 1), (1, 1), (1, -1)), ((1, 1), (1, -1), (1,)), ((1, -1), (-1, -1), (-1, 1)), ((-1, -1), (-1, 1), (-1,)))):
        ring = [corner(*a) + (True,)]
        inward = Vector((-(a[0] + b[0]) / 2, SLOPE, -(a[1] + b[1]) / 2))
        for k in range(4 if waver else 0):
            by_here = inward * (waver * chance(k, n, 2.6))
            ring.append(tuple(p.lerp(q, (k + 1) / 5) + by_here for p, q in zip(corner(*a), corner(*b))) + (True,))
        ring.append(corner(*b) + (False,))
        ring += [peak(sx) + (False,) for sx in tops]
        out.append(ring)
    return out


def porch_roof(house, low, high, out, colour, under=None, round_=0.0, in_=0.0):
    """The porch's two slopes in one piece, `low` to `high` over them and `out` past their edges, back into the roof."""
    def at(x):
        return PRIDGE - PSLOPE * abs(x)

    half = PW + 0.22 + out
    if round_:
        ring = [(-half, low), (-half, high - round_), (-half + 0.2, high), (0, high + 0.02), (half - 0.2, high), (half, high - round_), (half, low), (0, low)]
    else:
        ring = [(-half, low), (-half, high), (0, high), (half, high), (half, low), (0, low)]
    points = [(x, at(x) + by) for x, by in ring]
    tones = [colour] * (len(ring) - 2) + [under or colour] * 2
    house.loft([[Vector((x, y, z)) for x, y in points] for z in (D - 1.2, POUT + 0.25 + out)], tones, 42 if round_ else None, ends=colour)


start()
house = House()
WALLS = [(-W, D), (W, D), (W, -D), (-W, -D)]
front = Place((-W, 0, D), (1, 0, 0))
right = Place((W, 0, D), (0, 0, -1))
back = Place((W, 0, -D), (-1, 0, 0))
left = Place((-W, 0, -D), (0, 0, 1))
openings, finish, holes = {0: [], 1: [], 2: [], 3: []}, [], {0: [], 1: [], 2: [], 3: []}
DOOR = (W - 0.85, 0.12, W + 0.85, 2.08)
openings[0].append(Opening(rect(*DOOR), [(0.0, 0.0, DARKWOOD), (0.0, -0.3, DARKWOOD)], DARKWOOD, foot=True))
holes[0].append(DOOR)
for n, place, at, pick in ((1, right, D + 0.3, 1), (3, left, D + 0.9, 2)):
    opening, bars = window(place, at, 1.4, 0.8, 0.85, PANES[pick], HONEY, border=0.08, wall=BEAM, bars=(1, 1), deep=0.2, plain=True)
    openings[n].append(opening)
    finish.append(bars)
    us, vs = zip(*opening.outer)
    holes[n].append((min(us) - 0.04, min(vs) - 0.04, max(us) + 0.04, max(vs) + 0.04))
    for side in (-1, 1):
        house.box((at + side * 0.76 - 0.24, 0.92, 0.0), (at + side * 0.76 + 0.24, 1.88, 0.1), DARKWOOD, place)
        house.bar(place(at + side * 0.76 - 0.2, 1.06, 0.1), place(at + side * 0.76 + 0.2, 1.74, 0.1), place.out, 0.09, 0.03, BEAM)
    house.box((at - 0.72, 1.98, 0.0), (at + 0.72, 2.16, 0.14), BEAM, place)
block(house, WALLS, -0.9, TOP, MORTAR, openings)
for bars in finish:
    bars(house)
block(house, offset(WALLS, 0.12), -0.95, 0.1, FOOTING)
for n, place in enumerate((front, right, back, left)):
    length = (W if n % 2 == 0 else D) * 2
    fieldstone(house, place, rect(-0.06, -0.1, length + 0.06, 2.5), holes[n], STONES, size=(0.98, 1.2, 1.9, 1.2)[n], flat=0.66, out=0.07, salt=n * 4 + 2)
# The doors under the porch: a pair with six panes each, and the dark shutters folded back from them.
here = front.moved(u=W, d=-0.3)
house.box((-0.72, 0.1, -0.02), (0.72, 2.02, 0.07), HONEY, here)
for side in (-1, 1):
    u0, u1 = sorted((side * 0.1, side * 0.58))
    house.plate(here, rect(u0, 0.5, u1, 1.86), 0.0, 0.085, HONEY, face=PANES[0])
    house.bars(here, u0, 0.5, u1, 1.86, (1, 2), 0.085, HONEY, wide=0.06)
    low, high = sorted((side * 0.88, side * 1.34))
    house.box((low, 0.14, 0.05), (high, 2.02, 0.13), DARKWOOD, front.moved(u=W))
    for v in (0.5,):
        house.bar(front(W + low + 0.03, v, 0.13), front(W + high - 0.03, v, 0.13), front.out, 0.09, 0.03, BEAM)
# The porch on its posts: two against the wall and two before it, a beam over each pair and braces under those.
for side in (-1, 1):
    x = side * (PW - 0.1)
    for z in (D + 0.12, POUT - 0.12):
        house.box((x - 0.1, 0.02 if z < D + 1 else -0.3, z - 0.1), (x + 0.1, PEAVE + 0.02, z + 0.1), BEAM)
    house.box((x - 0.11, PEAVE - 0.06, D - 0.1), (x + 0.11, PEAVE + 0.12, POUT + 0.2), BEAM)
    house.beam((x, PEAVE - 0.55, POUT - 0.14), (x, PEAVE - 0.04, POUT - 0.66), 0.1, 0.12, BEAM)
    house.beam((x, PEAVE - 0.55, POUT - 0.12), (x - side * 0.5, PEAVE - 0.02, POUT - 0.12), 0.1, 0.12, BEAM, up=(0, 0, 1))
house.box((-PW - 0.1, PEAVE - 0.04, POUT - 0.22), (PW + 0.1, PEAVE + 0.12, POUT - 0.02), BEAM)
gable = Place((0, 0, POUT), (1, 0, 0))
house.plate(gable, [(-PW + 0.12, PEAVE + 0.06), (PW - 0.12, PEAVE + 0.06), (0, PRIDGE - 0.05)], -0.12, 0.02, PINE)
porch_roof(house, 0.0, 0.14, 0.0, SHINGLES, under=PINE)
porch_roof(house, 0.13, 0.5, -0.06, SNOW, round_=0.18)
# Flat stones before the door.
house.box((-1.5, -0.4, D - 0.02), (1.5, 0.1, D + 1.1), FOOTING)
house.box((-1.25, -0.4, D + 1.02), (1.35, 0.06, POUT + 0.35), STONES[2])
house.lamp(front.moved(d=0.05), W + 1.9, 1.75)
# --- The roof, its snow and its chimney -----------------------------------------------------------------------------------------
mantle(house, hipped(), -0.16, 0.0, SHINGLES, under=PINE)
mantle(house, hipped(0.06, 0.3, 0.16), -0.02, 0.46, SNOW, lip=0.2, crease=42)
cx, cz, head = -0.75, -0.45, RIDGE + 1.05
ring = [(cx - 0.36, cz + 0.36), (cx + 0.36, cz + 0.36), (cx + 0.36, cz - 0.36), (cx - 0.36, cz - 0.36)]
masonry(house, ring, [EAVE + 1.0, RIDGE + 0.3, RIDGE + 0.68, head], STONES, pitch=0.55, salt=30)
block(house, offset(ring, 0.1), head - 0.02, head + 0.1, FOOTING)
block(house, offset(ring, -0.12), head + 0.08, head + 0.3, '#2f2a27')
block(house, offset(ring, 0.05), head + 0.28, head + 0.38, FOOTING)
house.loft([[Vector((x, y, z)) for x, z in offset(ring, by)] for by, y in ((0.03, head + 0.37), (0.02, head + 0.5), (-0.12, head + 0.58))], SNOW, 50)
LIP = EAVE - 0.14
for n, (a, b, count) in enumerate((((-W - OVER + 0.1, LIP, D + OVER - 0.08), (-PW - 0.3, LIP, D + OVER - 0.08), 2), ((PW + 0.3, LIP, D + OVER - 0.08), (W + OVER - 0.1, LIP, D + OVER - 0.08), 2),
                                   ((W + OVER - 0.08, LIP, D + 0.5), (W + OVER - 0.08, LIP, -D - 0.5), 2), ((-W - OVER + 0.08, LIP, D + 0.5), (-W - OVER + 0.08, LIP, -D - 0.5), 2))):
    icicles(house, a, b, count, n + 5, longest=0.5)
# --- What stands by it: the bench of a split log on two boulders, the wood along the side, two pairs of skis ---------------------
for x in (1.95, 2.95):
    house.loft([[Vector((x + sx * s, y, D + 0.36 + sz * s * 0.9)) for sx, sz in ((-1, 1), (1, 1), (1, -1), (-1, -1))] for s, y in ((0.2, -0.25), (0.17, 0.4))], STONES[2], 60)
house.box((1.62, 0.39, D + 0.14), (3.3, 0.5, D + 0.58), BEAM, soft=True)
house.loft([[Vector((x, y, z)) for z, y in ((D + 0.17, 0.49), (D + 0.55, 0.49), (D + 0.5, 0.6), (D + 0.24, 0.62))] for x in (1.7, 3.22)], SNOW, 60)
logstack(house, Place((-W - 0.06, 0.0, -D + 0.1), (0, 0, 1)), 5, 3, ['#b98d5d', '#c79b69', '#a97e50'], '#6a4c36', width=0.33, deep=0.42, salt=7)
house.loft([[Vector((x, y, z)) for x, y in ((-W - 0.05, 0.74), (-W - 0.52, 0.74), (-W - 0.47, 0.88), (-W - 0.1, 0.9))][::-1] for z in (-D + 0.08, -D + 1.8)], SNOW, 60)
for k, tone in enumerate(('#2f6aa8', '#c4402f')):
    for j in (0, 1):
        x = -2.75 + 0.2 * k + 0.08 * j
        house.beam((x, 0.0, D + 0.5), (x + 0.02, 1.72 + 0.07 * k, D + 0.1), 0.065, 0.025, tone, up=(0, 0, 1))
whole = house.node('rockrefuge')

# --- The far shape --------------------------------------------------------------------------------------------------------------
plain = House()
block(plain, offset(WALLS, 0.12), -0.95, 0.1, FOOTING)
block(plain, offset(WALLS, 0.05), 0.05, 2.06, STONES[0], {0: [Opening(rect(W - 0.8, 0.12, W + 0.8, 2.06), [(0.0, 0.0, DARKWOOD), (0.0, -0.3, DARKWOOD)], HONEY)]})
for place, at in ((right, D + 0.3), (left, D + 0.9)):
    for u0, u1 in ((at - 1.0, at - 0.5), (at + 0.5, at + 1.0)):
        plain.box((u0, 0.92, 0.0), (u1, 1.88, 0.12), DARKWOOD, place)
mantle(plain, hipped(), -0.16, 0.05, SHINGLES, under=PINE)
mantle(plain, hipped(0.06, 0.06), 0.02, 0.42, SNOW)
porch_roof(plain, 0.0, 0.46, -0.03, SNOW)
plain.plate(gable, [(-PW + 0.1, PEAVE - 0.05), (PW - 0.1, PEAVE - 0.05), (0, PRIDGE - 0.05)], -0.12, 0.02, PINE)
for side in (-1, 1):
    x = side * (PW - 0.1)
    plain.box((x - 0.11, -0.3, POUT - 0.22), (x + 0.11, PEAVE + 0.1, POUT), BEAM)
    plain.box((min(x, side * 0.87), 0.1, D), (max(x + side * 0.1, side * 0.87), PEAVE + 0.1, D + 0.2), DARKWOOD)
plain.box((-1.5, -0.4, D), (1.5, 0.1, POUT + 0.35), FOOTING)
plain.box((cx - 0.38, EAVE + 1.0, cz - 0.38), (cx + 0.38, head + 0.36, cz + 0.38), STONES[0])
plain.box((cx - 0.4, head + 0.35, cz - 0.4), (cx + 0.4, head + 0.55, cz + 0.4), SNOW, soft=True)
plain.box((1.62, 0.3, D), (3.3, 0.6, D + 0.58), BEAM)
plain.box((-W - 0.5, -0.05, -D + 0.1), (-W, 0.86, -D + 1.8), PINE)
far = plain.node('far')

bake_shade([whole], reach=1.0, darkest=0.64)
bake_shade([far], reach=1.0, darkest=0.6)
take_after(far, [whole], finest=2.0, within=16)
export('landmark', __file__)
