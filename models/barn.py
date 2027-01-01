# The farm's barn: a tall red one with white boards round everything, on a stone footing. Its big doors
# hang from a rail and slide, each braced with a cross; over them is the hatch of the hayloft, under a
# peak of the roof drawn out to shelter the hoist. The roof is sheet metal with standing seams, and a white
# louvred cupola in the middle of the ridge lets the hay breathe.
#
# Its places are those of the barn in src/world/landmarks/farm.js, about its middle (see kit/house).
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector

from kit import export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, House, Opening, even_walls, rect, toned, walls, window
from kit.works.base import bake_shade

WIDTH, DEPTH, BASE, EAVE, RIDGE = 9.0, 12.0, 0.5, 4.6, 8.3
RED, WHITE, LEAF = '#b0503a', '#eee7d3', '#9b4533'
BATTEN = toned(RED, 0.92)
METAL = ['#7d7e7a', '#838480', '#777873']
IRON = '#3a3632'

start()
house = House()

# The windows: two, one over the other, in each side's bays, and the hatch in both gables.
FRAMED = dict(frame=WHITE, border=0.05, casing=(0.13, WHITE), out=0.055, deep=0.09, bars=(1, 1), plain=True)
holes, finish = {'left': [], 'right': [], 'front': [], 'back': []}, []
on = walls(WIDTH, DEPTH)
for name in ('left', 'right'):
    for z in (-3.6, 0, 3.6):
        lit = PANES[1] if name == 'left' and z == 0 else DARK
        hole, done = window(on[name], z, 2.7, 0.95, 0.95, lit, **FRAMED)
        holes[name].append(hole)
        finish.append(done)
for name in ('front', 'back'):
    holes[name].append(Opening(rect(-0.75, 5.0, 0.75, 6.5), [
        (0.18, 0, WHITE), (0.18, 0.055, WHITE), (0, 0.055, WHITE), (0, -0.03, LEAF)], LEAF))
house.gabled(WIDTH, DEPTH, BASE, EAVE, RIDGE, RED, holes, levels=(1.2, EAVE - 0.7))
for done in finish:
    done(house)


def slope(u):
    return RIDGE - 0.02 - u / (WIDTH / 2) * (RIDGE - EAVE)


for name, place in on.items():
    if name in ('front', 'back'):
        # Nothing behind the big doors is seen.
        doors = Opening(rect(-2.25, BASE, 2.25, 3.95), [(0, 0, RED)], RED)
        house.boarded(place, WIDTH / 2 - 0.2, BASE, slope, holes[name] + [doors], BATTEN, 0.75, 0.1)
        house.bar(place(-0.72, 5.03, -0.03), place(-0.02, 6.47, -0.03), place.out, 0.16, 0.035, WHITE)
        house.bar(place(0.72, 5.03, -0.03), place(0.02, 6.47, -0.03), place.out, 0.16, 0.035, WHITE)
        house.bar(place(0, 5.0, -0.03), place(0, 6.5, -0.03), place.out, 0.05, 0.012, toned(LEAF, 0.6))
    else:
        house.boarded(place, DEPTH / 2 - 0.2, BASE, lambda u: EAVE - 0.02, holes[name], BATTEN, 0.75, 0.1)
        for z in (-3.6, 0, 3.6):
            house.sill(place, z - 0.75, z + 0.75, 2.07, 0.12, WHITE)

# The sliding doors, on a rail under a white board.
for name, rows in (('front', ((0.36, 1.86), (2.06, 3.52))), ('back', ((0.36, 3.52),))):
    for side in (-1, 1):
        u0, u1 = sorted((side * 0.02, side * 2.12))
        leaf = on[name].moved(d=0.13)
        panels = [Opening(rect(u0 + 0.2, a, u1 - 0.2, b), [(0, 0, WHITE), (0, -0.04, LEAF)], LEAF) for a, b in rows]
        house.slab_wall(leaf, [(0.16, u0, u1), (3.72, u0, u1)], panels, WHITE, 0.1)
        for a, b in rows:
            for low, high in ((a, b), (b, a)):
                house.bar(leaf(u0 + 0.2, low, -0.04), leaf(u1 - 0.2, high, -0.04), leaf.out, 0.17, 0.036, WHITE)
    house.box((-2.5, 3.72, 0), (2.5, 3.98, 0.2), WHITE, on[name], bevel=0.04)
    house.box((-0.17, 1.9, 0.12), (-0.1, 2.25, 0.18), IRON, on[name], soft=True)

# White boards up the corners, over the stone the walls stand on.
house.box((-WIDTH / 2 - 0.1, 0, -DEPTH / 2 - 0.1), (WIDTH / 2 + 0.1, BASE + 0.03, DEPTH / 2 + 0.1), '#98948a', bevel=0.06, top='#a5a196')
for sx in (-1, 1):
    for sz in (-1, 1):
        xs = sorted((sx * (WIDTH / 2 + 0.05), sx * (WIDTH / 2 - 0.2)))
        zs = sorted((sz * (DEPTH / 2 + 0.05), sz * (DEPTH / 2 - 0.2)))
        house.box((xs[0], BASE + 0.02, zs[0]), (xs[1], EAVE - 0.02, zs[1]), WHITE)

# The roof: sheets with a seam standing up where each two meet.
roof = house.gable_roof(WIDTH, DEPTH, EAVE, RIDGE, METAL, 2, over=0.45, ends=0.5, pieces=4, thick=0.09, step=0.02,
                        under='#6d5a48', edge=WHITE)
