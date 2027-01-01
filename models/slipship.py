# The ship that is being built on the slipway: her stern closed and in primer, her bow still bare frames. Photographs (Wikimedia
# Commons, kept while it was drawn in .probe/refs/yard): "trojan" (a yard on the Tyne: behind a ship nearly done, the next one
# stands in frame among her poles), "bartram" (the bow of a ship ready for launch, every strake of her plates to be seen),
# "emden" (two hulls in red primer on a slip, put together from blocks, their ends open) and "fernriver" (a ship closed but for
# her house, the coamings of her holds on the deck).
#
# What was taken from them: plates in long strakes that lap over each other like boards and that have got further aft the higher
# they are; frames a man's height apart with a beam across at every second one, and the long stringers and the bar of the stem
# that hold them; a wall across the ship where the closed part begins, stiffened with uprights; each block in the primer of the
# day it was painted, red, grey and red again, with a dark weld round it; on the deck the coamings of two holds without covers,
# and a rail of posts and rope. Of such ships the game's is 110 m by 19 m.
#
# The front of the file is her bow. Her origin is on the keel in the middle of her length.
#   trim     all of her
#   glow     the lamps on a line along her deck and in her hold, for those who work late
#   far      the plain one
#
# Blender -b --factory-startup -P models/slipship.py
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.house import chance, toned  # noqa: E402
from kit.port.hulls import WATER, Lines, mirrored_only, rudder, screw  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import loft, several  # noqa: E402

LENGTH, BEAM, DEPTH = 110, 19, 11
RED, GREY, ROSE, SLATE, CLAY = '#9c6450', '#8d9592', '#a87560', '#7f8b8a', '#98877a'
BLOCKS = [RED, GREY, ROSE, SLATE, RED, CLAY]
WELD, HOLD, BRONZE, STEEL, ROPE, LAMP, TIMBER, BLUE = '#5f4a40', '#2c2422', '#b9924a', '#a3a9a6', '#cbbf9f', '#fff3d0', '#8a6a48', '#44617a'
SOFT = 180

lines = Lines(LENGTH, BEAM, DEPTH)
END, SKEG = lines.end, lines.skeg
#: The wall across her where the closed part ends, and the floor of her holds.
WALL, FLOOR = -7.0, 1.45
#: Her strakes: each from one height to the next, and how far forward its plates have got.
STRAKES = [(0.0, 0.4, 27), (0.4, 1.3, 27), (1.3, 3.2, 24), (3.2, 5.0, 20), (5.0, 7.0, 13), (7.0, 9.0, 6), (9.0, DEPTH, -1)]


def block_at(y, z):
    """The colour of the block that a place of the hull belongs to."""
    return BLOCKS[(math.floor((y + 60) / 14) + (1 if z > 4 else 0) + (2 if z > 6.9 else 0)) % len(BLOCKS)]


def closed_part(m):
    """From the wall aft: one solid."""
    levels = [0, 1.3, 3.2, WATER, 9, DEPTH] if m.far else [0, 0.4, 1.3, 3.2, 5, 7, 9, DEPTH]
    at = [WALL, -20.0, -34.0, SKEG + 0.6, SKEG - 0.05, SKEG - 1, -END] if m.far else [WALL, -13, -20, -26, -32, -37, -41, SKEG + 0.6, SKEG - 0.05, SKEG - 1, -END + 6, -END + 3, -END]
    rows = [lines.row(y, levels) for y in at]
    solid = loft(rows, lambda i, j: toned(block_at((at[i] + at[i + 1]) / 2, levels[j]), 1.0 if m.far else 0.96 + 0.08 * chance(i, j, 7)))
    for face in solid.faces:
        if abs(face.normal.y) < 0.1 and face.normal.z > 0.9:
            face.material_index = ink(toned(RED, 0.97))
        elif face.normal.y > 0.9:
            face.material_index = ink(toned(GREY, 0.9))
    m.add('trim', solid, 32)
    m.add('trim', rudder(lines, GREY, RED), 40)
    m.add('trim', screw(lines, BRONZE, 6 if m.far else 9), 50)


