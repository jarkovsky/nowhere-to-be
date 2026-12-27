# The army car: a very wide, low four-wheel-drive bent from sheet metal, its bonnet and wings in one
# piece with seven upright slots and two round lamps in a narrow face between them, a flat split
# windscreen, two small-windowed doors a side and a flat roof that falls away in a slant to the tail.
# Blender -b --factory-startup -P models/armycar.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403
from kit.vehicle.upright import *  # noqa: E402,F403
from kit.vehicle.wheel import wheel  # noqa: E402

DRAB = '#5d6a4c'
SHADOW = '#23281f'
GLASS = '#16232a'
HUB = '#4c5444'
BOLT = '#2c312a'
BLACK = '#14171a'

# The wheels, right out at the corners.
FRONT_AXLE, REAR_AXLE, TRACK = 1.65, -1.65, 0.93
RADIUS, TYRE, RIM = 0.5, 0.34, 0.225

# The body: half its width, the heights of its sill, its belt and its roof, its tail, and the foot
# and the head of its windscreen.
HALF = 1.08
SILL, BELT, ROOF, TAIL = 0.52, 1.3, 1.88, -2.41
SCREEN_FOOT, SCREEN_TOP = (0.7, 1.33), (0.5, ROOF - 0.03)
FACE_FOOT, FACE_TOP = (2.22, 0.83), (2.245, 1.12)
CABIN_HALF = HALF - 0.006
CABIN_SHAPE = dict(lean=line((BELT, 0.0), (ROOF, 0.14)))
SCREEN, SCREEN_ORIGIN, SCREEN_LENGTH = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
FACE, FACE_ORIGIN, _ = raked_plane(FACE_FOOT, FACE_TOP, 1)
FLANK, FLANK_ORIGIN = side_plane(HALF, 0, 0)
CABIN_FLANK, CABIN_ORIGIN = side_plane(CABIN_HALF, 0, 0)
HALF_SCREEN = [(0.05, 0.05, 0.02), (0.98, 0.05, 0.05), (0.95, SCREEN_LENGTH - 0.07, 0.07), (0.05, SCREEN_LENGTH - 0.07, 0.02)]
WINDOWS = [oblong((0.285, 1.545), (0.53, 0.33), 0.035), oblong((-0.6, 1.545), (0.47, 0.33), 0.035)]


def hull_solid(far):
    """The tub behind the bonnet, up to the belt, notched over the back wheels."""

    def cuts(solid):
        if far:
            return
        # The feet of the doors, the back one cut away for the wheel.
        groove(solid, rounded([(0.62, BELT), (0.62, 0.64, 0.05), (-0.23, 0.64, 0.05), (-0.23, BELT)], 2, False), FLANK, FLANK_ORIGIN, 0.013, 0.011)
        groove(solid, [(-0.29, BELT), (-0.29, 0.64), (-0.86, 0.64), (-0.96, 0.7), (-1.13, 1.02), (-1.13, BELT)], FLANK, FLANK_ORIGIN, 0.013, 0.011)
        # Four slanting vents ahead of the front door, and the plate pressed in over the back wheel.
        for k in range(4):
            y, z = 0.7 + k * 0.058, 0.93 - k * 0.03
            window(solid, [(y, z), (y + 0.034, z - 0.02), (y + 0.034, z + 0.13), (y, z + 0.15)], FLANK, FLANK_ORIGIN, 0.03, steps=1, colour=BLACK)
        # The tailboard, with its middle pressed in.
        back, origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        groove(solid, [(-0.74, BELT), (-0.74, 0.86), (0.74, 0.86), (0.74, BELT)], back, origin, 0.014, 0.012, both=False)
        window(solid, oblong((0, 1.09), (1.16, 0.27), 0.03), back, origin, 0.018, both=False, steps=1, colour=DRAB)

    profile = [
        (0.98, 1.24), (1.12, 0.88), (0.94, SILL), (-1.0, SILL), (-1.21, 0.84), (-1.3, 1.02), (-1.4, 1.1),
        (-1.92, 1.1), (-2.04, 1.03), (-2.15, 0.82), (-2.17, 0.71), (TAIL + 0.03, 0.75), (TAIL, 0.8), (TAIL, BELT - 0.02), (0.72, BELT - 0.02),
    ]
    return panel(profile, HALF, DRAB, far, edge=0, corners=[(tail_corner, 0.05, 2), (sharp, 0.012, 1)], cuts=cuts, pitch=0)


