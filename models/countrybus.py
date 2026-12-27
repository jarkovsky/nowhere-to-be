# The country bus: a bus of the sixties that served the villages, all of it round: a roof like a loaf,
# a windscreen of two curved halves that lean back and wrap round the corners, a wide smiling grille of bright bars
# under it, single round lamps, eight windows a side with round corners, one folding door on the
# right behind the front wheels, broad cream lips on the wheel arches, bright strips along its
# sides and bumpers, and a rack on the roof. Red below and under the windows, cream between and above.
# Blender -b --factory-startup -P models/countrybus.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import *  # noqa: E402,F403
from kit.vehicle.buses import METAL  # noqa: E402
from kit.vehicle.skin import Skin, curve, tidy_flat, whole  # noqa: E402

RED_PAINT, CREAM, ROOF = '#a8442f', '#efe6cc', '#ebe2c6'
BRIGHT_STRIP, BLACK = '#c9ccc7', '#1c1f21'

# The wheels: big ones, the back axle a long way ahead of the tail.
FRONT_AXLE, REAR_AXLE = 2.725, -2.725
RADIUS, RIM = 0.53, 0.30
ARCH = dict(half=0.62, rise=0.655, power=2.0)

# --- The body, from the skirt up ---------------------------------------------------------------
HEIGHTS = (0.46, 0.62, 1.00, 1.70, 2.10, 2.48, 2.66, 2.79)
FRONT_AT = curve((0.46, 4.04), (0.60, 4.09), (0.95, 4.15), (1.35, 4.165), (1.70, 4.12), (2.10, 3.98), (2.48, 3.81), (2.66, 3.66), (2.79, 3.42))
BOW = curve((0.46, 0.58), (1.70, 0.58), (2.48, 0.40), (2.79, 0.42))
HALF = curve((0.46, 1.20), (0.60, 1.23), (0.95, 1.25), (1.70, 1.25), (2.10, 1.225), (2.48, 1.17), (2.66, 1.09), (2.79, 0.95))
BACK_AT = curve((0.46, -6.27), (0.95, -6.29), (1.35, -6.26), (1.70, -6.18), (2.10, -6.02), (2.48, -5.82), (2.66, -5.68), (2.79, -5.46))
STERN = curve((0.46, 0.86), (1.70, 0.82), (2.48, 0.46), (2.79, 0.46))


def roof(x, y, s, u):
    """The roof climbs in from all round to a flat crown."""
    along = min(1.0, (3.42 - y) / 1.1, (y + 5.48) / 1.1)
    return 2.79 + 0.115 * (1 - u**2.2) * max(0.0, along) ** 0.6


def body_cage(far):
    # From far off every other belt and column will do.
    heights, ends = ((0.46, 1.00, 1.70, 2.48, 2.79), [0, 0.55, 0.90, 1.0]) if far else (HEIGHTS, [0, 0.36, 0.68, 0.89, 0.98, 1.0])
    # The tail is rounder than the face.
    row, tail = oval_row(ends), oval_row(ends, 1.7)
    return coach_cage(heights, FRONT_AT, BOW, HALF, BACK_AT, STERN, row, [0.12, 0.50, 0.88], tail[::-1], roof)


# --- What is on it: along and up on the sides, across and up on the ends --------------------------
SILL, HEAD = 1.80, 2.485
MIDDLE_BAYS = [(0.46, -0.64), (-0.75, -1.86), (-1.97, -3.09), (-3.20, -4.37)]
BAYS = {'both': [(2.57, 1.75), *MIDDLE_BAYS], 'left': [(1.63, 0.58)]}
VENTED = (-0.64, -3.09)
FIRST = [(2.79, SILL, 0.10), (3.50, SILL, 0.10), (3.36, HEAD, 0.10), (2.79, HEAD, 0.10)]
LAST = [(-5.37, SILL, 0.14), (-4.46, SILL, 0.12), (-4.46, HEAD, 0.12), (-5.27, HEAD, 0.16)]
DOOR = (1.72, 0.58)
SCREEN = [(0.04, 1.83, 0.06), (1.165, 1.80, 0.16), (1.095, 2.50, 0.18), (0.04, 2.57, 0.06)]
REAR = [(0.035, 1.86, 0.06), (1.13, 1.86, 0.20), (1.00, 2.50, 0.22), (0.035, 2.55, 0.06)]
BAND, SKIRT = (1.45, 1.70), 0.92
GRILLE = [(0, 0.84), (0.44, 0.86, 0.14), (0.585, 1.30, 0.20), (0.40, 1.43, 0.14), (0, 1.455)]


