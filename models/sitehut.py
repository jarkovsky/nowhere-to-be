# The quarry's office on the upper terrace, and the siren that sounds before a blast.
#
# The office is traced from a site cabin photographed at the gate of a gravel works: a steel box painted green under a deep
# cream band, a white door with a light over it, windows with roller shutters that come down out of a box of their own,
# a cooler on the roof, and plain sleepers under it. The siren is traced from one by a works' fence: seven
# round plates, one over another, on a plain pole, with a grey cabinet at a man's height.
#
#   hut     4.2 m long and 2.6 m deep with its foot at the origin, its door and window to +Z, the door at the left
#   skin    the sheets of its walls (white: the game paints them)
#   cooler  what stands on its roof: a cooler and a mast for the radio
#   step    two treads up to its door, and the rail beside them
#   lights  the panes of its front and right windows with a lamp on behind them, over the dark ones
#   stair   the landing before the door of a second hut set 2.68 m up on the first, and its stair down along +X
#   siren   a pole 4.4 m high, its cabinet and its warning board to +Z
#
# Blender -b --factory-startup -P models/sitehut.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import DARK as PANE, PANES, House, chance, toned, walls  # noqa: E402
from kit.site import rib  # noqa: E402
from kit.works.base import _set_shade, _shade_of, bake_shade  # noqa: E402

SKIN, FRAME, CREAM, WHITE, GREY = '#ffffff', toned('#ffffff', 0.66), '#e5dcc2', '#e7e6e0', '#8d9290'
DARK, SHUTTER, SLEEPER, BLACK, AMBER, RED = '#34393a', '#a9adab', '#6b543d', '#22262a', '#e2b023', '#b8402f'
W, D, LOW, WALL, HIGH = 2.05, 1.25, 0.22, 2.36, 2.68

start()
house, skin, lights = House(), House(), House()
# --- The box ------------------------------------------------------------------------------------------------------------------------------------
for x in (-1.5, 0.0, 1.5):
    house.box((x - 0.13, -0.1, -1.36), (x + 0.13, 0.13, 1.36), toned(SLEEPER, 0.92 + 0.12 * chance(x, 1)))
house.box((-W - 0.03, 0.1, -D - 0.03), (W + 0.03, LOW + 0.02, D + 0.03), BLACK)
skin.box((-W + 0.02, LOW, -D + 0.02), (W - 0.02, WALL, D - 0.02), SKIN)
house.box((-W - 0.035, WALL - 0.01, -D - 0.035), (W + 0.035, HIGH, D + 0.035), CREAM, bevel=0.03, top=toned(GREY, 1.05))
sides = walls(2 * W - 0.04, 2 * D - 0.04)
for x in (-1, 1):
    for z in (-1, 1):
        skin.box((x * (W - 0.03) - 0.045, LOW, z * (D - 0.03) - 0.045), (x * (W - 0.03) + 0.045, WALL, z * (D - 0.03) + 0.045), FRAME)
# The ribs of its sheets, left out where a door or a window is.
for name, half, holes in (('front', W, ((-1.62, -0.58), (0.22, 1.58))), ('back', W, ((-0.5, 0.5),)), ('left', D, ()), ('right', D, ((-0.6, 0.6),))):
    place = sides[name]
    count = int((2 * half - 0.3) / 0.28)
    for k in range(count):
        u = (k + 0.5 - count / 2) * 0.28
        if any(a < u < b for a, b in holes):
            # Under a window they go on.
            if name != 'front' or u > 0:
                rib(skin, (u - 0.06, LOW + 0.015, 0), (u + 0.06, 0.95, 0.018), SKIN, place)
            continue
        rib(skin, (u - 0.06, LOW + 0.015, 0), (u + 0.06, WALL - 0.005, 0.018), SKIN, place)

# --- The door, and the step up to it ---------------------------------------------------------------------------------------------------------------
front = sides['front']
for a, v, b, w in ((-1.6, LOW, -1.53, 2.22), (-0.67, LOW, -0.6, 2.22), (-1.6, 2.15, -0.6, 2.22)):
    skin.box((a, v, -0.01), (b, w, 0.03), FRAME, front)
