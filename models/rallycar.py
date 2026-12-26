# The rally car: a short hatchback on gravel tyres under very wide arches, with a big wing, dark
# blue arches, roof and wing, red stripes and gold wheels.
# Blender -b --factory-startup -P models/rallycar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
NAVY = '#1f2b4b'
SIGNAL = '#d0392f'
ORANGE = '#e58a3a'
GOLD = '#d6a537'
GLASS = '#16232a'
BLACK = '#1b1d20'
PLASTIC = '#2a2e33'
CLEAR = '#f4f1e8'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.3, -1.3, 0.86
RADIUS, TYRE, RIM = 0.42, 0.32, 0.25
TYRES = dict(lugs=14, depth=0.016, land=0.56, bulge=False, shoulder=0.05)
ARCH = dict(half=0.49, rise=0.465, power=2.6)

# The lower body: half its width, the heights of its sill and of its widest line, its two ends,
# and its outline from the side.
HALF = 0.92
SILL, WAIST = 0.25, 0.62
NOSE, TAIL = 2.02, -2.03
BONNET_FOOT, BONNET_TOP = (1.97, 0.8), (0.86, 0.99)
LOWER = [
    (1.96, SILL, 0.03),
    (NOSE, 0.34, 0.04),
    (NOSE, 0.7, 0.03),
    (*BONNET_FOOT, 0.05),
    BONNET_TOP,
    (-1.0, 1.02),
    (-1.8, 1.05, 0.05),
    (-1.99, 0.9, 0.06),
    (TAIL, 0.6, 0.04),
    (-1.99, SILL, 0.03),
]
CORNER = 0.11
LOWER_SLICES = {0: [-0.5, 0.0, 0.5], 1: [1.45, 1.75, -1.6, -1.85], 2: [WAIST]}
LOWER_SHAPE = dict(
    plan=ease((TAIL, HALF - 0.07), (-1.45, HALF), (1.3, HALF), (NOSE, HALF - 0.1)),
    lean=lambda y, z: 0.03 * (z - WAIST) / (1.0 - WAIST) if z > WAIST else 0.04 * (WAIST - z) / (WAIST - SILL),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (0.06 * step(1.45, NOSE, y) - 0.04 * step(1.6, -TAIL, -y)),
    span=(SILL, 1.05),
)

# The cabin: its outline from the side, and how it narrows.
CABIN_HALF = 0.8
SCREEN_FOOT, SCREEN_TOP = (0.86, 0.96), (0.14, 1.385)
BACK_FOOT, BACK_TOP = (-1.9, 1.0), (-1.42, 1.39)
CABIN = [SCREEN_FOOT, (*SCREEN_TOP, 0.08), (-0.6, 1.415, 0.6), (*BACK_TOP, 0.05), BACK_FOOT]
CABIN_SHAPE = dict(
    plan=ease((-1.9, 0.73), (-1.2, CABIN_HALF), (0.3, CABIN_HALF), (0.86, 0.78)),
    lean=line((0.98, 0.0), (1.39, 0.13), (1.45, 0.15)),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * (0.07 * step(0.12, 0.86, y) - 0.04 * step(1.42, 1.9, -y)),
    span=(0.98, 1.415),
)


def at_ends(edge):
    """The edges round a side's outline at the nose and at the tail, which are the body's corners seen from above."""
    a, b = edge.verts
    return a.co.y * b.co.y > 0 and all(abs(v.co.x) > HALF - 1e-4 and abs(v.co.y) > 1.9 for v in edge.verts)


def on_lower(solid, far=False):
    return rides(solid, HALF, None if far else LOWER_SLICES, **LOWER_SHAPE)


def on_cabin(solid):
    return rides(solid, CABIN_HALF, **CABIN_SHAPE)