def livery(body, far):
    belt_print(body, 0, SKIRT, RED_PAINT)
    belt_print(body, BAND[0], BAND[1], RED_PAINT)
    # The back is red from the skirt to the windows.
    body.print(whole([(0, 0.2), (1.15, 0.2), (1.15, BAND[1]), (0, BAND[1])]), 'back', RED_PAINT, both=False, facing=0.2)
    if far:
        return
    # On the face the band dips to the grille, and the skirt climbs from under the bumper to the sides.
    body.print(whole([(0, 0.2), (0.62, 0.2), (0.62, 0.70), (0, 0.70)]), 'front', CREAM, both=False, facing=0.05)
    body.print([(0.60, 0.2), (0.60, 0.70), (1.30, SKIRT), (1.30, 1.44), (0, 1.44), (0, 0.2)], 'front', CREAM, facing=0.05)
    body.print([(0.55, 0.2), (0.55, 0.66), (1.17, SKIRT), (1.40, SKIRT), (1.40, 0.2)], 'front', RED_PAINT, facing=0.05)
    body.print(whole([(0, 1.16), (0.42, 1.18), (1.16, 1.46), (0, 1.46)]), 'front', RED_PAINT, both=False, facing=0.05)


def strips(m, body):
    """Bright strips along the sides: under the windows and along the skirt."""
    front, back = DOOR
    reach = ARCH['half'] + 0.10
    level = [(1.72, 0.04, runs) for runs in ([(-1, 3.36, -5.36)], [(1, 3.36, front), (1, back, -5.36)])]
    level += [(SKIRT + 0.012, 0.034, [(-1, FRONT_AXLE - reach, REAR_AXLE + reach), (-1, REAR_AXLE - reach, -5.40)])]
    level += [(SKIRT + 0.012, 0.034, [(1, FRONT_AXLE - reach, front), (1, back, REAR_AXLE + reach), (1, REAR_AXLE - reach, -5.40)])]
    for z, tall, runs in level:
        for sign, a, b in runs:
            chip(m, 'trim', box((0.03, a - b, tall), (sign * flank(body, (a + b) / 2, z), (a + b) / 2, z), BRIGHT_STRIP))
    # Round the two ends it is only a painted line.
    for view, wide in (('front', 1.22), ('back', 1.20)):
        laid(m, body, [[(-wide, 1.711), (wide, 1.711)]], view, False, 0.03, 0.008, BRIGHT_STRIP)


def seams(m, body):
    laid(m, body, [[(y, 0.47), (y, 1.70)] for y in (-0.69, -1.92, -4.42, -5.42)])
    laid(m, body, [[(2.68, 1.40), (2.68, 2.55), (1.68, 2.55), (1.68, 0.48)]], 'left')
    laid(m, body, [[(0.66, 0.72), (0.66, 1.70)], [(-0.66, 0.72), (-0.66, 1.70)]], 'front', False)
    laid(m, body, [[(0.80, 0.72), (0.80, 1.68)], [(-0.80, 0.72), (-0.80, 1.68)]], 'back', False)
    # The moulding that parts the sides from the roof runs down before the screen and behind the last window.
    laid(m, body, [[(3.62, 1.74), (3.53, 2.24), (3.46, 2.44), (3.35, 2.55), (3.16, 2.585), (-5.06, 2.585), (-5.25, 2.55), (-5.36, 2.44), (-5.41, 2.24), (-5.47, 1.74)]], width=0.026, proud=0.006, colour='#b0563f')


