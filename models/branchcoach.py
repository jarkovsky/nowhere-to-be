# The coach of the branch line's steam train: a short wooden coach on two axles of about 1900, with an
# open platform at each end under the roof's overhang, where one climbs on and stands to watch the
# valley go by. Upright boards below, a row of small windows in varnished frames above, an arched
# roof with its vents, and iron railings. It is painted by the game, so one coach may be red and the next
# green.
# Blender -b --factory-startup -P models/branchcoach.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rails import SOOT, arched, end_pane, matchboard, roof_sheet, side_pane, small, underframe, verandah  # noqa: E402

# The painted panels are white in the file: the game's paint tints them.
PAINT, JOINT = '#ffffff', '#2b2a28'
CREAM, WOOD, DOOR, ROOF, VENT = '#d9c08a', '#9a6a3c', '#7a5230', '#77736a', '#5d5a53'

# Its beams, the faces of its buffers, the walls of its body, and how high everything is.
BEAM, FACE, WALL, HALF = 3.72, 4.15, 2.86, 1.36
FLOOR, EAVES, CROWN = 1.14, 3.04, 3.42
AXLE, RADIUS = 2.2, 0.47
SILL, HEAD, WAIST = 2.02, 2.80, 1.90
WINDOWS, PITCH = 6, 0.92


def body(m):
    far = m.far
    outline = [(HALF, FLOOR - 0.09), *reversed(arched(HALF, EAVES, CROWN - 0.03, 2 if far else 6)), (-HALF, FLOOR - 0.09)]
    m.add('painted', prism(outline, -WALL, WALL, PAINT, FRONT), 32)
    edge = HALF + 0.002
    matchboard(m, HALF, -WALL, WALL, FLOOR - 0.03, WAIST - 0.03, 0.26, JOINT)
    # A cream line at the waist and one under the roof, all along.
    for z, high in ((WAIST, 0.045), (HEAD + 0.13, 0.03)):
        small(m, mirrored(box((0.03, WALL * 2 + 0.02, high), (edge, 0, z), CREAM)))
    for k in range(WINDOWS):
        y = PITCH * (k - (WINDOWS - 1) / 2)
        side_pane(m, HALF, y - 0.32, y + 0.32, SILL, HEAD, WOOD, bar_at=HEAD - 0.24)
    for way in (1, -1):
        y = way * WALL
        # The door in the end wall, with a window each side of it.
        if not far:
            m.add('trim', box((0.72, 0.05, 1.9), (0, y, FLOOR + 0.95), DOOR))
            small(m, box((0.05, 0.05, 0.12), (0.27, y + way * 0.04, FLOOR + 0.98), '#c9a24a'))
        end_pane(m, y + way * 0.025, way, -0.22, 0.22, SILL + 0.06, HEAD, WOOD, 0.05)
        for x in (-0.86, 0.86):
            end_pane(m, y, way, x - 0.24, x + 0.24, SILL + 0.06, HEAD, WOOD, 0.05)


def ends(m):
    for way in (1, -1):
        verandah(m, way * WALL, way * (BEAM - 0.02), HALF - 0.03, FLOOR, EAVES - 0.1)
    if m.far:
        return
    # The handbrake, on the platform at the back: a wheel on a post by the railing.
    x, y = -0.62, -BEAM + 0.3
    small(m, pipe([(x, y, FLOOR - 0.05), (x, y, FLOOR + 1.12)], 0.028, SOOT, 5))
    small(m, move(lathe([(0.13, 0.0), (0.17, -0.02), (0.17, 0.02)], 10, '#9aa09d', axis=2), (x, y, FLOOR + 1.12)))
    small(m, box((0.3, 0.03, 0.02), (x, y, FLOOR + 1.12), '#9aa09d'))


def top(m):
    far = m.far
    m.add('trim', roof_sheet(HALF + 0.1, EAVES - 0.02, CROWN, 0.055, -BEAM - 0.13, BEAM + 0.13, ROOF, 4 if far else 8, 0 if far else 0.09, 0.9), 60)
    for y in (-1.84, 0.0, 1.84):
        if far:
            small(m, box((0.22, 0.4, 0.16), (0, y, CROWN + 0.05), VENT))
            continue
        # Each vent is a short pipe with a long hood across it.
        small(m, move(lathe([(0, -0.05), (0.07, -0.05), (0.07, 0.12), (0, 0.12)], 7, VENT, axis=2), (0, y, CROWN)))
        small(m, move(lathe([(0, -0.24), (0.085, -0.2), (0.085, 0.2), (0, 0.24)], 7, VENT, axis=1), (0, y, CROWN + 0.13)))


def under(m):
    underframe(m, BEAM, FACE, AXLE, RADIUS)
    # The long gas tank and the brake's cylinder between the axles.
    tank = lathe([(0, -0.95), (0.13, -0.93), (0.19, -0.84), (0.19, 0.84), (0.13, 0.93), (0, 0.95)], 5 if m.far else 10, '#3b4244', axis=1)
    m.add('trim', move(tank, (0.62, 0, 0.72)), 180 if m.far else 60)
    for y in (-0.6, 0.6):
        m.add('trim', box((0.06, 0.05, 0.4), (0.62, y, 0.98), '#3b4244'))
    if not m.far:
        m.add('trim', box((0.4, 0.8, 0.36), (-0.78, 0.5, 0.74), '#3b4244'))
        small(m, mirrored(bar((0.96, -1.6, 0.86), (0.96, 1.6, 0.86), 0.03, 0.03, SOOT)))


def build(m):
    body(m)
    ends(m)
    top(m)
    under(m)


make('traffic', build, __file__, paintable=True)
