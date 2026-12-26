# The fire engine: a water tender on a heavy lorry with all four wheels driven. A red crew cab
# with four doors over the front wheels, a red body behind it with aluminium roller shutters, a
# white band along the lower sides and white mudguards, an aluminium deck on the roof with a
# ladder on its rack and the water monitor, and big tyres for rough ground.
# Blender -b --factory-startup -P models/fireengine.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import ROUND, arm_mirror, axle, beacon_bar, blocks, clean, drum, ladder, pane, plain_lamp, shutter, slanted  # noqa: E402

RED, WHITE_PAINT, ALLOY = '#c0281f', '#f1f0ea', '#bdc1c0'
PLASTIC = '#26292c'
FRAME = '#2a2e33'
GLASS = '#16232a'
GRILLE = '#17191b'
BUMPER = '#d6d8d3'
FLOOR = '#9da2a0'
ORANGE, YELLOW = '#e86a28', '#f0d13a'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 2.05, -2.05, 1.0
RADIUS, TYRE, RIM = 0.62, 0.44, 0.3
TYRES = dict(lugs=12, depth=0.04, land=0.55)
RIMS = dict(style='steel', colour='#a9aeab', windows=6, dish=0.1, hub=0.13)
ARCH = dict(half=0.76, rise=0.74, power=2.4)
GUARD = dict(thick=0.09, inside=1.0, outside=1.245, colour=WHITE_PAINT, power=ARCH['power'], edge=0.02, steps=8)

# The cab: half its width, the heights of its foot, its waist and its roof, its two ends, and
# its outline from the side.
CAB_HALF = 1.17
CAB_FOOT, WAIST, CAB_ROOF = 0.99, 1.96, 3.06
CAB_FRONT, CAB_BACK = 3.13, 0.52
SCREEN_FOOT, SCREEN_TOP = (CAB_FRONT, 1.94), (2.97, 2.86)
CAB = [
    (CAB_FRONT, CAB_FOOT, 0.03),
    (*SCREEN_FOOT, 0.02),
    (*SCREEN_TOP, 0.12),
    (2.72, CAB_ROOF, 0.2),
    (CAB_BACK, CAB_ROOF, 0.05),
    (CAB_BACK, CAB_FOOT, 0.03),
]
CAB_SLICES = {0: [-0.62, 0.0, 0.62], 1: [2.9, 3.05], 2: [WAIST, 2.5]}
CAB_SHAPE = dict(
    # The corners of the face are rounded, the sides lean in above the waist, and the face is bowed.
    plan=ease((2.7, CAB_HALF), (CAB_FRONT + 0.02, CAB_HALF - 0.045)),
    lean=lambda z: 0.05 * (z - WAIST) / (CAB_ROOF - WAIST) if z > WAIST else 0.0,
    crown=lambda y: 0.035,
    bow=lambda u, y, z: (1 - u * u) * 0.05 * step(2.6, 3.1, y),
    span=(CAB_FOOT, CAB_ROOF),
)
DOOR_GLASS = [(2.95, 2.05, 0.04), (2.84, 2.78, 0.06), (2.04, 2.78, 0.05), (2.04, 2.05, 0.04)]
CREW_GLASS = [(1.8, 2.05, 0.04), (1.8, 2.78, 0.05), (0.92, 2.78, 0.05), (0.92, 2.05, 0.04)]

# The body: half its width, the heights of its skirt and its deck, its two ends, the white band
# and the shutters along each side as (front, back, foot).
BODY_HALF = 1.21
SKIRT, DECK = 0.74, 2.92
BODY_FRONT, BODY_BACK = 0.42, -4.25
BAND = [1.06, 1.3]
SHUTTER_TOP = 2.78
SHUTTERS = [(0.28, -1.2, 1.38), (-1.38, -2.72, 1.52), (-2.9, -4.11, 1.38)]


def bold(half, foot):
    """The edges round a side's outline that are rounded boldly: all but those along its foot."""
    return lambda edge: all(abs(v.co.x) > half - 1e-4 for v in edge.verts) and min(v.co.z for v in edge.verts) > foot + 0.05


