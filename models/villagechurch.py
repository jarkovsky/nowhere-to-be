# The church of the foothills' village: a small baroque one of white plaster with sand-coloured bands. Its nave ends in
# three slanting sides under a tiled roof hipped all round; its tower stands at the front in two
# tiers, with louvred openings and a clock on every side under a cornice that arches over them, and
# has a slate onion with a small lantern and a second, smaller onion on top. The gate of its churchyard is an arch under a
# little roof of its own.
#
#   church           the nave and the tower
#   face             what is on each of the four sides of the tower's upper tier, measured from the ground
#   window           a tall window with a round head, set along the nave by the game
#   lesene           the flat pilaster between two of those
#   gate             the churchyard's gate, at the origin
#   far.<each>       each of those but the flat pilaster from far away
#
# Its places are those of src/world/landmarks/foothouses.js, about the church's own origin (see kit/house).
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.grand import arched, block, casement, clock, crown, disc, edges_of, framed, hip_roof, moulding, shares, spire  # noqa: E402
from kit.house import DARK, LAMP, PANES, House, Place, even_walls, rect, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WALL, BAND, STONE, SASH = '#f4efe2', '#e6cf9f', '#aaa598', '#e9e2cf'
TILES = ['#a74e39', '#b05741', '#9d4834', '#ab523c']
SLATE, GOLD, DIAL, WOOD, DOOR = '#4b535d', '#d9ae45', '#2f363d', '#6a4a33', '#5a3d2a'
EAVE, RIDGE = 5.2, 9.0
here = Place((0, 0, 0), (1, 0, 0))

start()
house = House()

# --- The nave ---------------------------------------------------------------------------------------
W = 3.3
nave = [(-W, 2.9), (W, 2.9), (W, -7.1), (1.75, -9.7), (-1.75, -9.7), (-W, -7.1)]
block(house, nave, 0, EAVE - 0.05, WALL, levels=(1.1, EAVE - 1.0))
CORNICE = [(-0.02, EAVE - 0.5), (0.1, EAVE - 0.42), (0.36, EAVE - 0.02), (-0.02, EAVE - 0.02)]
FOOT = [(-0.02, -0.5), (0.12, -0.5), (0.12, 0.42), (-0.02, 0.52)]
moulding(house, nave, CORNICE, BAND, closed=True)
moulding(house, nave, FOOT, STONE, closed=True)
O = 0.42
eaves = [(-W - O, 2.9 + O), (W + O, 2.9 + O), (W + O, -7.2), (1.75 + O * 0.6, -9.7 - O), (-1.75 - O * 0.6, -9.7 - O), (-W - O, -7.2)]
ridge = [(0, 1.2), (0, 1.2), (0, -5.6), (0, -5.6), (0, -5.6), (0, -5.6)]
hip_roof(house, eaves, ridge, shares(EAVE - 0.03, RIDGE, 6, bell=0.1), TILES, [1, 3, 1, 1, 1, 3])
house.box((-0.13, RIDGE - 0.08, -5.7), (0.13, RIDGE + 0.1, 1.3), toned(TILES[0], 0.85), bevel=0.06)
house.lathe((0, 0, -5.6), [(0.1, RIDGE), (0.2, RIDGE + 0.35), (0.05, RIDGE + 0.6), (0.0, RIDGE + 1.0)], GOLD, 5)

# --- The tower ----------------------------------------------------------------------------------------
Z, T, U, MID, TOP = 5.0, 2.4, 2.08, 6.5, 11.35


def cut(half, corner):
    """A square with its corners cut off."""
    a, b = half, half - corner
    return [(-b, Z + a), (b, Z + a), (a, Z + b), (a, Z - b), (b, Z - a), (-b, Z - a), (-a, Z - b), (-a, Z + b)]


