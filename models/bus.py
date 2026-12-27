# The bus: a service bus of the eighties, all flat sheets with small corners: a windscreen of one
# great pane from pillar to pillar that leans back over a flat face, a louvred panel over a black
# grille with round lamps, a roof like a lid with a dark gutter round it, big windows with sliding
# vents, and three pairs of folding doors on the right. Its one skin is drawn with sharp belts
# (see kit/vehicle/skin.py). Cream, with an orange band under the windows and an orange skirt.
# Blender -b --factory-startup -P models/bus.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import *  # noqa: E402,F403
from kit.vehicle.buses import METAL, SEAM  # noqa: E402
from kit.vehicle.skin import Skin, curve, tidy_flat, whole  # noqa: E402

CREAM, ORANGE, ROOF, HATCH, BLACK = '#efe6cc', '#d0773b', '#e9e0c8', '#e2d7b8', '#1c1f21'
FRAME = '#a9ada9'

# The wheels: small ones, the back axle well ahead of the tail.
FRONT_AXLE, REAR_AXLE = 2.8, -2.8
RADIUS, RIM = 0.48, 0.29
ARCH = dict(half=0.575, rise=0.53, power=2.1)

# --- The body, from the skirt up ---------------------------------------------------------------
GUTTER = 2.80
HEIGHTS = (0.30, 0.42, 0.82, 1.48, 1.56, 2.10, 2.74, GUTTER, 2.90)
FRONT_AT = curve((0.30, 4.93), (0.82, 4.965), (1.48, 4.95), (1.56, 4.94), (2.10, 4.855), (2.74, 4.74), (GUTTER, 4.73), (2.90, 4.62))
BOW = curve((0.30, 0.25), (1.50, 0.25), (GUTTER, 0.21), (2.90, 0.24))
HALF = curve((0.30, 1.235), (0.42, 1.25), (1.50, 1.25), (2.10, 1.225), (2.74, 1.185), (GUTTER, 1.185), (2.90, 1.12))
BACK_AT = curve((0.30, -5.74), (0.42, -5.77), (0.82, -5.79), (1.75, -5.79), (2.74, -5.655), (GUTTER, -5.65), (2.90, -5.52))
STERN = curve((0.30, 0.16), (GUTTER, 0.16), (2.90, 0.20))
FRONT_ROW = [(0, 0), (0.40, 0.07), (0.78, 0.26), (0.935, 0.43), (0.99, 0.68), (1.0, 1.0)]
BACK_ROW = [(1.0, 1.0), (0.985, 0.42), (0.92, 0.12), (0.62, 0.04), (0.31, 0), (0, 0)]
SIDE_ROW = [0.03, 0.18, 0.40, 0.62, 0.86, 0.97]


def skirt(x, y, z):
    """The lowest belts rise towards the tail, and under the front bumper."""
    return z + (max(0.14 * max(0.0, min(1.0, (-4.6 - y) / 1.1)), 0.13 * max(0.0, min(1.0, (y - 4.60) / 0.2))) if z < 0.5 else 0.0)


def roof(x, y, s, u):
    """The roof is a low lid: it climbs from its edge at the two ends and crowns across."""
    along = min(1.0, (4.62 - y) / 0.9, (y + 5.50) / 0.7)
    return 2.90 + 0.15 * (1 - u**2.6) * max(0.0, along) ** 0.7


def body_cage():
    return coach_cage(HEIGHTS, FRONT_AT, BOW, HALF, BACK_AT, STERN, FRONT_ROW, SIDE_ROW, BACK_ROW, roof, skirt, folds={3: 0.35, 4: 0.35, 6: 0.8, 7: 1.0})


# --- What is on it: along and up on the sides, across and up on the ends --------------------------
SILL, HEAD = 1.77, 2.68
BAYS = {
    'both': [],
    'left': [(4.56, 3.70), (3.42, 1.79), (1.70, 0.07), (-0.02, -1.65), (-1.74, -3.37), (-3.46, -5.09)],
    'right': [(3.42, 1.79), (1.70, 0.07), (-1.50, -3.02), (-3.11, -3.72)],
}
VENTED = {'left': (1, 3, 5), 'right': (0, 1)}
# The doors: front and back edge.
DOORS = [(4.53, 3.68), (-0.05, -1.40), (-3.84, -5.16)]
SCREEN = whole([(0, 1.555), (1.105, 1.555, 0.05), (1.045, 2.735, 0.06), (0, 2.735)])
REAR = whole([(0, 1.78), (1.05, 1.78, 0.07), (0.99, 2.69, 0.09), (0, 2.69)])
BAND, SKIRT = (1.48, 1.72), 0.82


