# The ship in the dry dock: a bulk carrier high on her blocks in the dock at Brest, half way through being painted. Photographs
# (Wikimedia Commons, kept while it was drawn in .probe/refs/yard): "ele1" (along her side from the quarter, with the new band of
# paint), "ele2" (her deck from the bridge, the hatches open), "ele3" (the house, the funnel and the boat from abeam) and "ele4"
# (the stern from the floor of the dock, with the rudder and the propeller).
#
# What was taken from them:
#   the bottom    red that years under water have turned to pink, browner along the turn of the bilge, with rust run down from
#                 the seams; on it and on the side above, where the old paint was blasted off, hundreds of short dark strokes of
#                 primer; forward the new dark side is on already, and a band of it at the water's edge
#   the stern     the rudder hangs half behind a horn of the hull; five blades of bronze that sweep back; a flat transom
#   the deck      red, with hatches half as broad as the ship whose two covers roll out to the sides, some of them open over
#                 the dark of the hold; white posts for lamps; a mast at the bow
#   the house     white: a casing aft with the tall black funnel on it, a pale band round that and three pipes out of its top;
#                 two broad storeys, a tower on them, and the bridge with its wings out on brackets to the ship's side; stairs
#                 back and forth up the sides; an orange boat on either
# She is 229 m long; this one is the game's, 121 m by 22.2 m, and so has four hatches of her seven.
#
# The front of the file is her bow. Her origin is on the keel in the middle of her length.
#   trim     all of her but the windows
#   glow     the windows, which light up at night
#   far      the plain one
#
# Blender -b --factory-startup -P models/dockship.py
import math
import os
import sys

from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.house import chance, toned  # noqa: E402
from kit.port.hulls import FORWARD, WATER, Lines, laid, mirrored_only, rudder, screw  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.model import Model  # noqa: E402
from kit.vehicle.ships import FACE, lifeboat, loft, pane, several, wall  # noqa: E402

LENGTH, BEAM, DEPTH = 121, 22.2, 11
PINK, BROWN, PALE, NEW, BAND, STROKE = '#b9807a', '#a56a60', '#b9bdb8', '#2c363d', '#3a3533', '#33383b'
DECK, LID, COAMING, HOLD, INSIDE = '#8c4338', '#a04a3e', '#7e3c33', '#241d1b', '#8f887a'
WHITE, SHADE, IRON, DARK, BRONZE, ORANGE, GLASS = '#e9e6dc', '#cfcdc3', '#565c5f', '#2b3033', '#b9924a', '#d9622d', '#c9d2d2'
RUST = '#8a5136'
SOFT = 180
SALT = 41

lines = Lines(LENGTH, BEAM, DEPTH)
END, SKEG = lines.end, lines.skeg
LEVELS = [0, 0.4, 1.3, 3.2, WATER, 8.7, DEPTH]
#: Where the raised bow begins, its deck, and the top of the plating round it.
STEP, FORE, TOP = 38.6, 12.4, 13.6
at_bow = lambda y: (y - FORWARD) / (lines.front(DEPTH) - FORWARD)  # noqa: E731


