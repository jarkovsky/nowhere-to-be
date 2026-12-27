# The tow truck: a rounded American truck of the late forties. Its lamps sit in the noses of big
# separate wings, either side of five bright level bars; the bonnet is a long egg between them, the
# cab one rounded shell with a screen in two panes and two beacons on its roof. Behind it are tool
# lockers either side of a short deck, between domed back wings, a boom with a winch at its foot
# and a hook hanging from its head, and a wheel-lift folded up at the back.
# Blender -b --factory-startup -P models/towtruck.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import CHROME  # noqa: E402
from kit.vehicle.pickups import beacon, bed_pocket, spar  # noqa: E402
from kit.vehicle.trucks import BRIGHT, blade, capped_wheels, on_top, opened, rounded_front, rounded_wings, underneath  # noqa: E402

PAINT = '#ffffff'
CREAM = '#eee4c8'
DECK = '#4a504b'
DRUM = '#6d726b'
CABLE = '#5a5f5a'
YELLOW = '#c9a24a'
FRAME = '#26292b'

# The wheels, and how much higher than an everyday one this truck stands.
FRONT_AXLE, REAR_AXLE, TRACK = 1.59, -1.59, 0.785
RADIUS, TYRE, RIM = 0.43, 0.26, 0.245
LIFT = 0.14

# The body behind the cab: the lockers, and the deck between them.
BODY_FRONT, BODY_BACK, BODY_HALF = -0.54, -2.62, 0.74
BODY_FOOT, BODY_TOP, DECK_TOP, DECK_HALF = 0.60, 1.44, 0.9, 0.46

# The boom, from the pin at its foot to its head, and the hinge of the wheel-lift with the angle
# it stands folded at.
BOOM_FOOT, BOOM_HEAD = (0, -1.0, 1.19), (0, -2.72, 2.66)
LIFT_HINGE, LIFT_FOLDED = (0, -2.98, 0.76), -80.2

# The bumper: how high its middle is, and where its face is.
BUMPER, FACE = 0.62, 2.40


def lockers(m):
    """The tool lockers and the deck between them, one solid, rounded along the top, with a door ahead of each back wing and a long one over it."""
    far = m.far
    solid = box((BODY_HALF * 2, BODY_FRONT - BODY_BACK, BODY_TOP - BODY_FOOT), (0, (BODY_FRONT + BODY_BACK) / 2, (BODY_TOP + BODY_FOOT) / 2), PAINT)
    if not far:
        soften(solid, 0.05, 3, where=lambda e: all(v.co.z > BODY_TOP - 1e-4 for v in e.verts) and abs(e.verts[0].co.x - e.verts[1].co.x) < 1e-4)
    bed_pocket(solid, BODY_FRONT + 0.5, BODY_BACK - 0.5, DECK_HALF, DECK_TOP, DECK)
    arch = [(REAR_AXLE + 0.50 * math.cos(math.radians(a)), RADIUS + 0.50 * math.sin(math.radians(a))) for a in range(0, 181, 30 if far else 15)]
    opened(solid, [(arch[0][0], 0.1), *arch, (arch[-1][0], 0.1)], 0.60)
    m.add('painted', solid, 35)
    if far:
        return
    for front, back, low, high in ((-0.60, -1.02, 0.68, 1.33), (-1.10, -2.55, 1.19, 1.33)):
        size = (0.024, front - back, high - low)
        m.add('painted', mirrored(soften(box(size, (BODY_HALF + 0.006, (front + back) / 2, (low + high) / 2), PAINT), 0.008, 1, where=lambda e: all(v.co.x > BODY_HALF + 0.01 for v in e.verts))), 30)
    for y, z in ((-0.94, 1.10), (-1.46, 1.265), (-2.19, 1.265)):
        m.add('trim', mirrored(box((0.03, 0.035, 0.10) if z < 1.2 else (0.03, 0.12, 0.035), (BODY_HALF + 0.026, y, z), CHROME)))


