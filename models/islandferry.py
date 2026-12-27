# The island's car ferry: a sea-going one of the 1990s, shorter and taller than the fjord's. White sides run
# the whole length of it and rise at the bow, a broad blue band with the saloon's windows in it runs round them,
# the hull is blue at the water, and the whole front of the bow is a visor that lifts over the ship like a
# helmet's before the ramp behind it comes down. The bridge stands up on the starboard side and leans forward.
#
# Everything a car meets is where the game has it (see ISLAND_HULL in src/core/ferry.js): the deck 0.9 m over the
# water and 32 m long, clear for 5 m either side of the middle, with a ramp hinged at its very edge at either end.
#
#   trim     the ship
#   glass    its windows
#   ramp     the plate cars drive on over, lying out ahead of its hinge
#   visor    the bow's front, hinged at its top; it turns up by 1.45 radians
#
# Blender -b --factory-startup -P models/islandferry.py
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403
from kit.vehicle.skin import FAR_PANE  # noqa: E402

WHITE, SHADE, BLUE, BOOT = '#f4f1e8', '#d8d9d2', '#2f6198', '#7d2f28'
BLACK, DECK, WALK, YELLOW, GREEN = '#24282a', '#6f746f', '#6f8a7c', '#e0b43a', '#8a9a90'
GLASS, DOOR, ORANGE, RED = '#34505a', '#8c9694', '#e2632e', '#c23a2c'
SOFT = 180

L, B, LANES, FLOOR, RAMP = 16.0, 6.6, 5.0, 0.9, 2.6
#: The top of the sides, of the bow where the visor hangs, and of the low bulwark aft.
ROOF, BOW, WALL = 4.5, 5.8, 2.0
#: Where the visor's hinge is, how far it reaches ahead of it and to either side, and where its foot is.
HINGE, REACH, SPAN, FOOT = 5.9, 2.15, 5.42, 0.44


def side_at(y):
    """How far out the ship's side is at the deck: drawn in at the bow to the edge of the visor, and a little aft."""
    if y > 8:
        return B - (B - 5.5) * ((y - 8) / (L - 8)) ** 2.2
    return B - 0.35 * max(0.0, (-y - 11) / (L - 11)) ** 2


def nose(x, reach, span=SPAN):
    """How far ahead of the hinge the round of the bow is, `x` out from the middle."""
    return reach * max(0.0, 1 - (abs(x) / span) ** 3) ** (1 / 3)


def hull(m):
    """The hull below the deck, with a true bow: sharp at the water, and flared out to the full breadth above it."""
    def fine(y, tip, full):
        t = max(0.0, (y - 4) / (tip - 4))
        aft = max(0.0, (-y - 10) / (L - 10))
        return max(0.05, full * max(0.0, 1 - t**2.1) ** 0.8) * (1 - 0.10 * aft**2)

    along = [-1, -0.88, -0.7, -0.3, 0.25, 0.5, 0.7, 0.85, 0.94, 1] if not m.far else [-1, -0.7, 0.25, 0.7, 1]
    levels = [
        (-1.15, 14.2, -14.9, lambda y: fine(y, 14.2, 5.5)),
        (0.02, 16.6, -15.7, lambda y: fine(y, 16.6, 6.35)),
        (0.36, 16.75, -L, lambda y: 0.35 * fine(y, 16.75, 6.5) + 0.65 * side_at(min(y, L))),
        (0.80, L - 0.02, -L, side_at),
        (FLOOR - 0.02, L - 0.02, -L, side_at),
    ]
    rows = []
    for t in along:
        rows.append([(half(t * (tip if t > 0 else -aft)), t * (tip if t > 0 else -aft), z) for z, tip, aft, half in levels])
    solid = loft(rows, [BOOT, BLUE, BLUE, BLUE])
    paint(solid, DECK, lambda p: p.z > FLOOR - 0.03)
    m.add('trim', solid, 34)
    # What the visor shuts down on to: the hull carried on in a round ahead of the ramp's hinge.
    count = 6 if m.far else 14
    rings = []
    for k in range(count + 1):
        x = -SPAN + 2 * SPAN * k / count
        rings.append([Vector((x * a, L - 0.3 + (0.3 + nose(x, reach)) * b, z)) for z, reach, a, b in ((FOOT - 0.03, 0, 1, 0), (-0.5, 0, 0.7, 0), (-0.5, 0.7, 0.7, 1), (0.0, 1.0, 0.82, 1), (FOOT - 0.03, 1.40, 0.97, 1))])
    m.add('trim', sweep(rings, BLUE), 34)
    if m.far:
        # The visor itself moves, and is always drawn as it is.
        return
    ats = [15.9, 14.6, 13, 11, 8, -11, -13.4, -15.98]
    m.add('trim', strake(ats, side_at, 0.86, 1.10, 0.12, BLACK), 60)
    m.add('trim', soften(box((10.3, 0.20, 0.32), (0, -L - 0.02, 0.62), BLACK), 0.07, 1), 50)


