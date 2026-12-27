# The fjord's car ferry: a double-ended one of today, alike at both ends, with an open deck for the cars
# between two long casings. Its hull is fine at the water and flares out to a broad square deck at either
# end; the wheelhouse stands on the starboard casing with windows all round, leaning out at the top, and the
# exhausts and the rescue boat on the port one. The hull is dark up to the foot of the white casings.
#
# Everything a car meets is where the game has it (see HULL in src/core/ferry.js): the deck 0.9 m over the
# water and 44 m long, clear for 5 m either side of the middle, its casings out to 6.6 m.
#
#   trim    the ship
#   glass   its windows
#   ramp    the plate at either end, its hinge at the end of the deck, lying out ahead: the game draws it twice
#
# Blender -b --factory-startup -P models/fjordferry.py
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403
from kit.vehicle.skin import FAR_PANE  # noqa: E402

WHITE, SHADE, NAVY, BOOT = '#f2efe6', '#d5d6cf', '#2b3a46', '#7d2f28'
RED, BLACK, DECK, YELLOW = '#b8352a', '#24282a', '#737872', '#d8b23c'
GLASS, DOOR, WALK, ORANGE = '#3f5559', '#8c9694', '#7f8a83', '#e2632e'
SOFT = 180

L, B, LANES, FLOOR, RAMP = 22.0, 6.6, 5.0, 0.9, 2.6
#: The top of the casings and of the bulwarks that run on from them to the ends.
ROOF, WALL = 3.3, 1.9


def deck_at(y):
    """How far out the edge of the deck is: straight along the middle, drawn in to little more than the ramp at the ends."""
    t = abs(y)
    return B if t < 13 else B - 1.18 * ((t - 13) / 9) ** 2.1


def water_at(y, tip, full):
    """The same lower down, where the hull runs in to a stem at `tip`."""
    t = min(abs(y), tip)
    start = 6.5
    return full if t < start else max(0.09, full * (1 - ((t - start) / (tip - start)) ** 2.0) ** 0.75)


def hull(m):
    """The hull: a stem under either end that leans in to the water, and the broad deck out over it."""
    levels = [
        # height, how far out the stem is, the half breadth
        (-1.15, 15.6, lambda y: water_at(y, 15.6, 5.1)),
        (0.10, 18.7, lambda y: water_at(y, 18.7, 6.32)),
        (0.36, 20.0, lambda y: 0.55 * water_at(y, 20.0, 6.5) + 0.45 * deck_at(y)),
        (0.52, 21.7, lambda y: deck_at(y) - 0.02),
        (FLOOR - 0.02, L, deck_at),
        (FLOOR, L - 0.02, lambda y: LANES),
        (FLOOR, L - 0.02, lambda y: LANES - 0.7),
    ]
    along = [1, 0.96, 0.90, 0.82, 0.71, 0.58, 0.40]
    if m.far:
        along = [1, 0.85, 0.62, 0.40]
        levels = [levels[k] for k in (0, 1, 3, 4, 5)]
    along = along + [-t for t in reversed(along)]
    rows = []
    for t in along:
        row = [(half(t * tip), t * tip, z) for z, tip, half in levels]
        rows.append(row)
    if m.far:
        colours = [BOOT, NAVY, NAVY, DECK]
    else:
        colours = [BOOT, NAVY, NAVY, NAVY, DECK, DECK]
    m.add('trim', loft(rows, colours), 32)
    ats = [21.98, 21.2, 19.8, 18, 15.6, 13]
    ats = ats + [-y for y in reversed(ats)]
    if m.far:
        return
    m.add('trim', strake(ats, deck_at, 0.56, 0.82, 0.13, BLACK), 60)
    for end in (1, -1):
        # The heavy rubber across the end of the deck, under the hinge of the ramp.
        m.add('trim', soften(box((10.3, 0.22, 0.34), (0, end * (L - 0.02), 0.60), BLACK), 0.07, 1), 50)


