# The inn of a village of the foothills: a long house of hewn logs whitewashed all over, under a deep roof of thatch
# with boards along its ridge, the eaves carried on posts with braces to both sides along the front. A wing stands out
# from the left end of the front, its own small gable boarded in a chevron, and the door is in the corner between them.
#
# Traced from the old inn of Záměl, house No. 27 (Rychnov nad Kněžnou District), from photographs on Wikimedia Commons:
# "Záměl 2020 - 04.jpg" from the front with the wing, "Záměl 2020 - 03.jpg" and "Záměl, stará hospoda.JPG" three-quarter
# from the right, "Záměl 2020 - 10.jpg" square on to the right gable, and "Záměl - čp. 27.jpg" from the left end through
# the trees. Taken from them, with the door's 2.0 m as the measure:
#   - the long house 12.4 by 7.2 m, its footing 0.5 m, the wall 2.15 m over that, the ridge at 7 m, both roofs at 45°
#   - the right end half hipped, boarded upright under the hip; the left end a full gable
#   - the wing 4.6 m wide and 2.9 m out, its ridge at 5.5 m, a skirt of sheet along the foot of its gable
#   - windows 0.75 by 1.1 m with dark sashes, the wing's one 0.95 by 1.15 m in a green frame; five posts along the front
#   - a whitewashed chimney near the middle with a round hood
#   - the back is hidden by trees and has plain windows. No sign hangs there today: this one is made up
#
#   body, roof    all of it in its own colours
#
# Blender -b --factory-startup -P models/thatchinn.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, chance, rect, toned, walls as walls_of  # noqa: E402
from kit.lakeland import casement, log_ring, slab  # noqa: E402
from kit.village import cowl, said  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D, SILL, TOP = 12.4, 7.2, 0.5, 2.65
OVER, ENDS, THICK = 0.75, 0.4, 0.33
RUN = D / 2 + OVER
LOW, RIDGE = 2.55, 7.0
PITCH = (RIDGE - LOW) / RUN
# The hip over the right end comes down to here.
HIP = 5.15
L, R = -W / 2 - ENDS, W / 2 + ENDS
SET = 1.35
# The wing: its middle, half its width, how far its front is from the middle of the long house.
WX, WH, WZ = -3.86, 2.3, D / 2 + 2.9
WRUN = WH + 0.6
WRIDGE = LOW + WRUN * PITCH
LOGS = ['#e6e3da', '#dcd8cd', '#ece9e1', '#d6d2c6']
CHINK, STONE, POST = '#b9b4a6', '#a09889', '#d3cec1'
BOARDS = ['#dfdad0', '#cfcabf', '#e6e2d9', '#c6c2b8']
GREY = ['#a9aaa5', '#bcbcb6', '#9fa09b']
# Weathered thatch, and the ends of its straw where it is cut: along the eaves, up the gables and at the foot of each course.
THATCH = ['#685e53', '#70665b', '#62584e', '#6c6156']
CUT = '#8f806a'
RIDGING, SOFFIT, BROWN, GREEN = '#a29b8f', '#4c3f33', '#43342a', '#56624f'
SHEET, IRON = '#6e7c86', '#2f2f30'

start()
body, thatch = House(), House()
on = walls_of(W, D)
FRONT = on['front']
WING = walls_of(2 * WH, 2 * WZ, WX)
GABLE = WING['front']

# --- The walls of logs on their stone, and what is nailed onto them -----------------------------------------------------
count = 6
pitch = (TOP - SILL) / count
courses = [(SILL + k * pitch, SILL + (k + 1) * pitch - 0.03) for k in range(count)]
log_ring(body, W - 0.03, D - 0.03, courses, LOGS, CHINK, proud=0.015, round_by=0.03, salt=3)
log_ring(body, 2 * WH - 0.03, 3.5, courses, LOGS, CHINK, x=WX, z=WZ - 1.765, proud=0.015, round_by=0.03, salt=8)
body.box((-W / 2 - 0.08, -1.0, -D / 2 - 0.08), (W / 2 + 0.08, SILL + 0.01, D / 2 + 0.08), STONE, bevel=0.04)
body.box((WX - WH - 0.1, -1.0, D / 2), (WX + WH + 0.1, SILL + 0.015, WZ + 0.1), toned(STONE, 1.04), bevel=0.04)


