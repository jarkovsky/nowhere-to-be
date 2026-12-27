# A stern trawler of twenty-five metres, as they lie three abreast in every fishing port of the Atlantic coast: a high
# flared bow, a covered foredeck that runs back to the middle of the ship with a rail round it, the wheelhouse on it with
# a broad coloured band over its windows, the nets wound on three drums behind that, and over the open working deck
# aft a gantry on two legs, with the trawl's rusty doors hung at the corners of the stern.
#
# Its origin is on the water, in the middle of its length; it is 26 m long and 7 m broad.
#
#   painted      what is in the ship's own colour: the side of the hull, and in a darker shade the band of the wheelhouse and the gantry
#   trim         the rest of it
#   glass        its windows
#   moor.bow, moor.stern    where its lines come out through the bulwark, on the right; the left is the same
#
# Blender -b --factory-startup -P models/trawler.py
import math
import os
import sys

import bmesh
from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import *  # noqa: E402,F403

PAINT, DARK = '#ffffff', '#93968f'
WHITE, SHADE, BOOT, DECK, WORK = '#f3efe4', '#dcdad0', '#7d3429', '#8f9a90', '#7f7a6c'
STEEL, BLACK, RUST, GLASS = '#aeb4b1', '#2a2e30', '#9a5a34', '#31474f'
NETS = ['#3f8a7c', '#8a8a5c', '#2f6f86']
CRATE, BAND, FLOAT, ORANGE = '#3b62a6', '#c3c552', '#e3ac3c', '#e2632e'
SOFT = 180

MIDDLE, AFT = -1.0, -12.6


def green(y):
    """How high the coloured side of the hull reaches: it sweeps up to the bow."""
    return 2.02 + 2.42 * max(0.0, (y - AFT) / 25.6) ** 2.2


def rail(y):
    """How high the white bulwark over it reaches: down over the working deck, and gone at the stern."""
    if y > -7:
        return 3.36 + 1.42 * ((y + 7) / 20) ** 2
    return line((-12.6, 2.30), (-11.3, 2.42), (-10.5, 2.95), (-9.7, 3.34), (-7, 3.36))(y)


#: Each line along the hull: how high it is, where its stem is, its half breadth and how full its bow is.
KEEL = (lambda y: -1.5, 9.2, 2.2, 1.7)
WATER = (lambda y: 0.36, 11.0, 3.15, 1.9)
WASH = (lambda y: 0.50, 11.1, 3.18, 1.9)
SIDE_ = (green, 12.85, 3.46, 2.5)
TOP = (rail, 13.15, 3.50, 2.8)
ALONG = [1, 0.965, 0.88, 0.76, 0.60, 0.40, 0.15, -0.20, -0.55, -0.75, -0.82, -0.89, -1]


def half(y, front, full, fine):
    if y > MIDDLE:
        return full * max(0.0, 1 - ((y - MIDDLE) / (front - MIDDLE)) ** fine) ** 0.9
    return full * (1 - 0.10 * ((MIDDLE - y) / (MIDDLE - AFT)) ** 2.5)


def spot(line_, t):
    height, front, full, fine = line_
    y = MIDDLE + t * (front - MIDDLE if t > 0 else MIDDLE - AFT)
    return (half(y, front, full, fine), y, height(y))


def edge(y, inset=0.0):
    """The place on top of the bulwark at `y`."""
    return Vector((half(y, *TOP[1:]) - inset, y, rail(y)))


