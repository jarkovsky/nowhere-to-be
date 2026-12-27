# The expedition truck: a high four-wheel-drive on portal axles with a short sloping bonnet, slots
# across its nose, square lamps in the bumper, round flares and a tall square cab, and a living box
# behind it with its corners in the truck's own paint, the spare wheel and a ladder on its back.
# Blender -b --factory-startup -P models/expedition.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403
from kit.vehicle.upright import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#f0ead8'
HULL = '#dcd3bb'
RUBBERY = '#1e2123'
GLASS = '#16232a'
HUB = '#cfcbbd'
TANK = '#4a5054'
CANVAS = '#8a6446'
DARKEST = '#17191b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.61, -1.61, 0.94
RADIUS, TYRE, RIM = 0.66, 0.42, 0.33
TYRES = dict(lugs=12, depth=0.035, land=0.6, shoulder=0.07)
RIMS = dict(style='steel', colour=HUB, windows=8, dish=0.1, hub=0.13, slot=0.32, sunk=0.03)

# The cab: half its width, the heights of its sill, its belt and its roof, its back, the foot and
# the head of its windscreen.
CAB_HALF, CAB_BACK = 1.0, 0.5
SILL, BELT, ROOF = 1.2, 1.94, 2.7
SCREEN_FOOT, SCREEN_TOP = (1.9, 1.9), (1.71, ROOF - 0.015)
CAB_SHAPE = dict(lean=line((BELT, 0.0), (ROOF, 0.11)))

# The nose: its face leans ahead to the bonnet's edge, and the bonnet climbs to the screen.
FACE_FOOT, FACE_TOP, EDGE = (2.57, 1.14), (2.65, 1.56), (2.56, 1.67)
NOSE_BACK, NOSE_HALF = 1.74, 0.84
NOSE_SHAPE = dict(plan=line((NOSE_BACK, CAB_HALF), (FACE_TOP[0], NOSE_HALF)))
ARCH = dict(half=0.74, rise=0.8, power=2.15)

# The living box, its back drawn in at the foot.
BOX_FRONT, BOX_BACK, BOX_FLOOR, BOX_TOP, BOX_HALF = 0.4, -2.95, 1.5, 3.42, 1.09
BOX = [(BOX_FRONT, BOX_FLOOR), (BOX_FRONT, BOX_TOP), (BOX_BACK, BOX_TOP), (BOX_BACK, 1.92), (BOX_BACK + 0.42, BOX_FLOOR)]


FLANK, FLANK_ORIGIN = side_plane(CAB_HALF, 0, 0)
SCREEN, SCREEN_ORIGIN, SCREEN_LENGTH = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
DOOR_WINDOW = [(1.7, 1.985, 0.05), (1.565, 2.585, 0.06), (0.795, 2.585, 0.05), (0.795, 1.985, 0.05)]
WINDSCREEN = [(-0.9, 0.035, 0.09), (0.9, 0.035, 0.09), (0.88, SCREEN_LENGTH - 0.06, 0.09), (-0.88, SCREEN_LENGTH - 0.06, 0.09)]


def cab_solid(far):
    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.42, far=far, **ARCH)
        # The door's window and the windscreen, in black rubber.
        window(solid, DOOR_WINDOW, FLANK, FLANK_ORIGIN, 0.03, steps=2, far=far)
        window(solid, WINDSCREEN, SCREEN, SCREEN_ORIGIN, 0.03, both=False, steps=3, far=far)
        if not far:
            # The door: up its back edge, over its window and down ahead of it to the arch.
            groove(solid, [(0.98, SILL + 0.045), (0.71, SILL + 0.045), (0.71, 2.63), (1.6, 2.63), (1.755, 1.95), (1.755, 1.4)], FLANK, FLANK_ORIGIN, 0.013, 0.01)

    return panel(
        [(NOSE_BACK + 0.02, SILL), (1.86, 1.8), SCREEN_FOOT, (*SCREEN_TOP, 0.07), (CAB_BACK, ROOF, 0.06), (CAB_BACK, SILL)],
        CAB_HALF,
        PAINT,
        far,
        edge=0,
        corners=[(lambda e: all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.z > SILL + 0.01 for v in e.verts) and middle(e).z > 1.7, 0.05, 2), (sharp, 0.012, 1)],
        cuts=cuts,
        slices={0: [-0.5, 0.0, 0.5]},
        pitch=0,
        crown=lambda y: 0.02,
        span=(BELT, ROOF),
        **CAB_SHAPE,
    )


