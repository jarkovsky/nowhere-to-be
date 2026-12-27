# The tractor: a big four-wheel-drive farm tractor of the seventies. A narrow square bonnet that
# leans forward to its nose, slatted grilles in bright metal, an engine open on both sides, its
# frame, axles and cab in cream, lamps in hoops at the ends of a beam and boxed wings behind.
# Blender -b --factory-startup -P models/tractor.py
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import plate, stack, stand_wheels  # noqa: E402
from kit.vehicle.upright import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#ddd09a'
CASTING = '#c9bc87'
SHADED = '#8f8763'
ROOFING = '#ebe5cf'
RIM = '#f1e8cf'
IRON = '#2f3338'
BRIGHT = '#c6cbca'
GLASS = '#16232a'
BEACON = '#e8862c'

# The wheels: where the axles are, and each pair's distance out, radius, width and rim.
FRONT_AXLE, REAR_AXLE = 1.3, -1.3
STEERED = dict(x=0.9, radius=0.64, width=0.4, rim=0.35)
DRIVEN = dict(x=0.93, radius=0.84, width=0.48, rim=0.46)

# The bonnet: half its width, the height of the edge where its hood meets its nose, its top, and
# how far ahead the nose is at its foot, at that edge and at the top of the grille.
HALF, FOOT, LIP, TOP = 0.325, 1.04, 1.57, 1.93
NOSE_FOOT, NOSE_LIP, NOSE_TOP = 1.86, 2.02, 1.93
COWL = 0.16
NARROW = dict(lean=line((FOOT, 0.03), (LIP, 0.0), (TOP, 0.045)), span=(FOOT, TOP))

# The cab: half its width at its belt, its floor, its belt, the eaves of its roof; where its front
# is at each of these heights, and its back.
CAB_HALF = 0.74
FLOOR, BELT, EAVES, ROOF = 1.0, 1.5, 2.7, 2.78
FRONT_FLOOR, FRONT_BELT, FRONT_EAVES = 0.02, 0.2, -0.06
BACK_BELT, BACK_EAVES = -1.92, -1.66
CAB_LEAN = dict(lean=line((BELT, 0.0), (EAVES, 0.12)))

# The boxed wing over each back wheel, from its foot ahead of the wheel to its edge behind.
WING = [(-0.3, 1.02), (-0.62, 1.86), (-1.9, 1.86), (-2.16, 1.5)]
WING_IN, WING_OUT = 0.72, 1.19


def cab_solid(far, plain=False):
    """The cab: a frame of thin posts round its glass."""

    def cuts(solid):
        side, origin = side_plane(CAB_HALF, 0, 0)
        steps = 1 if far else 2
        # The door in two panes, and the quarter window behind it over the wing.
        if not far:
            window(solid, [(-0.09, 1.07, 0.03), (0.05, 1.46), (-0.62, 1.46), (-0.44, 1.07, 0.03)], side, origin, 0.02, steps=steps)
        window(solid, [(0.09, 1.54), (-0.13, 2.62, 0.04), (-0.78, 2.62, 0.04), (-0.71, 1.54)], side, origin, 0.02, steps=steps, far=far)
        window(solid, [(-0.79, 1.93, 0.03), (-0.85, 2.62, 0.04), (-1.62, 2.62, 0.05), (-1.77, 1.93, 0.04)], side, origin, 0.02, steps=steps, far=far)
        screen, screen_origin, length = raked_plane((FRONT_BELT, BELT), (FRONT_EAVES, EAVES), 1)
        window(solid, [(-0.68, 0.05, 0.03), (0.68, 0.05, 0.03), (0.66, length - 0.07, 0.04), (-0.66, length - 0.07, 0.04)], screen, screen_origin, 0.02, both=False, steps=steps, far=far)
        low, low_origin, low_length = raked_plane((FRONT_FLOOR, FLOOR), (FRONT_BELT, BELT), 1)
        if not far:
            window(solid, [(0.38, 0.09, 0.03), (0.68, 0.09, 0.03), (0.68, low_length - 0.05, 0.03), (0.38, low_length - 0.05, 0.03)], low, low_origin, 0.02, steps=1)
        back, back_origin, back_length = raked_plane((BACK_BELT, BELT), (BACK_EAVES, EAVES), -1)
        window(solid, [(-0.66, 0.34, 0.04), (0.66, 0.34, 0.04), (0.66, back_length - 0.08, 0.04), (-0.66, back_length - 0.08, 0.04)], back, back_origin, 0.02, both=False, steps=steps, far=far)
        if not far:
            # The door's back edge, with its hinges on the post ahead of it.
            groove(solid, [(-0.45, FLOOR + 0.03), (-0.665, 1.5), (-0.75, 1.55), (-0.82, 2.66)], side, origin, 0.012, 0.01)

    profile = [(FRONT_FLOOR, FLOOR), (FRONT_BELT, BELT), (FRONT_EAVES, EAVES), (BACK_EAVES, EAVES), (BACK_BELT, BELT), (BACK_BELT, FLOOR + 0.25)]
    return panel(profile, CAB_HALF, CREAM, far or plain, edge=0.016, cuts=None if plain else cuts, slices={2: [BELT]}, pitch=0, **CAB_LEAN)


