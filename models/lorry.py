# The lorry: the two-axle tractor unit of an articulated lorry of today's long hauls, its tall
# sleeper cab over its front wheels (see kit/vehicle/cabover.py), and behind it a square tank on
# either side and twinned wheels under the plate its trailer sits on (see lorrytrailer.py).
# Blender -b --factory-startup -P models/lorry.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import *  # noqa: E402,F403
from kit.yard.faces import clean_front  # noqa: E402
from kit.vehicle.lorries import axle, mudguard, rails, tail_lamps, turntable  # noqa: E402

PAINT = '#ffffff'

# The wheels: single in front, twinned behind.
FRONT_AXLE, REAR_AXLE = 1.8, -1.8
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.06, 0.32
REAR_OUT, REAR_TYRE = 0.95, 0.60

# The plate the trailer sits on: where its middle is and how high its top.
PLATE_AT, PLATE_TOP = -1.6, 1.08
TAIL = -2.82


def build(m):
    far = m.far
    cab = highway_cab(m, FRONT_AXLE, PAINT)
    clean_front(m, cab, PAINT)
    nose = cab.nose(0, 0.47)

    # The engine under the cab, and behind it the frame: its rails, the axles, the tanks, the plate
    # for the trailer, the back wheels' mudguards and the lamps.
    m.add('trim', prism([(2.42, 0.46), (2.42, 1.12), (0.98, 1.12), (0.98, 0.62), (1.4, 0.42), (2.3, 0.40)], -0.62, 0.62, PLASTIC))
    rails(m, 1.0, TAIL, cross=(-0.75, -2.45, TAIL + 0.05), top=1.0)
    axle(m, FRONT_AXLE, 0.5, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - 0.02, drive=True)
    box_tank(m, 0.62, -0.92, 0.40, 1.0, 1.21)
    # The irons on the frame's rails that carry the tanks, and the boxes behind the front wheels.
    m.add('trim', mirrored(box((0.40, 0.08, 0.10), (0.63, -0.15 if far else 0.86, 0.80), FRAME)), 100 if far else 40)
    turntable(m, PLATE_AT, PLATE_TOP)
    mudguard(m, REAR_AXLE, 0.64, 1.27, 1.078, reach=0.7, drop=(0.38, 0.5))
    m.add('trim', box((2.2, 0.06, 0.17), (0, TAIL - 0.005, 0.84), FRAME))
    tail_lamps(m, TAIL - 0.035, 0.86, 0.84, (0.40, 0.15))
    if not far:
        # The shaft, a walkway behind the cab with the air and light lines on their stand, and a flap behind each front wheel.
        m.add('trim', pipe([(0, 0.8, 0.62), (0, REAR_AXLE + 0.18, RADIUS + 0.02)], 0.045, FRAME, 6), 70)
        m.add('trim', box((1.0, 1.0, 0.03), (0, 0.10, 1.018), '#7d8486'))
        m.add('trim', box((0.6, 0.05, 0.28), (0, 0.72, 1.55), BLACK))
        for x, tint in ((-0.18, '#b0302a'), (0.0, '#d0a92c'), (0.18, BLACK)):
            coil = [(x, 0.68, 1.55), (x, 0.40, 1.22), (x * 0.7, 0.05, 1.12), (x * 0.5, -0.45, 1.13), (x * 0.4, -0.95, 1.10)]
            m.add('trim', pipe(coil, 0.017, tint, 5), 70)
        for y in (REAR_AXLE + 0.5, REAR_AXLE - 0.5):
            m.add('trim', box((1.44, 0.05, 0.05), (0, y, 1.03), FRAME))
        flap = prism([(1.31, 0.30), (1.33, 1.05), (1.29, 1.05), (1.27, 0.30)], 0.80, 1.21, PLASTIC)
        m.add('trim', mirrored(flap))
        for y in (0.86, -1.02):
            m.add('trim', mirrored(box((0.03, 0.10, 0.05), (1.215, y, 0.72), AMBER)))
        m.add('trim', mirrored(box((0.34, 0.24, 0.46), (0.98, 0.86, 0.68), PLASTIC)))

    fit_road_wheels(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM)

    if not far:
        m.add('trim', box((0.56, 0.03, 0.15), (0, nose + 0.004, 0.47), PLATE))
    m.point('plate.front', (0, nose + 0.020, 0.47))
    m.point('plate.rear', (0, TAIL - 0.036, 0.84), (0, 0, 180))
    m.point('hitch', (0, PLATE_AT, PLATE_TOP), (0, 0, 180))
    m.point('winch', (0, nose + 0.06, 0.36))
    m.point('lamp.beam', (0, nose + 0.02, 0.95))
    m.point('seat', (-0.55, 1.95, 2.45))
    m.point('rack', (0, 1.72, 3.765))
    m.point('flag', (0.80, 1.15, 3.74))
    m.point('teddy', (-0.35, 2.15, 3.735))


make('garage', build, __file__)
