# A tracked excavator of about twenty tonnes: an undercarriage on two crawler tracks, a house that
# slews on it with the cab on the left, the engine behind and a counterweight at the tail, and an
# arm of boom, stick and bucket worked by hydraulic rams.
#
#   under              the undercarriage, standing on the ground
#   upper              the house: turns about Y on the slew ring, 1.15 m up
#   boom, stick, bucket   each turns about X on its pin; their own -Z runs from pin to pin
#   link.guide, link.tip  the two links that carry the bucket ram's push round to the bucket
#   ram.<joint>.body, ram.<joint>.rod   a ram's two halves, each on its own pin, its length along
#                      its own -Z: aim each at the other's pin and they stay one ram
#   painted, painted.boom, painted.stick   the panels that take the machine's paint
#   bucket.tip, bucket.inside   the middle of the teeth, and where a load sits
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Angles are as the game has always had them: the boom's against the level, the stick's against the
# boom, the bucket's against the stick, each positive upwards. The file stands at rest with its
# bucket on the ground before it.
#
# Build it with: blender -b --factory-startup -P models/excavator.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit.works.base import add_mesh, add_point, bake_shade, darken_low, export, start
from kit.works.plant import DARK, GLASS, RED, STEEL, aimed, apart, beacon, lamp, pin, plus, ram_body, ram_rod, ram_halves, side_frame, slats, track, turned
from kit.works.solids import ABOVE, FRONT, SIDE, Shape, along_x, arc, capsule, hull, ring, rounded

PAINT = '#ffffff'
PAINT_DARK = '#cfcfcf'
BUCKET = '#41464a'
EDGE = '#8d9294'
TOOTH = '#6c7275'
TREAD = '#3a3e41'

# The undercarriage.
TRACK_X, TRACK_WIDTH, TRACK_RADIUS, GROUSER = 1.22, 0.62, 0.42, 0.035
AXLE = TRACK_RADIUS + GROUSER
TRACK_Y = 1.66
#: How high the house's own origin is, on the slew axis.
DECK = 1.15
#: The arm stands this far right of the middle, clear of the cab.
ARM_X = 0.35
#: The boom's foot pin, and the lengths of the boom and the stick from pin to pin.
FOOT = (1.0, DECK + 1.0)
BOOM, STICK = 4.6, 3.0
#: Where the file stands, and how far each joint was made to turn.
REST = {'boom': 0.40, 'stick': -1.85, 'bucket': 1.0}
REACH = {'boom': (-0.35, 1.05), 'stick': (-2.6, -0.3), 'bucket': (-1.5, 1.55)}

# The rams' pins, each in the frame of the part that carries it (forward, up).
BOOM_RAM_FOOT = (1.55, DECK + 0.30)
BOOM_RAM_ROD = (2.15, 0.40)
STICK_RAM_FOOT = (1.74, 1.11)
STICK_RAM_ROD = (-0.60, 0.20)
BUCKET_RAM_FOOT = (0.47, 0.67)
#: The guide link's pin on the stick and its length, the tip link's length, and where the tip
#: link's pin sits on the bucket: how far from the bucket's own pin and at what angle.
GUIDE, GUIDE_LENGTH, TIP_LENGTH = (2.56, 0.02), 0.58, 0.56
EAR, EAR_ANGLE = 0.42, math.radians(55)
#: The bucket's teeth point this far below its own forward axis, as the old one's did.
TEETH = math.radians(-30)
BUCKET_WIDTH = 1.05

CAB = (-1.34, -0.38)


def frame(at, angle=0.0):
    """A frame in the arm's plane: its origin at the side-view point `at`, its forward lifted by `angle`."""
    return side_frame(at, angle, ARM_X)


def aim(start, end):
    """The frame of a ram's half: on its pin at `start`, pointing at the other pin."""
    return aimed(start, end, ARM_X)