def hull(m):
    along = [1, 0.7, 0.3, -0.55, -0.82, -1] if m.far else ALONG
    m.add('trim', loft([[spot(KEEL, t), spot(WATER, t), spot(WASH, t)] for t in along], [BOOT, WHITE]), 60)
    m.add('painted', loft([[spot(WASH, t), spot(SIDE_, t)] for t in along], [PAINT]), 50)
    rows = []
    for t in along:
        x, y, z = spot(TOP, t)
        inside = max(0.0, x - 0.14)
        if t == -1:
            # The stern is open: the working deck runs out over it.
            rows.append([spot(SIDE_, t)] + [(x, y, z)] * (2 if m.far else 3))
            continue
        for deck in ([z - 0.10, 2.20] if t == -0.55 else [z - 0.10] if t > -0.55 else [2.20]):
            if m.far:
                rows.append([spot(SIDE_, t), (x, y, z), (inside, y, deck)])
                continue
            rows.append([spot(SIDE_, t), (x, y, z), (inside, y - 0.1 * (t == 1), z), (max(0.0, inside - 0.08), y - 0.1 * (t == 1), deck)])
    top = loft(rows, [WHITE, SHADE, WHITE])
    for f in top.faces:
        at = f.calc_center_median()
        if abs(f.normal.z) > 0.8 and at.z < rail(at.y) - 0.05 and at.z > green(at.y) + 0.02:
            f.material_index = ink(DECK if at.y > -7.5 else WORK)
    m.add('trim', top, 50)
    # The gate across the open stern, in the ship's darker colour.
    m.add('painted', box((5.9, 0.16, 0.95), (0, AFT + 0.20, 2.58), DARK), 40)
    if m.far:
        return
    # The white strake along the side.
    rows = []
    for t in (0.997, 0.965, 0.88, 0.76, 0.60, 0.40, 0.15, -0.20, -0.55, -0.75, -0.995):
        a, b = Vector(spot(WASH, t)), Vector(spot(SIDE_, t))
        low, high = (a.lerp(b, (z - a.z) / (b.z - a.z)) for z in (1.40, 1.60))
        out = Vector((0.07, 0, 0))
        rows.append([low - out, low + out + Vector((0, 0, 0.05)), high + out - Vector((0, 0, 0.05)), high - out])
    m.add('trim', mirrored(sweep(rows, WHITE)), SOFT, casts=False)
    # Portholes in the white of the side, a pocket for the anchor and two freeing ports.
    ports = [((side * (half(y, *SIDE_[1:]) + half(y, *TOP[1:])) / 2, y, (green(y) + rail(y)) / 2 + 0.04), (0, side, 0)) for side in (1, -1) for y in (1.6, -1.4)]
    several(m, 'port', lambda k: k.add('glass', pane((0, 0, 0), *FACE, 0.36, 0.36, 0.11, 0.02, GLASS), SOFT), [wall(*p) for p in ports])
    slots = []
    for side in (1, -1):
        for y, z, lean in ((8.0, 2.1, -19), (-10.4, 1.80, -2), (-7.4, 1.80, -2)):
            way = _between(y + 0.4, z) - _between(y - 0.4, z)
            slots.append(wall((side * _between(y, z), y, z), (way, 0.8 * side, 0), lean))
    several(m, 'slot', lambda k: k.add('trim', pane((0, 0, 0), *FACE, 0.9, 0.36, 0, 0.03, BLACK), SOFT), slots)


def _between(y, z):
    """Half the breadth of the coloured side at a height."""
    low, high = 0.5, green(y)
    k = min(1.0, max(0.0, (z - low) / (high - low)))
    a, b = half(y, *WASH[1:]), half(y, *SIDE_[1:])
    return a + (b - a) * k


#: The wheelhouse seen from above, from its back round its right side to the nose of its front.
PLAN = [(2.32, -4.3), (2.32, 2.3), (1.62, 3.85), (0.62, 4.35)]
SILL, BROW = 5.42, 6.30


def ring(z, ahead=0.0, out=0.0):
    right = [(x + (out if x > 0.7 else out * 0.4), y + (ahead + out if y > 2 else -out if y < -4 else 0)) for x, y in PLAN]
    return [Vector((x, y, z)) for x, y in right + [(-x, y) for x, y in reversed(right)]]


def wheelhouse(m):
    foot, lean = 3.30, 0.26
    m.add('trim', sweep([ring(foot), ring(4.9), ring(BROW + 0.05, lean)], WHITE), 30)
    # The broad band over the windows, and the roof inside it.
    m.add('painted', sweep([ring(BROW, lean + 0.02, 0.10), ring(BROW + 0.10, lean + 0.10, 0.26), ring(BROW + 0.62, lean + 0.02, 0.18)], DARK), 30)
    m.add('trim', sweep([ring(BROW + 0.60, lean - 0.15, 0), ring(BROW + 0.68, lean - 0.18, -0.05)], SHADE), 30)
    if m.far:
        m.add('glass', sweep([ring(SILL + 0.1, 0.12, 0.02), ring(BROW - 0.1, 0.23, 0.02)], GLASS), 30)
        return
    m.add('painted', sweep([ring(4.92, 0.01, 0.02), ring(5.06, 0.04, 0.02)], DARK), 30, casts=False)

    def on(a, b, share, z):
        """A place on the wall between two corners of the plan, at a height."""
        k = lean * max(0.0, (z - 4.9) / (BROW + 0.05 - 4.9))
        (x0, y0), (x1, y1) = a, b
        y0, y1 = (y + (k if y > 2 else 0) for y in (y0, y1))
        return Vector((x0 + (x1 - x0) * share, y0 + (y1 - y0) * share, z))

    middle_ = (SILL + BROW) / 2
    nose = PLAN[3]
    places = [wall((0, on(nose, nose, 0, middle_).y, middle_), (-1, 0, 0), -10.2)]
    for a, b, shares, lean_ in ((PLAN[0], PLAN[1], (0.13, 0.42, 0.64, 0.86), 0), (PLAN[1], PLAN[2], (0.27, 0.76), -4.5), (PLAN[2], nose, (0.5,), -9.0)):
        for share in shares:
            at, across = on(a, b, share, middle_), on(a, b, 1, middle_) - on(a, b, 0, middle_)
            for side in (1, -1):
                places.append(wall((side * at.x, at.y, at.z), (across.x, side * across.y, 0), lean_))
    several(m, 'window', lambda k: k.add('glass', pane((0, 0, 0), *FACE, 0.80, 0.66, 0.13, 0.022, GLASS), SOFT), places)
    m.add('trim', pane((1.2, -4.3, 4.3), (1, 0, 0), (0, 0, 1), 0.86, 1.9, 0.12, 0.03, SHADE), SOFT, casts=False)
    m.add('glass', pane((1.2, -4.3, 4.72), (1, 0, 0), (0, 0, 1), 0.4, 0.44, 0.1, 0.045, GLASS), SOFT)
    several(m, 'lifebuoy', buoy, [wall((side * 2.38, -3.55, 4.5), (0, side, 0)) for side in (1, -1)])


