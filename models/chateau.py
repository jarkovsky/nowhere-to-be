# The chateau on the knoll above the foothills' village: a small baroque country house round a courtyard, two
# storeys of pale yellow plaster with white bands and flat pilasters under red mansard roofs, corner pavilions with a
# round-eyed dormer in every slope, and over the gateway in the middle of its front a square clock tower with
# a bell-shaped dome, a lantern and a small onion on top.
#
#   half             one half of it, x above 0: half the front with its corner pavilion, a wing and half the
#                    rear; the game draws it twice, the second time as its own mirror image
#   gate             the middle of the front with the archway through it, and the walls of the tower over that
#   dome             the roof of the tower
#   hall             the middle of the rear with the main door, on the courtyard
#   window, .c       a window, its foot in the middle at the origin and facing the front: .c stays dark at
#                    night. `arched` is the one with a round head. The game
#                    sets them in their rows.
#   portal           what stands out of the face of the gate, on both its sides: the band round the arch, the
#                    pilasters, the cornice and the gable
#   side, clock, louvres   a side of the tower, and what is in it, all measured from the ground
#   eye, stack, lamp, lesene   a dormer with a round window, a chimney, a lantern on its bracket and a flat pilaster, set in the same way
#   far.<each>       each of those but the lantern and the flat pilaster from far away
#
# Its places are those of src/world/landmarks/footchateau.js, about the middle of the courtyard (see kit/house).
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import export, start  # noqa: E402
from kit.far import far_node, seen_as  # noqa: E402
from kit.grand import arched, block, casement, clock, disc, edges_of, framed, moulding, spire, stack, sweep_roof  # noqa: E402
from kit.house import DARK, LAMP, PANES, House, Place, even_walls, rect, toned  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

OUTER, COURT, REAR, EAVE = 15.2, 10.7, 16.2, 7.0
GATE, CROWN = 3.1, 4.5
WALL, WHITE, STONE, SASH = '#e8cb8a', '#f6f0df', '#b9b2a2', '#fbf7ea'
TILES = ['#a74e39', '#b05741', '#9d4834', '#ab523c']
UNDER, COPPER, GOLD, DIAL, WOOD, DOOR = '#c9bfa4', '#5f8a78', '#d9ae45', '#2f3a40', '#6a4a33', '#4f3a2a'
# The roof from the eaves up: how far in to the ridge, how high. Steep, then shallow.
MANSARD = [(0.0, 6.98), (0.14, 7.68), (0.28, 8.38), (0.4, 9.02), (0.7, 9.46), (1.0, 9.9)]
OVER = 0.42

start()
house = House()


def corner(x, z, sx, sz, low=0.6, high=EAVE - 0.34):
    """A pilaster that wraps a corner."""
    a, b = sorted((x + sx * 0.06, x - sx * 0.5)), sorted((z + sz * 0.06, z - sz * 0.5))
    house.box((a[0], low, b[0]), (a[1], high, b[1]), WHITE)


CORNICE = [(-0.02, EAVE - 0.4), (0.12, EAVE - 0.32), (OVER - 0.06, EAVE), (-0.02, EAVE)]
COURSE = [(-0.02, 3.5), (0.09, 3.6), (-0.02, 3.78)]
PLINTH = [(-0.02, -0.6), (0.07, -0.6), (0.07, 0.52), (-0.02, 0.6)]

# --- One half ---------------------------------------------------------------------------------------
P = 0.3
around = [(4.2, OUTER), (10.2, OUTER), (10.2, OUTER + P), (OUTER + P, OUTER + P), (OUTER + P, 10.2), (OUTER, 10.2), (OUTER, -REAR),
          (2.8, -REAR), (2.8, -COURT), (COURT, -COURT), (COURT, COURT), (4.2, COURT)]
for part in (around[:6] + [(OUTER, COURT), (COURT, COURT), (4.2, COURT)], [(OUTER, COURT + 0.03), (OUTER, -COURT - 0.03), (COURT, -COURT - 0.03), (COURT, COURT + 0.03)],
             [(OUTER, -COURT), (OUTER, -REAR), (2.8, -REAR), (2.8, -COURT), (COURT, -COURT)]):
    block(house, part, 0, EAVE - 0.05, WALL, levels=(1.1, EAVE - 1.0))