def stance(boom, stick, bucket):
    """Where the arm's pins are in model space, seen from the side, with the joints at these angles."""
    elbow = plus(FOOT, turned((BOOM, 0), boom))
    wrist = plus(elbow, turned((STICK, 0), boom + stick))
    on_boom = lambda point: plus(FOOT, turned(point, boom))
    on_stick = lambda point: plus(elbow, turned(point, boom + stick))
    on_bucket = lambda point: plus(wrist, turned(point, boom + stick + bucket))
    # The linkage: the guide link swings on the stick, the tip link on the bucket's ear, and they
    # meet at the pin the ram pushes, on the side away from the stick.
    guide = on_stick(GUIDE)
    ear = on_bucket(turned((EAR, 0), EAR_ANGLE))
    span = apart(guide, ear)
    along = (GUIDE_LENGTH ** 2 - TIP_LENGTH ** 2 + span ** 2) / (2 * span)
    off = math.sqrt(GUIDE_LENGTH ** 2 - along ** 2)
    way = ((ear[0] - guide[0]) / span, (ear[1] - guide[1]) / span)
    knuckle = (guide[0] + way[0] * along - way[1] * off, guide[1] + way[1] * along + way[0] * off)
    return {
        'elbow': elbow, 'wrist': wrist, 'guide': guide, 'ear': ear, 'knuckle': knuckle,
        'boom.foot': BOOM_RAM_FOOT, 'boom.rod': on_boom(BOOM_RAM_ROD),
        'stick.foot': on_boom(STICK_RAM_FOOT), 'stick.rod': on_stick(STICK_RAM_ROD),
        'bucket.foot': on_stick(BUCKET_RAM_FOOT), 'bucket.rod': knuckle,
    }


def ram_lengths(joint):
    """How long the cylinder and the rod of the ram at `joint` must be to stay one inside the
    other through the joint's whole turn."""
    low, high = REACH[joint]
    spans = []
    for k in range(41):
        angles = dict(REST)
        angles[joint] = low + (high - low) * k / 40
        pins = stance(**angles)
        spans.append(apart(pins[joint + '.foot'], pins[joint + '.rod']))
    return ram_halves(joint, spans)


def undercarriage(shape):
    for side in (-1, 1):
        x = side * TRACK_X
        track(shape, x, TRACK_WIDTH, (TRACK_Y, AXLE), (-TRACK_Y, AXLE), TRACK_RADIUS, 40, bar=GROUSER, bar_colour=TREAD)
        if shape.simple:
            continue
        # The side frame the rollers hang from, inside the belt.
        shape.prism(
            rounded([(-1.46, 0.26), (1.46, 0.26), (1.56, 0.44, 0.06), (1.34, 0.66, 0.08), (-1.3, 0.66, 0.08), (-1.54, 0.5, 0.06)]),
            x - 0.2, x + 0.2, STEEL, SIDE, 0.02)
        # The idler at the front, the toothed sprocket at the back with its drive in a dome.
        shape.cylinder((x - 0.09, TRACK_Y, AXLE), (x + 0.09, TRACK_Y, AXLE), 0.34, STEEL, 16, 0.02)
        shape.cylinder((x - 0.14, TRACK_Y, AXLE), (x + 0.14, TRACK_Y, AXLE), 0.12, DARK, 10, 0.015)
        teeth = 11
        star = [
            (-TRACK_Y + (0.365 if k % 2 else 0.3) * math.cos(math.pi * k / teeth),
             AXLE + (0.365 if k % 2 else 0.3) * math.sin(math.pi * k / teeth))
            for k in range(teeth * 2)
        ]
        shape.prism(star, x - 0.05, x + 0.05, STEEL)
        shape.lathe(
            [(0.25, -0.12), (0.25, 0.15, True), (0.19, 0.235, True), (0, 0.26, True)], DARK, 12,
            (x, -TRACK_Y, AXLE), (side, 0, 0))
        for y in (-1.2, -0.72, -0.24, 0.24, 0.72, 1.2):
            shape.cylinder((x - 0.16, y, 0.19), (x + 0.16, y, 0.19), 0.085, DARK, 8)
        for y in (-0.6, 0.6):
            shape.cylinder((x - 0.1, y, 0.735), (x + 0.1, y, 0.735), 0.065, DARK, 8)
        for y0, y1 in ((0.35, 0.85), (-0.85, -0.35)):
            shape.box((min(side * 0.7, side * 1.04), y0, 0.42), (max(side * 0.7, side * 1.04), y1, 0.7), STEEL, 0.03)
    shape.box((-0.8, -0.95, 0.4), (0.8, 0.95, 0.92), STEEL, 0.04)
    shape.cylinder((0, 0, 0.88), (0, 0, DECK + 0.015), 0.74, DARK, 20, 0.02)


