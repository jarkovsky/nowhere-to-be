# The fire engine: a water tender on a heavy off-road lorry with both axles driven. A low cab folded
# from flat plates, with two raked windscreens and a lid on its roof that carries the word, over
# a white bumper that juts out like a plough; behind it a red body with aluminium shutters round
# a ribbed water tank, a white band with a yellow line under it all the way along, arches cut
# square over big tyres, and a deck on top with a ladder and the water monitor.
# Blender -b --factory-startup -P models/fireengine.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.body import WELL  # noqa: E402
from kit.vehicle.cabover import CLEAR, Facets, GLOSS, GRILLE, PLASTIC, glazed, moved, square_arch  # noqa: E402
from kit.vehicle.emergency import ROUND, axle, drum, ladder, plain_lamp, shutter  # noqa: E402
from kit.vehicle.livery import word  # noqa: E402
from kit.vehicle.skin import tidy_flat, whole  # noqa: E402
from kit.vehicle.wheel import facing_left, wheel  # noqa: E402

RED, WHITE_PAINT, YELLOW, ALLOY = '#c5281f', '#f1f0ea', '#f0c630', '#c3c7c6'
DEEP = '#8f1d17'
FRAME = '#2a2e33'
FLOOR = '#9da2a0'
STEEL = '#c9cdcb'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 2.05, -2.05, 1.0
RADIUS, TYRE, RIM = 0.62, 0.44, 0.3
TYRES = dict(lugs=12, depth=0.04, land=0.55)
RIMS = dict(style='steel', colour='#454b4f', windows=8, dish=0.07, hub=0.15, slot=0.2)

# The heights of the band along the sides, and of the yellow line under it.
BAND, LINE = (1.70, 1.97), (1.615, 1.70)
# The cab, from the front axle: its nose and its back, the edge of its roof and the lid over it.
NOSE, CAB_BACK = 1.40, -0.45
CAB_ROOF, LID = 2.70, 2.92
FRONT = FRONT_AXLE + NOSE
CAB = [
    (1.12, 1.40, 0.95), (1.12, 1.40, 1.72), (1.12, 1.33, 1.99), (1.06, 0.98, 2.70),
    (1.25, 1.22, 0.95), (1.25, 1.22, 1.72), (1.25, 1.15, 1.99), (1.16, 0.85, 2.70),
    (1.25, CAB_BACK, 0.95), (1.25, CAB_BACK, 1.99), (1.16, CAB_BACK, 2.70),
]  # fmt: skip
# The arches: what is cut out over each wheel, from its axle, and the flange round it.
OPENING = [(-0.94, 0.0), (-0.94, 0.86), (-0.46, 1.45), (0.46, 1.45), (0.94, 0.90), (0.94, 0.0)]
FLANGE = [(-1.03, 0.70), (-1.03, 0.90), (-0.51, 1.545), (0.51, 1.545), (1.03, 0.94), (1.03, 0.70)]
# The body: half its width, its two ends and the height of its deck.
BODY_HALF, BODY_FRONT, BODY_BACK, DECK = 1.265, 1.55, -4.25, 2.90
SHUTTERS = [(0.62, -0.62, 0.80, 2.50), (-3.28, -4.12, 1.24, 2.50)]


def along(points):
    return moved(points, FRONT_AXLE)