house.box((-1.54, LOW + 0.02, 0.0), (-0.66, 2.16, 0.055), WHITE, front)
house.box((-1.36, 1.3, 0.04), (-0.84, 1.94, 0.062), GREY, front)
house.box((-1.31, 1.35, 0.05), (-0.89, 1.89, 0.068), PANE, front)
house.box((-0.8, 1.12, 0.05), (-0.74, 1.28, 0.066), DARK, front)
house.beam(front(-0.84, 1.2, 0.09), front(-0.72, 1.2, 0.09), 0.03, 0.03, DARK)
for v in (0.5, 1.9):
    house.box((-1.56, v, 0.05), (-1.5, v + 0.12, 0.075), DARK, front)
house.box((-1.22, 2.26, 0.0), (-0.98, 2.33, 0.11), DARK, front)
house.box((-1.2, 2.235, 0.02), (-1.0, 2.265, 0.1), WHITE, front)


def shuttered(place, u0, u1, v0, v1, down):
    """A window in its white frame, with a box over it that a shutter has come down out of by `down` of its height."""
    house.box((u0 - 0.06, v0 - 0.06, -0.01), (u1 + 0.06, v1 + 0.02, 0.035), WHITE, place)
    rows = max(1, round((v1 - v0) * down / 0.1))
    # Glass only where the shutter leaves it bare.
    if down < 1:
        low = v1 - 0.1 * rows + 0.02
        middle = (u0 + u1) / 2
        house.box((u0, v0, 0.02), (u1, low, 0.042), PANE, place)
        for a, b in ((u0, middle - 0.02), (middle + 0.02, u1)):
            lights.box((a + 0.005, v0 + 0.005, 0.036), (b - 0.005, low, 0.048), PANES[0], place)
        house.box((middle - 0.02, v0, 0.03), (middle + 0.02, low, 0.055), WHITE, place, soft=True)
    house.box((u0 - 0.09, v1, -0.01), (u1 + 0.09, v1 + 0.19, 0.16), SHUTTER, place, bevel=0.03)
    edge = [(0.045, v1)]
    for k in range(rows):
        y = v1 - 0.1 * k
        edge += [(0.082, y - 0.012), (0.082, y - 0.084), (0.068, y - 0.1)]
    edge.append((0.045, v1 - 0.1 * rows))
    house.loft([[place(u, v, d) for d, v in edge] for u in (u0 + 0.005, u1 - 0.005)], [SHUTTER, SHUTTER, toned(SHUTTER, 0.8)] * rows + [SHUTTER] * 2)
    for u in (u0 - 0.035, u1 + 0.035):
        house.box((u - 0.03, v0 - 0.04, 0.03), (u + 0.03, v1, 0.1), SHUTTER, place)
    house.box((u0 - 0.1, v0 - 0.1, -0.01), (u1 + 0.1, v0 - 0.055, 0.09), GREY, place)


shuttered(front, 0.3, 1.5, 1.05, 1.95, 0.28)
shuttered(sides['right'], -0.5, 0.5, 1.05, 1.95, 0.72)
shuttered(sides['back'], -0.4, 0.4, 1.3, 1.95, 1.0)
# The notices by the door, and a fire bucket's hook with its bucket of sand.
house.box((-0.42, 1.32, 0.0), (0.02, 1.9, 0.03), WHITE, front)
house.box((-0.4, 1.68, 0.02), (0.0, 1.88, 0.034), AMBER, front)
for k in range(4):
    house.box((-0.37, 1.4 + 0.06 * k, 0.02), (-0.06 - 0.07 * (k % 2), 1.425 + 0.06 * k, 0.034), DARK, front)
at = front(-0.2, 0.62, 0.15)
house.lathe(tuple(at), [(0.1, 0.0), (0.14, 0.26), (0.125, 0.26, '#cdb98a'), (0.0, 0.24)], RED, 10)
house.pipe([at + Vector((-0.13, 0.25, 0)), at + Vector((0, 0.44, -0.08)), at + Vector((0.13, 0.25, 0))], 0.01, DARK, 4, 180)
house.beam(front(-0.2, 1.06, -0.01), front(-0.2, 1.06, 0.1), 0.03, 0.03, DARK)
hut = house.node('hut')
house = House()
# The cooler on the roof, its cable, and a mast for the radio.
house.box((0.5, HIGH - 0.01, -0.62), (1.3, HIGH + 0.06, -0.2), DARK)
house.box((0.48, HIGH + 0.06, -0.6), (1.32, HIGH + 0.66, -0.22), WHITE, bevel=0.02)
house.loft([[Vector((0.78 + 0.22 * math.cos(2 * math.pi * k / 14), HIGH + 0.36 + 0.22 * math.sin(2 * math.pi * k / 14), z)) for k in range(14)] for z in (-0.24, -0.205)], DARK, 40)
for k in range(3):
    a = math.pi * k / 3 + 0.3
    c, s = 0.2 * math.cos(a), 0.2 * math.sin(a)
    z = -0.2 + 0.006 * k
    house.beam((0.78 - c, HIGH + 0.36 - s, z), (0.78 + c, HIGH + 0.36 + s, z), 0.02, 0.02, GREY)