def bonnet(m):
    """The hood with the raked grille in its face, and the nose under it with a grille in each side."""
    far = m.far
    face, face_origin, face_length = raked_plane((NOSE_LIP, LIP), (NOSE_TOP, TOP), 1)

    def shaped(piece):
        return rides(piece, HALF, **NARROW)

    def hood_cuts(solid):
        corners = [(-HALF + 0.02, 0.015), (HALF - 0.02, 0.015), (HALF - 0.02, face_length - 0.03), (-HALF + 0.02, face_length - 0.03)]
        louvres(m, solid, corners, face, face_origin, BRIGHT, 6, thick=0.029, rim=0.026, shaped=shaped)

    hood = [(NOSE_LIP, LIP), (NOSE_TOP, TOP, 0.03), (COWL, TOP + 0.01), (COWL, LIP - 0.03), (1.25, LIP - 0.03)]
    m.add('painted', panel(hood, HALF, PAINT, far, edge=0.012, cuts=hood_cuts, slices={0: [0.0], 2: [LIP]}, pitch=0, crown=lambda y: 0.018, **NARROW))

    def nose_cuts(solid):
        side, origin = side_plane(HALF, 0, 0)
        corners = [(1.26, FOOT + 0.02), (1.7, FOOT + 0.02), (1.84, LIP - 0.035), (1.4, LIP - 0.035)]
        louvres(m, solid, corners, side, origin, BRIGHT, 10, thick=0.02, rim=0.024, both=True, shaped=shaped)

    nose = [(NOSE_FOOT, FOOT), (NOSE_LIP - 0.004, LIP), (1.38, LIP), (1.22, FOOT)]
    m.add('painted', panel(nose, HALF, PAINT, far, edge=0.012, cuts=nose_cuts, pitch=0, **NARROW))
    if not far:
        # A lid low on the nose, and a pale stripe along the hood on both sides.
        plane, origin, length = raked_plane((NOSE_FOOT, FOOT), (NOSE_LIP, LIP), 1)
        m.add('painted', shaped(laid(oblong((0, 0.09), (0.36, 0.07), 0.01), plane, origin, 0.008, PAINT)), casts=False)
        stripe = laid([(1.76, 1.63), (1.76, 1.71), (0.5, 1.71), (0.5, 1.63)], SIDE, (HALF, 0, 0), 0.005, BRIGHT)
        m.add('trim', mirrored(shaped(stripe)), casts=False)
        side, origin = side_plane(HALF, 0, 0)
        # The join between the hood and the cowl by the cab.
        m.add('trim', mirrored(shaped(laid([(0.34, LIP - 0.02), (0.352, LIP - 0.02), (0.352, TOP - 0.02), (0.34, TOP - 0.02)], SIDE, (HALF, 0, 0), 0.003, IRON))), casts=False)


