# The grand tourer: a long-bonneted racing coupe in bare silver, its wings rising over the
# wheels, with a fastback, a lip and a wing across its tail, and stripes in the driver's colour
# from the grille over the roof to the tail.
# Blender -b --factory-startup -P models/gt.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import *  # noqa: E402,F403

PAINT = '#ffffff'
SILVER = '#8f979c'
GLASS = '#16232a'
BLACK = '#1b1d20'
CARBON = '#24272b'
BRIGHT = '#c9cdc6'
HUB = '#4a5056'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.34, -1.34, 0.83
RADIUS, TYRE, RIM = 0.38, 0.32, 0.26
TYRES = dict(segments=20, grooves=1, shoulder=0.045, wall=0.45)
ARCH = dict(half=0.45, rise=0.42, power=2.4)

# The lower body: half its width, the heights of its sill and of its widest line, its two ends
# as drawn (the nose and the tail bow out further in the middle), and its outline from the side.
HALF = 1.0
SILL, WAIST = 0.15, 0.5
NOSE, TAIL = 2.16, -2.32
BOW, STERN = 0.1, 0.05
SHOULDER = 0.07
LOWER = [
    (2.06, SILL, 0.06),
    (NOSE, 0.3, 0.1),
    (NOSE, 0.5, 0.12),
    (1.95, 0.742, 0.3),
    (1.34, 0.884, 0.6),
    (0.5, 0.9),
    (-0.6, 0.905, 0.6),
    (-1.34, 0.946, 0.6),
    (-2.18, 0.955, 0.06),
    (TAIL, 0.86, 0.08),
    (TAIL, 0.42, 0.1),
    (-2.2, SILL, 0.06),
]
LOWER_SLICES = {0: [-0.6, -0.3, 0.0, 0.3, 0.6], 1: [1.6, 1.85, 2.05, -1.8, -2.05, -2.2], 2: [0.32, WAIST, 0.7]}
LOWER_SHAPE = dict(
    plan=ease((TAIL, 0.86), (-1.7, HALF), (1.5, HALF), (NOSE, 0.76)),
    lean=lambda y, z: 0.05 * ((z - WAIST) / (0.95 - WAIST)) ** 1.5 if z > WAIST else 0.06 * ((WAIST - z) / (WAIST - SILL)) ** 1.6,
    # The bonnet lies lower than the wings either side of it.
    crown=lambda y: 0.025 - 0.065 * step(0.3, 0.7, y) * (1 - step(1.75, 2.1, y)),
    bow=lambda u, y, z: (1 - u * u) * (BOW * step(1.6, NOSE, y) - STERN * step(1.8, -TAIL, -y)),
    span=(SILL, 0.955),
)

# The cabin: its outline from the side, and how it narrows.
CABIN_HALF = 0.8
SCREEN_FOOT, SCREEN_TOP = (0.56, 0.82), (-0.12, 1.19)
BACK_FOOT, BACK_TOP = (-2.05, 0.9), (-1.0, 1.2)
CABIN = [SCREEN_FOOT, (*SCREEN_TOP, 0.12), (-0.6, 1.232, 0.5), (*BACK_TOP, 0.2), BACK_FOOT]
CABIN_SHAPE = dict(
    plan=ease((-2.05, 0.6), (-0.9, CABIN_HALF), (0.0, CABIN_HALF), (0.56, 0.76)),
    lean=line((0.9, 0.0), (1.2, 0.15), (1.26, 0.18)),
    crown=lambda y: 0.03,
    bow=lambda u, y, z: (1 - u * u) * 0.1 * step(-0.12, 0.56, y),
    span=(0.86, 1.232),
)

# The stripes: a broad one along the middle and a thin one either side of it.
BROAD, THIN = 0.19, (0.235, 0.265)


def round_edges(edge):
    """The whole outline of a side: the shoulders, the nose, the tail and the sill are all rounded alike."""
    return all(abs(v.co.x) > HALF - 1e-4 for v in edge.verts)


def on_lower(solid, far=False):
    return rides(solid, HALF, None if far else LOWER_SLICES, **LOWER_SHAPE)


def on_cabin(solid):
    return rides(solid, CABIN_HALF, **CABIN_SHAPE)


