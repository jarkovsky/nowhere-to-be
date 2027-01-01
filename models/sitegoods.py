# What lies about a building site: what has been brought and is waiting to be built in, and what is left over.
#
# After the heaps and stacks along the streets of a new estate at Efferen near Cologne, in photographs of 2020: pallets of white
# blocks under a film with a blue band, one of them opened and half used, the yellow packs of insulation with
# their white ends, rusty mats of bars lying on the ground, boards on bearers; and what every such site has beside them:
# clay blocks, tiles, sacks, drain pipes, rubble.
#
# Each stands on the ground round the origin, its front to +Z; those that are long lie along X.
#
#   whiteblocks  openpallet  clayblocks  tiles  sacks      on pallets, 1.2 by 1 m
#   insulation 2.6 m   planks 4 m   pipes 3 m   mats 5 by 2.2 m   panels 2.6 m   rubble, a small heap
#
# Blender -b --factory-startup -P models/sitegoods.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, chance, toned, walls  # noqa: E402
from kit.site import rib, tube, wire  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

WOOD, WHITE, FILM, BLUE, CLAY, TILE = '#b08a57', '#e6e3dc', '#d7dde0', '#3a72b4', '#b67d5f', '#c2643c'
YELLOW, PAPER, RUST, PIPE, DARK, GREY, PANEL = '#e2bf35', '#cfc3a6', '#8a5440', '#bf6a3a', '#3b2f2a', '#a5a097', '#d8a93a'
start()
made = []


def piece(name, draw, simple, reach=0.5):
    house = House()
    draw(house)
    near = house.node(name)
    bake_shade([near], reach=reach, darkest=0.5)
    house = House()
    simple(house)
    far = far_node(house, 'far.' + name)
    seen_as([far], [near])
    made.append(far)


def pallet(house, turn=0.0):
    """Three runners and the deck on them."""
    for z in (-0.44, 0.0, 0.44):
        house.box((-0.6, 0.0, z - 0.05), (0.6, 0.1, z + 0.05), toned(WOOD, 0.8))
    house.box((-0.6, 0.1, -0.5), (0.6, 0.145, 0.5), WOOD)


def far_pallet(house):
    """The same, plainly: what stands on it casts this shape's shadow near by too, and daylight shows under it."""
    for z in (-0.44, 0.0, 0.44):
        house.box((-0.6, 0.0, z - 0.05), (0.6, 0.11, z + 0.05), toned(WOOD, 0.8))
    house.box((-0.6, 0.1, -0.5), (0.6, 0.145, 0.5), WOOD)


def block(low, high, colour, top=None):
    return lambda house: house.box(low, high, colour, top=top)


def courses(house, rows, tones, high, count=2, wide=0.56, deep=0.46, base=0.145, missing=()):
    """Blocks in `rows` rows, `count` to the row along X, a gap between each two."""
    for r in range(rows):
        for k in range(count):
            for j, (z0, z1) in enumerate(((-deep, -0.01), (0.01, deep))):
                if (r, k, j) in missing:
                    continue
                x0 = -wide + 2 * wide * k / count
                x1 = -wide + 2 * wide * (k + 1) / count
                house.box((x0 + 0.008, base + high * r, z0), (x1 - 0.008, base + high * (r + 1) - 0.014, z1), tones[int(chance(r, k, j) * len(tones))])