def cab(m):
    far = m.far
    body = Facets([(x, y + FRONT_AXLE, z) for x, y, z in CAB], RED, 0.0 if far else 0.03)
    # The white band, broken on the nose by a red panel, and the yellow line under it.
    for (low, high), colour in ((BAND, WHITE_PAINT), (LINE, YELLOW)):
        body.print([(0.0, low), (6.0, low), (6.0, high), (0.0, high)], 'side', colour, facing=0.5)
        body.print([(-1.4, low), (1.4, low), (1.4, high), (-1.4, high)], 'front', colour, both=False, facing=0.3)
    hood = whole([(0, 1.36), (0.52, 1.36), (0.52, 1.64), (0.40, 1.985), (0, 1.985)])
    body.print(hood, 'front', RED, both=False, facing=0.3)
    if not far:
        body.seam([*hood, hood[0]], 'front', both=False, facing=0.3, width=0.014)
        for line in (
            [(0.27, 2.68), (0.27, 1.56), (0.50, 1.56), (0.86, 1.13), (1.21, 1.13)],
            [(1.18, 1.13), (1.18, 1.74), (1.12, 2.00), (0.85, 2.66)],
            [(-0.44, 2.675), (0.84, 2.675)],
        ):
            body.seam(along(line), 'side', width=0.014)
    # Below the doors the lorry's own step, a bright edge over it.
    body.print(along([(0.92, 1.05), (1.4, 1.05), (1.4, 1.115), (0.86, 1.115)]), 'side', STEEL, facing=0.4)
    square_arch(m, body, FRONT_AXLE, OPENING, FLANGE, RED)
    # The windscreens, a red post between them, and the windows of the doors.
    pane = [(0.075, 2.045), (1.05, 2.045), (0.995, 2.635), (0.075, 2.635)]
    rim = [(0.045, 2.015), (1.085, 2.015), (1.025, 2.665), (0.045, 2.665)]
    for way in (1, -1):
        glazed(m, body, [(x * way, z) for x, z in rim], 'front', [[(x * way, z) for x, z in pane]], both=False)
    glazed(m, body, along([(0.31, 2.00), (0.31, 2.645), (0.835, 2.645), (1.105, 2.09), (1.105, 2.00)]), 'side', [along([(0.35, 2.04), (0.35, 2.605), (0.805, 2.605), (1.06, 2.08), (1.06, 2.04)])])
    m.add('painted', body.solid if far else tidy_flat(body.solid, 1.0), 30)

    # The lid on the roof: a raised box that leaves the front corners free for the blue lamps.
    lid = Facets([(0.80, 0.86 + FRONT_AXLE, 2.68), (0.76, 0.76 + FRONT_AXLE, LID), (0.80, CAB_BACK + FRONT_AXLE + 0.01, 2.68), (0.76, CAB_BACK + FRONT_AXLE + 0.01, LID)], RED, 0 if far else 0.02, 1)
    if not far:
        for outline, colour in word('HASIČI', 0.15, (0.34, 2.795), WHITE_PAINT, weight=0.2):
            lid.print([(-p, q) for p, q in outline], 'front', colour, both=False, facing=0.3)
    m.add('painted', lid.solid, 30)
    wide = Facets([(1.10, 0.42 + FRONT_AXLE, 2.672), (1.06, 0.36 + FRONT_AXLE, LID - 0.012), (1.10, CAB_BACK + FRONT_AXLE + 0.018, 2.672), (1.06, CAB_BACK + FRONT_AXLE + 0.018, LID - 0.012)], RED, 0 if far else 0.02, 1)
    m.add('painted', wide.solid, 30)
    for side, name in ((-1, 'lamp.blue.a'), (1, 'lamp.blue.b')):
        at = Vector((side * 0.94, FRONT_AXLE + 0.70, CAB_ROOF))
        m.add(name, move(lathe([(0, 0.04), (0.105, 0.04), (0.10, 0.17), (0.07, 0.195), (0, 0.195)], 6 if far else 12, BLUE, axis=2), at), 50)
        if not far:
            m.add('trim', move(lathe([(0, -0.02), (0.12, -0.02), (0.12, 0.045), (0, 0.045)], 12, FRAME, axis=2), at), 50)
    if far:
        return
    # Ribs along the lid, the wipers, small lamps in the band and the door's handle.
    for y in (0.22, -0.18):
        m.add('painted', soften(box((2.02, 0.10, 0.03), (0, FRONT_AXLE + y, LID), RED), 0.01, 1))
    slope = (1.33 - 0.98) / (2.70 - 1.99)

    def on_screen(x, z, proud=0.025):
        return Vector((x, FRONT_AXLE + 1.33 - (z - 1.99) * slope + proud, z))

    for foot, tip in ((0.50, 0.10), (-0.55, -0.95)):
        for shift in (0, 0.035):
            m.add('trim', bar(on_screen(foot, 1.95), on_screen(tip + shift, 2.40), 0.022, 0.02, GLOSS), ROUND)
        m.add('trim', box((0.075, 0.05, 0.04), on_screen(foot, 1.94, 0.01), GLOSS))
    m.add('trim', mirrored(soften(box((0.15, 0.03, 0.06), (0.93, FRONT + 0.006, 1.79), FRAME), 0.008, 1)), casts=False)
    m.add('trim', mirrored(box((0.10, 0.012, 0.035), (0.93, FRONT + 0.024, 1.79), CLEAR)), casts=False)
    m.add('trim', mirrored(box((0.02, 0.17, 0.07), (1.252, FRONT_AXLE + 0.42, 1.60), PLASTIC)))
    for z in (1.24, 1.50):
        m.add('painted', mirrored(box((0.03, 0.13, 0.08), (1.252, FRONT_AXLE + 1.17, z), RED)))
    # The mirrors: a small head over a tall one on a bowed arm.
    out, y = 1.45, FRONT_AXLE + 1.12
    m.add('trim', mirrored(pipe([(1.21, y - 0.06, 1.90), (out - 0.02, y + 0.03, 1.94), (out, y + 0.03, 2.10), (out, y + 0.03, 2.62), (out - 0.06, y, 2.70), (1.13, y - 0.18, 2.68)], 0.018, PLASTIC, 5)), 70)
    for low, high in ((2.05, 2.42), (2.46, 2.64)):
        m.add('trim', mirrored(soften(box((0.21, 0.13, high - low), (out - 0.01, y + 0.03, (low + high) / 2), PLASTIC), 0.03, 2)))
        m.add('trim', mirrored(box((0.17, 0.01, high - low - 0.05), (out - 0.01, y - 0.04, (low + high) / 2), SILVERED)))
    # The round mirror that looks down over the nose.
    m.add('trim', bar((0.22, FRONT_AXLE + 0.88, 2.74), (0.27, FRONT - 0.04, 2.72), 0.025, 0.025, PLASTIC), ROUND)
    m.add('trim', soften(box((0.23, 0.05, 0.15), (0.27, FRONT - 0.02, 2.65), PLASTIC), 0.02, 1))