for k in range(5):
    house.box((1.06, HIGH + 0.16 + 0.085 * k, -0.24), (1.27, HIGH + 0.2 + 0.085 * k, -0.208), GREY, soft=True)
house.pipe([(-1.7, HIGH - 0.02, -0.9), (-1.7, HIGH + 1.5, -0.9)], 0.018, GREY, 5)
house.pipe([(-1.7, HIGH + 1.4, -1.14), (-1.7, HIGH + 1.4, -0.66)], 0.012, GREY, 4)
cooler = house.node('cooler')
house = House()
# Two treads of grating on a frame.
for k, (y, z) in enumerate(((0.19, 0.03), (0.0, 0.33))):
    house.box((-1.55, y - 0.03, D + z), (-0.65, y + 0.02, D + z + 0.3), GREY)
    for x in (-1.52, -0.68):
        house.box((x - 0.025, -0.12, D + z + 0.02), (x + 0.025, y - 0.02, D + z + 0.28), DARK)
house.pipe([(-0.58, -0.1, D + 0.58), (-0.58, 1.0, D + 0.58), (-0.58, 1.16, D + 0.06), (-0.58, 1.16, D - 0.03)], 0.02, AMBER, 5)
step = house.node('step')
skin = skin.node('skin')
lights = lights.node('lights')

# --- The stair to a second one -----------------------------------------------------------------------------------------------------------------------
house = House()
UP, OUT = HIGH + LOW, D + 1.02
house.box((-2.0, UP - 0.09, D + 0.03), (-0.42, UP, OUT), GREY)
for k in range(7):
    house.box((-1.96 + 0.22 * k, UP - 0.005, D + 0.05), (-1.9 + 0.22 * k, UP + 0.012, OUT - 0.03), DARK, soft=True)
for x in (-1.94, -0.48):
    house.box((x - 0.04, -0.05, OUT - 0.1), (x + 0.04, UP - 0.05, OUT - 0.02), GREY)
foot_x = 2.35
for z in (D + 0.12, OUT - 0.04):
    house.beam((-0.44, UP - 0.1, z), (foot_x, 0.02, z), 0.05, 0.2, GREY, soft=False)
for k in range(1, 13):
    t = k / 13
    x, y = -0.42 + (foot_x + 0.42) * t, UP * (1 - t)
    house.box((x - 0.13, y - 0.03, D + 0.13), (x + 0.13, y, OUT - 0.05), DARK)
for z in (OUT - 0.04,):
    for up in (0.55, 1.05):
        house.pipe([(-1.96, UP + up, z), (-0.44, UP + up, z), (foot_x, up + 0.02, z)], 0.022, AMBER, 4, 180)
    for t in (0.0, 0.33, 0.66, 1.0):
        x, y = -0.44 + (foot_x + 0.44) * t, UP * (1 - t)
        house.pipe([(x, y, z), (x, y + 1.04, z)], 0.028, AMBER, 4, 180)
for up in (0.55, 1.05):
    house.pipe([(-1.96, UP + up, D + 0.06), (-1.96, UP + up, OUT - 0.04)], 0.022, AMBER, 4, 180)
house.pipe([(-1.96, UP, OUT - 0.04), (-1.96, UP + 1.04, OUT - 0.04)], 0.028, AMBER, 4, 180)
stair = house.node('stair')

