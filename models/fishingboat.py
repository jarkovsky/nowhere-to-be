# The small fishing boat of the northern coast, tied up at every quay: a wooden one of about ten metres that
# one or two people fish from. High at the bow and low aft, a round stern, a white bulwark over a varnished
# or painted hull, a foredeck with a rail round it, a tall buff mast with a derrick, and the wheelhouse aft
# with rounded windows, the engine's casing behind it and two bright exhaust pipes.
#
# Its origin is on the water, in the middle of its length; it is 3 m broad and 10.3 m long. It lies in
# harbours by the handful, each made part of one mesh with all round it, so it has no far shape.
#
#   trim     the boat
#   hull     the planking under the white bulwark, white in the file and coloured by whoever draws it
#   roof     the wheelhouse's roof, the same
#   glass    its windows
#
# Blender -b --factory-startup -P models/fishingboat.py
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403

WHITE, SHADE, BLACK, BOOT = '#f3efe4', '#d9d7cc', '#262a2c', '#7b3427'
BUFF, STEEL, WOOD, DECK, GLASS = '#dcb25c', '#c3c8c6', '#a07a4c', '#9aa39b', '#31474f'
ORANGE, ROPE, TUB = '#e2632e', '#5fa08d', '#c9a884'
PAINT = '#ffffff'
SOFT = 180

BOW, STERN = 5.75, -4.55


def rail(y):
    """How high the top of the bulwark is: it sweeps up to the bow."""
    t = (y - STERN) / (BOW - STERN)
    return 1.02 + 0.16 * (1 - t) ** 3 + 0.86 * max(0.0, t - 0.25) ** 1.5


def half(y, front, back, full, fine):
    """Half the breadth at a height, where the stem is at `front` and the stern at `back`: `fine` is how sharp the bow is."""
    middle = -0.6
    if y > middle:
        return full * max(0.0, 1 - ((y - middle) / (front - middle)) ** fine) ** 0.92
    return full * max(0.0, 1 - ((y - middle) / (back - middle)) ** 3.0) ** 0.55


#: How high each line along the hull is, how far its stem and stern reach, its half breadth and how sharp it is.
KEEL = (lambda y: -0.75, 4.75, -3.0, 0.75, 1.5)
WATER = (lambda y: 0.06, 5.32, -4.05, 1.32, 1.8)
BELT = (lambda y: rail(y) - 0.56, 5.60, -4.42, 1.47, 2.15)
TOP = (rail, BOW, STERN, 1.52, 2.4)
ALONG = [-1, -0.96, -0.86, -0.66, -0.35, 0.0, 0.28, 0.5, 0.7, 0.86, 0.96, 1]


def spot(line, t, inset=0.0):
    height, front, back, full, fine = line
    y = -0.6 + t * (front + 0.6 if t > 0 else -0.6 - back)
    return (max(0.0, half(y, front, back, full, fine) - inset), y, height(y))


def hull(m):
    """The hull in two: planks up to the black belt, and the white bulwark over them round the deck."""
    low = loft([[spot(KEEL, t), spot(WATER, t), spot(BELT, t)] for t in ALONG], [BOOT, PAINT])
    m.add('hull', low, 50)
    rows = []
    for t in ALONG:
        x, y, z = spot(TOP, t)
        inside = max(0.0, x - 0.09)
        # Well within the planks, which lean in towards their foot.
        low, along, _ = spot(BELT, t, 0.12)
        # The deck: high forward, low aft of the step.
        deck = min(z - 0.12, z - 0.16 if y > 1.55 else 0.67)
        rows.append([spot(BELT, t), (x, y, z), (inside, y - 0.05 * t, z), (inside, y - 0.05 * t, deck) if y > 1.55 else (low, along * 0.96, deck)])
    bulwark = loft(rows, [WHITE, WOOD, SHADE])
    for f in bulwark.faces:
        at = f.calc_center_median()
        if f.normal.z > 0.8 and at.z < rail(at.y) - 0.1:
            f.material_index = ink(DECK)
    m.add('trim', bulwark, 50)
    # Two black rubbing strakes, one along the belt and one just under the rail.
    for line, down in ((BELT, 0.0), (TOP, 0.17)):
        x, y, z = spot(line, -1)
        # Round the stern the two sides meet.
        rings = [[Vector((0, y + out, z - down + up)) for out, up in ((0.05, -0.035), (-0.035, -0.02), (-0.035, 0.02), (0.05, 0.035))]]
        for t in ALONG[1:-1]:
            x, y, z = spot(line, t)
            z -= down
            rings.append([Vector((x - 0.05, y, z - 0.035)), Vector((x + 0.035, y, z - 0.02)), Vector((x + 0.035, y, z + 0.02)), Vector((x - 0.05, y, z + 0.035))])
        m.add('trim', mirrored(sweep(rings, BLACK)), 80, casts=False)
    # The stem, a stout post that stands a little over the bow.
    m.add('trim', sweep([[Vector((dx, y + dy, z)) for dx, dy in ((-0.07, -0.16), (0.07, -0.16), (0.05, 0.05), (-0.05, 0.05))] for y, z in ((5.20, -0.3), (5.34, 0.1), (5.62, 1.2), (5.78, rail(BOW) + 0.14))], WHITE), 40)


