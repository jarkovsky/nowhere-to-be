# The tractor: a farm tractor of middling size with two driven wheels, a long bonnet over the
# engine, small ribbed wheels in front, tall lugged ones behind and a glass cab over them.
# Blender -b --factory-startup -P models/tractor.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import *  # noqa: E402,F403

PAINT = '#ffffff'
FRAME = '#3a3f3a'
IRON = '#2f3430'
CAST = '#555d56'
CREAM = '#ece3ca'
GLASS = '#16232a'
MESH = '#1b1d1f'
PALE = '#fff3ce'
BEACON = '#e8a02c'

# The wheels: where the axles are, and each pair's distance out, radius, width and rim.
FRONT_AXLE, REAR_AXLE = 1.2, -1.2
STEERED = dict(x=0.72, radius=0.46, width=0.26, rim=0.225)
DRIVEN = dict(x=0.98, radius=0.86, width=0.52, rim=0.45)

# The bonnet: its nose, where it meets the cab, half its width, its foot and its top at each end.
NOSE, COWL, BONNET_HALF = 1.66, -0.36, 0.45
BONNET_FOOT, BONNET_FRONT, BONNET_BACK = 1.04, 1.76, 1.88

# The cab: half the width of its glass, the foot and top of its screen and of its back, its roof.
CAB_HALF, CAB_FOOT, CAB_TOP = 0.76, 1.5, 2.76
SCREEN_FOOT, SCREEN_TOP = (-0.38, CAB_FOOT), (-0.5, CAB_TOP)
BACK_FOOT, BACK_TOP = (-1.98, CAB_FOOT), (-1.94, CAB_TOP)
ROOF = 2.87

# The mudguards over the back wheels, from their feet ahead of the wheels to the lamps behind.
GUARD = [(-0.27, 1.08), (-0.66, 1.8, 0.16), (-0.98, 1.87, 0.3), (-1.72, 1.87, 0.16), (-2.16, 1.5, 0.12), (-2.16, 1.02)]
GUARD_IN, GUARD_OUT = 0.66, 1.27


def at_nose(edge):
    """The edges round the bonnet's side at its nose, which are its corners seen from above."""
    return all(abs(v.co.x) > BONNET_HALF - 1e-4 and v.co.y > NOSE - 0.09 for v in edge.verts)


def bonnet_cuts(solid):
    """The grille in the nose, the screens in the sides and the seam behind the nose."""
    window(solid, [(-0.35, 1.26, 0.04), (0.35, 1.26, 0.04), (0.35, 1.66, 0.04), (-0.35, 1.66, 0.04)], FRONT, (0, NOSE, 0), 0.05, both=False, colour=MESH)
    side, origin = side_plane(BONNET_HALF, 0, 0)
    window(solid, [(0.02, 1.16, 0.03), (1.32, 1.16, 0.03), (1.32, 1.46, 0.03), (0.02, 1.46, 0.03)], side, origin, 0.025, colour=MESH)
    groove(solid, [(1.44, BONNET_FOOT - 0.02), (1.44, 1.9)], side, origin)


def cab_solid(far, plain=False):
    def cuts(solid):
        side, origin = side_plane(CAB_HALF, 0, 0)
        screen, screen_origin, screen_length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        back, back_origin, back_length = raked_plane(BACK_FOOT, BACK_TOP, -1)
        # The door's glass, cut away at its foot where the mudguard rises, and the pane behind it.
        window(solid, [(-0.53, 1.7, 0.04), (-0.6, 2.66, 0.05), (-1.32, 2.66, 0.05), (-1.32, 1.97, 0.04), (-0.9, 1.97, 0.12)], side, origin)
        window(solid, [(-1.42, 1.97, 0.04), (-1.42, 2.66, 0.05), (-1.85, 2.66, 0.05), (-1.87, 1.97, 0.04)], side, origin)
        window(
            solid,
            [(-0.67, 0.13, 0.05), (0.67, 0.13, 0.05), (0.65, screen_length - 0.1, 0.05), (-0.65, screen_length - 0.1, 0.05)],
            screen,
            screen_origin,
            both=False,
        )
        window(solid, [(-0.65, 0.42, 0.05), (0.65, 0.42, 0.05), (0.63, back_length - 0.1, 0.05), (-0.63, back_length - 0.1, 0.05)], back, back_origin, both=False)
        # The door's edge up its two posts and over its glass.
        groove(solid, [(-0.455, 1.56), (-0.545, 2.71), (-1.37, 2.71), (-1.37, 1.9)], side, origin)

    return panel(
        [SCREEN_FOOT, SCREEN_TOP, BACK_TOP, BACK_FOOT],
        CAB_HALF,
        PAINT,
        far or plain,
        edge=0.02,
        corners=[(upright, 0.05, 3)],
        cuts=None if far or plain else cuts,
        pitch=0,
        lean=line((CAB_FOOT, 0.0), (CAB_TOP, 0.05)),
    )


