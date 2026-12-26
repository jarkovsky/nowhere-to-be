# The ambulance: a high-roofed panel van of today, as the Czech rescue service fits its own out. Its
# body is one smooth skin (see kit/vehicle/skin.py): a short sloping bonnet that runs on into a
# raked windscreen and up over the forehead, dark bumpers, a black rubbing strip between square
# arches, a grille in a frame the colour of the car and tall lamps at its back corners. Bright
# lemon yellow, with two rows of green chequers, the service's name in red over them, a dark
# window with slanted grey stripes, red ones round the back corners, and the star of life. The
# word over the windscreen is written back to front, to be read in a driver's mirror.
# Blender -b --factory-startup -P models/ambulance.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bmesh  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.livery import life_star, on_side, word  # noqa: E402
from kit.vehicle.skin import Skin, curve, shell, thinned, tidy_flat, whole  # noqa: E402

YELLOW, GREEN, SCARLET, STAR = '#f2ee12', '#0b8a5c', '#dc2f1e', '#1d57a8'
WHITE_PAINT, GREY = '#f3f6f2', '#d3d9d6'
PLASTIC, GLOSS, GLASS, HOUSING, GRILLE = '#33383b', '#121518', '#1c2a33', '#2a3237', '#0e1012'
CLEAR, SMOKED = '#d9dedd', '#8e1a15'

FRONT_AXLE, REAR_AXLE, TRACK = 1.8325, -1.8325, 0.865
RADIUS, TYRE, RIM = 0.35, 0.235, 0.215
ARCH = dict(half=0.41, rise=0.41, power=2.3)

# --- The body, as slices from the sill up --------------------------------------------------
# How far forward the middle of its front reaches at each height, how far its corners stand
# behind that, half its width, and where its back is.
FRONT_AT = curve((0.27, 2.68), (0.36, 2.78), (0.50, 2.845), (0.62, 2.84), (0.78, 2.80), (0.95, 2.79), (1.07, 2.75), (1.16, 2.64), (1.25, 2.45), (1.33, 2.23), (1.40, 2.01), (1.60, 1.80), (1.85, 1.55), (2.12, 1.285), (2.22, 1.19), (2.33, 1.07), (2.43, 0.91), (2.50, 0.70))
BOW = curve((0.27, 0.60), (0.95, 0.62), (1.07, 0.60), (1.40, 0.46), (2.12, 0.33), (2.50, 0.22))
HALF = curve((0.27, 0.965), (0.40, 0.985), (0.75, 1.0), (1.05, 1.005), (1.40, 0.985), (1.85, 0.94), (2.20, 0.90), (2.33, 0.872), (2.43, 0.81), (2.50, 0.71))
BACK_AT = curve((0.27, -3.03), (0.45, -3.055), (0.9, -3.05), (1.4, -3.03), (2.2, -2.965), (2.35, -2.94), (2.43, -2.90), (2.50, -2.80))
HEIGHTS = (0.27, 0.34, 0.48, 0.64, 0.80, 0.95, 1.07, 1.16, 1.27, 1.36, 1.42, 1.62, 1.86, 2.08, 2.22, 2.33, 2.43, 2.50)
FOLDS = {2: 0.3, 6: curve((2.2, 0), (2.5, 0.55)), 10: curve((1.4, 0), (1.7, 0.5))}
# Its columns: across the front as shares of the half width and of the bow, then along the side.
ACROSS = 4
FRONT_ROW = [(0, 0), (0.26, 0.03), (0.52, 0.12), (0.74, 0.29), (0.885, 0.50), (0.965, 0.74), (0.995, 1.0)]
SIDE_ROW = [1.75, 1.35, 0.95, 0.55, 0.1, -0.4, -0.9, -1.4, -1.9, -2.4, -2.78]
BACK_ROW = [(0.985, 0.10), (0.94, 0.03), (0.80, 0.008), (0.54, 0.003), (0.27, 0), (0, 0)]
ROOF = curve((0.75, 2.50), (0.4, 2.555), (-0.2, 2.585), (-1.5, 2.59), (-2.6, 2.575), (-2.8, 2.555))