def lower_cuts(solid, far):
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)
    if far:
        return
    # The grille's wide mouth, an intake at each corner under it, and two vents in the bonnet.
    window(solid, [(-0.5, 0.33, 0.07), (0.5, 0.33, 0.07), (0.5, 0.5, 0.07), (-0.5, 0.5, 0.07)], FRONT, (0, NOSE, 0), 0.08, both=False, colour=BLACK)
    window(solid, [(0.62, 0.3, 0.03), (0.82, 0.32, 0.03), (0.82, 0.44, 0.03), (0.62, 0.44, 0.03)], FRONT, (0, NOSE, 0), 0.2, colour=BLACK)
    window(solid, [(0.27, 0.95, 0.03), (0.46, 0.95, 0.03), (0.46, 1.3, 0.03), (0.27, 1.3, 0.03)], ABOVE, (0, 0, 0.95), 0.14, colour=BLACK)
    # An outlet behind each front wheel.
    side, origin = side_plane(HALF, 0, 0)
    # The doors' seams, up to where the shoulders turn in.
    groove(solid, [(0.61, 0.24), (0.61, 0.8)], side, origin)
    groove(solid, [(-0.72, 0.24), (-0.72, 0.8)], side, origin)
    window(solid, [(0.84, 0.4, 0.02), (0.84, 0.62, 0.02), (0.72, 0.6, 0.02), (0.72, 0.42, 0.02)], side, origin, 0.05, colour=BLACK)
    # The diffuser's hollow under the tail.
    rear, rear_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
    window(solid, [(-0.66, 0.1), (0.66, 0.1), (0.62, 0.34, 0.03), (-0.62, 0.34, 0.03)], rear, rear_origin, 0.3, both=False, colour=BLACK)


def cabin_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CABIN_HALF, 0, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        window(solid, [(0.4, 0.94, 0.02), (-0.1, 1.165, 0.05), (-0.7, 1.185, 0.03), (-0.7, 0.95, 0.02)], side, origin)
        window(solid, [(-0.79, 0.955, 0.02), (-0.79, 1.18, 0.03), (-1.0, 1.16, 0.05), (-1.5, 0.99, 0.03)], side, origin)
        window(
            solid,
            [(-0.7, 0.14, 0.04), (0.7, 0.14, 0.04), (0.68, screen_length - 0.07, 0.06), (-0.68, screen_length - 0.07, 0.06)],
            screen,
            screen_origin,
            both=False,
        )
        window(
            solid,
            [(-0.5, 0.36, 0.04), (0.5, 0.36, 0.04), (0.6, back_length - 0.1, 0.05), (-0.6, back_length - 0.1, 0.05)],
            back,
            back_origin,
            both=False,
        )

    return panel(
        CABIN,
        CABIN_HALF,
        SILVER,
        far or plain,
        edge=0.025,
        corners=[(lambda e: all(abs(v.co.x) > CABIN_HALF - 1e-4 and v.co.z > 1.0 for v in e.verts), 0.08, 3)],
        cuts=None if plain else cuts,
        pitch=0.4,
        steps=4,
        **({} if plain else CABIN_SHAPE),
    )


def lanes(low, high):
    """The outlines of the stripes from above, between two places along the car."""
    yield [(-BROAD, low), (BROAD, low), (BROAD, high), (-BROAD, high)], False
    yield [(THIN[0], low), (THIN[1], low), (THIN[1], high), (THIN[0], high)], True


