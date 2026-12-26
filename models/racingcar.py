# The racing saloon: a big four-door saloon made into a touring car, low on slick tyres under
# boxed arches, with a splitter, a grille of upright bars, a wing on two posts, exhausts out of
# its sills and a number disc on each door.
# Blender -b --factory-startup -P models/racingcar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
GLASS = '#16232a'
BLACK = '#1b1d20'
CARBON = '#24272b'
BRIGHT = '#c9cdc6'
CLEAR = '#f4f1e8'
HUB = '#666c72'
HOOK = '#c8402f'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.4, -1.4, 0.9
RADIUS, TYRE, RIM = 0.4, 0.34, 0.27
TYRES = dict(segments=22, grooves=0, shoulder=0.045, wall=0.45)
ARCH = dict(half=0.47, rise=0.435, power=2.8)

# The lower body: half its width, the heights of its sill and of its widest line, its two ends,
# and its outline from the side.
HALF = 1.0
SILL, WAIST = 0.14, 0.56
NOSE, TAIL = 2.28, -2.35
BONNET_FOOT, BONNET_TOP = (2.2, 0.74), (0.9, 0.925)
DECK_TOP, DECK_FOOT = (-1.3, 0.95), (-2.24, 0.965)
LOWER = [
    (2.22, SILL, 0.03),
    (NOSE, 0.24, 0.04),
    (NOSE, 0.64, 0.04),
    (*BONNET_FOOT, 0.06),
    BONNET_TOP,
    DECK_TOP,
    (*DECK_FOOT, 0.04),
    (TAIL, 0.87, 0.05),
    (TAIL, 0.4, 0.04),
    (-2.28, SILL, 0.03),
]
CORNER = 0.1
LOWER_SLICES = {0: [-0.5, 0.0, 0.5], 1: [1.7, 2.0, -1.8, -2.1], 2: [WAIST]}
LOWER_SHAPE = dict(
    plan=ease((TAIL, HALF - 0.08), (-1.7, HALF), (1.6, HALF), (NOSE, HALF - 0.11)),
    lean=lambda y, z: 0.045 * (z - WAIST) / (0.95 - WAIST) if z > WAIST else 0.03 * (WAIST - z) / (WAIST - SILL),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (0.07 * step(1.7, NOSE, y) - 0.02 * step(1.8, -TAIL, -y)),
    span=(SILL, 0.965),
)

# The cabin: its outline from the side, and how it narrows.
CABIN_HALF = 0.84
SCREEN_FOOT, SCREEN_TOP = (0.95, 0.9), (0.32, 1.28)
BACK_FOOT, BACK_TOP = (-1.68, 0.93), (-1.12, 1.275)
CABIN = [SCREEN_FOOT, (*SCREEN_TOP, 0.1), (-0.4, 1.31, 0.6), (*BACK_TOP, 0.1), BACK_FOOT]
CABIN_SHAPE = dict(
    plan=ease((-1.68, 0.77), (-1.0, CABIN_HALF), (0.3, CABIN_HALF), (0.95, 0.8)),
    lean=line((0.92, 0.0), (1.28, 0.13), (1.33, 0.15)),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (0.08 * step(0.32, 0.95, y) - 0.05 * step(1.12, 1.68, -y)),
    span=(0.92, 1.31),
)


def at_ends(edge):
    """The edges round a side's outline at the nose and at the tail, which are the body's corners seen from above."""
    a, b = edge.verts
    return a.co.y * b.co.y > 0 and all(abs(v.co.x) > HALF - 1e-4 and abs(v.co.y) > 2.1 for v in edge.verts)


def on_lower(solid, far=False):
    return rides(solid, HALF, None if far else LOWER_SLICES, **LOWER_SHAPE)


def on_cabin(solid):
    return rides(solid, CABIN_HALF, **CABIN_SHAPE)