def wheelhouse(m):
    """The wheelhouse aft, its front raked back a little, and behind it the casing over the engine."""
    y0, y1, foot, top = -2.75, -1.05, 0.65, 2.62
    body = prism(rounded([(y0, foot), (y1 + 0.16, foot), (y1, 1.5), (y1 - 0.12, top), (y0, top)], 1), -0.92, 0.92, WHITE)
    for v in body.verts:
        v.co.x *= 1 - 0.06 * max(0.0, v.co.z - 1.2)
    soften(body, 0.09, 1, where=lambda e: not runs(e, 0) and abs(e.verts[0].co.z - e.verts[1].co.z) > 0.2)
    m.add('trim', body, 40)
    roof = prism(rounded([(-0.98, y0 - 0.05, 0.1), (0.98, y0 - 0.05, 0.1), (0.98, y1 - 0.05, 0.22), (0.5, y1 + 0.16, 0.2), (-0.5, y1 + 0.16, 0.2), (-0.98, y1 - 0.05, 0.22)], 1), top - 0.02, top + 0.17, PAINT, ABOVE)
    m.add('roof', soften(roof, 0.05, 1, where=lambda e: min(v.co.z for v in e.verts) > top + 0.1), 40)
    # Three windows in front and one on either side, all with round corners, and a black door to port of the casing.
    for x in (-0.54, 0, 0.54):
        m.add('glass', pane((x, y1 - 0.055, 2.10), (-1, 0, 0), (0, -0.11, 1), 0.42, 0.62, 0.15, 0.02, GLASS, steps=2), SOFT)
    for side in (1, -1):
        m.add('glass', pane((side * 0.872, -1.62, 2.10), (0, side, 0), (-side * 0.06, 0, 1), 0.62, 0.58, 0.14, 0.02, GLASS, steps=2), SOFT)
        m.add('trim', pane((side * 0.895, -2.42, 1.62), (0, side, 0), (-side * 0.05, 0, 1), 0.50, 1.55, 0.06, 0.025, BLACK), SOFT, casts=False)
        m.add('glass', prism(rounded([(-3.38, 1.32), (-3.38, 1.54), (-3.60, 1.54), (-3.60, 1.32)], 1), side * 0.6, side * 0.755, GLASS), SOFT)
    casing = prism(rounded([(-3.98, foot), (y0 + 0.05, foot), (y0 + 0.05, 2.0), (-3.72, 1.92)], 1), -0.74, 0.74, WHITE)
    m.add('trim', soften(casing, 0.08, 1, where=lambda e: not runs(e, 0) and min(v.co.z for v in e.verts) > foot + 0.1), 40)
    for x, y, high in ((-0.42, -3.0, 3.15), (0.36, -3.45, 2.75)):
        m.add('trim', pipe([(x, y, 1.9), (x, y, high - 0.15), (x, y - 0.12, high), (x, y - 0.34, high + 0.06)], 0.062, STEEL, 7), 60)
    lifebuoy(m, (0.93, -2.42, 1.75), (1, 0, 0), ORANGE, 0.25, 0.055)
    # On the roof: the radar in its drum on a stand, a lamp, and an aerial.
    m.add('trim', pipe([(0.1, -2.1, top + 0.1), (0.1, -2.1, 3.12)], 0.05, BLACK, 5), 60)
    m.add('trim', move(lathe([(0, 0), (0.24, 0), (0.27, 0.08), (0.25, 0.22), (0, 0.26)], 10, WHITE, axis=2), (0.1, -2.1, 3.10)), 50)
    floodlight(m, (-0.55, -1.35, top + 0.28), (0, 1, -0.2), size=0.2)
    m.add('trim', pipe([(-0.7, -2.6, top + 0.1), (-0.7, -2.65, 4.3)], 0.012, BLACK, 4), 100, casts=False)


