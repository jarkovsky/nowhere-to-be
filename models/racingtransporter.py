# The racing transporter: a tall long-haul cab on a two-axle lorry with a flat bed, its ramps
# folded up at the tail, taking a rally car somewhere. The car itself is the rally car's own model, put
# on the bed by the game (racingTransporter in src/vehicles/outings.js); here are the chocks its wheels
# stand between and the straps that hold it down.
# Blender -b --factory-startup -P models/racingtransporter.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import ALLOY, axle_blocks, box_tank, fit_road_wheels, highway_cab  # noqa: E402
from kit.yard.faces import clean_front  # noqa: E402
from kit.vehicle.lorries import *  # noqa: E402,F403

NAVY, CREAM = '#3e5f7d', '#eee4c8'
STRAP = '#d07a2c'
BOARDS = '#565a55'

FRONT_AXLE, REAR_AXLE = 3.025, -3.025
RADIUS, RIM = 0.52, 0.29
FRONT_OUT, FRONT_TYRE = 1.06, 0.32
REAR_OUT, REAR_TYRE = 0.95, 0.60

# The bed: how high its deck is, its ends and half its width; and where the rally car's
# middle is, with its axles from there (along), how far out its wheels are and how big.
DECK, BED_FRONT, TAIL, BED_HALF = 1.16, 2.06, -4.6, 1.25
LOAD = -1.2
AXLES, OUT, TYRE = (1.315, -1.315), 0.80, 0.33


def lashings(m):
    """A chock before and behind each of the rally car's wheels, and a strap from each corner of the car to the bed."""
    for dy in AXLES:
        for way in (1, -1):
            foot = LOAD + dy + way * (TYRE * 0.62)
            wedge = [(foot, DECK), (foot + way * 0.30, DECK), (foot + way * 0.30, DECK + 0.05), (foot + way * 0.09, DECK + 0.15), (foot + way * 0.05, DECK + 0.13)]
            m.add('trim', mirrored(prism(wedge if way > 0 else wedge[::-1], OUT - 0.13, OUT + 0.13, STRAP)), 100, casts=False)
    for end in (1, -1):
        m.add('trim', mirrored(bar((0.45, LOAD + end * 1.75, DECK + 0.24), (1.08, LOAD + end * 2.55, DECK + 0.01), 0.05, 0.014, STRAP)), 100, casts=False)


def build(m):
    far = m.far
    cab = highway_cab(m, FRONT_AXLE, NAVY, plain=True)
    clean_front(m, cab, NAVY)
    nose = cab.nose(0, 0.47)

    # The bed: its deck with a pale line along each side, a board behind the cab, and the two
    # ramps standing folded at the tail.
    length = BED_FRONT - TAIL
    deck = box((BED_HALF * 2, length, 0.11), (0, (BED_FRONT + TAIL) / 2, DECK - 0.055), NAVY)
    m.add('painted', paint(deck, BOARDS, lambda p: p.z > DECK - 0.001))
    m.add('painted', box((BED_HALF * 2 - 0.04, 0.07, 1.25), (0, BED_FRONT - 0.035, DECK + 0.625), NAVY), 100 if far else 40)
    if not far:
        m.add('trim', mirrored(box((0.012, length - 0.3, 0.04), (BED_HALF + 0.004, (BED_FRONT + TAIL) / 2, DECK - 0.055), CREAM)), 100, casts=False)
        for x in (-0.74, 0.74):
            m.add('trim', box((0.44, 0.06, 1.5), (x, TAIL + 0.05, DECK + 0.75), METAL), 100)
        # A winch at the head of the bed to draw the car up by.
        m.add('trim', box((0.4, 0.3, 0.24), (0, BED_FRONT - 0.3, DECK + 0.12), FRAME), 100)
        # Rails along the side between the wheels, on posts down from the deck.
        for z in (0.56, 0.84):
            m.add('trim', mirrored(box((0.035, 2.75, 0.09), (1.2, -0.825, z), ALLOY)))
        for y in (-2.02, 0.37):
            m.add('trim', mirrored(box((0.04, 0.05, 0.62), (1.164, y, 0.83), FRAME)), 100)
        mud_flap(m, (REAR_OUT, REAR_AXLE - 0.62, DECK - 0.11), (0.5, 0.42))
    if not far:
        lashings(m)
    m.point('load', (0, LOAD, DECK))

    box_tank(m, 1.95, 0.75, 0.40, 0.98, 1.2, 0.58, ALLOY, cap=False)
    rails(m, FRONT_AXLE + 0.9, TAIL + 0.1, top=1.04, cross=())
    m.add('trim', box((0.8, 1.3, 0.5), (0, FRONT_AXLE + 0.1, 0.95), FRAME), 100)
    axle(m, FRONT_AXLE, 0.48, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    axle_blocks(m, FRONT_AXLE, 0.48, 0.80)
    axle(m, REAR_AXLE, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    back_end(m, TAIL, z=0.82, half=1.1)

    fit_road_wheels(m, [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False), ('r', REAR_AXLE, REAR_OUT, REAR_TYRE, True)], RADIUS, RIM, windows=6, sides=12, drawn=True)
    m.point('plate.front', (0, nose + 0.02, 0.47))
    m.point('lamp.beam', (0, nose + 0.02, 0.95))
    m.point('seat', (-0.55, FRONT_AXLE + 0.15, 2.45))


make('traffic', build, __file__, paintable=False)