def tail_corner(e):
    return all(abs(v.co.x) > CABIN_HALF - 1e-3 and v.co.y < TAIL + 0.04 for v in e.verts)


def cabin_solid(far):
    def cuts(solid):
        for outline in WINDOWS:
            window(solid, outline, CABIN_FLANK, CABIN_ORIGIN, 0.03, steps=2, far=far)
        window(solid, HALF_SCREEN, SCREEN, SCREEN_ORIGIN, 0.03, steps=2, far=far)
        if far:
            return
        for path in ([(0.62, BELT - 0.03), (0.62, 1.48), (0.53, 1.76), (-0.23, 1.76), (-0.23, BELT - 0.03)], [(-0.29, BELT - 0.03), (-0.29, 1.76), (-1.04, 1.76), (-1.13, 1.5), (-1.13, BELT - 0.03)]):
            groove(solid, path, CABIN_FLANK, CABIN_ORIGIN, 0.013, 0.011)
        # The seam where the hatch in the slant is hinged, and down both its edges.
        slant, origin, length = raked_plane((-2.27, 1.45), (-1.08, ROOF), -1)
        groove(solid, [(-0.62, 0.04), (-0.62, length - 0.05), (0.62, length - 0.05), (0.62, 0.04)], slant, origin, 0.013, 0.011, both=False)

    def edges(e):
        """The edges along the roof and down the windscreen's posts."""
        return all(abs(v.co.x) > CABIN_HALF - 1e-4 for v in e.verts) and middle(e).z > BELT + 0.1

    return panel(
        [(0.7, BELT - 0.03), SCREEN_FOOT, SCREEN_TOP, (0.43, ROOF), (-1.08, ROOF), (-2.27, 1.45), (TAIL + 0.012, 1.34), (TAIL + 0.012, BELT - 0.03)],
        CABIN_HALF,
        DRAB,
        far,
        edge=0,
        corners=[(edges, 0.055, 2), (tail_corner, 0.05, 2), (sharp, 0.012, 1)],
        cuts=cuts,
        pitch=0,
        **CABIN_SHAPE,
    )


def bonnet(m):
    """The bonnet and the wings: the wings lower and wider, notched over the wheels, and the ridge
    of the bonnet between them, which ends in the face."""
    far = m.far
    wings = [
        (2.17, 0.85), (2.17, 1.06), (2.1, 1.12), (1.25, 1.22), (0.76, 1.29), (0.76, 1.23), (1.1, 0.9), (1.13, 0.89),
        (1.26, 1.05), (1.42, 1.1), (1.88, 1.09), (2.01, 1.02), (2.08, 0.88),
    ]

    def corner(e):
        return all(abs(v.co.x) > HALF - 1e-4 and v.co.y > 2.09 for v in e.verts) and abs(e.verts[0].co.y - e.verts[1].co.y) < 0.08

    def crest(e):
        return all(abs(v.co.x) > HALF - 1e-4 and v.co.z > 1.05 for v in e.verts) and middle(e).z > 1.11 and middle(e).y < 2.09

    m.add(
        'painted',
        panel(wings, HALF, DRAB, far, edge=0, corners=[(corner, 0.09, 1), (crest, 0.04, 1), (sharp, 0.01, 1)], pitch=0, plan=line((1.2, HALF), (2.17, HALF - 0.05)), slices={1: [1.2]}),
        44,
    )

    wide = 0.66 / 0.52

    def cuts(solid):
        for k in range(-3, 4):
            window(solid, oblong((k * 0.077 * wide, 0.15), (0.046 * wide, 0.215), 0.02), FACE, FACE_ORIGIN, 0.05, both=False, steps=1, far=far, colour=BLACK)
        top, origin, length = raked_plane((2.16, 1.18), (0.74, 1.375), 1)
        if not far:
            for k in range(8):
                window(solid, oblong((0, 0.42 + k * 0.077), (0.62, 0.042)), top, origin, 0.03, both=False, steps=1, colour=BLACK)

    def shoulder(e):
        return all(abs(v.co.x) > 0.66 - 1e-4 and v.co.z > 1.11 for v in e.verts)

    m.add(
        'painted',
        panel([FACE_FOOT, FACE_TOP, (2.16, 1.18), (0.74, 1.375), (0.74, FACE_FOOT[1])], 0.66, DRAB, far, edge=0, corners=[(shoulder, 0.09, 1), (sharp, 0.012, 1)], cuts=cuts, pitch=0, plan=line((0.74, 0.66), (FACE_TOP[0], 0.52))),
        44,
    )
    # The lamps in the face, the amber ones on the wings beside it, and those round their corners.
    n = 8 if far else 14
    at = FACE_ORIGIN + FACE[1] * 0.155
    for x in (-0.4, 0.4):
        if not far:
            m.add('trim', move(lathe([(0, -0.02), (0.108, -0.02), (0.108, 0.012), (0.094, 0.018), (0.09, 0.006), (0, 0.006)], n, SHADOW, axis=1), (x, at.y, at.z)), 50)
        m.add('lamp.head', move(lathe([(0, 0.0), (0.09, 0.0), (0.085, 0.018), (0.045, 0.032), (0, 0.035)], n, WARM, axis=1), (x, at.y, at.z)), 60)
    if not far:
        for x in (-0.79, 0.79):
            m.add('painted', move(lathe([(0, -0.06), (0.09, -0.06), (0.088, 0.03), (0.075, 0.04), (0, 0.04)], 10, DRAB, axis=1), (x, 2.15, 1.0)), 50)
            m.add('trim', move(lathe([(0, 0.02), (0.068, 0.02), (0.062, 0.06), (0, 0.07)], 10, AMBER, axis=1), (x, 2.15, 1.0)), 60)
        m.add('trim', mirrored(box((0.03, 0.1, 0.045), (1.026, 2.03, 1.065), AMBER)))
        # The loops it is lifted by, and the rubber catch on each side.
        for x in (-0.44, 0.44):
            m.add('trim', pipe([(x, 0.98, 1.31), (x, 0.98, 1.41), (x, 1.12, 1.4), (x, 1.12, 1.29)], 0.012, SHADOW, 5), 60)
        m.add('trim', mirrored(bar((HALF - 0.004, 1.0, 1.06), (HALF - 0.012, 0.92, 1.24), 0.035, 0.03, SHADOW, up=(1, 0, 0))))