def _body():
    belts = []
    for z in HEIGHTS:
        front, bow, half, back = FRONT_AT(z), BOW(z), HALF(z), BACK_AT(z)
        corner, low = front - bow, 2.845 - 0.62
        belt = [(half * a, front - bow * b, z) for a, b in FRONT_ROW]
        for y in SIDE_ROW:
            # Ahead of the cab door's back edge the columns draw back with the corner.
            there = y if y < 0.4 else 0.4 + (y - 0.4) * (corner - 0.4) / (low - 0.4)
            belt.append((half * (1 - 0.018 * max(0.0, there - 0.4)), there, z))
        belt += [(half * a, back + b, z) for a, b in BACK_ROW]
        belts.append(belt)
    return shell(belts, ACROSS, ACROSS, lambda x, y, s, u: 2.50 + (ROOF(y) - 2.50) * (1 - u**2.4), sharp=FOLDS)


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) ----------
CAB_WINDOW = [(0.565, 2.04, 0.05), (1.02, 2.03, 0.05), (1.17, 1.94), (1.80, 1.275), (1.60, 1.30), (1.15, 1.345), (0.63, 1.455, 0.06)]
CAB_PANES = [
    [(0.595, 2.015, 0.04), (1.02, 2.005, 0.03), (1.125, 1.925), (1.125, 1.368), (0.66, 1.475, 0.05)],
    [(1.155, 1.895), (1.60, 1.42), (1.60, 1.325), (1.155, 1.362)],
]
SIDE_WINDOW = [(0.24, 2.05, 0.05), (-1.02, 2.05, 0.05), (-1.02, 1.42, 0.05), (0.24, 1.42, 0.05)]
SIDE_PANES = [[(0.215, 2.025, 0.04), (-0.995, 2.025, 0.04), (-0.995, 1.445, 0.04), (0.215, 1.445, 0.04)]]
COWL = whole([(0, 1.415), (0.80, 1.415), (0.80, 1.52), (0, 1.52)])
SCREEN = whole([(0, 1.475), (0.45, 1.475), (0.775, 1.485, 0.03), (0.715, 2.03, 0.07), (0.42, 2.085), (0, 2.10)])
BACK_WINDOW = [(0.055, 1.40, 0.04), (0.72, 1.40, 0.10), (0.79, 1.55, 0.05), (0.755, 2.05, 0.06), (0.055, 2.05, 0.04)]
BACK_PANE = [(0.08, 1.425, 0.03), (0.71, 1.425, 0.08), (0.765, 1.56, 0.04), (0.73, 2.025, 0.04), (0.08, 2.025, 0.03)]
SURROUND = whole([(0, 1.115), (0.40, 1.105), (0.565, 1.075, 0.03), (0.545, 0.89, 0.04), (0.44, 0.70, 0.06), (0.36, 0.665), (0, 0.655)])
MESH = whole([(0, 1.065), (0.40, 1.055), (0.51, 1.035, 0.02), (0.495, 0.90, 0.03), (0.405, 0.735, 0.05), (0.34, 0.715), (0, 0.705)])
INTAKE = whole([(0, 0.605), (0.40, 0.605), (0.50, 0.635), (0.44, 0.52, 0.02), (0.36, 0.505), (0, 0.50)])
LAMP = ([(0.600, 1.072), (0.578, 0.955), (0.62, 0.915), (1.1, 0.915), (1.1, 1.075), (0.80, 1.075)], [(2.10, 1.085), (2.26, 0.96), (2.34, 0.915), (3.0, 0.915), (3.0, 1.075), (2.40, 1.075)])
TAIL_LAMP = ([(0.885, 0.76), (1.1, 0.76), (1.1, 1.335), (0.885, 1.335)], [(-2.835, 0.76), (-3.2, 0.76), (-3.2, 1.335), (-2.835, 1.335)])
STRIP = (0.535, 0.755)
ROWS, COLUMN = (0.785, 0.965, 1.145), 0.36


def rising(front, wide, low, high, run):
    """A stripe across a side that climbs towards the back: `run` further back at its top than at its foot."""
    return [(front, low), (front - wide, low), (front - wide - run, high), (front - run, high)]


