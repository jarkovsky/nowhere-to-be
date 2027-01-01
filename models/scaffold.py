# The scaffolding round a house that is going up, in bays to set side by side.
#
# Traced from the scaffold round two-storey houses on a new estate at Efferen near Cologne, in photographs of June 2020: steel
# frames 0.73 m wide and 2 m high, one on another, at every 2.5 m; decks of two perforated planks at every
# lift, a knee rail and a hand rail outside them, toe boards painted red and blue, and over the last deck a row of
# posts whose heads are bent back to the house. Its feet stand on ends of boards.
#
# A bay runs from 0 to 2.5 m along X, and the house's wall is at Z = 0, the frames standing 0.3 and 1.03 m out from it. Its
# first frame is at X = 0; the last bay of a run has an `end` as well. A column of it is the pieces of its height:
#
#   base    two lifts, decks at 2 and 4 m       lift    the third, its deck at 6 m
#   top4    what stands over the deck at 4 m    top6    over that at 6 m
#   end4, end6    the frame that closes a run that high, with its end rails
#   toes2, toes4, toes6    the toe board over each deck (white: the game paints it)
#   brace   the long tube across two lifts      ladder  the ladders up to 4 m, inside the bay
#
# Blender -b --factory-startup -P models/scaffold.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.site import tube  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STEEL, BRIGHT, PLANK, BOARD = '#a3a9ae', '#b6bcc0', '#a39c8c', '#a5814f'
L, IN, OUT = 2.5, 0.3, 1.03
start()


def frame(house, x, low, high, head=True):
    """The two posts of a frame at `x` and the tube across its head."""
    for z in (IN, OUT):
        tube(house, (x, low, z), (x, high, z), STEEL)
    if head:
        tube(house, (x, high - 0.08, IN), (x, high - 0.08, OUT), STEEL)


def deck(house, y):
    """Two planks side by side on the frames."""
    low, high, half = IN + 0.02, OUT - 0.02, (IN + OUT) / 2
    line = [(low, y - 0.07), (low, y), (half, y - 0.004), (high, y), (high, y - 0.07)]
    house.loft([[Vector((x, v, z)) for z, v in line] for x in (0.02, L - 0.02)], [PLANK, PLANK, toned(PLANK, 1.1), PLANK, PLANK])


def rails(house, y, x0=0.0, x1=L):
    for up in (0.5, 1.0):
        tube(house, (x0, y + up, OUT), (x1, y + up, OUT), BRIGHT, 0.026)


def feet(house, x):
    house.box((x - 0.14, -0.06, IN - 0.14), (x + 0.14, 0.05, OUT + 0.14), BOARD)


def over(house, x, y):
    """A post over the last deck, its head bent back to the house."""
    # What goes on the second lift and what goes on the third are never together; a centimetre keeps their faces apart.
    x += 0.012 * (y - 4.0) / 2
    house.pipe([(x, y, OUT), (x, y + 1.72, OUT), (x, y + 1.9, OUT - 0.14), (x, y + 1.9, IN + 0.12)], 0.03, STEEL, 3, 180)
    tube(house, (x, y, IN), (x, y + 1.9, IN), STEEL, 0.03)


near, plain = {}, {}


def piece(name, draw, simple=None):
    """A piece of the kit, and its far shape where it has one."""
    house = House()
    draw(house)
    near[name] = house.node(name)
    bake_shade([near[name]], reach=0.5, darkest=0.6, floor=name in ('base', 'ladder'))
    if simple:
        house = House()
        simple(house)
        plain[name] = far_node(house, 'far.' + name)
        seen_as([plain[name]], [near[name]])


def board(house, y):
    house.box((0.02, y - 0.07, IN + 0.02), (L - 0.02, y, OUT - 0.02), PLANK)


def base(house):
    feet(house, 0.0)
    frame(house, 0.0, 0.0, 4.0)
    tube(house, (0.0, 1.92, IN), (0.0, 1.92, OUT), STEEL)
    for y in (2.0, 4.0):
        deck(house, y)
    rails(house, 2.0)


def far_base(house):
    feet(house, 0.0)
    for z in (IN, OUT):
        tube(house, (0.0, 0.0, z), (0.0, 4.0, z), STEEL)
    for y in (2.0, 4.0):
        board(house, y)
    tube(house, (0.0, 3.0, OUT), (L, 3.0, OUT), BRIGHT, 0.028)


def lift(house):
    frame(house, 0.02, 4.0, 6.0)
    deck(house, 6.0)
    rails(house, 4.012, 0.004, L - 0.004)


def far_lift(house):
    for z in (IN, OUT):
        tube(house, (0.01, 4.0, z), (0.01, 6.0, z), STEEL)
    board(house, 6.0)
    tube(house, (0.004, 5.012, OUT), (L - 0.004, 5.012, OUT), BRIGHT, 0.028)


def top(y):
    def draw(house):
        over(house, 0.0, y)
        rails(house, y)
    return draw


def far_top(y):
    def draw(house):
        tube(house, (0.0, y, OUT), (0.0, y + 1.9, OUT), STEEL)
        tube(house, (0.0, y + 1.0, OUT), (L, y + 1.0, OUT), BRIGHT, 0.028)
    return draw


def end(y):
    def draw(house):
        feet(house, L)
        at = L + 0.012 * (y - 4)
        frame(house, at, 0.0, y)
        over(house, L, y)
        for low in range(2, y + 1, 2):
            for up in (0.5, 1.0):
                tube(house, (at, low + up, IN), (at, low + up, OUT), BRIGHT, 0.026)
    return draw


def toes(y):
    return lambda house: house.box((0.03, y, OUT - 0.07), (L - 0.03, y + 0.16, OUT - 0.035), '#ffffff')


def ladder(house):
    for y, x in ((0.0, 0.5), (2.0, 1.2)):
        for z in (IN + 0.18, IN + 0.52):
            tube(house, (x, y, z), (x + 0.5, y + 2.05, z), BRIGHT, 0.024)
        for k in range(1, 7):
            tube(house, (x + 0.073 * k, y + 0.3 * k, IN + 0.18), (x + 0.073 * k, y + 0.3 * k, IN + 0.52), BRIGHT, 0.018)


piece('base', base, far_base)
piece('lift', lift, far_lift)
for y in (4, 6):
    piece('top%d' % y, top(float(y)), far_top(float(y)))
    piece('end%d' % y, end(y))
for y in (2, 4, 6):
    piece('toes%d' % y, toes(float(y)))
piece('brace', lambda house: tube(house, (0.04, 0.15, OUT + 0.04), (L - 0.04, 3.9, OUT + 0.04), STEEL, 0.028))
piece('ladder', ladder)
not_too_dark(list(plain.values()))
export('prop', __file__)
