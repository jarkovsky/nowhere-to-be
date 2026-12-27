# The branch line's steam engine: a small six-wheeled tank engine of about 1900, black with fine red
# lines, as such engines still run on fair days. It is known by the great funnel of its chimney,
# which keeps the sparks in, by the tall drum of the dome close behind it, by the long low tanks that
# hide the boiler, and by its roomy cab with oval windows under an arched roof. Its wheels, its rods
# and the links that work its valves are parts of their own, which the game turns.
# Blender -b --factory-startup -P models/steamengine.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.rails import TREAD, arched, buffers, hook, lining, oval, rail_lamp, roof_sheet, small, spoked_wheel, treads  # noqa: E402

BLACK, SMOKE, FRAME, LID = '#2d3235', '#24282a', '#25292b', '#363c3f'
LINE, SCARLET, WHEEL = '#b8432f', '#a33328', '#93302a'
BRASS, COPPER, ROD, BRIGHT = '#c9a24a', '#a9683f', '#c3c7c2', '#9aa09d'
INSIDE, COAL, GLASS, FLOOR = '#7d2f28', '#17191a', '#22323a', '#5b4a3a'
SKIN, OVERALL, CAP = '#d9a883', '#40577f', '#23282b'

# The wheels, from the front: where their axles are, and how far the pins of the rods are from them.
AXLES = {'f': 1.95, 'm': 0.41, 'r': -0.75}
RADIUS, CRANK = 0.475, 0.24
# The rods, each in a plane of its own further out than the wheels, and what drives them.
COUPLING_OUT, MAIN_OUT, VALVE_OUT = 0.87, 0.98, 1.085
CYLINDER, MAIN = (2.98, 0.56), 1.32
LINK_TOP, LINK_FOOT, LINK_Y = 1.16, 0.70, 1.02
# The small crank on the big pin: where its own pin is from there, a hand's breadth from the axle's
# middle and a quarter turn behind; and the length of the rod from it to the foot of the link.
SMALL, ECCENTRIC = (0, -0.12, -0.17), 0.65

# The tanks along both sides of the boiler, and the cab.
TANK_IN, TANK_OUT, TANK_FOOT, TANK_TOP, TANK_FRONT = 0.52, 1.31, 1.47, 2.30, 3.16
CAB_OUT, CAB_BACK, CAB_FRONT, FLOOR_UP, EAVES, CROWN = 1.34, -3.44, -0.9, 1.04, 2.98, 3.27
BOILER_UP, BOILER = 1.93, 0.64
BEAM_FRONT, BEAM_BACK, FACE = 3.52, -3.56, 4.1
# How far out the irons hang that sweep the rails ahead of the wheels.
GUARD = 0.76


def tanks(m):
    far = m.far
    plan = [(TANK_IN, CAB_FRONT - 0.02), (TANK_OUT, CAB_FRONT - 0.02), (TANK_OUT, TANK_FRONT, 0.24), (TANK_IN, TANK_FRONT)]
    outline = plan if far else rounded(plan, 4)
    outline = [p[:2] for p in outline]
    m.add('trim', mirrored(prism(outline, TANK_FOOT, TANK_TOP, BLACK, ABOVE)))
    if far:
        return
    # The angle irons along its foot and its top edge, which give the long side its two lines.
    for up, high, out in ((TANK_FOOT + 0.01, 0.05, 0.022), (TANK_TOP - 0.02, 0.05, 0.016)):
        rim = [(x, y) for x, y in rounded([(TANK_OUT - 0.2, CAB_FRONT), (TANK_OUT + out, CAB_FRONT), (TANK_OUT + out, TANK_FRONT + out, 0.25), (TANK_IN + 0.05, TANK_FRONT + out), (TANK_IN + 0.05, TANK_FRONT - 0.2)], 4)]
        m.add('trim', mirrored(prism(rim, up - high / 2, up + high / 2, LID, ABOVE)))
    # Red lines round its five plates.
    ends = [CAB_FRONT + 0.05, -0.12, 0.70, 1.52, 2.34, 2.90]
    for a, b in zip(ends, ends[1:]):
        low, high = TANK_FOOT + 0.10, TANK_TOP - 0.10
        loop = [(TANK_OUT, a + 0.05, low), (TANK_OUT, b - 0.05, low), (TANK_OUT, b - 0.05, high), (TANK_OUT, a + 0.05, high)]
        small(m, mirrored(lining(loop, (1, 0, 0), 0.016, LINE)))
    # The lids of the fillers, a rail along the top edge and the gauge on the side.
    for y in (0.95, 2.62):
        small(m, mirrored(box((0.42, 0.36, 0.07), (0.95, y, TANK_TOP + 0.03), LID)))
    m.add('trim', mirrored(pipe([(1.24, -0.86, 2.44), (1.24, 2.7, 2.44)], 0.017, BRIGHT, 4)), 180)
    for y in (0.4, 2.66):
        small(m, mirrored(box((0.03, 0.03, 0.15), (1.24, y, 2.37), BRIGHT)))


