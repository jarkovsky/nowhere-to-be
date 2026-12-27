# The recovery truck: a delivery lorry's narrow cab in yellow under a black visor, with two amber
# lamps on a bar over its roof, carrying a small pale blue car on a low steel bed. The bed's sides
# and the headboard that rakes down to them are the cab's yellow, panels striped in silver hang
# along the frame, and the bed's end slopes down to the road.
# Blender -b --factory-startup -P models/recoverytruck.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import city_cab, fit_road_wheels  # noqa: E402
from kit.vehicle.lorries import axle, rails  # noqa: E402
from kit.vehicle.pickups import *  # noqa: E402,F403
from kit.vehicle.skin import FAR_PANE, Skin, curve, tidy_flat, whole  # noqa: E402
from kit.vehicle.smallcars import belted, cabin, wrapped  # noqa: E402

PAINT = '#e6b22c'
BED = '#8e9490'
RAIL = '#5c615e'
FRAME = '#26292b'
SILVER = '#c3c7c6'
CAR = '#8fb3c9'
CAR_GLASS, CAR_DARK, BUMPER = '#16232a', '#1c1f21', '#9da09c'
BRIGHT = '#b8bcb5'
STRAP = '#d07a2c'

# The wheels: small ones, single in front and twinned behind.
FRONT_AXLE, REAR_AXLE = 2.425, -2.425
RADIUS, RIM = 0.43, 0.25
LIFT = 0.05
NOSE = FRONT_AXLE + 1.27
ROOF = 2.49 + LIFT

# The bed: where it begins and ends, the top of its deck and half its width.
BED_FRONT, BED_BACK, DECK, BED_HALF = 1.93, -4.165, 1.14, 1.2
CAR_AT = -1.30


# --- The car on the bed: a small rounded hatchback of the seventies ---------------------------------
# Its measures are its own: from the middle between its axles, and from the ground it stands on.
CAR_AXLES, CAR_RADIUS, CAR_OUT = (1.205, -1.205), 0.28, 0.635
# Half its outline seen from above at its widest, from the middle of the nose to the middle of the tail.
CAR_PLAN = [
    (0, 1.56), (0.28, 1.55), (0.52, 1.52), (0.70, 1.43), (0.75, 1.15), (0.76, 0.7), (0.762, 0.2),
    (0.762, -0.4), (0.757, -0.9), (0.738, -1.3), (0.67, -1.56), (0.46, -1.655), (0.24, -1.68), (0, -1.69),
]  # fmt: skip
# The edge of its wings and doors, and the middle of its bonnet.
CAR_EDGE = curve((-1.7, 0.88), (0.4, 0.88), (0.7, 0.90), (1.0, 0.875), (1.25, 0.84), (1.45, 0.78), (1.56, 0.735))
CAR_LID = curve((-1.7, 0.89), (0.4, 0.92), (0.65, 0.965), (0.93, 0.955), (1.21, 0.905), (1.44, 0.82), (1.56, 0.745))
# Its belts: (height at the nose, along the side, at the tail), (how far in at each). The tail leans all the way up.
CAR_BELTS = [
    ((0.30, 0.25, 0.36), (0.05, 0.05, 0.05)),
    ((0.46, 0.43, 0.48), (0.0, 0.008, 0.01)),
    ((0.60, 0.66, 0.615), (0.0, 0.0, 0.0)),
    ((0.69, 0.785, 0.75), (0.008, 0.014, 0.105)),
    ((0.735, CAR_EDGE, 0.88), (0.045, 0.062, 0.207)),
]
# Its cabin: the foot of its walls and the edge of its roof, corner for corner.
CAR_FOOT = [(0, 0.86), (0.26, 0.845), (0.50, 0.80), (0.655, 0.70), (0.698, 0.50), (0.703, 0.1), (0.703, -0.4), (0.698, -0.9), (0.68, -1.27), (0.60, -1.455), (0.42, -1.505), (0.22, -1.52), (0, -1.525)]
CAR_HEAD = [(0, 0.30), (0.22, 0.29), (0.40, 0.26), (0.52, 0.18), (0.56, 0.04), (0.575, -0.2), (0.575, -0.5), (0.57, -0.8), (0.555, -1.02), (0.49, -1.14), (0.34, -1.17), (0.18, -1.18), (0, -1.185)]
CAR_CANT = curve((0.3, 1.262), (-0.3, 1.285), (-1.18, 1.245))
CAR_ROOF = curve((0.3, 1.300), (0.1, 1.345), (-0.45, 1.392), (-0.95, 1.360), (-1.2, 1.290))