def on_cab(solid, far=False):
    return rides(solid, CAB_HALF, None if far else {0: CAB_SLICES[0], 1: CAB_SLICES[1], 2: CAB_SLICES[2] + BAND}, **CAB_SHAPE)


def screen_plane():
    return raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)


def screen_glass():
    _, _, length = screen_plane()
    return [(-1.02, 0.1, 0.05), (1.02, 0.1, 0.05), (1.0, length - 0.06, 0.08), (-1.0, length - 0.06, 0.08)]


def cab_cuts(solid, far):
    clean(solid)
    # The white band along each side.
    slice_at(solid, 2, BAND)
    paint(solid, WHITE_PAINT, lambda at: BAND[0] < at.z < BAND[1] and abs(at.x) > CAB_HALF - 1e-3)
    side, origin = side_plane(CAB_HALF, 0, 0)
    screen, screen_origin, _ = screen_plane()
    window(solid, screen_glass(), screen, screen_origin, both=False, far=far)
    window(solid, DOOR_GLASS, side, origin, far=far)
    window(solid, CREW_GLASS, side, origin, far=far)
    # The face: the grille, and a white band across under it.
    face = (0, CAB_FRONT, 0)
    window(solid, [(-0.86, 1.5, 0.03), (0.86, 1.5, 0.03), (0.86, 1.84, 0.03), (-0.86, 1.84, 0.03)], FRONT, face, 0.03, both=False, colour=GRILLE, far=far)
    if not far:
        blocks(solid, [([(-1.04, 1.22), (1.04, 1.22), (1.04, 1.4), (-1.04, 1.4)], WHITE_PAINT)], FRONT, face, both=False)
        # The doors' seams: the front door over the wheel, the crew's door behind it.
        groove(solid, rounded([(3.03, 1.08), (3.03, 1.98), (2.9, 2.89, 0.05), (1.93, 2.89, 0.05), (1.93, 1.5)], 2, False), side, origin)
        groove(solid, rounded([(1.81, 1.47), (1.81, 2.89, 0.05), (0.66, 2.89, 0.05), (0.66, 1.02)], 2, False), side, origin)
    arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.62, steps=8, far=far, **ARCH)


def body_cuts(solid, far):
    clean(solid)
    side, origin = side_plane(BODY_HALF, 0, 0)
    tail, tail_origin, _ = raked_plane((BODY_BACK, 0), (BODY_BACK, 1), -1)
    # The white band along each side and across the back.
    slice_at(solid, 2, BAND)
    paint(solid, WHITE_PAINT, lambda at: BAND[0] < at.z < BAND[1] and (abs(at.x) > BODY_HALF - 1e-3 or at.y < BODY_BACK + 1e-3))
    if far:
        # From far off the shutters are plain panels of their colour.
        lines = [y for front, back, _ in SHUTTERS for y in (front, back)]
        chequers(solid, BODY_HALF, [1.38, SHUTTER_TOP], lines, ALLOY)
    else:
        for front, back, foot in SHUTTERS:
            shutter(solid, (back, foot), (front, SHUTTER_TOP), side, origin, 0.1)
        shutter(solid, (-0.7, 1.38), (0.7, SHUTTER_TOP), tail, tail_origin, 0.1, both=False)
        # Yellow strips up the back corners with orange stripes slanting down them, sunk a little deeper.
        low, high = (0.77, 1.38), (1.07, SHUTTER_TOP)
        blocks(solid, [([low, (high[0], low[1]), high, (low[0], high[1])], YELLOW)], tail, tail_origin)
        box_low, box_high = (low[0] - 0.001, low[1] - 0.001), (high[0] + 0.001, high[1] + 0.001)
        stripes = []
        for k in range(9):
            stripe = clipped(slanted(low[0] - 0.76 + 0.21 * k, low[0] - 0.655 + 0.21 * k, low[1], high[1], -0.5), box_low, box_high)
            stripes.append((stripe, ORANGE))
        blocks(solid, stripes, tail, tail_origin, depth=0.0045)
        # The flaps of the low lockers ahead of the back wheels and behind them.
        for y in (-0.38, -3.5):
            groove(solid, [(y, SKIRT + 0.03), (y, BAND[0] - 0.02)], side, origin)
    arches([solid], [(REAR_AXLE, RADIUS)], inner=0.62, steps=8, far=far, **ARCH)