def rake(z):
    """How far forward the cab's sloping front is at height `z`."""
    return 1.30 - 0.17 * (z - 1.90) / 1.08


def house(paint, trim, glass, head, amber, tail):
    """The house: deck, counterweight, engine cover, tank, cab and the bracket the boom stands in."""
    simple = paint.simple
    trim.prism(
        [(-1.36, -1.9), (1.36, -1.9), (1.36, 1.3), (0.82, 1.3), (0.82, 1.72), (-0.12, 1.72), (-0.12, 1.34), (-1.36, 1.34)],
        DECK + 0.02, DECK + 0.19, STEEL, ABOVE, 0.02)
    # The counterweight, round the tail as the house swings.
    paint.prism([(-1.36, -1.84), (1.36, -1.84)] + arc((0, 0), 2.46, -56.4, -123.6, 4 if simple else 8), 1.21, 2.3, PAINT_DARK, ABOVE, 0.07)
    # The engine cover, across the whole width behind the cab.
    paint.prism(rounded([(-1.36, 1.33), (1.36, 1.33), (1.36, 2.38, 0.14), (-1.36, 2.38, 0.14)], 2), -1.86, -0.49, PAINT, FRONT, 0.03)
    # The tanks down the right-hand side, stepped at the front.
    paint.prism(
        rounded([(-0.49, 1.33), (1.26, 1.33), (1.26, 1.74, 0.03), (1.02, 2.12, 0.12), (-0.49, 2.12)], 2),
        0.86, 1.36, PAINT, SIDE, 0.035)
    paint.box((-0.4, -0.49, 1.33), (0.86, 0.36, 1.78), PAINT, 0.03)
    for side in (-1, 1):
        paint.prism(
            rounded([(0.34, 1.33), (1.7, 1.33), (1.72, 1.58, 0.08), (1.22, 2.35, 0.2), (0.8, 2.35, 0.2), (0.34, 1.74)], 2),
            ARM_X + side * 0.26, ARM_X + side * 0.32, PAINT, SIDE, 0.015)
    # The cab: a tall box of glass with a raked front.
    paint.prism(
        rounded([(-0.5, 1.33), (1.3, 1.33), (1.3, 1.9), (rake(2.98), 2.98, 0.14), (-0.5, 2.98, 0.1)], 2),
        CAB[0], CAB[1], PAINT, SIDE, 0.035)
    left, right = CAB
    slope = Vector((0, 1.08, 0.17)).normalized()
    panes = [
        # The windscreen and the low pane under it.
        ([(left + 0.08, rake(z), z) for z in (1.99, 2.84)] + [(right - 0.08, rake(z), z) for z in (2.84, 1.99)], slope),
        ([(left + 0.08, 1.3, 1.43), (left + 0.08, 1.3, 1.83), (right - 0.08, 1.3, 1.83), (right - 0.08, 1.3, 1.43)], (0, 1, 0)),
        # The door: its window, the pane low in it, and the quarter light behind.
        ([(left, 0.0, 2.0), (left, rake(2.0) - 0.1, 2.0), (left, rake(2.84) - 0.1, 2.84), (left, 0.0, 2.84)], (-1, 0, 0)),
        ([(left, 0.36, 1.45), (left, 1.17, 1.45), (left, 1.17, 1.9), (left, 0.36, 1.9)], (-1, 0, 0)),
        ([(left, -0.4, 2.0), (left, -0.1, 2.0), (left, -0.1, 2.84), (left, -0.4, 2.84)], (-1, 0, 0)),
        # The side towards the arm, the back above the engine cover, and the roof light.
        ([(right, -0.4, 1.9), (right, rake(1.9) - 0.1, 1.9), (right, rake(2.84) - 0.1, 2.84), (right, -0.4, 2.84)], (1, 0, 0)),
        ([(left + 0.1, -0.5, 2.47), (right - 0.1, -0.5, 2.47), (right - 0.1, -0.5, 2.84), (left + 0.1, -0.5, 2.84)], (0, -1, 0)),
        ([(left + 0.17, -0.2, 2.98), (right - 0.17, -0.2, 2.98), (right - 0.17, 0.7, 2.98), (left + 0.17, 0.7, 2.98)], (0, 0, 1)),
    ]
    for corners, facing in panes[:6] if simple else panes:
        glass.pane(corners, facing, GLASS)
    if simple:
        return

    trim.cylinder((ARM_X - 0.52, *BOOM_RAM_FOOT), (ARM_X + 0.52, *BOOM_RAM_FOOT), 0.05, STEEL, 10, 0.012)
    # On the engine cover: the exhaust, the air cleaner, grilles down both sides, two seams.
    trim.cylinder((0.75, -1.45, 2.36), (0.75, -1.45, 2.6), 0.085, DARK, 10, 0.015)
    trim.cylinder((0.75, -1.45, 2.58), (0.75, -1.45, 3.02), 0.05, DARK, 8)
    trim.cylinder((-0.72, -1.5, 2.36), (-0.72, -1.5, 2.62), 0.08, DARK, 10)
    trim.cylinder((-0.72, -1.5, 2.6), (-0.72, -1.5, 2.69), 0.105, DARK, 10, 0.02)
    for side in (-1, 1):
        slats(trim, (side * 1.36, -1.74, 1.6), (0, 0.78, 0), (0, 0, 0.56), 6, 0.012, facing=(side, 0, 0))
    for y in (-1.38, -0.92):
        trim.pane([(-1.16, y, 2.38), (1.16, y, 2.38), (1.16, y + 0.014, 2.38), (-1.16, y + 0.014, 2.38)], (0, 0, 1), DARK, 0.004)
    # A rail along the tanks, a step plate on their front, a mirror on a post.
    trim.pipe([(0.92, -0.38, 2.1), (0.92, -0.38, 2.46), (0.92, 0.84, 2.46), (0.92, 0.84, 2.1)], 0.02, DARK)
    trim.pane([(0.9, 1.04, 1.74), (1.32, 1.04, 1.74), (1.32, 1.24, 1.74), (0.9, 1.24, 1.74)], (0, 0, 1), DARK, 0.008)
    trim.pipe([(1.28, 0.9, 2.1), (1.28, 0.9, 2.5), (1.4, 1.0, 2.56)], 0.016, DARK)
    trim.box((1.38, 0.97, 2.44), (1.42, 1.13, 2.72), DARK, 0.012)
    # On the cab: a mirror, a grab rail by the door, two lamps over the windscreen, the beacon.
    trim.pipe([(left + 0.02, 1.12, 2.5), (left - 0.16, 1.2, 2.56)], 0.016, DARK)
    trim.box((left - 0.2, 1.15, 2.42), (left - 0.16, 1.31, 2.7), DARK, 0.012)
    trim.pipe([(left - 0.01, -0.07, 1.6), (left - 0.07, -0.07, 1.66), (left - 0.07, -0.07, 2.3), (left - 0.01, -0.07, 2.36)], 0.014, DARK)
    # The door's edge and its handle.
    trim.pane([(left, -0.06, 1.4), (left, -0.045, 1.4), (left, -0.045, 2.9), (left, -0.06, 2.9)], (-1, 0, 0), DARK, 0.004)
    trim.box((left - 0.03, 0.04, 1.86), (left + 0.01, 0.2, 1.91), DARK, 0.01)
    for x in (left + 0.2, right - 0.2):
        lamp(trim, head, (x, rake(3.05) + 0.02, 3.05), (0, 1, -0.12), 0.07, 0.1, square=True)
    lamp(trim, head, (1.11, 1.27, 1.56), (0, 1, 0), 0.07, 0.06, square=True)
    beacon(trim, amber, (left + 0.24, -0.26, 2.98))
    for side in (-1, 1):
        # Two small red lamps on the round of the counterweight.
        out = Vector((side * 0.4065, -0.9137, 0))
        lamp(trim, tail, out * 2.49 + Vector((0, 0, 1.95)), out, 0.055, 0.05, lit=RED)