def sides(m):
    """The two sides: a wall along the cars and the ship's own side outside it, with a deck on top. Forward they rise to
    where the visor hangs, aft they step down to a low bulwark."""
    # Their fore ends stand a hand's breadth back from the edge of the hull.
    outline = [(L - 0.10, FLOOR - 0.03), (L - 0.10, BOW, 0.25), (12.6, BOW, 1.1), (10.9, ROOF, 1.1), (-13.4, ROOF, 0.6), (-14.4, WALL, 0.6), (-L + 0.05, WALL, 0.28), (-L + 0.05, FLOOR - 0.03)]
    if m.far:
        outline = [p[:2] for p in outline]
    solid = prism(rounded(outline, 1 if m.far else 3), 0, 1, WHITE)
    slice_at(solid, 1, (8, 13) if m.far else (8, 9.6, 11, 13, 14.6, -11, -13.4, -14.9))
    outer = lambda f: f.normal.x > 0.9  # noqa: E731
    if not m.far:
        slice_at(solid, 2, [FLOOR + 0.42], lambda f: f.normal.x < -0.9)
    # The band ends in a slant at the bow, as if the wind had cut it.
    slice_at(solid, 2, [1.32, 2.62, 3.50], outer)
    slash(solid, 9.2, 2.62, 1.3, outer)
    slash(solid, -12.9, 2.62, 0.3, outer)
    paint(solid, BLUE, lambda p: p.x > 0.99 and (p.z < 1.32 or 2.62 < p.z < 3.50 and -12.9 + 0.3 * (p.z - 2.62) < p.y < 9.2 + 1.3 * (p.z - 2.62)))
    if not m.far:
        soften(solid, 0.06, 1, where=lambda e: min(v.co.z for v in e.verts) > FLOOR + 0.8 and not runs(e, 0) and 1.2 < e.calc_face_angle(0) < 1.9)
        paint(solid, GREEN, lambda p: p.z > ROOF - 0.01 and 0.1 < p.x < 0.9 and p.y < 11)
    for v in solid.verts:
        # The top leans in a little over the band, and at the bow the side flares out from its foot.
        out = side_at(v.co.y) - 0.03
        flare = 0.22 * max(0.0, (v.co.y - 9) / (L - 9)) * max(0.0, 1 - (v.co.z - 0.8) / 4.0) ** 1.5
        v.co.x = LANES + v.co.x * (out - flare - LANES)
    m.add('trim', mirrored(solid), 40)
    if m.far:
        for x in (1, -1):
            m.add('trim', box((0.08, 19, 0.5), (x * (B - 0.04), -2.5, 3.06), FAR_PANE))
        return
    m.add('trim', mirrored(box((0.09, 2 * L - 0.7, 0.15), (LANES - 0.03, 0, FLOOR + 0.22), YELLOW)), SOFT, casts=False)
    for y in (13.4, -14.7):
        m.add('trim', mirrored(box((0.03, 0.34, 1.1), (LANES - 0.008, y, 1.95), YELLOW)), SOFT, casts=False)
    for side in (1, -1):
        # What the visor's arms are hinged between.
        for x in (5.12, 5.56):
            m.add('trim', soften(prism([(L - 0.95, BOW - 0.1), (L + 0.02, BOW - 0.35), (L + 0.10, HINGE + 0.10), (L - 0.12, HINGE + 0.22), (L - 0.42, HINGE + 0.14)], side * x - 0.05, side * x + 0.05, WHITE), 0.02, 1), SOFT)