def lower_cuts(solid, far):
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        # The face: a slot between the lamps, the great intake under it and a duct at each corner.
        window(solid, [(-0.5, 0.67, 0.02), (0.5, 0.67, 0.02), (0.5, 0.74, 0.02), (-0.5, 0.74, 0.02)], FRONT, (0, NOSE, 0), 0.04, both=False, colour=BLACK)
        window(solid, [(-0.56, 0.31, 0.03), (0.56, 0.31, 0.03), (0.62, 0.59, 0.04), (-0.62, 0.59, 0.04)], FRONT, (0, NOSE, 0), 0.06, both=False, colour=BLACK)
        window(solid, [(0.7, 0.34, 0.02), (0.88, 0.36, 0.02), (0.88, 0.54, 0.02), (0.72, 0.54, 0.02)], FRONT, (0, NOSE, 0), 0.2, colour=BLACK)
        # Vents in the bonnet, and the seams of the bonnet, the doors and the hatch.
        bonnet, bonnet_origin, bonnet_length = raked_plane(BONNET_FOOT, BONNET_TOP)
        window(solid, [(0.24, 0.5, 0.03), (0.46, 0.5, 0.03), (0.44, 0.8, 0.03), (0.24, 0.8, 0.03)], bonnet, bonnet_origin, 0.03, colour=BLACK)
        groove(solid, [(0.8, bonnet_length + 0.02), (0.77, 0.07), (-0.77, 0.07), (-0.8, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
        groove(solid, [(0.72, 0.3), (0.74, 0.6), (0.72, 1.0)], side, origin)
        groove(solid, [(-0.5, 0.3), (-0.5, 0.74), (-0.62, 0.9), (-0.66, 1.04)], side, origin)
        hatch, hatch_origin, hatch_length = raked_plane((TAIL, 0.6), (-1.99, 0.9), -1)
        groove(solid, [(0.66, hatch_length + 0.1), (0.64, 0.03), (-0.64, 0.03), (-0.66, hatch_length + 0.1)], hatch, hatch_origin, both=False)
        # The diffuser's hollow under the tail.
        rear, rear_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        window(solid, [(-0.7, 0.2), (0.7, 0.2), (0.66, 0.46, 0.03), (-0.66, 0.46, 0.03)], rear, rear_origin, 0.3, both=False, colour=BLACK)
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)


def cabin_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(0.66, 1.035, 0.02), (0.13, 1.35, 0.05), (-0.42, 1.36, 0.03), (-0.42, 1.05, 0.02)], side, origin)
        window(solid, [(-0.52, 1.05, 0.02), (-0.52, 1.36, 0.03), (-1.24, 1.345, 0.06), (-1.56, 1.1, 0.03)], side, origin)
        window(
            solid,
            [(-0.72, 0.09, 0.04), (0.72, 0.09, 0.04), (0.7, screen_length - 0.07, 0.06), (-0.7, screen_length - 0.07, 0.06)],
            screen,
            screen_origin,
            both=False,
        )
        window(
            solid,
            [(-0.66, 0.12, 0.04), (0.66, 0.12, 0.04), (0.64, back_length - 0.08, 0.05), (-0.64, back_length - 0.08, 0.05)],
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
        corners=[(lambda e: all(abs(v.co.x) > CABIN_HALF - 1e-4 and v.co.z > 1.36 for v in e.verts), 0.07, 3)],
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
    # The arches: broad dark blue flares standing well out from the body.
    for y in (FRONT_AXLE, REAR_AXLE):
        ring = flare(y, RADIUS, ARCH['half'], ARCH['rise'], 0.085, 0.86, 1.06, NAVY, ARCH['power'], feet=(SILL, SILL), edge=0.022, far=far)
        m.add('trim', on_lower(mirrored(ring), far), 50)

    m.add('painted', cabin_solid(far))
    m.add('glass', paint(on_cabin(shrink(cabin_solid(far, plain=True), 0.018)), GLASS))
    m.add('trim', prism([(1.9, 0.28), (1.6, 0.2), (-1.7, 0.2), (-1.95, 0.3), (-1.95, 0.36), (1.9, 0.36)], -0.5, 0.5, '#202325'))

    # The roof, dark blue, and the scoop on it, which makes way for a roof tent.
    lid = {**CABIN_SHAPE, 'bow': None, 'plan': lambda y: CABIN_SHAPE['plan'](y) - 0.05}
    roof = panel([(0.1, 1.37), (0.1, 1.392), (-0.6, 1.422, 0.6), (-1.4, 1.398), (-1.4, 1.37)], CABIN_HALF, NAVY, far, edge=0.012, pitch=0.4, axes=(0, 1), **lid)
    m.add('trim', roof)
    if not far:
        scoop = prism(rounded([(0.05, 1.4), (0.02, 1.5, 0.03), (-0.34, 1.52, 0.06), (-0.5, 1.42, 0.03)], 2), -0.17, 0.17, SIGNAL)
        m.add('cargo', soften(scoop, 0.02, 1))
        m.add('cargo', box((0.26, 0.02, 0.06), (0, 0.035, 1.468), BLACK))

    straight = panel(LOWER, HALF, PAINT, far, **outline)
    # The livery: a dark blue stripe up the bonnet between two red ones, a red stripe and an orange
    # one sweeping back along each side, and a white disc with a red ring on each door.
    stripe(m, straight, [region([(-0.09, 0.9), (0.09, 0.9), (0.09, 2.3), (-0.09, 2.3)], 0.76, 1.3, ABOVE, both=False)], NAVY, on_lower)
    stripe(m, straight, [region([(0.115, 0.9), (0.16, 0.9), (0.16, 2.3), (0.115, 2.3)], 0.76, 1.3, ABOVE)], SIGNAL, on_lower)
    stripe(m, straight, [region([(0.76, 0.5), (0.76, 0.57), (-0.76, 0.74), (-0.76, 0.67)], 0.6, 1.2)], SIGNAL, on_lower)
    stripe(m, straight, [region([(0.5, 0.63), (0.5, 0.665), (-0.4, 0.765), (-0.4, 0.73)], 0.6, 1.2)], ORANGE, on_lower)
    straight.free()
    if not far:
        side, origin = side_plane(HALF, 0, 0)
        for radius, colour, proud in ((0.2, CLEAR, 0.006), (0.155, SIGNAL, 0.009), (0.095, CLEAR, 0.012)):
            m.add('trim', on_lower(mirrored(badge(disc(radius), side, origin, (-0.02, 0.8), proud, colour, 0.01))), casts=False)

    # The face: slim lamps, the splitter with its red edge, and two little wings at each corner.
    boxed_lamp(m, 'lamp.head', (0.69, NOSE - 0.03, 0.705), (0.32, 0.085), 1, PLASTIC, WARM, 0.035, 0.014, on_lower)
    if not far:
        splitter = prism([(-0.98, 1.72), (0.98, 1.72), (0.98, 1.98), (0.84, 2.1), (-0.84, 2.1), (-0.98, 1.98)], 0.215, 0.25, BLACK, ABOVE)
        m.add('trim', splitter)
        m.add('trim', prism([(-0.84, 2.092), (0.84, 2.092), (0.84, 2.112), (-0.84, 2.112)], 0.222, 0.243, SIGNAL, ABOVE))
        fin = box((0.1, 0.2, 0.02), (0.9, 1.86, 0.5), BLACK)
        m.add('trim', mirrored(turn(fin, 'X', -12, (0.9, 1.86, 0.5))))
        # Skirts along the sills and mud flaps behind the wheels.
        strip(m, (HALF - 0.01, FRONT_AXLE - 0.54, SILL + 0.03), (HALF - 0.01, REAR_AXLE + 0.54, SILL + 0.03), (0.1, 0.11), BLACK, casts=True, edge=0.02)
    mud_flap(m, (0.87, FRONT_AXLE - 0.5, 0.36), (0.3, 0.28), PLASTIC)
    mud_flap(m, (0.87, REAR_AXLE - 0.5, 0.36), (0.3, 0.28), PLASTIC)

    # The tail: lamps either side of a dark strip, the diffuser's fins and the exhaust.
    back = -1.995
    boxed_lamp(m, 'lamp.tail', (0.62, back, 0.87), (0.3, 0.09), -1, PLASTIC, RED, 0.03, 0.014, on_lower)
    boxed_lamp(m, 'lamp.reverse', (0.4, back, 0.87), (0.08, 0.07), -1, None, WHITE, 0.03, ride=on_lower)
    if not far:
        m.add('trim', on_lower(box((0.74, 0.03, 0.06), (0, back - 0.004, 0.87), BLACK)))
        for x in (-0.4, 0.0, 0.4):
            m.add('trim', prism([(-1.72, 0.2), (-1.72, 0.3), (-2.05, 0.44), (-2.07, 0.22)], x - 0.012, x + 0.012, NAVY))
        exhaust(m, (0.52, -1.8, 0.33), (0.52, TAIL - 0.09, 0.33), 0.06)
        m.add('trim', on_cabin(box((0.4, 0.02, 0.02), (0.1, -1.83, 1.06), BLACK)))

    # The wing on its two posts, with big end plates.
    wing(m, (0, -1.86, 1.47), 1.84, 0.42, NAVY, NAVY, 8, 0.04, plate_size=(0.5, 0.3))
    if not far:
        for x in (-0.3, 0.3):
            m.add('trim', bar((x, -1.64, 1.16), (x, -1.84, 1.46), 0.04, 0.13, BLACK, up=(1, 0, 0)))

    # Mirrors, handles and wipers.
    mirror(m, (0.8, 0.62, 1.04), 0.1, (0.16, 0.1), NAVY)
    handle(m, (HALF - 0.012, -0.26, 0.9), 0.17, PLASTIC)
    if not far:
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.08, 0.7, shaped=on_cabin)
        # The dark pillar between the windows.
        pillar = prism([(-0.42, 1.04), (-0.42, 1.365), (-0.52, 1.365), (-0.52, 1.04)], CABIN_HALF - 0.03, CABIN_HALF - 0.01, NAVY)
        m.add('trim', on_cabin(mirrored(pillar)))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, dict(style='spoked', colour=GOLD, spokes=5, twin=True, segments=12))

    plate_holder(m, (0, NOSE + 0.066, 0.45), 1, BLACK)
    plate_holder(m, (0, TAIL - 0.046, 0.68), -1, BLACK)
    m.point('hitch', (0, TAIL - 0.08, 0.27), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.1, 0.3))
    m.point('lamp.beam', (0, NOSE + 0.08, 0.71))
    m.point('seat', (-0.38, 0.0, 0.75))
    m.point('rack', (0, -0.6, 1.445))
    m.point('flag', (0.65, -1.95, 1.56))
    m.point('teddy', (-0.3, -0.7, 1.44))


make('garage', build, __file__)