def boiler(m):
    far = m.far
    barrel = lathe([(0, CAB_FRONT - 0.3), (BOILER, CAB_FRONT - 0.3), (BOILER, TANK_FRONT + 0.05), (0, TANK_FRONT + 0.05)], 8 if far else 16, BLACK, axis=1, turn=math.pi / 8)
    m.add('trim', move(barrel, (0, 0, BOILER_UP)))
    # The smokebox: a flat face with a round head between the tanks, and its double door.
    half = BOILER + 0.05
    head = [(half * math.cos(a), BOILER_UP + half * math.sin(a)) for a in (math.pi * k / (5 if far else 12) for k in range((5 if far else 12) + 1))]
    m.add('trim', prism([(half, 1.18)] + head + [(-half, 1.18)], TANK_FRONT - 0.3, TANK_FRONT + 0.16, SMOKE, FRONT))
    front = TANK_FRONT + 0.16
    if far:
        return
    for x in (-0.255, 0.255):
        door = prism(rounded([(x - 0.24, 1.44, 0.06), (x + 0.24, 1.44, 0.06), (x + 0.24, 2.3, 0.10), (x - 0.24, 2.3, 0.10)], 1), front - 0.02, front + 0.035, LID, FRONT)
        m.add('trim', door)
        for z in (1.56, 2.17):
            small(m, box((0.46, 0.02, 0.05), (x, front + 0.042, z), BRIGHT))
    small(m, box((0.035, 0.04, 0.42), (0, front + 0.052, 1.87), BRIGHT))
    m.add('trim', pipe([(0, front + 0.05, 1.9), (0, front + 0.12, 1.9), (0.09, front + 0.12, 1.76)], 0.014, BRIGHT, 4), 180)