moulding(house, around[:8], CORNICE, WHITE)
moulding(house, around[8:], CORNICE, WHITE)
moulding(house, around[:8], COURSE, WHITE)
moulding(house, around[8:], COURSE, WHITE)
moulding(house, around[:8], PLINTH, STONE)
moulding(house, around[8:], PLINTH, STONE)
for x, z, sx, sz in ((10.2, OUTER + P, -1, 1), (OUTER + P, OUTER + P, 1, 1), (OUTER + P, 10.2, 1, -1), (OUTER, -REAR, 1, -1)):
    corner(x, z, sx, sz)
o, i = OUTER + OVER, COURT - OVER
sweep_roof(house, [((4.2, o), (4.2, i)), ((o, o), (i, i)), ((o, -REAR - OVER), (i, -i)), ((2.8, -REAR - OVER), (2.8, -i))],
           MANSARD, TILES, (1, 2, 1), UNDER)
# The pavilion's own roof, a little higher: four steep sides and a shallow point.
middle, reach = (10.2 + OUTER + P) / 2, (OUTER + P - 10.2) / 2 + OVER
profile = []
for k, ((share, y), (_, y1)) in enumerate(zip(MANSARD, MANSARD[1:] + [(1, 0)])):
    r, h = reach * math.sqrt(2) * (1 - share), 0.02 + EAVE - 0.02 + (y - 6.98) * 1.22
    if k:
        profile.append((r, h))
    if k + 1 < len(MANSARD):
        profile.append((r, h + 0.06))
house.lathe((middle, 0, middle), [(reach * 1.414 - 0.05, EAVE - 0.01)] + profile, TILES[0], 4, 20, math.pi / 4, TILES)
house.lathe((middle, 0, middle), [(0.1, 10.5), (0.2, 10.8), (0.0, 11.3)], GOLD, 5)
half = house.node('half')

# --- The gateway and the tower --------------------------------------------------------------------
W, F, B = 4.6, OUTER + 0.4, COURT - 0.2
front = Place((0, 0, F), (1, 0, 0))
way = arched(0, 0, GATE * 2, CROWN - GATE, steps=10)
SPRING = CROWN - GATE
# The archway: the block round it, drawn from the front and pushed through to the courtyard,
# on a pier either side.
house.plate(front, [(-W, SPRING), (-GATE, SPRING)] + way[2:][::-1][1:-1] + [(GATE, SPRING), (W, SPRING), (W, 4.9), (-W, 4.9)], B - F, 0, WALL)
for side in (-1, 1):
    # A hair inside the block it carries, which it reaches up into.
    a, b = sorted((side * (GATE + 0.007), side * (W - 0.007)))
    block(house, [(a, F - 0.007), (b, F - 0.007), (b, B + 0.007), (a, B + 0.007)], -0.6, SPRING + 0.02, WALL)
block(house, [(-W, F), (W, F), (W, B), (-W, B)], 4.9, EAVE - 0.05, WALL)
sweep_roof(house, [((-W - 0.3, F + OVER), (-W - 0.3, B - OVER)), ((W + 0.3, F + OVER), (W + 0.3, B - OVER))],
           [(share, y + 0.03) for share, y in MANSARD], TILES, (1,), UNDER, salt=5)

# The tower: square, its cornice arching over a clock on two sides and a louvred opening on the others.
T, TOP, HUB, M = 2.35, 12.1, 11.55, (F + B) / 2
square = [(-T, M + T), (T, M + T), (T, M - T), (-T, M - T)]
block(house, square, 7.2, TOP + 0.33, WALL, levels=(9.4,))
gate = house.node('gate')

base = TOP + 0.3
spire(house, (0, base, M), [(T + 0.44, 0.02, 0.0), (T + 0.4, 0.1, 0.14), (T - 0.1, 0.72, 0.5), (T - 0.12, 1.1, 1.1), (T - 0.45, 0.98, 1.85), (T - 1.0, 0.74, 2.4),
                            (0.92, 0.53, 2.95), (0.72, 0.42, 3.5), (0.92, 0.53, 3.7)], COPPER, 26)
