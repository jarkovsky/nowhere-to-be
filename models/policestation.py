# The new town's police station: a district station of two storeys in white render, the ground floor
# set back a little in grey, the windows upstairs in one long band with a grey field between each two.
# Between the floors a band in blue and yellow-green over silver runs round it. Its entrance is a blue
# porch with glass doors, a slab over it and a shield on the wall above, and on the flat roof stand
# the plant and a mast with aerials. It looks at its yard along +Y, the wall's face at y = 0.
#
#   walls       everything that has a colour of its own
#   sill, …     what else there is of its windows, and `field` what is between them
#   glow.a, b   its windows, in two lots so that not all of them need be lit, each kind with a number
#   glow.door   the glass of its entrance
#
# Blender -b --factory-startup -P models/policestation.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.building import *  # noqa: E402,F403
from kit.vehicle.facade import *  # noqa: E402,F403

WHITE, GREY, FIELD, PLINTH, METAL = '#efece3', '#b9bcb8', '#70777d', '#77756f', '#565c62'
BLUE, LIME, SILVER, ROOF, PLANT, DARK = '#2b55a8', '#c9d84a', '#c9cdcc', '#93968f', '#b3b8b8', '#3a4046'
SOFT = 50

HALF, DEEP, TOP = 24.0, 14.7, 7.4
#: The floor of the upper storey, whose walls stand out over the lower ones by `OVER`.
UPPER, OVER = 3.55, 0.3
#: The middle of the entrance.
DOOR = -8.0


def rectangle(x, back, front):
    return [(-x, back), (x, back), (x, front), (-x, front)]


def shell(b):
    windows = Windows(b)
    # The ground floor, set back under the upper one but at the door, and its windows.
    lower = block((-HALF + OVER, HALF - OVER), (-DEEP + OVER, -OVER), (0.0, UPPER), GREY)
    front = Facade(windows, (0, 1), -OVER)
    for k in range(10):
        u = 21.4 - k * 4.75
        if abs(u - DOOR) < 3.5:
            continue
        front.window(u, 1.0, 2.5, 1.55, 2, part='glow.' + 'ab'[k % 3 == 1])
    front.let_into(lower)
    b.add('walls', slice_at(lower, 2, (0.7,), where=lambda f: abs(f.normal.z) < 0.1))
    b.add('walls', block((-HALF + OVER - 0.04, HALF - OVER + 0.04), (-DEEP + OVER - 0.04, -OVER + 0.04), (-0.3, 0.35), PLINTH))
    # The upper one.
    upper = block((-HALF, HALF), (-DEEP, 0.0), (UPPER, TOP), WHITE)
    front = Facade(windows, (0, 1), 0.0)
    for k in range(11):
        u = 21.0 - k * 4.2
        front.window(u, 4.75, 2.6, 1.5, 2, part='glow.' + 'ab'[k % 4 == 2], blind=0.35 if k in (1, 5) else 0)
    front.let_into(upper)
    back = Facade(windows, (0, -1), DEEP)
    for k in range(6):
        back.window(19.5 - k * 7.8, 4.75, 2.6, 1.5, 2, part='glow.' + 'ab'[k % 2])
    back.let_into(upper)
    for way in (-1, 1):
        side = Facade(windows, (way, 0), HALF)
        for u in (-3.8, -10.9):
            side.window(u, 4.75, 2.6, 1.5, 2, part='glow.' + 'ab'[way > 0])
        side.let_into(upper)
    b.add('walls', upper)
    # The fields between the windows of each pair, which make bands of them.
    for u in [18.9 - k * 4.2 for k in range(10)]:
        windows.put('field', 0, lambda: [block((-0.77, 0.77), (-0.05, 0.02), (0.0, 1.5), FIELD)], (u, 0, 4.75))
    windows.hang()
    # The band between the floors, in the colours of the cars, all the way round.
    for low, high, out, colour in ((3.62, 3.86, 0.03, SILVER), (3.86, 4.3, 0.045, BLUE), (3.52, 3.63, 0.045, LIME)):
        b.add('walls', slab(rectangle(HALF + out, -DEEP - out, out), (low, high), colour), casts=False)