def glass(m, body):
    if m.far:
        windows(m, body, [[(-5.36, SILL), (3.46, SILL), (3.32, HEAD), (-5.26, HEAD)]])
        windows(m, body, [SCREEN], 'front', facing=0.12)
        return windows(m, body, [REAR], 'back', facing=0.15)
    windows(m, body, [FIRST, LAST], steps=2)
    windows(m, body, [pane(back, front, SILL, HEAD, 0.10) for front, back in BAYS['both']])
    windows(m, body, [pane(back, front, SILL, HEAD, 0.10) for front, back in BAYS['left']], 'left', False)
    # The vents: a bright rail across with an upright over it.
    spans = [b for b in BAYS['both'] if b[1] in VENTED] + [(-4.50, -5.27), (3.38, 2.83)]
    for front, back in spans:
        rail, long, mid = HEAD - 0.17, front - back - 0.05, (front + back) / 2
        x = flank(body, mid, rail) + 0.009
        chip(m, 'trim', mirrored(box((0.02, long, 0.022), (x, mid, rail), METAL)))
        chip(m, 'trim', mirrored(box((0.02, 0.02, 0.14), (x - 0.008, mid, rail + 0.075), METAL)))
    windows(m, body, [SCREEN], 'front', rim=0.026, facing=0.12, flat=5.0, steps=3)
    windows(m, body, [REAR], 'back', rim=0.026, facing=0.15, flat=5.0, steps=3)


def door(m, body):
    """Four narrow leaves, each with a tall pane with round ends."""
    front, back = DOOR
    if m.far:
        return
    laid(m, body, [[(front, 0.47), (front, 2.50), (back, 2.50), (back, 0.47)]], both=False, width=0.034, proud=0.012, colour=BRIGHT_STRIP)
    leaf = (front - back) / 4
    laid(m, body, [[(back + leaf * k, 0.47), (back + leaf * k, 2.48)] for k in (1, 3)], both=False, width=0.014)
    laid(m, body, [[(back + leaf * 2, 0.47), (back + leaf * 2, 2.48)]], both=False, width=0.03)
    for k in range(4):
        mid = back + leaf * (k + 0.5)
        windows(m, body, [pane(mid - 0.095, mid + 0.095, 1.42, 2.42, 0.055)], both=False, rim=0.018, steps=1, flat=1.5)
    chip(m, 'trim', box((0.10, 1.10, 0.05), (1.19, (front + back) / 2, 0.45), METAL))


def grille(m, body):
    drawn = whole(GRILLE)
    if m.far:
        return body.print(drawn, 'front', '#6d7472', both=False)
    body.sink(body.region(drawn, 'front', both=False, steps=2), 0.05, '#17191a', '#17191a')
    outline = rounded(drawn, 3)
    outline = [p for i, p in enumerate(outline) if math.dist(p, outline[i - 1]) > 0.01]

    def wide(z):
        """How far out the opening is at a height."""
        found = [a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) for a, b in zip(outline, outline[1:] + outline[:1]) if (a[1] - z) * (b[1] - z) < 0]
        return max(found, default=0)

    def tall(x):
        found = [a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]) for a, b in zip(outline, outline[1:] + outline[:1]) if (a[0] - x) * (b[0] - x) < 0]
        return min(found), max(found)

    for k in range(6):
        z = 0.93 + 0.088 * k
        out = wide(z)
        spots = [Vector((x, ahead(body, x, z) - 0.004, z)) for x in (-out, -out * 0.5, 0, out * 0.5, out)]
        chip(m, 'trim', sweep([[p + Vector((0, a, b)) for a, b in ((-0.02, -0.009), (0.004, -0.009), (0.004, 0.009), (-0.02, 0.009))] for p in spots], BRIGHT_STRIP))
    for k in range(-6, 7):
        x = 0.0815 * k + 0.003
        low, high = tall(x)
        middle = (low + high) / 2
        a, b, c = (Vector((x, ahead(body, x, z) - 0.018, z)) for z in (low, middle, high))
        chip(m, 'trim', sweep([[p + Vector((s, t, 0)) for s, t in ((-0.007, -0.012), (0.007, -0.012), (0, 0.008))] for p in (a, b, c)], '#aeb3af'))
    m.add('trim', ring(body, outline, 1, 0.052, 0.03, BRIGHT_STRIP), 60, casts=False)