def visor(m):
    """The front of the bow in one piece: a round shell, raked ahead at its top, hollow behind, with a lid over it and
    an arm back to the hinge on either side. Its hinge is on its own origin."""
    if m.far:
        return
    count = 16
    levels = [(-HINGE + FOOT, 1.42), (-3.9, 1.62), (-2.5, 1.82), (-1.2, 1.98), (-0.16, REACH)]
    rings = []
    for k in range(count + 1):
        # Closer together where it turns, at the sides.
        t = -1 + 2 * k / count
        x = SPAN * (1 - (1 - abs(t)) ** 1.6) * (1 if t > 0 else -1)
        outer, inner = [], []
        for z, reach in levels:
            # Its sides come in towards its foot as the ship's do.
            wide = 1 - 0.040 * (z / -HINGE)
            outer.append(Vector((x * wide, nose(x, reach), z)))
            inner.append(Vector((x * 0.965 * wide, max(0.0, nose(x, reach) - 0.17), z)))
        rings.append(outer + [Vector((x * 0.93, max(0.0, nose(x, REACH) - 0.16), 0.02))] + [Vector((x * 0.9, max(0.0, nose(x, REACH) - 0.30), -0.10))] + inner[::-1])
    shell = sweep(rings, WHITE)
    slice_at(shell, 2, [1.32 - HINGE, 2.62 - HINGE, 3.50 - HINGE], lambda f: f.normal.y > 0.2 or abs(f.normal.x) > 0.6)
    paint(shell, BLUE, lambda p: p.z < 1.32 - HINGE)
    for f in shell.faces:
        # What faces back, to the ramp behind it.
        if f.normal.dot(Vector((f.calc_center_median().x * 0.3, 1, 0))) < -0.05 and f.calc_center_median().z < -0.12:
            f.material_index = ink(GREEN)
    # The lid over its top.
    lid = [(-SPAN * 0.93 + 2 * SPAN * 0.93 * k / count, 0) for k in range(count + 1)]
    lid = [(x, max(0.0, nose(x / 0.93, REACH) - 0.10)) for x, _ in lid]
    join(shell, soften(prism([(5.0, -0.12), *[(x, max(-0.12, y)) for x, y in reversed(lid)][1:-1], (-5.0, -0.12)], -0.13, 0.035, WHITE, ABOVE), 0.03, 1))
    for side in (1, -1):
        x = side * 5.34
        join(shell, soften(prism([(-0.62, -0.13), (-0.40, 0.14), (0.10, 0.16), (1.0, -0.10), (0.7, -0.42), (0.0, -0.40)], x - 0.13, x + 0.13, SHADE), 0.03, 1))
        join(shell, pipe([(x - 0.30, 0, 0), (x + 0.30, 0, 0)], 0.09, '#4b5254', 8))
    # Frames across the hollow of it.
    for z, reach in ((-1.5, 1.88), (-2.9, 1.70), (-4.3, 1.52)):
        join(shell, prism([(x, nose(x / 0.93, reach) - 0.10) for x in (4.6, 3.6, 2.2, 0.7, -0.7, -2.2, -3.6, -4.6)] + [(x, max(0.0, nose(x / 0.93, reach) - 0.40)) for x in (-4.4, -3.4, -2.1, 0, 2.1, 3.4, 4.4)], z - 0.05, z + 0.05, SHADE, ABOVE))
    m.stand('visor', shell, (0, L, HINGE), 38)