low = cut(T, 0.42)
front = edges_of(low)[0][0]
mid = T - 0.42
door = framed(arched(mid, 0.12, 1.4, 1.95, steps=6), DOOR, band=(0.26, BAND), frame=toned(DOOR, 1.3), deep=0.28, out=0.09, foot=False, arch=True)
block(house, low, 0, MID, WALL, {0: [door]}, levels=(1.1, MID - 0.9))
place = Place((0, 0, Z + T), (1, 0, 0))
house.box((-0.03, 0.12, -0.3), (0.03, 2.7, -0.22), toned(DOOR, 0.7), place, soft=True)
for side in (-1, 1):
    house.box((side * 0.36 - 0.22, 0.4, -0.3), (side * 0.36 + 0.22, 1.9, -0.245), toned(DOOR, 1.35), place)
house.box((-1.0, -0.4, -0.05), (1.0, 0.13, 0.55), STONE, place, bevel=0.03)
# Over the door a little curved gable, and a round window.
house.plate(place, [(-1.15, 3.02), (1.15, 3.02), (1.15, 3.16), (0.6, 3.28), (0, 3.62), (-0.6, 3.28), (-1.15, 3.16)], -0.03, 0.24, BAND)
disc(house, place.moved(v=4.75), 0.62, -0.02, 0.06, BAND, 12)
disc(house, place.moved(v=4.75), 0.44, 0.0, 0.075, DARK, 12)
moulding(house, low, [(-0.02, MID - 0.45), (0.1, MID - 0.38), (0.36, MID), (0.3, MID + 0.12), (-0.02, MID + 0.3)], BAND, closed=True)
moulding(house, low, FOOT, STONE, closed=True)
high = [(-U, Z + U), (U, Z + U), (U, Z - U), (-U, Z - U)]
block(house, high, MID, TOP + 0.33, WALL)
# The onion: from the square of the cornice into eight sides, out, in, and up to the lantern.
B = TOP + 0.3
r = U + 0.38
spire(house, (0, B, Z), [(r, 0.05, 0), (r - 0.06, 0.3, 0.12), (1.55, 0.86, 0.42), (1.68, 0.96, 0.62), (2.0, 1.17, 1.05), (2.06, 1.2, 1.45), (1.84, 1.07, 1.95), (1.3, 0.76, 2.45),
                         (0.7, 0.41, 2.85), (0.44, 0.26, 3.25)], SLATE, 32)
q = math.pi / 8
house.lathe((0, B + 3.2, Z), [(0.5, 0), (0.56, 0.12), (0.4, 0.2), (0.4, 0.85), (0.6, 0.95), (0.62, 1.05), (0.4, 1.2), (0.5, 1.45), (0.4, 1.75), (0.16, 2.05), (0.07, 2.7)],
            SLATE, 8, 35, q)
house.lathe((0, B + 5.8, Z), [(0.0, 0), (0.19, 0.17), (0.0, 0.36)], GOLD, 6)
y = B + 6.1
house.box((-0.04, y, Z - 0.04), (0.04, y + 1.15, Z + 0.04), GOLD, soft=True)
house.box((-0.3, y + 0.62, Z - 0.035), (0.3, y + 0.7, Z + 0.035), GOLD, soft=True)
church = house.node('church')

# --- One side of the upper tier ----------------------------------------------------------------------
HUB = 10.75
for side in (-1, 1):
    house.box((side * (U - 0.19) - 0.24, MID + 0.1, -0.03), (side * (U - 0.19) + 0.24, TOP + 0.02, 0.055), BAND, here)
louvre = arched(0, 7.35, 0.95, 1.55, steps=4)
casement(house, here, louvre, 0.17, BAND, toned(WOOD, 0.45), WOOD, bars=(0, 0), out=0.1, sill=0.06)
for k in range(4):
    v = 7.55 + k * 0.45
    half = 0.45 if v < 8.8 else 0.4
    house.bar(here(-half, v, 0.01), here(half, v, 0.01), here.out, 0.2, 0.07, WOOD)
disc(house, here.moved(v=HUB), 0.92, -0.25, 0.04, BAND, 12)
crown(house, here, U + 0.32, TOP, HUB, 0.88, 1.24, BAND, out=0.32, steps=6, open_at=58)
clock(house, here.moved(v=HUB, d=0.04), 0.76, DIAL, GOLD, hour=9.9, minute=11.4, sides=12)
face = house.node('face')