def nose(m):
    """The bonnet with its bevelled shoulders and the slotted face, cut round the front wheels."""
    far = m.far
    face, face_origin, _ = raked_plane(FACE_FOOT, FACE_TOP, 1)
    wide = CAB_HALF / NOSE_HALF

    def cuts(solid):
        arches([solid], [(FRONT_AXLE, RADIUS)], inner=0.42, far=far, **ARCH)
        if far:
            window(solid, oblong((0, 0.22), (1.42 * wide, 0.3)), face, face_origin, 0.01, both=False, steps=1, colour='#6d7072')
            return
        # Seven slots across the face, let into the paint, in a shallow surround.
        window(solid, oblong((0, 0.215), (1.45 * wide, 0.355), 0.03), face, face_origin, 0.012, both=False, steps=2, colour=PAINT)
        for k in range(6):
            window(solid, oblong((0, 0.075 + k * 0.056), (1.36 * wide, 0.027)), face, face_origin, 0.05, both=False, steps=1, colour=DARKEST)
        bevel, bevel_origin, _ = raked_plane(FACE_TOP, EDGE, 1)
        for x in (-0.42, 0.42):
            for k in (0.045, 0.1):
                window(solid, oblong((x * wide, k), (0.3 * wide, 0.024)), bevel, bevel_origin, 0.03, both=False, steps=1, colour=DARKEST)
        top, top_origin, top_length = raked_plane(EDGE, (1.9, 1.9), 1)
        groove(solid, [(-0.72, top_length - 0.02), (-0.72 * wide, 0.02), (0.72 * wide, 0.02), (0.72, top_length - 0.02)], top, top_origin, 0.012, 0.01, both=False)

    def shoulder(e):
        return all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.z > 1.6 for v in e.verts)

    def corner(e):
        return all(abs(v.co.x) > CAB_HALF - 1e-4 and v.co.y > 2.5 for v in e.verts)

    m.add(
        'painted',
        panel([FACE_FOOT, FACE_TOP, EDGE, (1.9, 1.9), (NOSE_BACK, 1.9), (NOSE_BACK, FACE_FOOT[1])], CAB_HALF, PAINT, far, edge=0, corners=[(shoulder, 0.1, 1), (corner, 0.07, 1), (sharp, 0.012, 1)], cuts=cuts, pitch=0, **NOSE_SHAPE),
    )
    if not far:
        # The indicators wrapped round the corners, and the catch in the middle of the bonnet's edge.
        side = rides(laid([(2.32, 1.4), (2.52, 1.4), (2.52, 1.52), (2.32, 1.52)], SIDE, (CAB_HALF, 0, 0), 0.012, AMBER), CAB_HALF, **NOSE_SHAPE)
        m.add('trim', mirrored(side), casts=False)
        m.add('trim', box((0.16, 0.05, 0.03), (0, 2.6, 1.645), DARK))
        m.add('trim', box((0.16, 0.03, 0.03), (0, 1.95, 1.905), DARK))


def bumper_front(m):
    """The square bumper with a lamp let into each end, and the winch's block in its middle."""
    far = m.far
    y, z = 2.53, 0.97
    m.add('trim', prism([(-1.12, y - 0.12), (1.12, y - 0.12), (1.12, y + 0.17), (1.04, y + 0.25), (-1.04, y + 0.25), (-1.12, y + 0.17)], z - 0.15, z + 0.14, DARK, ABOVE))
    if not far:
        m.add('trim', box((0.78, 0.05, 0.24), (0, y + 0.275, z), STEEL))
        m.add('trim', mirrored(box((0.31, 0.02, 0.22), (0.83, y + 0.258, z), STEEL)))
        m.add('lamp.head', mirrored(soften(box((0.25, 0.03, 0.165), (0.83, y + 0.27, z), '#fff6dc'), 0.012, 1)))
        m.add('trim', mirrored(box((0.06, 0.12, 0.07), (0.52, y + 0.3, z - 0.02), STEEL)))
        m.add('trim', mirrored(box((0.09, 0.5, 0.12), (0.36, 2.3, z), CHASSIS)))
    else:
        m.add('lamp.head', mirrored(box((0.25, 0.03, 0.165), (0.83, y + 0.27, z), '#fff6dc')))


