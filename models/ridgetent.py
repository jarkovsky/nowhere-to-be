# A ridge tent of canvas with low walls: two upright poles and a ridge pole between them, the roof drawn out to
# pegs by guy ropes from its eaves, the back shut and the front open between two flaps, with a groundsheet and
# two bedrolls inside.
#
# Traced from the nearest of a row of canvas ridge tents in commons.wikimedia.org/wiki/File:Canvas_Tent.jpg.
# Taken from it, with the ridge at 2.3 m as the measure:
#   the roof        in breadths of canvas a metre wide, each faded in its own way, with a hem that hangs a hand's
#                   breadth over the wall; it sags a little between the ridge and the eaves
#   the walls       a quarter of the height of the ridge: 0.58 m, set in a little from the eaves
#   the ropes       four a side, from the eaves out to pegs 0.9 m off, and two from the head of each pole
# The canvas is left white, to take whatever colour the camp it stands in gives it; the rest keeps its own.
#
#   roof    its two halves, each with its hem: tint this
#   ends    the walls, the two gables and the flaps tied back by the door: tint this
#   frame   the poles, the groundsheet and the bedrolls
#   left, right, front, back
#           the ropes and pegs of each side and of each end, apart: on ground that is not level the game leans
#           each set down or up to where its pegs go in (see addTent in src/world/landmarks/campkit.js)
#
# Its origin is the middle of its floor: X to the right as one looks at the door from outside, Y up, Z out of
# the door (see kit/house). It is 3.5 m wide over the eaves and 4.2 m long.
#
# Blender -b --factory-startup -P models/ridgetent.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

#: Half the width at the eaves and at the walls, the height of the eaves and of the ridge, and half the length.
EX, WX, EY, RY, LONG = 1.76, 1.66, 0.58, 2.3, 2.1
SAG, THICK, HEM = 0.045, 0.02, 0.12
#: Half the door at the ground, and how high the flaps part.
DOOR, PART = 0.62, 1.95
#: How far the walls, the poles and the pegs go on down into the ground, for where it is not quite level.
DEEP = 0.3
#: Where the ropes of the sides leave the eaves and where their pegs are, from the middle; and the same of the
#: ropes of the two ends, which run from the heads of the poles.
EAVES, SIDE_PEGS, POLES, END_PEGS = EX - 0.01, EX + 0.9, LONG - 0.06, LONG + 1.55

WHITE = '#ffffff'
POLE, ROPE, PEG = '#8a6c4a', '#d9d0b6', '#9a7a52'
SHEET, BEDS = '#5d5648', ('#8a4f3c', '#40606c')
PILLOW = '#d8d2c2'


def slope(t):
    """The top of the canvas `t` of the way from the ridge (0) to the eaves (1): how far out and how high."""
    return EX * t, RY - (RY - EY) * t - SAG * math.sin(math.pi * t)


def under(x):
    """How high the underside of the roof is `x` from the middle."""
    return slope(min(abs(x) / EX, 1.0))[1] - THICK - 0.012


def roof(house, side):
    """One half of the roof as one solid, its breadths each of a tone of their own."""
    # The half away from the sun of the afternoon is a shade the darker, as the game's tents have always been.
    tones = [toned(WHITE, f) for f in ((0.97, 0.92, 1.0, 0.95) if side < 0 else (0.88, 0.93, 0.86, 0.91))]
    inside = toned(WHITE, 0.74)
    marks = [-LONG - 0.08 + k * (2 * LONG + 0.16) / 4 for k in range(5)]

    def ring(z):
        tops = [slope(t) for t in (0.0, 0.5, 1.0)]
        # It reaches a hair over the ridge, into the other half.
        points = [(-0.004, tops[0][1])] + tops[1:] + [(EX, EY - HEM), (EX - THICK, EY - HEM), (EX - THICK, EY - 0.012)]
        points += [(tops[1][0], tops[1][1] - THICK), (-0.004, tops[0][1] - THICK)]
        return [(side * x, y, z) for x, y in points]

    faces = [(ring(marks[0]), tones[0]), (ring(marks[-1]), tones[-1])]
    for k in range(4):
        a, b = ring(marks[k]), ring(marks[k + 1])
        for i, shade in ((0, 1.0), (1, 1.0), (2, 0.88), (3, 0.7)):
            faces.append(([a[i], a[i + 1], b[i + 1], b[i]], toned(tones[k], shade)))
    a, b = ring(marks[0]), ring(marks[-1])
    for i in (4, 5, 6, 7):
        faces.append(([a[i], a[(i + 1) % 8], b[(i + 1) % 8], b[i]], inside))
    return house.solid(faces)


def gable(house, z, way, pieces):
    """A gable `way` (1 the front, -1 the back) of `pieces`, each the outline of a sheet of canvas there."""
    for outline, tone in pieces:
        house.loft([[(x, y, z0) for x, y in outline] for z0 in (z, z - way * 0.018)], tone)