def whiteblocks(house):
    pallet(house)
    house.box((-0.53, 0.14, -0.44), (0.53, 0.6, 0.44), WHITE)
    front = walls(1.06, 0.88)['front']
    for u in (-0.18, 0.18):
        rib(house, (u - 0.006, 0.15, 0), (u + 0.006, 0.59, 0.006), toned(WHITE, 0.72), front)
    # The film over its upper half, gathered at the corners, and the band round it.
    house.loft([[Vector((x * (0.57 + s), y, z * (0.48 + s))) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for s, y in ((0.03, 0.5), (0.0, 0.72), (0.0, 1.32), (-0.06, 1.37))], FILM)
    house.box((0.12, 0.47, -0.52), (0.46, 1.375, 0.52), BLUE)


def openpallet(house):
    pallet(house)
    courses(house, 4, [WHITE, toned(WHITE, 0.9), toned(WHITE, 1.05)], 0.25, missing={(3, 1, 0), (3, 1, 1), (3, 0, 1), (2, 1, 1)})
    house.box((0.72, 0.0, -0.3), (1.2, 0.25, 0.02), toned(WHITE, 0.94))


def clayblocks(house):
    pallet(house)
    courses(house, 3, [CLAY, toned(CLAY, 1.1), toned(CLAY, 0.88)], 0.333, 2)
    for x in (-0.3, 0.3):
        house.box((x - 0.012, 0.13, -0.472), (x + 0.012, 1.145, 0.472), '#2f3133')


def tiles(house):
    pallet(house)
    for k in range(3):
        for j, z in enumerate((-0.24, 0.24)):
            house.box((-0.55 + 0.37 * k, 0.145, z - 0.2), (-0.21 + 0.37 * k, 0.74 - 0.1 * ((k + j) % 2), z + 0.2), toned(TILE, 0.9 + 0.1 * ((k + 2 * j) % 3)))
            for s in range(2):
                house.box((-0.56 + 0.37 * k, 0.29 + 0.19 * s, z - 0.207), (-0.2 + 0.37 * k, 0.31 + 0.19 * s, z + 0.207), toned(TILE, 0.62))


def sacks(house):
    pallet(house)
    for r in range(5):
        for k in range(2):
            x, y, half = -0.29 + 0.58 * k, 0.145 + 0.13 * r, 0.27
            if r == 4 and k:
                continue
            house.loft([[Vector((x + sx * (half - by), y + up, sz * (0.43 - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for by, up in ((0.05, 0.0), (0.0, 0.065), (0.05, 0.128))], toned(PAPER, 0.92 + 0.08 * ((r + k) % 3)), 100)


def insulation(house):
    for k, (x0, x1, high) in enumerate(((-1.3, -0.1, 3), (-0.08, 1.2, 4))):
        for r in range(high):
            slip = 0.05 * chance(k, r)
            y = 0.06 + 0.42 * r
            house.box((x0 + slip, y, -0.58), (x1 + slip, y + 0.4, 0.5), YELLOW if (r + k) % 3 else toned(YELLOW, 0.95), bevel=0.03)
            house.box((x0 + slip + 0.03, y + 0.03, 0.49), (x1 + slip - 0.03, y + 0.36, 0.56), WHITE)
    for x in (-1.1, -0.3, 0.2, 1.0):
        house.box((x - 0.05, 0.0, -0.6), (x + 0.05, 0.07, 0.56), WOOD)
    house.box((1.3, 0.0, -0.2), (1.98, 0.36, 0.49), YELLOW, bevel=0.06)


def planks(house):
    for x in (-1.3, 1.3):
        house.box((x - 0.05, 0.0, -0.5), (x + 0.05, 0.1, 0.5), toned(WOOD, 0.7))
    for r in range(4):
        slip = 0.16 * (chance(r, 4) - 0.5)
        wide = 0.24 if r == 3 else 0.48
        house.deck((-2.0 + slip, 0.1 + 0.075 * (r + 1), -0.48), (2.0 + slip, 0.1 + 0.075 * (r + 1), -0.48 + 2 * wide), [toned(WOOD, 1.12), toned(WOOD, 1.22), toned(WOOD, 1.02)], 2 if r == 3 else 3, 0.06, 0.02)


def pipes(house):
    for row, (count, y) in enumerate(((3, 0.16), (2, 0.437), (1, 0.714))):
        for k in range(count):
            z = (k - (count - 1) / 2) * 0.32
            slip = 0.14 * (chance(row, k) - 0.5)
            ring = lambda r, x: [Vector((x + slip, y + r * math.cos(math.pi * s / 3), z + r * math.sin(math.pi * s / 3))) for s in range(6)]
            # As if open at both ends: dark in the middle.
            rings = [ring(0.158, -1.5), ring(0.158, 1.3), ring(0.187, 1.38), ring(0.187, 1.5)]
            faces = []
            for one, two in zip(rings, rings[1:]):
                faces += [([one[i], one[(i + 1) % 6], two[(i + 1) % 6], two[i]], PIPE) for i in range(6)]
            house.solid(faces + [(rings[0], DARK), (rings[-1], DARK)], 50)


def mats(house):
    for r in range(2):
        slip, y = 0.12 * r, 0.03 + 0.05 * r
        for k in range(12):
            x = -2.4 + 4.8 * k / 11 + slip
            wire(house, (x, y, -1.05), (x, y, 1.08), RUST, 0.017)
        for k in range(6):
            z = -1.0 + 2.0 * k / 5 + slip * 0.5
            wire(house, (-2.5 + slip, y + 0.02, z), (2.56 + slip, y + 0.02, z), RUST, 0.017)


def panels(house):
    for k in range(7):
        slip = 0.02 * (chance(k, 2) - 0.5)
        house.box((-1.25 + slip, 0.1 + 0.11 * k, -0.5), (1.25 + slip, 0.205 + 0.11 * k, 0.5), toned(PANEL, 1 - 0.07 * (k % 3)))
    for x in (-0.8, 0.8):
        house.box((x - 0.06, 0.0, -0.52), (x + 0.06, 0.1, 0.52), toned(WOOD, 0.7))
    for k in range(5):
        tube(house, (-1.2, 0.93 + 0.05 * (k % 2), -0.3 + 0.13 * k), (1.35, 0.93 + 0.05 * (k % 2), -0.28 + 0.13 * k), '#b8423a', 0.04, 5)


def rubble(house):
    for k in range(11):
        a, r = k * 2.4, 0.25 * math.sqrt(k)
        size = 0.1 + 0.09 * chance(k, 1)
        x, z, y = r * math.cos(a), 0.8 * r * math.sin(a), max(0.0, 0.36 - 0.42 * r)
        turn = chance(k, 2) * 3
        c, s = math.cos(turn), math.sin(turn)
        corners = ((-1.3, -0.8), (1.2, -0.9), (1.1, 0.8), (-1.2, 0.9))
        tilt = 0.25 * (chance(k, 3) - 0.5)
        house.loft([[Vector((x + size * (u * c - w * s), y + up * size + u * size * tilt, z + size * (u * s + w * c))) for u, w in corners] for up in (-0.9, 0.9)], [CLAY, GREY, toned(CLAY, 0.8), WHITE, toned(GREY, 0.85)][k % 5])
    house.lathe((0, -0.05, 0), [(1.05, 0.0), (0.75, 0.12), (0.35, 0.34), (0.0, 0.42)], toned(GREY, 0.8), 9, 60)


piece('whiteblocks', whiteblocks, lambda h: (far_pallet(h), block((-0.55, 0.145, -0.46), (0.55, 0.51, 0.46), WHITE)(h), block((-0.58, 0.5, -0.49), (0.58, 1.36, 0.49), FILM)(h), block((0.12, 0.47, -0.52), (0.46, 1.375, 0.52), BLUE)(h)))
piece('openpallet', openpallet, lambda h: (far_pallet(h), block((-0.56, 0.145, -0.46), (0.56, 0.635, 0.46), WHITE)(h), block((-0.56, 0.63, -0.46), (0.0, 0.885, 0.46), WHITE)(h), block((0.0, 0.63, -0.46), (0.56, 0.885, 0.0), WHITE)(h), block((-0.56, 0.88, -0.46), (0.0, 1.135, 0.0), WHITE)(h), block((0.72, 0.0, -0.3), (1.2, 0.25, 0.02), WHITE)(h)))
piece('clayblocks', clayblocks, lambda h: (far_pallet(h), block((-0.56, 0.145, -0.46), (0.56, 1.13, 0.46), CLAY)(h)))
piece('tiles', tiles, lambda h: (far_pallet(h), block((-0.55, 0.145, -0.44), (0.53, 0.68, -0.04), TILE)(h), block((-0.55, 0.145, 0.04), (0.53, 0.68, 0.44), TILE)(h)))
piece('sacks', sacks, lambda h: (far_pallet(h), block((-0.54, 0.145, -0.42), (-0.04, 0.79, 0.42), PAPER)(h), block((0.04, 0.145, -0.42), (0.54, 0.66, 0.42), PAPER)(h)))
piece('insulation', insulation, lambda h: (block((-1.27, 0.03, -0.58), (-0.08, 1.3, 0.5), YELLOW)(h), block((-0.06, 0.03, -0.58), (1.22, 1.72, 0.5), YELLOW)(h), block((-1.24, 0.08, 0.49), (-0.1, 1.27, 0.56), WHITE)(h), block((-0.03, 0.08, 0.49), (1.2, 1.69, 0.56), WHITE)(h), block((1.3, 0.0, -0.2), (1.98, 0.36, 0.49), YELLOW)(h)))
piece('planks', planks, lambda h: (block((-2.01, 0.05, -0.48), (2.01, 0.325, 0.48), WOOD)(h), block((-2.01, 0.32, -0.48), (2.01, 0.4, 0.0), WOOD)(h)))
piece('pipes', pipes, lambda h: h.loft([[Vector((x, y, z)) for y, z in ((0.0, -0.44), (0.0, 0.44), (0.24, 0.43), (0.83, 0.07), (0.83, -0.07), (0.24, -0.43))] for x in (-1.5, 1.49)], PIPE, ends=DARK))
house = House()
mats(house)
bake_shade([house.node('mats')], reach=0.3, darkest=0.6)
piece('panels', panels, lambda h: (block((-1.25, 0.05, -0.5), (1.25, 0.86, 0.5), PANEL)(h), block((-1.2, 0.89, -0.34), (1.35, 0.98, 0.26), '#b8423a')(h)))
piece('rubble', rubble, lambda h: h.lathe((0, -0.05, 0), [(0.96, 0.0), (0.7, 0.2), (0.3, 0.44), (0.0, 0.48)], GREY, 7))
not_too_dark(made)
export('landmark', __file__)