def rigging(m):
    """The mast forward with its two struts, crosstree and derrick, and the small mast aft."""
    foot = rail(2.0) - 0.2
    m.add('trim', pipe([(0, 2.0, foot), (0, 2.0, 3.6), (0, 1.98, 6.3)], 0.075, BUFF, 7), 60)
    m.add('trim', pipe([(0, 4.7, rail(4.7) - 0.16), (0, 2.05, 4.35)], 0.05, BUFF, 6), 60)
    m.add('trim', bar((0, 3.35, 2.93), (0, 2.0, 2.93), 0.06, 0.06, BUFF), SOFT)
    m.add('trim', pipe([(0, 1.86, foot + 0.35), (0, -0.35, 4.15)], 0.055, BUFF, 6), 60)
    m.add('trim', pipe([(0, -0.33, 4.12), (0, 1.98, 4.95)], 0.014, BLACK, 4), 100, casts=False)
    m.add('trim', pipe([(0, -0.35, 4.10), (0, -0.30, 1.75)], 0.014, BLACK, 4), 100, casts=False)
    m.add('trim', box((0.95, 0.08, 0.08), (0, 1.98, 6.28), BUFF), SOFT)
    m.add('trim', box((0.55, 0.07, 0.07), (0, 2.0, 4.75), BUFF), SOFT)
    m.add('trim', pipe([(0.2, 2.0, 5.55), (0.2, 2.0, 5.75)], 0.07, '#b3352c', 6), 60)
    m.add('trim', pipe([(0.60, -3.62, 1.86), (0.30, -2.85, 2.9), (0.0, -2.6, 3.4)], 0.03, BUFF, 5), 60)
    m.add('trim', pipe([(0, -2.6, 2.7), (0, -2.65, 5.0)], 0.045, BUFF, 6), 60)


def deck(m):
    """The rail round the foredeck, and what lies about: the hatch, rope, tubs, a heap of net and two buoys."""
    path = [spot(TOP, t, 0.07) for t in (0.36, 0.55, 0.74, 0.88)]
    for x, y, z in path:
        m.add('trim', mirrored(bar((x, y, z - 0.03), (x, y, z + 0.52), 0.045, 0.045, STEEL)), SOFT, casts=False)
    for up in (0.27, 0.53):
        line = [Vector((x, y, z + up)) for x, y, z in path]
        line += [Vector((-p.x, p.y, p.z)) for p in reversed(line)]
        m.add('trim', pipe([tuple(p) for p in line], 0.028, STEEL, 4), 70, casts=False)
    m.add('trim', soften(box((0.95, 0.75, 0.42), (0, 2.62, rail(2.62) + 0.02), WHITE), 0.05, 1), 40)
    coil = lathe([(0.12, 0), (0.30, 0), (0.33, 0.07), (0.29, 0.15), (0.12, 0.15)], 9, ROPE, axis=2)
    m.add('trim', move(coil, (0.38, 3.65, rail(3.65) - 0.17)), 60)
    # The hatch to the hold aft of the step, and fish tubs beside it.
    m.add('trim', soften(box((1.15, 0.95, 0.34), (0, 0.55, 0.70), WOOD), 0.04, 1), 40)
    for x, y, high, colour in ((-0.88, -0.35, 0.44, TUB), (0.86, -0.25, 0.44, TUB), (0.86, -0.25, 0.86, '#4d86a8')):
        m.add('trim', box((0.52, 0.80, 0.40), (x, y, 0.33 + high), colour), 40)
    for x, y in ((-1.0, 0.75), (-0.92, 1.2)):
        buoy = lathe([(0, -0.24), (0.15, -0.19), (0.23, -0.03), (0.17, 0.14), (0.05, 0.24), (0, 0.24)], 8, ORANGE, axis=2)
        m.add('trim', move(buoy, (x, y, 0.80)), 60)
    m.add('trim', move(lathe([(0, 0), (0.42, 0), (0.36, 0.16), (0.2, 0.28), (0, 0.30)], 9, '#3f7f72', axis=2), (0.95, 0.95, 0.54)), 60)
    # Old tyres hang along both sides against the quay.
    several(m, 'tyre', lambda k: k.add('trim', lathe([(0.13, -0.07), (0.26, -0.08), (0.29, 0), (0.26, 0.08), (0.13, 0.07)], 10, BLACK, axis=0), 60), [(side * (half(y, *TOP[1:]) + 0.06), y, rail(y) - 0.42) for side in (1, -1) for y in (-2.2, 1.6)])


def build(m):
    if m.far:
        return
    hull(m)
    wheelhouse(m)
    rigging(m)
    deck(m)


make('prop', build, __file__, paintable=False)
