# The rapid-response car: a modern mid-size estate SUV in an emergency livery, sulphur yellow
# with green and blue chequers, under a blue light bar. Blender -b --factory-startup -P models/rv.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403

YELLOW, GREEN, SIGNAL, LIFE, WHITE_PAINT = '#f6d83c', '#25883f', '#e0532c', '#2f62bc', '#f1f0ea'
PLASTIC = '#26292c'
GLASS = '#16232a'
CHROME = '#c3c8c4'
ALLOY = '#b9bdbc'
HOUSING = '#39454b'
SURROUND = '#2a2d31'
SKID = '#8f9794'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.42, -1.42, 0.86
RADIUS, TYRE, RIM = 0.41, 0.28, 0.268
TYRES = dict(tread='road')
RIMS = dict(style='spoked', colour=ALLOY, spokes=5)
ARCH = dict(half=0.485, rise=0.485, power=2.6)

# The lower body: half its width, the heights of its sill, of the top of its dark foot and of
# its shoulder, and its outline from the side.
HALF = 0.985
SILL, CLAD, SHOULDER = 0.39, 0.515, 1.0
NOSE, TAIL = 2.4, -2.4
BONNET_FOOT, BONNET_TOP = (2.365, 1.01), (1.08, 1.185)
GATE_FOOT, GATE_TOP = (TAIL, 0.62), (-2.37, 1.07)
LOWER = [
    (2.27, 0.36, 0.04),
    (NOSE, 0.5, 0.08),
    (NOSE, 0.8, 0.04),
    (*BONNET_FOOT, 0.06),
    BONNET_TOP,
    (-1.6, 1.25),
    (-2.25, 1.245, 0.03),
    (*GATE_TOP, 0.05),
    (*GATE_FOOT, 0.07),
    (-2.3, 0.4, 0.04),
    (-1.9, SILL),
    (1.9, SILL),
]
CORNER = 0.12
# The chequers: the lines between their columns and their rows.
COLUMNS = [0.885 - 0.355 * k for k in range(10)]
ROWS = [CLAD, (CLAD + SHOULDER) / 2, SHOULDER]
# Where the body is sliced to bend, where its sides alone are sliced to swell over the front
# wheels (the chequers' columns do as much for the back ones), and where anything that rides on
# it has to bend with it.
LOWER_SLICES = {0: [-0.55, 0.0, 0.55], 1: [2.0, 2.2, -2.15]}
HAUNCH = [1.14, 1.42, 1.7]
RIDE_SLICES = {0: LOWER_SLICES[0], 1: LOWER_SLICES[1] + HAUNCH + COLUMNS, 2: ROWS}
LOWER_SHAPE = dict(
    # Narrowing to the nose and to the tail.
    plan=lambda y: HALF - (0.17 * ((y - 1.8) / 0.6) ** 2.2 if y > 1.8 else 0.12 * ((-1.8 - y) / 0.6) ** 2.2 if y < -1.8 else 0),
    # Widest at the shoulder, tucked in at the sill, and leaning in above the shoulder to the glass.
    lean=lambda y, z: 0.3 * (z - SHOULDER) if z > SHOULDER else 0.05 * ((SHOULDER - z) / (SHOULDER - SILL)) ** 1.5,
    # Haunches over the wheels, fading into the bonnet's edge and the foot of the glass.
    swell=wings((FRONT_AXLE, REAR_AXLE), 0.62, 0.026, 0.78, 1.16),
    crown=lambda y: 0.04,
    bow=lambda u, y, z: (1 - u * u) * (0.06 * step(1.9, 2.4, y) - 0.045 * step(1.9, 2.4, -y)),
    span=(0.36, 1.25),
)