seams = 16
for down in roof['down']:
    out = roof['along'].cross(down)
    out = out if out.y > 0 else -out
    for k in range(1, seams):
        at = roof['start'] + roof['along'] * (roof['length'] * k / seams) + out * 0.095
        house.bar(at + down * 0.2, at + down * (roof['reach'] - 0.01) + out * 0.012, out, 0.07, 0.05, METAL[1])
house.barge(roof, WHITE, high=0.27, thick=0.06, up=0.05)
house.ridge_cap(roof, METAL[2], wide=0.3, thick=0.06, more=0.09)

# The peak over the hoist: each slope drawn out to a point at the ridge. And the hoist's beam under it.
tip = roof['end'] + Vector((0, 0.03, 0.05))
for down in roof['down']:
    out = roof['along'].cross(down)
    out = out if out.y > 0 else -out
    corners = [tip - roof['along'] * 0.1, tip + roof['along'] * 1.15, tip - roof['along'] * 0.1 + down * 1.9]
    house.loft([[at + out * by for at in corners] for by in (0.0, 0.13)], METAL[1], ends=METAL[1])
house.box((-0.09, 7.42, DEPTH / 2 - 0.2), (0.09, 7.66, DEPTH / 2 + 1.35), '#5d4a39')
house.box((-0.05, 7.05, DEPTH / 2 + 1.1), (0.05, 7.44, DEPTH / 2 + 1.24), IRON, soft=True)

# The cupola: a white box astride the ridge, louvred on its four sides, under a metal hat.
C, LOW, HIGH = 0.62, 7.7, 9.55
house.box((-C - 0.08, LOW, -C - 0.08), (C + 0.08, 8.72, C + 0.08), WHITE, bevel=0.06)
for place in walls(C * 2, C * 2).values():
    louvre = Opening(rect(-C + 0.16, 8.88, C - 0.16, 9.4), [(0, 0, WHITE), (0, -0.08, '#4a443c')], '#4a443c')
    house.slab_wall(place, [(8.7, -C, C), (HIGH, -C, C)], [louvre], WHITE, 0.3)
    for v in (9.05, 9.23):
        house.bar(place(-C + 0.16, v, -0.08), place(C - 0.16, v, -0.08), place.out, 0.11, 0.07, '#ddd6c2')
house.lathe((0, HIGH, 0), [(1.16, -0.06, METAL[2]), (1.2, 0.02), (0.66, 0.36, METAL[1]), (0.0, 0.95)], METAL[1], 4, crease=10, phase=0.785398)

body = house.node('body')
bake_shade([body], reach=1.2, darkest=0.55)
even_walls(body, RED, [(BASE, 0.78), (1.2, 1), (EAVE - 0.7, 1), (EAVE, 0.66)])


# --- From far off: the walls with their doors, hatches and white corners flush in them, the roof as one shape, the cupola -----
def flush(u0, v0, u1, v1, colour):
    return Opening(rect(u0, v0, u1, v1), [(0, 0, colour)], colour)


simple = House()
inset = WIDTH / 2 - 0.03
plain = {'left': [], 'right': []}
for name in ('front', 'back'):
    panels = [flush(u0, a, u1, b, LEAF) for a, b in ((BASE + 0.07, 1.86), (2.06, 3.52)) for u0, u1 in ((-1.94, -0.2), (0.2, 1.94))]
    plain[name] = [Opening(rect(-2.3, BASE + 0.05, 2.3, 3.95), [(0, 0, WHITE)], (WHITE, panels, ())), flush(-0.8, 4.95, 0.8, 6.55, LEAF)]
simple.gabled(WIDTH + 0.1, DEPTH + 0.1, BASE - 0.02, EAVE, RIDGE - 0.02, RED, plain, levels=(1.2, EAVE - 0.7))
simple.box((-WIDTH / 2 - 0.1, 0, -DEPTH / 2 - 0.1), (WIDTH / 2 + 0.1, BASE + 0.03, DEPTH / 2 + 0.1), '#98948a')
fall = (RIDGE - EAVE) / (WIDTH / 2)
half = WIDTH / 2 + 0.45
line = [(-half, EAVE - 0.45 * fall), (0, RIDGE), (half, EAVE - 0.45 * fall)]
ring = line + [(u, v + 0.2) for u, v in line[::-1]]
edges = ['#6d5a48', '#6d5a48', WHITE, METAL[1], METAL[1], WHITE]
simple.loft([[Vector((u, v, z)) for u, v in ring] for z in (-DEPTH / 2 - 0.55, DEPTH / 2 + 0.55)], edges, ends=WHITE)
for down in roof['down']:
    corners = [tip - roof['along'] * 0.1, tip + roof['along'] * 1.15, tip - roof['along'] * 0.1 + down * 1.9]
    simple.loft([[at + Vector((0, by, 0)) for at in corners] for by in (0.0, 0.17)], METAL[1])
simple.box((-C - 0.05, LOW, -C - 0.05), (C + 0.05, 8.75, C + 0.05), WHITE)
simple.box((-C, 8.74, -C), (C, HIGH, C), WHITE)
for a, b in ((C + 0.02, C - 0.16), (C - 0.16, C + 0.02)):
    simple.box((-a, 8.88, -b), (a, 9.4, b), '#4a443c')
simple.lathe((0, HIGH, 0), [(1.18, -0.06), (0.66, 0.36), (0.0, 0.95)], METAL[1], 4, crease=10, phase=0.785398)
seen_as([far_node(simple, 'far')], [body])
export('prop', __file__)