def window(place, u, glass, wide=0.8, high=1.12, casing=BROWN, v=1.68, bars=(1, 2)):
    casement(body, place, u, v, wide, high, glass, casing, toned(BROWN, 0.85), out=0.06, border=0.07, deep=0.05, inset=0.03, bars=bars, back=0.4)


for u, glass in ((2.0, PANES[1]), (4.75, PANES[0])):
    window(FRONT, u, glass)
window(GABLE, 0.0, PANES[2], 1.0, 1.2, GREEN)
window(WING['right'], 1.5 - WZ, PANES[3], 0.75, 0.9, GREEN, bars=(1, 0))
for u, glass in ((-1.3, DARK), (1.3, PANES[1])):
    window(on['right'], u, glass, bars=(1, 1))
window(on['left'], 1.2, DARK, bars=(1, 1))
for u, glass in ((-3.6, PANES[3]), (0.2, DARK), (3.8, PANES[0])):
    window(on['back'], u, glass, bars=(1, 0))
# White boards up the corners of the logs.
for x, z in ((-W / 2, -D / 2), (W / 2, -D / 2), (W / 2, D / 2), (WX - WH, WZ), (WX + WH, WZ)):
    body.box((x - 0.07, SILL, z - 0.07), (x + 0.07, TOP, z + 0.07), POST)

# The door in the corner by the wing: two leaves of brown panels with a light over them, and its steps.
AT = -0.75
body.box((AT - 0.65, SILL - 0.02, -0.02), (AT + 0.65, 2.58, 0.07), BROWN, FRONT)
body.box((AT - 0.5, 2.24, 0.0), (AT + 0.5, 2.48, 0.09), BROWN, FRONT, top=BROWN)
body.plate(FRONT, rect(AT - 0.46, 2.26, AT + 0.46, 2.46), 0.0, 0.1, BROWN, face=PANES[2])
for side in (-1, 1):
    for low, high in ((0.62, 1.2), (1.3, 2.1)):
        u0, u1 = sorted((AT + side * 0.07, AT + side * 0.45))
        body.box((u0, low, 0.0), (u1, high, 0.1), toned(BROWN, 1.3), FRONT)
body.box((AT - 0.8, -1.0, 0.0), (AT + 0.8, SILL - 0.06, 0.55), toned(STONE, 1.06), FRONT)
body.box((AT - 0.95, -1.0, 0.5), (AT + 0.95, SILL - 0.25, 0.95), STONE, FRONT)
body.lamp(FRONT, AT + 0.95, 2.05)

# --- The posts along the front and the beam on them, the ends of the joists ------------------------------------------------
OUT = 0.42
beam = 2.42
body.box((-1.6, beam, OUT - 0.08), (W / 2 + 0.05, beam + 0.17, OUT + 0.08), POST, FRONT)
for k, u in enumerate((0.35, 1.25 + 1.9, 5.95)):
    body.box((u - 0.07, -1.0, OUT - 0.07), (u + 0.07, beam, OUT + 0.07), POST, FRONT)
    for side in (-1, 1):
        if u + side * 0.6 > W / 2 or u + side * 0.6 < AT + 0.8:
            continue
        body.beam(FRONT(u, beam - 0.62, OUT), FRONT(u + side * 0.58, beam + 0.02, OUT), 0.07, 0.09, POST)

# --- The roof space: boards upright at both ends, a chevron of them in the gable of the wing -----------------------------------
inner = RUN - 0.3
apex = RIDGE - 0.06


def under_roof(z):
    """How high the boards of a gable go at `z` from the ridge."""
    return RIDGE - 0.05 - abs(z) * PITCH