def buoy(k):
    """A lifebuoy hung on a wall, with four white bands."""
    rings = []
    for n in range(8):
        a = 2 * math.pi * (n + 0.5) / 8
        way = Vector((math.cos(a), 0, math.sin(a)))
        rings.append([way * 0.42, way * 0.31 - Vector((0, 0.11, 0)), way * 0.20])
    ring_ = sweep(rings, ORANGE, loop=True)
    paint(ring_, WHITE, lambda p: min(abs(p.x), abs(p.z)) < 0.06)
    k.add('trim', ring_, SOFT, casts=False)


def rigging(m):
    """The mast on the wheelhouse with its lamps and aerials, and the derrick on the foredeck."""
    roof = BROW + 0.6
    few = m.far
    for side in (1, -1):
        m.add('trim', bar((side * 1.15, -1.7, roof), (side * 0.62, -1.5, roof + 1.95), 0.34, 0.5, WHITE, up=(0, 1, 0)), SOFT)
    m.add('trim', box((2.5, 1.0, 0.16), (0, -1.4, roof + 2.0), WHITE), 40)
    m.add('trim', pipe([(0, -1.4, roof + 2), (0, -1.55, roof + 6.2)], 0.15, WHITE, 4 if few else 5), 60)
    if few:
        m.add('trim', bar((0, 8.3, 4.1), (0, 5.2, 10.6), 0.2, 0.2, WHITE), 40)
        return
    m.add('trim', box((1.5, 0.12, 0.12), (0, -1.50, roof + 3.6), WHITE), SOFT)
    m.add('trim', move(dome(0.36, 0.62, WHITE, 7), (0, -1.55, roof + 6.15)), 60)
    m.add('trim', box((0.36, 0.34, 0.26), (0, -1.12, roof + 2.2), WHITE), 40)
    m.add('trim', box((1.9, 0.12, 0.14), (0, -1.12, roof + 2.4), WHITE), 50)
    for x, up in ((-0.62, 3.6), (0.62, 3.6)):
        m.add('trim', box((0.16, 0.16, 0.22), (x, -1.50, roof + up + 0.16), BLACK), SOFT)
    for x, y, high in ((1.5, -3.4, 3.4), (-1.6, -3.6, 2.7), (-1.3, 2.3, 1.5)):
        m.add('trim', pipe([(x, y, roof), (x, y, roof + high)], 0.018, STEEL, 3), 100, casts=False)
    # The engine's exhaust behind the mast.
    m.add('trim', pipe([(-1.1, -3.4, roof - 0.05), (-1.1, -3.4, roof + 1.0), (-1.1, -3.75, roof + 1.25)], 0.13, STEEL, 6), 91)
    # The derrick: a post with a boom laid back from it, held by wires.
    deck = rail(8.4) - 0.12
    m.add('trim', pipe([(0, 8.9, deck), (0, 8.75, deck + 3.1)], 0.13, WHITE, 5), 60)
    head = Vector((0, 5.0, 10.7))
    m.add('trim', pipe([(0, 8.4, deck), tuple(head)], 0.13, WHITE, 5), 60)
    m.add('trim', box((0.5, 0.9, 0.18), (0, 8.65, deck + 0.06), STEEL), 40)
    for to in ((0, 8.75, deck + 3.05), (0, -1.45, roof + 3.6)):
        m.add('trim', pipe([tuple(head), to], 0.018, BLACK, 3), 100, casts=False)


