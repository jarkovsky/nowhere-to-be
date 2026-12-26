# The tow truck: a recovery truck of the fifties. A rounded bonnet between separate wings, a
# short cab with a windscreen in two panes and two beacons on its roof, tool boxes either side
# of a short deck, a boom with a winch at its foot and a hook hanging from its head, and a
# wheel-lift folded up at the back.
# Blender -b --factory-startup -P models/towtruck.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.pickups import *  # noqa: E402,F403

PAINT = '#ffffff'
CREAM = '#eee4c8'
DECK = '#4a504b'
DRUM = '#6d726b'
CABLE = '#5a5f5a'
YELLOW = '#c9a24a'
FRAME = '#26292b'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.6, -1.6, 0.95
RADIUS, TYRE, RIM = 0.5, 0.4, 0.27
TYRES = dict(lugs=12, depth=0.03)
RIMS = dict(style='steel', colour=CREAM, windows=6)

# The front: where the bonnet and the cab begin and end, and the cab's heights.
NOSE, COWL, CAB_BACK = 2.5, 1.0, -0.42
SILL, BELT, ROOF, BOARD = 0.67, 1.58, 2.36, 0.65
CAB_HALF = 0.92

# The body behind the cab: tool boxes over the back wheels, and the deck between them.
BODY_FRONT, BODY_BACK, BODY_HALF = -0.56, -2.62, 1.16
BODY_FOOT, BODY_TOP, DECK_TOP, DECK_HALF = 0.86, 1.72, 0.9, 0.52

# The boom, from the pin at its foot to its head, and the hinge of the wheel-lift with the angle
# it stands folded at.
BOOM_FOOT, BOOM_HEAD = (0, -1.0, 1.19), (0, -2.72, 2.66)
LIFT_HINGE, LIFT_FOLDED = (0, -2.98, 0.76), -80.2