def funnel(m):
    """The chimney with the great cone at its head, the dome, the sand's dome, and the valves and the whistle."""
    far = m.far
    sides = 7 if far else 15
    y = 2.64
    stack = [(0, 2.40), (0.31, 2.40), (0.215, 2.65), (0.18, 3.0), (0.18, 3.35), (0.44, 3.47), (0.545, 4.03), (0.49, 4.035), (0.44, 3.96), (0, 3.96)]
    if far:
        stack = [(0, 2.40), (0.25, 2.40), (0.185, 2.8), (0.185, 3.36), (0.44, 3.47), (0.54, 4.03), (0, 4.03)]
    solid = lathe(stack, sides, SMOKE, axis=2)
    if not far:
        paint(solid, '#151718', lambda at: at.z > 3.95 and math.hypot(at.x, at.y) < 0.45)
        paint(solid, LID, lambda at: 3.985 < at.z and math.hypot(at.x, at.y) > 0.45)
    m.add('trim', move(solid, (0, y, 0)), 32)
    y = 1.72
    dome = [(0, 2.4), (0.41, 2.5), (0.365, 2.62), (0.365, 3.20), (0.335, 3.30), (0.22, 3.375), (0, 3.40)]
    if far:
        dome = [(0, 2.4), (0.37, 2.4), (0.365, 3.24), (0.24, 3.39), (0, 3.39)]
    m.add('trim', move(lathe(dome, sides, BLACK, axis=2), (0, y, 0)), 40)
    sand = [(0, 2.4), (0.31, 2.52), (0.27, 2.60), (0.265, 2.80), (0.19, 2.91), (0, 2.95)]
    if far:
        sand = [(0, 2.4), (0.28, 2.4), (0.27, 2.82), (0.12, 2.94), (0, 2.94)]
    m.add('trim', move(lathe(sand, 6 if far else 12, BLACK, axis=2), (0, 0.18, 0)), 60)
    if far:
        return
    for x in (-0.085, 0.085):
        valve = [(0, 3.36), (0.05, 3.36), (0.06, 3.48), (0.02, 3.58), (0, 3.58)]
        m.add('trim', move(lathe(valve, 6, BRASS, axis=2), (x, y, 0)), 95)
    m.add('trim', move(lathe([(0.355, 2.60), (0.383, 2.625), (0.355, 2.65)], 16, BRASS, axis=2), (0, y, 0)), 180)
    # The steam pipe from the dome down to the cylinder, on both sides.
    m.add('trim', mirrored(pipe([(0.36, y + 0.03, 2.72), (0.52, y + 0.1, 2.72), (0.6, y + 0.3, 2.5), (0.6, y + 0.3, 2.28)], 0.045, COPPER, 6)), 60)
    # The whistle on the cab's roof, and the hatch behind it.
    m.add('trim', move(lathe([(0, 3.2), (0.022, 3.2), (0.022, 3.40), (0.05, 3.42), (0.045, 3.55), (0, 3.58)], 6, BRASS, axis=2), (0.3, CAB_FRONT - 0.22, 0)), 95)
    m.add('trim', soften(box((0.95, 0.8, 0.12), (0, -2.35, CROWN + 0.03), LID), 0.02, 1))