def gantry(m):
    """The three drums of net behind the wheelhouse, and the gantry over the working deck with the trawl's doors."""
    few = m.far
    y, z = -5.95, 4.72
    if few:
        m.add('trim', move(lathe([(0, -2.3), (1.1, -2.3), (1.1, 2.3), (0, 2.3)], 8, NETS[0], axis=0), (0, y, z - 0.4)), 40)
    else:
        profile = [(0, -2.7)]
        for k in range(3):
            x = -2.4 + 1.6 * k
            profile += [(1.2, x), (1.2, x + 0.09), (1.02 - 0.07 * (k % 2), x + 0.10), (1.02 - 0.07 * (k % 2), x + 1.5)]
        profile += [(1.2, 2.4), (0, 2.7)]
        drums = lathe(profile, 8, NETS[0], axis=0)
        for f in drums.faces:
            x = f.calc_center_median().x + 2.4
            k = min(2, max(0, int(x // 1.6)))
            net = 0.10 < x - 1.6 * k < 1.5 and math.hypot(*(f.calc_center_median() - Vector((x - 2.4, 0, 0))).yz) > 0.8
            f.material_index = ink(NETS[k] if net else '#3f5f57')
        m.add('trim', move(drums, (0, y, z)), 91)
        several(m, 'stand', lambda k: k.add('trim', prism([(-0.75, 3.2), (0.75, 3.2), (0.2, z + 0.3), (-0.2, z + 0.3)], -0.09, 0.09, WHITE), 40), [(x, y, 0) for x in (-2.72, 2.72)])
    # The legs stand on the bulwark and lean in a little to the beam across them, whose ends reach out past them.
    top = 7.55
    for side in (1, -1):
        for outline, inner, outer, colour, part in (([(-7.7, 3.05), (-8.35, top), (-9.15, top), (-9.9, 3.05)], 3.16, 3.42, WHITE, 'trim'), ([(-9.62, 4.0), (-9.02, top - 0.02), (-9.24, top - 0.02), (-10.0, 4.0), (-10.35, 3.05), (-9.9, 3.05)], 3.13, 3.45, DARK, 'painted')):
            leg = prism(outline, inner, outer, colour)
            bend(leg, lambda x, y_, z_: (x - 0.62 * (z_ - 3.05) / (top - 3.05), y_, z_))
            for v in leg.verts:
                v.co.x *= side
            if side < 0:
                bmesh.ops.reverse_faces(leg, faces=leg.faces[:])
            m.add(part, leg, 40)
    beam = prism([(-3.7, top + 0.16), (-3.5, top - 0.02), (3.5, top - 0.02), (3.7, top + 0.16), (3.7, top + 0.44), (-3.7, top + 0.44)], -9.2, -8.5, DARK, FRONT)
    m.add('painted', beam, 40)
    if few:
        return
    # Struts from the beam down to the wheelhouse, the rail of posts over it and the block the net is hauled through.
    for side in (1, -1):
        m.add('painted', bar((side * 1.6, -8.6, top + 0.2), (side * 1.6, -4.2, BROW + 0.35), 0.16, 0.2, DARK), SOFT)
    for x in (-3.0, -1.3, 1.3, 3.0):
        m.add('painted', bar((x, -8.85, top + 0.4), (x, -8.85, top + 2.3 + (abs(x) < 2) * 0.5), 0.09, 0.09, DARK, up=(0, 1, 0)), SOFT, casts=False)
    for up in (1.15, 2.1):
        m.add('painted', bar((-3.05, -8.85, top + up), (3.05, -8.85, top + up), 0.08, 0.08, DARK), SOFT, casts=False)
    m.add('trim', move(lathe([(0, -0.42), (0.36, -0.42), (0.15, 0), (0.36, 0.42), (0, 0.42)], 8, '#3f5f57', axis=0), (0, -8.85, top + 0.78)), 91)
    # The doors of the trawl, bowed plates of rusty steel hung by their chains at the corners of the stern.
    def plate(k):
        door_ = prism([(-0.72, -0.95), (0.72, -0.95), (0.80, 0), (0.72, 0.95), (-0.72, 0.95), (-0.80, 0)], -0.05, 0.05, RUST, FRONT)
        for u in (-0.55, 0, 0.55):
            join(door_, box((1.46, 0.12, 0.10), (0, -0.08, u), '#7c4527'))
        k.add('trim', door_, 91)

    several(m, 'board', plate, [((side * 2.45, AFT - 0.06, 2.75), (0, side * 14, 0)) for side in (1, -1)])
    for side in (1, -1):
        m.add('trim', pipe([(side * 2.55, AFT - 0.04, 3.6), (side * 2.5, -9.0, top + 0.1)], 0.03, BLACK, 3), 100, casts=False)
    # A winch and a heap of net on the working deck.
    m.add('trim', box((2.6, 1.0, 0.8), (0, -8.3, 2.55), STEEL), 40)
    m.add('trim', move(lathe([(0, 0), (1.15, 0), (0.95, 0.3), (0.5, 0.52), (0, 0.55)], 6, NETS[0], axis=2), (0.9, -10.6, 2.18)), 60)


def deck(m):
    """The rail round the foredeck, and what stands on it: a winch, the raft, stacks of fish crates and strings of floats over the side."""
    if m.far:
        return
    ys = [-6.7, -3.6, -0.5, 2.6, 5.4, 8.0, 10.3, 12.1]
    path = [edge(y, 0.07) for y in ys]
    feet = [(side * p.x, p.y, p.z) for p in path for side in (1, -1)] + [(0, 12.88, rail(12.9))]
    several(m, 'post', lambda k: k.add('trim', bar((0, 0, -0.04), (0, 0, 0.98), 0.055, 0.055, WHITE, up=(0, 1, 0)), SOFT, casts=False), feet)
    for up in (0.5, 0.98):
        points = [p + Vector((0, 0, up)) for p in path] + [Vector((0, 12.92, rail(12.9) + up))]
        points += [Vector((-p.x, p.y, p.z)) for p in reversed(points[:-1])]
        m.add('trim', pipe([tuple(p) for p in points], 0.036, WHITE, 3), SOFT, casts=False)
    floor = lambda y: rail(y) - 0.12  # noqa: E731
    m.add('trim', box((1.7, 0.9, 0.7), (0, 10.4, floor(10.4) + 0.33), STEEL), 40)
    m.add('trim', move(lathe([(0, -1.05), (0.42, -1.0), (0.3, -0.85), (0.3, 0.85), (0.42, 1.0), (0, 1.05)], 8, BLACK, axis=0), (0, 10.4, floor(10.4) + 0.72)), 91)
    several(m, 'bollard', lambda k: k.add('trim', box((0.2, 0.2, 0.5), (0, 0, 0.24), BLACK), SOFT), [(x, y, floor(y)) for x in (-1.6, 1.6) for y in (8.7, 9.2)])
    # The liferaft in its white canister, on a cradle.
    m.add('trim', move(lathe([(0, -0.75), (0.32, -0.75), (0.40, -0.62), (0.40, 0.62), (0.32, 0.75), (0, 0.75)], 8, WHITE, axis=0), (0, 5.5, floor(5.5) + 0.55)), 91)
    m.add('trim', box((1.0, 0.5, 0.3), (0, 5.5, floor(5.5) + 0.12), STEEL), 40)

    def crates(k):
        for y, high in ((-0.62, 1.3), (0.62, 1.05)):
            stack = box((0.62, 1.12, high), (0, y, high / 2), CRATE)
            slice_at(stack, 2, [high * 0.3, high * 0.52])
            paint(stack, BAND, lambda p: high * 0.31 < p.z < high * 0.51)
            k.add('trim', stack, 40)

    several(m, 'crates', crates, [(side * 2.80, -1.3, floor(-1.3) - 0.02) for side in (1, -1)])

    def floats(k):
        k.add('trim', pipe([(-0.19, 0, 0.5), (0, 0, -0.02), (0.02, 0, -1.2)], 0.02, STEEL, 3), 100, casts=False)
        for n in range(3):
            float_ = lathe([(0, -0.19), (0.17, -0.07), (0.17, 0.07), (0, 0.19)], 5, FLOAT, axis=2)
            k.add('trim', move(float_, (0.04, 0.04 * (n % 2), -0.42 - 0.40 * n)), 80)

    several(m, 'floats', floats, [((side * (half(y, *TOP[1:]) + 0.12), y, rail(y)), (0, 0, 0 if side > 0 else 180)) for side in (1, -1) for y in (3.2, -4.4)])


def build(m):
    if m.far:
        # Seen from so far, creases are not worth their corners.
        near = m.add
        m.add = lambda part, solid, sharper=40, casts=True: near(part, solid, max(sharper, 91), casts)
    hull(m)
    wheelhouse(m)
    rigging(m)
    gantry(m)
    deck(m)
    for name, y in (('moor.bow', 9.9), ('moor.stern', -11.0)):
        m.point(name, tuple(edge(y, 0.05)))


make('machine', build, __file__)