def top(b):
    # A parapet under a metal capping, with the roof sunk behind it.
    outer, inner = rectangle(HALF, -DEEP, 0.0), rectangle(HALF - 0.35, -DEEP + 0.35, -0.35)
    b.add('walls', ring(outer, inner, TOP, TOP + 0.34, WHITE, ABOVE))
    b.add('walls', ring(rectangle(HALF + 0.06, -DEEP - 0.06, 0.06), rectangle(HALF - 0.4, -DEEP + 0.4, -0.4), TOP + 0.3, TOP + 0.4, METAL, ABOVE), casts=False)
    b.add('walls', slab(inner, (TOP - 0.05, TOP + 0.03), ROOF))
    # The plant, a skylight over the stairs, and the mast on its foot with aerials.
    for x, y, w, d, h in ((9.5, -9.5, 3.2, 1.7, 1.35), (13.4, -9.5, 1.5, 1.5, 1.0)):
        b.add('walls', block((x - w / 2, x + w / 2), (y - d / 2, y + d / 2), (TOP, TOP + h), PLANT))
        b.add('walls', move(lathe([(0, 0), (0.5, 0), (0.5, 0.05), (0, 0.05)], 8, DARK, axis=2), (x, y, TOP + h - 0.01)), SOFT)
    b.add('walls', block((DOOR - 1.4, DOOR + 1.4), (-8.4, -6.4), (TOP, TOP + 0.5), SILVER))
    x, y = -17.5, -10.5
    b.add('walls', block((x - 0.6, x + 0.6), (y - 0.6, y + 0.6), (TOP, TOP + 0.35), PLANT))
    b.add('walls', pipe([(x, y, TOP + 0.3), (x, y, TOP + 6.4)], 0.07, SILVER, sides=6), SOFT)
    b.add('walls', bar((x - 1.0, y, TOP + 4.6), (x + 1.0, y, TOP + 4.6), 0.07, 0.07, SILVER))
    for u in (-0.95, 0.95):
        b.add('walls', bar((x + u, y, TOP + 4.0), (x + u, y, TOP + 5.7), 0.06, 0.06, METAL, up=(0, 1, 0)))


def entrance(b):
    # A porch of blue panels round the glass, standing out as far as the wall above it.
    wide, high = 2.35, 3.1
    b.add('walls', holed([(DOOR - wide, 0), (DOOR + wide, 0), (DOOR + wide, 3.52), (DOOR - wide, 3.52)], -OVER - 0.05, 0.16, [(DOOR - 1.75, DOOR + 1.75, 0.06, high)], BLUE))
    b.add('walls', block((DOOR - 1.8, DOOR + 1.8), (-0.12, 0.03), (0.0, high + 0.05), METAL))
    # Two leaves that slide, a fixed light either side and one over them all.
    for u0, u1 in ((-1.68, -0.98), (-0.9, -0.04), (0.04, 0.9), (0.98, 1.68)):
        b.add('glow.door', block((DOOR + u0, DOOR + u1), (-0.05, 0.045), (0.14, 2.38), '#516570'), casts=False)
    b.add('glow.door', block((DOOR - 1.68, DOOR + 1.68), (-0.05, 0.045), (2.48, high - 0.06), '#516570'), casts=False)
    for u in (-0.16, 0.16):
        b.add('walls', bar((DOOR + u, 0.09, 0.95), (DOOR + u, 0.09, 1.5), 0.04, 0.04, SILVER, up=(0, 1, 0)), casts=False)
        b.add('walls', block((DOOR + u - 0.02, DOOR + u + 0.02), (0.04, 0.09), (1.2, 1.25), SILVER), casts=False)
    # The slab over it with a silver edge, two steps, and rails either side of them.
    b.add('walls', block((DOOR - 2.6, DOOR + 2.6), (0.1, 2.15), (3.12, 3.36), METAL))
    b.add('walls', block((DOOR - 2.62, DOOR + 2.62), (2.1, 2.18), (3.17, 3.31), SILVER))
    b.add('walls', block((DOOR - 2.4, DOOR + 2.4), (0.0, 1.9), (-0.3, 0.05), '#c5c0b4'))
    # The shield of the police over the door: silver, edged in blue, with a yellow-green chief.
    b.add('walls', block((DOOR - 1.05, DOOR + 1.05), (-0.03, 0.06), (4.62, 6.5), BLUE))
    shield = [(-0.62, 6.25), (0.62, 6.25), (0.62, 5.5), (0.42, 5.12), (0, 4.84), (-0.42, 5.12), (-0.62, 5.5)]
    b.add('walls', prism([(DOOR + u, z) for u, z in shield], 0.03, 0.1, SILVER, FRONT))
    b.add('walls', prism([(DOOR + u * 0.8, 5.52 + (z - 5.52) * 0.8) for u, z in shield], 0.06, 0.115, BLUE, FRONT))
    b.add('walls', block((DOOR - 0.5, DOOR + 0.5), (0.08, 0.13), (5.62, 5.86), LIME))
    # Lamps on the wall either side of the porch.
    for u in (-3.0, 3.0):
        b.add('walls', block((DOOR + u - 0.12, DOOR + u + 0.12), (-0.35, -0.12), (2.35, 2.75), METAL))
        b.add('glow.door', block((DOOR + u - 0.09, DOOR + u + 0.09), (-0.13, -0.1), (2.39, 2.71), '#e9e2c8'), casts=False)
    # Rainwater runs down at both ends of the back.
    for x in (-HALF + 0.5, HALF - 0.5):
        b.add('walls', bar((x, -DEEP - 0.07, 0.0), (x, -DEEP - 0.07, TOP), 0.11, 0.11, METAL, up=(0, 1, 0)))


def build(b):
    shell(b)
    top(b)
    entrance(b)


raise_up(build, __file__)
