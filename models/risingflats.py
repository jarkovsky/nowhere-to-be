# A storey of a block of flats going up.
#
# Traced from the two- and three-storey blocks on a new estate at Efferen near Cologne, photographed in May and June 2020: pale
# sand-coloured blocks in courses 60 cm high, wide and narrow openings by turns with nothing in them yet, a floor of concrete
# over each storey with red boards still round its edge, and props under it. What goes on the last of them is risingtop.py.
#
# 30 m long and 12 m deep round the origin, its front to +Z, 3 m high from y = 0, with the way in, or the door to a balcony, in the
# middle of its front. The next one goes on it.
#
# Blender -b --factory-startup -P models/risingflats.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, toned, walls  # noqa: E402
from kit.site import block_wall, tube  # noqa: E402
from kit.site.flats import D, HIGH, ROWS, SAND, TONES, W, holes_of, sides_of  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CONCRETE, PALE, EDGE, PROP = '#b4b1a8', '#c6c2b7', '#b9473a', '#d5a92e'
start()


def storey(far=False):
    house = House()
    for k, (name, place, half) in enumerate(sides_of()):
        block_wall(house, place, half, [0.0, 0.3, 0.9, 2.1, 2.7] if far else ROWS, [SAND] if far else TONES, holes_of(name, lintel=None if far else CONCRETE), long=4.0, seed=k)
    # Its floor, with the red boards round the edge, and the walls between the flats.
    house.box((-W / 2 - 0.05, 2.7, -D / 2 - 0.05), (W / 2 + 0.05, HIGH, D / 2 + 0.05), CONCRETE, top=PALE)
    for name, place in walls(W, D).items():
        # The boards of the ends stand between those of the front and the back.
        half = W / 2 if name in ('front', 'back') else D / 2 - 0.06
        house.box((-half - 0.1, 2.66, 0.04), (half + 0.1, 3.06, 0.09), EDGE, place)
    for x in (-5.0, 5.0):
        house.box((x - 0.12, 0.0, -D / 2 + 0.3), (x + 0.12, 2.71, D / 2 - 0.3), toned(SAND, 0.95))
    house.box((-W / 2 + 0.3, 0.0, -0.1), (-5.1, 2.71, 0.1), toned(SAND, 0.9))
    house.box((5.1, 0.0, -0.1), (W / 2 - 0.3, 2.71, 0.1), toned(SAND, 0.9))
    for x in () if far else (-13.2, -10.0, -6.8, -3.4, 0.9, 3.6, 7.0, 10.2, 13.0):
        for z in (-4.4, 4.4):
            tube(house, (x, 0.0, z), (x, 2.71, z), PROP, 0.045, 4)
    return house


near = storey().node('storey')
bake_shade([near], reach=1.1, darkest=0.5)
far = far_node(storey(True), 'far.storey')
seen_as([far], [near])
not_too_dark([far])
export('landmark', __file__)