# The cabin: its outline from the side, and how it narrows.
CABIN_HALF = 0.915
SCREEN_FOOT, SCREEN_TOP = (1.14, 1.15), (0.3, 1.64)
BACK_FOOT, BACK_TOP = (-2.27, 1.2), (-2.03, 1.66)
CABIN = [SCREEN_FOOT, (*SCREEN_TOP, 0.1), (-0.3, 1.725, 0.6), (-1.5, 1.71, 0.6), (*BACK_TOP, 0.03), BACK_FOOT]
# The cabin bends along its length at these places, and so does its glass.
CABIN_SLICES = {1: [-1.89, -1.51, 0.38, 0.76]}
CABIN_SHAPE = dict(
    plan=ease((-2.27, 0.86), (-1.5, CABIN_HALF), (0.6, CABIN_HALF), (1.14, 0.89)),
    lean=line((1.15, 0.0), (1.64, 0.175), (1.74, 0.21)),
    crown=lambda y: 0.04,
    bow=lambda u, y, z: (1 - u * u) * (0.1 * step(0.3, 1.14, y) - 0.05 * step(1.9, 2.27, -y)),
    span=(1.15, 1.725),
)


def at_ends(edge):
    """The edges round a side's outline at the nose and at the tail, which are the body's corners seen from above."""
    return all(abs(v.co.x) > HALF - 1e-4 and abs(v.co.y) > 2.2 for v in edge.verts)


def on_lower(solid, far=False):
    return rides(solid, HALF, None if far else RIDE_SLICES, **LOWER_SHAPE)


def on_cabin(solid, slices=None):
    return rides(solid, CABIN_HALF, slices, **CABIN_SHAPE)