def hull(m):
    bow = [1, 0.93, 0.78, 0.5, 0.0] if m.far else [1, 0.99, 0.965, 0.92, 0.84, 0.74, 0.62, at_bow(STEP), 0.24, 0.0]
    aft = [-4.0, -20.0, -34.0, -45.0, SKEG + 0.6, SKEG - 0.05, SKEG - 1, -END] if m.far else [12, 4, -4, -12, -20, -27, -34, -40, -45, SKEG + 0.6, SKEG - 0.05, SKEG - 1, -END + 6, -END + 3, -END]
    stations = [('bow', t) for t in bow] + aft
    levels = LEVELS if not m.far else [0, 1.3, 3.2, WATER, 8.7, DEPTH]
    rows = [lines.row(at, levels) for at in stations]

    def tone(i, j):
        y = rows[i][-1][1] - 0.5
        level = levels[j]
        spread = 1.0 if m.far else 0.95 + 0.1 * chance(i, j, SALT)
        if level < 1.3:
            return toned(BROWN if level < 0.4 else PINK, spread)
        if level < WATER:
            return toned(PINK, spread)
        if level < 8.7:
            return toned(BAND if y > -28 else PALE, spread)
        return toned(NEW if y > -4 else PALE, spread)

    solid = loft(rows, tone)
    for face in solid.faces:
        if face.normal.z > 0.9 and face.calc_center_median().z > DEPTH - 0.1:
            face.material_index = ink(DECK)
    m.add('trim', solid, 32)
    # The bow above the deck: the plating round it, and the deck inside that.
    rows = []
    for t in ([1, 0.93, 0.78, at_bow(STEP)] if m.far else [1, 0.965, 0.92, 0.84, 0.74, 0.62, at_bow(STEP)]):
        x, y, _ = lines.row(('bow', t), [DEPTH])[-1]
        out = 0.3 * min(1.0, t * 1.4)
        inner = max(0.0, x + out - 0.18)
        ahead = 0.55 * t ** 3
        rows.append([(x, y, DEPTH - 0.1), (x + out, y + ahead, TOP), (inner, y + ahead - (0.18 if t == 1 else 0), TOP), (max(0.0, inner - 0.12), y + ahead * 0.6 - (0.2 if t == 1 else 0), FORE)])
    solid = loft(rows, [NEW, SHADE, SHADE])
    for face in solid.faces:
        if face.normal.z > 0.9 and abs(face.calc_center_median().z - FORE) < 0.05:
            face.material_index = ink(DECK)
    m.add('trim', solid, 32)
    # The bulb, and what hangs at the stern.
    few = m.far
    m.add('trim', move(lathe([(0, END - 12), (1.9, END - 11), (1.95, END - 7.5), (1.6, END - 5), (0.9, END - 3.5), (0, END - 3.1)], 6 if few else 10, PINK, axis=1), (0, 0, 2.5)), 60)
    m.add('trim', rudder(lines, PINK, PINK), 40)
    m.add('trim', screw(lines, BRONZE, 6 if few else 10), 50)