def livery(body, far):
    # The chequers, from the arch of the front wheel to the tail lamps.
    for row, (low, high) in enumerate(zip(ROWS, ROWS[1:])):
        for k in range(14):
            front = 2.02 - COLUMN * k
            if k % 2 == row and front - COLUMN > -2.85:
                body.print([(front, low), (front - COLUMN, low), (front - COLUMN, high), (front, high)], 'side', GREEN, facing=0.4)
    # Red along the edge of the roof over the cab, and two stripes that lean round the back corners.
    body.print([(0.72, 2.27), (0.60, 2.345), (-0.95, 2.345), (-0.95, 2.27)], 'side', SCARLET, facing=0.3)
    for front in (-2.30, -2.52):
        body.print(rising(front, 0.13, 1.16, 2.22, 0.24), 'side', SCARLET, facing=0.3)
    # On the bonnet, a red slash along either edge.
    body.print([(0.60, 2.60), (0.80, 2.42), (0.80, 1.98), (0.64, 1.98), (0.36, 2.68)], 'top', SCARLET, facing=0.3)
    if far:
        return
    name = word('ZDRAVOTNICKÁ ZÁCHRANNÁ SLUŽBA', 0.115, (-0.86, 1.255), SCARLET, weight=0.2, slant=0.2)
    for sign, outline, colour in on_side(name) + on_side(life_star((-1.75, 1.84), 0.25, STAR)):
        body.print(outline, 'side' if sign > 0 else 'left', colour, both=False)
    for outline, colour in life_star((0, 2.36), 0.17, STAR, WHITE_PAINT):
        body.print([(-a, b) for a, b in outline], 'top', colour, both=False, facing=0.3)
    # Over the windscreen, back to front.
    for outline, colour in word('AMBULANCE', 0.12, (0, 2.205), SCARLET, weight=0.2):
        body.print(outline, 'front', colour, both=False, facing=0.2)
    # The back doors: slanted stripes under the windows, the word over them and the star.
    for k in range(5):
        foot = 0.10 + 0.19 * k
        body.print(clipped([(foot, 0.62), (foot + 0.095, 0.62), (foot - 0.105, 0.92), (foot - 0.20, 0.92)], (0.03, 0.62), (0.84, 0.92)), 'back', SCARLET, facing=0.4)
    for outline, colour in word('AMBULANCE', 0.13, (0, 2.19), SCARLET, weight=0.2) + life_star((-0.45, 1.16), 0.12, STAR) + word('155', 0.15, (0.45, 1.16), SCARLET, weight=0.2):
        body.print(outline, 'back', colour, both=False)
    # The roof, to be read from above.
    for outline, colour in life_star((0, -0.75), 0.27, STAR, WHITE_PAINT) + word('RZP 1', 0.40, (0, -1.55), STAR, weight=0.16):
        body.print(outline, 'top', colour, both=False)


def plastics(body):
    """The dark bumpers, and the rubbing strip between them."""
    body.print([(3.0, 0.0), (3.0, 0.90), (2.36, 0.90), (2.17, 0.745), (2.17, 0.0)], 'side', PLASTIC, facing=0.25)
    body.print(whole([(0, 0.62), (0.45, 0.66), (0.56, 0.86), (0.575, 1.085), (0.605, 1.085), (0.605, 0.90), (1.1, 0.90), (1.1, 0), (0, 0)]), 'front', PLASTIC, both=False, facing=0.2)
    body.print([(2.3, STRIP[0]), (2.3, STRIP[1]), (-2.80, STRIP[1]), (-2.80, STRIP[0])], 'side', PLASTIC, facing=0.3)
    body.print([(-2.72, 0.0), (-2.80, STRIP[1]), (-3.3, STRIP[1]), (-3.3, 0.0)], 'side', PLASTIC, facing=0.25)
    body.print(whole([(0, 0.52), (0.83, 0.52), (0.88, 0.58), (0.88, STRIP[1]), (1.1, STRIP[1]), (1.1, 0), (0, 0)]), 'back', PLASTIC, both=False, facing=0.2)