house.lathe((0, base + 3.7, M), [(0.44, 0), (0.44, 1.35)], '#3d4a45', 8, phase=math.pi / 8)
for k in range(8):
    a = math.pi / 4 * k + math.pi / 8
    x, z = math.sin(a) * 0.66, M + math.cos(a) * 0.66
    house.bar((x, base + 3.72, z), (x, base + 5.05, z), (math.sin(a), 0, math.cos(a)), 0.24, 0.1, COPPER)
house.lathe((0, base + 4.95, M), [(0.86, 0.0), (0.9, 0.12), (0.52, 0.3), (0.62, 0.62), (0.54, 0.95), (0.18, 1.45), (0.06, 2.2)], COPPER, 8, 35, math.pi / 8)
house.lathe((0, base + 7.1, M), [(0.0, 0), (0.2, 0.18), (0.0, 0.38)], GOLD, 6)
house.box((-0.035, base + 7.3, M - 0.035), (0.035, base + 8.1, M + 0.035), GOLD, soft=True)
dome = house.node('dome')

# --- The hall across the courtyard, with the main door --------------------------------------------
H, Z = 3.1, -COURT + 0.2
face = Place((0, 0, Z), (1, 0, 0))
door = framed(arched(H, 0.0, 1.9, 2.3, steps=6), DOOR, band=(0.3, WHITE), frame=WHITE, deep=0.3, out=0.09, foot=False, arch=True)
block(house, [(-H, Z), (H, Z), (H, -REAR - 0.3), (-H, -REAR - 0.3)], 0, EAVE - 0.05, WALL, {0: [door]}, levels=(1.1, EAVE - 1.0))
# The two leaves of the door with their panels, and a light over them.
for side in (-1, 1):
    house.box((side * 0.48 - 0.32, 0.3, -0.31), (side * 0.48 + 0.32, 2.12, -0.26), toned(DOOR, 1.5), face)
house.plate(face, arched(0, 2.42, 1.6, 0.02, steps=4, rise=0.66), -0.31, -0.24, PANES[1])
house.box((-0.03, 0.05, -0.31), (0.03, 3.1, -0.22), WHITE, face, soft=True)
house.box((-0.95, 2.28, -0.31), (0.95, 2.42, -0.2), WHITE, face)
for side in (-1, 1):
    house.box((side * 2.5 - 0.35, 0.5, -0.02), (side * 2.5 + 0.35, EAVE - 0.3, 0.09), WHITE, face)
    house.box((side * 2.5 - 0.42, -0.6, -0.04), (side * 2.5 + 0.42, 0.52, 0.16), STONE, face)
house.loft([[face(u, v, d) for d, v in COURSE] for u in (-H - 0.05, H + 0.05)], WHITE)
house.loft([[face(u, v, d) for d, v in CORNICE] for u in (-H - 0.1, H + 0.1)], WHITE)
behind = Place((0, 0, -REAR - 0.3), (-1, 0, 0))
for profile in (COURSE, CORNICE, PLINTH):
    house.loft([[behind(u, v, d) for d, v in profile] for u in (-H - 0.05, H + 0.05)], STONE if profile is PLINTH else WHITE)
house.box((-1.7, -0.5, 0.0), (1.7, 0.02, 1.0), STONE, face)
house.box((-1.4, -0.3, -0.03), (1.4, 0.16, 0.6), STONE, face)
curve = arched(0, 6.96, 6.2, 0.3, rise=1.5, steps=6)
house.plate(face, curve, -0.6, 0.02, WHITE)
house.plate(face, arched(0, 7.0, 5.4, 0.2, rise=1.3, steps=6), 0.0, 0.05, WALL)
disc(house, face.moved(v=7.8), 0.46, 0.03, 0.11, WHITE, 10)
disc(house, face.moved(v=7.8), 0.33, 0.05, 0.125, PANES[2], 10)
sweep_roof(house, [((-H - 0.3, -REAR - 0.3 - OVER), (-H - 0.3, Z + 0.1)), ((H + 0.3, -REAR - 0.3 - OVER), (H + 0.3, Z + 0.1))],
           [(share, y + 0.04 + (y - 6.98) * 0.12) for share, y in MANSARD], TILES, (1,), UNDER, salt=9)