def plough(m):
    """The white bumper: a plate that leans out over its own foot, its ends swept back and down along the sides."""
    far = m.far
    top, foot = 1.36, 0.80
    face, under = FRONT + 0.34, FRONT + 0.20
    plate = Facets([
        (1.04, face, top), (1.04, FRONT - 0.04, top), (0.98, under, foot), (0.98, FRONT - 0.30, foot),
        (1.275, face - 0.24, top - 0.09), (1.20, under - 0.20, foot), (1.275, FRONT - 0.17, 1.09), (1.24, FRONT - 0.17, foot),
    ], WHITE_PAINT, 0 if far else 0.018, 1)  # fmt: skip
    lean = (face - under) / (top - foot)

    def on_face(x, z, proud=0.0):
        return Vector((x, face - (top - z) * lean + proud, z))

    if far:
        plate.print(whole([(0, 0.93), (0.46, 0.93), (0.46, 1.25), (0, 1.25)]), 'front', '#8d9294', both=False)
        m.add('trim', plate.solid, 30)
        for side in (-1, 1):
            m.add('lamp.head', box((0.36, 0.04, 0.13), on_face(side * 0.82, 0.98), WARM))
        return
    # The grille in its middle: three rows of slanted slots.
    for row in range(3):
        for k in range(9):
            x, z = (k - 4) * 0.092, 1.245 - row * 0.095
            plate.print([(x - 0.028, z + 0.036), (x + 0.006, z + 0.036), (x + 0.028, z - 0.036), (x - 0.006, z - 0.036)], 'front', GRILLE, both=False)
    # The wells of the lamps, drawn back round the corners, with bars of wire across them.
    well = plate.region([(0.64, 1.075), (1.4, 1.075), (1.4, 0.875), (0.70, 0.875)], 'front', facing=0.25)
    plate.sink(well, 0.05, '#7d8588', '#8f9698')
    m.add('trim', tidy_flat(plate.solid, 1.0), 30)
    for side in (-1, 1):
        for x, colour in ((0.77, AMBER), (0.90, WARM), (1.03, WARM)):
            lens = lathe([(0, -0.02), (0.056, -0.02), (0.056, 0.012), (0.03, 0.022), (0, 0.024)], 10, colour, axis=1)
            m.add('lamp.head' if colour == WARM else 'trim', move(lens, on_face(side * x, 0.975, -0.035 - max(0, x - 0.98) * 0.5)), 50)
        for k in range(4):
            z = 0.895 + k * 0.053
            ends = on_face(side * (0.70 - k * 0.018), z, 0.012), on_face(side * 1.03, z, 0.012)
            m.add('trim', bar(*ends, 0.012, 0.012, WHITE_PAINT), ROUND, casts=False)
        for x in (0.835, 0.965):
            m.add('trim', bar(on_face(side * x, 0.875, 0.014), on_face(side * x, 1.075, 0.014), 0.012, 0.012, WHITE_PAINT), ROUND, casts=False)
        # The hooks, the bolts beside the grille, and the dark steps that hang under the ends.
        m.add('trim', soften(box((0.10, 0.12, 0.13), on_face(side * 0.50, 0.96, 0.04), FRAME), 0.02, 1))
        m.add('trim', bar(on_face(side * 0.50 - 0.09, 0.96, 0.11), on_face(side * 0.50 + 0.09, 0.96, 0.11), 0.045, 0.045, FRAME), ROUND)
        for x, z in ((0.50, 1.26), (0.57, 1.26), (0.53, 1.18), (0.60, 1.18)):
            m.add('trim', move(lathe([(0, 0), (0.016, 0), (0.012, 0.012), (0, 0.012)], 6, FRAME, axis=1), on_face(side * x, z)), 50, casts=False)
        for x in (1.17, 0.90):
            m.add('trim', prism([(FRONT - 0.20, 0.82), (FRONT + 0.12, 0.82), (FRONT + 0.06, 0.52), (FRONT - 0.18, 0.52)], side * x - 0.015, side * x + 0.015, PLASTIC))
        m.add('trim', box((0.28, 0.24, 0.03), (side * 1.035, FRONT - 0.06, 0.535), STEEL))
    # The winch under the grille.
    m.add('trim', soften(box((0.62, 0.16, 0.15), on_face(0, 0.90, -0.02), FRAME), 0.015, 1))
    m.add('trim', box((0.26, 0.02, 0.07), on_face(0, 0.90, 0.066), STEEL))


