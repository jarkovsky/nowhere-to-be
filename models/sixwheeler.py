# The six-wheeler: a modern army lorry with all three axles driven, on tall single tyres and one
# thick tube for a spine. A low cab folded from flat plates leans back over a bumper that juts out
# like a plough; behind it stand two caged radiators and the spare wheel, and then an open bed
# whose sides are drop-down boards of ribbed sheet between posts, with lockers and the fuel tank
# hung under it ahead of the back wheels.
# Blender -b --factory-startup -P models/sixwheeler.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cabover import GRILLE, PLASTIC  # noqa: E402
from kit.vehicle.emergency import ROUND, axle, drum, plain_lamp  # noqa: E402
from kit.vehicle.platecab import CAB_BACK, FRAME, NOSE, RADIUS, ROOF, block_wheels, broad_cab, plough  # noqa: E402
from kit.vehicle.wheel import tyre  # noqa: E402

PAINT = '#ffffff'
PLANKS = '#8f7350'
TANK = '#3a3f42'

# The wheels: one axle under the cab and two under the bed.
FRONT_AXLE, MIDDLE_AXLE, REAR_AXLE = 2.575, -1.125, -2.575
FRONT, BACK_OF_CAB = FRONT_AXLE + NOSE, FRONT_AXLE + CAB_BACK

# The bed: its two ends, half its width, the height of its floor and how high its boards stand on it.
BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_SIDES = 1.30, -3.86, 1.25, 1.62, 0.58
THICK, HEAD = 0.05, 0.10


def board(m, run, across, out, low, high, ribs=3):
    """One drop-down board from `run[0]` to `run[1]` along the vehicle (or across it, if `across`), its
    outer face at `out`, with ribs pressed along it."""
    a, b = sorted(run)
    length, mid, tall = b - a, (a + b) / 2, high - low

    def place(depth, wide, deep, z, height):
        at = out + (1 if out > 0 else -1) * depth
        return ((wide, deep, height), (mid, at, z)) if across else ((deep, wide, height), (at, mid, z))

    size, at = place(-THICK / 2, length, THICK, (low + high) / 2, tall)
    solid = box(size, at, PAINT)
    if m.far:
        m.add('painted', solid)
        return
    for k in range(ribs):
        z = low + tall * (k + 0.6) / (ribs + 0.2)
        size, at = place(0.003, length - 0.06, 0.056, z, 0.07)
        join(solid, soften(box(size, at, PAINT), 0.018, 1))
    m.add('painted', solid)


def post(m, at, across, out, low, high, wide=0.09):
    """An upright post between two boards, with the dark latch that holds them."""
    way = 1 if out > 0 else -1
    size = (wide, 0.07, high - low) if across else (0.07, wide, high - low)
    where = (at, out + way * 0.005, (low + high) / 2) if across else (out + way * 0.005, at, (low + high) / 2)
    solid = box(size, where, PAINT)
    m.add('painted', solid if m.far else soften(solid, 0.012, 1))
    if m.far:
        return
    size = (wide + 0.05, 0.03, 0.05) if across else (0.03, wide + 0.05, 0.05)
    where = (at, out + way * 0.045, high - 0.12) if across else (out + way * 0.045, at, high - 0.12)
    m.add('trim', box(size, where, FRAME), ROUND)