def cab(m):
    far = m.far
    low = [(CAB_BACK, FLOOR_UP), (-1.62, FLOOR_UP), (-1.40, 1.12), (-1.31, 1.30), (-1.24, 1.42), (-1.10, TANK_FOOT - 0.006), (CAB_FRONT, TANK_FOOT - 0.006), (CAB_FRONT, EAVES), (CAB_BACK, EAVES)]
    if far:
        # From far off: a dark box with darker openings, and the belt of light through it left out.
        m.add('trim', mirrored(prism([low[0], low[1], (-1.24, TANK_FOOT), *low[6:]], 0.0, CAB_OUT, BLACK)))
        m.add('trim', mirrored(prism([(-3.18, 2.33), (-1.32, 2.33), (-1.32, 2.9), (-3.18, 2.9)], 1.0, CAB_OUT + 0.006, '#4f5a5e')), 180)
        for y, way in ((CAB_FRONT, 1), (CAB_BACK, -1)):
            m.add('trim', mirrored(prism([(0.5, 2.38), (0.94, 2.38), (0.94, 2.92), (0.5, 2.92)], *sorted((y - way * 0.1, y + way * 0.006)), FAR_GLASS, FRONT)), 180)
    else:
        side = prism(low, CAB_OUT - 0.045, CAB_OUT, BLACK)
        hole = rounded([(-3.16, 2.34, 0.05), (-1.30, 2.34, 0.05), (-1.30, 2.93, 0.17), (-3.16, 2.93, 0.17)], 3)
        cut(side, prism(hole, CAB_OUT - 0.2, CAB_OUT + 0.2, BLACK))
        paint(side, INSIDE, lambda at: at.x < CAB_OUT - 0.04)
        m.add('trim', mirrored(side))
        # The bright rim round the opening, the lines round the panels, the door and its two handrails.
        frame = [(CAB_OUT, y, z) for y, z in hole]
        small(m, mirrored(lining(frame, (1, 0, 0), 0.03, LID, 0.014)))
        small(m, mirrored(box((0.06, 1.94, 0.03), (CAB_OUT - 0.02, -2.23, 2.335), FLOOR)))
        loop = [(-2.26, 1.14), (-1.55, 1.14), (-1.42, 1.22), (-1.34, 1.38), (-1.2, 1.56), (CAB_FRONT - 0.06, 1.56), (CAB_FRONT - 0.06, 2.22), (-2.26, 2.22)]
        small(m, mirrored(lining([(CAB_OUT, y, z) for y, z in loop], (1, 0, 0), 0.016, LINE)))
        door = [(-2.98, 1.1), (-2.38, 1.1), (-2.38, 2.24), (-2.98, 2.24)]
        small(m, mirrored(lining([(CAB_OUT, y, z) for y, z in door], (1, 0, 0), 0.014, SMOKE, 0.003)))
        for y in (-3.04, -2.32):
            m.add('trim', mirrored(pipe([(CAB_OUT - 0.01, y, 2.22), (CAB_OUT + 0.06, y, 2.2), (CAB_OUT + 0.06, y, 1.32), (CAB_OUT - 0.01, y, 1.28)], 0.014, BRIGHT, 4)), 180)
        # The front and the back wall with an oval window in each half.
        # They stand a finger's breadth in from the ends of the sides.
        for y, foot, way in ((CAB_FRONT - 0.006, TANK_TOP - 0.2, 1), (CAB_BACK + 0.006, FLOOR_UP, -1)):
            top = arched(CAB_OUT - 0.02, EAVES, CROWN, 8)
            inner, outer = y - way * 0.045, y
            wall = prism([(CAB_OUT - 0.02, foot), (-CAB_OUT + 0.02, foot), *top], *sorted((inner, outer)), BLACK, FRONT)
            paint(wall, INSIDE, lambda at: (at.y - (inner + outer) / 2) * way < -0.01)
            m.add('trim', wall)
            for x in (-0.74, 0.74):
                hoop = oval(x, 2.67, 0.215, 0.33, 11)
                small(m, lining([(a, y, b) for a, b in hoop], (0, way, 0), 0.04, BRASS, 0.022))
                m.add('glass', prism(oval(x, 2.67, 0.2, 0.315, 11), *sorted((inner - way * 0.006, outer + way * 0.008)), GLASS, FRONT), 95, casts=False)
        # The back wall's panel, lined like the rest.
        loop = [(x, CAB_BACK + 0.006, z) for x, z in ((-1.2, 1.16), (-1.2, 2.22), (1.2, 2.22), (1.2, 1.16))]
        small(m, lining(loop, (0, -1, 0), 0.016, LINE))
        small(m, box((2.6, 0.03, 0.05), (0, CAB_BACK - 0.006, 2.30), LID))
        # Inside: the floor, the boiler's back with its fire door and gauges, the coal, and the driver at the window.
        m.add('trim', box((2.58, 1.8, 0.06), (0, -2.52, FLOOR_UP + 0.02), FLOOR))
        m.add('trim', prism([(-0.66, 1.06), (0.66, 1.06), (0.66, 2.0), (0.42, 2.42), (-0.42, 2.42), (-0.66, 2.0)], CAB_FRONT - 0.55, CAB_FRONT - 0.03, SMOKE, FRONT))
        small(m, box((0.36, 0.03, 0.3), (0, CAB_FRONT - 0.565, 1.5), LID))
        for x, z in ((-0.22, 2.25), (0.2, 2.25)):
            m.add('trim', move(lathe([(0, -0.03), (0.075, -0.03), (0.075, 0.03), (0, 0.03)], 6, BRASS, axis=1), (x, CAB_FRONT - 0.57, z)), 180)
        m.add('trim', pipe([(-0.42, CAB_FRONT - 0.62, 2.05), (0.42, CAB_FRONT - 0.62, 2.05)], 0.02, COPPER, 4), 180)
        small(m, box((1.3, 0.62, 0.95), (0.55, CAB_BACK + 0.4, 1.55), INSIDE))
        heap = prism([(CAB_BACK + 0.1, 2.0), (CAB_BACK + 0.7, 2.0), (CAB_BACK + 0.52, 2.17), (CAB_BACK + 0.28, 2.24)], -0.06, 1.16, COAL)
        small(m, heap)
        driver(m)
    m.add('trim', roof_sheet(CAB_OUT + 0.06, EAVES - 0.01, CROWN + 0.03, 0.05, CAB_BACK - 0.09, CAB_FRONT + 0.09, BLACK, 4 if far else 10))
    m.add('trim', box((2.5, 0.5 if far else 0.12, 0.2), (0, CAB_BACK + 0.2, FLOOR_UP - 0.08), FRAME))