def body(m):
    far = m.far
    h, a, b = BODY_HALF, BODY_FRONT, BODY_BACK
    tank = Facets([(h, a, 0.72), (h, a, 2.54), (h - 0.07, a, DECK), (h, -2.95, 0.72), (h, b, 1.14), (h, b, 2.54), (h - 0.07, b, DECK)], RED, 0 if far else 0.025, 1)
    for (low, high), colour in ((BAND, WHITE_PAINT), (LINE, YELLOW)):
        tank.print([(b - 1, low), (a + 1, low), (a + 1, high), (b - 1, high)], 'side', colour, facing=0.5)
        tank.print([(-1.4, low), (1.4, low), (1.4, high), (-1.4, high)], 'back', colour, both=False, facing=0.5)
    # Bright edges between the lockers, along the top and under the shutters.
    for y in () if far else (a - 0.03, SHUTTERS[0][0] + 0.06, SHUTTERS[0][1] - 0.06, SHUTTERS[1][0] + 0.06):
        tank.print([(y - 0.025, 1.0), (y + 0.025, 1.0), (y + 0.025, 2.54), (y - 0.025, 2.54)], 'side', STEEL, facing=0.5)
    tank.print([(b, DECK - 0.05), (a, DECK - 0.05), (a, 3.1), (b, 3.1)], 'side', STEEL, facing=0.3)
    if far:
        for front, back, low, high in SHUTTERS:
            tank.print([(back, low), (front, low), (front, high), (back, high)], 'side', ALLOY, facing=0.5)
    else:
        # The ribs pressed into the tank's side, the lines of the lockers and of the hatch at the back.
        for z in (2.09, 2.20, 2.31, 2.42):
            tank.seam([(-3.12, z), (-0.80, z)], 'side', DEEP, 0.022, facing=0.5)
        tank.seam([(b, 2.545), (a, 2.545)], 'side', width=0.012, facing=0.3)
        tank.seam([(0.75, 1.56), (a - 0.06, 1.56)], 'side', width=0.012, facing=0.5)
        tank.seam([(0.75, 2.24), (a - 0.06, 2.24)], 'side', width=0.012, facing=0.5)
        hatch = [(-0.62, 1.22), (0.40, 1.22), (0.40, 2.56), (-0.62, 2.56)]
        tank.seam([*hatch, hatch[0]], 'back', both=False, facing=0.5, width=0.014)
        for outline, colour in word('HASIČI', 0.17, (-0.11, 1.835), '#23272a', weight=0.17):
            tank.print(outline, 'back', colour, both=False, facing=0.5)
        # Two round pipes let into the first locker, and a small lamp at the top of it.
        for z in (0.98, 1.32):
            for sign in (1, -1):
                m.add('trim', move(lathe([(0, 0), (0.085, 0), (0.085, 0.01), (0, 0.004)], 10, GRILLE, axis=0) if sign > 0 else lathe([(0, 0), (0, -0.004), (0.085, -0.01), (0.085, 0)], 10, GRILLE, axis=0), (sign * h, 0.98 - (1.32 - z) * 0.35, z)), 50, casts=False)
        side = side_plane(h, 0, 0)
        for front, back, low, high in SHUTTERS:
            shutter(tank.solid, (back, low), (front, high), *side, 0.115)
            m.add('trim', mirrored(box((0.03, front - back - 0.12, 0.035), (h + 0.005, (front + back) / 2, low + 0.05), FRAME)))
        m.add('trim', mirrored(soften(box((0.03, 0.42, 0.09), (h - 0.03, 0.05, 2.70), WHITE_PAINT), 0.01, 1)))
        m.add('trim', mirrored(soften(box((0.03, 0.26, 0.09), (h - 0.03, a - 0.27, 2.70), FRAME), 0.01, 1)))
    square_arch(m, tank, REAR_AXLE, OPENING, FLANGE, RED)
    cut(tank.solid, prism(moved(OPENING, FRONT_AXLE), -3, 3, WELL))
    m.add('painted', tank.solid if far else tidy_flat(tank.solid, 0.6), 30)
    if far:
        return
    # What carries on of the front arch's flange down the body's edge.
    lip = [(p[0] + FRONT_AXLE, p[1]) for p in (FLANGE[0], FLANGE[1], (-0.51, 1.545), (-0.454, 1.45), (OPENING[1][0] + 0.006, OPENING[1][1]), (-0.934, 0.70))]
    piece = prism(lip, h - 0.02, h + 0.035, RED)
    m.add('painted', mirrored(piece), 30)
    # The tail: the bar under it, the flaps, the ladder up it, and the lamps' housings.
    m.add('trim', soften(box((1.30, 0.12, 0.22), (0, b + 0.05, 1.02), FRAME), 0.02, 1))
    m.add('painted', mirrored(prism([(b + 0.02, 1.13), (b + 0.20, 0.80), (b + 0.23, 0.80), (b + 0.10, 1.13)], 0.70, 1.22, RED)))
    mud_flap(m, (0.98, REAR_AXLE - 1.02, 0.84), (0.48, 0.42))
    ladder(m, (0.78, b - 0.10, 1.10), (0.78, b - 0.10, DECK + 0.24), 0.36, 8, STEEL, across=(1, 0, 0))
    for z in (1.42, 2.80):
        for x in (0.60, 0.96):
            m.add('trim', bar((x, b + 0.02, z), (x, b - 0.10, z), 0.03, 0.03, STEEL), ROUND)
    m.add('trim', bar((-0.375, b - 0.03, 1.46), (0.24, b - 0.03, 1.46), 0.03, 0.03, FRAME), ROUND)