def bed(m):
    """The open bed: a planked floor on its bearers, two boards a side, one across the tail and a higher one behind the cab."""
    far = m.far
    a, b, h, floor, top = BED_FRONT, BED_BACK, BED_HALF, BED_FLOOR, BED_FLOOR + BED_SIDES
    low = floor - 0.065
    inside = h - THICK
    m.add('trim', box((inside * 2 + 0.02, a - b - 0.04, 0.07), (0, (a + b) / 2, floor - 0.035), PLANKS))
    # The frame round the floor's edge, under the boards.
    m.add('painted', mirrored(box((0.09, a - b, 0.10), (h - 0.051, (a + b) / 2, floor - 0.10), PAINT)))
    m.add('painted', box((h * 2 - 0.18, 0.09, 0.10), (0, b + 0.045, floor - 0.10), PAINT))
    if not far:
        for k in range(1, 12):
            m.add('trim', box((0.014, a - b - 0.12, 0.006), (-inside + inside * 2 * k / 12, (a + b) / 2, floor), '#6d583d'), ROUND, casts=False)
        for k in range(7):
            m.add('trim', box((h * 2 - 0.16, 0.09, 0.09), (0, a - 0.35 - (a - b - 0.7) * k / 6, floor - 0.115), FRAME), ROUND)
    gap = 0.055
    count = 2
    each = (a - b - 0.10) / count
    for k in range(count):
        front = a - 0.05 - each * k
        for side in (-1, 1):
            board(m, (front - gap, front - each + gap), False, side * h, low, top)
    for k in range(count + 1):
        y = a - 0.05 - each * k
        for side in (-1, 1):
            post(m, y, False, side * h, low - 0.12, top + 0.02)
    if not far:
        # The hinges the boards drop on.
        for k in range(count):
            for share in (0.2, 0.8):
                m.add('trim', mirrored(box((0.05, 0.07, 0.09), (h + 0.004, a - 0.05 - each * (k + share), low + 0.015), FRAME)), ROUND)
    board(m, (-h + 0.055, h - 0.055), True, b, low, top)
    # The board behind the cab stands a little higher than the others.
    board(m, (-h + 0.055, h - 0.055), True, a, low, top + HEAD)
    if not far:
        # Side lamps in the edge of the frame.
        for y in (a - 0.45, (a + b) / 2, b + 0.5):
            m.add('trim', mirrored(box((0.02, 0.10, 0.045), (h + 0.004, y, floor - 0.10), AMBER)), casts=False)


def behind_the_cab(m):
    """What stands between the cab and the bed: a radiator in its cage at either side with a round
    fan under it, and the spare wheel on edge behind them, held by a strap."""
    y = BACK_OF_CAB - 0.21
    m.add('trim', mirrored(box((0.44, 0.36, 1.20), (0.98, y, 2.08), '#1f2325')))
    spare = y - 0.36
    if m.far:
        m.add('trim', box((1.24, 0.36, 1.24), (0.42, spare, 1.98), RUBBER))
        return
    m.add('trim', mirrored(box((0.012, 0.26, 0.96), (1.206, y, 2.10), '#59626a')), ROUND, casts=False)
    for k in range(4):
        m.add('trim', mirrored(box((0.024, 0.020, 1.14), (1.212, y - 0.15 + k * 0.10, 2.08), '#2f3538')), ROUND, casts=False)
    for z in (1.54, 1.90, 2.26, 2.62):
        m.add('trim', mirrored(box((0.024, 0.34, 0.022), (1.216, y, z), '#2f3538')), ROUND, casts=False)
    fan = lathe([(0, -0.12), (0.19, -0.12), (0.19, 0.10), (0.15, 0.12), (0.05, 0.10), (0, 0.13)], 14, '#3a4145', axis=0)
    m.add('trim', mirrored(move(fan, (1.05, y - 0.04, 1.30))), 50)
    wheel_ = tyre(RADIUS - 0.01, 0.36, 0.3, lugs=12, depth=0.035, land=0.55)
    join(wheel_, lathe([(0, -0.12), (0.31, -0.12), (0.31, 0.10), (0.26, 0.05), (0, 0.05)], 12, '#454b4f'))
    m.add('trim', move(turn(wheel_, 'Z', 90), (0.52, spare, 1.98)))
    m.add('trim', box((2.0, 0.34, 0.08), (0, spare, 1.33), FRAME))
    m.add('trim', box((0.10, 0.10, 1.2), (-0.16, spare - 0.02, 1.9), FRAME), ROUND)
    m.add('trim', box((0.10, 0.42, 0.055), (1.10, spare + 0.05, 1.98), '#d0702c'), ROUND)
    # The pipe of the exhaust and that of the air intake climb on the left.
    m.add('trim', pipe([(-0.50, spare, 1.3), (-0.50, spare, 2.66), (-0.55, spare - 0.08, 2.80)], 0.06, TANK, 8), 70)
    m.add('trim', pipe([(-0.86, spare, 1.3), (-0.86, spare, 2.56)], 0.085, PLASTIC, 10), 70)
    m.add('trim', move(lathe([(0, -0.02), (0.15, -0.02), (0.15, 0.10), (0.11, 0.17), (0, 0.18)], 12, PLASTIC, axis=2), (-0.86, spare, 2.56)), 50)


