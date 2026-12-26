# The lorry: the tractor unit of an articulated lorry, a tall flat-fronted sleeper cab over its
# front wheels, twinned wheels behind under the plate its trailer sits on (see lorrytrailer.py).
# Blender -b --factory-startup -P models/lorry.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#eee4c8'

# The wheels: single in front, twinned behind.
FRONT_AXLE, REAR_AXLE = 1.8, -1.8
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.02, 0.36
REAR_OUT, REAR_TYRE = 0.98, 0.56

# The cab, and the bumper under its nose.
CAB = dict(
    front=2.65,
    back=0.35,
    half=1.22,
    foot=0.94,
    belt=2.1,
    brow=3.0,
    roof=3.82,
    rake=0.15,
    forehead=0.25,
    corner=0.15,
    crest=0.3,
    axle=FRONT_AXLE,
    radius=RADIUS,
    arch=dict(half=0.63, rise=0.68, power=2.6),
)
NOSE = 2.76
# The door's window, its sill dropping towards the front, and the door's own outline in two strokes.
WINDOW = [(2.4, 2.02, 0.05), (2.28, 2.93, 0.07), (1.34, 2.93, 0.05), (1.34, 2.14, 0.05), (1.8, 2.14, 0.1), (2.0, 2.02, 0.1)]
DOOR = [[(2.47, 1.3), (2.47, 2.05), (2.33, 2.99), (1.22, 2.99)], [(1.22, 2.99), (1.22, 1.3), (2.47, 1.3)]]
# The plate the trailer sits on: where its middle is and how high its top.
PLATE, PLATE_TOP = -1.6, 1.08
TAIL = -3.0


def cab_cuts(solid):
    """The lines of the flap in the cab's face that lifts to show the engine, and ribs pressed across its back."""
    groove(solid, [(-1.0, 1.76), (-1.0, 1.15), (1.0, 1.15), (1.0, 1.76)], FRONT, (0, CAB['front'], 0), both=False)
    back, origin, _ = raked_plane((CAB['back'], 0), (CAB['back'], 1), -1)
    for z in (1.5, 2.3, 3.1):
        groove(solid, [(-1.04, z), (1.04, z)], back, origin, 0.03, both=False)


def build(m):
    far = m.far
    half = CAB['half']
    whole = cab(m, CAB, PAINT, [WINDOW], DOOR, (0.86, 1.22, 1.72), cab_cuts)
    band(m, whole, 1.8, 1.92, 0.55, CREAM, lines=DOOR, half=half)
    # The joint where the tall roof sits on the cab.
    band(m, whole, 3.07, 3.082, -9, SEAM, 0.002)
    whole.free()
    visor(m, CAB)
    mirrors(m, (half - 0.02, 2.5, 2.5), 0.2, (0.17, 0.46), shell=('painted', PAINT))
    handle(m, (half + 0.012, 1.36, 1.62), 0.22, BRIGHT)
    if not far:
        # A rail to climb up by, behind the door, and two air horns on the roof.
        m.add('trim', mirrored(pipe([(half, 1.1, 1.5), (half + 0.05, 1.1, 1.56), (half + 0.05, 1.1, 2.54), (half, 1.1, 2.6)], 0.016, BRIGHT, 6)), 70)
        horn = lathe([(0, -0.22), (0.03, -0.22), (0.034, 0.1), (0.085, 0.25), (0.06, 0.25), (0.02, 0.12), (0, 0.12)], 8, BRIGHT, axis=1)
        m.add('trim', mirrored(move(horn, (0.95, 1.75, CAB['roof'] + 0.09))), 60)
        m.add('trim', mirrored(box((0.04, 0.18, 0.08), (0.95, 1.68, CAB['roof'] + 0.03), DARK)))

    if not far:
        # The exhaust, up the back of the cab from between the frame and the left-hand tank, behind its guard.
        exhaust(m, (-0.52, 0.2, 0.74), (-0.52, 0.2, 3.62), 0.055, BRIGHT)
        m.add('trim', soften(box((0.2, 0.05, 1.5), (-0.52, 0.115, 2.0), FRAME), 0.015, 1))

    # The front wheels' mudguards, the steps behind them and what shows under the cab.
    for_arch = dict(CAB['arch'], thick=0.055, inside=0.78, outside=half + 0.02, colour=PLASTIC, feet=(0.5, 0.48), far=far)
    m.add('trim', mirrored(flare(FRONT_AXLE, RADIUS, **for_arch)), 50)
    steps(m, 0.93, 0.36, half, 0.36, CAB['foot'] + 0.01)
    mud_flap(m, (FRONT_OUT, 1.135, 0.5), (0.36, 0.3))
    m.add('trim', prism([(2.5, 0.46), (2.5, 0.96), (0.45, 0.96), (0.45, 0.6), (1.0, 0.42), (2.3, 0.4)], -0.46, 0.46, UNDER))
    cab_bumper(m, NOSE, 2.47, 0.4, 0.98, half + 0.015, PAINT, lamps=((0.78, 0.74), (0.38, 0.18)), slot=(0.32, 0.87, 0.93))

    # The frame behind the cab: its rails, the axles, the tanks, the plate for the trailer, the
    # back wheels' mudguards and the lamps.
    rails(m, 0.5, TAIL, cross=(-0.75, -2.45, TAIL + 0.05))
    axle(m, FRONT_AXLE, 0.5, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    tank(m, 0.9, 0.28, -0.72, 0.66, 0.3)
    turntable(m, PLATE, PLATE_TOP)
    mudguard(m, REAR_AXLE, 0.7, 1.27, 1.078, reach=0.7, drop=(0.38, 0.5))
    if not far:
        m.add('trim', pipe([(0, 0.5, 0.62), (0, REAR_AXLE + 0.18, RADIUS + 0.02)], 0.045, FRAME, 6), 70)
        m.add('trim', box((0.94, 1.0, 0.02), (0, -0.3, 0.968), '#3b3f3c'))
        for y in (REAR_AXLE + 0.5, REAR_AXLE - 0.5):
            m.add('trim', box((1.44, 0.05, 0.05), (0, y, 1.03), FRAME))
    m.add('trim', box((2.1, 0.05, 0.17), (0, TAIL - 0.005, 0.84), FRAME))
    tail_lamps(m, TAIL - 0.03, 0.84, 0.84, (0.36, 0.16))

    fit_axles(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM)

    m.point('plate.front', (0, NOSE + 0.001, 0.74))
    m.point('plate.rear', (0, TAIL - 0.031, 0.84), (0, 0, 180))
    m.point('hitch', (0, PLATE, PLATE_TOP), (0, 0, 180))
    m.point('winch', (0, NOSE + 0.1, 0.29))
    m.point('lamp.beam', (0, NOSE + 0.02, 0.74))
    m.point('seat', (-0.55, 1.55, 2.2))
    m.point('rack', (0, 1.27, CAB['roof']))
    m.point('flag', (0.95, 0.6, CAB['roof']))
    m.point('teddy', (-0.45, 1.9, CAB['roof']))


make('garage', build, __file__)
