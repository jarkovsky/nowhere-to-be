# A round baler on a tractor's drawbar: a tall rounded machine between two smooth green side panels, a
# white tailgate that swings up from its top edge to let the bale out, a wide pickup low at the front
# and one pair of broad tyres.
#
#   body       the machine itself with its drawbar, side panels, pickup hood and the pickup's own small wheels
#   gate       the tailgate, hinged along the top: turned about X
#   reel       the pickup's drum of tines: turned about X
#   wheel.l/r  the pair of wheels
#
# It is built in the tractor's own frame, its drawbar's eye on the tractor's hitch at (0, -2.42, 0.78).
# Blender -b --factory-startup -P models/baler.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit.vehicle.field import RUBBER, arm, ladder  # noqa: E402
from kit.works.base import add_copy, add_mesh, bake_shade, export, start  # noqa: E402
from kit.works.solids import SIDE, Shape, inset, rounded  # noqa: E402

GREEN, WHITE = '#a7bf35', '#eef0ea'
DARK, FRAME, STEEL, GREY = '#2b2f30', '#3b4041', '#7f8686', '#a3a8a6'
RED, GUARD, AMBER, TAIL = '#c93a2c', '#e0b52a', '#ef9a2a', '#c2302a'

AXLE, RADIUS, TRACK = -5.42, 0.465, 1.13
HINGE = (0, -5.5, 2.52)
REEL = (0, -4.02, 0.44)
#: Half the width of the bale chamber, and of what goes between the two side panels.
CORE = 0.94

#: The side panels and the crest above them, seen from the side as (y, z, corner radius).
PANEL = [(-3.98, 1.18, 0.16), (-3.94, 2.27, 0.12), (-5.68, 2.6, 0.5), (-6.12, 2.12, 0.6), (-6.3, 1.45, 0.4), (-6.02, 1.04, 0.35), (-4.3, 1.0, 0.3)]
CREST = [(-4.04, 2.2, 0.03), (-4.1, 2.68, 0.14), (-4.95, 2.93, 0.25), (-5.72, 2.52, 0.05)]
GATE = [(-5.56, 2.52, 0.03), (-5.98, 2.57, 0.18), (-6.36, 2.34, 0.4), (-6.6, 1.72, 0.5), (-6.5, 1.27, 0.12), (-5.62, 1.27, 0.03)]


def domed(shape, points, middle, base, rise, side, colour, steps):
    """A panel pressed from sheet: the outline `points` drawn in ring by ring towards `middle`, and
    standing out from x = `base` by up to `rise` as it goes, so that it is round over its whole face."""
    around = rounded(points, 3) if not shape.simple else [(p[0], p[1]) for p in points]
    rings = [[(side * (base - 0.03), y, z) for y, z, *_ in around]]
    for share, out in steps:
        rings.append([(side * (base + rise * out), middle[0] + (y - middle[0]) * share, middle[1] + (z - middle[1]) * share) for y, z, *_ in around])
    count, levels = len(around), len(rings)
    shape.loft(rings, colour, [True] * count, [True] * count, [False] + [True] * (levels - 1))


def panels(shape):
    full = [(1, 0.25), (0.955, 0.6), (0.78, 0.88), (0.4, 1.0)]
    for s in (-1, 1):
        domed(shape, PANEL, (-5.05, 1.78), CORE + 0.045, 0.22, s, GREEN, [(1, 0.4), (0.9, 1)] if shape.simple else full)
        domed(shape, CREST, (-4.85, 2.55), CORE + 0.02, 0.1, s, WHITE, [(1, 0.5), (0.85, 1)] if shape.simple else full[:3])