def deck(m):
    """What is on top of the body: the floor, a low rail, a locker and the ladder on its two hoops."""
    far = m.far
    top, a, b = DECK + 0.02, BODY_FRONT, BODY_BACK
    m.add('trim', box((BODY_HALF * 2 - 0.22, a - b - 0.08, 0.04), (0, (a + b) / 2, DECK + 0.005), FLOOR))
    locker = box((0.80, 1.5, 0.22), (0.62, -2.9, top + 0.11), ALLOY)
    m.add('trim', locker if far else soften(locker, 0.03, 1))
    if far:
        m.add('trim', box((0.5, 3.4, 0.1), (-0.62, -2.3, top + 0.24), '#d9dcda'))
        m.add('trim', box((0.4, 0.1, 0.24), (-0.62, -2.3, top + 0.09), FRAME), 100)
        return
    x, rail = BODY_HALF - 0.12, top + 0.16
    m.add('trim', pipe([(-x, a - 0.10, rail), (-x, b + 0.08, rail), (x, b + 0.08, rail), (x, a - 0.10, rail)], 0.02, STEEL, 6), 70)
    for k in range(5):
        y = a - 0.10 + (b + 0.18 - a) * k / 4
        m.add('trim', mirrored(bar((x, y, top - 0.01), (x, y, rail), 0.035, 0.035, STEEL, up=(0, 1, 0))), ROUND)
    for y in (-0.9, -3.7):
        m.add('trim', box((0.60, 0.08, 0.05), (-0.62, y, top + 0.17), FRAME))
        for post in (-0.88, -0.36):
            m.add('trim', box((0.05, 0.06, 0.17), (post, y, top + 0.08), FRAME))
    ladder(m, (-0.62, -0.55, top + 0.235), (-0.62, -4.05, top + 0.235), 0.46, 11, '#d9dcda', rail=(0.05, 0.07), across=(1, 0, 0))
    for y in (-2.5, -3.3):
        m.add('trim', box((0.6, 0.03, 0.02), (0.62, y, top + 0.225), '#8f9593'))