half = inner - 0.1
hz = (RIDGE - HIP) / PITCH
# The boards of that end go up to the underside of the hip, which is higher here, in from its edge.
UNDER_HIP = 5.5
cut = (RIDGE - 0.05 - UNDER_HIP) / PITCH
section = [(-half, TOP - 0.04), (half, TOP - 0.04)]
body.loft([[Vector((x, y, z)) for z, y in section + [(cut, UNDER_HIP), (0, top), (-cut, UNDER_HIP)]]
           for x, top in ((-W / 2 - 0.06, RIDGE - 0.05), (R - SET - 0.25, RIDGE - 0.05), (W / 2 + 0.06, UNDER_HIP))], [SOFFIT] + [BOARDS[1]] * 4, ends=BOARDS[1])


def boarded(at, heights, low, salt):
    """Upright boards over a gable as one solid: `heights` are the joints between them, (across, how high there)."""
    thick = 0.05
    faces = [([at(u, low, -thick) for u in (heights[0][0], heights[-1][0])] + [at(u, v, -thick) for u, v in heights[::-1]], BOARDS[1]),
             ([at(heights[0][0], low, d) for d in (-thick, 0)] + [at(u, low, 0) for u, _ in heights[1:]] + [at(heights[-1][0], low, -thick)], BOARDS[1])]
    for k, ((u0, v0), (u1, v1)) in enumerate(zip(heights, heights[1:])):
        tone = BOARDS[int(chance(k, salt, 2.3) * 4)]
        faces.append(([at(u0, low, 0), at(u1, low, 0), at(u1, v1, 0), at(u0, v0, 0)], tone))
        faces.append(([at(u0, v0, 0), at(u1, v1, 0), at(u1, v1, -thick), at(u0, v0, -thick)], tone))
    for u, v in (heights[0], heights[-1]):
        faces.append(([at(u, low, 0), at(u, v, 0), at(u, v, -thick), at(u, low, -thick)], BOARDS[1]))
    body.solid(faces)


n, edge = 6, half - 0.02
joints = [edge * k / n for k in range(-n, n + 1)]
boarded(on['left'].moved(d=0.1), [(u, under_roof(u)) for u in joints], TOP, 2)
joints = sorted([u for u in joints if abs(abs(u) - cut) > 0.12] + [-cut, cut])
boarded(on['right'].moved(d=0.1), [(u, min(under_roof(u), UNDER_HIP)) for u in joints], TOP, 5)

wing_half, foot = WRUN - 0.28, TOP + 0.12
wtop = foot + wing_half * PITCH
body.loft([[Vector((WX + a, y, z)) for a, y in ((-wing_half, foot - 0.16), (wing_half, foot - 0.16), (wing_half, foot), (0, wtop), (-wing_half, foot))] for z in (D / 2 - 0.05, WZ + 0.1)],
          [SOFFIT, GREY[0], SOFFIT, SOFFIT, GREY[0]], ends=GREY[0])


def clipped(shape, inside):
    """`shape` cut to where `inside(point)` is not below nought."""
    kept = []
    for p, q in zip(shape, shape[1:] + shape[:1]):
        a, b = inside(p), inside(q)
        if a >= 0:
            kept.append(p)
        if (a >= 0) != (b >= 0):
            t = a / (a - b)
            kept.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return kept


collar = foot + (wtop - foot) * 0.66
face = GABLE.moved(d=0.1)
for side in (-1, 1):
    triangle = [(0.02, foot + 0.02), (wing_half - 0.05, foot + 0.02), ((wtop - collar) / PITCH, collar), (0.02, collar)]
    steps = [-9, -1.2, -0.45, 0.3, 9]
    for k, (a, b) in enumerate(zip(steps, steps[1:])):
        shape = clipped(clipped(triangle, lambda p: (p[1] - foot) - p[0] - a - 0.006), lambda p: b - 0.006 - (p[1] - foot) + p[0])
        if len(shape) > 2:
            body.plate(face, [(side * u, v) for u, v in shape], -0.01, 0.03, GREY[(k + (side > 0)) % 3])
