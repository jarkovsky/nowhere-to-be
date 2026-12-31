# An old bush plane left standing on a grass strip: a high wing on struts, fat tyres, and its tail on the ground. 7 m long,
# 10.8 m across, cream with a red band gone pale in the sun.
#   Blender -b --factory-startup -P models/bushplane.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy
from kit.forms import Shape, at
from kit.savanna.beast import mixed, noise
from kit.savanna.still import rod, sheet, solid, still, turned

COLOURS = CREAM, RED, GLASS, DARK, TYRE, STEEL, WOOD = ['#d9d0b8', '#a5452f', '#33454c', '#3a3733', '#2c2a28', '#8b8a84', '#7a4e2c']
CREAMY, BAND, PANE, GAP, RUBBER, METAL, BLADE = range(7)
#: It sits back on its tail wheel by this much, about where its main wheels stand.
SIT, STAND = 10.8, (0, 0.95, 0.4)

plane = still()
near, far = Shape(), Shape()


def body_slot(u, angle, p):
    if 2 <= u < 3 and angle < 66:
        return PANE
    if 3 <= u < 5 and 42 < angle < 84 and p.y > -0.75:
        return PANE
    return BAND if 84 < angle < 108 and u > 0.9 else CREAMY


for shape, sides in ((near, 20), (far, 8)):
    shape.tube([at(2.5, 1.2, 0.34, 0.27, 0.3, n=2.5), at(2.3, 1.22, 0.4, 0.33, 0.38, n=2.7), at(1.5, 1.27, 0.435, 0.4, 0.44, n=3.0, hard=True), at(0.86, 1.33, 0.46, 0.76, 0.5, n=3.6, hard=True), at(0.05, 1.33, 0.47, 0.78, 0.5, n=3.6),
                at(-0.72, 1.32, 0.45, 0.76, 0.48, n=3.4, hard=True), at(-1.7, 1.3, 0.34, 0.43, 0.38, n=3.0), at(-3.0, 1.29, 0.2, 0.27, 0.24, n=2.6), at(-4.15, 1.28, 0.06, 0.17, 0.12, n=2.2)],
               sides=sides, sub=1, way=(0, 1, 0), start=('dome', 0.07), end=('dome', 0.05), slot=body_slot, turn=0)
    # The wing: one plank with round tips, its front edge thick and its back edge thin, tips a little higher.
    outline = [(-5.4, 0.36), (-5.25, 0.62), (-4.9, 0.78)] + [(x, 0.8) for x in (-2.6, 0, 2.6)] + [(4.9, 0.78), (5.25, 0.62), (5.4, 0.36)]
    rings = []
    for x, lead in outline:
        rise, trail = 2.12 + 0.012 * abs(x), -0.82 if abs(x) < 5 else -0.82 + (abs(x) - 5) * 1.6
        deep = lead - trail
        thick = 0.105 if abs(x) < 5.2 else 0.05
        rings.append([(x, lead - deep * a, rise + thick * b) for a, b in ((0, 0.1), (0.06, 0.85), (0.25, 1.35), (0.6, 0.85), (1, 0.05), (1, -0.1), (0.5, -0.45), (0.08, -0.5))])
    wing = solid(rings, CREAMY)
    wing.slots = [BAND if abs(sum((wing.points[i].x for i in f)) / 3) > 4.95 else CREAMY for f in wing.faces]
    shape.add(wing)
    # The tail.
    for side in (-1, 1):
        shape.add(sheet([(side * 0.04, -3.25, 1.36), (side * 1.3, -3.55, 1.38), (side * 1.52, -3.8, 1.38), (side * 1.45, -4.35, 1.38), (side * 0.18, -4.4, 1.36), (side * 0.04, -4.2, 1.36)], (0, 0, 0.05), CREAMY))
    shape.add(sheet([(0, -2.9, 1.5), (0, -3.65, 2.1), (0, -3.9, 2.42), (0, -4.2, 2.5), (0, -4.55, 2.36), (0, -4.68, 1.9), (0, -4.6, 1.2), (0, -4.15, 1.15)], (0.055, 0, 0), BAND))
    for side in (-1, 1):
        for y, foot in ((0.55, 0.35), (-0.45, 0.2)):
            shape.add(rod((side * 0.44, foot, 0.88), (side * 2.95, y, 2.1), 0.035, sides=5 if shape is near else 3, slot=CREAMY))
        # A leg of three bars, and a soft fat tyre.
        for y in (1.2, 0.5):
            shape.add(rod((side * 0.36, y, 0.86), (side * 0.92, 0.95, 0.42), 0.032, sides=5 if shape is near else 3, slot=GAP))
        shape.add(rod((side * 0.05, 0.92, 0.8), (side * 0.86, 0.95, 0.46), 0.028, sides=5 if shape is near else 3, slot=METAL))
        tyre = Shape().tube([at(0.95, 0.4, r, x=side * x) for x, r in ((0.84, 0.2), (0.86, 0.32), (0.92, 0.385), (1.0, 0.4), (1.08, 0.385), (1.14, 0.32), (1.16, 0.2))], sides=18 if shape is near else 7, side=(0, 1, 0), start='flat', end='flat',
                            slot=RUBBER)
        shape.add(tyre)
        if shape is near:
            shape.add(rod((side * 0.82, 0.95, 0.4), (side * 1.19, 0.95, 0.4), 0.13, sides=10, slot=METAL))