def skin(m):
    """What is on the side of the hull: the strokes of primer, rust, the keels along the bilges, the anchors, and her marks."""
    for side in (1, -1):
        # The strokes lie in clusters, thickest at the stern.
        for k in range(25):
            y = -2 - 56 * chance(k, side, 1) ** 0.75
            # Right aft the hull turns in too fast for a stroke to lie on it.
            if y < -52:
                continue
            on_side = k % 4 != 3
            z = (6.7 + 3.6 * chance(k, side, 2)) if on_side else (3.0 + 3.4 * chance(k, side, 2))
            if on_side and z < 8.7 and y > -28:
                z = 8.9 + 1.4 * chance(k, side, 6)
            if y < SKEG - 1:
                z = max(z, 7.2)
            wide, high = 0.7 + 1.5 * chance(k, side, 3), 0.45 + 0.75 * chance(k, side, 4)
            m.add('trim', laid(lines, y, y + wide, z, min(z + high, DEPTH - 0.08), STROKE, side, 0.02 + 0.0016 * k, 0.5 * (chance(k, side, 5) - 0.5)), SOFT, casts=False)
        # Rust that has run down from a seam or a pipe, and where it meets the new paint.
        for k, (y, z0, z1, wide) in enumerate(((-51.5, 6.9, 10.3, 0.5), (-38.2, 7.4, 10.6, 0.35), (-23.0, 3.6, 6.3, 0.55), (8.0, 3.8, 6.4, 0.4), (-44.6, 3.9, 6.6, 0.6), (30.0, 3.4, 6.2, 0.4))):
            m.add('trim', laid(lines, y, y + wide, z0, z1, RUST, side, 0.016 + 0.002 * k, 0.2), SOFT, casts=False)
        # The line of her plates at the water, and the marks at the bow, amidships and at the stern.
        for y in (46.2, -1.0, -44.0):
            for k in range(4):
                m.add('trim', laid(lines, y, y + 0.42, 3.6 + 0.8 * k, 3.85 + 0.8 * k, WHITE, side, 0.105), SOFT, casts=False)
        for y0, y1, z0, z1 in ((1.4, 3.6, 7.5, 7.62), (2.3, 2.7, 6.9, 8.2)):
            m.add('trim', laid(lines, y0, y1, z0, z1, WHITE, side, 0.11), SOFT, casts=False)
        for k, y in enumerate((-49.0, -46.9, -45.0)):
            m.add('trim', laid(lines, y, y + 0.8, 1.6 + 1.1 * (k % 2), 1.9 + 1.1 * (k % 2), '#d3d5cf', side, 0.13), SOFT, casts=False)
        keel = []
        for y, reach in ((-17.0, 0.04), (-15.6, 0.52), (17.6, 0.52), (19.0, 0.04)):
            root = lines.on(0.75, y, -0.1)
            keel.append([root + Vector((0, 0, 0.05)), root + Vector((0, 0, -0.05)), root + Vector((reach + 0.1, 0, -0.5 * reach - 0.03)), root + Vector((reach + 0.1, 0, -0.5 * reach + 0.03))])
        solid = sweep(keel, BROWN)
        m.add('trim', solid if side > 0 else mirrored_only(solid), 40)
        # The tunnel of the thruster, with bars over it, and the anchor in its pocket.
        middle = lines.on(3.3, 42.5)
        ring = [lines.on(3.3 + math.sin(a) * 1.0, 42.5 + math.cos(a) * 1.0, 0.03) for a in (math.tau * k / 10 for k in range(10))]
        deep = [lines.on(3.3 + math.sin(a) * 1.0, 42.5 + math.cos(a) * 1.0, -0.08) for a in (math.tau * k / 10 for k in range(10))]
        solid = sweep([deep, ring], HOLD)
        for z in (-0.5, 0.0, 0.5):
            join(solid, sweep([[lines.on(3.3 + z + b, 42.5 + c * 0.9, out) for b, out in ((-0.06, 0.0), (0.06, 0.0), (0.06, 0.09), (-0.06, 0.09))] for c in (-1, 1)], PINK))
        y, z = 48.4, 9.5
        for a, b, wide in (((z + 1.1, y), (z - 0.9, y), 0.34), ((z - 0.8, y - 0.9), (z - 0.8, y + 0.9), 0.4), ((z - 0.75, y - 0.85), (z + 0.2, y - 1.0), 0.28), ((z - 0.75, y + 0.85), (z + 0.2, y + 1.0), 0.28)):
            join(solid, bar(lines.on(*a, 0.16), lines.on(*b, 0.16), wide, 0.36, DARK))
        hole = [lines.on(z + 1.15 + math.sin(t) * 0.5, y + math.cos(t) * 0.5, 0.05) for t in (math.tau * k / 8 for k in range(8))]
        join(solid, sweep([[p - Vector((0.3, 0, 0)) for p in hole], hole], HOLD))
        m.add('trim', solid if side > 0 else mirrored_only(solid), 40, casts=False)
        assert middle


#: Where the posts of all the rails stand.
POSTS = []


def railing(m, points, every=4.0):
    """A rail along `points` on the deck: two lines of pipe, and posts."""
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b)
        for up in (0.55, 1.05):
            m.add('trim', bar(a + Vector((0, 0, up)), b + Vector((0, 0, up)), 0.06, 0.06, WHITE), SOFT, casts=False)
        count = max(1, round((b - a).length / every))
        for k in range(count):
            POSTS.append(a.lerp(b, k / count))


HATCHES = [(-30.0, False), (-12.6, True), (4.8, False), (22.2, True)]
WIDE, LONG, HIGH = 5.3, 6.0, 1.5