def living_box(m):
    """The box: its walls with their windows and door, and the edging along all its corners."""
    far = m.far

    def cuts(solid):
        for sign, places in ((-1, ((-0.65, 0.8), (-2.1, 0.8))), (1, ((-1.45, 0.62), (-2.35, 0.62)))):
            for y, long in places:
                if not far:
                    window(solid, oblong((y, 2.72), (long + 0.09, 0.53), 0.06), side(sign), (sign * BOX_HALF, 0, 0), 0.008, both=False, steps=2, colour=RUBBERY)
                window(solid, oblong((y, 2.72), (long, 0.44), 0.04), side(sign), (sign * BOX_HALF, 0, 0), 0.028, both=False, steps=1, far=far)
        let_in(m, 'trim', solid, oblong((-0.5, 2.36), (0.68, 1.56), 0.06), side(1), (BOX_HALF, 0, 0), HULL)

    solid = panel(BOX, BOX_HALF, CREAM, far, edge=0, cuts=cuts, pitch=0, slices={} if far else {1: [BOX_BACK + 0.09, BOX_FRONT - 0.09], 2: [BOX_FLOOR + 0.09, BOX_TOP - 0.09]})
    m.add('trim', solid)
    if not far:
        m.add('glass', box((BOX_HALF * 2 - 0.034, 2.62, 0.6), (0, -1.5, 2.7), GLASS))
    # The edging: a frame round each side wall, standing a little over its edges, and bars across the
    # ends. Far off it stops just short of the edges, where it would shade the walls at the ends.
    over = -0.01 if far else 0.014
    corners = []
    for sign in (1, -1):
        corners.append(framed(grown(BOX, over), side(sign), (sign * BOX_HALF, 0, 0), 0.075 + over, -0.02, 0.008, PAINT))
    m.add('painted', join(*corners), 60)
    if not far:
        ends = [box((0.09, 0.03, BOX_TOP - BOX_FLOOR + 0.012), (sign * (BOX_HALF - 0.04), BOX_FRONT - 0.005, (BOX_TOP + BOX_FLOOR) / 2), PAINT) for sign in (1, -1)]
        ends += [box((0.09, 0.03, BOX_TOP - 1.92 + 0.012), (sign * (BOX_HALF - 0.04), BOX_BACK + 0.005, (BOX_TOP + 1.92) / 2), PAINT) for sign in (1, -1)]
        ends += [box((BOX_HALF * 2 - 0.16, 0.03, 0.08), (0, y, BOX_TOP - 0.034), PAINT) for y in (BOX_FRONT - 0.004, BOX_BACK + 0.004)]
        m.add('painted', join(*ends), 60)