def chassis(m):
    """What shows under the cab and the body: the backbone, the axles, and the drive between them."""
    far = m.far
    m.add('trim', mirrored(box((0.1, 6.9, 0.26), (0.43, -0.45, 1.0), FRAME)))
    for y in (FRONT_AXLE, REAR_AXLE):
        m.add('trim', box((1.42, 1.5, 0.5), (0, y, 1.24), '#1b1e20'))
    if far:
        return
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.82, FRAME, 0.085, 0.24, sides=8)
        m.add('trim', mirrored(box((0.12, 1.1, 0.07), (0.6, y, 0.84), '#202325')))
    # The one thick tube that is this lorry's spine.
    m.add('trim', pipe([(0, FRONT_AXLE, RADIUS + 0.04), (0, REAR_AXLE, RADIUS + 0.04)], 0.13, '#3a3f42', 8), 70)
    m.add('trim', box((0.8, 1.7, 0.42), (0, FRONT_AXLE + 0.35, 0.98), FRAME))
    m.add('trim', box((2.0, 0.09, 1.7), (0, FRONT_AXLE + CAB_BACK - 0.03, 1.80), '#202325'))
    drum(m, (0.86, 0.35, 0.76), (0.86, -0.75, 0.76), 0.2, '#3a3f42')
    drum(m, (-0.86, 0.35, 0.76), (-0.86, -0.75, 0.76), 0.2, '#3a3f42', 8)