hall = house.node('hall')

# --- What is set in rows ---------------------------------------------------------------------------
here = Place((0, 0, 0), (1, 0, 0))
nodes = [half, gate, dome, hall]
# A band round the arch with its keystone, pilasters either side, and a moulding between the storeys.
band = [(u * 1.13, v if k < 2 else (v - (CROWN - GATE)) * 1.13 + (CROWN - GATE)) for k, (u, v) in enumerate(way)]
house.plate(here, [(GATE + 0.4, 0)] + [(u, v) for u, v in band[2:]] + [(-GATE - 0.4, 0), (-GATE - 0.002, 0)] + way[2:][::-1] + [(GATE + 0.002, 0)], -0.03, 0.07, WHITE)
house.plate(here, [(-0.22, CROWN - 0.06), (0.22, CROWN - 0.06), (0.3, 4.82), (-0.3, 4.82)], -0.02, 0.16, WHITE)
for side in (-1, 1):
    house.box((side * 4.25 - 0.35, 0.5, -0.02), (side * 4.25 + 0.35, EAVE - 0.3, 0.1), WHITE, here)
    house.box((side * 4.17 - 0.51, -0.6, -0.04), (side * 4.17 + 0.51, 0.52, 0.17), STONE, here, top=STONE)
house.loft([[here(u, v, d) for d, v in ((-0.02, 4.8), (0.12, 4.84), (0.2, 5.0), (-0.02, 5.04))] for u in (-W - 0.1, W + 0.1)], WHITE)
house.loft([[here(u, v, d) for d, v in CORNICE] for u in (-W - 0.12, W + 0.12)], WHITE)
# The gable over the middle, with a curved top and an oval light.
top = [(2.5, 7.0), (2.42, 7.7), (1.9, 7.98), (1.5, 8.62), (0.85, 9.02), (0, 9.16), (-0.85, 9.02), (-1.5, 8.62), (-1.9, 7.98), (-2.42, 7.7), (-2.5, 7.0)]
house.plate(here, [(u * 0.94, v - 0.08) for u, v in top], -0.42, 0.04, WALL)
house.plate(here, top, -0.44, -0.02, WHITE)
house.plate(here, [(u * 1.0, v) for u, v in top[:6]] + [(u * 0.9, v - 0.16) for u, v in top[:6]][::-1], -0.03, 0.12, WHITE)
house.plate(here, [(u * 0.9, v - 0.16) for u, v in top[5:]][::-1] + [(u * 1.0, v) for u, v in top[5:]], -0.03, 0.12, WHITE)
disc(house, here.moved(v=8.05), 0.5, 0.02, 0.1, WHITE, 8)
disc(house, here.moved(v=8.05), 0.36, 0.05, 0.115, PANES[2], 8)
nodes.append(house.node('portal'))

# One side of the tower: its corners, and the cornice that arches over a white ring for a clock or a louvred opening.
for side in (-1, 1):
    house.box((side * (T - 0.2) - 0.25, 7.4, -0.03), (side * (T - 0.2) + 0.25, TOP - 0.05, 0.06), WHITE, here)
disc(house, here.moved(v=HUB), 1.2, -0.3, 0.05, WHITE, 12)
arc = [math.radians(-62 + 124 * j / 6) for j in range(7)]
low = [(math.sin(a) * 1.12, HUB + math.cos(a) * 1.12) for a in arc]
high = [(math.sin(a) * 1.5, HUB + math.cos(a) * 1.5) for a in arc]
reach = T + 0.34
for side in (-1, 1):
    # Either half of the cornice: level from the corner, then up round the clock.
    inner, outer = (low[:4], high[:4]) if side < 0 else (low[3:][::-1], high[3:][::-1])
    ring = [(side * (reach - 0.01), TOP - 0.02), inner[0]] + inner[1:] + outer[::-1][:-1] + [(side * 1.42, TOP + 0.34), (side * (reach - 0.01), TOP + 0.34)]
    house.plate(here, ring if side < 0 else ring[::-1], -0.5, 0.34, WHITE)
