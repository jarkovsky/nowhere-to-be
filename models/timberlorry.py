# The timber lorry: three axles, a short cab over the front wheels, a crane behind it folded
# over the load, and a stack of logs between the stakes of three bunks.
# Blender -b --factory-startup -P models/timberlorry.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.lorries import *  # noqa: E402,F403

GREEN, OXIDE = '#3f6b4a', '#8e3a2e'
BARK = ('#6a4c35', '#5d4330', '#735440')
WOOD = '#dcc596'

# The wheels: single in front, two twinned axles behind.
FRONT_AXLE, REAR_AXLES = 3.6, (-2.3, -3.6)
RADIUS, RIM = 0.55, 0.3
FRONT_OUT, FRONT_TYRE = 1.04, 0.32
REAR_OUT, REAR_TYRE = 1.0, 0.56

CAB = dict(
    front=4.9,
    back=2.8,
    half=1.2,
    foot=1.0,
    belt=2.0,
    roof=3.0,
    rake=0.16,
    corner=0.12,
    crest=0.26,
    pieces=3,
    axle=FRONT_AXLE,
    radius=RADIUS,
    arch=dict(half=0.65, rise=0.66, power=2.6),
)
WINDOWS = [
    [(4.74, 2.03, 0.05), (4.64, 2.78, 0.06), (3.85, 2.78, 0.05), (3.85, 2.03, 0.05)],
    oblong(3.08, 3.7, 2.03, 2.78),
]
DOOR = [[(4.76, 1.36), (4.76, 2.0), (4.66, 2.85), (3.77, 2.85)], [(3.77, 2.85), (3.77, 1.36), (4.76, 1.36)]]

TAIL = -4.9
# The bunks the logs lie on, how high their tops are and how far out their stakes stand.
BUNKS, BED, STAKE, STAKE_TOP = (1.0, -1.5, -4.36), 1.2, 1.1, 3.08
# The logs, row upon row: where each lies across and how thick it is.
ROWS = [
    [(-0.78, 0.25), (-0.26, 0.26), (0.27, 0.25), (0.79, 0.26)],
    [(-0.52, 0.26), (0.0, 0.25), (0.53, 0.26)],
    [(-0.79, 0.24), (-0.27, 0.26), (0.26, 0.25), (0.78, 0.25)],
    [(-0.5, 0.25), (0.03, 0.24), (0.54, 0.25)],
]
CRANE = 2.42


def logs(m):
    """The load: fourteen logs of about a length, no two alike, their sawn ends pale."""
    z, count = BED, 0
    for row in ROWS:
        z += 0.25 if row is ROWS[0] else 0.44
        for x, radius in row:
            front = 1.62 - 0.07 * ((count * 5) % 4)
            back = -4.42 - 0.09 * ((count * 3) % 4)
            solid = lathe([(0, back), (radius, back), (radius * 0.9, front), (0, front)], 7, BARK[count % 3], axis=1, turn=0.4 * count)
            paint(solid, WOOD, lambda p, front=front, back=back: p.y < back + 0.001 or p.y > front - 0.001)
            m.add('trim', move(solid, (x, 0, z)), 55)
            count += 1