def driver(m):
    """The driver leans at the window on the left, a hand on the regulator."""
    x, y, z = -0.86, -1.72, FLOOR_UP + 0.05
    body = lathe([(0, 0.0), (0.17, 0.0), (0.18, 0.7), (0.235, 1.0), (0.235, 1.32), (0.1, 1.46), (0, 1.46)], 8, OVERALL, axis=2)
    for v in body.verts:
        v.co.y *= 0.72
    m.add('trim', move(body, (x, y, z)), 60)
    m.add('trim', move(lathe([(0, 1.42), (0.075, 1.44), (0.115, 1.55), (0.11, 1.66), (0, 1.70)], 8, SKIN, axis=2), (x, y + 0.01, z)), 70)
    m.add('trim', move(lathe([(0, 1.63), (0.125, 1.63), (0.14, 1.71), (0.1, 1.75), (0, 1.755)], 8, CAP, axis=2), (x, y - 0.005, z)), 50)
    small(m, box((0.14, 0.09, 0.02), (x, y + 0.14, z + 1.645), CAP))
    m.add('trim', pipe([(x + 0.2, y, z + 1.28), (x + 0.3, y + 0.16, z + 1.06), (x + 0.36, y + 0.42, z + 1.12)], 0.05, OVERALL, 6), 60)
    m.add('trim', pipe([(x - 0.21, y, z + 1.28), (x - 0.31, y + 0.1, z + 1.34 - 0.24), (x - 0.4, y + 0.27, z + 1.32)], 0.05, OVERALL, 6), 60)


def frames(m):
    far = m.far
    m.add('trim', box((1.24, 6.40, 0.6), (0, -0.195, 1.07), FRAME))
    if not far:
        # The ash pan under the fire, the axles, and the springs over the wheels.
        small(m, prism([(-1.6, 0.8), (-0.1, 0.8), (-0.35, 0.36), (-1.5, 0.3)], -0.5, 0.5, SMOKE))
        for y in AXLES.values():
            leaf = [(y - 0.5, 1.36), (y, 1.27), (y + 0.5, 1.36), (y + 0.1, 1.12), (y - 0.1, 1.12)]
            small(m, mirrored(prism(leaf, 0.70, 0.79, LID)))
    m.add('trim', box((2.2, TANK_FRONT - 1.2 if far else 0.62, 0.05), (0, 3.24, 1.21), LID))
    # The front plate, both beams, the buffers and what couples them.
    m.add('trim', box((1.62, 0.05, 0.56), (0, BEAM_FRONT - 0.04, 0.62), SMOKE))
    for y, way in ((BEAM_FRONT, 1), (BEAM_BACK, -1)):
        beam = box((2.36, 0.09, 0.36), (0, y - way * 0.045, 1.04), SCARLET)
        m.add('trim', beam)
        buffers(m, y, way * FACE)
        hook(m, y, way)
        if not far:
            small(m, mirrored(box((0.09, 0.07, 0.8), (GUARD, y - way * 0.12, 0.5), FRAME)))
    # The steps to the cab, and the pipes and brass cocks of the injectors ahead of them.
    treads(m, -2.68, 0.62, FLOOR_UP, [(0.74, 1.3), (0.42, 1.34)], 1.28)
    if far:
        return
    m.add('trim', mirrored(pipe([(1.12, -2.2, 1.02), (1.12, -2.2, 0.72), (1.12, -1.95, 0.64), (1.12, -1.5, 0.78), (1.12, -1.2, 1.36), (1.12, -0.9, 1.5)], 0.03, COPPER, 5)), 180)
    m.add('trim', mirrored(move(lathe([(0, -0.1), (0.055, -0.08), (0.055, 0.08), (0, 0.1)], 6, BRASS, axis=1), (1.12, -2.02, 0.66))), 180)
    small(m, mirrored(box((0.1, 0.1, 0.12), (1.12, -2.2, 0.8), BRASS)))
    small(m, mirrored(prism([(-3.3, 0.98), (-3.3, 0.5), (-2.95, 0.42), (-1.75, 0.42), (-1.62, 0.98)], 0.66, 0.70, SMOKE)))