def bridge(m):
    """The bridge on the starboard side: a cabin with a slanting front, over it the bridge itself leaning out
    forward with a band of windows round it, and a raked mast with a white dome."""
    x0, x1 = 5.02, 7.16
    few = m.far
    low = prism(rounded([(-1.95, ROOF - 0.03), (5.85, ROOF - 0.03), (4.65, 6.62), (-1.95, 6.62)], 1), x0, x1, WHITE)
    if not few:
        slice_at(low, 2, [4.98, 5.86])
        soften(low, 0.10, 2, where=lambda e: not runs(e, 0) and abs(e.verts[0].co.z - e.verts[1].co.z) > 0.2)
        paint(low, BLUE, lambda p: 4.98 < p.z < 5.86)
    m.add('trim', low, 40)
    sill, head = 7.16, 7.98
    # The corners in front are cut, for a view ahead along the ship's side.
    plan = [(7.34, -0.9), (7.34, 4.05), (6.75, 4.72), (5.5, 4.72), (4.92, 4.05), (4.92, -0.9)]
    floor = [(x0 + 0.02, -0.98), (x0 + 0.02, 4.3), (x1 - 0.02, 4.3), (x1 - 0.02, -0.98)]
    body = sweep([[Vector((min(x1, max(x0, x)), y - 0.35 if y > 0 else y, 6.58)) for x, y in plan], [Vector((x, y, 6.92)) for x, y in plan], [Vector((x, y, sill)) for x, y in plan]], WHITE)
    m.add('trim', body, 34)
    m.add('trim', prism(floor, 6.60, 6.66, SHADE, ABOVE), 40)
    posts = []
    for y in (-0.72, 0.5, 1.7, 2.9, 3.95):
        posts += [(7.31, y, 1, 0), (4.95, y, -1, 0)]
    for x in (5.55, 6.12, 6.70):
        posts.append((x, 4.69, 0, 1))
    for x in (5.7, 6.55):
        posts.append((x, -0.87, 0, -1))
    screen(m, bulge(plan, -0.03), sill - 0.01, head, 0.16, FAR_PANE if few else GLASS, BLUE, posts, 0.10, 0.05)
    roof = prism(bulge(plan, 0.36), head - 0.01, head + 0.17, WHITE, ABOVE)
    if not few:
        soften(roof, 0.05, 1)
    m.add('trim', roof, 40)
    m.add('trim', prism(bulge(plan, 0.12), head + 0.15, head + 0.24, WHITE, ABOVE), 40)
    x, y, foot = 6.05, 0.2, head + 0.2
    if few:
        m.add('trim', bar((x, y, foot), (x, y - 0.5, 10.6), 0.2, 0.3, WHITE))
        return
    # The mast leans back, as wide as a man at its foot, with a platform ahead of it for the radar.
    mast = sweep([[Vector((x + a * w, yy + b * d, z)) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, yy, w, d in ((foot, y + 0.35, 0.26, 0.55), (9.4, y - 0.05, 0.16, 0.28), (10.35, y - 0.35, 0.10, 0.16))], WHITE)
    m.add('trim', mast, 40)
    m.add('trim', soften(box((0.75, 1.0, 0.07), (x, y + 0.72, 9.0), WHITE), 0.02, 1), SOFT)
    m.add('trim', pipe([(x, y + 0.85, 9.0), (x, y + 0.85, 9.2)], 0.09, SHADE, 8), 60)
    m.add('trim', radar((x, y + 0.85, 9.28), 1.4), 60)
    m.add('trim', box((1.7, 0.08, 0.08), (x, y - 0.22, 9.95), WHITE), SOFT)
    for dx, colour in ((-0.8, '#b3352c'), (0.8, '#3f8f5c')):
        m.add('trim', pipe([(x + dx, y - 0.22, 9.97), (x + dx, y - 0.22, 10.13)], 0.06, colour, 6), 60)
    m.add('trim', move(dome(0.36, 0.76, WHITE, 12), (x, y - 0.38, 10.33)), 60)
    m.add('trim', move(dome(0.24, 0.5, WHITE, 10), (5.35, -0.5, foot)), 60)
    # The searchlight, brass-coloured, and two whips.
    m.add('trim', pipe([(6.9, 3.9, foot), (6.9, 3.9, foot + 0.2)], 0.05, '#4b5254', 6), 60)
    m.add('trim', pipe([(6.9, 3.68, foot + 0.34), (6.9, 4.08, foot + 0.34)], 0.17, YELLOW, 9), 60)
    for x in (5.2, 7.0):
        m.add('trim', pipe([(x, -0.7, foot), (x, -0.8, foot + 1.9)], 0.014, BLACK, 4), 100, casts=False)


def openings(m):
    """The windows, doors and all else that lies on the ship's sides and on the walls beside the cars."""
    if m.far:
        return
    outside = lambda z, *ys: [wall((side * (B - 0.03), y, z), (0, side, 0)) for side in (1, -1) for y in ys]  # noqa: E731
    several(m, 'saloon', lambda k: window(k, (0, 0, 0), *FACE, 1.45, 0.60, GLASS, 0.14, None, steps=2), outside(3.06, *[-10.6 + 2.05 * k for k in range(9)]))
    several(m, 'port', lambda k: porthole(k, (0, 0, 0), *FACE, 0.21, GLASS, SHADE, 8), outside(1.95, -10.4, -7.6, -4.8, 4.8, 7.4))
    several(m, 'air', lambda k: louvre(k, (0, 0, 0), *FACE, 2.0, 0.66, SHADE, BLACK, 4), outside(1.98, 0))
    cabin = [wall((7.16, y, 5.42), (0, 1, 0)) for y in (-0.9, 0.9, 2.7)] + [wall((5.02, y, 5.42), (0, -1, 0)) for y in (0.3, 2.7)]
    several(m, 'cabin', lambda k: window(k, (0, 0, 0), *FACE, 1.2, 0.58, GLASS, 0.14, None, steps=2), cabin)
    m.add('glass', pane((6.09, 5.38, 5.36), (-1, 0, 0), (0, -0.50, 1), 1.5, 0.62, 0.14, 0.02, GLASS, steps=2), SOFT)
    inside = lambda z, *ys: [wall((side * LANES, y, z), (0, -side, 0)) for side in (1, -1) for y in ys]  # noqa: E731
    several(m, 'door', lambda k: door(k, (0, 0, 0), (1, 0, 0), DOOR, 0.88, 1.92, GLASS), [*inside(FLOOR, -11.4, 4.6), wall((5.02, -1.0, ROOF), (0, -1, 0))])
    several(m, 'window', lambda k: window(k, (0, 0, 0), *FACE, 1.7, 0.66, GLASS, 0.14, steps=2), inside(2.5, -8.2, -5.9, 7.4))
    several(m, 'vents', lambda k: louvre(k, (0, 0, 0), *FACE, 1.6, 0.8, SHADE, BLACK, 4), inside(2.6, -1.0))

    def hose(k):
        k.add('trim', pane((0, 0, 0), *FACE, 0.62, 0.66, 0.06, 0.13, RED), SOFT)
        k.add('trim', pane((0, 0, 0), *FACE, 0.36, 0.36, 0.11, 0.145, '#e9e4d6'), SOFT)

    several(m, 'hose', hose, inside(1.98, 2.6))
    several(m, 'lamp', lambda k: k.add('trim', pane((0, 0, 0), *FACE, 0.46, 0.12, 0, 0.07, '#f6efd2'), SOFT), inside(3.9, -9.6, -3.4, 2.6, 8.8))
    several(m, 'box', lambda k: k.add('trim', box((0.34, 1.15, 0.62), (0, 0, 0), '#e8e5da')), [(side * (LANES - 0.14), 10.2, 1.52) for side in (1, -1)])

    # The anchor lies up against the flare of the bow.
    def anchor(k):
        k.add('trim', pane((0, 0, 0), *FACE, 0.8, 0.8, 0.16, 0.05, BLACK, steps=2), SOFT)
        k.add('trim', bar((0, -0.11, -0.32), (0, -0.11, 0.30), 0.10, 0.10, '#5e676b'), SOFT)
        k.add('trim', pipe([(-0.29, -0.13, -0.10), (0, -0.13, -0.35), (0.29, -0.13, -0.10)], 0.065, '#5e676b', 5), 60)

    x = side_at(13.6) - 0.10
    several(m, 'anchor', anchor, [wall((side * x, 13.6, 2.05), (-0.27, side, 0)) for side in (1, -1)])


def topside(m):
    """What stands on top of the two sides: the funnel and the lifeboat to port, rafts, air pipes and bollards."""
    x, y = -5.8, -3.0
    few = m.far
    stack = prism(oval(x - 0.62, x + 0.62, y - 1.2, y + 1.2, 0.42, 1 if few else 3), ROOF - 0.03, 7.62, BLUE, ABOVE)
    slice_at(stack, 2, [5.75, 6.25, 7.05])
    paint(stack, WHITE, lambda p: 5.75 < p.z < 6.25)
    paint(stack, BLACK, lambda p: p.z > 7.05)
    for v in stack.verts:
        k = (v.co.z - ROOF) / 3.1
        v.co.y = y + (v.co.y - y) * (1 - 0.14 * k) - 0.12 * k
    if not few:
        soften(stack, 0.06, 1, where=lambda e: min(v.co.z for v in e.verts) > 7.6)
    m.add('trim', stack, 40)
    boat = (-5.8, -8.9, ROOF + 0.36)
    if few:
        lifeboat(m, boat, 4.4, 1.5, 1.5, ORANGE)
        return
    for by in (-0.5, 0.3):
        m.add('trim', pipe([(x, y + by - 0.1, 7.5), (x, y + by - 0.12, 7.95)], 0.17, '#4b4f50', 8), 60)
    louvre(m, (x + 0.62, y, 5.1), (0, 1, 0), (0, 0, 1), 1.2, 0.6, '#264f7c', BLACK, 4)
    lifeboat(m, boat, 4.4, 1.5, 1.5, ORANGE, None, WHITE, GLASS)
    for by in (-1.3, 1.3):
        m.add('trim', box((0.8, 0.12, 0.42), (boat[0], boat[1] + by, ROOF + 0.2), SHADE), SOFT)
        davit(m, (boat[0] + 0.72, boat[1] + by * 1.35, ROOF), (-0.72, -0.3 * by), 2.35, WHITE, 0.14)
    several(m, 'raft', lambda k: raft(k, (0, 0, 0), 1.32, 0.34), [(5.8, y, ROOF) for y in (-8.4, -10.2)] + [(-5.8, 3.4, ROOF)])
    several(m, 'vent', lambda k: vent(k, (0, 0, 0), 0.75, 0.13), [(-5.8, 1.2, ROOF - 0.02), (-5.8, 6.2, ROOF - 0.02), (5.8, -12.3, ROOF - 0.02), (5.8, 7.4, ROOF - 0.02)])
    several(m, 'bollards', lambda k: bollards(k, (0, 0, 0), BLACK), [(side * 5.62, -15.1, WALL - 0.02) for side in (1, -1)])

    # A lamp on a post at each corner of the deck.
    def post(k):
        k.add('trim', pipe([(0, 0, 0), (0, 0, 1.7)], 0.06, WHITE, 6), 60)
        floodlight(k, (0, -0.08, 1.66), (0, -1, -0.5))

    several(m, 'post', post, [((side * 5.85, -12.9, ROOF - 0.03), (0, 0, 0)) for side in (1, -1)] + [((side * 5.6, 14.9, BOW - 0.05), (0, 0, 0)) for side in (1, -1)])


def build(m):
    hull(m)
    sides(m)
    visor(m)
    bridge(m)
    openings(m)
    topside(m)
    ramp(m, (0, L, FLOOR), LANES, RAMP)


make('traffic', build, __file__, paintable=False)
