# The shipyard's workshops: an old store on Reiherdamm in Hamburg-Steinwerder, across the river from the town and among its
# yards: a frame of riveted steel filled in with red brick, with a band of window under the eaves from end to end and gates of
# ribbed sheet as wide as the frame's bays. Photograph (Wikimedia Commons, kept while it was drawn in .probe/refs/halls):
# "reiherdamm" (its gable and its long side, from the corner).
#
# What was taken from it, in metres, the courses of brick giving the measure:
#   the frame   posts of steel, once white and now rusty, a bay of six metres apart, standing a little out of the brick; a
#               rail under the window band; slanting braces in some bays
#   the band    as high as a man, right under the eaves, of upright panes of blue glass in thin bars
#   the gates   grey ribbed sheets that fill a bay from the ground up to two thirds of the wall
#   the gable   a very low one with its corners cut, a truss of white steel before the brick at its top, and in the middle
#               three tall strips of the same glass side by side
#   the roof    thin, dark, going a hand over the walls, zinc pipes down the corners
#   also        a ladder in a cage up the gable, a grille in the brick near the ground
# What is not that store's: it is told at 24 m across; the long ventilator along the ridge, as on the yards' other halls; the
# gate for a hull's pieces in one gable.
#
# A kit: a hall is laid out in bays of 6 m and may be two spans wide, which then share the gutter between them.
#   bay       a bay of a long wall, its middle at 0, its face at z = 0
#   gatebay   the same with a gateway; `leaf` is its gate, white: the game paints it
#   gable     the whole gable of a span, its middle at 0
#   roof      a bay of roof over a span, with its length of the ventilator
#
# X to the right, Y up, Z out of the wall (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import DARK, LAMP, PANES, Opening, Place, rect, toned  # noqa: E402
from kit.quays import IRON, Kit, bricks  # noqa: E402

BAY, SPAN, EAVE, RIDGE = 6.0, 24.0, 10.4, 13.3
HALF = SPAN / 2
STEEP = (RIDGE - EAVE) / HALF
OVER = 0.3
BRICK, TONES, DARKER = '#864a3a', ['#773f32', '#965948', '#80513f', '#8f4c3b'], '#6d3c30'
STEEL, PALE, RUST = '#8d8379', '#c3beb2', '#7a5646'
BASE, FELT, ZINC, FRAME = '#918d84', ['#4d5153', '#525658', '#494c4e'], '#949b9d', '#5b6468'
WHITE, RIB, BACKING = '#ffffff', '#ededed', '#35312f'
BAND = (EAVE - 2.35, EAVE - 0.35)
GATE = (-BAY / 2 + 0.16, 0.02, BAY / 2 - 0.16, 6.3)

wall = Place((0, 0, 0), (1, 0, 0))


def glazed(house, u0, v0, u1, v1, glass, upright, level=0):
    """A band of glass in thin bars, in a frame: a hole of its own in the wall, to be given to slab_wall, and its bars."""
    hole = Opening(rect(u0, v0, u1, v1), [(0.06, 0.0, FRAME), (0.06, 0.03, FRAME), (0.0, 0.03, FRAME), (0.0, -0.05, FRAME)], glass)

    def finish():
        house.bars(wall, u0, v0, u1, v1, (upright, level), -0.05, FRAME, wide=0.06, thick=0.06)
    hole.box = (u0 - 0.1, v0 - 0.1, u1 + 0.1, v1 + 0.1)
    return hole, finish


def post(house, u, top, tone=STEEL, half=False):
    """A post of the frame: a flange before the brick, with plates riveted over it where the rails come in."""
    a, b = (u - 0.13, u + 0.13) if not half else sorted((u, u - math.copysign(0.13, u)))
    house.box((a, 0.3, -0.05), (b, top, 0.13), tone, wall)
    for v in (BAND[0] - 0.35, 6.45):
        house.box((a - 0.0, v - 0.16, 0.0), (b + 0.0, v + 0.16, 0.16), RUST, wall)