nodes = [church, face]
casement(house, here, arched(0, 0, 0.95, 2.1, steps=4), 0.18, BAND, PANES[0], SASH, bars=(1, 2))
nodes.append(house.node('window'))
house.box((-0.25, 0.45, -0.03), (0.25, EAVE - 0.44, 0.07), BAND)
nodes.append(house.node('lesene'))

# --- The churchyard's gate ------------------------------------------------------------------------------
way = arched(0, 0, 1.4, 1.65, steps=6)
house.plate(here, [(-1.15, -0.4), (-0.7, -0.4)] + way[2:][::-1] + [(0.7, -0.4), (1.15, -0.4), (1.15, 2.75), (-1.15, 2.75)], -0.35, 0.35, WALL)
for side in (-1, 1):
    house.box((side * 1.0 - 0.27, -0.4, -0.42), (side * 1.0 + 0.27, 0.45, 0.42), STONE, here, bevel=0.04)
    house.box((side * 1.0 - 0.18, 0.4, -0.4), (side * 1.0 + 0.18, 2.6, 0.4), BAND, here)
top = [(-1.42, 2.62), (1.42, 2.62), (1.42, 2.8), (0.9, 2.92), (0.5, 3.24), (0, 3.36), (-0.5, 3.24), (-0.9, 2.92), (-1.42, 2.8)]
house.plate(here, top, -0.5, 0.5, BAND)
line = [(-1.55, 2.79), (-0.92, 2.93), (-0.5, 3.25), (0, 3.38), (0.5, 3.25), (0.92, 2.93), (1.55, 2.79)]
house.plate(here, line + [(u, v + 0.13) for u, v in line[::-1]], -0.6, 0.6, TILES[0], face=toned(TILES[0], 0.75))
house.lathe((0, 3.48, 0), [(0.12, 0), (0.17, 0.16), (0.0, 0.42)], GOLD, 6)
# Two leaves of iron bars.
IRON = '#34383a'
for v in (0.35, 1.35):
    house.box((-0.69, v, -0.03), (0.69, v + 0.06, 0.03), IRON, soft=True)
for k in range(5):
    u = -0.52 + k * 0.26
    house.bar((u, 0.08, 0), (u, 1.62, 0), (0, 0, 1), 0.045, 0.03, IRON)
nodes.append(house.node('gate'))

bake_shade([church], among=[church], reach=1.1, darkest=0.55)
for node in nodes[1:]:
    bake_shade([node], floor=node.name == 'gate', reach=0.5, darkest=0.6)
even_walls(church, WALL, [(0, 0.82), (1.1, 1), (EAVE - 1.0, 1), (EAVE - 0.05, 0.74)])

# --- From far away, each piece by itself (see "The far shape of a building" in the readme). Left out is what is narrower than a
# third of a metre: the balls and the cross, the tiles' steps, the slats of the louvres, the bars of the gate. -----------
plain = House()


def far(name):
    """Ends the far shape of the piece `name`, in the colours that piece shows."""
    seen_as([far_node(plain, 'far.' + name)], [node for node in nodes if node.name == name])


def walls(outline, top, bands, door=()):
    """Walls round `outline` as one solid, flush: `bands` of them (up to what height, colour) from 0.5 m under the
    ground to `top`. `door`, in the first of them, is rings of (its outline from the left foot over its head, colour),
    the largest first."""
    faces = []
    for i, (place, length) in enumerate(edges_of(outline)):
        low = -0.5
        for high, tone in bands:
            hole = door[0][0] if door and i == 0 and low < 1 < high else []
            hole = [(u, low if v < low else v) for u, v in hole]
            faces.append(([place(u, v) for u, v in [(0, low)] + hole + [(length, low), (length, high), (0, high)]], tone))
            if hole:
                inner = [(u, low if v < low else v) for u, v in door[1][0]]
                faces.append(([place(u, v) for u, v in hole[:1] + inner + hole[:0:-1]], door[0][1]))
                faces.append(([place(u, v) for u, v in inner], door[1][1]))
            low = high
    faces.append(([Vector((x, -0.5, z)) for x, z in outline], STONE))
    faces.append(([Vector((x, top, z)) for x, z in outline], WALL))
    plain.solid(faces)


