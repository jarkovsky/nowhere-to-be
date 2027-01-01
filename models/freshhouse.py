# A family house all but done: its roof on, its windows in under blue film, and every wall at another stage.
#
# After the houses on a new estate at Efferen near Cologne as they stood in June 2020: big sheets of blue film over the new windows,
# white boards of insulation going up the wall from its foot, a grey coat with its mesh before the white one. The clay
# blocks are those of `rawhouse`, and so are the size of the house and its openings; the roof of orange tiles is not
# in those photographs, and is drawn by the rule.
#
# 11 m long and 9.5 m deep round the origin, its front to +Z, its floor 0.3 m up, its eaves 6.1 m, its ridge 9.5 m.
#
#   house   all of it
#
# Blender -b --factory-startup -P models/freshhouse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, chance, toned, walls  # noqa: E402
from kit.site import block_wall  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CLAY, CONCRETE, PALE, GREYCOAT, RENDER, BOARD = '#b67d5f', '#b7b3a8', '#c6c2b7', '#c4c2ba', '#efece3', '#f4f3ef'
BLOCKS = [CLAY, toned(CLAY, 1.1), toned(CLAY, 0.9), toned(CLAY, 1.04)]
MORTAR, CORNER = '#cdb8a2', '#c29072'
FRAME, FILM, CREASE, ZINC, TIMBER = '#4a4f55', '#6fa3c4', '#8fbad4', '#9aa1a5', '#cda46a'
TILES = ['#c2643c', toned('#c2643c', 1.09), toned('#c2643c', 0.9)]
W, D, SLAB, COURSE, UPPER, EAVE, RIDGE = 11.0, 9.5, 0.3, 0.24, 3.2, 6.1, 9.5
ROOF = (RIDGE - EAVE) / (D / 2)
start()
sides = walls(W, D)
inside = walls(W, D - 0.6)


def holes_of(name, base, rows, first, lintel):
    sill, head = rows[4], rows[10]
    hole = lambda u, wide, foot=None: (u - wide / 2, foot or sill, u + wide / 2, head, lintel)
    if name == 'front':
        return [hole(-2.86, 1.88), hole(3.08, 1.88), hole(0.1, 1.24, base) if first else hole(0.1, 1.1)]
    if name == 'back':
        return [hole(0.0, 3.9, base) if first else hole(0.0, 3.2)]
    return [hole(0.0, 1.7)]


def body(house, far=False):
    for base, first in ((SLAB, True), (UPPER, False)):
        rows = [base + COURSE * k for k in range(12)]
        for name in sides:
            long_side = name in ('front', 'back')
            place, half = (sides[name], W / 2) if long_side else (inside[name], (D - 0.6) / 2)
            bare = name in ('back', 'left')
            tones = {'front': [GREYCOAT], 'right': [RENDER]}.get(name) or ([CLAY] if far else BLOCKS)
            block_wall(house, place, half, rows if bare and not far else [rows[0], rows[4], rows[10], rows[11]], tones,
                       holes_of(name, base, rows, first, CONCRETE if bare and not far else None), long=1.9 if len(tones) > 1 else 40.0, thick=0.3, seed=base,
                       mortar=MORTAR if bare and not far else None, corner=CORNER if bare and not far else None)
            for a, foot, b, head, _ in holes_of(name, base, rows, first, None):
                fill(house, place, a, foot, b, head, far)
        top = rows[11]
        # The floor's edge shows on the bare walls and is under the coats on the others.
        house.box((-W / 2 + 0.01, top, -D / 2 - 0.01), (W / 2 - 0.3, top + 0.26, D / 2 - 0.3), CONCRETE)
        house.box((-W / 2 + 0.0, top, D / 2 - 0.32), (W / 2, top + 0.26, D / 2), GREYCOAT)
        house.box((W / 2 - 0.32, top, -D / 2), (W / 2, top + 0.26, D / 2 - 0.32), RENDER)
    for name, tones in (('left', [CLAY] if far else BLOCKS), ('right', [RENDER])):
        place = sides[name]
        ring = [(-D / 2, EAVE), (D / 2, EAVE), (0.0, RIDGE)]
        if len(tones) == 1:
            house.plate(place, ring, -0.24, 0.0, tones[0])
        else:
            count = 12
            for k in range(count):
                v0, v1 = EAVE + (RIDGE - EAVE) * k / count, EAVE + (RIDGE - EAVE) * (k + 1) / count
                h0, h1 = (RIDGE - v0) / ROOF, (RIDGE - v1) / ROOF
                middle = h0 * 0.8 * (chance(k, 7) - 0.5)
                for s, (a0, b0, a1, b1) in enumerate(((-h0, middle, -h1, max(-h1, min(middle, h1))), (middle, h0, max(-h1, min(middle, h1)), h1))):
                    if b0 - a0 > 0.05 and (b1 - a1 > 0.01 or k + 1 == count):
                        house.plate(place, [(a0, v0), (b0, v0), (b1, v1), (a1, v1)] if b1 - a1 > 0.01 else [(a0, v0), (b0, v0), (0.0, v1)], -0.24, 0.0, BLOCKS[int(chance(k, s, 3) * 4)])
        fill(house, place.moved(0.0, 0.0, 0.16), -0.7, EAVE + 0.75, 0.7, EAVE + 2.0, far)


