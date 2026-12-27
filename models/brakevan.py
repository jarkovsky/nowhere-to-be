# The van at the end of the branch line's steam train, for the guard and the luggage: a short wooden
# van on two axles with a sliding door in each side, a lookout with windows all round standing up through
# its roof, a stove pipe, and at the back an open platform with the red lamp on its railing. It is painted by
# the game.
# Blender -b --factory-startup -P models/brakevan.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rails import IRON, SOOT, arched, end_pane, matchboard, rail_lamp, roof_sheet, side_pane, small, underframe, verandah  # noqa: E402

# The painted panels are white in the file: the game's paint tints them.
PAINT, JOINT = '#ffffff', '#2b2724'
FRAME, DOOR, ROOF = '#c9ad7c', '#664631', '#6f6b63'

# Its beams, the faces of its buffers, the front and the back wall of its body, and how high everything is.
BEAM, FACE, FRONT_WALL, BACK_WALL, HALF = 2.82, 3.25, 2.76, -2.0, 1.36
FLOOR, EAVES, CROWN = 1.14, 3.04, 3.38
AXLE, RADIUS = 1.55, 0.47
# The lookout: where it stands along the van, half its width, its eaves and its crown.
LOOKOUT, WIDE, LOOK_EAVES, LOOK_CROWN = (-0.55, 1.15), 0.92, 4.02, 4.20
# The sliding door, from its back to its front.
SLIDE = (-0.75, 0.75)


def body(m):
    far = m.far
    outline = [(HALF, FLOOR - 0.09), *reversed(arched(HALF, EAVES, CROWN - 0.03, 2 if far else 6)), (-HALF, FLOOR - 0.09)]
    m.add('painted', prism(outline, BACK_WALL, FRONT_WALL, PAINT, FRONT), 32)
    for a, b in ((BACK_WALL, SLIDE[0] - 0.02), (SLIDE[1] + 0.02, FRONT_WALL)):
        matchboard(m, HALF, a, b, FLOOR - 0.05, EAVES - 0.1, 0.26, JOINT)
    middle = sum(SLIDE) / 2
    m.add('trim', mirrored(box((0.06, SLIDE[1] - SLIDE[0], 1.76), (HALF + 0.03, middle, FLOOR + 0.90), DOOR)), 180 if far else 40)
    if not far:
        # The door hangs from a rail and is braced with a cross-piece; its handle is at its back edge.
        small(m, mirrored(box((0.05, 2.9, 0.06), (HALF + 0.04, middle - 0.6, FLOOR + 1.80), IRON)))
        small(m, mirrored(box((0.03, 0.05, 0.3), (HALF + 0.075, SLIDE[0] + 0.12, FLOOR + 0.95), '#9aa09d')))
        x = HALF + 0.062
        for z in (FLOOR + 0.09, FLOOR + 1.70):
            small(m, mirrored(box((0.035, 1.46, 0.11), (x, middle, z), FRAME)))
        for y in (SLIDE[0] + 0.06, SLIDE[1] - 0.06):
            small(m, mirrored(box((0.035, 0.11, 1.7), (x, y, FLOOR + 0.90), FRAME)))
        small(m, mirrored(bar((x, SLIDE[0] + 0.1, FLOOR + 0.13), (x, SLIDE[1] - 0.1, FLOOR + 1.66), 0.03, 0.1, FRAME, up=(1, 0, 0))))
        # Iron straps at the corners.
        for y in (BACK_WALL + 0.04, FRONT_WALL - 0.04):
            small(m, mirrored(box((0.03, 0.1, EAVES - FLOOR), (HALF, y, (EAVES + FLOOR) / 2 - 0.03), IRON)))
    for y0, y1 in ((-1.62, -1.10), (1.42, 1.94)):
        side_pane(m, HALF + 0.004, y0, y1, 2.18, 2.72, FRAME)
    # The door out to the platform with its window, and one window in the front.
    if not far:
        m.add('trim', box((0.72, 0.05, 1.88), (-0.35, BACK_WALL, FLOOR + 0.94), DOOR))
    end_pane(m, BACK_WALL - 0.025, -1, -0.55, -0.15, 2.1, 2.72, FRAME, 0.05)
    end_pane(m, BACK_WALL, -1, 0.42, 0.95, 2.1, 2.72, FRAME, 0.05)
    end_pane(m, FRONT_WALL, 1, -0.3, 0.3, 2.18, 2.72, FRAME, 0.05)