body.box((-(wtop - collar) / PITCH - 0.1, collar - 0.07, 0.0), ((wtop - collar) / PITCH + 0.1, collar + 0.07, 0.07), BOARDS[1], face)
# The skirt of sheet over the wing's front wall.
body.loft([[GABLE(u, v, d) for d, v in ((0.05, foot + 0.1), (0.62, foot - 0.16), (0.62, foot - 0.21), (0.05, foot - 0.02))] for u in (-WRUN - 0.05, WRUN + 0.05)], SHEET)


# --- The thatch --------------------------------------------------------------------------------------------------------------------
STEP = 0.085


def laid(rows, tones, thick=THICK, salt=0, step=STEP):
    """A sheet of thatch `thick` over `rows` of points, from the eaves up and each from left to right, as one solid: in courses
    from row to row, each of patches of `tones`, whose cut foot stands `step` proud of the course it lies on."""
    rows = [[Vector(p) for p in row] for row in rows]
    out = (rows[0][-1] - rows[0][0]).cross(rows[-1][0] - rows[0][0]).normalized()
    out = out if out.y > 0 else -out
    over = []
    for one, two in zip(rows, rows[1:]):
        over += [[p + out * (thick + step) for p in one], [p + out * thick for p in two]]
    faces = []
    for k in range(0, len(over), 2):
        one, two = over[k], over[k + 1]
        for i in range(len(one) - 1):
            faces.append(([one[i], one[i + 1], two[i + 1], two[i]], tones[int(chance(k, i, salt + 1.3) * len(tones))]))
        if k and step:
            faces.append((over[k - 1] + one[::-1], toned(CUT, 0.8)))
    if not step:
        over = over[:1] + over[1::2]
    left, right = [row[0] for row in rows], [row[-1] for row in rows]
    faces.append((left[:1] + right + left[:0:-1], SOFFIT))
    for under, above in (([rows[0][0], rows[0][-1]], over[0]), ([rows[-1][0], rows[-1][-1]], over[-1]), (left, [row[0] for row in over]), (right, [row[-1] for row in over])):
        faces.append((under + above[::-1], CUT))
    thatch.solid(faces)


def along(x0, x1, y, side, parts):
    z = side * (RIDGE - y) / PITCH
    return [(x0 + (x1 - x0) * k / parts, y, z) for k in range(parts + 1)]


def roofs(parts, tones, rises, **how):
    """The two slopes of the long house; the hip is laid by itself."""
    for side in (-1, 1):
        rows = [along(L, R, LOW + (HIP - LOW) * t, side, parts) for t in rises] + [along(L, R - SET, RIDGE, side, parts)]
        laid(rows, tones, salt=side, **how)


roofs(2, THATCH, (0.0, 0.34, 0.68, 1.0))
hip = [(R + 0.12, HIP - 0.2, hz + 0.12), (R - SET, RIDGE, 0.0), (R + 0.12, HIP - 0.2, -hz - 0.12)]
low, peak, far_low = (Vector(p) for p in hip)
peaks = [peak + Vector((0, 0, side * 0.05)) for side in (1, -1)]
laid([[low.lerp(peaks[0], t), far_low.lerp(peaks[1], t)] for t in (0.0, 0.42, 1.0)], THATCH[1:], salt=2)
# The thatch is rounded over the edges of the hip.
lift = THICK * 1.25
for side in (-1, 1):
    thatch.beam((R + 0.05, HIP + lift - 0.2, side * (hz + 0.06)), (R - SET, RIDGE + lift, 0), 0.34, 0.12, THATCH[3])
# The wing's two slopes run back into the long house's, along a valley.
for side in (-1, 1):
    back_low, back_top = RUN - 0.3, (RIDGE - WRIDGE) / PITCH - 0.3
    rows = [[(WX + side * WRUN * (1 - t), LOW + (WRIDGE - LOW) * t, z) for z in (back_low + (back_top - back_low) * t, WZ + 0.45)]
            for t in (0.0, 0.36, 0.7, 1.0)]
    laid(rows, THATCH, 0.24, salt=side + 5)