def fill(house, place, a, foot, b, head, far):
    """A window in its hole: the frame, and the blue film stuck over all of it, creased where it is taped."""
    house.box((a - 0.001, foot, -0.2), (b + 0.001, head, -0.13), FRAME, place)
    # As deep as the wall: what is thin lies in its own shadow where the sun comes along it.
    house.box((a + 0.07, foot + 0.07, -0.36), (b - 0.07, head - 0.07, -0.118), FILM, place)
    if far:
        return
    lights = 3 if b - a > 3 else 2 if b - a > 1.4 else 1
    for k in range(1, lights):
        u = a + (b - a) * k / lights
        house.box((u - 0.035, foot + 0.05, -0.13), (u + 0.035, head - 0.05, -0.1), FRAME, place, soft=True)
    for k in range(lights):
        u0, u1 = a + (b - a) * k / lights, a + (b - a) * (k + 1) / lights
        house.beam(place(u0 + 0.15, foot + 0.2, -0.116), place(u1 - 0.18, head - 0.3, -0.116), 0.03, 0.02, CREASE)
    house.box((a - 0.03, foot - 0.05, -0.12), (b + 0.03, foot + 0.005, 0.075), ZINC, place)


def coats(house, far=False):
    """What is on the walls so far over the blocks: the white coat begun on the front, boards of insulation up the back."""
    front, back = sides['front'], sides['back']
    house.plate(front, [(-5.49, 0.34), (-3.95, 0.34), (-3.95, 3.3), (-4.2, 3.5), (-4.05, 4.6), (-4.3, 6.08), (-5.49, 6.08)], -0.27, 0.022, RENDER)
    for k, high in enumerate((5, 5, 4, 4, 3)) if not far else ():
        for r in range(high):
            slip = 0.5 if r % 2 and k else 0.0
            u0, u1 = -5.5 + k * 1.0 - slip * 0.98, -5.5 + (k + 1) * 1.0 - slip
            if r % 2 and not k:
                u1 -= 0.5
            if u0 < -5.5 or u1 > -2.0:
                continue
            house.box((u0 + 0.006, 0.34 + 0.5 * r, -0.01), (u1 - 0.006, 0.34 + 0.5 * (r + 1) - 0.01, 0.12), toned(BOARD, 0.94 + 0.08 * chance(k, r)), back)
    if far:
        house.box((-5.5, 0.34, -0.01), (-3.5, 2.83, 0.12), BOARD, back)
        house.box((-3.5, 0.34, -0.01), (-2.25, 2.34, 0.12), BOARD, back)


def roof_of(house, far=False):
    roof = house.gable_roof(D, W, EAVE, RIDGE, TILES[:1] if far else TILES, 1 if far else 11, over=0.55, ends=0.35, axis='x', pieces=1 if far else 3, thick=0.1, step=0.0 if far else 0.05, under=TIMBER, edge=toned(TILES[0], 0.8))
    if not far:
        house.ridge_tiles(roof, TILES[0], 0.15, 14, TILES[2])
        house.barge(roof, TIMBER, 0.2, 0.04)
    for z in (-1, 1):
        y, at = EAVE - 0.55 * ROOF + 0.06, z * (D / 2 + 0.66)
        house.gutter((-W / 2 - 0.35, y, at), (W / 2 + 0.35, y, at), (0, 0, z), ZINC, 0.075)
    # A pipe stands in the front corner; the one behind is not up yet.
    house.pipe([(W / 2 - 0.2, EAVE - 0.55 * ROOF, D / 2 + 0.62), (W / 2 - 0.2, EAVE - 0.75, D / 2 + 0.08), (W / 2 - 0.2, 0.35, D / 2 + 0.08)], 0.05, ZINC, 3 if far else 6)
    house.box((-2.45, RIDGE - 1.1, -0.95), (-2.05, RIDGE + 0.75, -0.55), '#8d9398')
    house.box((-2.5, RIDGE + 0.72, -1.0), (-2.0, RIDGE + 0.82, -0.5), ZINC)


def ground(house):
    house.box((-W / 2 - 0.3, -0.15, -D / 2 - 0.3), (W / 2 + 0.3, 0.16, D / 2 + 0.3), toned(CONCRETE, 0.9))
    house.box((-W / 2 - 0.06, 0.1, -D / 2 - 0.06), (W / 2 + 0.06, SLAB + 0.03, D / 2 + 0.06), toned('#6c7075', 1.1))
    house.box((-0.6, 0.1, D / 2), (0.8, 0.22, D / 2 + 1.1), CONCRETE)


house = House()
ground(house)
body(house)
coats(house)
roof_of(house)
near = house.node('house')
bake_shade([near], reach=0.5, darkest=0.72)
plain = House()
ground(plain)
body(plain, True)
coats(plain, True)
roof_of(plain, True)
far = far_node(plain, 'far')
seen_as([far], [near])
not_too_dark([far])
export('landmark', __file__)