# --- The siren -------------------------------------------------------------------------------------------------------------------------------------
house = House()
house.box((-0.3, -0.2, -0.3), (0.3, 0.1, 0.3), '#a9a69b', bevel=0.03)
house.lathe((0, 0.1, 0), [(0.16, 0.0), (0.16, 0.03), (0.085, 0.03), (0.085, 1.6), (0.07, 1.64), (0.06, 4.3), (0.0, 4.3)], GREY, 10)
for k in range(4):
    a = math.pi * (k + 0.5) / 2
    house.pipe([(0.125 * math.cos(a), 0.12, 0.125 * math.sin(a)), (0.125 * math.cos(a), 0.17, 0.125 * math.sin(a))], 0.018, DARK, 6)
# Its seven plates on a core, the lowest on a collar.
profile = [(0.07, 0.0), (0.18, 0.03), (0.18, 0.08)]
for k in range(7):
    y = 0.1 + 0.155 * k
    profile += [(0.12, y, DARK), (0.25, y + 0.03, WHITE), (0.255, y + 0.075, CREAM), (0.12, y + 0.105, DARK)]
profile += [(0.1, 1.2, WHITE), (0.0, 1.24)]
house.lathe((0, 4.28, 0), profile, GREY, 14, 30)
house.box((-0.19, 1.2, 0.05), (0.19, 1.86, 0.28), toned(GREY, 1.12), bevel=0.02)
house.box((-0.16, 1.24, 0.27), (0.16, 1.8, 0.295), toned(GREY, 1.24))
house.box((0.1, 1.48, 0.285), (0.13, 1.6, 0.31), DARK)
house.pipe([(0.0, 1.84, 0.12), (0.04, 2.1, 0.1), (0.03, 4.3, 0.085)], 0.018, BLACK, 4, 180)
for y in (1.3, 1.75):
    house.box((-0.11, y, -0.1), (0.11, y + 0.05, 0.08), DARK)
# The warning that a blast is near: a triangle with a burst on it, and lines of writing on the board under it.
house.loft([[Vector((x, y, z)) for x, y in ((-0.33, 2.44), (0.33, 2.44), (0.0, 3.0))] for z in (0.075, 0.095)], RED)
house.loft([[Vector((x, y, z)) for x, y in ((-0.245, 2.49), (0.245, 2.49), (0.0, 2.905))] for z in (0.085, 0.102)], AMBER)
burst = []
for k in range(12):
    a, r = 2 * math.pi * k / 12 + 0.2, 0.1 if k % 2 else 0.045
    burst.append((r * math.cos(a), 2.6 + r * math.sin(a)))
house.loft([[Vector((x, y, z)) for x, y in burst] for z in (0.09, 0.108)], BLACK)
house.box((-0.33, 2.06, 0.075), (0.33, 2.38, 0.095), WHITE)
for k, wide in enumerate((0.25, 0.28, 0.17)):
    house.box((-wide, 2.11 + 0.085 * k, 0.085), (wide, 2.15 + 0.085 * k, 0.102), BLACK)
siren = house.node('siren')
bake_shade([hut, cooler, step], reach=0.45, darkest=0.55)
bake_shade([skin], reach=0.3, darkest=0.8)
bake_shade([lights], reach=0.05, darkest=0.95)
bake_shade([siren], reach=0.45, darkest=0.55)
bake_shade([stair], reach=0.45, darkest=0.55)

# --- From far off -------------------------------------------------------------------------------------------------------------------------------------
plain = House()
plain.box((-W, 0.1, -D), (W, LOW, D), BLACK)
for x in (-1.5, 0.0, 1.5):
    plain.box((x - 0.13, -0.1, -1.36), (x + 0.13, 0.12, 1.36), SLEEPER)
plain.box((-W - 0.035, WALL - 0.01, -D - 0.035), (W + 0.035, HIGH, D + 0.035), CREAM, top=GREY)
plain.box((-1.6, LOW, 0.0), (-0.6, 2.22, 0.06), WHITE, front)
plain.box((-0.42, 1.32, 0.0), (0.02, 1.9, 0.045), WHITE, front)
for place, u0, u1, v0, v1, down in ((front, 0.3, 1.5, 1.05, 1.95, 0.28), (sides['right'], -0.5, 0.5, 1.05, 1.95, 0.72), (sides['back'], -0.4, 0.4, 1.3, 1.95, 1.0)):
    # No further out than the glass, which the game sets on it.
    plain.box((u0 - 0.07, v0 - 0.08, 0.0), (u1 + 0.07, v1, 0.038), WHITE, place)
    plain.box((u0 - 0.06, v1 - 0.1 * round((v1 - v0) * down / 0.1) + 0.025, 0.02), (u1 + 0.06, v1 + 0.19, 0.12), SHUTTER, place)
    plain.box((u0 - 0.1, v1 + 0.01, 0.0), (u1 + 0.1, v1 + 0.19, 0.16), SHUTTER, place)
    plain.box((u0 - 0.1, v0 - 0.1, 0.0), (u1 + 0.1, v0 - 0.05, 0.09), GREY, place)