def build(m):
    far = m.far

    # The bonnet, a little narrower and lower at its nose, and under it the engine, the casting
    # that carries the front axle, the gearbox and the back axle in its two trumpets.
    m.add(
        'painted',
        panel(
            [(NOSE, BONNET_FOOT), (NOSE, BONNET_FRONT, 0.07), (COWL, BONNET_BACK), (COWL, BONNET_FOOT)],
            BONNET_HALF,
            PAINT,
            far,
            edge=0.03,
            corners=[(at_nose, 0.07, 3)],
            cuts=None if far else bonnet_cuts,
            axes=(0, 1),
            pitch=0.5,
            plan=ease((0.9, BONNET_HALF), (NOSE, BONNET_HALF - 0.035)),
            crown=lambda y: 0.025,
        ),
    )
    engine = box((0.46, 1.42, 0.46), (0, 0.86, 0.94), CAST)
    m.add('trim', engine if far else soften(engine, 0.03, 2))
    m.add('trim', box((0.3, 1.2, 0.2), (0, 0.84, 0.66), IRON))
    if not far:
        # What is bolted to the engine's sides: the starter, a filter and the dynamo.
        m.add('trim', move(lathe([(0, 0), (0.07, 0), (0.07, 0.3), (0.045, 0.32), (0.045, 0.4), (0, 0.4)], 8, IRON, axis=1), (0.27, 0.22, 0.86)))
        m.add('trim', stack([(0, 0), (0.055, 0), (0.055, 0.17), (0, 0.17)], 8, CREAM, (0.27, 1.05, 0.76)))
        m.add('trim', move(lathe([(0, 0), (0.065, 0), (0.065, 0.16), (0, 0.16)], 8, IRON, axis=1), (-0.26, 1.28, 1.0)))
    support = box((0.6, 0.6, 0.52), (0, 1.33, 0.86), FRAME)
    gearbox = prism([(0.2, 0.6), (0.2, 1.1), (-1.7, 1.1), (-1.7, 0.66), (-0.9, 0.56)], -0.27, 0.27, FRAME)
    if not far:
        soften(support, 0.03, 2)
        soften(gearbox, 0.03, 2)
    m.add('trim', support)
    m.add('trim', gearbox)
    trumpets = [(0, -0.74), (0.11, -0.74), (0.13, -0.32), (0.21, -0.28), (0.21, 0.28), (0.13, 0.32), (0.11, 0.74), (0, 0.74)]
    m.add('trim', move(lathe(trumpets, 10, FRAME), (0, REAR_AXLE, DRIVEN['radius'])))

    # The front axle: a beam on a pivot under the nose, a king pin at each end and the rod between them.
    m.add('trim', box((1.14, 0.12, 0.1), (0, FRONT_AXLE, 0.5), IRON))
    m.add('trim', box((0.2, 0.22, 0.2), (0, FRONT_AXLE, 0.56), FRAME))
    if not far:
        m.add('trim', mirrored(stack([(0, 0), (0.05, 0), (0.05, 0.3), (0, 0.3)], 8, IRON, (0.57, FRONT_AXLE, 0.34))))
        m.add('trim', pipe([(-0.55, FRONT_AXLE - 0.16, 0.44), (0.55, FRONT_AXLE - 0.16, 0.44)], 0.02, IRON, 6))

    # The weights hung in a row on their carrier ahead of the nose.
    m.add('trim', box((0.56, 0.24, 0.42), (0, 1.72, 0.78), IRON))
    if far:
        m.add('trim', box((0.55, 0.22, 0.46), (0, 1.81, 0.89), CAST))
    else:
        for k in range(8):
            x = (k - 3.5) * 0.068
            slab = prism([(1.72, 0.66), (1.89, 0.66), (1.92, 0.71), (1.92, 1.07), (1.87, 1.12), (1.72, 1.12)], x - 0.027, x + 0.027, CAST)
            m.add('trim', soften(slab, 0.008, 1))
        m.add('trim', box((0.6, 0.05, 0.05), (0, 1.8, 1.1), IRON))

    # The cab: a frame of posts round its glass on a narrower foot between the mudguards.
    m.add('painted', cab_solid(far))
    if far:
        # From far off the glass is dark panes standing just proud of the cab.
        m.add('trim', prism([(-0.55, 1.75), (-0.6, 2.66), (-1.85, 2.66), (-1.86, 1.97), (-0.9, 1.97)], -0.752, 0.752, GLASS))
        m.add('trim', prism([(-0.391, 1.62), (-0.379, 1.62), (-0.478, 2.66), (-0.49, 2.66)], -0.64, 0.64, GLASS))
        m.add('trim', prism([(-1.974, 1.9), (-1.945, 2.66), (-1.957, 2.66), (-1.986, 1.9)], -0.62, 0.62, GLASS))
    else:
        m.add('glass', paint(shrink(cab_solid(far, plain=True), 0.018), GLASS))
    foot = box((GUARD_IN * 2, 1.62, 0.5), (0, -1.18, 1.27), PAINT)
    m.add('painted', foot if far else soften(foot, 0.03, 2))
    m.add('trim', box((GUARD_IN * 2 - 0.08, 1.54, 0.1), (0, -1.18, 1.0), FRAME))
    m.add(
        'painted',
        panel(
            [(-0.2, ROOF - 0.13), (-0.2, ROOF, 0.04), (-2.1, ROOF, 0.04), (-2.1, ROOF - 0.13)],
            0.84,
            PAINT,
            far,
            edge=0.03,
            corners=[(upright, 0.1, 3)],
            axes=(0, 1),
            pitch=0.45,
            crown=lambda y: 0.035,
        ),
    )

    # The mudguards, with the lamps on their backs.
    m.add('painted', mirrored(plate(GUARD, 0.045, GUARD_IN, GUARD_OUT, PAINT, far)))
    square_lamp(m, 'lamp.tail', (0.98, -2.182, 1.36), (0.2, 0.11), -1)
    square_lamp(m, 'lamp.reverse', (0.98, -2.182, 1.19), (0.13, 0.07), -1, lens=WHITE)

    # The face: bars across the grille, the head lamps in it, and a pale line along each side.
    if not far:
        m.add('trim', mirrored(box((0.012, 1.36, 0.055), (BONNET_HALF - 0.002, 0.7, 1.6), CREAM)), casts=False)
        for k in range(5):
            m.add('trim', box((0.68, 0.02, 0.022), (0, NOSE - 0.03, 1.3 + k * 0.08), METAL))
    round_lamp(m, 'lamp.head', (0.22, NOSE - 0.045, 1.46), 0.085)

    # A tank with the steps to the cab on each side, between the wheels.
    tank = box((0.4, 0.51, 0.4), (0.5, -0.1, 0.86), IRON)
    m.add('trim', mirrored(tank if far else soften(tank, 0.04, 2)))
    if not far:
        m.add('trim', mirrored(box((0.3, 0.28, 0.035), (0.84, -0.1, 0.7), IRON)))
        m.add('trim', mirrored(box((0.3, 0.28, 0.035), (0.86, -0.1, 0.4), IRON)))
        for y in (-0.225, 0.025):
            m.add('trim', mirrored(bar((0.7, y, 0.7), (0.72, y, 0.4), 0.03, 0.04, IRON, up=(0, 1, 0))))

    # The exhaust standing through the bonnet, and the air cleaner's bowl beside it.
    m.add('trim', stack([(0, 0), (0.075, 0), (0.075, 0.4), (0.04, 0.45), (0, 0.45)], 10, IRON, (0.28, 0.5, 1.84)), 60)
    if not far:
        m.add('trim', pipe([(0.28, 0.5, 2.25), (0.28, 0.5, 2.7), (0.28, 0.42, 2.78)], 0.035, IRON, 8), 70)
        m.add('trim', stack([(0, 0), (0.03, 0), (0.03, 0.26), (0.085, 0.27), (0.085, 0.36), (0.05, 0.4), (0, 0.4)], 10, IRON, (-0.28, 0.72, 1.84)), 60)

    # Behind: the lift's two arms and its links, the frame of the hitch and its jaw.
    if not far:
        for side in (-1, 1):
            m.add('trim', bar((side * 0.36, -1.5, 0.5), (side * 0.44, -2.2, 0.48), 0.05, 0.07, IRON))
            m.add('trim', bar((side * 0.34, -1.6, 1.2), (side * 0.42, -1.96, 1.14), 0.05, 0.06, IRON))
            m.add('trim', bar((side * 0.42, -1.94, 1.14), (side * 0.43, -1.98, 0.5), 0.035, 0.035, IRON, up=(0, 1, 0)))
        m.add('trim', bar((0, -1.62, 1.06), (0, -2.14, 0.96), 0.05, 0.05, IRON))
    m.add('trim', box((0.3, 0.07, 0.56), (0, -1.74, 0.74), IRON))
    m.add('trim', box((0.14, 0.82, 0.07), (0, -2.12, 0.78), IRON))
    if not far:
        for z in (0.72, 0.84):
            m.add('trim', box((0.16, 0.14, 0.035), (0, -2.5, z), IRON))
        m.add('trim', stack([(0, 0), (0.022, 0), (0.022, 0.24), (0, 0.24)], 6, METAL, (0, -2.5, 0.68)))

    # Lamps under the roof's brow, a beacon behind on the roof, mirrors, handles and wipers.
    if not far:
        # A lamp on each mudguard's shoulder, and the filler cap on the bonnet.
        pod = box((0.13, 0.12, 0.1), (GUARD_OUT - 0.11, -0.8, 1.93), IRON)
        m.add('trim', mirrored(soften(pod, 0.02, 1)))
        m.add('trim', mirrored(box((0.09, 0.02, 0.06), (GUARD_OUT - 0.11, -0.735, 1.93), PALE)))
        m.add('trim', stack([(0, 0), (0.05, 0), (0.05, 0.03), (0, 0.03)], 8, IRON, (-0.2, -0.1, 1.9)))
        m.add('trim', mirrored(box((0.2, 0.05, 0.08), (0.5, -2.105, ROOF - 0.07), IRON)))
        m.add('trim', mirrored(box((0.16, 0.02, 0.05), (0.5, -2.135, ROOF - 0.07), PALE)))
        m.add('trim', mirrored(box((0.22, 0.05, 0.085), (0.5, -0.185, ROOF - 0.07), IRON)))
        m.add('trim', mirrored(box((0.18, 0.02, 0.055), (0.5, -0.155, ROOF - 0.07), PALE)))
        m.add('trim', stack([(0, 0), (0.07, 0), (0.07, 0.035), (0, 0.035)], 8, IRON, (-0.56, -1.92, ROOF + 0.01)))
        m.add('trim', stack([(0, 0.03), (0.055, 0.03), (0.055, 0.1), (0.035, 0.135), (0, 0.14)], 8, BEACON, (-0.56, -1.92, ROOF + 0.01)), 60)
        mirror(m, (CAB_HALF - 0.01, -0.5, 2.25), 0.3, (0.16, 0.3))
        handle(m, (CAB_HALF + 0.004, -1.28, 2.02), 0.16)
        screen, screen_origin, _ = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
        wipers(m, screen, screen_origin, 0.66)

    stand_wheels(m, 'f', FRONT_AXLE, STEERED['x'], STEERED['radius'], lambda plain: ribbed_wheel(STEERED['radius'], STEERED['width'], STEERED['rim'], CREAM, plain=plain))
    stand_wheels(m, 'r', REAR_AXLE, DRIVEN['x'], DRIVEN['radius'], lambda plain: lug_wheel(DRIVEN['radius'], DRIVEN['width'], DRIVEN['rim'], CREAM, plain=plain))

    m.point('plate.front', (0, NOSE + 0.001, 1.15))
    m.point('plate.rear', (0, -1.991, 1.3), (0, 0, 180))
    m.point('hitch', (0, -2.5, 0.78), (0, 0, 180))
    m.point('winch', (0, 1.93, 0.6))
    m.point('lamp.beam', (0, NOSE, 1.46))
    m.point('seat', (0, -1.25, 1.72))
    m.point('rack', (0, -1.15, ROOF + 0.035))
    m.point('flag', (0.6, -1.85, ROOF + 0.02))
    m.point('teddy', (-0.35, -0.95, ROOF + 0.03))


make('garage', build, __file__)