def side(house, gate):
    glass = PANES[3] if not gate else DARK
    band, bars = glazed(house, -BAY / 2 + 0.24, BAND[0], BAY / 2 - 0.24, BAND[1], glass, 8)
    holes = [band]
    if gate:
        way = Opening(rect(*GATE), [(0.0, 0.0, STEEL), (0.0, -0.25, STEEL)], BACKING, foot=False)
        way.box = (GATE[0], GATE[1], GATE[2], GATE[3] + 0.4)
        holes.append(way)
    house.slab_wall(wall, [(-0.3, -BAY / 2, BAY / 2), (EAVE, -BAY / 2, BAY / 2)], holes, BRICK, 0.34, (2.0,))
    bars()
    bricks(house, wall, 22 if not gate else 4, (-BAY / 2 + 0.2, 0.5, BAY / 2 - 0.2, EAVE - 0.1), [hole.box for hole in holes], TONES, salt=gate + 5)
    for s in (-1, 1):
        post(house, s * BAY / 2, EAVE - 0.05, half=True)
    house.box((-BAY / 2, BAND[0] - 0.42, -0.05), (BAY / 2, BAND[0] - 0.24, 0.1), STEEL, wall)
    house.box((-BAY / 2, EAVE - 0.3, -0.05), (BAY / 2, EAVE + 0.04, 0.12), FELT[0], wall)
    if gate:
        house.box((-BAY / 2, GATE[3], -0.05), (BAY / 2, GATE[3] + 0.26, 0.2), STEEL, wall)
        for s in (-1, 1):
            house.lathe(wall(s * (BAY / 2 - 0.1), 0, 0.42), [(0.16, -0.2), (0.16, 0.9), (0.11, 1.03), (0.0, 1.05)], '#c9a23a', sides=7)
    else:
        house.box((-BAY / 2, -0.29, -0.2), (BAY / 2, 0.45, 0.07), BASE, wall)
        # A slanting brace of flat iron on the brick, and the grille.
        house.bar(wall(-BAY / 2 + 0.1, 5.1, 0.0), wall(-BAY / 2 + 2.3, BAND[0] - 0.4, 0.0), wall.out, 0.12, 0.05, RUST)
        house.box((1.35, 1.0, -0.02), (2.25, 1.6, 0.05), '#4a4441', wall)
        for v in (1.12, 1.26, 1.4, 1.52):
            house.bar(wall(1.38, v, 0.05), wall(2.22, v, 0.05), wall.out, 0.06, 0.03, RUST)


def side_far(house, gate):
    house.box((-BAY / 2, -0.3, -0.34), (BAY / 2, EAVE, 0.02), BRICK)
    house.box((-BAY / 2, EAVE - 0.3, -0.05), (BAY / 2, EAVE + 0.04, 0.12), FELT[0])
    house.box((-BAY / 2, BAND[0] - 0.42, -0.05), (BAY / 2, BAND[0] - 0.06, 0.06), STEEL)
    if gate:
        house.box((GATE[0], GATE[1], -0.1), (GATE[2], GATE[3], 0.05), BACKING)
        house.box((-BAY / 2, GATE[3], -0.05), (BAY / 2, GATE[3] + 0.26, 0.2), STEEL)
        for s in (-1, 1):
            x = s * (BAY / 2 - 0.1)
            house.box((x - 0.14, -0.2, 0.28), (x + 0.14, 1.0, 0.56), '#c9a23a')
    else:
        house.box((-BAY / 2, -0.29, -0.2), (BAY / 2, 0.45, 0.06), BASE)
    for s in (-1, 1):
        a, b = sorted((s * BAY / 2, s * (BAY / 2 - 0.13)))
        house.box((a, -0.27, -0.05), (b, EAVE - 0.05, 0.13), STEEL)


def leaf(house, fine=True):
    """The gate: two leaves of ribbed sheet that run on a rail before the frame."""
    u0, v0, u1, v1 = GATE
    if not fine:
        house.box((u0, v0, 0.14), (u1, v1, 0.25), WHITE, wall)
        house.box((0.6, 0.12, 0.15), (1.55, 2.25, 0.285), RIB, wall)
        return
    for a, b in ((u0, -0.02), (0.02, u1)):
        steps = 10
        ring = []
        for k in range(steps):
            p, q = a + (b - a) * k / steps, a + (b - a) * (k + 1) / steps
            ring += [(p, 0.2), (p + (q - p) * 0.55, 0.2), (p + (q - p) * 0.65, 0.255), (p + (q - p) * 0.9, 0.255)]
        ring += [(b, 0.2), (b, 0.14), (a, 0.14)]
        house.loft([[wall(u, v, d) for u, d in ring] for v in (v0, v1)], WHITE)
        for v in (v0 + 0.14, v1 - 0.14):
            house.box((a, v - 0.13, 0.15), (b, v + 0.13, 0.275), RIB, wall, soft=True)
    # A wicket door in one of them.
    house.box((0.6, 0.12, 0.15), (1.55, 2.25, 0.285), RIB, wall)
    house.box((1.35, 1.1, 0.2), (1.45, 1.3, 0.33), '#5a5a5a', wall, soft=True)