nodes.append(house.node('side'))
clock(house, here.moved(v=HUB, d=0.05), 0.98, DIAL, GOLD, sides=12)
nodes.append(house.node('clock'))
house.plate(here, arched(0, HUB - 0.8, 1.0, 0.75, steps=4), 0.02, 0.08, WOOD)
for j in range(4):
    house.bar(here(-0.46, HUB - 0.6 + j * 0.3, 0.07), here(0.46, HUB - 0.6 + j * 0.3, 0.07), here.out, 0.16, 0.05, toned(WOOD, 1.3))
nodes.append(house.node('louvres'))
for name, glass in (('window', PANES[0]), ('window.c', DARK)):
    casement(house, here, rect(-0.5, 0, 0.5, 1.55), 0.17, WHITE, glass, SASH, (1, 0) if glass == DARK else (1, 1))
    nodes.append(house.node(name))
casement(house, here, arched(0, 0, 1.3, 1.25, rise=0.42, steps=4), 0.18, WHITE, PANES[1], SASH)
nodes.append(house.node('arched'))
w = 0.62
body = [(-w, -0.2), (w, -0.2), (w, 0.62), (w * 0.6, 1.02), (0, 1.16), (-w * 0.6, 1.02), (-w, 0.62)]
house.plate(here, body, -1.2, 0.0, TILES[0], face=WHITE)
disc(house, here.moved(v=0.46), 0.3, -0.01, 0.04, toned(WALL, 0.8), 8, face=PANES[2])
nodes.append(house.node('eye'))
stack(house, 0, 0, -1.4, 1.1, 0.8, 0.62, WHITE, STONE)
nodes.append(house.node('stack'))
house.lamp(here, 0, 0)
nodes.append(house.node('lamp'))
house.box((-0.25, 0.58, -0.03), (0.25, EAVE - 0.34, 0.06), WHITE)
nodes.append(house.node('lesene'))

for node in nodes[:4]:
    bake_shade([node], among=nodes[:4], reach=1.1, darkest=0.55)
for node in nodes[4:]:
    bake_shade([node], floor=False, reach=0.5, darkest=0.6)
for node in nodes[:4]:
    even_walls(node, WALL, [(0, 0.8), (1.1, 1), (EAVE - 1.0, 1), (EAVE - 0.05, 0.72)])

# --- From far away, each piece by itself (see "The far shape of a building" in the readme). What is narrower than a
# third of a metre is left out: the moulding between the storeys, the balls on the roofs, the steps of the tiles. --------
STEEP = [MANSARD[0], MANSARD[3], MANSARD[5]]
FOOT, HEAD = 0.56, EAVE - 0.4
plain = House()


def courses(outline, strips=(), bare=(), door=None):
    """Walls round `outline` as one solid, flush: the plinth, the wall with its white corners, `strips` of them
    (number of the wall, from where along it, to where), and the white cornice under the eaves. The walls `bare` have
    their plinth below the ground alone. With `door`, in the first wall, there is no plinth at all; it is
    rings of (its outline from the left foot over its head, colour), the largest first."""
    faces = []
    low = 0 if door else -0.6

    def face(place, points, tone):
        faces.append(([place(u, v) for u, v in points], tone))

    for i, (place, length) in enumerate(edges_of(outline)):
        foot = 0 if door or i in bare else FOOT
        if foot > low:
            face(place, [(0, low), (length, low), (length, foot), (0, foot)], STONE)
        face(place, [(0, HEAD), (length, HEAD), (length, EAVE), (0, EAVE)], WHITE)
        at = 0
        white = sorted((a % length if a < 0 else a, length if b is None else b) for k, a, b in strips if k == i)
        for a, b in white + [(length, length)]:
            hole = door[0][0] if door and i == 0 and at < door[0][0][0][0] < a else []
            if a > at:
                face(place, [(at, foot)] + hole + [(a, foot), (a, HEAD), (at, HEAD)], WALL)
            if b > a:
                face(place, [(a, foot), (b, foot), (b, HEAD), (a, HEAD)], WHITE)
            at = b
        for (ring, tone), inner in zip(door or [], [ring for ring, _ in door[1:]] + [[]] if door and i == 0 else []):
            face(place, ring[:1] + inner + ring[:0:-1], tone)
    faces.append(([Vector((x, low, z)) for x, z in outline], STONE))
    faces.append(([Vector((x, EAVE, z)) for x, z in outline], WALL))
    plain.solid(faces)