def chamber(shape):
    """What is dark between the panels: the bale chamber, open at the front where its rollers show."""
    front = [(-4.12, 1.0), (-4.3, 1.6), (-4.14, 2.0), (-4.2, 2.62), (-4.5, 2.86), (-4.95, 2.88), (-5.52, 2.5), (-5.58, 1.0), (-5.2, 0.66), (-4.6, 0.62)]
    if shape.simple:
        front = [front[0], front[3], front[5], front[6], front[8], front[9]]
    shape.prism(front, -CORE, CORE, DARK, SIDE)
    # The frame it sits on, narrow enough to go between the wheels, and the axle.
    shape.box((-0.8, -5.75, 0.5), (0.8, -4.45, 0.98), FRAME, 0.02)
    if shape.simple:
        return
    for y, z in ((-4.19, 1.2), (-4.2, 1.42), (-4.14, 1.66)):
        shape.cylinder((-CORE + 0.02, y, z), (CORE - 0.02, y, z), 0.085, STEEL, 7)
    # The box the roll of net wrap rides in across the front, and the hood over the belts.
    shape.prism(rounded([(-3.82, 1.86, 0.03), (-3.86, 2.02, 0.05), (-4.2, 2.2, 0.03), (-4.24, 1.9, 0.03)], 1), -CORE + 0.03, CORE - 0.03, GREY, SIDE, 0.015)
    shape.prism(rounded([(-4.17, 2.66, 0.03), (-4.2, 2.93, 0.05), (-4.62, 3.0, 0.05), (-4.76, 2.84, 0.03)], 1), -0.62, 0.62, GREY, SIDE, 0.015)
    for s in (-1, 1):
        # The ram that lifts the gate, in the gap behind the panel's top.
        shape.cylinder((s * 0.8, -5.0, 2.86), (s * 0.8, -5.42, 2.63), 0.04, FRAME, 5)


def drawbar(shape):
    eye = (0, -2.42, 0.82)
    if shape.simple:
        arm(shape, [eye, (0, -4.3, 1.08)], [(0.16, 0.16), (0.4, 0.24)], FRAME, soft=0)
        return
    arm(shape, [eye, (0, -2.9, 0.88), (0, -4.3, 1.08)], [(0.13, 0.09), (0.2, 0.2), (0.44, 0.26)], FRAME)
    shape.cylinder((0, -2.42, 0.76), (0, -2.42, 0.88), 0.085, STEEL, 9)
    # The shaft that drives it, in its yellow guard, under the drawbar, and its gearbox.
    shape.lathe([(0.075, 0), (0.075, 0.18), (0.05, 0.22), (0.05, 1.42), (0.085, 1.62)], GUARD, 7, (0, -2.2, 0.62), (0, -1, 0.12))
    shape.box((-0.22, -4.3, 0.68), (0.22, -3.78, 0.98), FRAME, 0.03)
    # The stand it is parked on, drawn up, and a step with its ladder to reach the net.
    shape.box((0.2, -3.2, 0.46), (0.29, -3.1, 1.12), STEEL, 0.012)
    shape.box((-0.72, -3.78, 1.12), (0.2, -3.42, 1.17), FRAME)
    ladder(shape, (-0.42, -3.44, 1.16), (-0.42, -3.4, 2.1), (0.5, 0, 0), 3, DARK, 0.022)
    for x in (-0.06, 0.04):
        shape.pipe([(x, -2.3, 1.0), (x, -2.55, 1.36), (x * 1.5, -2.95, 1.4), (x * 2, -3.4, 1.18)], 0.018, DARK, 3)