def casing(m):
    """The long casing on each side and the bulwark that runs on from it at either end, its upper corners rounded."""
    half = [(L - 0.05, FLOOR - 0.03), (L - 0.05, WALL, 0.28), (19.1, WALL, 0.5), (17.7, ROOF, 0.55)]
    if m.far:
        half = [p[:2] for p in half]
    outline = [(y, z, *r) for y, z, *r in half] + [(-y, z, *r) for y, z, *r in reversed(half)]
    side = prism(rounded(outline, 1 if m.far else 3), 0, 1, WHITE)
    slice_at(side, 1, [y for a in ((13, 18) if m.far else (13, 15.6, 17.9, 19.9, 21.2)) for y in (a, -a)])
    # The foot of the wall is shaded by the deck, and only the foot; outside, the dark of the hull goes on up to a thin red line.
    if not m.far:
        slice_at(side, 2, [FLOOR + 0.42], lambda f: f.normal.x < -0.9)
    slice_at(side, 2, [1.62] if m.far else [1.62, 1.70], lambda f: f.normal.x > 0.9)
    paint(side, NAVY, lambda p: p.x > 0.99 and p.z < 1.62)
    paint(side, RED, lambda p: p.x > 0.99 and 1.62 < p.z < 1.70)
    if not m.far:
        # Before it is bent, so that every edge along it is one straight one.
        soften(side, 0.06, 1, where=lambda e: min(v.co.z for v in e.verts) > FLOOR + 0.8 and not runs(e, 0) and 1.2 < e.calc_face_angle(0) < 1.9)
        paint(side, WALK, lambda p: p.z > ROOF - 0.01 and 0.1 < p.x < 0.9)
    for v in side.verts:
        v.co.x = LANES + v.co.x * (deck_at(v.co.y) - 0.035 - LANES)
    m.add('trim', mirrored(side), 40)
    if m.far:
        for x in (1, -1):
            m.add('trim', box((0.06, 26, 0.72), (x * (B - 0.04), 0, 2.42), FAR_PANE))
        return
    # A rail for wheels along the foot of both walls, and yellow where the casing's end meets the cars.
    m.add('trim', mirrored(box((0.09, 2 * L - 0.6, 0.15), (LANES - 0.03, 0, FLOOR + 0.22), YELLOW)), SOFT, casts=False)
    for end in (1, -1):
        m.add('trim', mirrored(box((0.03, 0.34, 1.15), (LANES - 0.008, end * 18.0, 1.95), YELLOW)), SOFT, casts=False)


def openings(m):
    """The windows of the two saloons, and what is on the walls beside the cars: doors, windows, air, hoses."""
    if m.far:
        return
    outside = [((side * (B - 0.035), y, 2.42), (0, side, 0)) for side in (1, -1) for y in [-13.2 + 2.4 * k for k in range(12) if k not in (5, 6)] + [0]]
    # Outside: long windows two by two, but in the middle, where the engines breathe.
    several(m, 'saloon', lambda k: window(k, (0, 0, 0), *FACE, 2.0, 0.78, GLASS, 0.15, None, steps=2), [wall(*p) for p in outside if p[0][1]])
    several(m, 'air', lambda k: louvre(k, (0, 0, 0), *FACE, 2.6, 0.72, SHADE, BLACK, 4), [wall(*p) for p in outside if not p[0][1]])
    # Inside, along the cars: doors, windows, air, and a hose in its red box. Lamps under the edge of the roof.
    inside = lambda z, *ys: [wall((side * LANES, y, z), (0, -side, 0)) for side in (1, -1) for y in ys]  # noqa: E731
    several(m, 'door', lambda k: door(k, (0, 0, 0), (1, 0, 0), DOOR, 0.88, 1.92, GLASS), inside(FLOOR, -13.6, 0, 13.6))
    several(m, 'window', lambda k: window(k, (0, 0, 0), *FACE, 1.7, 0.66, GLASS, 0.14, steps=2), inside(2.36, -9.6, -7.4, 7.4, 9.6))
    several(m, 'vents', lambda k: louvre(k, (0, 0, 0), *FACE, 1.5, 0.8, SHADE, BLACK, 4), inside(2.3, -3.6, 3.6))

    def hose(k):
        k.add('trim', pane((0, 0, 0), *FACE, 0.62, 0.66, 0.06, 0.13, '#c23a2c'), SOFT)
        k.add('trim', pane((0, 0, 0), *FACE, 0.36, 0.36, 0.11, 0.145, '#e9e4d6'), SOFT)

    several(m, 'hose', hose, inside(1.98, -16.1, 5.4))
    several(m, 'lamp', lambda k: k.add('trim', pane((0, 0, 0), *FACE, 0.46, 0.12, 0, 0.07, '#f6efd2'), SOFT), inside(3.02, -11.9, -1.6, 1.6, 11.9))
    # The boxes for the waistcoats.
    several(m, 'box', lambda k: k.add('trim', box((0.34, 1.15, 0.62), (0, 0, 0), '#e8e5da')), [(side * (LANES - 0.14), y, 1.52) for side in (1, -1) for y in (-5.4, 16.1)])