def under(m):
    """The spine and the axles, the frame on it, and what hangs from that ahead of the back wheels."""
    far = m.far
    m.add('trim', mirrored(box((0.10, 7.36, 0.34), (0.43, -0.05, 1.22), FRAME)))
    if far:
        m.add('trim', box((2.0, 1.7, 0.5), (0, 0.72, 1.0), TANK))
        return
    for y in (FRONT_AXLE, MIDDLE_AXLE, REAR_AXLE):
        axle(m, y, RADIUS, 0.82, FRAME, 0.085, 0.24, sides=8)
    for y in (MIDDLE_AXLE, REAR_AXLE):
        m.add('trim', mirrored(box((0.12, 0.7, 0.10), (0.6, y, 0.92), '#202325')))
        m.add('trim', mirrored(pipe([(0.62, y, 0.70), (0.62, y, 1.22)], 0.10, '#202325', 8)), 70)
    m.add('trim', pipe([(0, FRONT_AXLE, RADIUS + 0.04), (0, REAR_AXLE, RADIUS + 0.04)], 0.13, TANK, 8), 70)
    m.add('trim', box((0.8, 1.7, 0.42), (0, FRONT_AXLE + 0.35, 0.98), FRAME))
    m.add('trim', box((1.42, 1.5, 0.5), (0, FRONT_AXLE, 1.24), '#1b1e20'))
    m.add('trim', box((2.0, 0.09, 1.7), (0, BACK_OF_CAB - 0.03, 1.80), '#202325'))
    # The fuel tank on the right with its straps, and two lockers on the left.
    tank = box((0.62, 1.10, 0.62), (0.90, 0.62, 1.00), TANK)
    m.add('trim', soften(tank, 0.07, 2))
    for y in (0.30, 0.94):
        m.add('trim', soften(box((0.65, 0.06, 0.65), (0.90, y, 1.00), FRAME), 0.075, 2), casts=False)
    m.add('trim', move(lathe([(0, 0), (0.07, 0), (0.07, 0.04), (0, 0.04)], 8, '#8b938f', axis=2), (0.98, 0.98, 1.30)), 50)
    for y, long in ((0.92, 0.52), (0.33, 0.56)):
        m.add('trim', soften(box((0.62, long, 0.62), (-0.90, y, 1.00), TANK), 0.02, 1))
        m.add('trim', soften(box((0.03, long - 0.10, 0.50), (-1.215, y, 1.00), TANK), 0.010, 1), casts=False)
        m.add('trim', box((0.03, 0.12, 0.03), (-1.235, y, 1.16), FRAME), ROUND)
    # The bearers across the frame that these hang from, and one for the drum and the front wheels' flaps.
    for y in (0.92, 0.33):
        m.add('trim', box((1.3, 0.08, 0.10), (0, y, 1.18), FRAME), ROUND)
    m.add('trim', box((1.9, 0.07, 0.20), (0, 1.60, 0.97), FRAME), ROUND)
    drum(m, (0.86, 1.62, 0.98), (0.86, 1.28, 0.98), 0.17, '#4a5053', 10)


def guards(m):
    """The mudguards of the back axles: a plate over both that turns down round the tyres at either end, with a flap behind."""
    if m.far:
        return
    inner, reach = 0.80, RADIUS + 0.17
    turns = [math.radians(a) for a in (22, 38, 54, 70)]
    front = [(MIDDLE_AXLE + reach * math.cos(a), RADIUS + reach * math.sin(a)) for a in turns]
    back = [(REAR_AXLE - reach * math.cos(a), RADIUS + reach * math.sin(a)) for a in reversed(turns)]
    rings = [[Vector((inner, y, z)), Vector((1.23, y, z)), Vector((1.23, y, z - 0.035)), Vector((inner, y, z - 0.035))] for y, z in front + back]
    m.add('trim', mirrored(sweep(rings, PLASTIC)), 50)
    mud_flap(m, (1.0, back[-1][0] + 0.01, 1.0), (0.46, 0.40))
    mud_flap(m, (1.0, FRONT_AXLE - 0.96, 0.92), (0.46, 0.40))