def boom_solid(far):
    """The boom in its own frame, from the pin at its foot: the spar, the sheave at its head, the cable and the hook."""
    reach = Vector(BOOM_HEAD) - Vector(BOOM_FOOT)
    along = reach.normalized()
    solid = spar((0, 0, 0), reach, (0.2, 0.26), (0.15, 0.17), CREAM, edge=0 if far else 0.02)
    if far:
        return solid
    head = reach + along * 0.14
    # Cheeks either side of the sheave, the sheave, and a strap round the spar's foot.
    for x in (-0.085, 0.085):
        join(solid, box((0.025, 0.3, 0.26), (x, head.y + 0.02, head.z - 0.02), DARK))
    sheave = Vector((0, head.y, head.z - 0.03))
    join(solid, move(lathe([(0, -0.06), (0.1, -0.06), (0.1, 0.06), (0, 0.06)], 10, METAL, axis=0), sheave))
    join(solid, spar(along * 0.1, along * 0.3, (0.23, 0.29), (0.225, 0.28), DARK))
    join(solid, spar(along * 1.25, along * 1.4, (0.2, 0.235), (0.195, 0.228), DARK))
    # The cable from the winch over the sheave, down to the block and the hook.
    up = Vector((0, along.z, -along.y))
    join(solid, pipe([Vector((0, 0.3, 0.02)), sheave + up * 0.1], 0.014, CABLE, 5))
    drop = Vector((0, sheave.y - 0.1, sheave.z))
    join(solid, pipe([drop, drop - Vector((0, 0, 0.72))], 0.014, CABLE, 5))
    block = drop - Vector((0, 0, 0.76))
    join(solid, soften(box((0.11, 0.09, 0.13), block, DARK), 0.02, 1))
    hook = [block - Vector((0, 0, 0.05)), block - Vector((0, 0, 0.17)), block + Vector((0, 0.05, -0.23)), block + Vector((0, 0.12, -0.2)), block + Vector((0, 0.13, -0.13))]
    join(solid, pipe(hook, 0.02, METAL, 6))
    return solid


