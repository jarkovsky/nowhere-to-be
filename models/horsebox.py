# The horse box: a small lorry with a square cream cab over its front wheels and a tall maroon box that
# reaches forward over the cab roof, a ramp door at the back, and a horse looking out of a
# hatch on either side.
# Blender -b --factory-startup -P models/horsebox.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import axle_blocks, boxy_cab, fit_road_wheels  # noqa: E402
from kit.vehicle.lorries import axle, rails  # noqa: E402
from kit.vehicle.pickups import *  # noqa: E402,F403

CREAM = '#efe6cc'
MAROON = '#6e3b33'
RAMP = '#5c302a'
HATCH = '#2a2522'
HALTER = '#b8402e'
EYE = '#17181a'
BUMPER = '#8e8b80'
BRIGHT = '#b8bcb5'
FRAME = '#26292b'
BLAZE = '#f2efe6'
MANE = '#2b211b'
MUZZLE = '#33271f'
COATS = {-1: '#7a4f2e', 1: '#3d2a1f'}

# The wheels: single in front, twinned behind.
FRONT_AXLE, REAR_AXLE = 2.325, -2.325
RADIUS, RIM = 0.48, 0.27

# The box: its front wall and its back, the nose of the part over the cab, its floor and roof,
# and where the hatches are.
BOX_FRONT, BOX_BACK, PEAK, BOX_HALF = 1.84, -3.45, 3.0, 1.175
BOX_FLOOR, PEAK_FLOOR, BOX_TOP = 1.0, 2.72, 3.34
HATCH_AT, HATCH_FOOT, HATCH_TOP = 0.525, 2.38, 3.0


def box_cuts(solid, far):
    """The back arches, a hatch in each side, and the ramp door let into the back."""
    arches([solid], [(REAR_AXLE, RADIUS)], half=0.62, rise=0.68, inner=0.55, far=far)
    if far:
        return
    side, origin = side_plane(BOX_HALF, 0, 0)
    hatch = [(HATCH_AT - 0.43, HATCH_FOOT, 0.05), (HATCH_AT + 0.43, HATCH_FOOT, 0.05), (HATCH_AT + 0.43, HATCH_TOP, 0.05), (HATCH_AT - 0.43, HATCH_TOP, 0.05)]
    window(solid, hatch, side, origin, 0.14, colour=HATCH)
    # A small door for the groom ahead of the back wheels.
    groove(solid, rounded([(-0.5, 1.12), (-0.5, 2.6, 0.05), (-1.1, 2.6, 0.05), (-1.1, 1.12)], 2, False), side, origin)
    back, back_origin, _ = raked_plane((BOX_BACK, 0), (BOX_BACK, 1), -1)
    window(solid, [(-1.0, 1.1, 0.04), (1.0, 1.1, 0.04), (1.0, 3.04, 0.06), (-1.0, 3.04, 0.06)], back, back_origin, 0.02, both=False, colour=RAMP)


# A horse's head from its poll to its lips: (how far along, the line of its face, the line of its jaw,
# half its width at the eyes, half its width along the jaw), about a line down the middle of it.
HEAD = [
    (-0.07, 0.045, -0.03, 0.05, 0.04),
    (0.00, 0.085, -0.10, 0.078, 0.06),
    (0.09, 0.108, -0.168, 0.098, 0.072),
    (0.18, 0.104, -0.182, 0.106, 0.070),
    (0.27, 0.082, -0.142, 0.082, 0.056),
    (0.39, 0.056, -0.082, 0.056, 0.042),
    (0.49, 0.045, -0.068, 0.053, 0.044),
    (0.575, 0.028, -0.074, 0.051, 0.045),
    (0.625, -0.008, -0.062, 0.030, 0.030),
]
# Its neck, from inside the box to its head: (how far back, how far down, half its depth, half its width).
NECK = [(0.62, 0.40, 0.235, 0.125), (0.40, 0.25, 0.200, 0.108), (0.20, 0.105, 0.165, 0.090), (0.03, 0.035, 0.115, 0.070)]