def seams(body):
    for line in (
        [(0.47, 2.18), (0.47, 0.98), (0.40, 0.82), (0.40, 0.30)],
        [(1.62, 1.29), (1.60, 1.05), (1.44, 0.80), (1.42, 0.52)],
        [(0.47, 2.18), (0.95, 2.17), (1.20, 2.02), (1.78, 1.40)],
    ):
        body.seam(line, 'side')
    # The sliding door is on the right only, with the rail it runs on behind it.
    for line in ([(0.36, 2.19), (-1.13, 2.19)], [(0.36, 0.30), (0.36, 2.19)], [(-1.13, 2.19), (-1.13, 0.30)]):
        body.seam(line, 'side', both=False)
    body.seam([(-1.16, 1.36), (-2.50, 1.36)], 'side', width=0.03, both=False)
    body.seam([(0, 0.53), (0, 2.33)], 'back', width=0.014, both=False)
    body.seam([(0.86, 0.56), (0.86, 2.20), (0.80, 2.33), (0, 2.345), (-0.80, 2.33), (-0.86, 2.20), (-0.86, 0.56)], 'back', both=False)
    # The bonnet, between the lamps and the windscreen.
    body.seam([(0.80, 1.90), (0.815, 2.20), (0.66, 2.60), (0.57, 2.70)], 'top', facing=0.25)


def face(m, body):
    if m.far:
        body.print(MESH, 'front', GRILLE, both=False)
        return
    around = body.region(SURROUND, 'front', both=False)
    hole = set(body.region(MESH, 'front', both=False))
    m.add('painted', body.lift([f for f in body.region(SURROUND, 'front', both=False) if f not in hole and around], 0.016, YELLOW, bevel=0.005))
    body.sink(body.region(MESH, 'front', both=False), 0.06, GRILLE, GRILLE)
    # Three broad slats across it, curved as the nose is.
    for z, half in ((0.985, 0.49), (0.895, 0.485), (0.805, 0.43)):
        line = [(x, FRONT_AT(z) - BOW(z) * 0.42 * (x / 0.70) ** 2 - 0.022, z) for x in (-half, -half * 0.6, -half * 0.2, half * 0.2, half * 0.6, half)]
        for a, b in zip(line, line[1:]):
            m.add('trim', bar(a, b, 0.05, 0.034, '#3d4447'))
    body.sink(body.region(INTAKE, 'front', both=False), 0.04, GRILLE, GRILLE)
    # The scoops at the corners of the bumper, with their small lamps.
    body.sink(body.region([(0.60, 0.635), (0.80, 0.665), (0.83, 0.56), (0.62, 0.52)], 'front', facing=0.2), 0.022, GRILLE, GRILLE)
    m.add('trim', body.lift(body.region([(0.69, 0.625), (0.755, 0.632), (0.765, 0.58), (0.695, 0.57)], 'front', facing=0.2), 0.012, CLEAR), casts=False)


def lamps(m, body):
    if m.far:
        body.ink(body.corner(*LAMP), CLEAR)
        body.ink(body.corner(*TAIL_LAMP, 'back'), RED)
        return
    # The head lamps: a clear cover over a dark bowl, with two lenses and a bright line under them.
    m.add('trim', body.lift(body.corner(*LAMP), 0.004, HOUSING, bevel=0.003), casts=False)
    for outline in (
        [(0.625, 1.045), (0.612, 0.965), (0.70, 0.957), (0.715, 1.05)],
        [(0.745, 1.052), (0.735, 0.957), (0.83, 0.957), (0.85, 1.05)],
    ):
        m.add('lamp.head', tidy_flat(body.lift(body.region(outline, 'front', facing=0.3), 0.009, WARM), 3.0), casts=False)
    m.add('trim', body.lift(body.corner([(0.60, 0.940), (0.63, 0.925), (1.1, 0.925), (1.1, 0.940)], [(2.33, 0.925), (3.0, 0.925), (3.0, 0.940), (2.31, 0.940)]), 0.008, CLEAR), casts=False)
    m.add('trim', body.lift(body.region([(2.20, 1.060), (2.31, 0.965), (2.39, 0.965), (2.34, 1.062)], 'side', facing=0.4), 0.008, AMBER), casts=False)
    # The tail lamps, tall at the corners, with the reversing lamp let into their inner edge.
    m.add('trim', body.lift(body.corner(*TAIL_LAMP, 'back'), 0.012, SMOKED, bevel=0.004), casts=False)
    for low, high in ((0.785, 0.90), (1.08, 1.31)):
        m.add('lamp.tail', body.lift(body.corner([(0.90, low), (1.1, low), (1.1, high), (0.90, high)], [(-2.86, low), (-3.2, low), (-3.2, high), (-2.86, high)], 'back'), 0.018, RED), casts=False)
    m.add('lamp.reverse', body.lift(body.region([(0.90, 0.93), (0.955, 0.93), (0.955, 1.05), (0.90, 1.05)], 'back', facing=0.4), 0.018, WHITE), casts=False)
    m.add('trim', body.lift(body.region([(0.62, 0.39), (0.86, 0.39), (0.86, 0.43), (0.62, 0.43)], 'back', facing=0.3), 0.005, '#a01f18'), casts=False)
    for y in (0.27, -1.24, -2.62):
        m.add('trim', body.lift(body.region([(y, 0.625), (y - 0.085, 0.625), (y - 0.085, 0.665), (y, 0.665)], 'side'), 0.012, AMBER), casts=False)


