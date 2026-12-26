# The saloon: a family car from the late seventies, three boxes with a flat bonnet and boot either
# side of an upright glasshouse on thin pillars, bright bumpers and square lamps.
# Blender -b --factory-startup -P models/saloon.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
GLASS = '#16232a'
BRIGHT = '#c9cdc6'
STEEL_WHEEL = '#a7adab'
GRILLE = '#1f2325'
SILL_DARK = '#262a2c'
INDICATOR = '#e39a3b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.29, -1.29, 0.88
RADIUS, TYRE, RIM = 0.42, 0.27, 0.26
TYRES = dict(segments=20, grooves=2, shoulder=0.04)
ARCH = dict(half=0.5, rise=0.49, power=2.3)

# The lower body: half its width, the heights of its sill, of the line along its side and of
# its belt, its two ends, and its outline from the side.
HALF = 0.99
SILL, WAIST, BELT = 0.33, 0.74, 1.05
NOSE, TAIL = 2.04, -2.22
BONNET_FOOT, BONNET_TOP = (1.97, 0.985), (0.84, 1.05)
DECK_FOOT, DECK_TOP = (-2.15, 1.015), (-1.36, 1.055)
LOWER = [
    (1.95, SILL, 0.03),
    (NOSE, 0.47, 0.05),
    (NOSE + 0.015, 0.93, 0.02),
    (*BONNET_FOOT, 0.03),
    BONNET_TOP,
    DECK_TOP,
    (*DECK_FOOT, 0.03),
    (TAIL, 0.95, 0.02),
    (TAIL + 0.02, 0.47, 0.05),
    (-2.14, SILL, 0.03),
]
CORNER = 0.09
LOWER_SLICES = {0: [-0.5, 0.0, 0.5], 1: [1.5, 1.8, -1.75, -2.0], 2: [WAIST]}
LOWER_SHAPE = dict(
    # Narrowing a little to the nose and to the tail.
    plan=ease((TAIL, HALF - 0.055), (-1.5, HALF), (1.2, HALF), (NOSE, HALF - 0.065)),
    # Widest along the line down its side, tucked in at the sill and leaning in to the belt.
    lean=lambda y, z: 0.03 * (z - WAIST) / (BELT - WAIST) if z > WAIST else 0.035 * (WAIST - z) / (WAIST - SILL),
    crown=lambda y: 0.028,
    bow=lambda u, y, z: (1 - u * u) * (0.035 * step(1.5, NOSE, y) - 0.03 * step(1.75, -TAIL, -y)),
    span=(SILL, 1.055),
)

# The cabin: its outline from the side, and how it narrows.
CABIN_HALF = 0.87
SCREEN_FOOT, SCREEN_TOP = (0.84, 1.03), (0.38, 1.55)
BACK_FOOT, BACK_TOP = (-1.38, 1.03), (-0.92, 1.55)
CABIN = [SCREEN_FOOT, (*SCREEN_TOP, 0.06), (-0.27, 1.575, 0.6), (*BACK_TOP, 0.06), BACK_FOOT]
CABIN_SHAPE = dict(
    plan=ease((-1.38, 0.84), (-0.9, CABIN_HALF), (0.4, CABIN_HALF), (0.84, 0.85)),
    lean=line((BELT, 0.0), (1.55, 0.125), (1.61, 0.145)),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (0.06 * step(0.38, 0.84, y) - 0.045 * step(0.92, 1.38, -y)),
    span=(BELT, 1.575),
)


def at_ends(edge):
    """The edges round a side's outline at the nose and at the tail, which are the body's corners seen from above."""
    return all(abs(v.co.x) > HALF - 1e-4 and (v.co.y > 1.9 or v.co.y < -2.05) for v in edge.verts)


def on_lower(solid, far=False):
    return rides(solid, HALF, None if far else LOWER_SLICES, **LOWER_SHAPE)


def on_cabin(solid):
    return rides(solid, CABIN_HALF, **CABIN_SHAPE)