def hatch(m, is_open):
    """A hatch about the origin: where it is open its covers stand aside over the dark of the hold."""
    at = DEPTH
    if m.far:
        m.add('trim', box((2 * WIDE, 2 * LONG, HIGH + 0.1), (0, 0, at + HIGH / 2), HOLD if is_open else COAMING), 40)
    else:
        # The coaming: four walls with brackets, and the rails across the ship that the covers roll out on.
        for s in (-1, 1):
            m.add('trim', box((0.3, 2 * LONG, HIGH), (s * (WIDE - 0.15), 0, at + HIGH / 2), COAMING), 40)
            m.add('trim', box((2 * WIDE - 0.6, 0.3, HIGH - 0.02), (0, s * (LONG - 0.15), at + HIGH / 2), COAMING), 40)
            m.add('trim', box((4 * WIDE - 1.2, 0.3, 0.16), (0, s * (LONG + 0.2), at + HIGH - 0.1), COAMING), 40, casts=False)
            for x in (-9.0, 9.0):
                m.add('trim', box((0.2, 0.26, HIGH - 0.1), (x, s * (LONG + 0.2), at + HIGH / 2 - 0.1), COAMING), 40, casts=False)
            for y in (-3.4, 0.0, 3.4):
                m.add('trim', box((0.3, 0.1, HIGH - 0.3), (s * (WIDE + 0.12), y, at + HIGH / 2 - 0.2), COAMING), 40, casts=False)
        if is_open:
            # The pale sides of the hold, going down into the dark.
            m.add('trim', box((2 * WIDE - 0.6, 2 * LONG - 0.6, 0.1), (0, 0, at + 0.04), HOLD), 40, casts=False)
            for s in (-1, 1):
                m.add('trim', box((0.06, 2 * LONG - 0.7, 0.9), (s * (WIDE - 0.33), 0, at + 0.9), INSIDE), 40, casts=False)
                m.add('trim', box((2 * WIDE - 0.8, 0.06, 0.9), (0, s * (LONG - 0.33), at + 0.88), INSIDE), 40, casts=False)
    aside = WIDE - 0.3 if is_open else 0.0
    for s in (-1, 1):
        m.add('trim', box((WIDE + 0.15, 2 * LONG + 0.4, 0.55), (s * (WIDE / 2 + 0.09 + aside), 0, at + HIGH + 0.36), LID), 40)
        for k in range(0 if m.far else 3):
            m.add('trim', box((0.22, 2 * LONG, 0.14), (s * (aside + 1.0 + 1.7 * k), 0, at + HIGH + 0.68), toned(LID, 0.9)), 40, casts=False)


def deck(m):
    for is_open, name in ((False, 'shut'), (True, 'open')):
        places = [(0, y, 0) for y, which in HATCHES if which == is_open]
        if not m.far:
            several(m, 'hatch.' + name, lambda k: hatch(k, is_open), places)  # noqa: B023
            continue
        for at in places:
            one = Model(True)
            hatch(one, is_open)
            m.add('trim', move(one.parts['far'], at), 40)
    mast = 51.5
    m.add('trim', bar((0, mast, FORE - 0.1), (0, mast, FORE + 8.2), 0.4, 0.4, WHITE, up=(0, 1, 0)), 40)
    if m.far:
        return
    for y in (-21.3, 13.5):
        for s in (-1, 1):
            m.add('trim', bar((s * 4.2, y, DEPTH), (s * 4.2, y, DEPTH + 6.4), 0.24, 0.24, WHITE, up=(0, 1, 0)), 40, casts=False)
            m.add('trim', box((0.9, 0.5, 0.3), (s * 4.2, y, DEPTH + 6.5), SHADE), 40, casts=False)
        m.add('trim', box((3.0, 1.6, 2.1), (0, y, DEPTH + 1.05), COAMING), 40)
    m.add('trim', box((2.4, 0.3, 0.2), (0, mast, FORE + 6.4), WHITE), 40, casts=False)
    # The winches and the bollards behind the bow, and a hatch.
    for s in (-1, 1):
        m.add('trim', box((1.7, 1.5, 0.8), (s * 2.7, 45.6, FORE + 0.4), IRON), 40)
        m.add('trim', move(lathe([(0, -1.0), (0.7, -1.0), (0.7, 1.0), (0, 1.0)], 8, DARK, axis=0), (s * 2.7, 47.2, FORE + 0.68)), 50)
        for y in (41.4, 42.3):
            m.add('trim', move(lathe([(0, 0), (0.22, 0), (0.22, 0.8), (0, 0.8)], 6, DARK, axis=2), (s * 6.6, y, FORE)), 50)
        m.add('trim', bar((s * 5.2, STEP - 2.1, DEPTH), (s * 5.2, STEP - 0.1, FORE), 0.8, 0.14, SHADE), 40, casts=False)
        railing(m, [(s * (lines.half(DEPTH, y) - 0.22), y, DEPTH) for y in (37.6, 20.0, -20.0, -34.0, -46.0, -END + 0.3)], every=7.5)
    railing(m, [(-9.0, STEP + 0.15, FORE), (9.0, STEP + 0.15, FORE)], every=3.6)
    x = lines.half(DEPTH, -END) - 0.25
    railing(m, [(-x, -END + 0.3, DEPTH), (x, -END + 0.3, DEPTH)])