def wheelhouse(m):
    """The bridge on the starboard casing, the same looking either way: a low house, a band of windows leaning out,
    and a roof over it, with a wing out over the side."""
    low, sill, head = ROOF - 0.03, 4.12, 4.92
    plan = oval(4.98, 6.95, -2.75, 2.75, 0 if m.far else 0.42, 3)
    body = prism(plan, low, sill, WHITE, ABOVE)
    if not m.far:
        slice_at(body, 2, [3.60, 3.76])
        paint(body, RED, lambda p: 3.6 < p.z < 3.76)
    m.add('trim', body, 40)
    lean = 0.14
    wide = bulge(plan, -0.035)
    posts = []
    for y in (-2.33, -1.4, -0.47, 0.47, 1.4, 2.33):
        posts += [(4.98 + 0.035, y, -1, 0), (6.95 - 0.035, y, 1, 0)]
    for x in (5.4, 6.0, 6.53):
        posts += [(x, 2.75 - 0.035, 0, 1), (x, -2.75 + 0.035, 0, -1)]
    screen(m, wide, sill - 0.01, head, lean, FAR_PANE if m.far else GLASS, WHITE, posts, 0.085, 0.05)
    roof = prism(oval(4.80, 7.30, -3.12, 3.12, 0 if m.far else 0.5, 3), head - 0.01, head + 0.17, WHITE, ABOVE)
    if not m.far:
        soften(roof, 0.05, 1)
    m.add('trim', roof, 40)
    cap = prism(oval(4.98, 7.12, -2.94, 2.94, 0 if m.far else 0.42, 3), head + 0.15, head + 0.215, RED, ABOVE)
    m.add('trim', cap, 40)
    # The mast.
    mast = (6.36, 0.0)
    if m.far:
        m.add('trim', bar((*mast, head), (*mast, 7.0), 0.16, 0.16, WHITE))
        return
    # The wing: a lookout's place out over the side with a bulwark round it, on two brackets.
    m.add('trim', box((0.60, 2.36, 0.07), (7.08, 0, 3.30), SHADE), 40)
    wing = prism(rounded([(6.9, -1.15), (7.34, -1.15, 0.12), (7.34, 1.15, 0.12), (6.9, 1.15), (6.9, 1.08), (7.27, 1.08, 0.08), (7.27, -1.08, 0.08), (6.9, -1.08)], 2), 3.32, 4.1, WHITE, ABOVE)
    m.add('trim', wing, 40)
    for y in (-0.8, 0.8):
        m.add('trim', prism([(6.5, 2.86), (6.58, 2.86), (7.3, 3.24), (7.3, 3.28), (6.5, 3.28)], y - 0.04, y + 0.04, SHADE, FRONT), 40)
    x, y = mast
    m.add('trim', pipe([(x, y, head + 0.1), (x, y, 7.1)], 0.075, WHITE, 6), 60)
    for dy in (-0.55, 0.55):
        m.add('trim', pipe([(x, y + dy, head + 0.15), (x, y, 6.35)], 0.035, WHITE, 5), 60)
    m.add('trim', box((0.10, 1.5, 0.07), (x, y, 6.42), WHITE), SOFT)
    m.add('trim', box((0.42, 0.42, 0.05), (x - 0.24, y, 6.02), WHITE), SOFT)
    m.add('trim', pipe([(x - 0.24, y, 6.04), (x - 0.24, y, 6.2)], 0.08, SHADE, 8), 60)
    m.add('trim', radar((x - 0.24, y, 6.27), 1.25), 60)
    for dy, colour in ((-0.68, '#b3352c'), (0.68, '#3f8f5c'), (0, '#f3ecd2')):
        m.add('trim', pipe([(x, y + dy, 6.44), (x, y + dy, 6.58)], 0.055, colour, 6), 60)
    for y in (-2.55, 2.55):
        m.add('trim', pipe([(5.2, y, head + 0.18), (5.2, y, head + 1.6)], 0.012, BLACK, 4), 100, casts=False)
        floodlight(m, (6.1, y * 1.02, head + 0.34), (0, y, -0.25))
    # A dome over the aerial that listens to the sky.
    m.add('trim', move(dome(0.20, 0.44, WHITE), (5.45, -1.6, head + 0.2)), 60)