def side_plates(m):
    """The plates that are on forward of the wall: a strake at a time, each lapping over the one under it, thin enough to see that."""
    for low, high, to in STRAKES:
        if to <= WALL:
            continue
        ats = [WALL - 0.02] + [y for y in (-1, 13, 20) if y < to - 3] + [to]
        if m.far:
            ats = [WALL - 0.02, to] if to <= 20 else [WALL - 0.02, 20, to]
        for a, b in zip(ats, ats[1:]):
            rings = []
            for y in (a, b + 0.0):
                over = 0.05 if high < DEPTH else 0.0
                ring = [lines.on(low, y, 0.055), lines.on(high + over, y, 0.02), lines.on(high + over, y, -0.05), lines.on(low, y, -0.02)]
                rings.append([Vector((max(0.1, p.x), p.y, p.z)) for p in ring])
            tone = toned(block_at((a + b) / 2, low + 0.1), 0.96 + 0.08 * chance(round(a), low, 9))
            for side in (1, -1):
                solid = sweep(rings, tone)
                m.add('trim', solid if side > 0 else mirrored_only(solid), 32)
    # Her bottom under the frames, and the floor of the holds over it.
    for z, thick, to, tone in ((0.0, 0.08, 27, RED), (FLOOR, 0.08, 33, toned(RED, 0.94))):
        ats = [WALL, 8, 20, 27, 33]
        ats = [y for y in ats if y <= to]
        solid = sweep([[Vector((s * (lines.half(z, y) - 0.1), y, z + d)) for s, d in ((1, 0), (1, thick), (-1, thick), (-1, 0))] for y in ats], tone)
        m.add('trim', solid, 32)


def frame(y, few=False):
    """A frame: up both sides, with a deep floor across the bottom, cut from one plate."""
    heights = [0.0, 1.3, 3.4, 7.0, DEPTH] if few else [0.0, 0.4, 1.3, 2.2, 3.4, 5.0, 7.0, 9.0, DEPTH]
    heights = [z for z in heights if y < lines.front(z) - 0.25]
    if len(heights) < 2:
        return None
    low = min(heights)
    outer = [(max(0.16, lines.half(z, y) - 0.1), z) for z in heights]
    web = 0.7 if few else 0.62
    inner = [(max(0.05, x - web), z) for x, z in outer if z > FLOOR]
    top = max(low + 0.2, FLOOR - 0.05)
    first = lines.half(top, y) - 0.1 - web
    if low < FLOOR:
        inner = [(max(0.05, first), top)] + inner
    half = outer + list(reversed(inner))
    # The left half is the right one turned over; where the web is as broad as the ship the two are one plate.
    outline = outer + [(x, z) for x, z in reversed(inner)] + [(-x, z) for x, z in inner] + [(-x, z) for x, z in reversed(outer)]
    assert half
    return outline


def frames(m):
    y, n = WALL + 2.6, 0
    while y < END - 2.8:
        tone = toned(RED, 1.12) if n % 4 == 3 else toned(RED, 0.96 + (n % 3) * 0.03)
        if not m.far or n % 2 == 0:
            outline = frame(y, m.far)
            if outline:
                thick = 0.5 if m.far else 0.2
                m.add('trim', prism([(x, z) for x, z in outline], y - thick / 2, y + thick / 2, tone, FRONT), 40)
                x = lines.half(DEPTH, y) - 0.5
                if n % 2 == 0 and y > 0 and x > 0.5 and not m.far:
                    m.add('trim', box((2 * x, 0.24, 0.44), (0, y, DEPTH - 0.26), toned(tone, 1.06)), 40)
        y, n = y + 2.6, n + 1


def long_ones(m):
    """What runs along her through the frames: stringers on both sides, the keel, and the stem."""
    for z in ((3.4, 7.2) if m.far else (3.4, 6.0, 8.4, DEPTH - 0.1)):
        ats = [6.0, 20.0, 34.0, 44.0, lines.front(z) - 0.25] if not m.far else [6.0, 24.0, 42.0, lines.front(z) - 0.25]
        if not m.far:
            ats = ats[:2] + [27.0] + [ats[2], 39.5] + ats[3:4] + [(ats[3] + ats[4]) / 2, ats[4]]
        for side in (1, -1):
            rings = []
            for y in ats:
                x = max(0.1, lines.half(z, y) - 0.45)
                rings.append([Vector((x + a, y, z + b)) for a, b in ((-0.24, -0.07), (0.16, -0.07), (0.16, 0.07), (-0.24, 0.07))])
            solid = sweep(rings, toned(RED, 1.1))
            m.add('trim', solid if side > 0 else mirrored_only(solid), 40)
    m.add('trim', box((0.9, lines.front(0) - 26.4, 0.22), (0, (lines.front(0) + 26.0) / 2, 0.06), toned(RED, 0.9)), 40)
    stem = [(0.0, lines.front(z), z) for z in ((0, WATER, DEPTH) if m.far else (0, 2.4, WATER, 8.6, DEPTH))]
    rings = [[Vector((a, y + b, z)) for a, b in ((-0.18, -0.55), (0.18, -0.55), (0.12, 0.08), (-0.12, 0.08))] for _, y, z in stem]
    m.add('trim', sweep(rings, toned(RED, 1.12)), 40)