def lower_cuts(solid, far):
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        # The face: the grille between the lamps, the wide intake under it and a duct at each corner.
        window(solid, [(-0.5, 0.5, 0.02), (0.5, 0.5, 0.02), (0.5, 0.66, 0.02), (-0.5, 0.66, 0.02)], FRONT, (0, NOSE, 0), 0.05, both=False, colour=BLACK)
        window(solid, [(-0.6, 0.2, 0.03), (0.6, 0.2, 0.03), (0.64, 0.41, 0.04), (-0.64, 0.41, 0.04)], FRONT, (0, NOSE, 0), 0.07, both=False, colour=BLACK)
        window(solid, [(0.74, 0.22, 0.02), (0.93, 0.25, 0.02), (0.93, 0.42, 0.02), (0.76, 0.42, 0.02)], FRONT, (0, NOSE, 0), 0.2, colour=BLACK)
        # Two vents in the bonnet, and the seams of the bonnet, the doors and the boot lid.
        bonnet, bonnet_origin, bonnet_length = raked_plane(BONNET_FOOT, BONNET_TOP)
        window(solid, [(0.26, 0.76, 0.03), (0.54, 0.76, 0.03), (0.52, 1.1, 0.03), (0.26, 1.1, 0.03)], bonnet, bonnet_origin, 0.03, colour=BLACK)
        groove(solid, [(0.8, bonnet_length + 0.02), (0.77, 0.06), (-0.77, 0.06), (-0.8, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
        groove(solid, [(0.84, 0.22), (0.86, 0.6), (0.84, 0.91)], side, origin)
        groove(solid, [(-0.165, 0.22), (-0.165, 0.93)], side, origin)
        groove(solid, [(-0.92, 0.22), (-0.92, 0.6), (-1.02, 0.8), (-1.06, 0.94)], side, origin)
        deck, deck_origin, deck_length = raked_plane(DECK_FOOT, DECK_TOP)
        groove(solid, [(0.74, deck_length - 0.3), (0.72, 0.05), (-0.72, 0.05), (-0.74, deck_length - 0.3)], deck, deck_origin, both=False)
        # The diffuser's hollow under the tail.
        rear, rear_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        window(solid, [(-0.74, 0.1), (0.74, 0.1), (0.7, 0.36, 0.03), (-0.7, 0.36, 0.03)], rear, rear_origin, 0.3, both=False, colour=BLACK)
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.52, far=far, **ARCH)


def cabin_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(0.78, 0.975, 0.02), (0.31, 1.245, 0.05), (-0.12, 1.265, 0.03), (-0.12, 0.985, 0.02)], side, origin)
        window(solid, [(-0.21, 0.985, 0.02), (-0.21, 1.265, 0.03), (-1.0, 1.25, 0.06), (-1.34, 1.0, 0.03)], side, origin)
        window(
            solid,
            [(-0.74, 0.1, 0.04), (0.74, 0.1, 0.04), (0.72, screen_length - 0.07, 0.06), (-0.72, screen_length - 0.07, 0.06)],
            screen,
            screen_origin,
            both=False,
        )
        window(
            solid,
            [(-0.66, 0.12, 0.04), (0.66, 0.12, 0.04), (0.66, back_length - 0.08, 0.05), (-0.66, back_length - 0.08, 0.05)],
            back,
            back_origin,
            both=False,
        )

    return panel(
        CABIN,
        CABIN_HALF,
        PAINT,
        far or plain,
        edge=0.025,
        corners=[(lambda e: all(abs(v.co.x) > CABIN_HALF - 1e-4 and v.co.z > 1.26 for v in e.verts), 0.07, 3)],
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
    # The arches: boxed out in the body's own paint, with flat tops that stand above the wings.
    for y in (FRONT_AXLE, REAR_AXLE):
        ring = flare(y, RADIUS, ARCH['half'], ARCH['rise'], 0.075, 0.9, 1.085, PAINT, ARCH['power'], feet=(SILL, SILL), edge=0.03, far=far)
        m.add('painted', on_lower(mirrored(ring), far), 50)

    m.add('painted', cabin_solid(far))
    m.add('glass', paint(on_cabin(shrink(cabin_solid(far, plain=True), 0.018)), GLASS))
    m.add('trim', prism([(2.15, 0.16), (1.8, 0.11), (-1.9, 0.11), (-2.2, 0.18), (-2.2, 0.26), (2.15, 0.26)], -0.52, 0.52, '#202325'))

    # The numbers' discs: white with a dark ring, one on each front door and one on the bonnet.
    straight = panel(LOWER, HALF, PAINT, far, **outline)
    spot = [(x, 1.86 + y) for x, y in disc(0.21, 16)]
    stripe(m, straight, [region(spot, 0.7, 1.2, ABOVE, both=False)], CLEAR, on_lower, 0.004)
    # A white flash along the foot of each side, between the wheels.
    stripe(m, straight, [region([(0.86, 0.3), (0.8, 0.4), (-0.84, 0.4), (-0.9, 0.3)], 0.6, 1.3)], CLEAR, on_lower)
    straight.free()
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        for radius, colour, proud in ((0.25, CARBON, 0.006), (0.215, CLEAR, 0.009)):
            m.add('trim', on_lower(mirrored(badge(disc(radius, 16), side, origin, (0.36, 0.62), proud, colour, 0.01))), casts=False)

    # The face: slim lamps, the grille's upright bars, the splitter and a towing eye.
    boxed_lamp(m, 'lamp.head', (0.73, NOSE - 0.03, 0.585), (0.34, 0.09), 1, CARBON, WARM, 0.035, 0.014, on_lower)
    if not far:
        for k in range(9):
            x = -0.44 + 0.11 * k
            m.add('trim', box((0.022, 0.03, 0.16), (x, NOSE + 0.03, 0.58), BRIGHT))
        m.add('trim', box((1.0, 0.024, 0.018), (0, NOSE + 0.032, 0.58), BRIGHT))
        splitter = prism([(-1.04, 1.9), (1.04, 1.9), (1.04, 2.2), (0.86, 2.37), (-0.86, 2.37), (-1.04, 2.2)], 0.105, 0.14, BLACK, ABOVE)
        m.add('trim', splitter)
        for x in (-0.6, 0.6):
            m.add('trim', pipe([(x, 2.34, 0.14), (x, 2.3, 0.26)], 0.012, BRIGHT, 5), 70)
        m.add('trim', soften(box((0.035, 0.09, 0.07), (0.42, NOSE + 0.05, 0.31), HOOK), 0.012, 1))
        # Skirts along the sills, each with the end of an exhaust standing out of it.
        strip(m, (HALF, FRONT_AXLE - 0.52, SILL + 0.035), (HALF, REAR_AXLE + 0.52, SILL + 0.035), (0.12, 0.11), BLACK, casts=True, edge=0.02)
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.9, -0.62, 0.2), (sign * 1.085, -0.68, 0.2)], 0.042, BRIGHT, 8), 70)
            m.add('trim', pipe([(sign * 1.07, -0.675, 0.2), (sign * 1.088, -0.681, 0.2)], 0.03, BLACK, 8), 70)
        # Pins that hold the bonnet down.
        for x in (-0.6, 0.6):
            m.add('trim', on_lower(box((0.05, 0.05, 0.012), (x, 2.0, 0.775), BLACK)))

    # The tail: a strip of lamps, the diffuser's fins and the wing on its two posts.
    back = TAIL + 0.004
    boxed_lamp(m, 'lamp.tail', (0.62, back, 0.8), (0.42, 0.08), -1, CARBON, RED, 0.03, 0.014, on_lower)
    boxed_lamp(m, 'lamp.reverse', (0.3, back, 0.8), (0.12, 0.06), -1, None, WHITE, 0.03, ride=on_lower)
    if not far:
        for x in (-0.48, -0.16, 0.16, 0.48):
            m.add('trim', prism([(-2.05, 0.1), (-2.05, 0.2), (-2.34, 0.3), (-2.36, 0.12)], x - 0.012, x + 0.012, CARBON))
    wing(m, (0, -2.12, 1.2), 1.76, 0.38, CARBON, PAINT, 7, 0.04, plate_part='painted', plate_size=(0.5, 0.28))
    if not far:
        for x in (-0.42, 0.42):
            post = rounded([(-1.84, 0.94), (-1.96, 1.08, 0.08), (-2.12, 1.19)], 3, loop=False)
            m.add('trim', pipe([(x, y, z) for y, z in post], 0.022, BLACK, 5), 70)

    # Mirrors, wipers and an aerial.
    mirror(m, (0.86, 0.76, 0.99), 0.12, (0.15, 0.09), BLACK)
    if not far:
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.08, 0.7, shaped=on_cabin)
        pillar = prism([(-0.12, 0.98), (-0.12, 1.27), (-0.21, 1.27), (-0.21, 0.98)], CABIN_HALF - 0.03, CABIN_HALF - 0.01, BLACK)
        m.add('trim', on_cabin(mirrored(pillar)))
        aerial(m, (0.3, -0.8, 1.31), 0.26)

    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, spoked_rim, colour=HUB, spokes=10, twin=False, dish=0.06, hub=0.06, segments=12)

    m.point('hitch', (0, TAIL - 0.06, 0.24), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.12, 0.27))
    m.point('lamp.beam', (0, NOSE + 0.08, 0.585))
    m.point('seat', (-0.4, -0.1, 0.6))
    m.point('rack', (0, -0.4, 1.342))
    m.point('flag', (0.8, -2.12, 1.34))
    m.point('teddy', (-0.3, -0.4, 1.335))


make('garage', build, __file__)
