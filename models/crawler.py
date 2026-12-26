# The crawler: a rock crawler built of tube round two seats, on beam axles and huge soft tyres,
# its engine open ahead of a flat screen, a wing over each wheel and its spare lying on a rack
# behind. Blender -b --factory-startup -P models/crawler.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import *  # noqa: E402,F403

PAINT = '#ffffff'
GLASS = '#16232a'
HUB = '#9aa39c'
PALE = '#e9e2cf'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.25, -1.25, 0.95
RADIUS, TYRE, RIM = 0.62, 0.5, 0.29
TYRES = dict(lugs=12, depth=0.055, land=0.5)
RIMS = dict(style='steel', colour=HUB, windows=6, dish=0.09, hub=0.1)

# The cage: its tube, half its width at the floor and at the roof, the heights of the floor, the
# tops of the sides and the roof, and where the screen's foot, the main hoop and the rack's end are.
TUBE = 0.036
WIDE, NARROW = 0.6, 0.46
FLOOR, SIDES, ROOF = 0.76, 1.2, 1.9
DASH, HOOP, DECK_END, DECK = 0.5, -0.6, -1.76, 1.27
SHELL = 1.6


def build(m):
    far = m.far

    # The frame under it all: a rail each side, drawn in between the wheels, and its cross tubes.
    rail = [(0.36, 1.86, 0.86), (0.36, 0.95, 0.8), (0.5, DASH, FLOOR - 0.02), (0.5, HOOP, FLOOR - 0.02), (0.36, -1.0, 0.84), (0.36, -1.86, 0.92)]
    tubes(m, 'trim', [rail], 0.045, CHASSIS, both=True)
    tubes(m, 'trim', [[(-0.36, y, z), (0.36, y, z)] for y, z in ((1.86, 0.86), (-1.86, 0.92), (0.95, 0.8), (-1.0, 0.84))], 0.045, CHASSIS)
    m.add('trim', box((1.0, DASH - HOOP, 0.04), (0, (DASH + HOOP) / 2, FLOOR - 0.04), CHASSIS))

    # The axles, the links that hold them, the shafts to them and a spring over each wheel.
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.72, tube=0.07, diff=0.2, offset=0.18)
    if not far:
        for sign in (1, -1):
            links = [[(0.48, sign * 0.5, FLOOR - 0.04), (0.6, sign * 1.2, RADIUS - 0.06)], [(0.18, sign * 0.4, 0.86), (0.4, sign * 1.2, RADIUS + 0.12)]]
            tubes(m, 'trim', links, 0.03, STEEL, both=True)
            m.add('trim', pipe([(0.1, sign * 0.3, 0.74), (0.18, sign * 1.02, RADIUS)], 0.04, METAL, 6), 70)
    coil_over(m, (0.56, 0.98, 1.25), (0.62, FRONT_AXLE - 0.02, RADIUS + 0.06))
    coil_over(m, (-0.56, 0.98, 1.25), (-0.62, FRONT_AXLE - 0.02, RADIUS + 0.06))
    coil_over(m, (0.59, -1.0, DECK), (0.62, REAR_AXLE + 0.02, RADIUS + 0.06))
    coil_over(m, (-0.59, -1.0, DECK), (-0.62, REAR_AXLE + 0.02, RADIUS + 0.06))

    # The cage in paint: the main hoop behind the seats, the pillars and the roof, a tube each
    # side from the screen's foot to the radiator, and the rack behind.
    hoop = [(-WIDE, HOOP, FLOOR), (-WIDE + 0.02, HOOP, ROOF - 0.16), (-NARROW, HOOP, ROOF), (NARROW, HOOP, ROOF), (WIDE - 0.02, HOOP, ROOF - 0.16), (WIDE, HOOP, FLOOR)]
    roof = [[(-NARROW, 0.22, ROOF - 0.04), (NARROW, 0.22, ROOF - 0.04)], [(-NARROW, 0.22, ROOF - 0.04), (NARROW, HOOP, ROOF)], [(-WIDE, DASH, SIDES), (WIDE, DASH, SIDES)]]
    tubes(m, 'painted', [hoop] + roof, TUBE, PAINT)
    sides = [
        [(WIDE, DASH + 0.02, FLOOR), (WIDE, DASH, SIDES), (NARROW, 0.22, ROOF - 0.04), (NARROW, HOOP, ROOF)],
        [(WIDE, DASH, SIDES), (0.56, 1.0, 1.27), (0.52, SHELL, 1.3)],
        [(WIDE, DASH, SIDES - 0.2), (0.44, 1.0, 0.9), (0.36, 1.84, 0.88)],
        [(WIDE, HOOP, DECK), (WIDE, DECK_END, DECK), (0.36, -1.86, 0.94)],
        [(WIDE - 0.01, HOOP, ROOF - 0.2), (WIDE, HOOP - 0.36, DECK)],
        [(WIDE, HOOP, SIDES - 0.16), (WIDE, 0.0, SIDES - 0.16), (WIDE, 0.16, SIDES)],
    ]
    tubes(m, 'painted', sides, TUBE, PAINT, both=True)
    tubes(m, 'painted', [[(-WIDE, y, DECK), (WIDE, y, DECK)] for y in (-0.98, -1.4, DECK_END)], TUBE, PAINT)

    # The bumpers of tube, with a bow over the front one and a flat place for a plate on each.
    front = [(-0.52, 1.74, 0.86), (-0.44, 1.97, 0.86), (0.44, 1.97, 0.86), (0.52, 1.74, 0.86)]
    back = [(-0.6, DECK_END, 0.96), (-0.46, -1.99, 0.96), (0.46, -1.99, 0.96), (0.6, DECK_END, 0.96)]
    tubes(m, 'trim', [front, back, [(-0.32, 1.97, 0.86), (-0.27, 2.0, 1.14), (0.27, 2.0, 1.14), (0.32, 1.97, 0.86)]], 0.04, STEEL)
    tubes(m, 'trim', [[(0.6, DECK_END, DECK), (0.6, DECK_END, 0.96)]], 0.03, STEEL, both=True)
    if not far:
        m.add('trim', box((0.58, 0.02, 0.17), (0, 2.0, 0.94), DARK))
        m.add('trim', box((0.58, 0.02, 0.17), (0, -2.02, 1.03), DARK))
        m.add('trim', mirrored(box((0.04, 0.06, 0.12), (0.24, -1.99, 1.0), STEEL)), SOFT)

    # The body's few panels: the floor's sides, cut low where a leg goes over, the scuttle under
    # the screen and the wall behind the seats.
    flank = prism([(DASH, FLOOR - 0.04), (DASH, SIDES - 0.04), (0.16, SIDES - 0.04), (0.02, SIDES - 0.2), (HOOP, SIDES - 0.2), (HOOP, FLOOR - 0.04)], WIDE - 0.045, WIDE - 0.015, PAINT)
    m.add('painted', mirrored(flank if far else soften(flank, 0.01, 1)))
    scuttle = prism([(DASH + 0.24, FLOOR), (DASH + 0.24, SIDES - 0.06), (DASH + 0.02, SIDES + 0.02), (DASH - 0.1, SIDES + 0.02), (DASH - 0.1, FLOOR)], -WIDE + 0.05, WIDE - 0.05, PAINT)
    m.add('painted', scuttle if far else soften(scuttle, 0.02, 1))
    m.add('trim', box((WIDE * 2 - 0.1, 0.04, DECK - FLOOR - 0.04), (0, HOOP, (DECK + FLOOR) / 2), DARK))
    if not far:
        m.add('trim', box((1.0, 0.07, 0.16), (0, DASH - 0.13, SIDES - 0.08), HOLE))
        m.add('trim', soften(box((0.66, 0.5, 0.34), (0, -0.98, 1.0), METAL), 0.03, 1))
        m.add('trim', move(lathe([(0, 0), (0.05, 0), (0.05, 0.04), (0, 0.04)], 6, DARK, axis=2), (0.2, -0.98, 1.17)))

    # The screen, a flat pane between the pillars.
    screen, screen_origin, length = raked_plane((DASH - 0.02, SIDES + 0.02), (0.235, ROOF - 0.07), 1)
    m.add('glass', prism([(-0.56, 0.02), (0.56, 0.02), (0.44, length), (-0.44, length)], -0.012, 0.004, GLASS, screen, screen_origin))

    # Two seats and the wheel.
    for x in (-0.29, 0.29):
        seat(m, (x, -0.2, FLOOR + 0.02), width=0.44, height=0.7)
    steering_wheel(m, (-0.29, 0.2, SIDES - 0.02), 0.16)

    # The engine: its block and covers, the cleaner on top, the pipes away from it and the
    # radiator in a painted shell with the lamps at its ends.
    m.add('trim', box((0.44, 0.7, 0.36), (0, 1.12, 1.0), CHASSIS))
    if not far:
        for sign in (-1, 1):
            cover = soften(box((0.13, 0.58, 0.09), (sign * 0.2, 1.12, 1.2), STEEL), 0.03, 1)
            m.add('trim', turn(cover, 'Y', sign * 24, (sign * 0.2, 1.12, 1.18)))
            m.add('trim', pipe([(sign * 0.26, 1.3, 1.08), (sign * 0.34, 1.26, 0.96), (sign * 0.3, 0.7, 0.72), (sign * 0.3, 0.1, 0.7)], 0.035, METAL, 6), 70)
        cleaner = lathe([(0, 0), (0.17, 0), (0.17, 0.09), (0, 0.09)], 10, PALE, axis=2)
        join(cleaner, lathe([(0, 0.09), (0.185, 0.09), (0.185, 0.115), (0.06, 0.135), (0, 0.135)], 10, STEEL, axis=2))
        m.add('trim', move(cleaner, (0, 1.06, 1.2)), 50)
        m.add('trim', move(lathe([(0, 0), (0.12, 0), (0.12, 0.05), (0, 0.05)], 8, STEEL, axis=1), (0, 1.47, 0.98)), 50)
    shell = box((1.16, 0.1, 0.48), (0, SHELL, 1.07), PAINT)
    if not far:
        window(shell, [(-0.3, 0.87, 0.03), (0.3, 0.87, 0.03), (0.3, 1.27, 0.03), (-0.3, 1.27, 0.03)], FRONT, (0, SHELL + 0.05, 0), 0.04, both=False, colour='#17191b')
        soften(shell, 0.025, 2)
        m.add('trim', join(*[box((0.58, 0.02, 0.026), (0, SHELL + 0.026, 0.93 + k * 0.07), METAL) for k in range(5)]), SOFT)
        m.add('trim', mirrored(box((0.09, 0.02, 0.05), (0.46, SHELL + 0.055, 0.9), AMBER)), casts=False)
    m.add('painted', shell)
    round_lamp(m, 'lamp.head', (0.45, SHELL + 0.036, 1.1), 0.1)

    # Four lamps on the roof's front tube.
    if not far:
        for x in (-0.33, -0.11, 0.11, 0.33):
            m.add('trim', box((0.16, 0.07, 0.12), (x, 0.235, ROOF + 0.055), DARK))
            m.add('lamp.head', box((0.12, 0.02, 0.085), (x, 0.275, ROOF + 0.055), WARM))

    # A wing over each wheel, high enough for the axle to come up under it, on its stays.
    for y in (FRONT_AXLE, REAR_AXLE):
        wing(m, 'painted', [(y + 0.66, 1.2), (y + 0.4, 1.47, 0.26), (y - 0.4, 1.47, 0.26), (y - 0.66, 1.2)], 0.72, 1.21, PAINT, 0.035, lip=0.04)
    stays = [[(0.56, 1.0, 1.27), (0.76, 1.05, 1.45)], [(WIDE, DASH, SIDES), (0.76, 0.9, 1.45)], [(WIDE, -1.0, DECK), (0.76, -1.0, 1.45)], [(WIDE, -1.5, DECK), (0.76, -1.5, 1.45)]]
    # Far off one stay holds each front wing, which nothing else touches.
    tubes(m, 'trim', stays[:1] if far else stays, 0.022, STEEL, 4, both=True)

    # The lamps at the back, on the rack's legs.
    square_lamp(m, 'lamp.tail', (0.6, DECK_END - 0.03, 1.14), (0.1, 0.12), -1)
    square_lamp(m, 'lamp.reverse', (0.47, DECK_END - 0.03, 1.14), (0.08, 0.08), -1, lens=WHITE)

    # The spare lies on the rack, with a strap over it in what the driver carries.
    spare = wheel(RADIUS, TYRE, RIM, TYRES, RIMS, plain=far)
    m.stand('wheel.spare', turn(spare, 'Y', -90), (0, -1.2, DECK + TUBE + TYRE / 2 + 0.005))
    if not far:
        strap = box((0.07, 1.3, 0.02), (0, -1.2, DECK + TUBE + TYRE + 0.012), '#c9523a')
        m.add('cargo', strap)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, 2.011, 0.94))
    m.point('plate.rear', (0, -2.031, 1.03), (0, 0, 180))
    m.point('hitch', (0, -2.03, 0.9), (0, 0, 180))
    m.point('winch', (0, 2.01, 0.8))
    m.point('lamp.beam', (0, SHELL + 0.1, 1.1))
    m.point('seat', (-0.29, -0.2, 1.0))
    m.point('rack', (0, -0.2, ROOF + 0.04))
    m.point('flag', (-0.5, HOOP - 0.02, ROOF + 0.02))
    m.point('teddy', (0.29, -0.16, FLOOR + 0.15))


make('garage', build, __file__)