def far(name, **how):
    """Ends the far shape of the piece `name`, in the colours that piece shows."""
    seen_as([far_node(plain, 'far.' + name)], [node for node in nodes if node.name == name], **how)


courses(around, [(1, 0, None), (2, 0, 0.5), (2, -0.5, None), (3, 0, 0.5), (3, -0.5, None), (4, 0, None), (5, -0.5, None), (6, 0, 0.5)], bare=(7, 11))
sweep_roof(plain, [((4.2, o), (4.2, i)), ((o, o), (i, i)), ((o, -REAR - OVER), (i, -i)), ((2.8, -REAR - OVER), (2.8, -i))],
           STEEP, TILES[:1], (1, 1, 1), UNDER, step=0)
wide = ((OUTER + P - 10.2) / 2 + OVER) * math.sqrt(2)
plain.lathe(((10.2 + OUTER + P) / 2, 0, (10.2 + OUTER + P) / 2), [(wide * (1 - share), EAVE + (y - 6.98) * 1.22) for share, y in STEEP],
            TILES[0], 4, 20, math.pi / 4)
# Its two ends stand against the gate and the hall: what is seen of them under the ground is the plinth's stone.
far('half', hollow=0.95)

round_ = [(-GATE, SPRING), (-GATE * 0.77, SPRING + GATE * 0.68), (0, CROWN), (GATE * 0.77, SPRING + GATE * 0.68), (GATE, SPRING)]
plain.plate(front, [(-W, -0.6), (-GATE, -0.6)] + round_ + [(GATE, -0.6), (W, -0.6), (W, EAVE - 0.05), (-W, EAVE - 0.05)], B - F, 0, WALL)
sweep_roof(plain, [((-W - 0.3, F + OVER), (-W - 0.3, B - OVER)), ((W + 0.3, F + OVER), (W + 0.3, B - OVER))],
           [(share, y + 0.03) for share, y in STEEP], TILES[:1], (1,), UNDER, step=0)
plain.box((-T, 7.2, M - T), (T, TOP + 0.33, M + T), WALL)
far('gate')

spire(plain, (0, base, M), [(T + 0.44, 0.02, 0.0), (T - 0.1, 0.72, 0.5), (T - 0.12, 1.1, 1.1), (T - 1.0, 0.74, 2.4), (0.72, 0.42, 3.5), (0.92, 0.53, 3.72)], COPPER, 26)
plain.lathe((0, base + 3.7, M), [(0.68, 0), (0.68, 1.3)], COPPER, 6)
plain.lathe((0, base + 4.95, M), [(0.86, 0.0), (0.6, 0.9), (0.06, 2.5)], COPPER, 6, 35)
far('dome')

# The outline of the door with its band, and without it, from the left foot over its head to the right one.
doorway = [foot[:1] + foot[:1:-1] + foot[1:2] for foot in (arched(H, 0, 2.5, 2.3, steps=4), arched(H, 0, 1.9, 2.3, steps=4))]
courses([(-H, Z), (H, Z), (H, -REAR - 0.3), (-H, -REAR - 0.3)], [(0, 0.25, 0.95), (0, -0.95, 2 * H - 0.25)],
        door=list(zip(doorway, (WHITE, DOOR))))
plain.plate(face, arched(0, 6.96, 6.2, 0.3, rise=1.5, steps=4), -0.6, 0.02, WHITE)
plain.plate(face, arched(0, 7.0, 5.4, 0.2, rise=1.3, steps=4), 0.0, 0.05, WALL)
plain.box((-1.7, -0.5, -0.03), (1.7, 0.14, 0.95), STONE, face)
plain.box((-H - 0.05, -0.6, -0.03), (H + 0.05, FOOT, 0.07), STONE, behind)
for side in (-1, 1):
    plain.box((side * 2.5 - 0.42, -0.6, -0.04), (side * 2.5 + 0.42, 0.52, 0.16), STONE, face)