plain.box((-0.46, 1.25, 0.0), (0.46, 1.4, 0.1), SHUTTER, sides['back'])
for u in (0.265, 1.535):
    plain.box((u - 0.03, 1.01, 0.0), (u + 0.03, 1.96, 0.1), SHUTTER, front)
plain.box((-1.23, 2.16, 0.0), (-0.97, 2.34, 0.11), DARK, front)
plain.lathe(tuple(at), [(0.11, 0.0), (0.14, 0.27)], RED, 5)
far_hut = far_node(plain, 'far.hut')
plain = House()
plain.box((0.48, HIGH - 0.02, -0.6), (1.32, HIGH + 0.66, -0.21), WHITE)
plain.pipe([(-1.7, HIGH - 0.02, -0.9), (-1.7, HIGH + 1.5, -0.9)], 0.03, GREY, 3)
far_cooler = far_node(plain, 'far.cooler')
plain = House()
plain.box((-W, LOW, -D), (W, WALL, D), SKIN)
far_skin = far_node(plain, 'far.skin')
plain = House()
plain.box((-2.0, UP - 0.09, D + 0.03), (-0.42, UP, OUT), GREY)
for z in (D + 0.12, OUT - 0.04):
    plain.beam((-0.44, UP - 0.1, z), (foot_x, 0.02, z), 0.05, 0.2, GREY)
for k in range(1, 13, 2):
    t = (k + 0.5) / 13
    x, y = -0.42 + (foot_x + 0.42) * t, UP * (1 - t)
    plain.box((x - 0.2, y - 0.1, D + 0.13), (x + 0.2, y, OUT - 0.05), DARK)
for x in (-1.94, -0.48):
    plain.pipe([(x, -0.05, OUT - 0.06), (x, UP - 0.05, OUT - 0.06)], 0.05, GREY, 3, 180)
plain.pipe([(-1.96, UP + 1.05, OUT - 0.04), (-0.44, UP + 1.05, OUT - 0.04), (foot_x, 1.07, OUT - 0.04)], 0.03, AMBER, 3, 180)
for x, y in ((-1.96, UP), (-0.44, UP), (foot_x, 0.0)):
    plain.pipe([(x, y, OUT - 0.04), (x, y + 1.05, OUT - 0.04)], 0.035, AMBER, 3, 180)
far_stair = far_node(plain, 'far.stair')
plain = House()
plain.box((-0.3, -0.2, -0.3), (0.3, 0.1, 0.3), '#a9a69b')
plain.pipe([(0, 0.05, 0), (0, 4.4, 0)], 0.085, GREY, 5)
plain.pipe([(0, 4.3, 0), (0, 5.5, 0)], 0.12, DARK, 5)
for k in range(7):
    plain.pipe([(0, 4.395 + 0.155 * k, 0), (0, 4.465 + 0.155 * k, 0)], 0.25, CREAM, 6)
plain.box((-0.19, 1.2, 0.05), (0.19, 1.86, 0.29), GREY)
plain.loft([[Vector((x, y, z)) for x, y in ((-0.33, 2.44), (0.33, 2.44), (0.0, 3.0))] for z in (0.05, 0.1)], AMBER, ends=AMBER)
plain.box((-0.33, 2.06, 0.05), (0.33, 2.38, 0.1), WHITE)
far_siren = far_node(plain, 'far.siren')
seen_as([far_hut, far_skin, far_cooler], [hut, skin, cooler], painted=[far_skin])
seen_as([far_stair], [stair])
seen_as([far_siren], [siren], painted=[far_siren])
# No corner darker than the game allows.
for far in (far_hut, far_cooler, far_skin, far_stair, far_siren):
    _set_shade(far.data, [max(value, 0.302) for value in _shade_of(far.data)])
export('landmark', __file__)