def ridging(made, start, stop, way, high, wide=0.72, tone=RIDGING, pieces=5):
    """Boards lapped along a ridge that runs `way` at the height `high`, two courses a side, each of boards end to end."""
    across = Vector((way.z, 0, way.x))
    for side in (-1, 1):
        down = (across * side - Vector((0, PITCH, 0))).normalized()
        out = way.cross(down).normalized()
        out = out if out.y > 0 else -out
        for k, (a, b, rise) in enumerate(((-0.1, wide * 0.55, 0.085 + STEP), (wide * 0.5, wide, 0.045 + STEP))):
            # The lower course ends a little short of the upper one, which laps over it.
            one, two = start + way * 0.03 * k, stop - way * 0.03 * k
            count = 1 if k else pieces
            at = [one.lerp(two, j / count) for j in range(count + 1)]
            foot, head = [[p + down * d + Vector((0, high, 0)) for p in at] for d in (b, a)]
            faces = [([foot[j] + out * rise, foot[j + 1] + out * rise, head[j + 1] + out * rise, head[j] + out * rise],
                      toned(tone, 0.84 + 0.2 * chance(j, k, side + 3.1))) for j in range(count)]
            faces.append(([foot[0], foot[-1], head[-1], head[0]], tone))
            for line in (foot, head, [foot[0], head[0]], [foot[-1], head[-1]]):
                faces.append(([line[0], line[-1]] + [p + out * rise for p in line[::-1]], toned(tone, 0.7)))
            made.solid(faces)
    # What is under them along the very top, where the two sheets of thatch leave a notch.
    made.beam(start + way * 0.06 + Vector((0, high - 0.16, 0)), stop - way * 0.06 + Vector((0, high - 0.16, 0)), 0.5, 0.3, THATCH[2], soft=False)


up = math.hypot(1, PITCH)
ridging(thatch, Vector((L - 0.04, 0, 0)), Vector((R - SET + 0.1, 0, 0)), Vector((1, 0, 0)), RIDGE + THICK * up)
ridging(thatch, Vector((WX, 0, (RIDGE - WRIDGE) / PITCH - 0.5)), Vector((WX, 0, WZ + 0.5)), Vector((0, 0, 1)), WRIDGE + 0.24 * up, 0.6, pieces=3)

# --- The chimney, and the sign on its bracket at the front's right end ----------------------------------------------------------------
CX, CZ, HEAD = 1.0, -0.35, RIDGE + 1.05
body.box((CX - 0.34, RIDGE - 0.9, CZ - 0.3), (CX + 0.34, HEAD, CZ + 0.3), '#d8d2c4')
body.box((CX - 0.4, HEAD - 0.04, CZ - 0.36), (CX + 0.4, HEAD + 0.06, CZ + 0.36), '#a8a294')
cowl(body, CX, CZ, HEAD + 0.05, 0.6, 0.56, '#cfc8b8')
SX, SY, SZ = 5.95, 2.0, D / 2 + 1.25
body.box((SX - 0.03, 2.5, D / 2 + OUT), (SX + 0.03, 2.56, SZ + 0.45), IRON)
body.beam((SX, 2.1, D / 2 + OUT + 0.06), (SX, 2.5, D / 2 + OUT + 0.5), 0.04, 0.04, IRON)
disc = [(SZ + 0.42 * math.cos(math.pi * (k + 0.5) / 4), SY + 0.42 * math.sin(math.pi * (k + 0.5) / 4)) for k in range(8)]
body.loft([[Vector((SX + a, v, z)) for z, v in disc] for a in (-0.03, 0.03)], '#3f5f78', 50)
for side in (-0.2, 0.2):
    body.box((SX - 0.012, SY + 0.34, SZ + side - 0.012), (SX + 0.012, 2.52, SZ + side + 0.012), IRON, soft=True)
# A mug of beer on both its faces: one block through the board for the beer, one for its head, one for the handle.
for z0, z1, v0, v1, tone in ((-0.17, 0.1, -0.24, 0.1, '#e0b13a'), (-0.19, 0.12, 0.1, 0.2, '#f7f3e4'), (0.1, 0.19, -0.14, 0.04, '#d6a632')):
    body.box((SX - 0.045, SY + v0, SZ + z0), (SX + 0.045, SY + v1, SZ + z1), tone)