def livery(body, far):
    body.print([(4.66, BAND[0]), (4.66, BAND[1]), (-9, BAND[1]), (-9, BAND[0])], 'side', ORANGE, facing=0.3)
    body.print([(9, 0), (9, 0.66), (4.66, 0.66), (4.66, SKIRT), (-9, SKIRT), (-9, 0)], 'side', ORANGE, facing=0.3)
    # The doors stay cream from top to toe.
    for front, back in [] if far else DOORS:
        body.print([(front, 0), (front, 2.77), (back, 2.77), (back, 0)], 'side', CREAM, both=False)
    body.print(whole([(0, 0), (1.3, 0), (1.3, 0.66), (1.06, 0.66), (1.06, 1.46), (0, 1.46)]), 'front', ORANGE, both=False)
    body.print(whole([(0, 0), (1.3, 0), (1.3, SKIRT), (0, SKIRT)]), 'back', ORANGE, both=False)
    body.print(whole([(0, BAND[0]), (1.3, BAND[0]), (1.3, BAND[1]), (0, BAND[1])]), 'back', ORANGE, both=False)
    # The gutter, dark, all the way round under the roof.
    for view in ('side', 'front', 'back'):
        if not far:
            body.print([(-9, 2.765), (9, 2.765), (9, GUTTER), (-9, GUTTER)], view, SEAM, both=view == 'side', facing=0.2)
        body.print([(-9, GUTTER), (9, GUTTER), (9, 4), (-9, 4)], view, ROOF, both=view == 'side', facing=0.05)
    body.print([(-3, -9), (3, -9), (3, 9), (-3, 9)], 'top', ROOF, both=False, facing=0.35)


def seams(body):
    side = [[(4.60, SKIRT), (-5.60, SKIRT)], [(4.66, 1.735), (-5.45, 1.735)]]
    lines(body, side)
    lines(body, [[(-5.44, 0.4), (-5.44, 2.76)]])
    lines(body, [[(4.66, 0.3), (4.66, 2.76)], [(3.60, 0.3), (3.60, 1.735)]], 'left')
    # The panel over the grille, and at the back the lid of the engine.
    lines(body, [[(-1.06, 1.46), (1.06, 1.46), (1.06, 1.02), (-1.06, 1.02), (-1.06, 1.46)]], 'front', False)
    lines(body, [[(-1.16, BAND[0]), (1.16, BAND[0])], [(-0.82, BAND[0]), (-0.82, 0.62)], [(0.82, BAND[0]), (0.82, 0.62)]], 'back', False)


def doors(m, body):
    """Folding doors: each leaf in a bright frame with a tall pane, dark rubber between them."""
    for number, (front, back) in enumerate(DOORS):
        foot = 0.90 if number == 0 else 1.46
        middle = (front + back) / 2
        if not m.far:
            lines(body, [[(front, 0.33), (front, 2.70), (back, 2.70), (back, 0.33)]], both=False, width=0.03, colour=FRAME)
            lines(body, [[(middle, 0.33), (middle, 2.70)]], both=False, width=0.05)
        for a, b in [] if m.far else ((front - 0.075, middle + 0.065), (middle - 0.065, back + 0.075)):
            windows(m, body, [pane(b, a, foot, 2.60, 0.035)], both=False, rim=0.018, steps=1, flat=1.0)


def glass(m, body):
    if m.far:
        # From far off the windows and doors of a side are one dark band.
        windows(m, body, [pane(-5.10, 4.50, SILL, HEAD)])
        windows(m, body, [SCREEN], 'front', False)
        return windows(m, body, [REAR], 'back', False)
    for side in ('left', 'right'):
        for number, (front, back) in enumerate(BAYS[side]):
            low = SILL if number or side == 'right' else 1.74
            view = 'left' if side == 'left' else 'side'
            windows(m, body, [pane(back, front, low, HEAD)], view, both=False)
            if number in VENTED[side] and not m.far:
                # The sliding vent along the top: a bright rail with two uprights over it.
                rail = HEAD - 0.255
                long = front - back - 0.09
                x = (flank(body, (front + back) / 2, rail) + 0.008) * (1 if side == 'right' else -1)
                chip(m, 'trim', box((0.018, long, 0.024), (x, (front + back) / 2, rail), METAL))
                for share in (0.30, 0.70):
                    chip(m, 'trim', box((0.018, 0.02, 0.21), (x - 0.002 * (1 if x > 0 else -1), front - 0.045 - long * share, rail + 0.115), METAL))
    # The great windscreen, and the narrow panes round its corners.
    windows(m, body, [SCREEN], 'front', False, rim=0.028, facing=0.3, flat=1.5)
    windows(m, body, [[(4.655, 1.58), (4.785, 1.58), (4.635, 2.66), (4.575, 2.66)]], 'side', rim=0.012, facing=0.25)
    windows(m, body, [REAR], 'back', False, rim=0.028, flat=1.5)