class Stood:
    """A skin whose body has been moved after it was printed on, for the light to fall on it as it stands."""

    def __init__(self, skin, by):
        self.skin, self.by = skin, Vector(by)

    def normal(self, at, within=0.06):
        return self.skin.normal(at - self.by, within)


def carried_car(m, y, deck):
    """The small car standing on the deck with its middle at `y`, a strap over each of its tyres."""
    at = Vector((0, y, deck))
    if m.far:
        m.add('trim', prism([(1.56, 0.35), (1.55, 0.72), (0.75, 0.93), (-1.5, 0.88), (-1.72, 0.6), (-1.66, 0.35)], -0.75, 0.75, CAR, origin=at))
        m.add('trim', prism([(0.80, 0.9), (0.22, 1.33), (-1.15, 1.33), (-1.5, 0.86)], -0.62, 0.62, FAR_PANE, origin=at))
        m.add('trim', prism([(0.24, 1.30), (0.10, 1.38), (-1.05, 1.38), (-1.19, 1.30)], -0.58, 0.58, CAR, origin=at))
        m.add('trim', box((1.48, 3.0, 0.3), at + Vector((0, 0, 0.2)), RUBBER))
        return

    def put(solid, sharper=40, part='cargo'):
        m.add(part, move(solid, at), sharper)

    body = Skin(belted(CAR_PLAN, CAR_BELTS, 3, lambda x, y, s, u: CAR_EDGE(y) + (CAR_LID(y) - CAR_EDGE(y)) * (1 - u**3), {4: 0.35}), CAR)
    top = Skin(cabin(CAR_FOOT, CAR_HEAD, 0.85, CAR_CANT, CAR_ROOF, 3, [(0, 0), (0.4, 0.012), (0.85, 0.006)]), CAR)
    m.skins += [Stood(body, at), Stood(top, at)]

    # The windows, each drawn on the skin.
    for outline, view in (
        ([(0.50, 0.89), (0.205, 1.250, 0.03), (-0.415, 1.258), (-0.415, 0.89)], 'side'),
        ([(-0.49, 0.89), (-0.49, 1.256), (-0.91, 1.246, 0.06), (-1.235, 0.925, 0.05), (-1.20, 0.89)], 'side'),
        (whole([(0, 0.985), (0.60, 0.965, 0.04), (0.475, 1.248, 0.05), (0, 1.268)]), 'front'),
        (whole([(0, 0.915), (0.49, 0.915, 0.06), (0.415, 1.20, 0.06), (0, 1.215)]), 'back'),
    ):
        top.print(outline, view, CAR_GLASS, both=view == 'side', facing=0.15, steps=2)

    # The nose: square lamps at its corners and a black slot between them. The tail: tall lamps, orange over red.
    body.print(whole([(0, 0.575), (0.45, 0.575), (0.45, 0.665), (0, 0.665)]), 'front', CAR_DARK, both=False)
    body.print([(0.455, 0.565), (0.700, 0.565), (0.690, 0.715), (0.455, 0.722)], 'front', WARM, facing=0.2)
    body.print([(0.555, 0.60), (0.675, 0.60), (0.640, 0.75), (0.530, 0.75)], 'back', RED, facing=0.1)
    body.print([(0.530, 0.75), (0.640, 0.75), (0.615, 0.855), (0.510, 0.855)], 'back', AMBER, facing=0.1)
    body.print(whole([(0, 0.655), (0.27, 0.655), (0.25, 0.755), (0, 0.755)]), 'back', CAR_DARK, both=False)
    for line_ in ([(0.60, 0.88), (0.67, 0.74), (0.67, 0.30)], [(-0.455, 0.88), (-0.51, 0.74), (-0.51, 0.30)]):
        body.seam(line_, 'side', width=0.012)
    arches([body.solid], [(w, CAR_RADIUS) for w in CAR_AXLES], half=0.305, rise=0.28, power=2.2, inner=0.44, steps=6)
    for skin in (body, top):
        put(tidy_flat(skin.solid, 14.0), 50)

    # The deep plastic bumpers, drawn back round the corners to the wheels.
    front = [(0, 1.565), (0.50, 1.540), (0.67, 1.505), (0.730, 1.445)]
    back = [(0, -1.685), (0.46, -1.655), (0.66, -1.570), (0.730, -1.465)]
    section = [(-0.03, 0.31), (0.035, 0.32), (0.062, 0.44), (0.050, 0.545), (-0.03, 0.555)]
    for path in (front, back):
        put(wrapped(path, section, BUMPER), 60)
    for w in CAR_AXLES:
        tyre_ = lathe([(0, -0.075), (CAR_RADIUS, -0.075), (CAR_RADIUS, 0.055), (CAR_RADIUS * 0.90, 0.078), (0.178, 0.074), (0.165, 0.086), (0.06, 0.080), (0, 0.092)], 12, RUBBER, axis=0)
        paint(tyre_, BRIGHT, lambda p: p.x > 0.06 and math.hypot(p.y, p.z) < 0.177)
        put(mirrored(move(tyre_, (CAR_OUT, w, CAR_RADIUS))), 100)
        top_ = CAR_RADIUS * 2
        strap = prism([(w - 0.36, 0.0), (w - 0.34, 0.0), (w - 0.13, top_ + 0.008), (w + 0.13, top_ + 0.008), (w + 0.34, 0.0), (w + 0.36, 0.0), (w + 0.14, top_ + 0.022), (w - 0.14, top_ + 0.022)], 0.60, 0.68, STRAP)
        put(mirrored(strap), 100)