def portside(m):
    """The exhausts in their red casing, and the rescue boat in its cradle with an arm to swing it out."""
    x = -5.8
    if m.far:
        m.add('trim', box((1.1, 2.2, 1.6), (x, 0, 4.05), RED), 40)
        m.add('trim', box((1.12, 2.22, 0.42), (x, 0, 4.98), BLACK), 40)
        return
    plan = oval(x - 0.55, x + 0.55, -1.12, 1.12, 0.34, 3)
    stack = prism(plan, ROOF - 0.03, 5.12, RED, ABOVE)
    slice_at(stack, 2, [4.02, 4.30, 4.74])
    soften(stack, 0.05, 1, where=lambda e: min(v.co.z for v in e.verts) > 5.1)
    paint(stack, WHITE, lambda at: 4.02 < at.z < 4.30)
    paint(stack, BLACK, lambda at: at.z > 4.74)
    m.add('trim', stack, 40)
    for y in (-0.5, 0.5):
        m.add('trim', pipe([(x, y, 5.05), (x, y, 5.42)], 0.15, '#4b4f50', 7), 60)
        m.add('trim', pipe([(x, y, 5.40), (x, y, 5.428)], 0.115, BLACK, 6), 60, casts=False)
    for side in (1, -1):
        louvre(m, (x + side * 0.55, 0, 3.70), (0, side, 0), (0, 0, 1), 1.1, 0.42, '#8f2a22', BLACK, 4)
    # The rescue boat: a small rigid one with a fat orange tube round it.
    y0, z0 = -7.2, ROOF + 0.42
    rows = []
    for t in (-1.7, -1.62, -0.6, 0.6, 1.25, 1.65, 1.78):
        k = max(0.0, 1 - max(0.0, (t - 0.2) / 1.6) ** 2.4)
        half = 0.60 * max(0.16, k)
        lift = 0.22 * max(0.0, (t - 0.2) / 1.6) ** 2
        rows.append([(0, y0 + t, z0 - 0.30 + lift * 1.6), (half * 0.55, y0 + t, z0 - 0.16 + lift), (half, y0 + t, z0 + lift), (half * 1.08, y0 + t, z0 + 0.13 + lift), (half, y0 + t, z0 + 0.25 + lift), (half * 0.74, y0 + t, z0 + 0.22 + lift), (half * 0.66, y0 + t, z0 + 0.07 + lift)])
    m.add('trim', move(loft(rows, ['#d9d9d2', '#d9d9d2', ORANGE, ORANGE, ORANGE, ORANGE]), (x, 0, 0)), 50)
    m.add('trim', soften(box((0.42, 0.42, 0.42), (x, y0 - 0.3, z0 + 0.28), '#3a4043'), 0.05, 1), SOFT)
    m.add('trim', soften(box((0.30, 0.34, 0.62), (x, y0 - 1.82, z0 + 0.18), '#2b3135'), 0.06, 1), SOFT)
    for y in (y0 - 1.0, y0 + 0.9):
        m.add('trim', box((0.95, 0.09, 0.30), (x, y, ROOF + 0.12), SHADE), SOFT)
    davit(m, (x + 0.12, y0 + 2.35, ROOF), (-0.12, -1.6), 2.0)


def walks(m):
    """What stands along the top of both casings, and the lamps and bollards at the ends."""
    if m.far:
        return
    several(m, 'raft', lambda k: raft(k, (0, 0, 0), 1.32, 0.33), [(5.8, y, ROOF) for y in (-7.6, -6.0, 6.0, 7.6)] + [(-5.8, y, ROOF) for y in (5.6, 7.2)])
    several(m, 'vent', lambda k: vent(k, (0, 0, 0), 0.72, 0.12), [(side * 5.45, y, ROOF - 0.02) for side in (1, -1) for y in (-11.6, 11.6)])
    several(m, 'bollards', lambda k: bollards(k, (0, 0, 0), BLACK), [(side * 5.62, end * 19.9, WALL - 0.02) for side in (1, -1) for end in (1, -1)])

    def chest(k):
        k.add('trim', soften(box((0.85, 1.25, 0.72), (0, 0, 0.34), WHITE), 0.06, 1), 60)
        k.add('trim', box((0.95, 1.35, 0.07), (0, 0, 0.73), SHADE), SOFT)

    several(m, 'chest', chest, [(side * 6.0, y, ROOF) for side in (1, -1) for y in (-13.6, 13.6)])
    for side in (1, -1):
        for end in (1, -1):
            # A post on the end of the casing, with lamps for the deck and one that tells the cars to wait.
            at = (side * 5.95, end * 17.0)
            m.add('trim', pipe([(*at, ROOF - 0.05), (*at, 6.0)], 0.07, WHITE, 7), 60)
            m.add('trim', box((0.42, 0.10, 0.07), (at[0] - side * 0.18, at[1], 5.92), WHITE), SOFT)
            floodlight(m, (at[0] - side * 0.36, at[1], 5.84), (-side * 0.7, end * 0.25, -0.65))
            floodlight(m, (at[0], at[1] + end * 0.12, 5.6), (0, end, -0.4))
            m.add('trim', box((0.16, 0.16, 0.46), (side * 5.22, end * 17.0, ROOF + 0.25), BLACK), SOFT)
            m.add('trim', pane((side * 5.22, end * 17.08, ROOF + 0.36), (-end, 0, 0), (0, 0, 1), 0.10, 0.10, 0, 0.012, '#d2402e'), SOFT, casts=False)
            m.add('trim', pane((side * 5.22, end * 17.08, ROOF + 0.17), (-end, 0, 0), (0, 0, 1), 0.10, 0.10, 0, 0.012, '#4f7a5c'), SOFT, casts=False)


def build(m):
    hull(m)
    casing(m)
    wheelhouse(m)
    portside(m)
    openings(m)
    walks(m)
    ramp(m, (0, L, FLOOR), LANES, RAMP)


make('traffic', build, __file__, paintable=False)