def face(m, body):
    band = whole([(0, 0.69), (1.08, 0.69, 0.02), (1.08, 0.985, 0.02), (0, 0.985)])
    if m.far:
        body.print(band, 'front', BLACK, both=False)
    else:
        body.sink(body.region(band, 'front', both=False), 0.025, '#272b2d', '#272b2d')
        mesh = whole([(0, 0.70), (0.70, 0.70), (0.70, 0.955), (0, 0.955)])
        m.add('trim', body.lift(body.region(mesh, 'front', both=False), 0.004, '#111416', bevel=0.004), casts=False)
        for k in range(3):
            z = 0.75 + 0.077 * k
            chip(m, 'trim', join(*[bar((a, ahead(body, a, 0.85) + 0.012, z), (b, ahead(body, b, 0.85) + 0.012, z), 0.016, 0.016, '#3a4043') for a, b in ((-0.69, 0), (0, 0.69))]))
        # The louvres of the panel over it: upright slots in two groups.
        for k in range(14):
            x = 0.63 - 0.068 * k - (0.03 if k > 6 else 0)
            chip(m, 'trim', box((0.034, 0.02, 0.165), (x, ahead(body, x, 1.24) - 0.004, 1.245), '#6b3a1c'))
        for x in (0.935, -0.935):
            chip(m, 'trim', soften(box((0.10, 0.045, 0.17), (x, ahead(body, abs(x), 1.24) + 0.008, 1.245), AMBER), 0.012, 1))
        # The hinges of the panel.
        for x in (0.62, -0.62):
            chip(m, 'trim', box((0.035, 0.03, 0.13), (x, ahead(body, x, 1.45) + 0.008, 1.45), METAL))
    eye(m, 'lamp.head', body, 0.875, 0.83, 0.088, WARM, '#4a5053', out=-0.008)
    # The bumper with its two rubbers.
    row = round_the_end(body, 0.55, 1.06, 4.70, 4)
    m.add('trim', blade(row[::2] if m.far else row, 0.43, 0.675, ORANGE, 0.10), 60)
    if not m.far:
        for x in (0.52, -0.52):
            chip(m, 'trim', box((0.085, 0.10, 0.262), (x, ahead(body, x, 0.55) + 0.068, 0.553), BLACK))
        chip(m, 'trim', soften(box((0.30, 0.03, 0.045), (-0.76, ahead(body, -0.76, 0.55) + 0.092, 0.56), BLACK), 0.01, 1))
        for x in (0.86, -0.86):
            chip(m, 'trim', box((0.17, 0.09, 0.09), (x, 4.93, 0.40), '#c9cdc6'))
    # The floor under it all.
    m.add('trim', box((1.7, 9.6, 0.16), (0, -0.3, 0.36), '#202325'))


def tail(m, body):
    row = round_the_end(body, 0.55, 1.06, -5.62, 3, -1)
    m.add('trim', blade(row[::2] if m.far else row, 0.43, 0.66, ORANGE, 0.10), 60)
    if m.far:
        body.print([(0.95, 0.74), (1.14, 0.74), (1.14, 1.16), (0.95, 1.16)], 'back', RED)
        return
    # A stack of lamps at each corner: amber, red, white, red.
    y = ahead(body, 1.03, 0.95, -1)
    chip(m, 'trim', mirrored(soften(box((0.155, 0.05, 0.47), (1.03, y - 0.006, 0.955), BLACK), 0.01, 1)))
    for part, z, colour in (('trim', 1.125, AMBER), ('lamp.tail', 1.012, RED), ('lamp.reverse', 0.899, WHITE), ('lamp.tail', 0.786, RED)):
        chip(m, part, mirrored(box((0.125, 0.05, 0.095), (1.03, y - 0.014, z), colour)))
    # The plate's place with its lamp, a dull strip under the window, and the air's way in at both corners.
    chip(m, 'trim', box((0.56, 0.03, 0.15), (0, ahead(body, 0, 0.95, -1) - 0.008, 0.95), BLACK))
    chip(m, 'trim', box((0.62, 0.06, 0.035), (0, ahead(body, 0, 1.05, -1) - 0.02, 1.055), CREAM))
    for z in range(4):
        chip(m, 'trim', mirrored(box((0.02, 0.19, 0.03), (flank(body, -5.58, 1.55) - 0.001, -5.565, 1.52 + 0.054 * z), BLACK)))
    chip(m, 'trim', box((0.20, 0.05, 0.05), (0, -5.89, 0.545), BLACK))