def build(m):
    far = m.far
    m.add('painted', hull_solid(far))
    m.add('painted', cabin_solid(far))
    bonnet(m)
    if not far:
        for outline, frame, origin in [(o, CABIN_FLANK, CABIN_ORIGIN) for o in WINDOWS] + [(HALF_SCREEN, SCREEN, SCREEN_ORIGIN)]:
            sheet = prism(rounded(grown(outline, -0.018), 1), -0.05, -0.022, GLASS, frame, origin)
            m.add('glass', rides(mirrored(sheet), CABIN_HALF, **CABIN_SHAPE))
        # Wipers hung from over the windscreen.
        for x in (-0.62, 0.32):
            head, tip = ((SCREEN_ORIGIN + SCREEN[0] * a + SCREEN[1] * b + SCREEN[2] * c) for a, b, c in ((x + 0.25, SCREEN_LENGTH - 0.04, 0.02), (x, 0.2, -0.004)))
            m.add('trim', bar(tuple(head), tuple(tip), 0.02, 0.016, SHADOW, up=tuple(SCREEN[2])))

    # Between the wheels: the frame, the shafts out to the hubs, the springs over the front ones.
    m.add('trim', prism([(2.12, 0.62), (1.95, 0.46), (-1.95, 0.46), (-2.2, 0.64), (-2.2, 1.13), (0.9, 1.13), (2.1, 1.05)], -0.52, 0.52, CHASSIS))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.8, tube=0.05, diff=0.13, offset=0.0)
        if not far:
            m.add('trim', mirrored(bar((0.45, y - 0.12, 0.5), (0.8, y - 0.04, 0.4), 0.3, 0.05, CHASSIS)))
    if not far:
        m.add('trim', mirrored(pipe([(0.63, FRONT_AXLE, 0.5), (0.6, FRONT_AXLE, 1.0)], 0.07, STEEL, 8)), 60)

    # The bumpers: a narrow square channel ahead with its shackles, another behind with hooks.
    m.add('trim', box((1.04, 0.12, 0.2), (0, 2.23, 0.68), SHADOW))
    m.add('trim', box((1.3, 0.1, 0.12), (0, TAIL + 0.03, 0.67), SHADOW))
    if not far:
        for x in (-0.44, 0.44):
            m.add('trim', pipe([(x - 0.035, 2.28, 0.7), (x - 0.045, 2.36, 0.63), (x, 2.38, 0.58), (x + 0.045, 2.36, 0.63), (x + 0.035, 2.28, 0.7)], 0.014, STEEL, 5), 60)
            m.add('trim', pipe([(x, TAIL + 0.0, 0.69), (x, TAIL - 0.09, 0.69), (x, TAIL - 0.12, 0.63), (x, TAIL - 0.07, 0.6)], 0.02, STEEL, 5), 60)

    # The back: round lamps on both sides of the tailboard, and one round each corner.
    back = [(0, 0), (0.052, 0), (0.048, 0.018), (0, 0.024)]
    for x, z, name, colour in ((0.9, 1.06, 'lamp.tail', RED), (0.9, 0.92, 'lamp.reverse', WHITE)):
        m.add(name, mirrored(move(turn(lathe(back, 6 if far else 12, colour, axis=1), 'Z', 180), (x, TAIL + 0.004, z))), 60)
    if not far:
        m.add('trim', mirrored(move(lathe(back, 10, '#8f2a20', axis=0), (HALF - 0.004, TAIL + 0.14, 1.0))), 60)
        m.add('trim', mirrored(box((0.012, 0.09, 0.05), (HALF + 0.002, TAIL + 0.16, 0.87), '#8f2a20')))
        # The catches of the tailboard and of the hatch.
        m.add('trim', mirrored(box((0.05, 0.03, 0.12), (0.79, TAIL - 0.01, 1.2), SHADOW)))
        m.add('trim', box((0.16, 0.05, 0.05), (0, -2.24, 1.475), SHADOW))
        # Hinges and handles of the doors.
        for y in (0.62, -0.26):
            for z in (0.78, 1.2):
                m.add('painted', mirrored(box((0.028, 0.09, 0.07), (HALF + 0.006, y, z), DRAB)))
        for y in (-0.12, -1.0):
            m.add('trim', mirrored(box((0.014, 0.08, 0.1), (HALF + 0.003, y, 1.08), SHADOW)))

    # The tall intake with its cap by the right-hand post, the big square mirrors, the aerial.
    n = 8 if far else 12
    m.add('painted', move(lathe([(0, 0), (0.062, 0), (0.062, 0.4), (0.082, 0.42), (0.082, 0.62), (0.11, 0.625), (0.108, 0.66), (0.06, 0.69), (0, 0.69)], n, DRAB, axis=2), (0.88, 0.84, 1.24)), 45)
    if not far:
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 1.05, 0.62, 1.4), (sign * 1.27, 0.68, 1.4), (sign * 1.27, 0.68, 1.7), (sign * 0.99, 0.56, 1.73)], 0.012, SHADOW, 5), 60)
    m.add('painted', mirrored(box((0.2, 0.06, 0.27), (1.21, 0.685, 1.55), DRAB) if far else soften(box((0.2, 0.06, 0.27), (1.21, 0.685, 1.55), DRAB), 0.02, 1)))
    if not far:
        m.add('trim', mirrored(box((0.165, 0.012, 0.23), (1.21, 0.653, 1.55), SILVERED)))
        # The round hatch in the roof, shut.
        m.add('painted', move(lathe([(0, 0), (0.42, 0), (0.42, 0.035), (0.39, 0.05), (0, 0.05)], 16, DRAB, axis=2), (0, -0.35, ROOF - 0.006)), 40)
    aerial(m, (-1.0, TAIL + 0.3, BELT), 1.5, 6)

    # The wheels: a flat dish with a ring of bolts, and the geared hub standing out of it.
    solid = wheel(RADIUS, TYRE, RIM, dict(lugs=12, depth=0.03, land=0.62, shoulder=0.05, bulge=False), dict(style='steel', colour=HUB, windows=5, dish=0.075, hub=0.1, slot=0.2, sunk=0.012), plain=far)
    if not far:
        join(solid, bolted(0.1, TYRE / 2 - 0.02, 0.05, HUB, 6, BOLT, 10))
    stand_pair(m, 'f', FRONT_AXLE, TRACK, RADIUS, solid)
    stand_pair(m, 'r', REAR_AXLE, TRACK, RADIUS, solid, like='f')

    m.point('plate.front', (0, 2.292, 0.68))
    m.point('plate.rear', (0, TAIL - 0.021, 0.67), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.06, 0.58), (0, 0, 180))
    m.point('lamp.beam', (0, 2.29, 0.98))
    m.point('seat', (-0.55, 0.0, 1.1))


make('traffic', build, __file__, paintable=False)