def wheels(m, body):
    for axle in (FRONT_AXLE, REAR_AXLE):
        if not m.far:
            # The lip of the arch, in the colour of the car, runs over the rubbing strip.
            # It reaches a little into the opening: a cut along a printed line would fail.
            inner = arch(axle, RADIUS, ARCH['half'] - 0.004, ARCH['rise'] - 0.004, ARCH['power'], 14, 0.30)
            outer = arch(axle, RADIUS, ARCH['half'] + 0.05, ARCH['rise'] + 0.045, ARCH['power'], 14, 0.30)
            lip = body.region(outer + inner[::-1], 'side', facing=0.2, where=(lambda at: at.y < 2.2) if axle > 0 else None)
            m.add('painted', body.lift(body.ink(lip, YELLOW), 0.013, thick=0.05, bevel=0.007), 50)
    arches([body.solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.55, far=m.far, steps=14, **ARCH)
    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(tread='road', sides=28, shoulder=0.04), dict(style='steel', colour='#a9aeae', windows=12, dish=0.06, hub=0.085, slot=0.55))


def pod(m):
    """The raised pod on the forehead with its blue lamps, one at either corner and one in the middle, and the pair at the back of the roof."""
    top = prism([(1.02, 2.40), (0.80, 2.625), (0.55, 2.685), (-0.10, 2.665), (-0.45, 2.57), (-0.45, 2.45)], -0.74, 0.74, YELLOW)
    for v in top.verts:
        # Rounded back towards its corners, and down with the roof.
        v.co.y -= 0.34 * v.co.x**2 if v.co.y > 0.3 else 0.0
        v.co.z -= 0.10 * v.co.x**2
        v.co.x *= 1.0 - 0.10 * max(0.0, (v.co.z - 2.45) / 0.23)
    m.add('painted', soften(top, 0.035, 1 if m.far else 2))
    for side, part in ((1, 'lamp.blue.a'), (-1, 'lamp.blue.b')):
        # Clear blue housings over the corners, each in a dark frame.
        corner = [(0.865, 2.50), (0.735, 2.632), (0.48, 2.655), (0.44, 2.52)]
        for part_, colour, grow, at in (('trim', GLOSS, 0.0, (0.40, 0.735)), (part, BLUE, 0.012, (0.43, 0.755))):
            lens = prism([(y + (grow if y > 0.6 else -grow), z + (grow if z > 2.6 else 0)) for y, z in corner], *at, colour)
            for v in lens.verts:
                v.co.y -= 0.30 * v.co.x**2 - 0.03
                v.co.z -= 0.08 * v.co.x**2 - 0.012
                v.co.x *= side
            if side < 0:
                bmesh.ops.reverse_faces(lens, faces=lens.faces[:])
            m.add(part_, soften(lens, 0.02, 1))
        middle = box((0.17, 0.16, 0.10), (side * 0.095, 0.80, 2.60), BLUE)
        m.add(part, soften(middle, 0.02, 1))
        rear = box((0.30, 0.16, 0.085), (side * 0.55, -2.70, 2.575), BLUE)
        m.add('lamp.blue.b' if side > 0 else 'lamp.blue.a', soften(rear, 0.025, 1))
        m.add('trim', soften(box((0.34, 0.20, 0.05), (side * 0.55, -2.70, 2.535), GLOSS), 0.01, 1))
        # Two more small ones in the grille, crosswise to those above.
        if not m.far:
            m.add('lamp.blue.b' if side > 0 else 'lamp.blue.a', box((0.13, 0.03, 0.034), (side * 0.27, 2.785, 0.94), BLUE))