def tail(m):
    """The bar under the tail with its lamps, the eye a trailer hangs from, and two steps."""
    y = BED_BACK + 0.16
    m.add('trim', soften(box((2.36, 0.10, 0.17), (0, y, 1.10), FRAME), 0.012, 1) if not m.far else box((2.36, 0.10, 0.17), (0, y, 1.10), FRAME))
    m.add('trim', mirrored(box((0.09, 0.12, 0.40), (0.43, y + 0.02, 1.32), FRAME)))
    plain_lamp(m, 'lamp.tail', (0.98, y - 0.05, 1.10), (0.24, 0.11), -1)
    plain_lamp(m, 'lamp.reverse', (0.76, y - 0.05, 1.10), (0.11, 0.11), -1, lens=WHITE)
    if m.far:
        return
    m.add('trim', soften(box((0.36, 0.16, 0.26), (0, y - 0.02, 1.02), FRAME), 0.02, 1))
    m.add('trim', box((0.16, 0.12, 0.05), (0, y - 0.14, 1.00), '#8b938f'))
    m.add('trim', mirrored(pipe([(0.62, y - 0.05, 1.02), (0.62, y - 0.10, 0.86), (0.34, y - 0.10, 0.86), (0.34, y - 0.05, 1.02)], 0.018, FRAME, 5)), 70)


def build(m):
    far = m.far
    broad_cab(m, FRONT_AXLE, PAINT)
    plough(m, FRONT_AXLE, FRAME, well=('#3f464a', '#4d5559'))
    if not far:
        # The round hatch over the man beside the driver, with its lid shut.
        ring = lathe([(0, -0.02), (0.36, -0.02), (0.36, 0.05), (0.33, 0.065), (0.28, 0.065), (0.26, 0.085), (0, 0.095)], 20, PAINT, axis=2)
        m.add('painted', move(ring, (0.42, FRONT_AXLE + 0.12, ROOF)), 30)
        m.add('trim', box((0.10, 0.16, 0.05), (0.42, FRONT_AXLE - 0.26, ROOF + 0.05), FRAME))
        # The cooling louvres in the cab's side behind the door.
        for k in range(3):
            m.add('trim', mirrored(box((0.016, 0.26, 0.024), (1.247, FRONT_AXLE - 0.14, 2.04 + k * 0.045), GRILLE)), ROUND, casts=False)
    behind_the_cab(m)
    under(m)
    guards(m)
    bed(m)
    tail(m)
    aerial(m, (-0.90, FRONT_AXLE - 0.30, ROOF - 0.01), 0.8)
    block_wheels(m, [('f', FRONT_AXLE), ('m', MIDDLE_AXLE), ('r', REAR_AXLE)], '#5f676b')

    # Flat holders for the number plates: in the middle of the nose, and under the bed's tail.
    m.add('trim', box((0.54, 0.05, 0.14), (0, FRONT + 0.024, 1.58), PLASTIC))
    y = BED_BACK + 0.10
    m.point('plate.front', (0, FRONT + 0.051, 1.58))
    m.point('plate.rear', (0, y + 0.002, 1.10), (0, 0, 180))
    m.point('hitch', (0, y - 0.12, 0.98), (0, 0, 180))
    m.point('winch', (0, FRONT + 0.32, 0.90))
    m.point('lamp.beam', (0, FRONT + 0.30, 0.98))
    m.point('seat', (-0.62, FRONT_AXLE + 0.35, 1.85))
    m.point('rack', (0, FRONT_AXLE - 0.05, ROOF + 0.10))
    m.point('flag', (BED_HALF - 0.03, BED_BACK + 0.06, BED_FLOOR + BED_SIDES))
    m.point('teddy', (-0.45, FRONT_AXLE - 0.05, ROOF + 0.03))
    m.point('bed.middle', (0, (BED_FRONT + BED_BACK) / 2, BED_FLOOR))


make('garage', build, __file__)