# Only close by: the engine's openings, the exhaust, seams of doors, flaps, the tail wheel and its wires.
near.add(rod((-0.23, 2.575, 1.27), (-0.23, 2.45, 1.27), 0.095, sides=10, slot=GAP)).add(rod((0.23, 2.575, 1.27), (0.23, 2.45, 1.27), 0.095, sides=10, slot=GAP))
near.add(rod((0.16, 2.2, 0.86), (0.2, 1.9, 0.72), 0.045, sides=7, slot=METAL))
for side in (-1, 1):
    x = side * 0.475
    for a, b in (((0.8, 0.98), (0.8, 1.98)), ((-0.12, 0.98), (-0.12, 1.98)), ((0.8, 0.98), (-0.12, 0.98))):
        near.add(rod((x, *a), (x, *b), 0.012, sides=4, slot=GAP))
    near.add(sheet([(side * 0.6, -0.42, 2.165), (side * 4.85, -0.42, 2.2), (side * 4.85, -0.445, 2.198), (side * 0.6, -0.445, 2.163)], (0, 0, 0.012), GAP))
    near.add(sheet([(side * 2.7, -0.42, 2.18), (side * 2.7, -0.83, 2.145), (side * 2.725, -0.83, 2.145), (side * 2.725, -0.42, 2.18)], (0, 0, 0.012), GAP))
    near.add(rod((side * 1.2, -3.8, 1.39), (0, -4.0, 2.15), 0.008, sides=3, slot=METAL))
    near.add(rod((side * 0.5, -0.2, 0.74), (side * 0.5, 0.25, 0.74), 0.03, sides=4, slot=GAP))
near.add(rod((0, 1.35, 1.68), (0, 0.9, 2.08), 0.018, sides=4, slot=CREAMY))
near.add(rod((0, -4.0, 1.18), (0, -4.22, 1.0), 0.028, sides=5, slot=GAP)).add(rod((-0.045, -4.22, 1.0), (0.045, -4.22, 1.0), 0.115, sides=12, slot=RUBBER))
far.add(rod((-0.045, -4.22, 1.0), (0.045, -4.22, 1.0), 0.115, sides=5, slot=RUBBER))
# The propeller: a laminated blade each way, twisted, and a blunt boss.
for shape in (near, far):
    shape.add(Shape().tube([at(2.55, 1.2, 0.15), at(2.72, 1.2, 0.11), at(2.8, 1.2, 0.04)], sides=12 if shape is near else 5, sub=2 if shape is near else 1, way=(0, 1, 0), end='dome', slot=METAL))
    turn = numpy.radians(62)
    for way in (-1, 1):
        spots = []
        for r, wide, twist in ((0.05, 0.045, 50), (0.3, 0.075, 34), (0.65, 0.082, 20), (0.92, 0.05, 14)):
            c = numpy.array((numpy.cos(turn) * r * way, 2.66, 1.2 + numpy.sin(turn) * r * way))
            t = numpy.radians(twist)
            across = numpy.array((-numpy.sin(turn) * numpy.cos(t), numpy.sin(t), numpy.cos(turn) * numpy.cos(t))) * wide
            flat = numpy.array((numpy.sin(turn) * numpy.sin(t), numpy.cos(t), -numpy.cos(turn) * numpy.sin(t))) * 0.016
            spots.append([c - across, c - flat, c + across, c + flat])
        shape.add(solid(spots, BLADE))


def paint(points, slots):
    table = numpy.array([mixed(c, c, numpy.zeros(1))[0] for c in COLOURS])
    colour = table[slots]
    # Paint the sun has worn: paler above and dusty near the ground.
    worn = numpy.clip(0.16 + 0.2 * noise(points, 0.6), 0, 0.4) * (slots <= BAND)
    colour = mixed(colour, '#e6ddc8', worn)
    return mixed(colour, '#a98d63', 0.4 * numpy.clip((0.75 - points[:, 2]) / 0.6, 0, 1))


plane.set(turned(near, SIT, STAND), paint, 0, crease=34, far=turned(far, SIT, STAND))
plane.finish(__file__, 'machine', shade=dict(reach=1.0, darkest=0.5, under=0.22))