def body_cuts(solid, far):
    """The back arches, the deck between the tool boxes, and the boxes' doors."""
    arches([solid], [(REAR_AXLE, RADIUS)], half=0.66, rise=0.7, inner=0.58, far=far)
    bed_pocket(solid, BODY_FRONT + 0.5, BODY_BACK - 0.5, DECK_HALF, DECK_TOP, DECK)
    if far:
        return
    side, origin = side_plane(BODY_HALF, 0, 0)
    for front, back in ((-0.64, -1.55), (-1.63, -2.54)):
        door = [(back, 1.28, 0.03), (front, 1.28, 0.03), (front, 1.61, 0.03), (back, 1.61, 0.03)]
        window(solid, door, side, origin, 0.014, colour=PAINT)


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
    cab = old_front(m, PAINT, FRONT_AXLE, RADIUS, TRACK + TYRE / 2, NOSE, COWL, CAB_BACK, SILL, BELT, ROOF, BOARD, CAB_HALF)

    # The frame under it all, the push bumper with two rubber pads, and the cross member the
    # wheel-lift hangs from.
    chassis(m, 2.66, -2.98, 0.5, 0.8, colour=FRAME)
    bumper(m, 2.62, 0.18, 0.57, 0.21, 1.02, DARK)
    if not far:
        m.add('trim', mirrored(box((0.2, 0.07, 0.34), (0.62, 2.825, 0.7), RUBBER)))
    m.add('trim', box((1.3, 0.16, 0.26), (0, -2.92, 0.74), DARK))

    # The tool boxes and the deck between them, one solid, rounded along the tops of the boxes.
    m.add(
        'painted',
        panel(
            [(BODY_FRONT, BODY_FOOT), (BODY_FRONT, BODY_TOP), (BODY_BACK, BODY_TOP), (BODY_BACK, BODY_FOOT)],
            BODY_HALF,
            PAINT,
            far,
            edge=0.02,
            corners=[(lambda e: runs(e, 1) and abs(middle(e).x) > BODY_HALF - 1e-4 and middle(e).z > BODY_TOP - 0.01, 0.07, 3)],
            cuts=lambda solid: body_cuts(solid, far),
            pitch=0,
        ),
    )
    mud_flap(m, (0.95, -2.3, 0.88), (0.46, 0.44))
    if not far:
        for y in (-1.1, -2.1):
            m.add('trim', mirrored(box((0.03, 0.14, 0.04), (BODY_HALF + 0.008, y, 1.56), CHROME)))

    # The winch at the front of the deck: a drum of cable between two plates.
    m.add('trim', move(lathe([(0, -0.25), (0.15, -0.25), (0.15, 0.25), (0, 0.25)], 6 if far else 10, DRUM, axis=0), (0, -0.74, 1.12)))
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

    # The exhaust stack up behind the cab, with a cap on it.
    if not far:
        m.add('trim', pipe([(0.76, -0.49, 0.8), (0.76, -0.49, 2.54)], 0.05, CHROME, 8), 70)
        m.add('trim', box((0.13, 0.13, 0.03), (0.76, -0.49, 2.55), DARK))

    # The bar across the roof that the two beacons turn on, with small amber lamps between them.
    bar_y, bar_top = 0.5, ROOF + 0.07
    m.add('trim', box((1.24, 0.2, 0.11), (0, bar_y, bar_top - 0.055), DARK))
    beacon(m, (-0.4, bar_y, bar_top), 'lamp.amber.a')
    beacon(m, (0.4, bar_y, bar_top), 'lamp.amber.b')
    if not far:
        m.add('lamp.amber', mirrored(box((0.16, 0.03, 0.06), (0.13, bar_y + 0.105, bar_top - 0.05), AMBER)))
        # Amber lamps on the wings' noses and on the backs of the tool boxes.
        round_lamp(m, 'lamp.amber', (0.86, 2.225, 0.95), 0.05, 1, CHROME, AMBER, 0.03)
        m.add('lamp.amber', mirrored(box((0.11, 0.04, 0.07), (1.04, BODY_BACK - 0.012, 1.54), AMBER)))
        m.add('trim', mirrored(box((0.15, 0.03, 0.11), (1.04, BODY_BACK - 0.004, 1.54), DARK)))

    # The lamps at the back, on the tool boxes.
    round_lamp(m, 'lamp.tail', (0.83, BODY_BACK, 1.54), 0.08, -1, DARK, RED)
    square_lamp(m, 'lamp.reverse', (0.62, BODY_BACK, 1.54), (0.1, 0.1), -1, lens=WHITE)

    # Mirrors on long arms, and the door handles.
    if not far:
        for z in (1.72, 2.08):
            m.add('trim', mirrored(bar((0.86, 0.72, z), (1.2, 0.76, z + (0.07 if z < 1.9 else -0.07)), 0.035, 0.035, DARK)))
        m.add('trim', mirrored(soften(box((0.07, 0.17, 0.4), (1.22, 0.76, 1.92), DARK), 0.02, 1)))
        m.add('trim', mirrored(box((0.05, 0.012, 0.34), (1.22, 0.672, 1.92), SILVERED)))
    handle(m, (CAB_HALF - 0.002, -0.12, 1.45), 0.18, CHROME)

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

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    # The front plate is on the push bumper, between its pads, and the back one on the back of
    # the left-hand tool box.
    m.point('plate.front', (0, 2.801, 0.675))
    m.point('plate.rear', (-0.83, BODY_BACK - 0.001, 1.08), (0, 0, 180))
    m.point('hitch', (0, -3.1, 0.6), (0, 0, 180))
    m.point('winch', (0, 2.92, 0.5))
    m.point('lamp.beam', (0, cab['lamp'][1] + 0.05, cab['lamp'][2]))
    m.point('seat', (-0.42, 0.2, 1.3))
    m.point('rack', (0, 0.0, ROOF + 0.035))
    m.point('flag', (0.98, -2.48, BODY_TOP))
    m.point('teddy', (-0.42, 0.0, ROOF + 0.027))


make('garage', build, __file__)