def build(m):
    far = m.far
    front = rounded_front(m, PAINT, FRONT_AXLE, LIFT, flat=5.0, deep=0.034, few=(200, 158, 158), signal='lamp.amber', signal_colour=AMBER)
    rounded_wings(m, PAINT, REAR_AXLE, LIFT, BODY_HALF - 0.02, few=130, flat=5.0)
    lockers(m)

    # The frame (far off it runs on to the bumper), the running boards, and the cross member that
    # the wheel-lift hangs from.
    underneath(m, (FRONT_AXLE, REAR_AXLE), RADIUS, TRACK, 2.34 if far else 2.12, -2.84, 0.46, 0.60, plain=True)
    m.add('trim', mirrored(box((0.250, 1.90, 0.075), (0.785, -0.130, 0.375 + LIFT), FRAME)))
    m.add('trim', box((0.52, 0.30, 0.26), (0, -2.85, 0.74), DARK))

    # A bright bumper with two rubber pads on it to push with.
    if far:
        m.add('trim', box((1.84, 0.07, 0.18), (0, FACE - 0.04, BUMPER), BRIGHT))
    else:
        pressed = [(-0.02, BUMPER - 0.095), (0.030, BUMPER - 0.088), (0.050, BUMPER), (0.030, BUMPER + 0.088), (-0.02, BUMPER + 0.095)]
        m.add('trim', blade(0.92, FACE - 0.05, 0.03, pressed, BRIGHT, facing=1, bow=0.075, corner=0.06, pieces=2), 40)
        m.add('trim', mirrored(soften(box((0.15, 0.10, 0.34), (0.42, FACE + 0.015, BUMPER), RUBBER), 0.02, 1)))
    mud_flap(m, (0.80, -2.36, 0.56), (0.27, 0.30))

    # The winch at the front of the deck: a drum of cable between two plates.
    m.add('trim', move(lathe([(0, -0.25), (0.15, -0.25), (0.15, 0.25), (0, 0.25)], 6 if far else 12, DRUM, axis=0), (0, -0.74, 1.12)))
    if not far:
        for x in (-0.27, 0.27):
            m.add('trim', box((0.04, 0.38, 0.4), (x, -0.74, 1.09), DARK))
        for x in (-0.22, 0.22):
            m.add('trim', move(lathe([(0, -0.015), (0.19, -0.015), (0.19, 0.015), (0, 0.015)], 10, DARK, axis=0), (x, -0.74, 1.12)))
        # The boom's foot between two cheeks on a pin, and the ram that holds it up.
        for x in (-0.15, 0.15):
            m.add('trim', box((0.06, 0.5, 0.44), (x, BOOM_FOOT[1], 1.1), DARK))
        m.add('trim', move(lathe([(0, -0.21), (0.06, -0.21), (0.06, 0.21), (0, 0.21)], 8, METAL, axis=0), BOOM_FOOT))
        m.add('trim', box((0.26, 0.22, 0.08), (0, -2.07, 0.93), DARK))
        m.add('trim', pipe([(0, -2.07, 0.92), (0, -2.08, 1.62)], 0.07, DARK, 8), 70)
        m.add('trim', pipe([(0, -2.08, 1.6), (0, -2.09, 2.04)], 0.035, CHROME, 6), 70)
    else:
        m.add('trim', box((0.36, 0.5, 0.4), (0, BOOM_FOOT[1], 1.08), DARK))
    m.stand('boom', boom_solid(far), BOOM_FOOT)
    m.point('boom.hook', (0, -1.94, 0.63), parent='boom')

    # The exhaust stack up between the cab and the lockers, with a cap on it.
    if not far:
        m.add('trim', pipe([(0.66, -0.445, 0.66), (0.66, -0.445, 2.22)], 0.042, CHROME, 8), 70)
        m.add('trim', box((0.115, 0.115, 0.025), (0.66, -0.445, 2.23), DARK))

    # The bar across the roof that the two beacons turn on.
    roof = lambda x, y: on_top(front['cab'], x, y)  # noqa: E731
    bar_y = 0.40
    bar_top = roof(0, bar_y) + 0.06
    deep = 0.17 if far else 0.05
    m.add('trim', box((1.04, 0.14, deep), (0, bar_y, bar_top - deep / 2), DARK))
    if not far:
        m.add('trim', mirrored(box((0.06, 0.10, 0.12), (0.46, bar_y, bar_top - 0.09), DARK)))
    beacon(m, (-0.36, bar_y, bar_top), 'lamp.amber.a')
    beacon(m, (0.36, bar_y, bar_top), 'lamp.amber.b')

    # The lamps at the back, down the ends of the lockers.
    x = (BODY_HALF + DECK_HALF) / 2
    round_lamp(m, 'lamp.tail', (x, BODY_BACK, 1.29), 0.075, -1, BRIGHT, RED)
    square_lamp(m, 'lamp.reverse', (x, BODY_BACK, 1.125), (0.11, 0.08), -1, lens=WHITE)
    if not far:
        m.add('lamp.amber', mirrored(box((0.11, 0.03, 0.06), (x, BODY_BACK - 0.012, 1.01), AMBER)))

        # Round mirrors on long arms, and the door handles.
        m.add('trim', mirrored(pipe([(0.770, 0.770, 1.27 + LIFT), (1.000, 0.750, 1.330 + LIFT)], 0.012, BRIGHT, 5)), 70)
        m.add('trim', mirrored(move(lathe([(0, 0), (0.092, 0), (0.088, 0.016), (0, 0.042)], 12, BRIGHT, axis=1), (1.005, 0.735, 1.350 + LIFT))), 50)
        m.add('trim', mirrored(box((0.030, 0.150, 0.026), (0.826, -0.033, 1.215 + LIFT), BRIGHT)))

    # The wheel-lift: an arm hinged on the cross member, drawn lying flat and stood folded up,
    # with a slide inside it that carries the crossbar and a fork at each end.
    turned = (LIFT_FOLDED, 0, 0)
    hinge = lathe([(0, -0.16), (0.1, -0.16), (0.1, 0.16), (0, 0.16)], 6 if far else 10, DARK, axis=0)
    if not far:
        join(hinge, mirrored(box((0.03, 0.3, 0.22), (0.135, -0.1, 0), DARK)))
    m.stand('lift', hinge, LIFT_HINGE, turn=turned)
    arm = box((0.24, 0.95, 0.18), (0, -0.475, 0), PAINT)
    m.stand('lift.painted', arm if far else soften(arm, 0.02, 1), (0, 0, 0), parent='lift')
    slide = box((0.16, 1.0, 0.12), (0, -0.45, 0), DECK)
    cross = box((2.24, 0.12, 0.1), (0, -1.0, 0), YELLOW)
    join(slide, cross if far else soften(cross, 0.015, 1))
    for side in (-1, 1):
        join(slide, box((0.08, 0.62, 0.08), (side * 0.66, -1.31, -0.01), YELLOW))
        join(slide, box((0.5, 0.08, 0.07), (side * 0.9, -1.62, -0.01), YELLOW))
    m.stand('lift.slide', slide, (0, 0, 0), parent='lift')
    m.point('lift.fork', (0, -1.32, 0.04), parent='lift.slide')

    # A tow ball under the cross member.
    if not far:
        m.add('trim', box((0.1, 0.2, 0.04), (0, -3.0, 0.585), DARK))
        m.add('trim', move(lathe([(0, 0), (0.025, 0), (0.025, 0.04), (0.05, 0.06), (0.05, 0.1), (0.03, 0.13), (0, 0.13)], 8, METAL, axis=2), (0, -3.06, 0.6)))

    capped_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, CREAM, sides=20, grooves=2)

    # The front plate is on the bumper, between its pads, and the back one on the end of the deck,
    # beside the wheel-lift.
    m.point('plate.front', (0, FACE + 0.001, BUMPER))
    m.point('plate.rear', (-0.49, BODY_BACK - 0.001, 0.76), (0, 0, 180))
    m.point('hitch', (0, -3.1, 0.6), (0, 0, 180))
    m.point('winch', (0, FACE + 0.10, 0.46))
    m.point('lamp.beam', (0, front['lamp'][1] + 0.02, front['lamp'][2]))
    m.point('seat', (-0.36, 0.24, 1.35))
    m.point('rack', (0, 0.06, roof(0, 0.06) + 0.02))
    m.point('flag', (0.60, -2.50, BODY_TOP))
    m.point('teddy', (-0.32, 0.10, roof(-0.32, 0.10)))


make('garage', build, __file__)