def cab(m):
    far = m.far
    outline = dict(edge=0, corners=[(bold(CAB_HALF, CAB_FOOT), 0.07, 3)], pitch=0, steps=3)
    m.add('painted', panel(CAB, CAB_HALF, RED, far, cuts=lambda solid: cab_cuts(solid, far), slices=CAB_SLICES, **outline, **CAB_SHAPE))
    m.add('painted', mirrored(flare(FRONT_AXLE, RADIUS, ARCH['half'], ARCH['rise'], feet=(0.86, 0.8), far=far, **GUARD)), 50)
    if far:
        return
    straight = panel(CAB, CAB_HALF, RED, far, cuts=clean, **outline)
    screen, screen_origin, _ = screen_plane()
    m.add('glass', on_cab(pane(straight, screen_glass(), screen, screen_origin, (-0.3, 0.3), False, colour=GLASS)))
    m.add('glass', on_cab(pane(straight, DOOR_GLASS, colour=GLASS)))
    m.add('glass', on_cab(pane(straight, CREW_GLASS, colour=GLASS)))
    straight.free()
    # The grille's bars, the wipers, a dark sill under the windscreen and the lamps along the brow.
    for z in (1.585, 1.67, 1.755):
        m.add('trim', on_cab(box((1.64, 0.03, 0.03), (0, CAB_FRONT - 0.016, z), '#5d6366')))
    wipers(m, screen, screen_origin + screen[1] * 0.07, 0.98, shaped=on_cab)
    # The post between the two halves of the windscreen, and a visor over it.
    m.add('trim', on_cab(bar(screen_origin + screen[1] * 0.1 - screen[2] * 0.012, screen_origin + screen[1] * 0.86 - screen[2] * 0.012, 0.045, 0.02, PLASTIC, up=screen[2])))
    m.add('trim', on_cab(prism([(3.19, 2.74), (3.2, 2.76), (2.98, 2.9), (2.96, 2.87)], -1.06, 1.06, PLASTIC)))
    m.add('trim', on_cab(box((2.1, 0.03, 0.05), (0, CAB_FRONT + 0.004, SCREEN_FOOT[1] + 0.01), PLASTIC)))
    for x in (-0.32, 0, 0.32):
        m.add('trim', on_cab(box((0.12, 0.03, 0.04), (x, 2.95, 2.985), AMBER)))
    # Handles, the steps up behind the front wheels, and the mirrors on their arms.
    for y in (2.08, 0.8):
        handle(m, (CAB_HALF - 0.004, y, 1.8), 0.18, PLASTIC)
    m.add('trim', mirrored(box((0.04, 0.5, 0.52), (CAB_HALF - 0.05, 0.9, 0.74), FRAME)))
    for z in (0.5, 0.78):
        m.add('trim', mirrored(box((0.3, 0.48, 0.04), (CAB_HALF - 0.19, 0.9, z), FRAME)))
    arm_mirror(m, (CAB_HALF - 0.03, 3.02, 2.44), 0.24, (0.13, 0.5), PLASTIC)