walls(nave, EAVE - 0.03, [(0.46, STONE), (EAVE - 0.45, WALL), (EAVE - 0.03, BAND)])
hip_roof(plain, eaves, ridge, shares(EAVE - 0.03, RIDGE, 2, bell=0.1), TILES[:1], 1, step=0)
doorway = [foot[:1] + foot[:1:-1] + foot[1:2] for foot in (arched(mid, 0.12, 1.92, 2.0, steps=4), arched(mid, 0.12, 1.4, 1.95, steps=4))]
walls(low, MID - 0.42, [(0.46, STONE), (MID - 0.42, WALL)], door=list(zip(doorway, (BAND, DOOR))))
spire(plain, (0, 0, Z), [(T, 0.42, MID - 0.43), (T + 0.35, 0.5, MID), (U, 0.1, MID + 0.3)], BAND)
plain.plate(place, [(-1.15, 3.02), (1.15, 3.02), (1.15, 3.18), (0, 3.6), (-1.15, 3.18)], -0.03, 0.24, BAND)
disc(plain, place.moved(v=4.75), 0.62, -0.02, 0.06, BAND, 8)
plain.box((-1.0, -0.4, -0.05), (1.0, 0.13, 0.55), STONE, place)
block(plain, high, MID, TOP + 0.33, WALL)
spire(plain, (0, B, Z), [(r, 0.05, 0), (1.55, 0.86, 0.42), (2.03, 1.18, 1.25), (1.84, 1.07, 1.95), (0.7, 0.41, 2.85), (0.5, 0.3, 3.25)], SLATE, 32)
plain.lathe((0, B + 3.2, Z), [(0.5, 0), (0.42, 0.6), (0.6, 1.0), (0.46, 1.55), (0.07, 2.7)], SLATE, 6, 35)
far('church')

for side in (-1, 1):
    plain.box((side * (U - 0.19) - 0.24, MID + 0.1, -0.03), (side * (U - 0.19) + 0.24, TOP + 0.02, 0.055), BAND, here)
plain.plate(here, [(-0.56, 7.2), (0.56, 7.2), (0.56, 8.95), (0, 9.5), (-0.56, 8.95)], -0.012, 0.08, WOOD)
disc(plain, here.moved(v=HUB), 0.84, -0.25, 0.08, DIAL, 8)
crown(plain, here, U + 0.32, TOP, HUB, 0.88, 1.24, BAND, out=0.32, steps=2, open_at=58)
far('face')
plain.plate(here, [(-0.65, -0.23), (0.65, -0.23), (0.65, 2.2), (0, 2.74), (-0.65, 2.2)], -0.012, 0.06, BAND)
far('window')
plain.plate(here, [(-1.1, -0.4), (-0.7, -0.4), (-0.7, 1.65), (-0.5, 2.15), (0, 2.35), (0.5, 2.15), (0.7, 1.65), (0.7, -0.4), (1.1, -0.4), (1.1, 2.7), (-1.1, 2.7)], -0.35, 0.35, WALL)
for side in (-1, 1):
    plain.box((side * 1.0 - 0.27, -0.4, -0.42), (side * 1.0 + 0.27, 0.45, 0.42), STONE, here)
    plain.box((side * 1.0 - 0.18, 0.3, -0.4), (side * 1.0 + 0.18, 2.66, 0.4), BAND, here)
plain.plate(here, [(-1.5, 2.62), (1.5, 2.62), (1.5, 2.9), (0.5, 3.4), (-0.5, 3.4), (-1.5, 2.9)], -0.58, 0.58, TILES[0], face=BAND)
far('gate')
export('landmark', __file__)