made = [body.node('body'), thatch.node('roof')]
bake_shade(made, reach=1.0, darkest=0.62)
darken_low(made[0], 0.0, 0.9, 0.12)

# --- From far off ------------------------------------------------------------------------------------------------------------------------
simple, top = House(), House()
simple.box((-W / 2 - 0.02, SILL, -D / 2 - 0.02), (W / 2 + 0.02, TOP, D / 2 + 0.02), LOGS[0])
simple.box((WX - WH - 0.02, SILL, D / 2 - 0.5), (WX + WH + 0.02, TOP, WZ + 0.02), LOGS[0])
simple.box((-W / 2 - 0.08, -1.0, -D / 2 - 0.08), (W / 2 + 0.08, SILL, D / 2 + 0.08), STONE)
simple.box((WX - WH - 0.1, -1.0, D / 2), (WX + WH + 0.1, SILL, WZ + 0.1), STONE)
simple.box((AT - 0.9, -1.0, 0.0), (AT + 0.9, SILL - 0.15, 0.85), STONE, FRONT)
simple.box((AT - 0.65, SILL - 0.02, -0.05), (AT + 0.65, 2.2, 0.08), BROWN, FRONT)
simple.loft([[Vector((x, y, z)) for z, y in section + [(cut, UNDER_HIP), (0, high), (-cut, UNDER_HIP)]]
             for x, high in ((-W / 2 - 0.09, RIDGE - 0.05), (R - SET - 0.25, RIDGE - 0.05), (W / 2 + 0.09, UNDER_HIP))], [SOFFIT] + [BOARDS[1]] * 4, ends=BOARDS[1])
simple.loft([[Vector((WX + a, y, z)) for a, y in ((-wing_half, foot - 0.16), (wing_half, foot - 0.16), (wing_half, foot), (0, wtop), (-wing_half, foot))] for z in (D / 2 - 0.05, WZ + 0.13)],
            [SOFFIT, GREY[0], SOFFIT, SOFFIT, GREY[0]], ends=GREY[0])
simple.box((CX - 0.36, RIDGE - 0.9, CZ - 0.32), (CX + 0.36, HEAD + 0.3, CZ + 0.32), '#d8d2c4')
simple.loft([[Vector((SX + a, v, z)) for z, v in disc[::2]] for a in (-0.03, 0.03)], '#3f5f78')
simple.box((SX - 0.03, 2.43, D / 2 + OUT - 0.5), (SX + 0.03, 2.5, SZ + 0.2), IRON)
near_roof, thatch = thatch, top
roofs(1, THATCH[:1], (0.0, 1.0), step=0)
slab(top, hip, THICK, THATCH[1], below=SOFFIT, edge=THATCH[0])
for side in (-1, 1):
    back_low, back_top = RUN - 0.3, (RIDGE - WRIDGE) / PITCH - 0.3
    laid([[(WX + side * WRUN, LOW, back_low), (WX + side * WRUN, LOW, WZ + 0.45)], [(WX, WRIDGE, back_top), (WX, WRIDGE, WZ + 0.45)]], THATCH[:1], 0.24, step=0)
for start_, stop_, way, high, wide in ((Vector((L - 0.04, 0, 0)), Vector((R - SET + 0.1, 0, 0)), Vector((1, 0, 0)), RIDGE + THICK * up, 0.72),
                                       (Vector((WX, 0, (RIDGE - WRIDGE) / PITCH - 0.5)), Vector((WX, 0, WZ + 0.5)), Vector((0, 0, 1)), WRIDGE + 0.24 * up, 0.6)):
    across = Vector((way.z, 0, way.x))
    for side in (-1, 1):
        down = (across * side - Vector((0, PITCH, 0))).normalized()
        slab(top, [p + Vector((0, high, 0)) for p in (start_, stop_, stop_ + down * wide, start_ + down * wide)], 0.07, RIDGING)
far = [far_node(simple, 'far'), far_node(top, 'far.roof')]
seen_as(far, made)
said(made + far)
export('prop', __file__)