def crane(m):
    """The crane: its base across the frame with a leg either side, its column, and its two arms folded back over the load with the grab closed on top of it."""
    m.add('trim', box((2.3, 0.4, 0.26), (0, CRANE, 1.13), OXIDE))
    m.add('trim', mirrored(box((0.16, 0.2, 0.62), (1.06, CRANE, 0.82), FRAME)))
    m.add('trim', mirrored(box((0.3, 0.34, 0.04), (1.06, CRANE, 0.5), FRAME)))
    m.add('trim', move(lathe([(0, 1.26), (0.26, 1.26), (0.26, 1.42), (0.16, 1.5), (0.16, 3.2), (0, 3.2)], 8, OXIDE, axis=2), (0, CRANE, 0)), 50)
    elbow, hand = (0, -0.7, 3.84), (0, -2.75, 3.56)
    m.add('trim', bar((0, CRANE + 0.1, 3.2), elbow, 0.2, 0.26, OXIDE))
    m.add('trim', bar(elbow, hand, 0.15, 0.2, OXIDE))
    m.add('trim', box((0.3, 0.3, 0.34), (0, CRANE, 3.24), OXIDE))
    # The rams that lift the arms, bright where they slide.
    m.add('trim', pipe([(0, CRANE - 0.2, 2.3), (0, 1.15, 3.27)], 0.05, BRIGHT, 6), 70)
    m.add('trim', pipe([(0, 0.2, 3.52), (0, -1.5, 3.62)], 0.045, BRIGHT, 6), 70)
    # The grab, hanging from the hand of the outer arm.
    m.add('trim', box((0.14, 0.14, 0.26), (0, hand[1], 3.4), FRAME))
    jaw = [(0.07, 0.5), (0.4, 0.36, 0.1), (0.46, 0.06, 0.1), (0.16, -0.1)]
    claw = prism(stroke(rounded(jaw, 2, loop=False), 0.06), -0.13, 0.13, FRAME, FRONT, (0, hand[1], 2.82))
    m.add('trim', mirrored(claw), 60)


def build(m):
    far = m.far
    front_end(m, CAB, GREEN, WINDOWS, DOOR, (0.72, 1.26, 1.78), low=0.46, lamps=((0.74, 0.76), (0.34, 0.17)), step=4.7)

    # The frame, with a guard behind the cab to keep the load off it.
    rails(m, CAB['back'] + 0.3, TAIL, top=1.0, cross=(0.2, TAIL + 0.05))
    axle(m, FRONT_AXLE, 0.52, FRONT_OUT - FRONT_TYRE / 2 + 0.02)
    for y in REAR_AXLES:
        axle(m, y, RADIUS, REAR_OUT - REAR_TYRE / 2 + 0.02, drive=True)
    for y in BUNKS:
        m.add('trim', box((2.28, 0.18, 0.2), (0, y, BED - 0.1), OXIDE))
        if not far:
            m.add('trim', mirrored(box((0.09, 0.1, STAKE_TOP - BED + 0.2), (STAKE, y, (STAKE_TOP + BED - 0.2) / 2), OXIDE)))
    if far:
        heap = [(-1.0, BED), (1.0, BED), (1.0, BED + 1.3), (0.6, BED + 1.8), (-0.6, BED + 1.8), (-1.0, BED + 1.3)]
        m.add('trim', prism(heap, -4.5, 1.55, BARK[0], FRONT))
        m.add('trim', box((0.3, 3.2, 0.3), (0, 0.9, 3.5), OXIDE))
        m.add('trim', box((0.3, 0.3, 2.3), (0, CRANE, 2.2), OXIDE))
    else:
        logs(m)
        crane(m)
        guard = 1.9
        m.add('trim', box((2.12, 0.1, 0.14), (0, guard, 1.03), OXIDE))
        m.add('trim', mirrored(box((0.08, 0.08, 2.0), (1.02, guard, 2.0), OXIDE)))
        for z in (1.6, 2.3, 3.0):
            m.add('trim', box((2.1, 0.06, 0.08), (0, guard, z), OXIDE))
        mudguard(m, sum(REAR_AXLES) / 2, 0.72, 1.3, RADIUS * 2 + 0.06, reach=1.33, drop=(0.34, 0.44))
    back_end(m, TAIL, z=0.86)

    axles = [('f', FRONT_AXLE, FRONT_OUT, FRONT_TYRE, False)] + [(n, y, REAR_OUT, REAR_TYRE, True) for n, y in zip('mr', REAR_AXLES)]
    fit_axles(m, axles, RADIUS, RIM, **ROAD)


make('traffic', build, __file__, paintable=False)