def horse(side, coat):
    """A horse looking out of the hatch on one side and ahead along the box, in a halter: its neck comes up out of the hatch, and its long face hangs from the top of it."""
    up = Vector((0, 0, 1))
    poll = Vector((side * (BOX_HALF + 0.20), HATCH_AT + 0.12, 2.955))
    ahead = Vector((side * 0.55, 0.835, 0))
    along = (ahead * 0.74 - up * 0.67).normalized()
    brow = (ahead * 0.67 + up * 0.74).normalized()
    across = along.cross(brow)

    def measures(d):
        """The head's measures at a place between two of its stations."""
        for a, b in zip(HEAD, HEAD[1:]):
            if d <= b[0]:
                t = (d - a[0]) / (b[0] - a[0])
                return [p + (q - p) * t for p, q in zip(a, b)]
        return HEAD[-1]

    def on(d, over, out):
        """A place on the head: `d` from the poll towards the lips, `over` the middle line, `out` to one side."""
        return poll + along * d + brow * over + across * out

    def ring(d, more=0.0):
        """The head's outline at `d`, or one that lies `more` outside it."""
        _, face, jaw, wide, narrow = measures(d)
        face, jaw, wide, narrow = face + more, jaw - more, wide + more, narrow + more
        deep = face - jaw
        half = [(wide * 0.42, face), (wide * 0.92, face - deep * 0.13), (wide, face - deep * 0.34), (narrow, jaw + deep * 0.2), (narrow * 0.5, jaw)]
        return [on(d, over, out) for out, over in half] + [on(d, over, -out) for out, over in reversed(half)]

    solid = sweep([ring(station[0]) for station in HEAD], coat)
    # The muzzle is darker than the coat.
    paint(solid, MUZZLE, lambda p: (p - poll).dot(along) > 0.49)

    # The neck, and the mane along its crest, which falls to one side.
    away = Vector((side * 0.80, 0.60, 0))
    lean = away.cross(up)
    spine = [poll - away * back - up * down for back, down, _, _ in NECK]
    rings, manes = [], []
    for k, (_, _, deep, wide) in enumerate(NECK):
        way = (spine[min(k + 1, len(NECK) - 1)] - spine[max(k - 1, 0)]).normalized()
        crest = lean.cross(way)
        rings.append([spine[k] + crest * deep * h + lean * wide * w for w, h in ((0.3, 1), (0.8, 0.62), (1, 0), (0.85, -0.6), (0.4, -1), (-0.4, -1), (-0.85, -0.6), (-1, 0), (-0.8, 0.62), (-0.3, 1))])
        manes.append([spine[k] + crest * deep * h + lean * wide * w * side for w, h in ((-0.35, 0.9), (-0.25, 1.13), (0.3, 1.13), (1.0, 0.62), (1.1, 0.1), (0.8, 0.1))])
    join(solid, sweep(rings, coat))
    join(solid, sweep(manes, MANE))

    # Its ears, pricked, and a lock of the mane between them.
    for hand in (-1, 1):
        ear = []
        for high, wide, thick in ((-0.03, 0.026, 0.022), (0.05, 0.037, 0.024), (0.105, 0.023, 0.014), (0.145, 0.004, 0.004)):
            foot = on(0.0, 0.07, hand * 0.055) + up * high + ahead * high * 0.12 + across * hand * high * 0.22
            ear.append([foot + across * wide, foot + ahead * thick, foot - across * wide, foot - ahead * thick])
        join(solid, sweep(ear, coat))
        # An eye on either side of the forehead, and a nostril on either side of the muzzle.
        for d, high, long, tall, colour in ((0.165, 0.30, 0.031, 0.021, EYE), (0.555, 0.30, 0.020, 0.013, EYE)):
            _, face, jaw, wide, _ = measures(d)
            middle_ = face - (face - jaw) * high
            outline = [(-long, 0), (-long * 0.4, tall), (long * 0.5, tall), (long, 0), (long * 0.4, -tall), (-long * 0.5, -tall)]
            join(solid, sweep([[on(d + u * size, middle_ + v * size, hand * (wide + out)) for u, v in outline] for out, size in ((-0.02, 1.0), (0.002, 1.0), (0.008, 0.5))], colour))
        # The cheek strap of the halter.
        strap = []
        for d in (0.03, 0.18, 0.27, 0.375):
            _, face, jaw, wide, narrow = measures(d)
            deep, half = face - jaw, (wide + narrow) / 2
            strap.append([on(d, face - deep * 0.57 + v, hand * (half + out)) for v, out in ((-0.013, -0.01), (-0.013, 0.008), (0.013, 0.010), (0.013, -0.01))])
        join(solid, sweep(strap, HALTER))
    lock = [(-0.05, 0.030, 0.02), (0.02, 0.040, 0.024), (0.09, 0.032, 0.016), (0.15, 0.008, 0.006)]
    join(solid, sweep([[on(d, measures(d)[1] + v, w * wide) for w, v in ((-1, -0.02), (-0.6, thick), (0.6, thick), (1, -0.02))] for d, wide, thick in lock], MANE))
    # The white blaze down its face, and the halter's bands round the nose and behind the ears.
    blaze = [(0.12, 0.020), (0.18, 0.030), (0.27, 0.022), (0.39, 0.016), (0.48, 0.018)]
    join(solid, sweep([[on(d, measures(d)[1] + v, w * wide) for w, v in ((-1, -0.01), (-1, 0.004), (1, 0.004), (1, -0.01))] for d, wide in blaze], BLAZE))
    join(solid, sweep([ring(0.36, 0.008), ring(0.39, 0.008)], HALTER))
    join(solid, sweep([ring(0.025, 0.007), ring(0.05, 0.007)], HALTER))
    return solid