def topline(u):
    return RIDGE - 0.06 - STEEP * abs(u)


STRIPS = (-3.05, 0.0, 3.05)


def gable(house):
    strips = [glazed(house, u - 1.25, 3.4, u + 1.25, 10.3, PANES[0] if k == 1 else DARK, 2, 3) for k, u in enumerate(STRIPS)]
    door = Opening(rect(5.2, 0.05, 6.3, 2.3), [(0.1, 0.0, STEEL), (0.1, 0.05, STEEL), (0.0, 0.05, STEEL), (0.0, -0.1, STEEL)], '#3f5e70', foot=False)
    door.box = (5.0, 0, 6.5, 2.6)
    holes = [hole for hole, _ in strips] + [door]
    house.slab_wall(wall, [(-0.3, -HALF, HALF), (EAVE - 0.06, -HALF, HALF), (topline(0), 0, 0)], holes, BRICK, 0.34, (2.0,))
    for _, finish in strips:
        finish()
    bricks(house, wall, 60, (-HALF + 0.2, 0.6, HALF - 0.2, lambda u: topline(u) - 1.0), [hole.box for hole in holes], TONES, salt=9)
    for a, b in ((-HALF - 0.03, 5.05), (6.45, HALF + 0.03)):
        house.box((a, -0.29, -0.2), (b, 0.45, 0.07), BASE, wall)
    # The frame: posts to the roof, a rail, the truss's chord and its struts.
    for u in (-HALF + 0.13, -8.4, -4.75, 4.75, 8.4, HALF - 0.13):
        post(house, u, topline(u) - 0.1, PALE if abs(u) < HALF - 1 else STEEL)
    house.box((-HALF, 2.85, -0.05), (HALF, 3.1, 0.11), STEEL, wall)
    for a, b in ((-HALF, -4.5), (4.5, HALF)):
        house.box((a, EAVE - 1.5, -0.05), (b, EAVE - 1.3, 0.11), PALE, wall)
    for s in (-1, 1):
        for (a, b), (c, d) in (((s * 11.7, EAVE - 1.4), (s * 8.4, topline(8.4) - 0.2)), ((s * 8.4, EAVE - 1.4), (s * 4.75, topline(4.75) - 0.2)), ((s * 4.75, 10.6), (0, topline(0) - 0.45))):
            house.beam(wall(a, b, 0.06), wall(c, d, 0.06), 0.1, 0.14, PALE)
        house.beam(wall(s * (HALF + 0.05), topline(HALF) - 0.16, 0.05), wall(0, topline(0) - 0.16, 0.05), 0.16, 0.26, PALE)
        # A zinc pipe at the corner.
        u = s * (HALF - 0.5)
        house.pipe([wall(u, EAVE - 0.3, 0.17), wall(u, 0.35, 0.17), wall(u, 0.12, 0.32)], 0.08, ZINC, sides=5)
    # The ladder in its cage.
    for u in (-6.75, -6.25):
        house.box((u - 0.03, 2.2, 0.2), (u + 0.03, 12.1, 0.26), ZINC, wall, soft=True)
    for k in range(20):
        v = 2.4 + k * 0.48
        house.box((-6.72, v - 0.02, 0.215), (-6.28, v + 0.02, 0.245), ZINC, wall, soft=True)
    for v in (4.6, 6.9, 9.2, 11.4):
        points = [wall(-6.5 + 0.36 * math.cos(t), v, 0.24 + 0.62 * math.sin(t)) for t in (0, math.pi * 0.25, math.pi * 0.5, math.pi * 0.75, math.pi)]
        house.pipe(points, 0.025, ZINC, sides=3)
    for u, d in ((-6.5, 0.86), (-6.76, 0.68), (-6.24, 0.68)):
        house.box((u - 0.02, 4.6, d - 0.02), (u + 0.02, 11.42, d + 0.02), ZINC, wall, soft=True)
    # The lamp over the door.
    house.beam(wall(5.75, 3.55, 0.0), wall(5.75, 3.62, 0.75), 0.06, 0.06, IRON)
    house.loft([[wall(5.75 + a * r, v, 0.75 + b * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for v, r in ((3.42, 0.25), (3.6, 0.1))], IRON)
    house.loft([[wall(5.75 + a * r, v, 0.75 + b * r) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for v, r in ((3.3, 0.14), (3.43, 0.2))], LAMP, ends=IRON)


def gable_far(house):
    house.plate(wall, [(-HALF, -0.3), (HALF, -0.3), (HALF, topline(HALF)), (0, topline(0)), (-HALF, topline(HALF))], -0.34, 0.02, BRICK)
    for a, b in ((-HALF - 0.03, 5.05), (6.45, HALF + 0.03)):
        house.box((a, -0.29, -0.2), (b, 0.45, 0.07), BASE, wall)
    for u in (-HALF + 0.13, -8.4, -4.75, 4.75, 8.4, HALF - 0.13):
        house.box((u - 0.13, 0.3, -0.05), (u + 0.13, topline(u) - 0.1, 0.13), PALE if abs(u) < HALF - 1 else STEEL, wall)
    house.box((-HALF, 2.85, -0.05), (HALF, 3.1, 0.11), STEEL, wall)
    for a, b in ((-HALF, -4.5), (4.5, HALF)):
        house.box((a, EAVE - 1.5, -0.05), (b, EAVE - 1.3, 0.11), PALE, wall)
    for s in (-1, 1):
        house.beam(wall(s * (HALF + 0.05), topline(HALF) - 0.16, 0.05), wall(0, topline(0) - 0.16, 0.05), 0.16, 0.26, PALE)
    house.box((5.1, 0.05, -0.05), (6.4, 2.4, 0.06), '#3f5e70', wall)
    house.box((-6.8, 4.6, 0.18), (-6.2, 11.6, 0.82), '#837f78', wall)


def roof(house, fine=True):
    reach = math.hypot(HALF + OVER, STEEP * (HALF + OVER))
    for s in (-1, 1):
        down = Vector((s * HALF, EAVE - RIDGE, 0)).normalized()
        out = Vector((s * (RIDGE - EAVE), HALF, 0)).normalized()
        house.slope((0, RIDGE, -BAY / 2), (0, 0, 1), down, BAY, reach, FELT if fine else [FELT[0]], 3 if fine else 1, pieces=2 if fine else 1, thick=0.13, step=0.03 if fine else 0.0,
                    under='#655e55', salt=s)
        if fine:
            for z in (-2.0, 0.0, 2.0):
                top = Vector((0, RIDGE, z)) + out * 0.14
                house.bar(top + down * 1.3, top + down * (reach - 0.1), out, 0.14, 0.07, FELT[2])
            x = s * (HALF + OVER + 0.08)
            house.gutter((x, EAVE - STEEP * OVER + 0.04, -BAY / 2), (x, EAVE - STEEP * OVER + 0.04, BAY / 2), (s, 0, 0), ZINC, 0.12)
    # The ventilator along the ridge: louvred sides under a little roof of its own.
    base, top = RIDGE - 0.1, RIDGE + 1.05
    house.box((-0.95, base, -BAY / 2), (0.95, top, BAY / 2), '#6d7375')
    if fine:
        for s in (-1, 1):
            for v in (RIDGE + 0.3, RIDGE + 0.55, RIDGE + 0.8):
                house.beam((s * 0.98, v, -BAY / 2), (s * 0.98, v, BAY / 2), 0.1, 0.07, ZINC)
    house.loft([[Vector((x, y, z)) for x, y in ((-1.25, top - 0.02), (1.25, top - 0.02), (1.25, top + 0.08), (0.0, top + 0.4), (-1.25, top + 0.08))] for z in (-BAY / 2, BAY / 2)], FELT[1])


start()
kit = Kit()
LOW = (0.2, 2.2, 0.16)
kit.piece('bay', lambda h: side(h, 0), lambda h: side_far(h, 0), -34, low=LOW)
kit.piece('gatebay', lambda h: side(h, 1), lambda h: side_far(h, 1), -26, low=LOW)
kit.piece('leaf', leaf, lambda h: leaf(h, False), -18, True, low=(0.0, 1.5, 0.15))
kit.piece('gable', gable, gable_far, 0, low=LOW)
kit.piece('roof', roof, lambda h: roof(h, False), 30)
kit.shaded()
export('landmark', __file__)
