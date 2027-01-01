# The dam keeper's house at the end of the gorge's dam: a ground floor of broken stone with pale blocks at its
# corners and its windows in red brick, and under a steep half-hipped roof of brown-red tiles a gable of brick in
# ox-blood timber, before which an arch of timber with yellow boards in its corners carries the edge of the roof.
#
# Traced from the keeper's house (domek hrázného) at the dam of Les Království on the Elbe, of 1920, without its tower:
#   https://commons.wikimedia.org/wiki/File:Les_Kralovstvi_domek_hrazneho_detail.JPG  (the gable with its arch, from below)
#   https://commons.wikimedia.org/wiki/File:Přehrada_Les_Království_-_domek_hrázného_-_panoramio.jpg  (the house from the road: its gable, a long side and the roof)
# What the photographs give, taking the window in the gable as 1.9 m tall:
#   - the stone is irregular, grey to straw, in raised joints, as high as the door and half as high again; squared
#     pale blocks up the corners; a course of brick and a row of dark blocks under the timber on top of it
#   - the gable is brick between posts, two rails and crossed braces of squared timber, with a window of two leaves
#     under a round head in its middle
#   - the roof falls at a little under 50 degrees and hangs 0.8 m out before the gable; the top quarter of that is
#     clipped by a small hip with a green knob on its point
#   - under its edge an arch of timber, three quarters of the gable high, with boards in yellow between it and the
#     rafters, on two beams and two curved brackets out of the wall
#   - two dormers as low as a hat's brim on the long slope, red with yellow windows; a brick chimney with a wide cap;
#     the gutters and the downpipes are green, with a red hopper at the corner
# The real house goes on into a wing by the tower, where its door is; here the door is in the gable's wall, in the
# same brick.
#
# X to the right as you stand before its gable, Y up from the ground, Z out of it (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from kit import add_point, export, start
from kit.far import far_node, seen_as
from kit.house import DARK, PANES, TO_MODEL, House, Place, chance, even_walls, toned, walls
from kit.lakeland import casement, far_house, slab
from kit.lakestone import scatter, stones
from kit.works.base import bake_shade, darken_low
from mathutils import Vector

#: The outline alone, in one colour, to set beside the photograph before anything else is made.
PLAIN = os.environ.get('PLAIN') == '1'

WIDTH, DEPTH, BELT, SUNK = 6.6, 7.4, 3.3, 0.5
W, D = WIDTH / 2, DEPTH / 2
#: The roof: the ridge over the gable's wall, how far it hangs out at the eaves and the gables, and its underside.
RISE, EAVES, VERGE, THICK, COURSES = 3.7, 0.55, 0.8, 0.07, 12
SLANT = math.hypot(W, RISE)
COS, SIN = W / SLANT, RISE / SLANT
RIDGE = BELT + RISE + 0.06
REACH = SLANT * (W + EAVES) / W
#: The small hip: how far down the slope it reaches (three courses), half its width there, how far back its top is.
DOWN = REACH * 3 / COURSES
HIP_HALF, HIP_FALL, HIP_RUN = DOWN * COS, DOWN * SIN, 0.95
Z0, Z1 = -D - VERGE, D + VERGE
DOOR = (1.55, 1.0, 2.25)
CHIMNEY, TOP = (-1.0, -0.7), BELT + RISE + 1.0

RUBBLE, STONES = '#a39b89', ['#aea591', '#989182', '#b4aa93', '#a09a8b', '#918b7e']
QUOIN, SILL = '#c9c3b2', '#bdb6a5'
BRICK, BRICK_DARK, TIMBER, YELLOW = '#a5503a', '#8e4332', '#6b2d25', '#d3a73c'
TILES, TILE_UNDER, TILE_EDGE = ['#8f5242', '#884d3e', '#955746'], '#7a5140', '#6d4034'
GREEN, KNOB, RED, SASH, LEAF, IRON = '#5d7f72', '#7f9c8f', '#a8432f', '#e9e4d4', '#7c3b2b', '#35322e'
if PLAIN:
    TILES, TILE_UNDER, TILE_EDGE = [TILES[0]], TILES[0], TILES[0]
    BRICK = RUBBLE

start()
house = House()
on = walls(WIDTH, DEPTH)


def under_roof(u):
    """How high the roof's underside is over the gable's wall, `u` from its middle."""
    return RIDGE - abs(u) * RISE / W