def walls(house, flaps=True):
    """The walls, the back gable all of a piece, and the front one in two with the door between; with `flaps`,
    those rolled back along the edges of the door and tied."""
    for side in (-1, 1):
        house.box((side * WX - 0.01, -DEEP + 0.01, -LONG), (side * WX + 0.01, EY + 0.03, LONG), toned(WHITE, 0.9 if side > 0 else 0.86))
    edge = [(WX, EY + 0.02), (EX * 0.55, under(EX * 0.55)), (0.0, under(0.0))]
    back = [(-WX, -DEEP), (WX, -DEEP)] + edge + [(-x, y) for x, y in reversed(edge[:-1])]
    gable(house, -LONG + 0.004, -1, [(back, toned(WHITE, 0.84))])
    for side in (-1, 1):
        half = [(side * WX, -DEEP), (side * DOOR, -DEEP), (side * 0.03, PART), (0.0, under(0.0)), (side * EX * 0.55, under(EX * 0.55)), (side * WX, EY + 0.02)]
        gable(house, LONG - 0.004, 1, [(half if side > 0 else half[::-1], toned(WHITE, 0.9))])
        if flaps:
            house.pipe([(side * (DOOR + 0.05), 0.02, LONG + 0.05), (side * (DOOR * 0.55 + 0.05), PART * 0.5, LONG + 0.06), (side * 0.1, PART - 0.08, LONG + 0.05)],
                       0.055, toned(WHITE, 0.8), 4, 80)


def groundsheet(house):
    """The groundsheet: the top of a slab that goes down as deep as the walls, so that nothing shows under it at
    the door where the ground falls away."""
    house.box((-WX + 0.06, -DEEP, -LONG + 0.06), (WX - 0.06, 0.025, LONG - 0.08), SHEET)


start()

house = House()
roof(house, -1)
roof(house, 1)
canvas = house.node('roof')


# The walls and the gables.
house = House()
walls(house)
ends = house.node('ends')

# The poles, and what is inside.
house = House()
for z in (-LONG + 0.06, LONG - 0.06):
    house.pipe([(0.0, -DEEP, z), (0.0, RY + 0.16, z)], 0.03, POLE, 6, 80)
house.pipe([(0.0, RY - 0.06, -LONG + 0.02), (0.0, RY - 0.06, LONG - 0.02)], 0.026, toned(POLE, 0.9), 5, 80)
groundsheet(house)
for side, tone in zip((-1, 1), BEDS):
    house.box((side * 0.9 - 0.34, 0.02, -LONG + 0.3), (side * 0.9 + 0.34, 0.15, 0.2), tone, soft=True, bevel=0.03)
    house.box((side * 0.9 - 0.26, 0.1, -LONG + 0.34), (side * 0.9 + 0.26, 0.21, -LONG + 0.72), PILLOW, soft=True, bevel=0.03)
frame = house.node('frame')


def guy(house, start_at, peg):
    """A rope from `start_at` down to a peg driven in at `peg`, leaning away from the pull."""
    house.beam(start_at, (peg[0], 0.1, peg[2]), 0.014, 0.014, ROPE)
    lean = [(p - s) * 0.12 for s, p in zip(start_at, peg)]
    house.beam((peg[0] - lean[0] * 1.2, -DEEP + 0.04, peg[2] - lean[2] * 1.2), (peg[0] + lean[0], 0.17, peg[2] + lean[2]), 0.04, 0.03, PEG)


# The ropes and their pegs, those of each side and of each end by themselves.
ropes = []
for side, name in ((-1, 'left'), (1, 'right')):
    house = House()
    for z in (-1.9, -0.65, 0.65, 1.9):
        guy(house, (side * EAVES, EY - 0.03, z), (side * SIDE_PEGS, 0.0, z * 1.06))
    ropes.append(house.node(name))
for way, name in ((-1, 'back'), (1, 'front')):
    house = House()
    for side in (-1, 1):
        guy(house, (0.0, RY + 0.1, way * POLES), (side * 0.75, 0.0, way * END_PEGS))
    ropes.append(house.node(name))

# The canvas is shaded by itself alone: a rope or a pole would leave a smudge on it.
bake_shade([canvas, ends], [canvas, ends], reach=0.9, darkest=0.42)
bake_shade([frame, *ropes], [canvas, ends, frame, *ropes], reach=0.9, darkest=0.45)

# From far off: the two halves of the roof as slabs, each in the tone of its own side, over the same walls and
# gables without the flaps; and the groundsheet with the two beds and their pillows, without the poles. The ropes stay as they
# are. The roof and the walls are white where the canvas it stands for is, to take the same colour, and shaded as
# those are.
simple = House()
for side, tone in ((-1, 0.96), (1, 0.895)):
    ring = [(0.0, RY), (side * EX, EY), (side * EX, EY - HEM), (side * (EX - THICK), EY - HEM), (side * (EX - THICK), EY - 0.012), (0.0, RY - THICK)]
    simple.loft([[(x, y, z) for x, y in ring] for z in (LONG + 0.08, -LONG - 0.08)], toned(WHITE, tone))
far_roof = simple.node('far.roof')
walls(simple, flaps=False)
far_ends = simple.node('far.ends')
bake_shade([far_roof, far_ends], [far_roof, far_ends], reach=0.9, darkest=0.42)
groundsheet(simple)
for side, tone in zip((-1, 1), BEDS):
    simple.box((side * 0.9 - 0.34, 0.02, -LONG + 0.3), (side * 0.9 + 0.34, 0.15, 0.2), tone)
    simple.box((side * 0.9 - 0.26, 0.1, -LONG + 0.34), (side * 0.9 + 0.26, 0.21, -LONG + 0.72), PILLOW)
far_frame = far_node(simple, 'far.frame')
seen_as([far_frame], [frame])
export('prop', __file__)