def engine(m):
    """The frame, the engine that stands open between the nose and the cab, and what is bolted to it."""
    far = m.far
    m.add('trim', mirrored(box((0.07, 1.98, 0.17), (0.285, 0.86, 0.955), CREAM)))
    m.add('trim', box((0.6, 0.06, 0.19), (0, 1.86, 0.945), CREAM))
    block = box((0.34, 1.24, 0.5), (0, 0.68, 1.27), CASTING)
    m.add('trim', block if far else soften(block, 0.02, 1))
    m.add('trim', box((0.42, 1.6, 0.36), (0, 0.4, 0.8), SHADED))
    gearbox = prism([(0.0, 0.58), (0.0, 1.06), (-1.75, 1.06), (-1.75, 0.62), (-0.95, 0.52)], -0.28, 0.28, CASTING)
    m.add('trim', gearbox if far else soften(gearbox, 0.03, 1))
    trumpet = [(0, -0.72), (0.12, -0.72), (0.14, -0.32), (0.23, -0.27), (0.23, 0.27), (0.14, 0.32), (0.12, 0.72), (0, 0.72)]
    m.add('trim', move(lathe(trumpet, 10, CASTING), (0, REAR_AXLE, DRIVEN['radius'])))
    if far:
        return
    # On each side a manifold under the hood, filters, a pump with its pipes, and the radiator's
    # frame behind the grille.
    m.add('trim', mirrored(pipe([(0.23, 0.2, 1.44), (0.25, 1.12, 1.44), (0.25, 1.26, 1.36), (0.2, 1.36, 1.3)], 0.05, CREAM, 7)), 60)
    m.add('trim', mirrored(box((0.05, 0.05, 0.5), (0.29, 1.2, 1.29), CREAM)))
    for y, r, foot, top in ((0.92, 0.055, 1.08, 1.34), (0.79, 0.055, 1.08, 1.34)):
        m.add('trim', stack([(0, 0), (r, 0), (r, top - foot), (r * 0.6, top - foot + 0.03), (0, top - foot + 0.03)], 8, ROOFING, (0.23, y, foot)), 60)
    m.add('trim', stack([(0, 0), (0.06, 0), (0.06, 0.2), (0.03, 0.24), (0, 0.24)], 8, CREAM, (-0.24, 0.86, 1.1)), 60)
    m.add('trim', soften(box((0.12, 0.34, 0.15), (0.22, 0.42, 1.18), SHADED), 0.02, 1))
    m.add('trim', move(lathe([(0, 0), (0.075, 0), (0.075, 0.3), (0, 0.3)], 8, IRON, axis=1), (-0.23, 0.3, 1.2)), 60)
    m.add('trim', mirrored(pipe([(0.24, 1.24, 1.1), (0.27, 0.7, 1.05), (0.24, 0.1, 1.12)], 0.018, IRON, 5)), 60)