def body(m):
    far = m.far
    outline = dict(edge=0, corners=[(bold(BODY_HALF, SKIRT), 0.04, 2)], pitch=0, steps=2)
    shape = [(BODY_FRONT, SKIRT, 0.03), (BODY_FRONT, DECK, 0.04), (BODY_BACK, DECK, 0.04), (BODY_BACK, SKIRT, 0.03)]
    m.add('painted', panel(shape, BODY_HALF, RED, far, cuts=lambda solid: body_cuts(solid, far), **outline))
    m.add('painted', mirrored(flare(REAR_AXLE, RADIUS, ARCH['half'], ARCH['rise'], feet=(SKIRT, SKIRT), far=far, **GUARD)), 50)
    if far:
        return
    # A bar with a lock at the foot of each shutter.
    for front, back, foot in SHUTTERS:
        m.add('trim', mirrored(box((0.03, front - back - 0.16, 0.05), (BODY_HALF - 0.012, (front + back) / 2, foot + 0.08), '#7d8381')), ROUND)
    m.add('trim', box((1.24, 0.03, 0.05), (0, BODY_BACK + 0.012, 1.46), '#7d8381'), ROUND)
    # Mud flaps behind the back wheels, the bar under the tail and what hangs it.
    mud_flap(m, (TRACK, REAR_AXLE - 0.8, SKIRT + 0.02), (0.46, 0.4))
    m.add('trim', box((2.1, 0.1, 0.13), (0, BODY_BACK - 0.03, 0.6), FRAME))
    m.add('trim', mirrored(box((0.08, 0.1, 0.2), (0.7, BODY_BACK + 0.03, 0.7), FRAME)))
    # The ladder up the back on the left, standing off the body.
    ladder(m, (-0.9, BODY_BACK - 0.12, 1.36), (-0.9, BODY_BACK - 0.12, DECK + 0.34), 0.34, 7, ALLOY, across=(1, 0, 0))
    for z in (1.6, 2.76):
        for x in (-1.07, -0.73):
            m.add('trim', bar((x, BODY_BACK + 0.02, z), (x, BODY_BACK - 0.12, z), 0.03, 0.03, ALLOY), ROUND)


def deck(m):
    """What is on the roof of the body: its floor and rail, the ladder on its rack, a locker and the posts of the back lamps."""
    far = m.far
    top = DECK + 0.05
    m.add('trim', box((BODY_HALF * 2 - 0.1, BODY_FRONT - BODY_BACK - 0.06, 0.05), (0, (BODY_FRONT + BODY_BACK) / 2, DECK + 0.025), FLOOR))
    locker = box((0.9, 2.0, 0.36), (0.55, -2.5, top + 0.18), ALLOY)
    m.add('trim', locker if far else soften(locker, 0.03, 1))
    if far:
        m.add('trim', box((0.5, 3.4, 0.1), (-0.42, -2.3, top + 0.38), '#d9dcda'))
        for y in (-0.9, -3.7):
            m.add('trim', box((0.44, 0.08, 0.36), (-0.42, y, top + 0.17), FRAME))
        return
    rail = top + 0.3
    x = BODY_HALF - 0.09
    m.add('trim', pipe([(-x, BODY_FRONT - 0.12, rail), (-x, BODY_BACK + 0.1, rail), (x, BODY_BACK + 0.1, rail), (x, BODY_FRONT - 0.12, rail)], 0.02, ALLOY, 6), 70)
    for k in range(4):
        y = BODY_FRONT - 0.12 + (BODY_BACK + 0.22 - BODY_FRONT + 0.12) * k / 3
        m.add('trim', mirrored(bar((x, y, top - 0.01), (x, y, rail), 0.035, 0.035, ALLOY, up=(0, 1, 0))), ROUND)
    # The ladder lying on two hoops along the left.
    for y in (-0.9, -3.7):
        for post in (-0.66, -0.18):
            m.add('trim', bar((post, y, top - 0.01), (post, y, top + 0.32), 0.05, 0.05, FRAME, up=(0, 1, 0)), ROUND)
        m.add('trim', box((0.56, 0.08, 0.05), (-0.42, y, top + 0.32), FRAME))
    ladder(m, (-0.42, -0.55, top + 0.385), (-0.42, -4.05, top + 0.385), 0.44, 11, '#d9dcda', rail=(0.05, 0.07), across=(1, 0, 0))
    for y in (-1.85, -3.15):
        m.add('trim', box((0.6, 0.03, 0.025), (0.55, y, top + 0.365), '#8f9593'))
    for side in (-1, 1):
        m.add('trim', box((0.08, 0.08, 0.27), (side * 0.96, BODY_BACK + 0.3, top + 0.125), FRAME))


