# The timber trailer: a forestry trailer of today for logs, one strong beam down its middle with
# bunks across it, stakes bent up from the bunks' ends, a barred headboard, and four broad
# tyres on rocking beams. Blender -b --factory-startup -P models/logtrailer.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.trailers import *  # noqa: E402,F403

from kit.vehicle.wheel import steel_rim, tyre  # noqa: E402

# The ball, ahead of the middle of the two axles and above the ground, and the wheels.
EYE, BALL = 2.5, 0.55
RADIUS, WIDTH, RIM, TRACK, AXLES = 0.38, 0.21, 0.185, 1.045, (0.41, -0.41)
# The floor: its ends, half its width and its top; where the bunks are, and how high the stakes stand.
FRONT_END, BACK_END, HALF, DECK = 1.86, -1.45, 0.885, 0.70
BUNKS, STAKES = (1.45, 0.0, -1.30), 1.60
FRAME, BUNK, HUB = '#33393c', '#b23a2b', '#b23a2b'


def wheels(m):
    """Four broad tyres with bars across them, pale wheels in them and red hubs."""
    if m.far:
        solid = wheel(RADIUS, WIDTH, RIM, rim_like=dict(colour='#c3c9c8'), plain=True)
    else:
        solid = tyre(RADIUS, WIDTH, RIM, lugs=13, depth=0.03, land=0.5, bulge=False, shoulder=0.045)
        join(solid, steel_rim(RIM, WIDTH, '#c3c9c8', windows=6, dish=0.075, hub=0.055, sunk=0.01, slot=0.3))
        join(solid, lathe([(0, 0.02), (0.052, 0.02), (0.046, 0.088), (0, 0.092)], 8, HUB))
    stand_road_wheels(m, AXLES, TRACK, RADIUS, solid)


def build(m):
    far = m.far
    # The beam, from the coupling to the last bunk.
    m.add('trim', box((0.13, EYE - 0.55 - BACK_END, 0.14), (0, (EYE - 0.55 + BACK_END) / 2, 0.545), FRAME))
    coupling(m, EYE, BALL)
    jockey(m, EYE, 0.50, back=0.74, x=0.13)
    # Loose boards laid along between the bunks and over them, for what is shorter than a log.
    count = 6
    for k in range(count) if not far else ():
        x = -HALF + 0.115 + (HALF * 2 - 0.23) * k / (count - 1)
        m.add('trim', box((0.20, FRONT_END - BACK_END - 0.06, 0.035), (x, (FRONT_END + BACK_END) / 2, DECK - 0.0175), (TIMBER, WEATHERED, '#c0946a')[k % 3]))
    if far:
        m.add('trim', box((HALF * 2, FRONT_END - BACK_END, 0.05), (0, (FRONT_END + BACK_END) / 2, DECK - 0.025), TIMBER))
    # The bunks: each one bar of square tube, along under the floor and bent up at both its ends into the stakes.
    for y in BUNKS:
        run = [(-0.945, STAKES), (-0.945, 0.80), (-0.885, 0.632), (0.885, 0.632), (0.945, 0.80), (0.945, STAKES)]
        m.add('trim', pipe([(x, y, z) for x, z in run], 0.052, BUNK, 4, turn=0.7853981634), 50)
        if not far:
            m.add('trim', box((0.22, 0.10, 0.05), (0, y, 0.60), FRAME))
            m.add('trim', mirrored(box((0.082, 0.082, 0.02), (0.945, y, STAKES + 0.006), '#3b4144')))
    # The headboard, bars in a frame.
    y = FRONT_END - 0.03
    m.add('trim', pipe([(-0.86, y, 0.60), (-0.86, y, 1.52), (0.86, y, 1.52), (0.86, y, 0.60)], 0.036, FRAME, 4, turn=0.7853981634), 50)
    if far:
        m.add('trim', box((1.7, 0.02, 0.8), (0, y, 1.08), FRAME))
    else:
        m.add('trim', box((1.72, 0.042, 0.07), (0, y, 0.615), FRAME))
        m.add('trim', box((1.68, 0.03, 0.04), (0, y, 1.10), FRAME))
        for k in range(8):
            m.add('trim', box((0.024, 0.024, 0.88), (-0.665 + k * 0.19, y + 0.006, 1.07), FRAME), SMOOTH)
        m.add('trim', mirrored(bar((0.06, EYE - 1.12, 0.56), (0.62, y + 0.02, 0.61), 0.05, 0.06, FRAME)))

    # The rocking beam on each side with a wheel at either end, on one cross axle.
    m.add('trim', box((1.84, 0.10, 0.10), (0, 0, 0.45), FRAME))
    if not far:
        beam = [(0.50, 0.33), (0.50, 0.43), (0.10, 0.535), (-0.10, 0.535), (-0.50, 0.43), (-0.50, 0.33), (-0.08, 0.40), (0.08, 0.40)]
        m.add('trim', mirrored(prism(beam, 0.845, 0.915, FRAME)))
        m.add('trim', mirrored(pipe([(0.84, 0, 0.45), (0.93, 0, 0.45)], 0.06, HUB, 8)))
    # Lamps on a bar behind the last bunk, on two arms from the beam.
    lamp_bar(m, BACK_END - 0.27, 0.56, 0.68, 0.94, 0.79, colour=FRAME, depth=0.045, lamp_size=(0.22, 0.10))
    m.add('trim', mirrored(bar((0.05, BACK_END + 0.12, 0.555), (0.36, BACK_END - 0.24, 0.60), 0.045, 0.06, FRAME)))
    wheels(m)
    m.point('ball', (0, EYE, BALL))


make('traffic', build, __file__, paintable=False)