def front(m):
    """The driven front axle on its pivot, and the beam ahead of the nose with a lamp in a hoop at each end."""
    far = m.far
    y, z = FRONT_AXLE, STEERED['radius']
    m.add('trim', lathe_at([(0, -0.66), (0.075, -0.66), (0.09, -0.2), (0.09, 0.2), (0.075, 0.66), (0, 0.66)], (0, y, z), CREAM, far))
    if not far:
        m.add('trim', move(lathe([(0, -0.2), (0.1, -0.2), (0.18, -0.1), (0.18, 0.1), (0.1, 0.2), (0, 0.2)], 8, CREAM, axis=1), (0.24, y, z)), 50)
        m.add('trim', prism([(-0.26, 0.9), (0.26, 0.9), (0.1, z - 0.03), (-0.1, z - 0.03)], y - 0.14, y + 0.24, CREAM, FRONT))
        m.add('trim', move(lathe([(0, 0), (0.075, 0), (0.075, 0.05), (0, 0.05)], 8, CASTING, axis=1), (0, y + 0.23, z + 0.05)), 60)
        # The swivels at its ends with the rod between them, and the ram that steers.
        m.add('trim', mirrored(stack([(0, 0), (0.09, 0), (0.09, 0.06), (0.06, 0.1), (0.06, 0.32), (0.09, 0.36), (0.09, 0.42), (0, 0.42)], 8, CREAM, (0.62, y, z - 0.21))), 60)
        m.add('trim', pipe([(-0.6, y + 0.17, z - 0.08), (0.6, y + 0.17, z - 0.08)], 0.026, CREAM, 6), 60)
        m.add('trim', mirrored(bar((0.61, y, z - 0.06), (0.6, y + 0.17, z - 0.08), 0.05, 0.05, CREAM)))

    # The beam: its middle across the frame and an arm out to each side.
    m.add('trim', box((0.62, 0.05, 0.19), (0, 1.915, 0.95), CREAM))
    arm = prism([(0.29, 1.9), (0.29, 1.96), (0.42, 2.02), (0.72, 2.02), (0.72, 1.94), (0.44, 1.94)], 0.875, 1.025, CREAM, ABOVE)
    m.add('trim', mirrored(arm))
    if not far:
        m.add('trim', box((0.13, 0.1, 0.07), (0, 1.93, 0.83), CREAM))
        m.add('trim', mirrored(box((0.2, 0.1, 0.012), (0.83, 1.97, 1.108), CREAM)))
        m.add('painted', mirrored(box((0.12, 0.03, 0.12), (0.85, 1.965, 1.18), PAINT)))
        m.add('trim', mirrored(move(lathe([(0, 0), (0.042, 0), (0.042, 0.03), (0.025, 0.045), (0, 0.045)], 8, BEACON, axis=1), (0.85, 1.978, 1.185))), 60)
        m.add('trim', mirrored(move(lathe([(0, -0.1), (0.06, -0.08), (0.105, 0.0), (0, 0.0)], 10, IRON, axis=1), (0.83, 1.99, 0.96))), 60)
    hoop(m, (0.83, 2.03, 0.96), (0.28, 0.3), 0.016, CREAM, 0.05)
    round_lamp(m, 'lamp.head', (0.83, 1.99, 0.96), 0.1, bezel=IRON, lens='#eef0ea')


def lathe_at(profile, at, colour, far):
    return move(lathe(profile, 6 if far else 9, colour), at)


def wings(m):
    """The boxed wings behind, each a flat top with its front and its outer edge turned down, and the
    curved ones that stand over the backs of the front wheels."""
    far = m.far
    box_wing = plate(WING, 0.03, WING_IN, WING_OUT, PAINT, far, edge=0.0)
    for v in box_wing.verts:
        # The foot ahead of the wheel is cut away aslant towards its outer corner.
        if v.co.x > WING_OUT - 0.01 and v.co.y > -0.4:
            v.co.y, v.co.z = v.co.y - 0.145, v.co.z + 0.38
    m.add('painted', mirrored(box_wing))
    # The edge turned down along the outside, and the wall between the wing and the cab.
    skirt = [(-0.44, 1.38), (-0.625, 1.872), (-1.905, 1.872), (-2.17, 1.5), (-2.1, 1.5), (-1.87, 1.76), (-0.7, 1.76), (-0.56, 1.4)]
    m.add('painted', mirrored(prism(skirt, WING_OUT - 0.02, WING_OUT + 0.012, PAINT)))
    wall = [(-0.31, 1.02), (-0.63, 1.85), (-1.9, 1.85), (-2.15, 1.5), (-2.15, 1.1), (-1.9, 0.98)]
    m.add('painted', mirrored(prism(wall, WING_IN - 0.02, WING_IN + 0.012, PAINT)))
    # The front ones: flat over the wheel and down behind it, flared outwards.
    path = [(1.42, 1.38), (0.92, 1.38, 0.12), (0.56, 1.06, 0.14), (0.47, 0.62)]
    strip = plate(path, 0.022, 0.62, 1.1, PAINT, far, edge=0.0, steps=3)
    for v in strip.verts:
        # The outer edge is lifted where it runs level and drawn back where it falls.
        out = (v.co.x - 0.62) / 0.48
        v.co.z += 0.05 * out * step(0.9, 1.38, v.co.z)
        v.co.x += 0.02 * out
    m.add('painted', mirrored(strip))
    if far:
        m.add('trim', mirrored(bar((0.3, 0.98, 0.95), (0.68, 0.98, 1.37), 0.04, 0.04, CREAM, up=(0, 1, 0))))
    else:
        for y, z in ((1.18, 1.37), (0.7, 1.2)):
            m.add('trim', mirrored(pipe([(0.94, y, z + 0.005), (0.6, y, z - 0.02), (0.5, y, z - 0.12), (0.46, y, 0.98), (0.3, y, 0.95)], 0.018, CREAM, 5)), 60)