def chassis(m):
    """What shows under the cab and the body: the frame, the axles and the shaft between them, the tanks, and the bumper."""
    far = m.far
    m.add('trim', mirrored(box((0.1, 7.0, 0.24), (0.43, -0.56, 0.95), FRAME)))
    bumper(m, CAB_FRONT - 0.06, 0.25, 0.72, 0.44, 1.19, BUMPER, corner=0.1, edge=0.025)
    if far:
        return
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.82, FRAME, 0.085, 0.22, sides=6)
        m.add('trim', mirrored(box((0.12, 1.1, 0.07), (0.6, y, 0.8), '#202325')))
    m.add('trim', pipe([(0, FRONT_AXLE, RADIUS + 0.02), (0, 0.3, 0.8), (0, REAR_AXLE, RADIUS + 0.02)], 0.05, '#3a3f42', 6), 70)
    m.add('trim', box((0.5, 0.6, 0.44), (0, 0.3, 0.84), FRAME))
    m.add('trim', box((1.0, 0.1, 1.9), (0, (CAB_BACK + BODY_FRONT) / 2, 1.95), '#202325'))
    drum(m, (0.84, 0.4, 0.76), (0.84, -0.9, 0.76), 0.25, '#8b938f')
    drum(m, (-0.84, 0.3, 0.8), (-0.84, -0.5, 0.8), 0.17, '#3a3f42', 8)
    m.add('trim', mirrored(bar((0.84, -0.2, 0.9), (0.5, -0.2, 0.98), 0.08, 0.05, FRAME)))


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
    body(m)
    deck(m)
    chassis(m)
    monitor(m)

    # The lamps: round ones in the bumper, square ones in the band at the back.
    if far:
        plain_lamp(m, 'lamp.head', (0.8, CAB_FRONT + 0.19, 0.96), (0.2, 0.2), lens=WARM, rim=0)
    else:
        round_lamp(m, 'lamp.head', (0.8, CAB_FRONT + 0.19, 0.96), 0.11)
    plain_lamp(m, 'lamp.tail', (0.9, BODY_BACK, 1.18), (0.22, 0.14), -1)
    plain_lamp(m, 'lamp.reverse', (0.62, BODY_BACK, 1.18), (0.14, 0.12), -1, lens=WHITE)
    if not far:
        m.add('trim', mirrored(box((0.14, 0.03, 0.08), (1.0, CAB_FRONT + 0.19, 0.96), AMBER)))

    # The light bar across the front of the cab's roof, blue lamps in the grille and on posts at
    # the back corners of the deck, in the bar's two banks, and an aerial.
    beacon_bar(m, (0, 2.5, CAB_ROOF + 0.015), 0.95, depth=0.32, height=0.12, middle='#3a3f42', feet=0.7, drop=0.03, pieces=1)
    for way, front, rear in () if far else ((-1, 'lamp.blue.b', 'lamp.blue.b'), (1, 'lamp.blue.a', 'lamp.blue.a')):
        m.add(front, on_cab(box((0.15, 0.03, 0.05), (way * 0.62, CAB_FRONT - 0.014, 1.67), BLUE)))
        lamp = box((0.24, 0.2, 0.18), (way * 0.96, BODY_BACK + 0.3, DECK + 0.4), BLUE)
        m.add(rear, soften(lamp, 0.03, 1))
    aerial(m, (0.7, 0.9, CAB_ROOF + 0.02), 0.7)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # Flat holders for the number plates: on the bumper and in the band at the back.
    m.add('trim', box((0.56, 0.02, 0.15), (0, CAB_FRONT + 0.198, 0.94), PLASTIC))
    m.add('trim', box((0.56, 0.02, 0.15), (0, BODY_BACK - 0.008, 1.18), PLASTIC))
    m.point('plate.front', (0, CAB_FRONT + 0.209, 0.94))
    m.point('plate.rear', (0, BODY_BACK - 0.019, 1.18), (0, 0, 180))
    m.point('hitch', (0, BODY_BACK - 0.12, 0.62), (0, 0, 180))
    m.point('winch', (0, CAB_FRONT + 0.2, 0.8))
    m.point('lamp.beam', (0, CAB_FRONT + 0.2, 0.96))
    m.point('seat', (-0.62, 2.35, 2.0))
    m.point('rack', (0, 1.45, CAB_ROOF + 0.04))
    m.point('flag', (1.0, -3.3, DECK + 0.05))
    m.point('teddy', (-0.5, 1.2, CAB_ROOF + 0.03))


make('garage', build, __file__, paintable=False)
