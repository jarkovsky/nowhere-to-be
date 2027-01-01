# The topmost storey of a block of flats going up, its walls half up in steps, with what is stacked and standing on the floor there.
#
# It goes on the last storey of risingflats.py and is traced from the same photographs.
#
# Blender -b --factory-startup -P models/risingtop.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, toned  # noqa: E402
from kit.site import block_wall, tube  # noqa: E402
from kit.site.flats import D, ROWS, SAND, TONES, holes_of, sides_of  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

PLANK, RUST, WHITE, BLUE = '#b48c55', '#7b5140', '#e9e6df', '#3f6fa8'
start()
heights = {
    'front': lambda u: 2.7 if u < -9.5 else 2.1 if u < -7.4 else 1.5 if u < 3.0 else 0.9 if u < 9.5 else 1.5,
    'back': lambda u: 2.1 if u < -11.0 else 0.9 if u < 2.0 else 1.5 if u < 8.5 else 2.7,
    'left': lambda u: 2.7 if u > 1.0 else 2.1,
    'right': lambda u: 0.9 if u < 2.2 else 1.5,
}


def top(far=False):
    house = House()
    # A centimetre further in than the storey below.
    for k, (name, place, half) in enumerate(sides_of(0.01)):
        block_wall(house, place, half, ROWS, [SAND] if far else TONES, holes_of(name, True), heights[name], long=1.05, seed=k + 30)
    for x in (-5.0, 5.0):
        house.box((x - 0.12, 0.0, -D / 2 + 0.315), (x + 0.12, 0.88, D / 2 - 0.315), toned(SAND, 0.95))
    # Blocks on their pallets up on the floor, boards, a bundle of bars.
    for k, (x, z) in enumerate(((-9.0, 1.5), (-7.3, 1.6), (-1.5, -2.2), (1.2, 2.4), (8.6, -1.2))):
        house.box((x - 0.6, 0.0, z - 0.5), (x + 0.6, 0.13, z + 0.5), PLANK)
        house.box((x - 0.55, 0.13, z - 0.45), (x + 0.55, 0.75 + 0.3 * (k % 2), z + 0.45), TONES[k % 4])
        house.box((x - 0.56, 0.3, z - 0.46), (x + 0.1, 0.6, z + 0.46), BLUE if k % 2 else WHITE)
    if far:
        house.box((9.4, 0.02, 1.9), (13.2, 0.25, 2.95), PLANK)
        house.beam((-4.0, 0.025, 3.1), (1.0, 0.025, 3.2), 0.25, 0.05, RUST)
        return house
    for k in range(4):
        house.box((9.4, 0.02 + 0.06 * k, 1.9 + 0.05 * (k % 2)), (13.2, 0.07 + 0.06 * k, 2.9 + 0.05 * (k % 2)), toned(PLANK, 0.94 + 0.05 * k))
    for k in range(5):
        tube(house, (-4.0, 0.012 + 0.03 * (k % 2), 3.0 + 0.05 * k), (1.0, 0.012 + 0.03 * (k % 2), 3.1 + 0.05 * k), RUST, 0.03)
    return house


near = top().node('rising')
bake_shade([near], reach=0.9, darkest=0.55)
far = far_node(top(True), 'far.rising')
seen_as([far], [near])
not_too_dark([far])
export('landmark', __file__)