def build(m):
    far = m.far
    outline = dict(edge=0.02, corners=[(round_edges, SHOULDER, 4)], pitch=0, steps=4)
    lower = panel(LOWER, HALF, SILVER, far, cuts=lambda solid: lower_cuts(solid, far), slices=LOWER_SLICES, **outline, **LOWER_SHAPE)
    m.add('coat', lower)
    m.add('coat', cabin_solid(far))
    m.add('glass', paint(on_cabin(shrink(cabin_solid(far, plain=True), 0.018)), GLASS))
    m.add('trim', prism([(2.0, 0.2), (1.7, 0.12), (-1.9, 0.12), (-2.2, 0.2), (-2.2, 0.28), (2.0, 0.28)], -0.5, 0.5, '#202325'))

    # The stripes, in the driver's colour: up the nose and the bonnet, over the roof, and down
    # the tail; and a band along the foot of each side that rises over the back wheel.
    straight = panel(LOWER, HALF, PAINT, far, **outline)
    for low, high in ((0.5, 2.5), (-2.6, -2.0)):
        for lane, both in lanes(low, high):
            stripe(m, straight, [region(lane, 0.52, 1.3, ABOVE, both=both)], PAINT, on_lower, 0.004, 'painted')
    stripe(m, straight, [region([(0.86, 0.17), (0.8, 0.3), (-0.84, 0.3), (-0.9, 0.17)], 0.6, 1.3)], PAINT, on_lower, 0.004, 'painted')
    straight.free()
    roof = cabin_solid(far, plain=True)
    for lane, both in lanes(-1.0, -0.14):
        stripe(m, roof, [region(lane, 1.0, 1.4, ABOVE, both=both)], PAINT, on_cabin, 0.004, 'painted')
    roof.free()
    ring = flare(REAR_AXLE, RADIUS, ARCH['half'], ARCH['rise'], 0.05, 0.93, 1.012, PAINT, ARCH['power'], feet=(0.3, SILL + 0.02), edge=0.008, far=far)
    m.add('painted', on_lower(mirrored(ring), far), 50)

    # The face: round lamps set back in the wings, the grille's edge in the driver's colour,
    # and the splitter with an edge in it too.
    riding_lamp(m, 'lamp.head', (0.74, NOSE - 0.075, 0.6), 0.1, 1, CARBON, WARM, 0.03, on_lower)
    if not far:
        frame = rounded([(-0.52, 0.31, 0.08), (0.52, 0.31, 0.08), (0.52, 0.52, 0.08), (-0.52, 0.52, 0.08)], 3)
        m.add('painted', on_lower(pipe([(x, NOSE + 0.004, z) for x, z in frame], 0.016, PAINT, 5, loop=True)), 70)
        for z in (0.38, 0.45):
            m.add('trim', on_lower(box((0.98, 0.012, 0.012), (0, NOSE - 0.04, z), BRIGHT)))
        splitter = prism([(-0.98, 1.8), (0.98, 1.8), (0.98, 2.14), (0.78, 2.38), (-0.78, 2.38), (-0.98, 2.14)], 0.115, 0.148, BLACK, ABOVE)
        m.add('trim', splitter)
        m.add('painted', prism([(-0.78, 2.372), (0.78, 2.372), (0.78, 2.396), (-0.78, 2.396)], 0.119, 0.144, PAINT, ABOVE))
        # Skirts along the sills.
        strip(m, (HALF - 0.03, FRONT_AXLE - 0.5, SILL + 0.01), (HALF - 0.03, REAR_AXLE + 0.5, SILL + 0.01), (0.1, 0.07), BLACK, casts=True, edge=0.02)

    # The tail: two round lamps a side, a lip in the driver's colour, the diffuser's fins, two
    # exhausts in the middle, and the wing on its posts.
    back = TAIL + 0.004
    riding_lamp(m, 'lamp.tail', (0.62, back, 0.7), 0.075, -1, CARBON, RED, 0.025, on_lower)
    riding_lamp(m, 'lamp.reverse', (0.42, back, 0.7), 0.06, -1, CARBON, WHITE, 0.025, on_lower)
    lip = prism(rounded([(-2.08, 0.94), (-2.36, 1.0, 0.02), (-2.39, 0.99, 0.01), (-2.36, 0.9)], 2), -0.84, 0.84, PAINT)
    m.add('painted', lip)
    if not far:
        for x in (-0.42, -0.14, 0.14, 0.42):
            m.add('trim', prism([(-2.0, 0.12), (-2.0, 0.2), (-2.28, 0.3), (-2.3, 0.14)], x - 0.012, x + 0.012, CARBON))
        for x in (-0.09, 0.09):
            exhaust(m, (x, -2.1, 0.38), (x, TAIL - STERN - 0.03, 0.38), 0.05, BRIGHT)
    wing(m, (0, -2.28, 1.27), 1.7, 0.36, CARBON, PAINT, 6, 0.04, plate_part='painted', plate_size=(0.46, 0.26))
    if not far:
        for x in (-0.4, 0.4):
            post = rounded([(-2.0, 0.95), (-2.12, 1.14, 0.08), (-2.28, 1.26)], 3, loop=False)
            m.add('trim', pipe([(x, y, z) for y, z in post], 0.022, BLACK, 5), 70)

    # Mirrors in the driver's colour, and one wiper.
    if not far:
        for sign in (-1, 1):
            m.add('trim', bar((sign * 0.8, 0.5, 0.9), (sign * 0.9, 0.52, 0.97), 0.03, 0.03, BLACK))
            shell = soften(box((0.15, 0.08, 0.09), (sign * 0.93, 0.52, 1.0), PAINT), 0.025, 2)
            m.add('painted', shell)
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.12, 0.6, shaped=on_cabin)

    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, spoked_rim, colour=HUB, spokes=10, twin=False, dish=0.06, hub=0.06, segments=12)

    m.point('hitch', (0, TAIL - STERN - 0.2, 0.28), (0, 0, 180))
    m.point('winch', (0, 2.44, 0.25))
    m.point('lamp.beam', (0, NOSE + BOW + 0.05, 0.6))
    m.point('seat', (-0.38, -0.5, 0.55))
    m.point('rack', (0, -0.6, 1.265))
    m.point('flag', (0.72, -2.3, 1.4))
    m.point('teddy', (-0.28, -0.56, 1.26))


make('garage', build, __file__)