def lower_cuts(solid, far):
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        # The face: one dark recess from lamp to lamp.
        window(solid, [(-0.86, 0.655, 0.02), (0.86, 0.655, 0.02), (0.86, 0.895, 0.02), (-0.86, 0.895, 0.02)], FRONT, (0, NOSE, 0), 0.035, both=False, colour=GRILLE)
        # The seams of the bonnet, the boot lid and the doors.
        bonnet, bonnet_origin, bonnet_length = raked_plane(BONNET_FOOT, BONNET_TOP)
        groove(solid, [(0.85, bonnet_length + 0.02), (0.82, 0.07), (-0.82, 0.07), (-0.85, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
        deck, deck_origin, deck_length = raked_plane(DECK_FOOT, DECK_TOP, -1)
        groove(solid, [(0.84, deck_length + 0.02), (0.81, 0.06), (-0.81, 0.06), (-0.84, deck_length + 0.02)], deck, deck_origin, both=False)
        groove(solid, [(0.72, 0.36), (0.72, 1.07)], side, origin)
        groove(solid, [(-0.25, 0.36), (-0.25, 1.07)], side, origin)
        groove(solid, [(-0.72, 0.36), (-0.73, 0.66), (-0.84, 0.9), (-0.98, 0.99), (-1.0, 1.07)], side, origin)
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)


def cabin_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        # The front and back door windows, with thin pillars between them.
        window(solid, [(0.69, 1.1, 0.02), (0.38, 1.485, 0.04), (-0.2, 1.495, 0.03), (-0.2, 1.1, 0.02)], side, origin)
        window(solid, [(-0.28, 1.1, 0.02), (-0.28, 1.495, 0.03), (-0.78, 1.485, 0.05), (-1.1, 1.1, 0.03)], side, origin)
        window(
            solid,
            [(-0.79, 0.085, 0.04), (0.79, 0.085, 0.04), (0.77, screen_length - 0.065, 0.05), (-0.77, screen_length - 0.065, 0.05)],
            screen,
            screen_origin,
            both=False,
        )
        window(
            solid,
            [(-0.76, 0.1, 0.04), (0.76, 0.1, 0.04), (0.74, back_length - 0.075, 0.05), (-0.74, back_length - 0.075, 0.05)],
            back,
            back_origin,
            both=False,
        )

    return panel(
        CABIN,
        CABIN_HALF,
        PAINT,
        far or plain,
        edge=0.022,
        corners=[(lambda e: all(abs(v.co.x) > CABIN_HALF - 1e-4 and v.co.z > 1.52 for v in e.verts), 0.055, 3)],
        cuts=None if plain else cuts,
        pitch=0.4,
        steps=4,
        **({} if plain else CABIN_SHAPE),
    )


def build(m):
    far = m.far
    outline = dict(edge=0.03, corners=[(at_ends, CORNER, 3)], pitch=0, steps=3)
    lower = panel(LOWER, HALF, PAINT, far, cuts=lambda solid: lower_cuts(solid, far), slices=LOWER_SLICES, **outline, **LOWER_SHAPE)
    m.add('painted', lower)
    # A lip round each arch.
    for y in () if far else (FRONT_AXLE, REAR_AXLE):
        lip = flare(y, RADIUS, ARCH['half'], ARCH['rise'], 0.035, 0.9, HALF + 0.012, PAINT, ARCH['power'], feet=(SILL, SILL), edge=0.01)
        m.add('painted', on_lower(mirrored(lip)), 50)

    m.add('painted', cabin_solid(far))
    m.add('glass', paint(on_cabin(shrink(cabin_solid(far, plain=True), 0.018)), GLASS))
    m.add('trim', prism([(1.9, 0.37), (1.6, 0.24), (-1.95, 0.24), (-2.12, 0.37), (-2.12, 0.42), (1.9, 0.42)], -0.5, 0.5, '#202325'))

    # The bumpers: bright bars that turn the corners, each with a rubber strip along its face.
    for y, facing, half, depth in ((NOSE - 0.02, 1, 0.985, 0.11), (TAIL + 0.02, -1, 0.995, 0.085)):
        bumper(m, y, depth, 0.5, 0.13, half, BRIGHT, facing, corner=0.06, edge=0.022)
        if not far:
            m.add('trim', mirrored(soften(box((0.05, 0.3, 0.13), (half - 0.025, y - facing * 0.13, 0.565), BRIGHT), 0.02, 2)))
            m.add('trim', box((half * 2 - 0.16, 0.02, 0.04), (0, y + facing * (depth + 0.002), 0.565), RUBBER))

    # The face: square lamps at the ends of the recess with a bright grille between them, and
    # amber lamps under the bumper.
    boxed_lamp(m, 'lamp.head', (0.655, NOSE - 0.033, 0.775), (0.3, 0.185), 1, BRIGHT, WARM, 0.045, 0.018, on_lower)
    if not far:
        for z in (0.705, 0.775, 0.845):
            m.add('trim', on_lower(box((0.92, 0.024, 0.02), (0, NOSE - 0.02, z), BRIGHT)))
        for x in (-0.23, 0.0, 0.23):
            m.add('trim', on_lower(box((0.018, 0.02, 0.2), (x, NOSE - 0.024, 0.775), BRIGHT)))
        m.add('trim', on_lower(mirrored(box((0.2, 0.03, 0.065), (0.68, NOSE - 0.012, 0.425), INDICATOR))))

    # The tail: a bright frame each side holding the red lamp, an amber one outside it and the
    # white reversing lamp inside, and the lock of the boot.
    back = TAIL + 0.008
    boxed_lamp(m, 'lamp.tail', (0.635, back, 0.8), (0.25, 0.17), -1, None, RED, 0.03, ride=on_lower)
    boxed_lamp(m, 'lamp.reverse', (0.445, back, 0.8), (0.1, 0.17), -1, None, WHITE, 0.03, ride=on_lower)
    if not far:
        m.add('trim', on_lower(mirrored(soften(box((0.11, 0.062, 0.17), (0.825, back - 0.011, 0.8), INDICATOR), 0.012, 1))))
        m.add('trim', on_lower(mirrored(soften(box((0.53, 0.05, 0.21), (0.635, back - 0.005, 0.8), BRIGHT), 0.01, 1))))
        m.add('trim', box((0.12, 0.03, 0.045), (0, TAIL - 0.03, 0.93), BRIGHT))

    if not far:
        # Bright strips: along the side at its widest, broken by the arches, and under the windows.
        for start, end in ((NOSE - 0.12, FRONT_AXLE + 0.57), (FRONT_AXLE - 0.57, REAR_AXLE + 0.57), (REAR_AXLE - 0.57, TAIL + 0.12)):
            strip(m, (HALF + 0.002, start, WAIST), (HALF + 0.002, end, WAIST), (0.018, 0.036), BRIGHT, on_lower)
        strip(m, (CABIN_HALF + 0.004, 0.74, 1.078), (CABIN_HALF + 0.004, -1.16, 1.078), (0.016, 0.026), BRIGHT, on_cabin)
        # A dark sill between the arches.
        strip(m, (HALF - 0.004, FRONT_AXLE - 0.53, SILL + 0.045), (HALF - 0.004, REAR_AXLE + 0.53, SILL + 0.045), (0.03, 0.09), SILL_DARK, on_lower, casts=True)
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.075, 0.74, shaped=on_cabin)

    # Mirrors, handles and the exhaust.
    mirror(m, (0.89, 0.6, 1.1), 0.09, (0.15, 0.1), BRIGHT)
    for y in (-0.1, -0.6):
        handle(m, (HALF - 0.006, y, 0.95), 0.15, BRIGHT)
    exhaust(m, (-0.52, -1.9, 0.31), (-0.52, TAIL - 0.06, 0.31), 0.034)

    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, capped_rim, colour=STEEL_WHEEL, cap=BRIGHT, ring=BRIGHT, segments=12)

    plate_holder(m, (0, NOSE + 0.105, 0.565), 1, SILL_DARK)
    plate_holder(m, (0, TAIL - 0.036, 0.8), -1, SILL_DARK)
    m.point('hitch', (0, TAIL - 0.085, 0.4), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.1, 0.4))
    m.point('lamp.beam', (0, NOSE + 0.05, 0.78))
    m.point('seat', (-0.4, 0.0, 0.8))
    m.point('rack', (0, -0.27, 1.605))
    m.point('flag', (0.6, -0.86, 1.58))
    m.point('teddy', (-0.3, 0.1, 1.602))


make('garage', build, __file__)