def details(m):
    # The wall's stiffeners, seen from ahead.
    for k in range(7):
        m.add('trim', box((0.16, 0.36, DEPTH - 1.6), (-7.5 + 2.5 * k, WALL + 0.17, 1.5 + (DEPTH - 1.6) / 2), toned(GREY, 1.05)), 40)
    for z in (4.5, 7.8):
        m.add('trim', box((BEAM - 1.4, 0.44, 0.16), (0, WALL + 0.2, z), toned(GREY, 1.05)), 40)
    # The welds round the closed part.
    levels = [0.4, 1.3, 3.2, 5, 7, 9, DEPTH - 0.02]
    for y in (-13.0, -27.0, -41.0):
        rings = [[lines.on(lines.height(z, y), y + b, out) for out, b in ((-0.05, -0.1), (0.045, -0.1), (0.045, 0.1), (-0.05, 0.1))] for z in levels]
        for side in (1, -1):
            solid = sweep(rings, WELD)
            m.add('trim', solid if side > 0 else mirrored_only(solid), SOFT, casts=False)
    # Two holds: their coamings with brackets, a dark opening, and planks laid over one corner.
    def hold(k):
        for s in (-1, 1):
            k.add('trim', box((0.2, 12.0, 1.2), (s * 5.4, 0, 0.6), GREY), 40)
            k.add('trim', box((10.6, 0.2, 1.18), (0, s * 5.9, 0.59), GREY), 40)
            for j in range(5):
                k.add('trim', box((0.3, 0.1, 0.95), (s * 5.62, -5.0 + 2.5 * j, 0.48), GREY), 40)
        k.add('trim', box((10.6, 11.6, 0.1), (0, 0, 0.0), HOLD), 40)
        for j in range(4):
            k.add('trim', box((11.4, 0.3, 0.07), (0.1 * (j % 2), 3.2 + 0.36 * j, 1.24), toned(TIMBER, 0.92 + 0.08 * j)), 40)

    several(m, 'hold', hold, [(0, y, DEPTH + 0.02) for y in (-14.5, -31.0)])
    # A rail of posts and rope round the deck.
    edge = [(lines.half(DEPTH, y) - 0.3, y) for y in (WALL - 0.3, -13.0, -19.0, -25.0, -31.0, -37.0, -43.0, -49.0, -END + 0.3)]
    several(m, 'post', lambda k: k.add('trim', box((0.07, 0.07, 1.1), (0, 0, 0.55), STEEL), 40), [(s * x, y, DEPTH) for s in (-1, 1) for x, y in edge])
    for s in (-1, 1):
        m.add('trim', pipe([p for a, b in zip(edge, edge[1:]) for p in ((s * a[0], a[1], DEPTH + 1.04), (s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, DEPTH + 0.88))] + [(s * edge[-1][0], edge[-1][1], DEPTH + 1.04)], 0.03, ROPE, 3), SOFT, casts=False)
    # What the yard has put down on the deck: a welder's box of tools, bottles of gas in their frame, plates, and a tent.
    m.add('trim', box((2.2, 3.4, 1.9), (-3.0, -42.0, DEPTH + 0.95), BLUE), 40)
    m.add('trim', box((2.4, 3.6, 0.12), (-3.0, -42.0, DEPTH + 1.94), toned(BLUE, 1.15)), 40)
    m.add('trim', box((0.9, 0.08, 1.7), (-2.6, -40.28, DEPTH + 0.9), toned(BLUE, 0.7)), 40)
    for k in range(6):
        m.add('trim', move(lathe([(0, 0), (0.13, 0), (0.13, 1.15), (0.05, 1.35), (0, 1.35)], 6, ('#8a3a30', '#5b7f9c')[k % 2], axis=2), (4.6 + 0.3 * (k % 3), -42.6 + 0.32 * (k // 3), DEPTH)), 60)
    for k in range(3):
        m.add('trim', box((2.6 - 0.2 * k, 4.2, 0.05), (1.4 + 0.15 * k, -48.6 + 0.2 * k, DEPTH + 0.06 + 0.07 * k), toned(SLATE, 0.9 + 0.1 * k)), 40)
    m.add('trim', prism([(-1.5, 0), (1.5, 0), (1.3, 1.5), (0, 2.1), (-1.3, 1.5)], -23.9, -21.6, '#c2bda9', FRONT, (6.6, 0, DEPTH)), 40)
    # Lamps: on posts along the deck, and under the beams in the open part.
    lamps = [(s * 6.3, y, DEPTH + 3.0) for y in (-10.0, -34.0) for s in (-1, 1)]
    for x, y, z in lamps:
        m.add('trim', box((0.1, 0.1, 3.0), (x, y, DEPTH + 1.5), STEEL), 40)
        m.add('trim', box((0.7, 0.34, 0.14), (x, y, z + 0.1), STEEL), 40)
        m.add('glow', box((0.6, 0.26, 0.1), (x, y, z - 0.02), LAMP), SOFT, casts=False)
    for y in (3.4, 13.8, 24.2):
        m.add('glow', box((0.5, 0.3, 0.16), (0, y, DEPTH - 0.58), LAMP), SOFT, casts=False)


def build(m):
    closed_part(m)
    side_plates(m)
    frames(m)
    long_ones(m)
    if not m.far:
        details(m)


make('machine', build, __file__, paintable=False)