def build(m):
    far = m.far
    ahead = FRONT_AXLE + boxy_cab(m, FRONT_AXLE, CREAM, BRIGHT, MAROON, RADIUS)

    # The box, rounded along its roof and over its nose.
    def roof_edges(edge):
        return runs(edge, 1, 0.6) and abs(middle(edge).x) > BOX_HALF - 1e-4 and middle(edge).z > PEAK_FLOOR + 0.1 and middle(edge).y > BOX_BACK + 0.01

    m.add(
        'painted',
        panel(
            [(BOX_FRONT, BOX_FLOOR), (BOX_FRONT, PEAK_FLOOR), (PEAK - 0.12, PEAK_FLOOR), (PEAK, PEAK_FLOOR + 0.14), (PEAK - 0.16, BOX_TOP), (BOX_BACK, BOX_TOP), (BOX_BACK, BOX_FLOOR)],
            BOX_HALF,
            MAROON,
            far,
            edge=0.025,
            corners=[(roof_edges, 0.09, 3)],
            cuts=lambda solid: box_cuts(solid, far),
            pitch=0,
        ),
    )
    if not far:
        # A cream stripe along each side, vents on the roof, and the ramp's hinges and catches.
        length = BOX_FRONT - BOX_BACK
        m.add('trim', mirrored(box((0.016, length - 0.04, 0.14), (BOX_HALF + 0.004, (BOX_FRONT + BOX_BACK) / 2, 1.35), CREAM)))
        for y in (0.4, -1.9):
            m.add('trim', soften(box((0.5, 0.6, 0.07), (0, y, BOX_TOP + 0.03), CREAM), 0.02, 1))
        for x in (-0.7, 0.7):
            m.add('trim', box((0.22, 0.03, 0.08), (x, BOX_BACK - 0.012, 1.13), BRIGHT))
        m.add('trim', mirrored(box((0.06, 0.03, 0.16), (0.94, BOX_BACK - 0.012, 2.5), BRIGHT)))
        for side, coat in COATS.items():
            m.add('cargo', horse(side, coat), 50)

    # The frame, the bar under the back and the flaps behind the back wheels.
    rails(m, FRONT_AXLE + 1.0, BOX_BACK + 0.1, top=0.98, depth=0.26, cross=())
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.8, y < 0)
    axle_blocks(m, FRONT_AXLE, RADIUS, 0.72)
    m.add('trim', box((0.8, 1.6, 0.44), (0, FRONT_AXLE + 0.15, 0.92), FRAME))
    m.add('trim', box((2.2, 0.14, 0.18), (0, BOX_BACK + 0.02, 0.72), BUMPER))
    m.add('trim', mirrored(box((0.08, 0.16, 0.3), (0.45, BOX_BACK + 0.12, 0.86), FRAME)))
    plain_lamp(m, 'lamp.tail', (0.9, BOX_BACK - 0.05, 0.72), 0.06, -1)
    mud_flap(m, (0.92, REAR_AXLE - RADIUS - 0.14, BOX_FLOOR), (0.38, 0.6))

    fit_road_wheels(m, [('f', FRONT_AXLE, 0.98, 0.28, False), ('r', REAR_AXLE, 0.90, 0.52, True)], RADIUS, RIM, BRIGHT, windows=6, sides=14, drawn=True)

    if not far:
        m.add('trim', box((0.54, 0.02, 0.13), (-0.55, ahead - 0.002, 0.69), '#23272a'))
    m.point('plate.front', (-0.55, ahead + 0.010, 0.69))
    m.point('plate.rear', (0, BOX_BACK - 0.051, 0.72), (0, 0, 180))
    m.point('lamp.beam', (0, ahead + 0.02, 1.04))
    m.point('seat', (-0.55, FRONT_AXLE + 0.25, 1.70))


make('traffic', build, __file__, paintable=False)