def pickup(shape):
    """The housing of the pickup, wider than the machine behind it, and the wheels it follows the ground on."""
    y, z = REEL[1], REEL[2]
    cheek = [(y + 0.18, z - 0.24, 0.08), (y + 0.34, z + 0.02, 0.1), (y + 0.16, z + 0.3, 0.1), (y - 0.5, z + 0.36, 0.05), (y - 0.62, z + 0.05, 0.1), (y - 0.3, z - 0.26, 0.1)]
    if shape.simple:
        shape.prism([p[:2] for p in cheek], -1.08, 1.08, FRAME)
        return
    for s in (-1, 1):
        x0, x1 = sorted((s * 1.0, s * 1.1))
        shape.prism(rounded(cheek, 2), x0, x1, FRAME, SIDE, 0.015)
        shape.cylinder((s * 1.09, y - 0.3, z + 0.02), (s * 1.115, y - 0.3, z + 0.02), 0.045, AMBER, 6)
        # Each small wheel hangs outside the housing on a bent arm.
        arm(shape, [(s * 1.14, y - 0.4, z + 0.24), (s * 1.16, y + 0.08, z + 0.22), (s * 1.16, y + 0.2, 0.22)], [(0.05, 0.07)] * 3, FRAME)
        shape.cylinder((s * 1.05, y - 0.4, z + 0.24), (s * 1.16, y - 0.4, z + 0.24), 0.045, STEEL, 5)
        middle = s * 1.27
        shape.lathe([(0.12, -0.065), (0.205, -0.078, True), (0.225, 0, True), (0.205, 0.078, True), (0.12, 0.065)], RUBBER, 11, (middle, y + 0.2, 0.225), ring=True)
        shape.lathe([(0.125, -0.045), (0.125, 0.045)], RED, 8, (middle, y + 0.2, 0.225))
        shape.cylinder((s * 1.15, y + 0.2, 0.225), (s * 1.335, y + 0.2, 0.225), 0.035, STEEL, 5)
    # The hood that holds the hay down over the tines, and the plate it runs back over into the chamber.
    shape.prism(rounded([(y + 0.36, z + 0.1, 0.02), (y + 0.3, z + 0.24, 0.05), (y + 0.08, z + 0.37, 0.04), (y + 0.06, z + 0.33, 0.02), (y + 0.3, z + 0.12, 0.02)], 1), -0.99, 0.99, GREY, SIDE)
    shape.prism([(y - 0.22, z - 0.2), (y - 0.22, z + 0.2), (y - 0.6, z + 0.3), (y - 0.6, z - 0.1)], -0.99, 0.99, DARK, SIDE)
    for s in (-1, 1):
        arm(shape, [(s * 0.7, y - 0.55, z + 0.5), (s * 0.7, y + 0.02, z + 0.36)], [(0.06, 0.08)] * 2, FRAME, soft=0)


def reel(shape):
    y, z = REEL[1], REEL[2]
    shape.cylinder((-0.98, y, z), (0.98, y, z), 0.2, STEEL, 10)
    # The tines stand in four rows round the drum, each row one comb: too many to be made one by one.
    for k in range(4):
        turn = math.pi / 2 * k + 0.4
        for x in range(6):
            across = -0.8 + x * 0.32 + (0.07 if k % 2 else -0.07)
            root, tip = 0.19, 0.31
            way = (math.sin(turn), math.cos(turn))
            bent = (math.sin(turn + 0.14), math.cos(turn + 0.14))
            shape.pipe([(across, y + way[0] * root, z + way[1] * root), (across, y + bent[0] * tip, z + bent[1] * tip)], 0.014, AMBER, 3)


def gate(shape):
    if shape.simple:
        shape.prism([p[:2] for p in GATE], -CORE + 0.04, CORE - 0.04, WHITE)
        shape.prism([(-5.7, 0.98), (-5.7, 1.29), (-6.62, 1.29), (-6.56, 1.02)], -1.0, 1.0, FRAME)
        return
    around = rounded(GATE, 3)
    count = len(around)
    rings = []
    for x, by in ((-0.93, 0.14), (-0.9, 0.055), (-0.76, 0.0), (0.76, 0.0), (0.9, 0.055), (0.93, 0.14)):
        rings.append([(x, p[0], p[1]) for p in inset(around, by)])
    shape.loft(rings, WHITE, [p[2] for p in around], [p[3] for p in around], [True] * 6)
    # Its dark lining, seen when it is up, and the beam across its foot that carries the lamps.
    shape.box((-0.86, -5.64, 1.36), (0.86, -5.55, 2.44), DARK)
    shape.prism(rounded([(-5.62, 0.98, 0.04), (-5.6, 1.31, 0.02), (-6.64, 1.31, 0.03), (-6.6, 1.05, 0.06), (-6.2, 0.98, 0.1)], 1), -0.98, 0.98, FRAME, SIDE, 0.02)
    for s in (-1, 1):
        shape.box((s * 0.84 - 0.1, -6.655, 1.12), (s * 0.84 + 0.1, -6.6, 1.24), TAIL)
        shape.box((s * 0.84 - 0.1, -6.653, 1.06), (s * 0.84 + 0.1, -6.6, 1.105), AMBER)
        x0, x1 = sorted((s * 0.97, s * 0.995))
        shape.cylinder((x0, -6.3, 1.17), (x1, -6.3, 1.17), 0.04, AMBER, 8)