def bed(m):
    """The steel deck in its yellow frame, the headboard that stands at its front, and the slope at its end."""
    far = m.far
    length, middle_y = BED_FRONT - BED_BACK, (BED_FRONT + BED_BACK) / 2
    m.add('trim', box((BED_HALF * 2 - 0.12, length, 0.12), (0, middle_y, DECK - 0.06), BED))
    beam = [(BED_FRONT, DECK - 0.14), (BED_FRONT, DECK + 0.07), (BED_BACK, DECK + 0.07), (BED_BACK - 0.86, DECK - 0.30), (BED_BACK - 0.88, DECK - 0.42), (BED_BACK, DECK - 0.14)]
    m.add('painted', mirrored(prism(beam, BED_HALF - 0.07, BED_HALF, PAINT)), 100 if far else 40)
    slope = prism([(BED_BACK + 0.02, DECK), (BED_BACK - 0.86, DECK - 0.36), (BED_BACK - 0.88, DECK - 0.42), (BED_BACK + 0.02, DECK - 0.12)], -BED_HALF + 0.06, BED_HALF - 0.06, BED)
    m.add('trim', slope)
    # The headboard: a stout plate either side raked back down to the deck, and a beam across between them.
    fin = [(BED_FRONT - 0.008, DECK), (BED_FRONT - 0.008, DECK + 0.98), (BED_FRONT - 0.18, DECK + 0.98), (BED_FRONT - 0.62, DECK + 0.07), (BED_FRONT - 0.62, DECK)]
    m.add('painted', mirrored(prism(fin, BED_HALF - 0.10, BED_HALF - 0.02, PAINT)), 100 if far else 40)
    m.add('painted', box((BED_HALF * 2 - 0.2, 0.14, 0.20), (0, BED_FRONT - 0.08, DECK + 0.87), PAINT))
    # Panels along the frame between the wheels, and a short one behind.
    for front, back in ((1.66, -1.72), (-3.12, -4.0)):
        m.add('trim', mirrored(box((0.04, front - back, 0.36), (BED_HALF - 0.05, (front + back) / 2, 0.68), SILVER)))
        m.add('trim', mirrored(box((0.012, front - back - 0.012, 0.16), (BED_HALF - 0.032, (front + back) / 2, 0.68), PAINT)), 100, casts=False)
    # The irons they hang from, out from the frame's rails over their tops.
    for y in (1.2, -1.3) if not far else (0.0,):
        m.add('trim', box((BED_HALF * 2 - 0.12, 0.07, 0.06), (0, y, 0.78), FRAME), 100)
    if far:
        return
    for z in (0.12, 0.42):
        m.add('trim', box((BED_HALF * 2 - 0.2, 0.05, 0.09), (0, BED_FRONT - 0.07, DECK + z), RAIL), 100)
    m.add('trim', move(lathe([(0, -0.3), (0.13, -0.3), (0.13, 0.3), (0, 0.3)], 7, DARK, axis=0), (0, BED_FRONT - 0.32, DECK + 0.15)))
    for x in (-0.55, 0.55):
        m.add('trim', box((0.36, length - 0.9, 0.012), (x, middle_y - 0.35, DECK + 0.004), RAIL), casts=False)