def cylinders(m):
    """The cylinders with their valve chests, the bars the crossheads slide between, and the frame the links hang from."""
    far = m.far
    y, z = CYLINDER
    ends = (y - 0.38, y + 0.38)
    round_ = lathe([(0, ends[0]), (0.29, ends[0]), (0.29, ends[1]), (0, ends[1])], 8 if far else 12, SMOKE, axis=1, turn=math.pi / 12)
    m.add('trim', mirrored(move(round_, (MAIN_OUT, 0, z))), 180 if far else 40)
    chest = prism([(0.715, 0.62), (MAIN_OUT + 0.29, 0.56), (MAIN_OUT + 0.33, 0.78), (MAIN_OUT + 0.33, 1.14), (0.715, 1.14)], y - 0.35, y + 0.35, BLACK, FRONT)
    m.add('trim', mirrored(chest))
    if far:
        return
    at = ends[1] + 0.02
    cover = lathe([(0, at - 0.03), (0.315, at - 0.03), (0.315, at + 0.02), (0, at + 0.025)], 12, LID, axis=1, turn=math.pi / 12)
    m.add('trim', mirrored(move(cover, (MAIN_OUT, 0, z))))
    m.add('trim', mirrored(move(lathe([(0, ends[1]), (0.09, ends[1] + 0.02), (0.085, ends[1] + 0.085), (0, ends[1] + 0.115)], 8, BRIGHT, axis=1), (MAIN_OUT, 0, z))), 50)
    loop = [(MAIN_OUT + 0.33, y - 0.27, 0.8), (MAIN_OUT + 0.33, y + 0.27, 0.8), (MAIN_OUT + 0.33, y + 0.27, 1.07), (MAIN_OUT + 0.33, y - 0.27, 1.07)]
    small(m, mirrored(lining(loop, (1, 0, 0), 0.014, LINE)))
    # The slide bars over and under the crosshead, held at their back end by a bracket from the frame.
    back = MAIN + AXLES['m'] - CRANK - 0.2
    for up in (-0.115, 0.115):
        small(m, mirrored(box((0.07, ends[0] - back, 0.035), (MAIN_OUT, (ends[0] + back) / 2, z + up), ROD)))
    bracket = prism([(0.62, 0.40), (MAIN_OUT + 0.05, 0.40), (MAIN_OUT + 0.05, 0.445), (MAIN_OUT - 0.02, 0.445), (MAIN_OUT - 0.02, 0.675), (MAIN_OUT + 0.05, 0.675), (MAIN_OUT + 0.05, 1.2), (0.62, 1.2)], back - 0.02, back + 0.03, FRAME, FRONT)
    small(m, mirrored(bracket))
    small(m, mirrored(box((VALVE_OUT - 0.6, 0.07, 0.07), ((VALVE_OUT + 0.6) / 2, LINK_Y, LINK_TOP), FRAME)))
    # The valve's own rod and its guide on the chest.
    m.add('trim', mirrored(move(lathe([(0, 2.44), (0.06, 2.44), (0.06, 2.66), (0, 2.66)], 6, BRIGHT, axis=1), (VALVE_OUT, 0, 0.94))), 180)


