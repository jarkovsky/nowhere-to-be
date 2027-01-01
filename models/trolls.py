# Two trolls that the sun caught by the river: a great hunched one with a nose like a boulder and his hands on his belly,
# and a smaller one in a hood beside him, leaning in to listen. By flat light they are two stacks of rough black basalt
# with moss on their heads; with the sun low at one side the brows, the noses and the arms stand out. Drawn after the sea
# stacks that are said to be such a pair. They look out of the front (+Z in the places of kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.highlands.stone import along, bumps, chance, crag, drift, put
from kit.house import TO_MODEL, House
from kit.wayside import rock
from kit.works.base import bake_shade

BASALT = ['#4d494a', '#545050', '#464244', '#5c5755']
LICHEN, MOSS = '#66614f', '#626b40'

#: How each ring is divided: closely over the face, and widely round the back.
TURNS = [-66, -54, -43, -33, -24, -16, -8, 0, 8, 16, 24, 33, 43, 54, 66, 84, 108, 140, 175, 210, 240, 266, 286]
WIDELY = [-60, -30, 0, 30, 60, 105, 145, 180, 215, 255]

HIM = dict(
    table=[(-0.4, 2.5, 2.1, 0, 0), (0.0, 2.4, 2.0, 0, 0), (1.0, 2.15, 1.8, 0, 0), (2.2, 2.0, 1.6, 0.05, -0.1), (3.1, 1.85, 1.4, 0.1, 0.0), (3.55, 1.42, 1.15, 0.12, 0.2), (4.1, 1.16, 1.05, 0.12, 0.35),
           (4.9, 1.22, 1.1, 0.08, 0.3), (5.5, 1.02, 0.95, 0.0, 0.15), (6.0, 0.62, 0.6, -0.12, 0.0), (6.35, 0.2, 0.2, -0.2, -0.1)],
    levels=[-0.4, 0.3, 0.8, 1.25, 1.65, 1.95, 2.3, 2.7, 3.05, 3.35, 3.58, 3.76, 3.92, 4.08, 4.26, 4.46, 4.64, 4.82, 4.98, 5.14, 5.42, 5.8, 6.12, 6.35],
    # Brow, the pits of the eyes, the nose with its bridge, the mouth between two lips, the chin; the belly and the knees.
    face=[(-0.42, 5.05, 0.42, 0.13, 0.5), (0.55, 5.1, 0.42, 0.13, 0.46), (-0.4, 4.76, 0.24, 0.15, -0.42), (0.52, 4.8, 0.24, 0.15, -0.42),
          (0.07, 4.36, 0.27, 0.25, 1.0), (0.07, 4.75, 0.17, 0.25, 0.5), (0.08, 3.94, 0.62, 0.08, -0.36), (0.08, 3.76, 0.5, 0.09, 0.3), (0.1, 3.5, 0.45, 0.16, 0.3),
          (0, 2.2, 0.9, 0.7, 0.35), (-1.05, 0.75, 0.55, 0.4, 0.7), (1.0, 0.8, 0.55, 0.4, 0.62), (0, 0.6, 0.35, 0.6, -0.4)],
    arms=[[(-1.55, 3.0), (-1.75, 2.0), (-0.35, 1.72)], [(1.7, 3.0), (1.85, 2.1), (0.42, 1.9)]], thick=0.26, out=0.62, salt=1.0, spin=-10, at=(-1.7, 0, 0))
HER = dict(
    table=[(-0.4, 1.95, 1.8, 0, 0), (0.0, 1.85, 1.7, 0, 0), (0.9, 1.6, 1.45, -0.05, 0), (1.9, 1.35, 1.2, -0.15, 0), (2.5, 1.22, 1.0, -0.3, 0.05), (2.9, 1.0, 0.92, -0.42, 0.18), (3.5, 0.98, 0.95, -0.52, 0.28),
           (4.1, 0.9, 0.9, -0.56, 0.18), (4.6, 0.6, 0.62, -0.5, -0.05), (5.0, 0.18, 0.2, -0.36, -0.3)],
    levels=[-0.4, 0.3, 0.8, 1.25, 1.65, 1.95, 2.25, 2.52, 2.76, 2.94, 3.08, 3.22, 3.38, 3.54, 3.7, 3.85, 4.0, 4.16, 4.4, 4.7, 5.0],
    # The edge of the hood stands out over the brow and down both cheeks.
    face=[(-0.55, 4.08, 0.7, 0.13, 0.42), (-1.32, 3.5, 0.16, 0.5, 0.42), (0.24, 3.5, 0.16, 0.5, 0.42), (-0.84, 3.66, 0.17, 0.12, -0.34), (-0.24, 3.68, 0.17, 0.12, -0.34),
          (-0.55, 3.36, 0.19, 0.2, 0.72), (-0.54, 3.64, 0.12, 0.18, 0.34), (-0.52, 3.06, 0.36, 0.07, -0.28), (-0.5, 2.9, 0.34, 0.1, 0.26), (0, 0.55, 0.9, 0.5, 0.3)],
    arms=[[(-1.25, 2.4), (-1.25, 1.6), (-0.3, 1.62)], [(0.85, 2.4), (1.1, 1.65), (0.1, 1.4)]], thick=0.2, out=0.45, salt=5.3, spin=-24, at=(2.45, 0, 0.35))