def build(m):
    far = m.far
    city_cab(m, FRONT_AXLE, PAINT, low=0.26, lift=LIFT, radius=RADIUS, brow=True, plain=True)

    # The bar over the roof with an amber lamp at each end.
    at = FRONT_AXLE + 0.42
    m.add('trim', box((1.4, 0.26, 0.07), (0, at, ROOF + 0.05), '#3a3f3c'), 100)
    for side in (-1, 1):
        if not far:
            m.add('trim', box((0.06, 0.12, 0.10), (side * 0.55, at, ROOF), '#3a3f3c'), 100)
        lamp = box((0.44, 0.22, 0.11), (side * 0.46, at, ROOF + 0.135), AMBER)
        m.add('lamp.amber', lamp if far else soften(lamp, 0.03, 1))

    rails(m, FRONT_AXLE + 0.7, BED_BACK + 0.1, top=0.90, depth=0.22, cross=())
    for y in (FRONT_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.8, y < 0)
    m.add('trim', box((0.8, 1.2, 0.40), (0, FRONT_AXLE + 0.1, 0.78), FRAME), 100)
    bed(m)
    m.add('trim', box((2.2, 0.12, 0.16), (0, -3.965, 0.62), FRAME), 100)
    plain_lamp(m, 'lamp.tail', (0.95, -4.03, 0.62), 0.07, -1)
    mud_flap(m, (0.92, REAR_AXLE - RADIUS - 0.12, DECK - 0.16), (0.5, 0.62))

    carried_car(m, CAR_AT, DECK)

    fit_road_wheels(m, [('f', FRONT_AXLE, 0.98, 0.26, False), ('r', REAR_AXLE, 0.90, 0.50, True)], RADIUS, RIM, windows=6, sides=12, drawn=True)

    if not far:
        m.add('trim', box((0.56, 0.03, 0.14), (0, NOSE - 0.012, 0.54), '#23272a'))
    m.point('plate.front', (0, NOSE + 0.005, 0.54))
    m.point('plate.rear', (0, -4.026, 0.62), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE + 0.02, 0.60))
    m.point('seat', (-0.55, FRONT_AXLE + 0.25, 1.50))
    m.point('bed.middle', (0, (1.435 + BED_BACK) / 2, DECK))


make('traffic', build, __file__, paintable=False)