def boom_parts(paint, trim):
    """The boom in its own frame: its foot pin at the origin, the stick's pin BOOM along +Y."""
    paint.prism(
        rounded([(-0.22, 0.21, 0.2), (1.75, 0.98, 0.4), (3.86, 0.31), (3.8, -0.06), (2.1, 0.36, 1.4), (-0.22, -0.21, 0.2)], 4),
        -0.22, 0.22, PAINT, SIDE, 0.025)
    for side in (-1, 1):
        # The fork the stick hangs in.
        paint.prism(hull(ring((BOOM, 0), 0.17, 'nose', 14) + [(3.35, 0.03), (3.35, 0.47)]), side * 0.19, side * 0.25, PAINT, SIDE, 0.012)
    if paint.simple:
        return
    for side in (-1, 1):
        # The lugs of the stick's ram on its back, and the bosses of its own rams on its sides.
        paint.prism(
            rounded([(1.28, 0.76), (2.1, 0.84), (1.9, 1.21, 0.09), (1.6, 1.21, 0.09)], 2),
            side * 0.085, side * 0.13, PAINT, SIDE, 0.01)
        paint.cylinder((side * 0.2, *BOOM_RAM_ROD), (side * 0.275, *BOOM_RAM_ROD), 0.12, PAINT, 12, 0.015)
    pin(trim, (0, 0), -0.36, 0.36, 0.07)
    pin(trim, BOOM_RAM_ROD, -0.5, 0.5, 0.05)
    pin(trim, STICK_RAM_FOOT, -0.16, 0.16, 0.045)
    pin(trim, (BOOM, 0), -0.29, 0.29, 0.06)
    # Two hoses along its left side, over the knee and down to the stick.
    for drop in (0.0, 0.07):
        trim.pipe([(-0.235, 0.5, 0.3 - drop), (-0.235, 1.72, 0.8 - drop), (-0.235, 3.3, 0.36 - drop)], 0.018, DARK)