def tiles(house, tones, courses, pieces, thick, step, under, edge, salt=0):
    """The roof: two long slopes whose top corners the hips cut off, and the hips."""
    for side in (-1, 1):
        house.slope((0, RIDGE, Z0), (0, 0, 1), (side * COS, -SIN, 0), Z1 - Z0, REACH, tones, courses, pieces=pieces, thick=thick, step=step,
                    under=under, edge=edge, salt=salt + side, trim=lambda s: max(0.0, HIP_RUN * (1 - s / DOWN)))
    fall = math.hypot(HIP_FALL, HIP_RUN)
    for side in (-1, 1):
        top = Vector((-HIP_HALF, RIDGE, side * (Z1 - HIP_RUN)))
        house.slope(top, (1, 0, 0), (0, -HIP_FALL, side * HIP_RUN), 2 * HIP_HALF, fall, tones, max(1, courses // 4), pieces=1, thick=thick, step=step,
                    under=under, edge=edge, salt=salt + 5 * side, trim=lambda s: HIP_HALF * (1 - s / fall))


def attic(house, colour, grow=0.0):
    """The roof space: the gables, cut off where the hips come down before them."""
    outline = [(-W - grow, BELT), (W + grow, BELT), (0.22, under_roof(0.22) - 0.05), (-0.22, under_roof(0.22) - 0.05)]
    house.loft([[Vector((x, y, z)) for x, y in outline] for z in (-D - grow, D + grow)], colour)


def arch(house, place, u, foot, spring, half, wide, d0, d1, colour, steps=6, rise=1.0):
    """A frame standing on `place`: up one side, round over the top and down the other, `wide` across its face."""
    line = [(u - half, foot, -1.0, 0.0)] + [(u - math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * half * rise, -math.cos(math.pi * k / steps), math.sin(math.pi * k / steps))
                                            for k in range(steps + 1)] + [(u + half, foot, 1.0, 0.0)]
    if spring - foot < 0.01:
        line = line[1:-1]
    house.loft([[place(a, b, d0), place(a + x * wide, b + y * wide, d0), place(a + x * wide, b + y * wide, d1), place(a, b, d1)] for a, b, x, y in line], colour, 50)


def head(u, half, spring, steps=6):
    """The corners of a round head, from its right foot over to its left."""
    return [(u + math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * half) for k in range(steps + 1)]


# --- The ground floor and the gables -------------------------------------------------------------------------------
far_house(house, on, WIDTH, DEPTH, -SUNK, BELT + 0.02, RUBBLE, levels=(0.7, BELT - 0.5))
attic(house, BRICK)
holes = {name: [] for name in on}
if not PLAIN:
    # The windows, each nailed on in its frame of brick, under a flat head of it, over a sill.
    for name, us, glasses in (('front', (-2.05, -0.55), (PANES[1], PANES[2])), ('left', (-1.9, 1.5), (PANES[3], DARK)),
                              ('right', (-1.7, 1.7), (DARK, PANES[0])), ('back', (0.9,), (DARK,))):
        for u, glass in zip(us, glasses):
            casement(house, on[name], u, 1.78, 1.12, 1.72, glass, BRICK, SASH, out=0.09, border=0.17, deep=0.05, inset=0.05, bars=(1, 1))
            house.box((u - 0.62, 0.84, -0.02), (u + 0.62, 0.93, 0.13), SILL, on[name])
            house.box((u - 0.62, 2.62, -0.02), (u + 0.62, 2.78, 0.1), BRICK_DARK, on[name])
            holes[name].append((u - 0.66, 0.8, u + 0.66, 2.82))
    # The door, of two leaves of boards under a round head.
    u, wide, tall = DOOR
    half, spring = wide / 2, tall - wide / 2
    front = on['front']
    arch(house, front, u, -0.2, spring, half, 0.18, -0.05, 0.1, BRICK)
    house.plate(front, [(u - half - 0.02, -0.2), (u + half + 0.02, -0.2)] + head(u, half + 0.02, spring), -0.05, 0.035, LEAF)
    for x in (-0.25, 0.25):
        for y0, y1 in ((0.25, 0.95), (1.1, 1.75)):
            house.box((u + x - 0.17, y0, 0.03), (u + x + 0.17, y1, 0.055), toned(LEAF, 1.18), front)
    house.box((u + 0.02, 1.0, 0.03), (u + 0.07, 1.08, 0.1), IRON, front, soft=True)
    house.box((u - 0.8, -0.3, -0.02), (u + 0.8, 0.12, 0.55), SILL, front, bevel=0.03)
    holes['front'].append((u - half - 0.24, -1.0, u + half + 0.24, tall + 0.24))
    house.lamp(front, 0.42, 2.05, IRON)
    holes['front'].append((0.28, 1.7, 0.56, 2.3))

    # The pale blocks up the corners, long and short by turns.
    for x in (-1, 1):
        for z in (-1, 1):
            for k in range(6):
                long, short = (0.5, 0.28) if k % 2 else (0.3, 0.46)
                low = -0.3 + 0.56 * k
                xs, zs = sorted((x * (W + 0.03), x * (W - long))), sorted((z * (D + 0.03), z * (D - short)))
                house.box((xs[0], low, zs[0]), (xs[1], low + 0.54, zs[1]), toned(QUOIN, 0.95 + 0.1 * chance(k, x, z)))
    # The stones that show among the rest.
    for name, half, count in (('front', W, 34), ('back', W, 18), ('left', D, 22), ('right', D, 22)):
        place = on[name]

        def clear(a, b, low, high, name=name, half=half):
            return -half + 0.55 < a and b < half - 0.55 and not any(a < u1 and b > u0 and low < v1 and high > v0 for u0, v0, u1, v1 in holes[name])

        # Smaller ones before, where the windows and the door leave them less room.
        rise, block = ((0.2, 0.32), (0.22, 0.42)) if name == 'front' else ((0.32, 0.46), (0.42, 0.8))
        spots = scatter(-half, half, 0.12, BELT - 0.3, clear, rise=rise, block=block, salt=len(name))[:count]
        stones(house, lambda u, y, side, sunk=0.0, place=place: place(u, y, -sunk), 1, spots, STONES, salt=len(name) * 7, proud=0.028)

    # --- The timber of the gables ------------------------------------------------------------------------------------
    for name, place in (('front', Place((0, 0, D), (1, 0, 0))), ('back', Place((0, 0, -D), (-1, 0, 0)))):
        house.box((-W - 0.02, BELT - 0.2, -0.02), (W + 0.02, BELT + 0.01, 0.05), BRICK_DARK, place)
        house.box((-W + 0.12, BELT, -0.02), (W - 0.12, BELT + 0.17, 0.09), TIMBER, place)
        for k in range(7):
            x = -2.94 + 0.98 * k
            house.box((x - 0.09, BELT - 0.16, 0.0), (x + 0.09, BELT + 0.02, 0.13), TIMBER, place, soft=True)

        def bar(a, b, wide=0.15, out=0.05, place=place):
            house.beam(place(*a, out - 0.05), place(*b, out - 0.05), wide, 0.1, TIMBER, up=place.out)

        mid, high = BELT + 1.15, BELT + 2.3
        for x in (-0.58, 0.58):
            bar((x, BELT + 0.1), (x, high))
        bar((-0.95, high), (0.95, high), out=0.056)
        for side in (-1, 1):
            bar((side * 0.6, mid), (side * 2.1, mid), out=0.056)
            bar((side * 1.5, BELT + 0.12), (side * 1.5, mid))
            if name == 'back':
                continue
            bar((side * 1.42, BELT + 0.15), (side * 0.66, mid - 0.06), wide=0.12, out=0.04)
            bar((side * 2.6, BELT + 0.15), (side * 1.58, mid - 0.06), wide=0.12, out=0.04)
            bar((side * 0.66, mid + 0.06), (side * 1.2, high - 0.1), wide=0.12, out=0.04)
            bar((side * 1.72, mid + 0.06), (side * 0.66, high - 0.02), wide=0.12, out=0.034)
        bar((0.0, high), (0.0, under_roof(0) - 0.5))
        # The window in the middle, under its round head.
        house.plate(place, [(-0.42, BELT + 0.28), (0.42, BELT + 0.28)] + head(0.0, 0.42, BELT + 1.55), -0.02, 0.02, PANES[2] if name == 'front' else DARK)
        arch(house, place, 0.0, BELT + 0.26, BELT + 1.55, 0.4, 0.1, -0.02, 0.07, TIMBER)
        house.bar(place(0, BELT + 0.28, 0.015), place(0, BELT + 1.96, 0.015), place.out, 0.06, 0.03, SASH)
        house.box((-0.5, BELT + 0.16, 0.0), (0.5, BELT + 0.27, 0.13), SASH, place)

# --- The roof --------------------------------------------------------------------------------------------------------
tiles(house, TILES, COURSES if not PLAIN else 4, 2, THICK, 0.03, TILE_UNDER, TILE_EDGE, salt=3)
house.chimney(*CHIMNEY, BELT + 1.6, TOP, 0.62, 0.5, BRICK_DARK, '#8b867b')


def edges(house, place, arched, far=False):
    """What carries the roof's edge before a gable: the boards along the rafters and under the hip and, before the
    front one, the arch with its yellow boards. `place` is the plane of it, a hand inside the tiles' ends."""
    foot = RIDGE - HIP_FALL
    over = 0.05
    for side in (-1, 1):
        a, b = Vector((side * (HIP_HALF - 0.02), foot + 0.02)), Vector((side * (W + EAVES - 0.06), RIDGE - (W + EAVES - 0.06) * RISE / W))
        low = [(a.x, a.y - 0.26), (b.x, b.y - 0.24)]
        house.plate(place, [(a.x, a.y + over), low[0], low[1], (b.x, b.y + over)], 0.02, 0.08, TIMBER)
    house.box((-HIP_HALF - 0.02, foot - 0.2, 0.02), (HIP_HALF + 0.02, foot + 0.05, 0.088), TIMBER, place)
    if not arched:
        return
    spring, half, rise = BELT + 0.85, 1.5, 1.05
    steps = 3 if far else 5
    for side in (-1, 1):
        out = (RIDGE - spring - 0.1) * W / RISE
        curve = [(side * math.cos(math.pi * k / (2 * steps)) * half, spring + math.sin(math.pi * k / (2 * steps)) * half * rise) for k in range(steps + 1)]
        house.plate(place, [(side * out, spring), (side * (HIP_HALF - 0.05), foot - 0.1), (0.0, foot - 0.1)] + curve[::-1], -0.03, 0.022, YELLOW)
        if not far:
            house.box((min(side * (half - 0.1), side * (out + 0.12)), spring - 0.1, -0.05), (max(side * (half - 0.1), side * (out + 0.12)), spring + 0.06, 0.1), TIMBER, place)
    if not far:
        arch(house, place, 0.0, spring, spring, half - 0.08, 0.14, -0.05, 0.095, TIMBER, steps=10, rise=rise)


front_edge, back_edge = Place((0, 0, Z1 - 0.12), (1, 0, 0)), Place((0, 0, Z0 + 0.12), (-1, 0, 0))
if not PLAIN:
    edges(house, front_edge, True)
    edges(house, back_edge, False)
    # The beams out of the wall that the arch hangs on, and the brackets under the lowest two.
    for x, y in ((-1.5, BELT + 0.83), (1.5, BELT + 0.83), (-1.02, BELT + 2.0), (1.02, BELT + 2.0), (0.0, BELT + 2.42)):
        house.beam((x, y, D - 0.1), (x, y, Z1 - 0.06), 0.13, 0.15, TIMBER, soft=False)
        house.box((x - 0.075, y - 0.075, Z1 - 0.07), (x + 0.075, y + 0.075, Z1 + 0.06), toned(TIMBER, 1.15), soft=True)
    for x in (-1.5, 1.5):
        points = [(x, BELT + 0.15, D + 0.04), (x, BELT + 0.5, D + 0.14), (x, BELT + 0.78, D + 0.56)]
        for a, b in zip(points, points[1:]):
            house.beam(a, b, 0.12, 0.12, TIMBER, up=(0, 0, 1))
    # The ridge's tiles, and the green knob on the point of each hip.
    ends = Z1 - HIP_RUN
    for k in range(5):
        a, b = -ends + 2 * ends * k / 5, -ends + 2 * ends * (k + 1) / 5 + 0.04
        r0, r1 = 0.12, 0.15
        house.loft([[Vector((math.sin(t) * r * 1.3, RIDGE + 0.03 + math.cos(t) * r, z)) for t in (-1.5, -0.6, 0.6, 1.5)] for z, r in ((a, r0), (b, r1))], TILES[k % 2], 60)
    for z in (-ends, ends):
        house.lathe((0, RIDGE + 0.05, z), [(0.13, 0.0), (0.05, 0.16), (0.09, 0.28), (0.04, 0.38), (0.02, 0.62), (0.0, 0.66)], KNOB, 6, 50)
    # The dormers, two on each long slope.
    for side in (-1, 1):
        face = Place((side * 2.28, 0, 0), (0, 0, -side))
        for z in (-1.5, 1.0):
            low, high, back = 4.62, 5.3, 1.1
            house.loft([[Vector((side * x, y, at)) for x, y in ((2.28, low), (2.28, high), (back, 5.62), (back, 5.4))] for at in (z - 0.42, z + 0.42)], RED)
            house.loft([[Vector((side * x, y, at)) for x, y in ((2.48, high - 0.05), (2.48, high + 0.02), (back - 0.05, 5.78), (back - 0.05, 5.6))] for at in (z - 0.56, z + 0.56)], TILES[1])
            casement(house, face, -side * z, (low + high) / 2 + 0.1, 0.56, 0.4, PANES[1], YELLOW, YELLOW, out=0.03, border=0.07, deep=0.03, inset=0.015, bars=(1, 0), back=0.25)
    # The gutters, and a downpipe with its hopper at each front corner.
    eave = Vector((W + EAVES, RIDGE - (W + EAVES) * RISE / W))
    for side in (-1, 1):
        x = side * (eave.x + 0.06)
        house.gutter((x, eave.y + 0.05, Z0 + 0.1), (x, eave.y + 0.05, Z1 - 0.1), (side, 0, 0), GREEN, size=0.085)
        z, wall = D - 0.62, W + 0.08
        house.loft([[Vector((x + a * s, eave.y + h, z + b * s)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, h in ((0.05, -0.22), (0.09, -0.02))], RED)
        house.pipe([(x, eave.y - 0.18, z), (x, eave.y - 0.3, z), (side * wall, eave.y - 0.75, z), (side * wall, 0.02, z)], 0.05, GREEN, 5)

body = house.node('body')
bake_shade([body], reach=1.0, darkest=0.55)
darken_low(body, 0.0, 1.0, 0.1)
even_walls(body, RUBBLE, [(-SUNK, 0.72), (0.7, 0.96), (BELT - 0.5, 0.96), (BELT, 0.7)])

if not PLAIN:
    # --- From far off: the walls, the gables, the roof, the chimney, and the front's arch --------------------------
    u, wide, tall = DOOR
    half_door = wide / 2
    far_house(house, walls(WIDTH + 0.04, DEPTH + 0.04), WIDTH + 0.04, DEPTH + 0.04, -SUNK, BELT - 0.18, RUBBLE, levels=(0.5,),
              patches={name: [(x - 0.56, 0.92, x + 0.56, 2.7, BRICK) for x in us] + ([(u - half_door, -0.2, u + half_door, tall - 0.12, LEAF), (u - 0.66, -0.2, u + 0.66, tall + 0.1, BRICK)] if name == 'front' else [])
                       + [(-half, -SUNK, -half + 0.4, BELT, QUOIN), (half - 0.4, -SUNK, half, BELT, QUOIN)]
                       for name, half, us in (('front', W + 0.02, (-2.05, -0.55)), ('back', W + 0.02, (0.9,)), ('left', D + 0.02, (-1.9, 1.5)), ('right', D + 0.02, (-1.7, 1.7)))})
    house.box((-W + 0.12, BELT - 0.2, -D - 0.07), (W - 0.12, BELT + 0.17, D + 0.07), TIMBER)
    house.box((-W - 0.04, BELT - 0.19, -D - 0.05), (W + 0.04, BELT - 0.01, D + 0.05), BRICK_DARK)
    attic(house, BRICK, 0.02)
    tiles(house, [TILES[0]], 4, 1, THICK + 0.01, 0.0, TILE_UNDER, TILE_EDGE)
    edges(house, front_edge, True, far=True)
    edges(house, back_edge, False)
    x, z = CHIMNEY
    house.box((x - 0.35, BELT + 1.6, z - 0.29), (x + 0.35, TOP - 0.02, z + 0.29), BRICK_DARK)
    for side in (-1, 1):
        for z in (-1.5, 1.0):
            house.loft([[Vector((side * x, y, at)) for x, y in ((2.3, 4.62), (2.3, 5.26), (2.44, 5.3), (1.05, 5.76), (1.05, 5.4))] for at in (z - 0.48, z + 0.48)], RED)
    house.box((u - 0.8, -0.3, D - 0.02), (u + 0.8, 0.12, D + 0.55), SILL)
    far = far_node(house, 'far')
    seen_as([far], [body])
    add_point('smoke', TO_MODEL @ Vector((CHIMNEY[0], TOP + 0.3, CHIMNEY[1])))

export('landmark', __file__)