def fittings(m):
    # The big mirrors on their arms, the handles, the step, the vents under the windscreen, the wipers and the aerial.
    shell_ = box((0.20, 0.13, 0.36), (1.135, 1.44, 1.46), GLOSS)
    for v in shell_.verts:
        if v.co.y > 1.44:
            v.co.x = 1.135 + (v.co.x - 1.135) * 0.72 - 0.014
            v.co.z = 1.46 + (v.co.z - 1.46) * 0.84
    m.add('trim', mirrored(soften(shell_, 0.035, 3)))
    m.add('trim', mirrored(box((0.155, 0.008, 0.29), (1.135, 1.373, 1.46), '#8fa3ad')))
    m.add('trim', mirrored(bar((0.92, 1.50, 1.31), (1.08, 1.45, 1.32), 0.10, 0.055, GLOSS)))
    for y, sides in ((0.69, (1, -1)), (0.19, (1,))):
        for side in sides:
            m.add('trim', soften(box((0.05, 0.235, 0.045), (side * 1.018, y, 1.20), GLOSS), 0.014, 2))
    m.add('trim', soften(box((0.05, 0.045, 0.20), (0.08, -3.055, 1.10), GLOSS), 0.012, 1))
    m.add('trim', box((0.53, 0.03, 0.125), (-0.45, -3.066, 0.70), GLOSS))
    m.add('trim', soften(box((1.5, 0.26, 0.05), (0, -3.10, 0.36), PLASTIC), 0.012, 1))
    m.add('trim', soften(box((0.20, 0.95, 0.04), (0.93, -0.38, 0.27), '#c9a11d'), 0.01, 1))
    m.add('trim', box((0.53, 0.03, 0.125), (0, 2.85, 0.44), GLOSS))
    for a, b in (((-0.66, 1.80, 1.445), (0.0, 1.985, 1.47)), ((0.03, 2.0, 1.455), (0.66, 1.76, 1.50))):
        m.add('trim', bar(a, b, 0.024, 0.016, GLOSS))
    aerial(m, (0.0, 0.30, 2.67), 0.30, 28)


def build(m):
    far = m.far
    body = Skin(_body(), YELLOW)
    m.skins.append(body)
    livery(body, far)
    plastics(body)
    if not far:
        seams(body)
    # The arches are cut before anything is let into the skin, while the cut is a simple one.
    wheels(m, body)
    body.print(COWL, 'front', GLOSS, both=False, facing=0.2)
    body.glaze(m, CAB_WINDOW, 'side', CAB_PANES, GLOSS, GLASS)
    body.glaze(m, SIDE_WINDOW, 'side', SIDE_PANES, GLOSS, GLASS)
    body.glaze(m, SCREEN, 'front', [SCREEN], GLOSS, GLASS, both=False, facing=0.2)
    body.glaze(m, BACK_WINDOW, 'back', [BACK_PANE], GLOSS, GLASS)
    if not far:
        # The grey stripes across the side window lie on its glass.
        for front in (-0.62, -0.80):
            m.add('trim', body.lift(body.region(rising(front, 0.10, 1.445, 2.025, -0.22), 'side'), 0.012, GREY, thick=0.004), casts=False)
    face(m, body)
    lamps(m, body)
    m.add('painted', thinned(body.solid, 700) if far else tidy_flat(body.solid), 50)
    pod(m)
    m.point('winch', (0, 2.87, 0.42))
    m.point('plate.front', (0, 2.867, 0.44))
    m.point('plate.rear', (-0.45, -3.084, 0.70), (0, 0, 180))
    m.point('hitch', (0, -3.24, 0.42), (0, 0, 180))
    m.point('lamp.beam', (0, 2.82, 0.99))
    m.point('seat', (-0.42, 0.85, 1.22))
    m.point('rack', (0, -1.2, 2.60))
    m.point('flag', (0.66, -2.4, 2.55))
    m.point('teddy', (-0.35, -1.9, 2.585))
    if not far:
        fittings(m)


make('livery', build, __file__, paintable=False)