def stick_parts(paint, trim):
    """The stick in its own frame: its pin on the boom at the origin, the bucket's pin STICK along +Y."""
    paint.prism(
        hull(ring((STICK, 0), 0.11, 'nose', 14) + [(-0.3, -0.02), (0.0, -0.17), (0.3, 0.56), (-0.3, 0.4)]),
        -0.16, 0.16, PAINT, SIDE, 0.022)
    if paint.simple:
        return
    for side in (-1, 1):
        # The tail its ram pushes, and the lugs of the bucket's ram on its front.
        paint.prism(
            rounded([(-0.12, -0.04), (-0.12, 0.44), (-0.56, 0.38, 0.1), (-0.76, 0.22, 0.1), (-0.66, 0.04, 0.1)], 2),
            side * 0.1, side * 0.16, PAINT, SIDE, 0.012)
        paint.prism(
            rounded([(0.14, 0.5), (0.82, 0.42), (0.58, 0.77, 0.08), (0.36, 0.77, 0.08)], 2),
            side * 0.085, side * 0.13, PAINT, SIDE, 0.01)
    pin(trim, STICK_RAM_ROD, -0.19, 0.19, 0.045)
    pin(trim, BUCKET_RAM_FOOT, -0.16, 0.16, 0.04)
    pin(trim, GUIDE, -0.22, 0.22, 0.045)
    pin(trim, (STICK, 0), -0.33, 0.33, 0.055)


#: The bucket is drawn on two axes of its own: along the line from its pin to its teeth, and
#: square to that, into its bowl.
ALONG = (math.cos(TEETH), math.sin(TEETH))
INTO = (-ALONG[1], ALONG[0])


def bowl(s, d):
    """A point of the bucket's side view, given along the line to its teeth and into its bowl."""
    return (s * ALONG[0] + d * INTO[0], s * ALONG[1] + d * INTO[1])