def lookout(m):
    far = m.far
    back, front = LOOKOUT
    outline = [(WIDE, 3.0), *reversed(arched(WIDE, LOOK_EAVES, LOOK_CROWN - 0.03, 2 if far else 4)), (-WIDE, 3.0)]
    m.add('painted', prism(outline, back, front, PAINT, FRONT), 32)
    m.add('trim', roof_sheet(WIDE + 0.09, LOOK_EAVES - 0.02, LOOK_CROWN, 0.05, back - 0.12, front + 0.12, ROOF, 4 if far else 6), 60)
    low, high = 3.52, 3.92
    if far:
        side_pane(m, WIDE, back + 0.14, front - 0.14, low, high, FRAME)
        for y, way in ((back, -1), (front, 1)):
            end_pane(m, y, way, -0.75, 0.75, low, high, FRAME)
        return
    middle = (back + front) / 2
    for y0, y1 in ((back + 0.14, middle - 0.05), (middle + 0.05, front - 0.14)):
        side_pane(m, WIDE, y0, y1, low, high, FRAME, 0.05)
    for y, way in ((back, -1), (front, 1)):
        for x0, x1 in ((-0.75, -0.05), (0.05, 0.75)):
            end_pane(m, y, way, x0, x1, low, high, FRAME, 0.05)


def top(m):
    far = m.far
    m.add('trim', roof_sheet(HALF + 0.1, EAVES - 0.02, CROWN, 0.055, -BEAM - 0.1, FRONT_WALL + 0.14, ROOF, 4 if far else 8), 60)
    # The stove pipe with its cap.
    x, y = 0.82, -1.35
    if far:
        return small(m, box((0.16, 0.16, 0.9), (x, y, 3.6), SOOT))
    m.add('trim', move(lathe([(0, 3.0), (0.07, 3.0), (0.07, 3.86), (0, 3.86)], 8, SOOT, axis=2), (x, y, 0)), 60)
    m.add('trim', move(lathe([(0, 3.93), (0.13, 3.92), (0, 4.02)], 8, SOOT, axis=2), (x, y, 0)), 180)
    small(m, box((0.02, 0.1, 0.12), (x, y, 3.89), SOOT))


def back(m):
    verandah(m, BACK_WALL, -BEAM + 0.02, HALF - 0.03, FLOOR, EAVES - 0.02, gap=0)
    rail_lamp(m, 'lamp.tail', (0.75, -BEAM - 0.1, 1.72), 0.125, way=-1, lens='#c8322a', deep=0.18, foot=0.05)
    if m.far:
        return
    small(m, box((0.3, 0.16, 0.03), (0.75, -BEAM + 0.02, 1.52), IRON))


def under(m):
    underframe(m, BEAM, FACE, AXLE, RADIUS)
    m.add('trim', mirrored(box((0.4, 0.9, 0.34), (0.72, 0, 0.74), '#3b4244')), 180 if m.far else 40)
    if not m.far:
        # A long board to step up from, under the sliding doors.
        small(m, mirrored(box((0.22, 1.7, 0.035), (HALF - 0.02, 0, 0.62), '#6d5a44')))
        for y in (-0.7, 0.7):
            small(m, mirrored(bar((HALF - 0.1, y, 1.0), (HALF - 0.06, y, 0.6), 0.03, 0.03, IRON, up=(0, 1, 0))))


def build(m):
    body(m)
    lookout(m)
    top(m)
    back(m)
    under(m)


make('traffic', build, __file__, paintable=True)