def wheel(shape, x):
    """A broad low tyre with shallow blocks round its shoulders, on a dished red rim, the same on both faces."""
    at, r, half = (x, AXLE, RADIUS), RADIUS, 0.25
    if shape.simple:
        shape.lathe([(r, -half), (r, half)], RUBBER, 24, at)
        shape.lathe([(r * 0.58, -half - 0.012), (r * 0.58, half + 0.012)], RED, 16, at)
        return
    shape.lathe(
        [(0.26, -half * 0.86), (0.37, -half, True), (r - 0.013, -half * 0.76, True),
         (r - 0.013, half * 0.76, True), (0.37, half, True), (0.26, half * 0.86)],
        RUBBER, 16, at, ring=True)
    for k in range(9):
        for s in (-1, 1):
            turn = 2 * math.pi * (k + (0.25 if s > 0 else -0.25)) / 9
            across = [(s * half * 0.3, r - 0.03, r - 0.001, 0.13), (s * half * 0.98, r - 0.075, r - 0.026, 0.11)]
            rings = []
            for level, foot, top, wide in across:
                lean = turn - (0.09 if abs(level) > half * 0.5 else 0)
                rings.append([(x + level, AXLE + q * math.sin(a), RADIUS + q * math.cos(a)) for q, a in ((foot, lean - wide), (top, lean - wide), (top, lean + wide), (foot, lean + wide))])
            shape.loft(rings, '#363a3a', [True] * 4, [True] * 4, [True, True])
    lip = half * 0.86 + 0.012
    shape.lathe(
        [(0.075, -0.13), (0.09, -0.08), (0.245, -lip, True), (0.272, -lip),
         (0.272, lip), (0.245, lip, True), (0.09, 0.08), (0.075, 0.13)],
        RED, 11, at)


start()
shape = Shape()
chamber(shape)
panels(shape)
drawbar(shape)
pickup(shape)
for s in (-1, 1):
    shape.cylinder((s * 0.7, AXLE, RADIUS), (s * 0.98, AXLE, RADIUS), 0.06, FRAME, 8)
    # The plate the axle's end is bolted to.
    shape.prism(rounded([(AXLE + 0.22, 0.98, 0.03), (AXLE - 0.22, 0.98, 0.03), (AXLE - 0.12, 0.36, 0.08), (AXLE + 0.12, 0.36, 0.08)], 1), *sorted((s * 0.8, s * 0.84)), FRAME, SIDE)
body = add_mesh('body', shape)
shape = Shape()
gate(shape)
door = add_mesh('gate', shape, HINGE)
shape = Shape()
reel(shape)
drum = add_mesh('reel', shape, REEL)
shape = Shape()
wheel(shape, -TRACK)
left = add_mesh('wheel.l', shape, (-TRACK, AXLE, RADIUS))
add_copy('wheel.r', left, (TRACK, AXLE, RADIUS))
bake_shade([body, door], darkest=0.6)
bake_shade([drum, left], darkest=0.7, floor=False)

shape = Shape(simple=True)
chamber(shape)
panels(shape)
drawbar(shape)
pickup(shape)
gate(shape)
for s in (-1, 1):
    wheel(shape, s * TRACK)
bake_shade([add_mesh('far', shape)], darkest=0.6)
export('machine', __file__)