def motion(m):
    """The wheels and the rods, each part round the pin it turns about, all with their pins at the top."""
    far = m.far
    first = None
    for letter, y in AXLES.items():
        for side, sign in (('r', 1), ('l', -1)):
            name = 'wheel.%s%s' % (letter, side)
            at = (sign * TREAD, y, RADIUS)
            if far:
                m.stand(name, spoked_wheel(RADIUS, 0, WHEEL, sides=8, plain=True), at, 180)
            elif first:
                m.stand(name, None, at, like=first, turn=(0, 0, 0 if sign > 0 else 180))
            else:
                first = name
                m.stand(name, spoked_wheel(RADIUS, 8, WHEEL, CRANK, sides=18), at, 35)
    pin = RADIUS + CRANK
    y, z = AXLES['m'], CYLINDER[1]
    ahead = MAIN * math.cos(math.asin((pin - z) / MAIN))
    if far:
        m.add('trim', mirrored(box((0.05, 2.9, 0.09), (COUPLING_OUT, 0.6, RADIUS), ROD)), 180)
        return m.add('trim', mirrored(box((0.05, 1.4, 0.07), (MAIN_OUT, 2.0, z), ROD)), 180)

    def eye(solid, y, radius, thick, colour=ROD, z=0.0):
        return join(solid, move(lathe([(0, -thick), (radius, -thick), (radius, thick), (0, thick)], 8, colour), (0, y, z)))

    def made(name, solid, spot):
        for side, sign in (('r', 1), ('l', -1)):
            like = '%s.r' % name if side == 'l' else None
            m.stand('%s.%s' % (name, side), None if like else solid, (sign * spot[0], *spot[1:]), 95 if name != 'crosshead' else 60, like=like)

    front, back = AXLES['f'] - y, AXLES['r'] - y
    coupling = box((0.036, front - back, 0.085), (0, (front + back) / 2, 0), ROD)
    for at in (front, 0.0, back):
        eye(coupling, at, 0.085, 0.032)
    made('rod.coupling', coupling, (COUPLING_OUT, y, pin))
    # The connecting rod is made level, from its crank pin ahead to the crosshead: the game leans it.
    rod = prism([(0.0, -0.06), (MAIN, -0.04), (MAIN, 0.04), (0.0, 0.06)], -0.022, 0.022, ROD)
    join(rod, box((0.075, 0.2, 0.17), (0, 0, 0), ROD), box((0.06, 0.12, 0.11), (0, MAIN, 0), ROD))
    lean = math.degrees(math.atan2(z - pin, ahead))
    for side, sign in (('r', 1), ('l', -1)):
        m.stand('rod.main.%s' % side, rod if sign > 0 else None, (sign * MAIN_OUT, y, pin), 40, like=None if sign > 0 else 'rod.main.r', turn=(lean, 0, 0))
    cross = box((0.12, 0.26, 0.19), (0, 0.02, 0), BRIGHT)
    join(cross, lathe([(0, 0.1), (0.032, 0.1), (0.032, 1.18), (0, 1.18)], 8, ROD, axis=1))
    made('crosshead', cross, (MAIN_OUT, y + ahead, z))
    # What works the valve: a small crank on the big pin, the rod from it to the foot of the link, the
    # link, which hangs from the frame and rocks, and the rod from its middle to the valve.
    crank = bar((0, 0, 0), SMALL, 0.03, 0.06, ROD, up=(1, 0, 0))
    eye(crank, 0.0, 0.055, 0.02)
    made('crank', join(crank, box((0.09, 0.05, 0.05), (0.02, *SMALL[1:]), BRIGHT)), (VALVE_OUT - 0.045, y, pin))
    long = LINK_TOP - LINK_FOOT
    link = box((0.034, 0.055, long), (0, 0, -long / 2), ROD)
    for up in (0.0, -long):
        eye(link, 0.0, 0.045, 0.028, ROD, up)
    join(link, box((0.026, 0.17, 0.045), (0, 0.06, -0.12), ROD), box((0.026, 0.17, 0.045), (0, 0.06, -0.36), ROD), box((0.018, 0.04, 0.3), (0, 0.13, -0.24), ROD))
    # How far the link leans with the crank at the top: as far as its rod lets it.
    start = Vector((y + SMALL[1], pin + SMALL[2]))
    low, high = -0.6, 0.6
    for _ in range(40):
        swing = (low + high) / 2
        foot = Vector((LINK_Y + long * math.sin(swing), LINK_TOP - long * math.cos(swing)))
        low, high = (swing, high) if (foot - start).length < ECCENTRIC else (low, swing)
    down = LINK_TOP - 0.94
    thrust = box((0.028, ECCENTRIC, 0.045), (0, ECCENTRIC / 2, 0), ROD)
    lean = math.degrees(math.atan2(foot.y - start.y, foot.x - start.x))
    spindle = box((0.03, 1.5, 0.045), (0, 0.75, 0), ROD)
    for side, sign in (('r', 1), ('l', -1)):
        like = (lambda name: None) if sign > 0 else (lambda name: name + '.r')
        out = sign * (VALVE_OUT + 0.032)
        m.stand('link.%s' % side, None if like('link') else link, (sign * VALVE_OUT, LINK_Y, LINK_TOP), 95, like=like('link'), turn=(math.degrees(swing), 0, 0))
        m.stand('rod.link.%s' % side, None if like('link') else thrust, (out, *start), 40, like=like('rod.link'), turn=(lean, 0, 0))
        m.stand('rod.valve.%s' % side, None if like('link') else spindle, (out, LINK_Y + down * math.sin(swing), LINK_TOP - down * math.cos(swing)), 95, like=like('rod.valve'))
    # Where the link's rod takes hold of it: the game works out the rest from there.
    m.point('link.foot', (0, 0, -long), parent='link.r')


