# The fire engine: a water tender on a heavy off-road lorry with both axles driven. A low cab folded
# from flat plates, with two raked windscreens and a lid on its roof that carries the word, over
# a white bumper that juts out like a plough; behind it a red body with aluminium shutters round
# a ribbed water tank, a white band with a yellow line under it all the way along, arches cut
# square over big tyres, and a deck on top with a ladder and the water monitor.
# Blender -b --factory-startup -P models/fireengine.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.body import WELL  # noqa: E402
from kit.vehicle.cabover import Facets, GRILLE, PLASTIC, moved, square_arch  # noqa: E402
from kit.vehicle.emergency import ROUND, axle, drum, ladder, plain_lamp, shutter  # noqa: E402
from kit.vehicle.livery import word  # noqa: E402
from kit.vehicle.platecab import CAB_BACK, FLANGE, FRAME, LID, NOSE, OPENING, RADIUS, STEEL, block_wheels, plate_cab, plough  # noqa: E402
from kit.vehicle.skin import tidy_flat  # noqa: E402

RED, WHITE_PAINT, YELLOW, ALLOY = '#c5281f', '#f1f0ea', '#f0c630', '#c3c7c6'
DEEP = '#8f1d17'
FLOOR = '#9da2a0'

FRONT_AXLE, REAR_AXLE = 2.05, -2.05
FRONT = FRONT_AXLE + NOSE

# The heights of the band along the sides, and of the yellow line under it.
BAND, LINE = (1.70, 1.97), (1.615, 1.70)
# The body: half its width, its two ends and the height of its deck.
BODY_HALF, BODY_FRONT, BODY_BACK, DECK = 1.265, 1.55, -4.25, 2.90
SHUTTERS = [(0.62, -0.62, 0.80, 2.50), (-3.28, -4.12, 1.24, 2.50)]


def cab(m):
    """The cab in its livery: the white band, broken on the nose by a red panel, and the yellow line under it, the word on the lid and the blue lamps beside it."""

    def bands(body):
        for (low, high), colour in ((BAND, WHITE_PAINT), (LINE, YELLOW)):
            body.print([(0.0, low), (6.0, low), (6.0, high), (0.0, high)], 'side', colour, facing=0.5)
            body.print([(-1.4, low), (1.4, low), (1.4, high), (-1.4, high)], 'front', colour, both=False, facing=0.3)

    def words(lid):
        for outline, colour in word('HASIČI', 0.15, (0.34, 2.795), WHITE_PAINT, weight=0.2):
            lid.print([(-p, q) for p, q in outline], 'front', colour, both=False, facing=0.3)

    def lamps(m, places):
        for name, at in zip(('lamp.blue.a', 'lamp.blue.b'), places):
            m.add(name, move(lathe([(0, 0.04), (0.105, 0.04), (0.10, 0.17), (0.07, 0.195), (0, 0.195)], 6 if m.far else 12, BLUE, axis=2), at), 50)
            if not m.far:
                m.add('trim', move(lathe([(0, -0.02), (0.12, -0.02), (0.12, 0.045), (0, 0.045)], 12, FRAME, axis=2), at), 50)

    plate_cab(m, FRONT_AXLE, RED, bands, words, lamps)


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


def build(m):
    far = m.far
    cab(m)
    plough(m, FRONT_AXLE, WHITE_PAINT)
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

    block_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], STEEL)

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