def build(m):
    far = m.far
    bonnet(m)
    engine(m)
    front(m)
    wings(m)

    # The cab, its glass, and its flat roof that stands a little over its walls.
    m.add('trim', cab_solid(far))
    if not far:
        m.add('glass', paint(shrink(cab_solid(far, plain=True), 0.012), GLASS))
    roof = [(FRONT_EAVES + 0.09, EAVES - 0.02), (FRONT_EAVES + 0.09, EAVES + 0.03), (FRONT_EAVES - 0.3, ROOF), (BACK_EAVES + 0.1, ROOF), (BACK_EAVES - 0.07, EAVES + 0.03), (BACK_EAVES - 0.07, EAVES - 0.02)]
    m.add('trim', panel(roof, CAB_HALF - 0.05, ROOFING, far, edge=0.012, slices={0: [-0.4, 0.0, 0.4]}, pitch=0, crown=lambda y: 0.03))

    # The exhaust: a square black silencer standing on the bonnet and the pipe out of its top.
    m.add('trim', stack([(0, 0), (0.05, 0), (0.05, 0.1), (0, 0.1)], 8, IRON, (-0.1, 0.62, TOP - 0.02)), 60)
    silencer = box((0.15, 0.19, 0.66), (-0.1, 0.62, TOP + 0.38), IRON)
    m.add('trim', silencer if far else soften(silencer, 0.018, 1))
    if not far:
        m.add('trim', pipe([(-0.1, 0.62, TOP + 0.7), (-0.1, 0.62, TOP + 1.03), (-0.1, 0.56, TOP + 1.12)], 0.034, IRON, 8), 60)

    # The steps to each door in their frame, and the tank between them and the front wheel.
    if not far:
        for y in (-0.12, 0.14):
            m.add('trim', mirrored(bar((0.66, y, 1.0), (0.8, y, 0.44), 0.03, 0.03, CREAM, up=(0, 1, 0))))
        m.add('trim', mirrored(box((0.24, 0.32, 0.025), (0.83, 0.01, 0.44), CREAM)))
        m.add('trim', mirrored(box((0.2, 0.28, 0.025), (0.76, 0.01, 0.72), CREAM)))
    tank = box((0.3, 0.52, 0.32), (0.46, -0.1, 0.83), SHADED)
    m.add('trim', mirrored(tank if far else soften(tank, 0.03, 1)))

    # Behind: the lift's arms and links, the frame of the hitch and its jaw, the lamps on the wings.
    if not far:
        for side in (-1, 1):
            m.add('trim', bar((side * 0.36, -1.6, 0.5), (side * 0.44, -2.36, 0.5), 0.05, 0.08, IRON))
            m.add('trim', bar((side * 0.34, -1.7, 1.24), (side * 0.42, -2.12, 1.16), 0.05, 0.06, CREAM))
            m.add('trim', bar((side * 0.42, -2.1, 1.16), (side * 0.43, -2.14, 0.5), 0.035, 0.035, IRON, up=(0, 1, 0)))
        m.add('trim', bar((0, -1.72, 1.06), (0, -2.26, 0.98), 0.05, 0.05, IRON))
        m.add('trim', mirrored(box((0.2, 0.03, 0.1), (0.98, -1.84, 1.925), IRON)))
        m.add('trim', mirrored(box((0.16, 0.02, 0.06), (0.98, -1.865, 1.925), '#fff3ce')))
    m.add('trim', box((0.34, 0.08, 0.6), (0, -1.79, 0.74), CASTING))
    m.add('trim', box((0.14, 0.76, 0.07), (0, -2.09, 0.78), IRON))
    if not far:
        for z in (0.72, 0.84):
            m.add('trim', box((0.16, 0.14, 0.035), (0, -2.42, z), IRON))
        m.add('trim', stack([(0, 0), (0.022, 0), (0.022, 0.24), (0, 0.24)], 6, METAL, (0, -2.42, 0.68)))
    board = box((0.4, 0.03, 0.26), (0.955, -2.16, 1.4), PAINT)
    m.add('painted', mirrored(board))
    square_lamp(m, 'lamp.tail', (1.02, -2.175, 1.42), (0.18, 0.1), -1, housing=IRON)
    square_lamp(m, 'lamp.reverse', (0.83, -2.175, 1.42), (0.09, 0.1), -1, housing=IRON, lens=WHITE)

    # Mirrors on bent arms, handles, the wiper that hangs from the top of the screen, and a beacon.
    if not far:
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.69, -0.02, 2.06), (sign * 0.76, 0.03, 2.3), (sign * 0.98, 0.07, 2.3)], 0.014, CREAM, 5), 60)
        m.add('trim', mirrored(soften(box((0.17, 0.05, 0.27), (1.0, 0.07, 2.29), IRON), 0.015, 1)))
        m.add('trim', mirrored(box((0.14, 0.012, 0.23), (1.0, 0.042, 2.29), SILVERED)))
        handle(m, (CAB_HALF - 0.01, -0.62, 1.7), 0.13, IRON)
        for k in (1.7, 2.5):
            m.add('trim', mirrored(box((0.03, 0.05, 0.05), (CAB_HALF - (k - BELT) * 0.1 + 0.004, 0.14 - (k - BELT) * 0.217, k), CREAM)))
        screen, screen_origin, length = raked_plane((FRONT_BELT, BELT), (FRONT_EAVES, EAVES), 1)
        a, b = (Vector(screen_origin) + screen[0] * x + screen[1] * up + screen[2] * 0.02 for x, up in ((0.05, length - 0.06), (0.24, length - 0.56)))
        m.add('trim', bar(a, b, 0.02, 0.014, IRON, up=screen[2]))
        m.add('trim', stack([(0, 0), (0.06, 0), (0.06, 0.03), (0, 0.03)], 8, IRON, (-0.5, BACK_EAVES + 0.24, ROOF + 0.005)))
        m.add('trim', stack([(0, 0.02), (0.05, 0.02), (0.05, 0.09), (0.03, 0.12), (0, 0.125)], 8, BEACON, (-0.5, BACK_EAVES + 0.24, ROOF + 0.005)), 60)

    stand_wheels(m, 'f', FRONT_AXLE, STEERED['x'], STEERED['radius'], lambda plain: chevron_wheel(STEERED['radius'], STEERED['width'], STEERED['rim'], RIM, CREAM, 0.17, 0.12, lugs=10, dish=0.1, plain=plain))
    stand_wheels(m, 'r', REAR_AXLE, DRIVEN['x'], DRIVEN['radius'], lambda plain: chevron_wheel(DRIVEN['radius'], DRIVEN['width'], DRIVEN['rim'], RIM, CREAM, 0.15, 0.1, lugs=10, depth=0.06, dish=0.14, plain=plain))

    m.point('plate.front', (0, 1.941, 0.95))
    m.point('plate.rear', (0, -1.921, 1.38), (0, 0, 180))
    m.point('hitch', (0, -2.42, 0.78), (0, 0, 180))
    m.point('winch', (0, 1.96, 0.8))
    m.point('lamp.beam', (0, 2.05, 0.96))
    m.point('seat', (0, -1.05, 1.95))
    m.point('rack', (0, -0.9, ROOF + 0.03))
    m.point('flag', (0.5, BACK_EAVES + 0.1, ROOF + 0.02))
    m.point('teddy', (-0.3, -0.7, ROOF + 0.03))


make('garage', build, __file__)