def lamps(m):
    front = TANK_FRONT + 0.16
    for x in (-0.86, 0.86):
        rail_lamp(m, 'lamp.head', (x, 3.50, 1.68), 0.145, foot=0.15)
    rail_lamp(m, 'lamp.head', (0, front + 0.12, 2.86), 0.135, foot=0.06)
    rail_lamp(m, 'lamp.head', (0.0, CAB_BACK - 0.2, 1.72), 0.13, way=-1, foot=0.08)
    if m.far:
        return
    small(m, box((0.3, 0.34, 0.03), (0, front - 0.03, 2.62), LID))
    small(m, box((0.3, 0.2, 0.03), (0, CAB_BACK - 0.09, 1.50), LID))
    # The air pump on the left of the smokebox, with its ribs.
    pump = [(0, 1.72), (0.13, 1.72), (0.17, 1.78), (0.13, 1.88), (0.17, 1.98), (0.13, 2.08), (0.09, 2.14), (0.09, 2.26), (0.15, 2.28), (0.15, 2.52), (0, 2.57)]
    m.add('trim', move(lathe(pump, 8, SMOKE, axis=2), (-0.98, TANK_FRONT + 0.2, -0.28)), 95)
    m.add('trim', pipe([(-0.98, TANK_FRONT + 0.2, 2.27), (-0.98, TANK_FRONT + 0.16, 2.44), (-0.8, TANK_FRONT - 0.1, 2.46), (-0.38, 2.2, 2.62), (-0.32, 1.95, 2.62)], 0.022, COPPER, 4), 180)


FAR_GLASS = '#4b5964'


def build(m):
    tanks(m)
    boiler(m)
    funnel(m)
    cab(m)
    frames(m)
    cylinders(m)
    motion(m)
    lamps(m)
    m.point('chimney', (0, 2.64, 4.03))


make('traffic', build, __file__, paintable=False)
