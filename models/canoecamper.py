# The canoe camper: a motorhome on a van's cab, pale with a sage band, its body reaching out
# over the cab, with a door on the right and a canoe carried keel up on two bars on the roof.
# Blender -b --factory-startup -P models/canoecamper.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.emergency import canoe, clean, pane, panel_van, plain_lamp  # noqa: E402

PALE, SAGE = '#ece7d8', '#7f9f86'
GREY = '#8e8b80'
PLASTIC = '#26292c'
TINTED = '#31454e'

FRONT_AXLE, REAR_AXLE, TRACK, RADIUS = 1.925, -1.925, 0.93, 0.42
NOSE, CAB_BACK = 2.82, 1.0
# The body behind the cab: half its width, its two ends, its floor and its roof, and where it
# reaches to over the cab and how high its underside is there.
HALF = 1.1
START, END = 1.12, -3.17
FLOOR, ROOF = 0.6, 2.64
OVER, SHELF = 2.22, 1.9
BAND = [1.02, 1.22]
BODY = [(START, FLOOR, 0.03), (START, SHELF), (OVER, SHELF, 0.05), (OVER, SHELF + 0.45, 0.15), (OVER - 0.3, ROOF, 0.2), (END, ROOF, 0.12), (END, FLOOR, 0.05)]
SIDE_GLASS = [[(y, 1.67, 0.06), (y, 2.17, 0.06), (y - 0.95, 2.17, 0.06), (y - 0.95, 1.67, 0.06)] for y in (0.55, -1.45)]
DOOR = (-0.615, -1.235)
DOOR_GLASS = [(DOOR[0] - 0.13, 1.72, 0.04), (DOOR[0] - 0.13, 2.14, 0.04), (DOOR[1] + 0.13, 2.14, 0.04), (DOOR[1] + 0.13, 1.72, 0.04)]
OVER_GLASS = [(-0.65, SHELF + 0.12, 0.05), (0.65, SHELF + 0.12, 0.05), (0.65, SHELF + 0.36, 0.05), (-0.65, SHELF + 0.36, 0.05)]
BACK_GLASS = [(-0.55, 1.69, 0.05), (0.55, 1.69, 0.05), (0.55, 2.17, 0.05), (-0.55, 2.17, 0.05)]


def bold(edge):
    return all(abs(v.co.x) > HALF - 1e-4 for v in edge.verts) and min(v.co.z for v in edge.verts) > FLOOR + 0.06


def tail_plane():
    return raked_plane((END, 0), (END, 1), -1)


def body_cuts(solid, far):
    clean(solid)
    side, origin = side_plane(HALF, 0, 0)
    tail, tail_origin, _ = tail_plane()
    # The band along the sides and across the back.
    slice_at(solid, 2, BAND)
    paint(solid, SAGE, lambda at: BAND[0] < at.z < BAND[1] and (abs(at.x) > HALF - 1e-3 or at.y < END + 1e-3) and at.y < START + 0.1)
    for glass in SIDE_GLASS:
        window(solid, glass, side, origin, far=far)
    window(solid, DOOR_GLASS, side, origin, both=False, far=far)
    window(solid, OVER_GLASS, FRONT, (0, OVER, 0), both=False, far=far)
    window(solid, BACK_GLASS, tail, tail_origin, both=False, far=far)
    if not far:
        # The door on the right, and the hatch of a locker low on the left.
        groove(solid, rounded([(DOOR[0], 0.72, 0.05), (DOOR[0], 2.3, 0.05), (DOOR[1], 2.3, 0.05), (DOOR[1], 0.72, 0.05)], 2), side, origin, both=False)
    arches([solid], [(REAR_AXLE, RADIUS)], half=RADIUS + 0.08, rise=RADIUS + 0.08, power=2.3, inner=0.7, steps=8, far=far)


def build(m):
    far = m.far
    panel_van(m, PALE, half=1.0, nose=NOSE, tail=CAB_BACK, roof=1.95, axles=(FRONT_AXLE, REAR_AXLE), radius=RADIUS, track=TRACK, brow=0.95, cowl=(0.7, 1.26), brim=(1.36, 1.86), cab=True, grey=GREY)
    rounding = dict(edge=0, corners=[(bold, 0.06, 3)], pitch=0, steps=3)
    m.add('painted', panel(BODY, HALF, PALE, far, cuts=lambda solid: body_cuts(solid, far), **rounding))
    m.add('trim', box((1.3, 4.6, 0.24), (0, -0.85, 0.5), '#202325'))

    # The lamps, the bumper and the plate at the back.
    plain_lamp(m, 'lamp.tail', (0.92, END, 0.86), (0.13, 0.3), -1)
    bumper(m, END + 0.02, 0.12, 0.5, 0.2, HALF - 0.04, GREY, facing=-1, corner=0.06)
    m.add('trim', box((0.56, 0.02, 0.15), (0, END - 0.008, 0.82), PLASTIC))
    m.point('plate.rear', (0, END - 0.019, 0.82), (0, 0, 180))
    m.point('hitch', (0, END - 0.12, 0.5), (0, 0, 180))
    canoe(m, (0, -0.775, ROOF))
    if far:
        return
    plain_lamp(m, 'lamp.reverse', (0.92, END, 0.64), (0.13, 0.1), -1, lens=WHITE)
    straight = panel(BODY, HALF, PALE, far, cuts=clean, **rounding)
    tail, tail_origin, _ = tail_plane()
    for glass in SIDE_GLASS:
        m.add('glass', pane(straight, glass, colour=TINTED))
    m.add('glass', pane(straight, DOOR_GLASS, both=False, colour=TINTED))
    m.add('glass', pane(straight, OVER_GLASS, FRONT, (0, OVER, 0), (-0.3, 0.3), False, colour=TINTED))
    m.add('glass', pane(straight, BACK_GLASS, tail, tail_origin, (-0.3, 0.3), False, colour=TINTED))
    straight.free()
    # The door's handle and step, a vent on the roof and a lamp over the door.
    handle(m, (HALF - 0.004, DOOR[0] - 0.1, 1.45), 0.16, PLASTIC, both=False)
    m.add('trim', box((0.2, 0.6, 0.04), (HALF - 0.06, (DOOR[0] + DOOR[1]) / 2, 0.52), PLASTIC))
    m.add('trim', soften(box((0.5, 0.5, 0.1), (0.62, 1.2, ROOF + 0.04), '#dcd5c0'), 0.03, 1))
    m.add('trim', box((0.03, 0.16, 0.06), (HALF + 0.008, (DOOR[0] + DOOR[1]) / 2, 2.4), '#dcd5c0'))


make('traffic', build, __file__, paintable=False)