#: The house: the casing, the two broad storeys, the tower, and the bridge, each (half its breadth, its back, its front, floor, top).
CASING, BROAD, TOWER = (6.2, -58.6, -52.4, DEPTH, 18.4), (9.3, -52.6, -41.4, DEPTH, 16.7), (7.4, -50.8, -42.6, 16.7, 25.1)
BRIDGE, ROOF, WING = 25.1, 27.9, 11.0


def bridge_ring(z, out=0.0, ahead=0.0):
    right = [(7.4, -49.4), (7.4, -43.4), (5.6, -41.9)]
    right = [(x + out, y + (out + ahead if y > -45 else -out)) for x, y in right]
    return [Vector((x, y, z)) for x, y in right + [(-x, y) for x, y in reversed(right)]]


def house(m):
    few = m.far
    for half, hind, fore, low, high in (CASING, BROAD, TOWER):
        m.add('trim', box((2 * half, fore - hind, high - low + 0.1), (0, (fore + hind) / 2, (low + high) / 2 - 0.05), WHITE), 40)
    decks = [(BROAD, 13.85, 0.5, 0.5), (BROAD, 16.7, 0.9, 0.9), (TOWER, 19.5, 0.9, 0.6), (TOWER, 22.3, 0.9, 0.6)]
    for (half, hind, fore, _, _), z, aside, ahead in decks:
        m.add('trim', box((2 * (half + aside), fore - hind + ahead + 0.3, 0.16), (0, (fore + hind) / 2 + ahead / 2 - 0.15, z), SHADE), 40)
    # The bridge: its floor out over the wings, the wall under its windows, the windows, the roof.
    m.add('trim', box((2 * WING, 4.2, 0.2), (0, -44.6, BRIDGE), SHADE), 40)
    m.add('trim', sweep([bridge_ring(BRIDGE - 0.05), bridge_ring(BRIDGE + 1.1, 0.0, 0.05)], WHITE), 30)
    m.add('trim' if few else 'glow', sweep([bridge_ring(BRIDGE + 1.05, -0.08), bridge_ring(ROOF - 0.5, -0.02, 0.45)], '#4d626b' if few else GLASS), 30, casts=False)
    m.add('trim', sweep([bridge_ring(ROOF - 0.55, 0.05, 0.5), bridge_ring(ROOF, 0.15, 0.5)], WHITE), 30)
    for s in (-1, 1):
        # A wing: the breastwork round it, and the bracket it stands on.
        m.add('trim', box((WING - 7.32, 0.1, 1.15), (s * (WING + 7.28) / 2, -42.57, BRIDGE + 0.6), WHITE), 40)
        m.add('trim', box((WING - 7.32, 0.1, 1.15), (s * (WING + 7.28) / 2, -46.63, BRIDGE + 0.6), WHITE), 40)
        m.add('trim', box((0.1, 3.96, 1.15), (s * (WING - 0.07), -44.6, BRIDGE + 0.6), WHITE), 40)
        for y in (-43.2, -46.0) if not few else (-44.6,):
            m.add('trim', bar((s * 7.3, y, BRIDGE - 4.6), (s * (WING - 0.4), y, BRIDGE - 0.1), 0.3, 0.5, WHITE), SOFT)
    # The funnel on the casing: tall, drawn in towards its top, dark but for a pale band, and its three pipes.
    low = CASING[4] - 0.1
    plan = lambda z: [(s * x * (1 - 0.018 * (z - low)), y - 0.05 * (z - low)) for s, x, y in ((1, 2.0, -57.0), (1, 2.0, -54.4), (1, 1.4, -53.7), (-1, 1.4, -53.7), (-1, 2.0, -54.4), (-1, 2.0, -57.0))]  # noqa: E731
    for z0, z1, colour in ((low, low + 3.4, NEW), (low + 3.4, low + 7.6, '#dcd9cd'), (low + 7.6, low + 10.4, DARK)):
        m.add('trim', sweep([[Vector((x, y, z)) for x, y in plan(z)] for z in (z0, z1)], colour), 30)
    for k, (x, y) in enumerate(((-0.7, -56.9), (0.7, -56.9), (0.0, -55.6))):
        m.add('trim', pipe([(x, y, low + 10.2), (x, y, low + 11.5), (x, y - 0.5, low + 12.0 + 0.3 * (k == 2))], 0.32, DARK, 4 if few else 7), 60)
    # The mast on the bridge, with its yards and the turning beam.
    m.add('trim', bar((0, -46.0, ROOF - 0.1), (0, -46.4, ROOF + 6.4), 0.5, 0.6, WHITE, up=(0, 1, 0)), 40)
    for s in (-1, 1):
        boat = (s * 9.35, -47.3, 18.1)
        if few:
            m.add('trim', box((2.1, 5.6, 1.9), (boat[0], boat[1], boat[2] + 1.0), ORANGE), 40)
    if few:
        return
    for z, wide in ((2.6, 3.6), (4.6, 2.2)):
        m.add('trim', box((wide, 0.7, 0.16), (0, -46.1, ROOF + z), WHITE), 40, casts=False)
    m.add('trim', box((3.0, 0.24, 0.26), (0, -45.7, ROOF + 3.1), WHITE), SOFT, casts=False)
    m.add('trim', move(lathe([(0, 0), (0.5, 0), (0.62, 0.55), (0.45, 1.05), (0, 1.25)], 8, WHITE, axis=2), (4.4, -46.6, ROOF - 0.03)), 60)
    for x in (-4.9, 3.4):
        m.add('trim', bar((x, -48.3, ROOF), (x, -48.3, ROOF + 4.4), 0.07, 0.07, WHITE, up=(0, 1, 0)), SOFT, casts=False)
    for k in range(-4, 5):
        m.add('trim', bar((k * 1.24, -41.84, BRIDGE + 1.05), (k * 1.24, -41.38, ROOF - 0.5), 0.1, 0.08, WHITE), SOFT, casts=False)
    several(m, 'boat', lambda k: lifeboat(k, (0, 0, 0), 5.8, 2.0, 2.0, ORANGE), [(s * 9.35, -47.3, 18.1) for s in (1, -1)])
    for s in (-1, 1):
        for y in (-49.2, -45.4):
            m.add('trim', pipe([(s * 8.2, y, 16.7), (s * 8.25, y, 20.2), (s * 9.5, y, 20.9)], 0.16, WHITE, 4), 60)
        # The rafts in their drums, a door to each storey, and the grilles of the casing.
        m.add('trim', move(lathe([(0, -0.7), (0.3, -0.7), (0.4, -0.5), (0.4, 0.5), (0.3, 0.7), (0, 0.7)], 7, WHITE, axis=1), (s * 9.6, -42.3, 17.17)), 60)
        for z, half in ((DEPTH, 9.3), (13.93, 9.3), (16.78, 7.4), (19.58, 7.4)):
            m.add('trim', box((0.1, 0.86, 1.95), (s * half, -49.9 if half > 8 else -44.3, z + 1.1), '#8a979a'), SOFT, casts=False)
        m.add('trim', box((0.1, 2.6, 1.4), (s * 6.2, -55.4, 16.6), IRON), SOFT, casts=False)
        for k in range(4):
            m.add('trim', box((0.16, 2.52, 0.12), (s * 6.22, -55.4, 16.1 + 0.34 * k), SHADE), SOFT, casts=False)
        for z, half, y0, y1 in ((16.78, 10.1, -52.6, -40.6), (19.58, 8.2, -50.8, -42.1), (22.38, 8.2, -50.8, -42.1)):
            railing(m, [(s * half, y0, z), (s * half, y1, z), (0, y1, z)], every=4.5)
    railing(m, [(-6.0, -52.7, CASING[4]), (-6.0, -58.4, CASING[4]), (6.0, -58.4, CASING[4]), (6.0, -52.7, CASING[4])], every=4.5)
    # The ventilators on the casing: wide drums with a cap.
    for x, y in ((-4.4, -54.2), (4.4, -54.2), (4.4, -57.0)):
        m.add('trim', move(lathe([(0, 0), (0.62, 0), (0.62, 0.9), (0.85, 0.95), (0.85, 1.3), (0, 1.4)], 8, WHITE, axis=2), (x, y, CASING[4])), 50)

    def flight(k):
        k.add('trim', bar((0, -1.5, 0), (0, 1.5, 2.8), 0.8, 0.14, SHADE), SOFT, casts=False)
        k.add('trim', bar((0.38, -1.5, 1.0), (0.38, 1.5, 3.8), 0.06, 0.06, WHITE), SOFT, casts=False)

    places = [(s * (BROAD[0] + 0.45), -45.0 + 0.0 * k, DEPTH + 0.05 + 2.84 * k) for s in (1, -1) for k in range(2)] + [(s * (TOWER[0] + 0.45), -47.4, 16.8 + 2.8 * k) for s in (1, -1) for k in range(3)]
    several(m, 'flight', flight, [(at, (0, 0, 180 * ((i + (at[0] < 0)) % 2))) for i, at in enumerate(places)])
    # The windows: along the front of each storey, and down its sides.
    faces = [((x, 0, z), half, fore) for z, half, fore, many in ((12.6, 9.3, -41.4, 6), (15.5, 9.3, -41.4, 6), (18.3, 7.4, -42.6, 5), (21.1, 7.4, -42.6, 5), (23.9, 7.4, -42.6, 5)) for x in [(k - (many - 1) / 2) * (2 * half - 2.4) / (many - 1) for k in range(many)]]
    spots = [((x, fore, z), (-1, 0, 0)) for (x, _, z), _, fore in faces]
    spots += [((s * half, y, z), (0, s, 0)) for s in (1, -1) for z, half, ys in ((12.6, 9.3, (-42.6, -47.2)), (15.5, 9.3, (-42.6, -47.2, -51.4)), (18.3, 7.4, (-46.2, -49.8)), (21.1, 7.4, (-46.2, -49.8)), (23.9, 7.4, (-44.0, -46.2, -49.8))) for y in ys]
    first = pane((0, 0, 0), *FACE, 0.8, 0.9, 0, 0.05, GLASS)
    for k, (at, across) in enumerate(spots):
        place, turned = wall(at, across)
        m.stand('glow.%d' % k, first if k == 0 else None, place, SOFT, like=None if k == 0 else 'glow.0', turn=turned)


