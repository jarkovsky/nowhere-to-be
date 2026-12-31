# Three pieces of a glacier afloat in its lagoon: a tall fin leaning over, blue where the light comes through it; a
# broken wedge with bands of black ash; and a low flat floe with a hollow in its top where seals lie. Each is a node of
# its own whose origin is in the middle of it on the waterline, and each is whole under the water, where the ice is glassy
# and deep blue, so that one can roll over and show a new face. Snow and air make the parts above the water white.
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit import export, start
from kit.highlands.stone import bumps, chance, crag, drift, put
from kit.house import House
from kit.works.base import bake_shade

SNOW, RIME, PALE = '#f4f8f8', '#d9eef1', '#b4e2ea'
AQUA, BLUE, DEEP, GLASSY = '#86d3e0', '#4fb9d0', '#2690ae', '#3aa6c0'
ASH, GREY = '#4c5558', '#8b9ca1'

# (height, half width, half depth, x, z) up each of them, the waterline at 0.
FIN = [(-4.1, 0.6, 0.4, 0.5, 0.1), (-3.4, 1.7, 1.0, 0.4, 0.1), (-2.2, 2.7, 1.5, 0.2, 0.0), (-0.9, 3.0, 1.65, 0.0, 0.0), (-0.22, 2.75, 1.35, 0.0, 0.0), (0.12, 2.6, 1.22, 0.0, 0.0), (0.5, 2.75, 1.25, -0.05, 0.0),
       (1.3, 2.1, 0.95, -0.55, 0.0), (2.2, 1.45, 0.66, -1.15, -0.05), (3.0, 1.05, 0.45, -1.75, -0.12), (3.6, 0.72, 0.28, -2.05, -0.2), (4.0, 0.3, 0.1, -1.95, -0.24)]
WEDGE = [(-3.0, 1.0, 0.8, -0.3, 0.1), (-2.2, 2.3, 1.7, -0.2, 0.0), (-1.0, 3.0, 2.2, 0.0, 0.0), (-0.22, 2.8, 2.05, 0.0, 0.0), (0.12, 2.65, 1.95, 0.0, 0.0), (0.5, 2.7, 1.9, 0.1, -0.05), (1.1, 2.0, 1.3, 0.5, -0.2),
         (1.7, 1.25, 0.8, 0.95, -0.35), (2.3, 0.62, 0.36, 1.3, -0.45), (2.6, 0.18, 0.12, 1.4, -0.5)]
FLOE = [(-1.9, 1.6, 1.1, 0.2, 0.0), (-1.4, 3.2, 2.1, 0.1, 0.0), (-0.6, 3.9, 2.6, 0.0, 0.0), (-0.18, 3.7, 2.45, 0.0, 0.0), (0.1, 3.6, 2.35, 0.0, 0.0), (0.42, 3.75, 2.45, 0.0, 0.0), (0.66, 3.5, 2.2, 0.0, 0.0), (0.78, 2.6, 1.5, 0.0, 0.0), (0.72, 1.3, 0.75, 0.0, 0.0)]


def ice(name, x, table, levels, sides, salt, ash=(), tilt=0.0, dents=(), square=2.3, far=False):
    """One piece as a node called `name`, `x` along from the middle. `ash` are its black layers, each (from, to) up it: they lay
    level when they fell, and the piece has since tipped over by `tilt` degrees."""
    house = House()
    tipped = Matrix.Rotation(math.radians(tilt), 3, 'Z')

    def push(at, turn):
        s, c = math.sin(math.radians(turn)), math.cos(math.radians(turn))
        # Melting scoops ice into shallow bowls with sharp edges between them.
        scoop = -abs(math.sin(turn * math.pi / 180 * 2.5 + at.y * 0.9 + salt)) * 0.24 + 0.2 * drift(at.x, at.y * 1.3, at.z, salt)
        out = scoop * min(1.0, math.hypot(at.x, at.z) * 0.36) * (0.5 if far else 1.0)
        lift = 0.0 if ash or -0.6 < at.y < 0.3 else 0.12 * drift(at.z * 1.4, at.x, at.y, salt)
        return tipped @ Vector((at.x + s * out, at.y + lift + bumps(Vector((at.x, at.z, 0)), dents) * (at.y > 0.5), at.z + c * out))

    def tone(middle, normal):
        x, y, z = middle
        layer = (tipped.transposed() @ middle).y
        slow = drift(x * 0.8, y * 0.9, z * 0.8, salt) + 0.3 * (chance(round(x * 5), round(y * 5), round(z * 5), salt) - 0.5)
        if any(low < layer < high for low, high in ash) and slow > -0.5 and y > -1.2:
            return ASH if slow > -0.1 else GREY
        if y < -0.3:
            return DEEP if slow < 0.0 else GLASSY if slow < 0.42 else BLUE
        if y < 0.16:
            return BLUE if slow < 0.1 else AQUA
        if normal.y > 0.5:
            return SNOW
        light = y * 0.2 + normal.y * 0.8 + 0.4 * slow
        return AQUA if light < 0.05 else PALE if light < 0.4 else RIME if light < 0.8 else SNOW

    crag(house, table, levels, [360 * (i + 0.3 * chance(i, salt)) / sides for i in range(sides)], tone, push, 34, square)
    return put(house, name, (x, 0, 0))


PIECES = (
    ('fin', 0.0, FIN, [-4.1, -3.7, -3.0, -2.2, -1.4, -0.75, -0.3, -0.02, 0.24, 0.6, 1.05, 1.55, 2.05, 2.55, 3.0, 3.4, 3.75, 4.0], 20, 0.8, (), 0, ()),
    ('wedge', 9.0, WEDGE, [-2.95, -2.6, -1.9, -1.1, -0.6, -0.3, 0.0, 0.3, 0.62, 0.84, 0.95, 1.01, 1.3, 1.6, 1.9, 2.25, 2.6], 18, 3.4, ((0.62, 0.84), (0.95, 1.01)), 26, ()),
    ('floe', -10.0, FLOE, [-1.9, -1.55, -1.0, -0.5, -0.2, 0.05, 0.24, 0.31, 0.52, 0.68, 0.78], 20, 6.2, ((0.24, 0.31),), 3, ((0.3, 0.1, 1.7, 0.9, -0.24),)),
)

start()
nodes, far = [], []
for name, x, table, levels, sides, salt, ash, tilt, dents in PIECES:
    nodes.append(ice(name, x, table, levels, sides, salt, ash, tilt, dents))
    far.append(ice('far.' + name, x, table, levels[::3] + levels[-1:] if (len(levels) - 1) % 3 else levels[::3], 8, salt, (), tilt, far=True))
for node in nodes + far:
    bake_shade([node], floor=False, reach=0.8, darkest=0.72)
export('prop', __file__)