sweep_roof(plain, [((-H - 0.3, -REAR - 0.3 - OVER), (-H - 0.3, Z + 0.1)), ((H + 0.3, -REAR - 0.3 - OVER), (H + 0.3, Z + 0.1))],
           [(share, y + 0.04 + (y - 6.98) * 0.12) for share, y in STEEP[:1] + MANSARD[1:4:2] + MANSARD[4:]], TILES[:1], (1,), UNDER, step=0)
far('hall')

# The gate's face: the band round the arch, the pilasters on their feet, the cornice and the gable.
wide = [(u * 1.13, (v - SPRING) * 1.13 + SPRING) for u, v in round_]
plain.plate(here, [(GATE + 0.4, 0)] + wide[::-1] + [(-GATE - 0.4, 0), (-GATE, 0)] + round_ + [(GATE, 0)], -0.03, 0.07, WHITE)
for side in (-1, 1):
    plain.box((side * 4.25 - 0.35, 0.5, -0.02), (side * 4.25 + 0.35, HEAD, 0.1), WHITE, here)
    plain.box((side * 4.17 - 0.51, -0.6, -0.04), (side * 4.17 + 0.51, 0.52, 0.17), STONE, here)
plain.loft([[here(u, v, d) for d, v in ((-0.02, HEAD), (OVER - 0.06, EAVE), (-0.02, EAVE))] for u in (-W - 0.12, W + 0.12)], WHITE)
crown = [(-2.5, EAVE), (2.5, EAVE), (2.4, 7.75), (1.1, 8.95), (0, 9.16), (-1.1, 8.95), (-2.4, 7.75)]
plain.loft([[here(u, v, d) for d, v in ((-0.02, 4.78), (0.2, 5.0), (-0.02, 5.04))] for u in (-W - 0.1, W + 0.1)], WHITE)
plain.plate(here, crown, -0.44, 0.06, WHITE)
plain.plate(here, [(u * 0.88, EAVE + (v - EAVE) * 0.9) for u, v in crown], 0.0, 0.1, WALL)
far('portal')

for side in (-1, 1):
    plain.box((side * (T - 0.2) - 0.25, 7.4, -0.03), (side * (T - 0.2) + 0.25, TOP, 0.06), WHITE, here)
disc(plain, here.moved(v=HUB), 1.2, -0.3, 0.05, WHITE, 8)
plain.plate(here, [(-reach, TOP), (-1.0, TOP), (0, HUB + 1.12), (1.0, TOP), (reach, TOP), (reach, TOP + 0.34), (1.4, TOP + 0.34), (0.75, HUB + 1.34),
                   (0, HUB + 1.5), (-0.75, HUB + 1.34), (-1.4, TOP + 0.34), (-reach, TOP + 0.34)], -0.5, 0.34, WHITE)
far('side')
disc(plain, here.moved(v=HUB, d=0.05), 0.98, -0.02, 0.06, DIAL, 8)
far('clock')
plain.plate(here, [(-0.5, HUB - 0.8), (0.5, HUB - 0.8), (0.5, HUB + 0.1), (0, HUB + 0.45), (-0.5, HUB + 0.1)], 0.02, 0.1, WOOD)
far('louvres')
for name in ('window', 'window.c'):
    plain.box((-0.67, -0.22, -0.012), (0.67, 1.72, 0.06), WHITE, here)
    far(name)
plain.plate(here, [(-0.83, -0.23), (0.83, -0.23), (0.83, 1.4), (0.42, 1.78), (-0.42, 1.78), (-0.83, 1.4)], -0.012, 0.06, WHITE)
far('arched')
plain.plate(here, [(-w, -0.2), (w, -0.2), (w, 0.66), (0, 1.16), (-w, 0.66)], -1.2, 0.0, TILES[0], face=WHITE)
far('eye')
plain.box((-0.45, -1.4, -0.36), (0.45, 1.1, 0.36), WHITE)
plain.box((-0.24, 0.9, -0.19), (0.24, 1.12, 0.19), '#2b2724')
far('stack')
export('machine', __file__)