#: The bucket's skin from its top lip round the heel and along the floor to the cutting edge.
SKIN = [(0.17, -0.02), (0.11, 0.38), (0.2, 0.55), (0.36, 0.63), (0.5, 0.6), (1.0, 0.04)]
FLOOR = (Vector(SKIN[5]) - Vector(SKIN[4])).normalized()
INWARD = Vector((FLOOR.y, -FLOOR.x))
#: Where the teeth end, on the bucket's own axes.
TIP = Vector(SKIN[5]) + FLOOR * 0.14 + INWARD * 0.005


def bucket_parts(shape):
    """The bucket in its own frame: its pin at the origin."""
    half = BUCKET_WIDTH / 2
    inner = [(0.2, -0.02), (0.145, 0.37), (0.225, 0.52), (0.36, 0.59), (0.485, 0.565), (0.97, 0.02)]
    heel = (False, True, True, True, False, False)
    skin = [bowl(*p) + (i in (1, 2, 3, 4), heel[i]) for i, p in enumerate(SKIN)]
    lining = [bowl(*p) + (i in (1, 2, 3, 4), i in (2, 3, 4)) for i, p in enumerate(inner)]
    if shape.simple:
        shape.prism([p[:2] for p in skin], -half, half, BUCKET)
        return
    shape.prism(skin + lining[::-1], -half + 0.035, half - 0.035, BUCKET, SIDE)
    cheek = skin + [bowl(0.66, 0.1) + (False, False), bowl(0.34, 0.07) + (False, False)]
    for side in (-1, 1):
        shape.prism(cheek, side * (half - 0.035), side * half, BUCKET, SIDE, 0.012)
        # The ears it hangs by, outside the stick and both links.
        shape.prism(
            hull(ring((0, 0), 0.13, 'pin') + ring(turned((EAR, 0), EAR_ANGLE), 0.1, 'ear') + [bowl(0.15, -0.1), bowl(0.13, 0.54)]),
            side * 0.27, side * 0.32, BUCKET, SIDE, 0.012)
    shape.cylinder((-half, *bowl(0.2, 0.0)), (half, *bowl(0.2, 0.0)), 0.05, BUCKET, 8)
    # The cutting edge along the lip of the floor, and five teeth on it.
    at = lambda along, into: tuple(Vector(SKIN[5]) + FLOOR * along + INWARD * into)
    shape.prism([bowl(*at(-0.2, -0.012)), bowl(*at(0.045, -0.012)), bowl(*at(0.0, 0.04)), bowl(*at(-0.2, 0.045))], -half - 0.012, half + 0.012, EDGE, SIDE)
    for k in range(5):
        x = (k - 2) * 0.22
        shape.prism([bowl(*at(-0.1, -0.03)), bowl(*TIP), bowl(*at(-0.1, 0.06))], x - 0.045, x + 0.045, TOOTH, SIDE)


start()
pins = stance(**REST)
lift, fold, curl = REST['boom'], REST['boom'] + REST['stick'], REST['boom'] + REST['stick'] + REST['bucket']
boom_at, stick_at, bucket_at = frame(FOOT, lift), frame(pins['elbow'], fold), frame(pins['wrist'], curl)

shape = Shape()
undercarriage(shape)
under = add_mesh('under', shape)

paint, trim, glass, head, amber, tail = (Shape() for _ in range(6))
house(paint, trim, glass, head, amber, tail)
pivot = (0, 0, DECK)
upper = add_mesh('upper', trim, pivot, under)
painted = add_mesh('painted', paint, pivot, upper)
windows = add_mesh('glass', glass, pivot, upper)
lamps = [add_mesh(name, lit, pivot, upper) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]

paint, trim = Shape(), Shape()
boom_parts(paint, trim)
boom = add_mesh('boom', trim, parent=upper, frame=boom_at)
boom_paint = add_mesh('painted.boom', paint, parent=boom, frame=boom_at)

paint, trim = Shape(), Shape()
stick_parts(paint, trim)
stick = add_mesh('stick', trim, parent=boom, frame=stick_at)
stick_paint = add_mesh('painted.stick', paint, parent=stick, frame=stick_at)