def build(m):
    far = m.far
    # The frame, the axles on their portals, and what hangs between the rails.
    rails(m, 2.5, BOX_BACK + 0.35, 0.36, 0.98, 1.2, 0.12, cross=(-0.9, -2.3))
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS + 0.16, 0.76, offset=0.22, portal=0.16)
    if not far:
        m.add('trim', box((0.74, 1.3, 0.5), (0, 1.6, 1.2), CHASSIS))
        m.add('trim', pipe([(0.22, 1.0, 0.95), (0.22, REAR_AXLE + 0.2, RADIUS + 0.16)], 0.05, STEEL, 6), 70)
        m.add('trim', mirrored(pipe([(0.42, FRONT_AXLE, RADIUS + 0.2), (0.42, FRONT_AXLE, 1.2)], 0.06, STEEL, 6)), 70)

    m.add('painted', cab_solid(far))
    if not far:
        for outline, frame, origin, both, steps in ((DOOR_WINDOW, FLANK, FLANK_ORIGIN, True, 2), (WINDSCREEN, SCREEN, SCREEN_ORIGIN, False, 3)):
            m.add('glass', rides(pane(grown(outline, -0.022), frame, origin, GLASS, 0.02, both, steps, margin=0, deep=0.08), CAB_HALF, **CAB_SHAPE))
        # The post that parts the door's window.
        m.add('trim', mirrored(bar((CAB_HALF - 0.012, 1.37, 1.985), (CAB_HALF - 0.095, 1.355, 2.585), 0.03, 0.03, RUBBERY, up=(1, 0, 0))))
    nose(m)
    bumper_front(m)
    m.add('painted', mirrored(flare(FRONT_AXLE, RADIUS, colour=PAINT, feet=(0.9, 0.74), far=far, thick=0.075, inside=0.86, outside=1.16, edge=0.022, steps=9, droop=(0.02, 0.1), **ARCH)), 50)
    mud_flap(m, (1.0, FRONT_AXLE - 0.775, 0.95), (0.3, 0.42))

    # The intake up the right-hand post with its mushroom, the mirrors on their arms, the handles.
    if not far:
        base = prism([(1.76, 1.5), (2.1, 1.52), (2.12, 1.68), (1.98, 1.74), (1.92, 1.92), (1.8, 1.92)], 0.96, 1.06, DARK)
        m.add('trim', soften(base, 0.02, 1))
        m.add('trim', pipe([(1.03, 1.86, 1.86), (1.0, 1.8, 2.2), (0.95, 1.73, ROOF - 0.03), (0.95, 1.73, ROOF + 0.12)], 0.055, DARK, 8), 60)
        m.add('trim', move(lathe([(0, 0), (0.05, 0), (0.12, 0.02), (0.12, 0.05), (0.07, 0.09), (0, 0.1)], 10, DARK, axis=2), (0.95, 1.73, ROOF + 0.1)), 50)
        for sign in (-1, 1):
            m.add('trim', pipe([(sign * 0.98, 1.6, 1.9), (sign * 1.2, 1.62, 2.02), (sign * 1.2, 1.62, 2.5), (sign * 0.94, 1.6, 2.6)], 0.016, DARK, 5), 60)
        for z, h in ((2.36, 0.36), (2.06, 0.17)):
            m.add('trim', mirrored(soften(box((0.2, 0.08, h), (1.26, 1.6, z), DARK), 0.02, 1)))
            m.add('trim', mirrored(box((0.17, 0.012, h - 0.04), (1.26, 1.556, z), SILVERED)))
        # A step under each door, a side lamp on each flank.
        m.add('trim', mirrored(box((0.3, 0.36, 0.04), (0.98, 0.66, 0.7), DARK)))
        m.add('trim', mirrored(box((0.018, 0.1, 0.05), (CAB_HALF - 0.012, 1.86, 1.42), AMBER)))
    handle(m, (CAB_HALF + 0.01, 0.82, 1.74), 0.13)
    wipers(m, SCREEN, SCREEN_ORIGIN, 0.86)

    # A bar of four lamps over the windscreen.
    m.add('trim', box((1.42, 0.06, 0.05), (0, 1.5, ROOF + 0.1), DARK))
    if not far:
        m.add('trim', mirrored(box((0.05, 0.044, 0.1), (0.6, 1.5, ROOF + 0.05), DARK)))
        for x in (0.19, 0.55):
            m.add('trim', mirrored(box((0.25, 0.08, 0.15), (x, 1.51, ROOF + 0.19), DARK)))
            m.add('lamp.head', mirrored(box((0.21, 0.02, 0.11), (x, 1.555, ROOF + 0.19), WARM)))

    # Between the wheels: the fuel tank in its straps and the air tank on the right, a chest on the left.
    chest = box((0.42, 0.98, 0.44), (0.82, -0.32, 1.02), TANK)
    m.add('trim', mirrored(chest if far else soften(chest, 0.04, 2)))
    if not far:
        for y in (-0.62, -0.3, 0.02):
            m.add('trim', mirrored(soften(box((0.436, 0.05, 0.456), (0.82, y, 1.02), DARK), 0.042, 1)))
        tank(m, (0.84, 0.36, 0.98), 0.34, 0.15, TANK)
        tank(m, (-0.84, 0.36, 0.98), 0.34, 0.15, TANK)

    # The living box on its bearers, the wings and the flaps under it.
    m.add('trim', mirrored(box((0.16, BOX_FRONT - BOX_BACK - 0.6, 0.3), (0.42, (BOX_FRONT + BOX_BACK) / 2 + 0.2, BOX_FLOOR - 0.15), CHASSIS)))
    living_box(m)
    wing(m, 'painted', [(REAR_AXLE + 0.86, 1.02), (REAR_AXLE + 0.62, 1.42, 0.06), (REAR_AXLE - 0.6, 1.42, 0.06), (REAR_AXLE - 0.82, 1.12)], 0.72, 1.14, PAINT, lip=0.05)
    mud_flap(m, (0.94, REAR_AXLE - 0.83, 1.12), (0.42, 0.52))
    if not far:
        # A hatch in the roof, the awning in its case, and the marker lamps at the top corners.
        m.add('trim', box((0.64, 0.64, 0.07), (0, -0.1, BOX_TOP + 0.03), HULL))
        m.add('glass', box((0.42, 0.42, 0.02), (0, -0.1, BOX_TOP + 0.068), GLASS))
        m.add('trim', soften(box((0.13, 2.5, 0.15), (BOX_HALF + 0.065, -1.35, BOX_TOP - 0.13), '#d6d8d4'), 0.04, 1))
        m.add('trim', box((0.035, 0.05, 0.16), (BOX_HALF + 0.02, -0.76, 2.3), DARK))
        m.add('trim', mirrored(box((0.16, 0.03, 0.06), (0.9, BOX_FRONT + 0.012, BOX_TOP - 0.16), AMBER)))
        m.add('trim', mirrored(box((0.16, 0.03, 0.06), (0.9, BOX_BACK - 0.012, BOX_TOP - 0.16), '#b8452f')))
        # The steps folded under the door.
        m.add('trim', join(box((0.26, 0.6, 0.04), (0.99, -0.5, 1.36), DARK), box((0.22, 0.56, 0.04), (0.99, -0.5, 1.28), DARK)), SOFT)
    sand_ladder(m, (-BOX_HALF, -1.4, 2.08), 1.7, -1, height=0.34, slots=3)

    # The back: the spare on its bracket, a ladder to the roof, and the lamps on their beam.
    fit_spare(m, (-0.28, BOX_BACK - 0.06 - TYRE / 2, 2.44), RADIUS, TYRE, RIM, TYRES, RIMS)
    if not far:
        m.add('trim', move(lathe([(0, 0.02), (0.13, 0.02), (0.13, -0.3), (0, -0.3)], 8, DARK, axis=1), (-0.28, BOX_BACK, 2.44)))
    ladder(m, (0.74, BOX_BACK, 1.98), 1.6, 0.38, rungs=5)
    tail = BOX_BACK + 0.02
    m.add('trim', box((2.12, 0.14, 0.2), (0, tail + 0.07, 1.06), DARK))
    m.add('trim', mirrored(box((0.1, 0.6, 0.14), (0.36, tail + 0.35, 1.06), CHASSIS)))
    square_lamp(m, 'lamp.tail', (0.9, tail, 1.06), (0.2, 0.12), -1)
    square_lamp(m, 'lamp.reverse', (0.66, tail, 1.06), (0.13, 0.12), -1, lens=WHITE)

    # The rack on the box, where the roof tent goes, and what rides there when it is not up.
    rack(m, -0.78, -2.72, 0.86, BOX_TOP + 0.12, BOX_TOP + 0.02, rail=0.1, bars=4)
    for x in (-0.45, 0, 0.45):
        can(m, 'cargo', (x, -1.3, BOX_TOP + 0.135))
    if not far:
        roll = lathe([(0, -0.65), (0.11, -0.65), (0.13, -0.5), (0.13, 0.5), (0.11, 0.65), (0, 0.65)], 6, CANVAS, axis=0)
        for x in (-0.36, 0.36):
            join(roll, lathe([(0.135, x - 0.03), (0.14, x - 0.03), (0.14, x + 0.03), (0.135, x + 0.03)], 6, '#e9e2cf', axis=0))
        m.add('cargo', move(roll, (0, -2.3, BOX_TOP + 0.26)), 60)
        # The slats it lies on, from one of the rack's bars to the next.
        m.add('trim', mirrored(box((0.07, 0.6, 0.02), (0.36, -2.29, BOX_TOP + 0.111), DARK)), SOFT)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, 2.832, 0.97))
    m.point('plate.rear', (0, tail - 0.001, 1.06), (0, 0, 180))
    m.point('hitch', (0, tail - 0.08, 0.9), (0, 0, 180))
    m.point('winch', (0, 2.86, 0.86))
    m.point('lamp.beam', (0, 2.83, 0.97))
    m.point('seat', (-0.45, 1.05, 2.12))
    m.point('rack', (0, -1.75, BOX_TOP + 0.14))
    m.point('flag', (0.8, -2.62, BOX_TOP + 0.14))
    m.point('teddy', (-0.45, 1.0, ROOF + 0.02))


make('garage', build, __file__)
