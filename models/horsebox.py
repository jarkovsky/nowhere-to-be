# The horse box: a small lorry with a cream cab over its front wheels and a tall maroon box that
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
MANE = '#3a2a20'
COATS = {-1: '#7a4f2e', 1: '#3d2a1f'}

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 2.325, -2.325, 1.0
RADIUS, TYRE, RIM = 0.5, 0.32, 0.29
TYRES = dict(lugs=12, depth=0.02, land=0.64)
RIMS = dict(style='steel', colour=BRIGHT, windows=6)

# The cab.
FACE, CAB_BACK, CAB_HALF = 3.475, 1.675, 1.15
FLOOR, BELT, TOP = 1.0, 1.72, 2.62

# The box: its front wall and its back, the nose of the part over the cab, its floor and roof,
# and where the hatches are.
BOX_FRONT, BOX_BACK, PEAK, BOX_HALF = 1.6, -3.45, 2.7, 1.175
BOX_FLOOR, PEAK_FLOOR, BOX_TOP = 1.0, 2.68, 3.3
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


def horse(side, coat):
    """A horse's head and neck looking out of the hatch on one side and ahead along the box, in a halter."""
    wall = side * BOX_HALF
    root = Vector((wall - side * 0.36, HATCH_AT - 0.3, 2.5))
    poll = Vector((wall + side * 0.33, HATCH_AT + 0.1, 2.97))
    muzzle = Vector((wall + side * 0.5, HATCH_AT + 0.5, 2.62))
    along = (muzzle - poll).normalized()
    across = along.cross(Vector((0, 0, 1))).normalized()
    brow = across.cross(along).normalized()
    reach = (muzzle - poll).length + 0.1

    def wide(d):
        return 0.24 - 0.09 * (d + 0.1) / reach

    def deep(d):
        return 0.31 - 0.14 * (d + 0.1) / reach

    def on(d, over=0.0, out=0.0):
        """A place on the head: `d` from the poll towards the muzzle, `over` above the middle of the face, `out` to one side."""
        return poll + along * d + brow * over + across * out

    # The neck, deeper than it is thick, and the head, tapering to the muzzle.
    solid = spar(root, poll + Vector((side * 0.01, 0.0, -0.02)), (0.3, 0.42), (0.2, 0.28), coat, edge=0.085)
    join(solid, spar(on(-0.1), muzzle, (wide(-0.1), deep(-0.1)), (wide(reach), deep(reach)), coat, edge=0.045))
    # The mane along the crest of the neck and a lock of it between the ears.
    rise = (poll - root).normalized()
    crest = rise.cross(Vector((0, 0, 1))).cross(rise).normalized()
    join(solid, spar(root + crest * 0.2, poll + crest * 0.14 - rise * 0.04, (0.08, 0.12), (0.07, 0.09), MANE))
    join(solid, spar(on(-0.04, deep(-0.04) / 2), on(0.13, deep(0.13) / 2 + 0.004), (0.08, 0.035), (0.04, 0.02), MANE, up=brow))
    for out in (-0.075, 0.075):
        foot = on(-0.03, deep(0) / 2 - 0.02, out)
        join(solid, spar(foot, foot + brow * 0.15 - along * 0.07 + across * out * 0.3, (0.075, 0.05), (0.02, 0.02), coat, up=along))
        # An eye on each side, and the cheek strap of the halter.
        eye = on(0.13, 0.05, out / 0.075 * (wide(0.13) / 2 + 0.002))
        join(solid, spar(eye - along * 0.028, eye + along * 0.028, (0.045, 0.014), (0.04, 0.014), EYE, up=across))
        join(
            solid,
            spar(on(-0.02, -0.02, out / 0.075 * (wide(-0.02) / 2 + 0.005)), on(0.4, 0.0, out / 0.075 * (wide(0.4) / 2 + 0.005)), (0.03, 0.012), (0.03, 0.012), HALTER, up=across),
        )
    # A white blaze down the face, and the halter's band round the nose and its strap behind the ears.
    join(solid, spar(on(0.12, deep(0.12) / 2 + 0.002), on(0.36, deep(0.36) / 2 + 0.002), (0.075, 0.014), (0.05, 0.014), BLAZE, up=brow))
    join(solid, spar(on(0.385), on(0.415), (wide(0.385) + 0.012, deep(0.385) + 0.012), (wide(0.415) + 0.012, deep(0.415) + 0.012), HALTER, edge=0.03))
    join(solid, spar(on(-0.07), on(-0.045), (wide(-0.07) + 0.012, deep(-0.07) + 0.012), (wide(-0.045) + 0.012, deep(-0.045) + 0.012), HALTER, edge=0.045))
    return solid


def build(m):
    far = m.far
    cab_over(m, CREAM, FACE, CAB_BACK, CAB_HALF, FLOOR, BELT, TOP, FRONT_AXLE, RADIUS, stripe=None, bright=BRIGHT, lamps=0.84, visor=False, horns=False, corner=0.1, bar=BUMPER, step=3.1, fine=False)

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
            m.add('cargo', horse(side, coat))

    # The frame, the bar under the back and the flaps behind the back wheels.
    chassis(m, FACE - 0.3, BOX_BACK + 0.1, 0.6, 1.02, half=0.53, colour=FRAME, rake=0.3)
    m.add('trim', box((2.2, 0.14, 0.18), (0, BOX_BACK + 0.02, 0.72), BUMPER))
    m.add('trim', mirrored(box((0.08, 0.16, 0.3), (0.45, BOX_BACK + 0.12, 0.86), FRAME)))
    plain_lamp(m, 'lamp.tail', (0.9, BOX_BACK - 0.05, 0.72), 0.06, -1)
    mud_flap(m, (TRACK, REAR_AXLE - RADIUS - 0.14, BOX_FLOOR), (0.38, 0.6))

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, FACE + 0.111, 0.84))
    m.point('plate.rear', (0, BOX_BACK - 0.051, 0.72), (0, 0, 180))
    m.point('lamp.beam', (0, FACE + 0.2, 0.84))
    m.point('seat', (-0.55, 2.8, 1.7))


make('traffic', build, __file__, paintable=False)