shape = Shape()
bucket_parts(shape)
bucket = add_mesh('bucket', shape, parent=stick, frame=bucket_at)
teeth = bowl(*TIP)
floor = bowl(*FLOOR)
add_point('bucket.tip', parent=bucket, frame=bucket_at @ Matrix.Translation((0, *teeth)) @ along_x(math.atan2(floor[1], floor[0])))
add_point('bucket.inside', parent=bucket, frame=bucket_at @ Matrix.Translation((0, *bowl(0.52, 0.27))) @ along_x(TEETH + math.pi))

# The links, each a pair of bars: the guide's outside the stick, the tip's outside those.
shape = Shape()
for side in (-1, 1):
    shape.prism(capsule((0, 0), (GUIDE_LENGTH, 0), 0.055), side * 0.17, side * 0.21, STEEL, SIDE, 0.01)
pin(shape, (GUIDE_LENGTH, 0), -0.27, 0.27, 0.04, DARK)
guide_at = aim(pins['guide'], pins['knuckle'])
guide = add_mesh('link.guide', shape, parent=stick, frame=guide_at)
shape = Shape()
for side in (-1, 1):
    shape.prism(capsule((0, 0), (TIP_LENGTH, 0), 0.055), side * 0.22, side * 0.26, STEEL, SIDE, 0.01)
    pin(shape, (0, 0), min(side * 0.21, side * 0.33), max(side * 0.21, side * 0.33), 0.04, DARK)
tip = add_mesh('link.tip', shape, parent=bucket, frame=aim(pins['ear'], pins['knuckle']))

# The rams: two beside the boom, one on its back for the stick, one on the stick for the bucket.
rams = []
for joint, radius, x, foot_on, rod_on in (
    ('boom', 0.085, (-0.42, 0.42), upper, boom),
    ('stick', 0.085, (0.0,), boom, stick),
    ('bucket', 0.075, (0.0,), stick, guide),
):
    body, rod = ram_lengths(joint)
    shape = Shape()
    ram_body(shape, body, radius, x)
    rams.append(add_mesh('ram.%s.body' % joint, shape, parent=foot_on, frame=aim(pins[joint + '.foot'], pins[joint + '.rod'])))
    shape = Shape()
    ram_rod(shape, rod, radius * 0.55, x)
    rams.append(add_mesh('ram.%s.rod' % joint, shape, parent=rod_on, frame=aim(pins[joint + '.rod'], pins[joint + '.foot'])))

# The shade: what stands still is shaded by all that stands with it, what moves by itself alone.
bake_shade([under], [under, upper, painted])
bake_shade([upper, painted, windows] + lamps, [upper, painted, windows, under], floor=False)
bake_shade([boom, boom_paint], floor=False)
bake_shade([stick, stick_paint], floor=False)
for node in [bucket, guide, tip] + rams:
    bake_shade([node], floor=False)
darken_low(painted, DECK + 0.1, DECK + 0.7, 0.08)

# The far shape, part by part.
shape = Shape(simple=True)
undercarriage(shape)
far = [add_mesh('far', shape)]
paint, trim, glass = Shape(simple=True), Shape(simple=True), Shape(simple=True)
house(paint, trim, glass, None, None, None)
far.append(add_mesh('far.upper', trim, pivot))
far.append(add_mesh('far.painted', paint, pivot))
far.append(add_mesh('far.glass', glass, pivot))
paint = Shape(simple=True)
boom_parts(paint, None)
far.append(add_mesh('far.painted.boom', paint, frame=boom_at))
paint = Shape(simple=True)
stick_parts(paint, None)
far.append(add_mesh('far.painted.stick', paint, frame=stick_at))
shape = Shape(simple=True)
bucket_parts(shape)
far.append(add_mesh('far.bucket', shape, frame=bucket_at))
bake_shade(far[:4], floor=True)
for node in far[4:]:
    bake_shade([node], floor=False)

print('REACH ' + ', '.join('%s %.2f to %.2f (rests at %.2f)' % (joint, *REACH[joint], REST[joint]) for joint in REACH))
export('machine', __file__)
