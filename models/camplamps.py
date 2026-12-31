# A line of lamps for a camp: a pole with a stay, and a cord hung from its head across to whatever carries its other
# end, six metres off, with six sockets along it. 'bulb' is one lamp hanging from the origin; the game hangs one at each at.1 to at.6
# and lights them. The cord ends at the point 'end'.
#
# Blender -b --factory-startup -P models/camplamps.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


from kit import export, start  # noqa: E402
from kit.house import House  # noqa: E402
from kit.works.base import add_point, bake_shade  # noqa: E402

WOOD, CORD, SOCKET, ROPE, DARK, GLASS = '#8b6c4b', '#2c2b2b', '#3a3835', '#d8c9a4', '#35373a', '#fff1cf'
FAR, HEAD, END = 3.0, 2.62, 2.4

start()
house = House()


def cord(t):
    return (-FAR + 2 * FAR * t, HEAD + (END - HEAD) * t - 0.42 * 4 * t * (1 - t), 0)


house.pipe([(-FAR, -0.1, 0), (-FAR + 0.01, 1.3, 0.012), (-FAR, HEAD + 0.06, 0)], 0.035, WOOD, 7)
house.pipe([(-FAR, HEAD - 0.02, 0), (-FAR - 0.4, 0.02, 0.1)], 0.007, ROPE, 4)
house.pipe([(-FAR - 0.385, 0.1, 0.1), (-FAR - 0.415, -0.12, 0.1)], 0.012, DARK, 5)
house.pipe([cord(k / 16) for k in range(17)], 0.009, CORD, 4)
for k in range(6):
    x, y, z = cord((k + 0.7) / 6.4)
    house.lathe((x, y - 0.075, z), [(0.026, 0), (0.03, 0.05), (0.014, 0.085)], SOCKET, 7)
    add_point('at.%d' % (k + 1), (-x, z, y - 0.07))
line = house.node('line')
house.lathe((0, -0.115, 0), [(0, 0), (0.03, 0.012), (0.045, 0.045), (0.036, 0.085), (0.02, 0.115)], GLASS, 9)
bulb = house.node('bulb')
add_point('end', (-FAR, 0, END))
bake_shade([line], reach=0.4, darkest=0.7)
export('prop', __file__)
