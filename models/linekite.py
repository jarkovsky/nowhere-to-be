# A kite for one line: a sheet of cloth in four fields on two crossed sticks, the cross one bent back by a string, a
# bridle to where its line is tied, and a long tail with bows.
#
# Made by the plan such kites have been sewn and glued by for generations, 2.1 m tall and 1.8 m wide, larger than a
# child's so that it is seen from the track: the cross stick a quarter of the way down the upright one, the bridle tied at
# their crossing and a third of the way up from the foot, the tail four times as long as half its height.
#
#   sail   the cloth's two fields that the game paints, in white
#   frame  the other two fields, sticks, strings and tail
#   post   the post the line is made fast to, 1.4 m up, with the winder on it; its foot is where it stands
# The crossing of its sticks is at 0; its line leads off along -Z, and its back is to +Z. Y up (see kit/house).
#
# Blender -b --factory-startup -P models/linekite.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, toned  # noqa: E402

WHITE, GOLD, STICK, CORD = '#ffffff', '#e9b93c', '#c9a46a', '#efe8d6'
BOWS = ('#3d7fb0', '#d2492f', '#e9b93c', '#3f8f5a', '#3d7fb0')
UP, DOWN, WIDE, BEND = 0.55, 1.55, 0.9, 0.16

start()
sail, frame = House(), House()
TOP, FOOT = Vector((0, UP, 0)), Vector((0, -DOWN, 0))
TIPS = {side: Vector((side * WIDE, 0, BEND)) for side in (-1, 1)}


def field(house, side, end, colour):
    """One of the four fields: from the crossing out to a tip and to the top or the foot, hollow between its edges."""
    tip, rows, steps = TIPS[side], [], 4
    for i in range(steps + 1):
        u = i / steps
        row = []
        for k in range(steps - i + 1):
            v = k / steps
            p = tip * u + end * v
            p.z = BEND * u ** 1.6 + 0.35 * u * v * (1 - u - v) + 0.07 * u * v
            row.append(p)
        rows.append(row)
    thick = Vector((0, 0, 0.008))
    faces = []
    for i in range(steps):
        for k in range(steps - i):
            tris = [(rows[i][k], rows[i + 1][k], rows[i][k + 1])]
            if k + 1 < len(rows[i + 1]):
                tris.append((rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]))
            for tri in tris:
                faces.append((list(tri), colour))
                faces.append(([p + thick for p in reversed(tri)], toned(colour, 0.94)))
    edge = [rows[0][k] for k in range(steps + 1)] + [rows[i][-1] for i in range(1, steps + 1)] + [rows[i][0] for i in range(steps - 1, 0, -1)]
    for a, b in zip(edge, edge[1:] + edge[:1]):
        faces.append(([a, b, b + thick, a + thick], toned(colour, 0.85)))
    house.solid(faces, 60)


field(sail, -1, TOP, WHITE)
field(sail, 1, FOOT, WHITE)
field(frame, 1, TOP, GOLD)
field(frame, -1, FOOT, GOLD)
back = Vector((0, 0, 0.022))
frame.pipe([FOOT + back - Vector((0, 0.03, 0)), TOP + back + Vector((0, 0.03, 0))], 0.013, STICK, sides=5)
frame.pipe([Vector((WIDE * 1.02 * u, 0, BEND * abs(u) ** 1.6 + 0.034)) for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)], 0.012, STICK, sides=5)
frame.pipe([TIPS[-1] + Vector((0, 0, 0.03)), TIPS[1] + Vector((0, 0, 0.03))], 0.006, CORD, sides=3)
knot = Vector((0, -0.3, -0.62))
for at in (Vector((0, 0, 0)), Vector((0, -DOWN * 0.67, 0))):
    frame.pipe([at, knot], 0.006, CORD, sides=3)
# The tail in a slow wave, a bow of two corners of cloth every two feet.
places = [Vector((0.16 * math.sin(k * 0.8), -DOWN - 0.02 - 0.3 * k, 0.05 + 0.05 * k + 0.1 * math.sin(k * 0.55))) for k in range(12)]
frame.pipe(places, 0.008, CORD, sides=3)
for n, colour in enumerate(BOWS):
    at, turn = places[2 + 2 * n], 0.5 * n
    for side in (-1, 1):
        out = Vector((math.cos(turn) * side, 0.12 * side, math.sin(turn) * side))
        deep = Vector((-math.sin(turn), 0, math.cos(turn))) * 0.012
        ring = [at - Vector((0, 0.015, 0)), at + out * 0.2 - Vector((0, 0.085, 0)), at + out * 0.17, at + out * 0.2 + Vector((0, 0.085, 0)), at + Vector((0, 0.015, 0))]
        frame.loft([[p - deep for p in ring], [p + deep for p in ring]], colour)
    frame.lathe((at.x, at.y, at.z), [(0, -0.03), (0.026, 0), (0, 0.03)], toned(colour, 0.85), sides=5)
# The post its line is made fast to, set down on its own: a stake with the winder of the line hung on a peg.
post = House()
PX = 3.0
post.lathe((PX, 0, 0), [(0.06, -0.5), (0.058, 1.5), (0.045, 1.56), (0, 1.575)], '#7d5a3f', sides=8, crease=45)
post.lathe((PX, 1.36, 0), [(0.064, 0), (0.07, 0.025), (0.07, 0.065), (0.064, 0.09)], CORD, sides=8, crease=60)
post.pipe([(PX, 1.05, 0.03), (PX, 1.07, 0.15)], 0.012, STICK, sides=5)
for x in (-0.085, 0.085):
    post.beam((PX + x, 0.84, 0.1), (PX + x, 1.12, 0.1), 0.022, 0.03, '#d2492f', up=(0, 0, 1))
for y in (0.9, 1.055):
    post.pipe([(PX - 0.11, y, 0.1), (PX + 0.11, y, 0.1)], 0.012, STICK, sides=5)
post.lathe((PX, 0.93, 0.1), [(0.04, 0), (0.055, 0.02), (0.055, 0.08), (0.04, 0.1)], CORD, sides=8, crease=60)
sail.node('sail')
frame.node('frame')
post.node('post', origin=(PX, 0, 0))
export('prop', __file__)