def monitor(m):
    """The water monitor at the front of the deck: a riser with the head that turns on it, and the barrel that tips on the head."""
    at = Vector((0, 0.02, DECK + 0.05))
    pivot = at + Vector((0, 0, 0.37))
    if m.far:
        m.add('trim', box((0.2, 0.2, 0.44), at + Vector((0, 0, 0.22)), FRAME))
        m.add('trim', box((0.1, 0.96, 0.1), pivot + Vector((0, 0.48, 0)), ALLOY))
        return
    base = lathe([(0, 0), (0.19, 0), (0.17, 0.08), (0.08, 0.08), (0.08, 0.3), (0, 0.3)], 10, FRAME, axis=2)
    paint(base, ALLOY, lambda p: p.z > 0.081)
    join(base, soften(box((0.26, 0.18, 0.14), (0, 0, 0.37), RED), 0.02, 1))
    m.stand('monitor', base, at)
    barrel = lathe([(0, -0.04), (0.06, -0.04), (0.045, 0.74), (0.062, 0.76), (0.062, 0.96), (0, 0.96)], 8, ALLOY, axis=1)
    paint(barrel, FRAME, lambda p: p.y > 0.75)
    join(barrel, lathe([(0, -0.15), (0.065, -0.15), (0.065, 0.15), (0, 0.15)], 8, FRAME, axis=0))
    join(barrel, box((0.03, 0.26, 0.03), (0, -0.1, 0.07), FRAME))
    m.stand('monitor.barrel', barrel, pivot - at, parent='monitor')
    m.point('monitor.nozzle', (0, 0.96, 0), parent='monitor.barrel')


def big_wheel(plain):
    """A tall tyre with blocks on a dark steel wheel whose rim is bright, its hub standing out of the middle."""
    solid = wheel(RADIUS, TYRE, RIM, TYRES, RIMS, plain)
    if not plain:
        paint(solid, STEEL, lambda at: RIM * 0.84 < math.hypot(at.y, at.z) < RIM + 0.012 and at.x > 0.08)
    return solid


def build(m):
    far = m.far
    cab(m)
    plough(m)
    body(m)
    deck(m)
    chassis(m)
    monitor(m)

    # The lamps at the back: low in the corners, and blue ones high up in them.
    plain_lamp(m, 'lamp.tail', (1.06, BODY_BACK, 1.29), (0.26, 0.11), -1)
    plain_lamp(m, 'lamp.reverse', (0.80, BODY_BACK, 1.29), (0.12, 0.10), -1, lens=WHITE)
    for side, name in ((-1, 'lamp.blue.b'), (1, 'lamp.blue.a')):
        m.add(name, box((0.22, 0.05, 0.08), (side * 1.06, BODY_BACK - 0.02, 2.50), BLUE))
    aerial(m, (0.62, FRONT_AXLE - 0.30, LID), 0.7)

    for letter, y in (('f', FRONT_AXLE), ('r', REAR_AXLE)):
        for side, sign in (('r', 1), ('l', -1)):
            at, name = (sign * TRACK, y, RADIUS), 'wheel.%s%s' % (letter, side)
            if letter == 'r' and not far:
                m.stand(name, None, at, like='wheel.f' + side)
                continue
            solid = big_wheel(far)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)

    # Flat holders for the number plates: beside the panel on the nose, and in the band's foot at the back.
    m.add('trim', box((0.54, 0.02, 0.14), (-0.82, FRONT + 0.004, 1.475), PLASTIC))
    m.add('trim', box((0.54, 0.02, 0.14), (-0.66, BODY_BACK - 0.006, 1.47), PLASTIC))
    m.point('plate.front', (-0.82, FRONT + 0.016, 1.475))
    m.point('plate.rear', (-0.66, BODY_BACK - 0.018, 1.47), (0, 0, 180))
    m.point('hitch', (0, BODY_BACK - 0.04, 1.0), (0, 0, 180))
    m.point('winch', (0, FRONT + 0.32, 0.90))
    m.point('lamp.beam', (0, FRONT + 0.30, 0.98))
    m.point('seat', (-0.62, FRONT_AXLE + 0.35, 1.85))
    m.point('rack', (0, FRONT_AXLE - 0.05, LID + 0.03))
    m.point('flag', (1.0, -3.95, DECK + 0.03))
    m.point('teddy', (-0.45, FRONT_AXLE - 0.05, LID + 0.03))


make('garage', build, __file__, paintable=False)