def stand(name, who, turns, levels, rough=1.0):
    salt = who['salt']

    def push(at, turn):
        front = max(0.0, math.cos(math.radians(turn))) ** 0.5
        out = bumps(at, who['face']) + who['out'] * max(math.exp(-(along(at, arm) / who['thick']) ** 2) for arm in who['arms'])
        # Basalt breaks upright: narrow steps round it, and ledges up it that never line up.
        crack = (0.09 * math.sin(turn * 0.35 + 2.1 * math.sin(at.y * 1.3 + salt)) + 0.13 * drift(at.x * 1.6, at.y * 1.4, at.z * 1.6, salt) + 0.12 * (chance(round(at.y * 9), turn, salt) - 0.5)) * rough * (1 - 0.55 * front)
        s, c = math.sin(math.radians(turn)), math.cos(math.radians(turn))
        return Vector((at.x + s * crack, at.y + (0.1 * drift(at.z, at.x, at.y, salt) if 0.2 < at.y < 3.2 else 0), at.z + c * crack + out * front))

    def tone(middle, normal):
        # In drifts, never face by face, or it would hide the shapes instead of showing them.
        x, y, z = middle
        slow = drift(x * 0.9, y * 0.7, z * 0.9, salt) + 0.24 * (chance(round(x * 7), round(y * 7), round(z * 7), salt) - 0.5)
        if normal.y > 0.66 and slow > -0.35 and (y > who['levels'][-1] - 1.0 or (y > 2.4 and z < 0.3)):
            return MOSS
        if z < 0.2 and slow > 0.5:
            return LICHEN
        return BASALT[3] if slow > 0.3 else BASALT[1] if slow > 0.02 else BASALT[0] if slow > -0.4 else BASALT[2]

    lump = House()
    crag(lump, who['table'], levels, turns, tone, push, 40)
    if not name.startswith('far.'):
        return put(lump, name, who['at'], who['spin'])
    # As put() does it, but with its faces numbered, to be coloured after the near one.
    place = Matrix.Translation(who['at']) @ Matrix.Rotation(math.radians(who['spin']), 4, 'Y')
    lump.shape.transform(TO_MODEL.to_4x4() @ place @ TO_MODEL.to_4x4().inverted())
    return far_node(lump, name, origin=who['at'])


start()
nodes = [stand(name, who, TURNS, who['levels']) for who, name in ((HIM, 'one'), (HER, 'two'))]
stones = House()
for k in range(6):
    turn = 2 * math.pi * k / 6 + 0.5 * chance(k, 4.4)
    size = 0.35 + 0.5 * chance(k, 8.1)
    rock(stones, (0.4 + 4.6 * math.cos(turn), 0.0, 0.2 + 3.0 * math.sin(turn)), (size, size * 0.7, size * 0.85), BASALT[k % 4], k, sides=5)
nodes.append(stones.node('stones'))
bake_shade(nodes, reach=1.3, darkest=0.42)
far = [stand(name, who, WIDELY, [who['levels'][i] for i in picks], 0.6) for who, name, picks in (
    (HIM, 'far.one', (0, 2, 4, 5, 7, 8, 9, 10, 11, 13, 15, 17, 20, 22)), (HER, 'far.two', (0, 2, 4, 7, 9, 11, 13, 16, 19)))]
for plain, troll in zip(far, nodes):
    seen_as([plain], [troll], proud=0.6)
export('landmark', __file__)