def lower_cuts(solid, far):
    side, origin = side_plane(HALF, 0, 0)
    if not far:
        # The grille in its bright frame, the intakes under it, and the seams of the bonnet,
        # the doors and the tailgate.
        grille = [(-0.6, 0.79), (-0.53, 0.955, 0.03), (0.53, 0.955, 0.03), (0.6, 0.79), (0.47, 0.755), (-0.47, 0.755)]
        frame = [(a * 1.045, 0.86 + (b - 0.86) * 1.2) for a, b, *_ in grille]
        window(solid, frame, FRONT, (0, NOSE - 0.045, 0), 0, both=False, colour=CHROME)
        window(solid, grille, FRONT, (0, NOSE - 0.075, 0), 0, both=False, colour='#17191b')
        window(solid, [(-0.5, 0.55), (0.5, 0.55), (0.56, 0.68, 0.03), (-0.56, 0.68, 0.03)], FRONT, (0, NOSE, 0), 0.05, both=False, colour='#17191b')
        window(solid, [(0.64, 0.56), (0.9, 0.58), (0.9, 0.67), (0.66, 0.68)], FRONT, (0, NOSE, 0), 0.2, colour='#17191b')
        bonnet, bonnet_origin, bonnet_length = raked_plane(BONNET_FOOT, BONNET_TOP)
        groove(solid, [(0.83, bonnet_length + 0.02), (0.77, 0.09), (-0.77, 0.09), (-0.83, bonnet_length + 0.02)], bonnet, bonnet_origin, both=False)
        groove(solid, [(0.92, 0.53), (0.95, 0.8), (0.92, 1.17)], side, origin)
        groove(solid, [(-0.18, 0.53), (-0.18, 1.2)], side, origin)
        groove(solid, [(-0.88, 0.53), (-0.89, 0.9), (-0.98, 1.0), (-1.13, 1.07), (-1.15, 1.23)], side, origin)
        gate, gate_origin, gate_length = raked_plane(GATE_FOOT, GATE_TOP, -1)
        groove(solid, [(0.72, gate_length), (0.7, 0.045), (-0.7, 0.045), (-0.72, gate_length)], gate, gate_origin, both=False)
        # Where the number plate goes, and the warning stripes either side of it.
        window(solid, [(-0.3, 0.1, 0.02), (0.3, 0.1, 0.02), (0.3, 0.27, 0.02), (-0.3, 0.27, 0.02)], gate, gate_origin, 0.012, both=False, colour=YELLOW)
        for outline in stripes((0.345, 0.075), (0.675, 0.325), 0.085, 0.17, -1.0):
            window(solid, outline, gate, gate_origin, 0.003, colour=SIGNAL)
    sides = lambda face: abs(face.normal.x) > 0.99 and abs(face.calc_center_median().x) > HALF - 1e-3  # noqa: E731
    chequers(solid, HALF, ROWS, COLUMNS, [GREEN, LIFE], around=False)
    if not far:
        slice_at(solid, 1, HAUNCH, sides)
    # Dark plastic along the foot of the body, all the way round.
    slice_at(solid, 2, [CLAD])
    paint(solid, PLASTIC, lambda at: at.z < CLAD)
    arches([solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=far, **ARCH)


def windows():
    """The cabin's windows, as `window` and `pane` take them: an outline, the plane it is drawn on, and whether there is one on each side."""
    side, origin = side_plane(CABIN_HALF, 0, 0)
    screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
    return [
        ([(0.82, 1.235, 0.02), (0.15, 1.6, 0.05), (-1.45, 1.61, 0.05), (-1.62, 1.59, 0.05), (-1.9, 1.33, 0.04), (-1.86, 1.295, 0.03)], side, origin, True),
        ([(-0.84, 0.11, 0.05), (0.84, 0.11, 0.05), (0.82, screen_length - 0.07, 0.08), (-0.82, screen_length - 0.07, 0.08)], screen, screen_origin, False),
        ([(-0.76, 0.1, 0.05), (0.76, 0.1, 0.05), (0.74, back_length - 0.09, 0.06), (-0.74, back_length - 0.09, 0.06)], back, back_origin, False),
    ]


def cabin_solid(far, plain=False):
    def cuts(solid):
        for outline, frame, origin, both in windows():
            window(solid, outline, frame, origin, both=both)

    return panel(
        CABIN,
        CABIN_HALF,
        YELLOW,
        far or plain,
        edge=0.03,
        corners=[(lambda e: all(abs(v.co.x) > CABIN_HALF - 1e-4 and v.co.z > 1.62 for v in e.verts), 0.09, 2)],
        cuts=None if plain else cuts,
        slices=CABIN_SLICES,
        pitch=0,
        steps=4,
        **({} if plain else CABIN_SHAPE),
    )


def lamps(m, straight):
    """The lamps, wrapped round the body's corners: dark housings with their lit parts standing out of them."""
    far = m.far

    def piece(part, colour, proud, *regions):
        m.add(part, on_lower(patch(straight, regions, proud, colour), far), casts=False)

    back = -2.15 if far else -1.86
    piece('lamp.tail', RED, 0.006 if far else 0.009, region([(back, 1.075), (-2.6, 0.96), (-2.6, 1.125), (back - 0.13, 1.125)], 0.44, 3.0))
    if not far:
        piece('trim', SURROUND, 0.003, region([(back + 0.07, 1.087), (-2.6, 0.938), (-2.6, 1.147), (back - 0.11, 1.147)], 0.415, 3.0))
        piece(
            'trim',
            HOUSING,
            0.003,
            region([(1.93, 0.95), (2.6, 0.865), (2.6, 1.0), (2.12, 1.0)], 0.645, 3.0),
            region([(0.645, 0.915), (1.2, 0.86), (1.2, 1.02), (0.645, 0.985)], 1.8, 2.6, FRONT),
        )
        piece(
            'lamp.head',
            WARM,
            0.008,
            region([(2.07, 0.955), (2.6, 0.89), (2.6, 0.98), (2.2, 0.98)], 0.68, 3.0),
            region([(0.68, 0.93), (1.2, 0.885), (1.2, 1.0), (0.68, 0.97)], 1.8, 2.6, FRONT),
        )
        piece('lamp.reverse', WHITE, 0.014, region([(0.57, 1.005), (0.72, 1.005), (0.72, 1.065), (0.57, 1.065)], -2.6, -2.2, FRONT))
        # Plates under the nose and the tail, and the reflectors in the back bumper.
        plate = [(-0.52, 0.3), (0.52, 0.3), (0.58, 0.475), (-0.58, 0.475)]
        piece('trim', SKID, 0.005, region(plate, 2.0, 2.6, FRONT, both=False))
        piece('trim', SKID, 0.005, region(plate, -2.6, -2.1, FRONT, both=False))
        piece('trim', '#8e2319', 0.004, region([(0.56, 0.545), (0.82, 0.545), (0.82, 0.59), (0.56, 0.59)], -2.6, -2.2, FRONT))


def build(m):
    far = m.far
    outline = dict(edge=0.035, corners=[(at_ends, CORNER, 3)], pitch=0, steps=3)
    lower = panel(LOWER, HALF, YELLOW, far, cuts=lambda solid: lower_cuts(solid, far), slices=LOWER_SLICES, **outline, **LOWER_SHAPE)
    m.add('painted', lower)
    # Dark plastic round the arches.
    for y in () if far else (FRONT_AXLE, REAR_AXLE):
        ring = flare(y, RADIUS, ARCH['half'], ARCH['rise'], 0.045, 0.9, 1.004, PLASTIC, ARCH['power'], feet=(SILL, SILL), edge=0)
        m.add('trim', rides(mirrored(ring), HALF, **LOWER_SHAPE), 50)

    # The cabin, and a pane of glass in each of its windows; far off, one dark solid inside it.
    m.add('painted', cabin_solid(far))
    if far:
        m.add('glass', paint(on_cabin(shrink(cabin_solid(far, plain=True), 0.018)), GLASS))
    for drawn, frame, origin, both in () if far else windows():
        m.add('glass', on_cabin(pane(drawn, frame, origin, GLASS, 0.016, both, slices=CABIN_SLICES)))
    m.add('trim', prism([(2.2, 0.4), (1.9, 0.28), (-1.9, 0.28), (-2.25, 0.42), (-2.25, 0.46), (2.2, 0.46)], -0.5, 0.5, '#202325'))

    straight = panel(LOWER, HALF, YELLOW, far, **outline)
    lamps(m, straight)
    straight.free()

    if not far:
        # The grille's ribs, the lamps in the bumper's corners and the panel under the windscreen.
        for k in range(7):
            x = 0.07 + k * 0.066
            rib = prism([(2.3, 0.78), (NOSE - 0.052, 0.78), (NOSE - 0.052 - 0.028, 0.95), (2.3, 0.95)], x, x + 0.02, '#7d8587')
            m.add('trim', on_lower(mirrored(rib)))
        m.add('trim', on_lower(mirrored(box((0.13, 0.03, 0.05), (0.77, NOSE - 0.1, 0.625), '#e4e7e0'))))
        m.add('trim', on_lower(box((1.66, 0.13, 0.03), (0, 1.13, 1.182), PLASTIC)))
        # The line over the chequers, the black pillars over the glass, and the star of life on
        # the front doors and on the bonnet.
        m.add('painted', on_lower(mirrored(box((0.016, 2.7, 0.04), (HALF - 0.001, -0.47, 1.085), SIGNAL))), casts=False)
        for front, back_edge in ((-0.1, -0.26), (-1.07, -1.16)):
            pillar = prism([(front, 1.2), (front - 0.03, 1.62), (back_edge - 0.03, 1.62), (back_edge, 1.2)], CABIN_HALF - 0.03, CABIN_HALF - 0.008, PLASTIC)
            m.add('trim', on_cabin(mirrored(pillar)))
        side, origin = side_plane(HALF, 0, 0)
        disc = [(math.cos(math.radians(a)), math.sin(math.radians(a))) for a in range(0, 360, 30)]
        m.add('painted', on_lower(mirrored(badge([(a * 0.17, b * 0.17) for a, b in disc], side, origin, (0.36, 0.78), 0.003, WHITE_PAINT, 0.01))), casts=False)
        m.add('painted', on_lower(mirrored(badge(star(6, 0.14, 0.036, math.pi / 2), side, origin, (0.36, 0.78), 0.006, LIFE, 0.01))), casts=False)
        bonnet, bonnet_origin, bonnet_length = raked_plane(BONNET_FOOT, BONNET_TOP)
        m.add('painted', on_lower(badge([(a * 0.23, b * 0.23) for a, b in disc], bonnet, bonnet_origin, (0, 0.62), 0.003, WHITE_PAINT, 0.01)), casts=False)
        m.add('painted', on_lower(badge(star(6, 0.19, 0.049, math.pi / 2), bonnet, bonnet_origin, (0, 0.62), 0.006, LIFE, 0.01)), casts=False)
        # The same star on the roof, drawn wider because the roof is narrower than the cabin's foot.
        wide = CABIN_HALF / (CABIN_HALF - CABIN_SHAPE['lean'](1.72))
        for outline, colour, proud in (([(a * 0.3, b * 0.3) for a, b in disc], WHITE_PAINT, 0.003), (star(6, 0.25, 0.064, math.pi / 2), LIFE, 0.006)):
            roof = badge([(a * wide, b) for a, b in outline], ABOVE, (0, 0, 1.7185), (0, -0.95), proud, colour, 0.01)
            m.add('painted', on_cabin(roof), casts=False)
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin + screen[1] * 0.08, 0.8, shaped=on_cabin)
        # A lip over the back window.
        lip = prism([(-1.9, 1.674), (-2.17, 1.652), (-2.17, 1.628), (-1.9, 1.64)], -CABIN_HALF * 0.96, CABIN_HALF * 0.96, YELLOW)
        m.add('painted', on_cabin(lip))

    # Small blue lamps behind the grille and at the head of the back window, in the light bar's
    # two banks: the grille's flash crosswise to the bar's.
    back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
    high = back_origin + back[1] * (back_length - 0.125) - back[2] * 0.004
    for side, front, rear in () if far else ((-1, 'lamp.blue.b', 'lamp.blue.a'), (1, 'lamp.blue.a', 'lamp.blue.b')):
        m.add(front, on_lower(box((0.11, 0.03, 0.04), (side * 0.41, NOSE - 0.05, 0.87), BLUE)))
        m.add(rear, on_cabin(box((0.3, 0.035, 0.04), (side * 0.36, high.y, high.z), BLUE)))

    # Mirrors, handles, the rails along the roof, the light bar and an aerial.
    mirror(m, (0.93, 0.8, 1.235), 0.06, (0.17, 0.12), PLASTIC, shell=('painted', YELLOW))
    for y in (0.0, -0.94):
        handle(m, (HALF - 0.002, y, 1.03), 0.18, PLASTIC)
    roof_rails(m, [(0.02, 1.705), (-0.2, 1.755), (-1.45, 1.745), (-1.85, 1.695)], 0.62, PLASTIC)
    light_bar(m, (0, -0.12, 1.76), 0.62)
    aerial(m, (0.3, -1.75, 1.72))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # Flat holders for the number plates, which the body's curve would not give.
    m.add('trim', box((0.56, 0.03, 0.15), (0, 2.454, 0.63), PLASTIC))
    m.add('trim', box((0.56, 0.036, 0.15), (0, -2.423, 0.805), PLASTIC))
    m.point('plate.front', (0, 2.47, 0.63))
    m.point('plate.rear', (0, -2.442, 0.805), (0, 0, 180))
    m.point('hitch', (0, -2.49, 0.44), (0, 0, 180))
    m.point('winch', (0, 2.42, 0.4))
    m.point('lamp.beam', (0, 2.38, 0.94))
    m.point('seat', (-0.38, 0.1, 0.95))
    m.point('rack', (0, -0.95, 1.77))
    m.point('flag', (0.655, -1.45, 1.75))
    m.point('teddy', (-0.35, -0.75, 1.71))


make('garage', build, __file__, paintable=False)