def painters(m):
    """The painters' stage, hung over the side from two beams on the deck, where the new paint ends, with their drums on it."""
    def stage(k):
        solid = box((0.95, 9.0, 0.1), (0.8, 0, 0), '#a8875a')
        for y in (-4.4, 0.0, 4.4):
            join(solid, bar((1.24, y, 0), (1.24, y, 1.1), 0.06, 0.06, SHADE, up=(0, 1, 0)))
        for up in (0.55, 1.08):
            join(solid, bar((1.24, -4.5, up), (1.24, 4.5, up), 0.05, 0.05, SHADE))
        for y in (-3.9, 3.9):
            join(solid, bar((0.8, y, 0), (0.8, y, DEPTH + 1.2 - 8.2), 0.045, 0.045, DARK, up=(0, 1, 0)))
            join(solid, bar((0.95, y, DEPTH + 1.2 - 8.2), (-1.7, y, DEPTH + 1.2 - 8.2), 0.16, 0.16, IRON))
            join(solid, bar((-1.6, y, DEPTH - 8.2), (-1.6, y, DEPTH + 1.2 - 8.2), 0.12, 0.12, IRON, up=(0, 1, 0)))
        for y, colour in ((-1.3, NEW), (-0.7, '#c9c3b2'), (2.2, NEW)):
            join(solid, move(lathe([(0, 0.05), (0.2, 0.05), (0.2, 0.5), (0, 0.5)], 7, colour, axis=2), (0.75, y, 0)))
        k.add('trim', solid, 40)

    several(m, 'stage', stage, [((BEAM / 2, -6.5, 8.2), (0, 0, 0)), ((-BEAM / 2, -3.0, 8.2), (0, 0, 180))])


def build(m):
    hull(m)
    deck(m)
    house(m)
    if m.far:
        return
    skin(m)
    painters(m)
    several(m, 'post', lambda k: k.add('trim', bar((0, 0, 0), (0, 0, 1.05), 0.07, 0.07, WHITE, up=(0, 1, 0)), SOFT), [tuple(p) for p in POSTS])


make('machine', build, __file__, paintable=False)