def fittings(m, body):
    # On the roof: three lids that stand open, and the scoop of the engine's air.
    for y in (2.35, -0.35, -2.95):
        lid = prism([(y + 0.40, 3.115), (y + 0.36, 3.165), (y - 0.36, 3.165), (y - 0.42, 3.10), (y - 0.38, 3.02), (y + 0.36, 3.02)], -0.36, 0.36, HATCH)
        m.add('painted', soften(lid, 0.02, 1), 60)
    m.add('painted', soften(box((0.95, 0.72, 0.13), (0, -4.35, 3.075), HATCH), 0.03, 1))
    # The mirrors: tall black boxes hung from the front corners.
    for side in (1, -1):
        top, x = (2.30, 1.36) if side > 0 else (2.02, 1.42)
        head = soften(box((0.20, 0.10, 0.40), (side * x, 4.86, top), BLACK), 0.03, 1)
        m.add('trim', head, 180)
        chip(m, 'trim', box((0.155, 0.012, 0.33), (side * x, 4.807, top), '#8fa3ad'))
        for z in (top + 0.19, top - 0.17):
            m.add('trim', pipe([(side * 1.17, 4.66, z + 0.03), (side * (x - 0.04), 4.86, z)], 0.013, BLACK, 5), 70)
    # Three wipers lying to one side along the foot of the glass.
    for x0, x1 in ((0.86, 0.10), (0.18, -0.55), (-0.40, -1.00)):
        a = Vector((x1, ahead(body, x1, 1.545) + 0.02, 1.525))
        b = Vector((x0, ahead(body, x0, 1.67) + 0.02, 1.67))
        chip(m, 'trim', bar(a, b, 0.022, 0.016, BLACK))
    # Small ambers along the sides, and the lamps over the doors.
    for y, z in ((3.52, 1.30), (0.02, 0.68), (-4.40, 0.68)):
        chip(m, 'trim', mirrored(box((0.02, 0.10, 0.05), (flank(body, y, z) + 0.004, y, z), AMBER)))
    for front, back in DOORS:
        y = (front + back) / 2
        chip(m, 'trim', box((0.05, 0.20, 0.05), (flank(body, y, 2.735) + 0.012, y, 2.738), HATCH))
    for y in (2.07,):
        chip(m, 'trim', mirrored(box((0.42, 0.03, 0.34), (0.98, y, 0.33), '#24282a')))


def build(m):
    far = m.far
    body = Skin(body_cage(), CREAM, 0 if far else 1)
    m.skins.append(body)
    livery(body, far)
    if not far:
        seams(body)
        lips(m, body, (FRONT_AXLE, REAR_AXLE), RADIUS, colour='#c3c6c1', **ARCH)
    openings(m, body, (FRONT_AXLE, REAR_AXLE), RADIUS, **ARCH)
    glass(m, body)
    doors(m, body)
    face(m, body)
    tail(m, body)
    if not far:
        fittings(m, body)
    m.add('painted', tidy_flat(body.solid, 11.0 if far else 7.0), 40)
    stand_axles(m, [('f', FRONT_AXLE, 1.075, 0.27, False), ('r', REAR_AXLE, 0.965, 0.52, True)], RADIUS, RIM, '#8d9290', sides=14)

    m.point('plate.front', (0, 5.068, 0.555))
    m.point('plate.rear', (0, -5.821, 0.95), (0, 0, 180))
    m.point('lamp.beam', (0, 5.05, 0.83))
    m.point('seat', (-0.72, 4.05, 1.85))


make('traffic', build, __file__, paintable=False)