def bumpers(m, body):
    far = m.far
    # Rounded blades: three pieces in front with the plate between the outer two, and one at each corner behind.
    bulb = [(-0.05, 0.05), (0.055, 0.0), (0.10, 0.16), (0.115, 0.5), (0.10, 0.84), (0.055, 1.0), (-0.05, 0.95)]
    if far:
        bulb = [(-0.05, 0), (0.10, 0.1), (0.10, 0.9), (-0.05, 1)]
    row = round_the_end(body, 0.60, 1.02, 3.56, 5)
    m.add('trim', blade(row[::2] if far else row, 0.49, 0.72, CREAM, section=bulb), 60)
    tail_row = round_the_end(body, 0.58, 0.98, -5.62, 5, -1)
    piece = tail_row[2:]
    corner = sweep([[Vector((x + a * out, y + b * out, 0.47 + 0.23 * up)) for out, up in bulb] for x, y, a, b in (piece[::2] if far else piece)], CREAM)
    bmesh.ops.recalc_face_normals(corner, faces=corner.faces[:])
    m.add('trim', mirrored(corner), 60)
    if far:
        return
    for spots, z in ((row[3:8], 0.61), (tail_row[3:8], 0.59)):
        strip = sweep([[Vector((x + a * out, y + b * out, z + up)) for out, up in ((0.10, -0.03), (0.128, -0.022), (0.128, 0.022), (0.10, 0.03))] for x, y, a, b in spots], BRIGHT_STRIP)
        bmesh.ops.recalc_face_normals(strip, faces=strip.faces[:])
        chip(m, 'trim', mirrored(strip))


def fittings(m, body):
    # Flashers on the corners of the face and on the sides, and round reflectors along the skirt.
    amber = lathe([(0, -0.03), (0.05, -0.03), (0.05, 0.012), (0.034, 0.034), (0, 0.04)], 10, AMBER, axis=1)
    bmesh.ops.scale(amber, verts=amber.verts[:], vec=(1, 1, 1.6))
    bmesh.ops.rotate(amber, verts=amber.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(-0.75, 3, 'Z'))
    chip(m, 'trim', mirrored(move(amber, (1.09, ahead(body, 1.09, 1.33), 1.33))))
    side = lathe([(0, -0.02), (0.042, -0.02), (0.042, 0.01), (0, 0.02)], 7, AMBER)
    for y in (0.17, -1.90, -4.24):
        chip(m, 'trim', mirrored(move(copy(side), (flank(body, y, 0.67), y, 0.67))))
    tall = copy(side)
    bmesh.ops.scale(tall, verts=tall.verts[:], vec=(1.3, 1.1, 2.0))
    chip(m, 'trim', mirrored(move(tall, (flank(body, 2.64, 1.41), 2.64, 1.41))))
    side.free()
    # Behind: tall lamps on the round corners, the plate under a bright strip with its light.
    y = ahead(body, 1.03, 1.10, -1)
    for part, z, colour in (('trim', 1.205, AMBER), ('lamp.tail', 1.10, RED), ('lamp.reverse', 0.995, WHITE)):
        lamp = box((0.105, 0.09, 0.10), (0, 0, 0), colour)
        bmesh.ops.rotate(lamp, verts=lamp.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(0.85, 3, 'Z'))
        chip(m, part, mirrored(move(lamp, (1.035, y + 0.006, z))))
    chip(m, 'trim', soften(box((0.56, 0.05, 0.03), (0, ahead(body, 0, 1.235, -1) - 0.015, 1.235), BRIGHT_STRIP), 0.008, 1))
    chip(m, 'trim', box((0.32, 0.12, 0.13), (0, -6.30, 0.55), BLACK))
    # Mirrors on bent arms from the corners of the face.
    for sign in (1, -1):
        m.add('trim', pipe([(sign * 1.12, 3.86, 1.72), (sign * 1.24, 3.98, 1.76), (sign * 1.33, 4.02, 1.95)], 0.014, METAL, 5), 80)
        chip(m, 'trim', soften(box((0.17, 0.07, 0.29), (sign * 1.34, 4.02, 2.06), BLACK), 0.03, 1))
        chip(m, 'trim', box((0.13, 0.012, 0.24), (sign * 1.34, 3.98, 2.06), '#8fa3ad'))
    # A wiper on each half of the screen.
    for x0, x1 in ((0.52, 0.16), (-0.42, -0.78)):
        a = Vector((x0, ahead(body, x0, 1.80) + 0.02, 1.79))
        b = Vector((x1, ahead(body, x1, 2.10) + 0.025, 2.10))
        chip(m, 'trim', bar(a, b, 0.02, 0.016, METAL))
    # The roof: a flat hatch before and behind the rack.
    for front, back in ((2.10, 0.86), (-3.10, -4.10)):
        m.add('painted', soften(box((0.95, front - back, 0.10), (0, (front + back) / 2, 2.915), ROOF), 0.035, 1), 60, casts=False)
    # The rack: two rails round a low frame, open at nothing, on short legs.
    front, back, half = 0.36, -2.98, 0.62
    foot = above(body, half, -1)
    corners = [(half - 0.12, front), (half, front - 0.12), (half, back + 0.12), (half - 0.12, back)]
    way = whole(corners)
    for z, r in ((3.10, 0.016), (3.00, 0.012)):
        m.add('trim', pipe([(x, y, z) for x, y in way], r, CREAM, 5, loop=True), 80)
    for y in (front - 0.12, -0.75, -1.87, back + 0.12):
        chip(m, 'trim', mirrored(box((0.022, 0.022, 3.10 - foot + 0.03), (half, y, (3.10 + foot - 0.03) / 2), CREAM)))
        if y == -1.87:
            chip(m, 'trim', box((half * 2, 0.03, 0.02), (0, y, 2.95), CREAM))
    # Flaps behind the wheels.
    chip(m, 'trim', mirrored(box((0.36, 0.025, 0.36), (1.0, 1.99, 0.36), '#24282a')))


def build(m):
    far = m.far
    body = Skin(body_cage(far), CREAM, 0 if far else 1)
    m.skins.append(body)
    livery(body, far)
    if not far:
        seams(m, body)
        strips(m, body)
        lips(m, body, (FRONT_AXLE, REAR_AXLE), RADIUS, colour=CREAM, wide=0.09, proud=0.04, foot=0.44, **ARCH)
    openings(m, body, (FRONT_AXLE, REAR_AXLE), RADIUS, **ARCH)
    glass(m, body)
    door(m, body)
    grille(m, body)
    eye(m, 'lamp.head', body, 0.80, 0.985, 0.115, WARM, BRIGHT_STRIP, turn=0.35, out=0.01)
    bumpers(m, body)
    m.add('trim', box((1.7, 8.8, 0.16), (0, -1.1, 0.50), '#202325'))
    if not far:
        fittings(m, body)
    else:
        body.print([(0.93, 0.95), (1.11, 0.95), (1.11, 1.26), (0.93, 1.26)], 'back', RED)
    m.add('painted', tidy_flat(body.solid, 12.0 if far else 7.3), 80 if far else 40)
    stand_axles(m, [('f', FRONT_AXLE, 1.03, 0.28, False), ('r', REAR_AXLE, 0.93, 0.56, True)], RADIUS, RIM, '#a3a7a2', sides=14)

    m.point('plate.front', (0, FRONT_AT(0.6) + 0.122, 0.605))
    m.point('plate.rear', (0, BACK_AT(1.08) - 0.006, 1.08), (0, 0, 180))
    m.point('lamp.beam', (0, 4.10, 0.985))
    m.point('seat', (-0.68, 3.00, 1.70))


make('traffic', build, __file__, paintable=False)
