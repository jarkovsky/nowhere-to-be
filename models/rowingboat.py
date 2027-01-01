# A clinker-built rowing boat: the open wooden skiff of a lake or a quiet shore, 4.4 m long, that lies drawn
# up on a bank or made fast to a jetty in many places of the map.
#
# Traced from a wooden skiff lying in Sämstad harbour, Lysekil, Sweden (58.4229 N, 11.5831 E), photographed
# from the quay above it in September 2018: commons.wikimedia.org/wiki/File:Wooden_skiff_in_Sämstad_harbor.jpg
# (W.carter, CC0). Its oars, of the usual 2.4 m, lie in it and give the measure. Taken from it:
#   the hull        4.4 m long and 1.6 m in beam, widest a little aft of the middle, full in the bow, with a
#                   broad transom (1.1 m) that has a block left standing on its top, notched for a sculling oar
#   the planking    broad strakes, each standing out over the one below it, on a few stout sawn frames
#   the gunwale     a rail 0.085 m wide over the top strake, a breasthook in the bow with a wooden pin to make
#                   fast to, a knee in each quarter
#   the thwarts     three, 0.2 m wide, at 0.30, 0.48 and 0.67 of the length from the stern, each with a
#                   standing knee on either end; the foremost has a notch in its fore edge to step a mast in
#   stern and bow   a seat of fore-and-aft boards in the stern, its fore edge cut hollow over a locker; boards
#                   in a fan from the foremost thwart to the stem
#   the bottom      boards to stand on between the thwarts, painted red-brown
#   the oars        two, laid along the thwarts with their blades aft, a dark sleeve where they lie in the rowlocks
# The boat in the photograph is varnished all over. Here the planking is left white, to take whatever paint the
# place it lies in gives it (a varnish brown makes it the boat of the photograph); the rest keeps its own colours.
#
#   painted   the strakes of both sides: tint this node
#   trim      keel, stem, transom, rails, frames, thwarts, seats and boards
#   oars      the two oars, to leave out where a boat lies without them
#
# Drawn with its bow to the front: X to the right as one looks at the bow from ahead, Y up, Z out of the bow
# (see kit/house). The bottom of its keel is at 0; afloat, the water comes 0.17 m up from there.
#
# Blender -b --factory-startup -P models/rowingboat.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.house import House, Place, toned  # noqa: E402
from kit.valley import board, curve, rope  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

#: Where the transom meets the keel, how far it leans aft for each metre it rises, and half the keel's thickness.
STERN, RAKE, KEEL = -2.14, 0.12, 0.03
#: How far a strake stands out over the one below it, which is also how thick it is.
PLANK = 0.022
LINES = 6

PAINT, INSIDE = '#f2efe6', '#9a9088'
VARNISH, PALE, DARK, RED = '#ad804d', '#c29a66', '#75553a', '#86493b'
IRON, ROPE = '#7f817d', '#cfc3a0'
LIFT = Vector((0, 1, 0))

# --- The lines of the hull ---------------------------------------------------------------------------------
# Each of the six lines a strake's edge follows, from the keel (0) to the sheer (5), runs from the transom
# (0 along it) to the stem (1). Along the way the hull is so wide at the sheer, so high there, and so far off
# the ground at the keel:
half = curve([0, 0.12, 0.25, 0.4, 0.5, 0.62, 0.75, 0.86, 0.94, 1.0], [0.55, 0.655, 0.735, 0.79, 0.80, 0.765, 0.66, 0.47, 0.26, KEEL])
sheer = curve([0, 0.25, 0.45, 0.7, 0.9, 1.0], [0.66, 0.59, 0.56, 0.60, 0.71, 0.80])
floor = curve([0, 0.2, 0.5, 0.8, 0.93, 1.0], [0.14, 0.085, 0.06, 0.068, 0.09, 0.13])
# and the lines lie so far out and so far up across it (as parts of the half breadth and of the depth): at
# the transom, in the middle (a flat floor, a round bilge, sides that flare a little), and at the stem (a V).
AFT = [(0, 0), (0.25, 0.07), (0.52, 0.17), (0.78, 0.34), (0.94, 0.62), (1, 1)]
MIDDLE = [(0, 0), (0.26, 0.04), (0.52, 0.10), (0.76, 0.25), (0.94, 0.56), (1, 1)]
FORE = [(0, 0), (0.14, 0.16), (0.30, 0.34), (0.50, 0.54), (0.74, 0.76), (1, 1)]

# The keel and the stem are one timber: its outer edge from the stern, along the ground and up the bow, as
# (z, y, how deep the timber is there, in from that edge).
BACKBONE = [
    (STERN - 0.03, 0.0, None), (-1.2, 0.0, None), (0.0, 0.0, None), (0.9, 0.0, None), (1.3, 0.0, None),
    (1.55, 0.012, 0.105), (1.75, 0.05, 0.115), (1.92, 0.12, 0.125), (2.05, 0.23, 0.125), (2.14, 0.36, 0.12),
    (2.2, 0.54, 0.115), (2.25, 0.74, 0.11), (2.265, 0.85, 0.11),
]


def _inward(k):
    """The way into the timber from its outer edge at the `k`th place of BACKBONE, as (z, y)."""
    (z0, y0, _), (z1, y1, _) = BACKBONE[max(k - 1, 0)], BACKBONE[min(k + 1, len(BACKBONE) - 1)]
    length = math.hypot(z1 - z0, y1 - y0)
    return -(y1 - y0) / length, (z1 - z0) / length


# The strakes end on the stem along a line 0.05 m in from its outer edge.
_landing = [(BACKBONE[k][1] + _inward(k)[1] * 0.05, BACKBONE[k][0] + _inward(k)[0] * 0.05) for k in range(5, len(BACKBONE))]
landing = curve(*zip(*_landing))


def blend(line, along):
    """How far out and up the `line` lies across the hull, `along` it."""
    if along <= 0.45:
        t = along / 0.45
        t = t * t * (3 - 2 * t)
        one, two = AFT[line], MIDDLE[line]
    else:
        t = ((along - 0.45) / 0.55) ** 1.5
        one, two = MIDDLE[line], FORE[line]
    return one[0] + (two[0] - one[0]) * t, one[1] + (two[1] - one[1]) * t


def _ends(line):
    """Where the `line` leaves the transom and where it lands on the stem, as their z."""
    aft = STERN - RAKE * (sheer(0) - floor(0)) * AFT[line][1]
    return aft, landing(floor(1) + (sheer(1) - floor(1)) * FORE[line][1])


ENDS = [_ends(line) for line in range(LINES)]


def point(line, along):
    """The point `along` the `line` on the starboard side (the left as one looks at the bow)."""
    out, up = blend(line, along)
    low = floor(along)
    aft, fore = ENDS[line]
    return Vector((KEEL + (half(along) - KEEL) * out, low + (sheer(along) - low) * up, aft + (fore - aft) * along))


def normal(line, along):
    """The way out of the hull there."""
    up = point(min(line + 1, LINES - 1), along) - point(max(line - 1, 0), along)
    forward = point(line, min(along + 0.01, 1)) - point(line, max(along - 0.01, 0))
    return up.cross(forward).normalized()


def port(points):
    return [Vector((-p.x, p.y, p.z)) for p in points]


def section(z):
    """The six lines where the upright plane across the boat at `z` cuts them, with the way out of the hull at each."""
    cut = []
    for line, (aft, fore) in enumerate(ENDS):
        along = min(max((z - aft) / (fore - aft), 0.0), 1.0)
        cut.append((point(line, along), normal(line, along)))
    return cut


def breadth(y, z):
    """How far from the middle the inside of the planking is at the height `y`, at `z`."""
    cut = [p for p, _ in section(z)]
    for a, b in zip(cut, cut[1:]):
        if y <= b.y:
            return a.x + (b.x - a.x) * min(max((y - a.y) / (b.y - a.y), 0.0), 1.0) - PLANK
    return cut[-1].x - PLANK


def height(x, z):
    """How high the inside of the planking is, `x` from the middle, at `z`."""
    cut = [p for p, _ in section(z)]
    for a, b in zip(cut, cut[1:]):
        if x <= b.x:
            return a.y + (b.y - a.y) * min(max((x - a.x) / (b.x - a.x), 0.0), 1.0) + PLANK
    return cut[-1].y


def sheer_at(z):
    return section(z)[-1][0].y


def floor_at(z):
    return section(z)[0][0].y


STATIONS = [0.0, 0.12, 0.27, 0.45, 0.62, 0.77, 0.88, 0.95, 1.0]
#: Where the thwarts lie (their middles), how wide they are, and how far below the sheer their tops are.
THWARTS, SEAT, BELOW = (-0.88, -0.09, 0.75), 0.2, 0.14
#: The fore edge of the seat in the stern, in the middle and at the sides, and its height.
STERN_SEAT, HOLLOW, SEAT_HIGH = -1.66, 0.16, 0.5


def thwart_top(z):
    return sheer_at(z) - BELOW


def strakes(house):
    for side in (1, -1):
        for line in range(LINES - 1):
            tone = toned(PAINT, (1.0, 0.955, 0.985, 0.94, 0.975)[line])
            rings = []
            for along in STATIONS:
                low, high = point(line, along), point(line + 1, along)
                ring = [low + normal(line, along) * PLANK, high, high - normal(line + 1, along) * PLANK, low]
                rings.append(ring if side > 0 else port(ring))
            house.loft(rings, [tone, tone, INSIDE, tone], 50, ends=tone)


def backbone(house):
    """Keel, stem and the skeg under the stern, in one."""
    rings = []
    for k, (z, y, deep) in enumerate(BACKBONE):
        if deep is None:
            inner = Vector((0, floor_at(z) + 0.014, z))
        else:
            dz, dy = _inward(k)
            inner = Vector((0, y + dy * deep, z + dz * deep))
        outer, side = Vector((0, y, z)), Vector((KEEL, 0, 0))
        rings.append([outer - side, outer + side, inner + side, inner - side])
    house.loft(rings, DARK, 40)


def transom(house):
    place = Place((0, floor(0), STERN), (1, 0, 0), (0, 1, -RAKE))
    slope = math.hypot(1, RAKE)
    side = [(point(line, 0).x - 0.012, (point(line, 0).y - floor(0)) * slope) for line in range(LINES)]
    side[0] = (KEEL - 0.012, -0.03)
    top = side[-1][1]
    block = [(0.27, top + 0.012), (0.21, top + 0.062), (0.085, top + 0.062), (0.06, top + 0.004)]
    right = side + block
    outline = right + [(-u, v) for u, v in reversed(right)]
    house.plate(place, outline, 0.0, 0.04, VARNISH, face=toned(VARNISH, 0.92))
    # A knee in each quarter, from the rail to the transom.
    corner, along = rail_inside(0.0), rail_inside(0.075)
    tip = Vector((corner.x, corner.y, corner.z + 0.04))
    across = Vector((corner.x - 0.28, corner.y, corner.z + 0.04))
    for way in (1, -1):
        knee = [Vector((p.x * way, p.y - 0.004, p.z)) for p in (tip, along, across)]
        board(house, knee[:2], [knee[2], knee[1]], 0.04, toned(VARNISH, 1.06))


def rail_inside(along):
    """The inner edge of the rail's top, `along` the starboard sheer."""
    p, n = point(LINES - 1, along), normal(LINES - 1, along)
    out = Vector((n.x, 0, n.z)).normalized()
    return p - out * (PLANK + 0.03) + LIFT * 0.014


def rails(house):
    for side in (1, -1):
        rings = []
        for along in STATIONS:
            p, n = point(LINES - 1, along), normal(LINES - 1, along)
            out = Vector((n.x, 0, n.z)).normalized()
            ring = [p + out * 0.034 + LIFT * 0.014, p + out * 0.034 - LIFT * 0.042,
                    p - out * (PLANK + 0.03) - LIFT * 0.042, p - out * (PLANK + 0.03) + LIFT * 0.014]
            rings.append(ring if side > 0 else port(ring))
        house.loft(rings, [toned(PALE, 0.9), toned(PALE, 0.8), toned(PALE, 0.86), PALE], 50)


def breasthook(house):
    spots = [0.9, 0.955, 1.0]
    for a, b in zip(spots, spots[1:]):
        # At the stem the two rails meet: the hook ends there in a point.
        right = [Vector((max(p.x, 0.003), p.y, p.z)) for p in (rail_inside(a), rail_inside(b))]
        left = port(right)
        drop = Vector((0, -0.006, 0))
        board(house, [p + drop for p in left], [p + drop for p in right], 0.04, toned(VARNISH, 1.05))
    # The pin to make fast to.
    at = rail_inside(0.95)
    house.lathe((0, at.y - 0.006, at.z), [(0.024, 0.0), (0.024, 0.12), (0.0, 0.13)], DARK, 6, 50)
    return Vector((0, at.y - 0.006, at.z))


def frames(house):
    """The sawn frames: a floor across the keel that turns up the sides to under the rail."""
    for z in (-1.25, THWARTS[0], -0.48, THWARTS[1], 0.33, THWARTS[2]):
        cut = section(z)
        side = []
        for line in (5, 4, 3, 2):
            p, n = cut[line]
            if line == 5:
                below, _ = cut[4]
                p = below + (p - below) * 0.72
            side.append((p - n * PLANK, -n))
        middle = (Vector((0, floor_at(z) + 0.02, z)), LIFT)
        path = side + [middle] + [(Vector((-p.x, p.y, p.z)), Vector((-n.x, n.y, n.z))) for p, n in reversed(side)]
        fore = Vector((0, 0, 0.019))
        rings = [[p - fore, p + fore, p + fore + n * 0.042, p - fore + n * 0.042] for p, n in path]
        house.loft(rings, DARK, 180)


def risers(house):
    """The batten along each side that the thwarts lie on."""
    for side in (1, -1):
        rings = []
        for z in (-1.6, -0.9, -0.2, 0.5, 1.0, 1.45):
            top = thwart_top(z) - 0.035
            x = breadth(top - 0.025, z)
            ring = [Vector((x, top - 0.05, z)), Vector((x, top, z)), Vector((x - 0.024, top, z)), Vector((x - 0.024, top - 0.05, z))]
            rings.append(ring if side > 0 else port(ring))
        house.loft(rings, toned(VARNISH, 0.9), 180)


def thwarts(house):
    for k, z in enumerate(THWARTS):
        top = thwart_top(z)
        aft, fore = z - SEAT / 2, z + SEAT / 2
        right = [Vector((breadth(top - 0.02, aft) + 0.006, top, aft)), Vector((breadth(top - 0.02, fore) + 0.006, top, fore))]
        left = port(right)
        if k == 2:
            # The notch a mast is stepped in.
            right += [Vector((0.04, top, fore)), Vector((0.04, top, fore - 0.055))]
            left += [Vector((-0.04, top, fore)), Vector((-0.04, top, fore - 0.055))]
        tone = toned(PALE, (1.0, 0.95, 1.04)[k])
        board(house, left, right, 0.035, tone, toned(tone, 0.85))
        # A standing knee on either end, up to the rail.
        for way in (1, -1):
            rise = sheer_at(z) - 0.042 - top
            low, high = breadth(top, z) + 0.008, breadth(top + rise, z) + 0.008
            outline = [(low, 0), (low - 0.2, 0), (high - 0.05, rise), (high, rise)]
            place = Place((0, top, z - 0.024), (1, 0, 0))
            house.plate(place, [(u * way, v) for u, v in outline], 0.0, 0.048, toned(VARNISH, 1.06))


def stern_seat(house):
    """The seat in the stern: boards fore and aft, their fore ends cut to a hollow, over the front of a locker."""
    y = SEAT_HIGH
    aft = STERN - RAKE * (y - floor(0)) + 0.04

    def front(x):
        return STERN_SEAT + HOLLOW * min(abs(x) / 0.6, 1.0) ** 2

    edges = [-0.63, -0.41, -0.2, 0.0, 0.2, 0.41, 0.63]
    for k, (a, b) in enumerate(zip(edges, edges[1:])):
        def edge(x):
            way = 1 if x >= 0 else -1
            fore = front(x)
            steps = 3 if abs(x) > 0.5 else 1
            row = []
            for step in range(steps + 1):
                z = aft + (fore - aft) * step / steps
                row.append(Vector((way * min(abs(x), breadth(y - 0.012, z) + 0.004), y, z)))
            return row
        tone = toned(VARNISH, (1.0, 1.08, 0.94, 1.04, 0.97, 1.1)[k])
        board(house, edge(a), edge(b), 0.024, tone, toned(tone, 0.8))
    # The front of the locker under it, following the hollow, down to the planking.
    rings = []
    for x in (-0.6, -0.42, -0.22, 0.0, 0.22, 0.42, 0.6):
        z = front(x) - 0.03
        x = math.copysign(min(abs(x), breadth(y - 0.03, z) - 0.002), x) if x else 0.0
        low = min(height(abs(x), z) - 0.01, y - 0.05) if abs(x) > KEEL else floor_at(z) + 0.02
        rings.append([Vector((x, low, z)), Vector((x, y - 0.024, z)), Vector((x, y - 0.024, z - 0.022)), Vector((x, low, z - 0.022))])
    house.loft(rings, [toned(VARNISH, 0.9), VARNISH, toned(VARNISH, 0.9), DARK])
    # Its hasp.
    z = front(0) - 0.03
    house.box((-0.018, y - 0.125, z), (0.018, y - 0.035, z + 0.008), IRON)


def bow_boards(house):
    """The boards in a fan from the foremost thwart to the stem, level with it."""
    y = thwart_top(THWARTS[2])
    aft, fore = THWARTS[2] + SEAT / 2 + 0.006, 1.86
    wide, narrow = breadth(y - 0.012, aft) + 0.004, max(breadth(y - 0.012, fore) + 0.004, 0.04)
    count = 6

    def edge(k):
        part = k / count * 2 - 1
        if abs(part) < 0.99:
            return [Vector((part * wide, y, aft)), Vector((part * narrow, y, fore))]
        # The outermost edge lies along the planking.
        return [Vector((part * (breadth(y - 0.012, aft + (fore - aft) * step / 4) + 0.004), y, aft + (fore - aft) * step / 4)) for step in range(5)]

    for k in range(count):
        tone = toned(VARNISH, (1.02, 0.95, 1.08, 0.98, 1.05, 0.93)[k])
        left, right = edge(k), edge(k + 1)
        gap = Vector((0.004, 0, 0))
        board(house, [p + gap for p in left] if k else left, [p - gap for p in right] if k + 1 < count else right, 0.022, tone, toned(tone, 0.75))
    return y


def floor_boards(house):
    """The boards to stand on, a panel between each two thwarts, lying on the frames."""
    bays = [(STERN_SEAT - 0.02, THWARTS[0] - 0.02), (THWARTS[0] + 0.02, THWARTS[1] + 0.06), (THWARTS[1] + 0.1, THWARTS[2] + 0.02)]
    for bay, (aft, fore) in enumerate(bays):
        y = max(floor_at(aft), floor_at(fore)) + 0.135

        def reach(z):
            # As far out as a board can lie clear of the frames there.
            cut = [p for p, _ in section(z)]
            for a, b in zip(cut, cut[1:]):
                if y - 0.09 <= b.y:
                    return a.x + (b.x - a.x) * (y - 0.09 - a.y) / (b.y - a.y)
            return cut[-1].x

        half_wide = min(reach(aft), reach(fore), 0.36)
        count = max(2, round(2 * half_wide / 0.2))
        each = 2 * half_wide / count
        for k in range(count):
            tone = toned(RED, 0.92 + 0.16 * ((k * 7 + bay * 3) % 5) / 4)
            house.box((-half_wide + k * each + 0.004, y - 0.02, aft), (-half_wide + (k + 1) * each - 0.004, y, fore), tone)


def rowlocks(house):
    """A block on the rail abaft each rowing thwart, with the iron plate a rowlock drops into."""
    for z in (THWARTS[1] - 0.3, THWARTS[2] - 0.3):
        aft, fore = section(z - 0.13)[-1][0], section(z + 0.13)[-1][0]
        _, n = section(z)[-1]
        out = Vector((n.x, 0, n.z)).normalized()
        for way in (1, -1):
            a, b = (aft - out * 0.012 + LIFT * 0.029, fore - out * 0.012 + LIFT * 0.029)
            if way < 0:
                a, b = port([a, b])
            house.beam(a, b, 0.07, 0.03, toned(PALE, 0.93), soft=False)
            middle = (a + b) / 2 + LIFT * 0.017
            along = (b - a).normalized()
            house.beam(middle - along * 0.045, middle + along * 0.045, 0.04, 0.006, IRON, soft=False)


def painter(house, pin, deck):
    """The line made fast to the pin in the bow, its end lying on the boards."""
    edge = rail_inside(0.9)
    rope(house, [pin + Vector((0.03, 0.045, -0.01)), Vector((0.045, (pin.y + edge.y) / 2 + 0.012, (pin.z + edge.z) / 2)),
                 Vector((0.05, edge.y + 0.006, edge.z - 0.012)), Vector((0.07, deck + 0.1, edge.z - 0.09)),
                 Vector((0.1, deck + 0.012, edge.z - 0.2)), Vector((0.2, deck + 0.012, 1.3)), Vector((0.13, deck + 0.012, 1.08)),
                 Vector((-0.08, deck + 0.012, 0.98))], 0.011, ROPE, 4)
    house.lathe((pin.x, pin.y + 0.028, pin.z), [(0.036, 0.0), (0.036, 0.05)], ROPE, 6, 60)


def oar(house, handle, tip, turn=0.0):
    """An oar from the end of its handle to the tip of its blade, the blade lying flat but for `turn`."""
    handle, tip = Vector(handle), Vector(tip)
    along = (tip - handle).normalized()
    length = (tip - handle).length
    side = along.cross(LIFT).normalized()
    up = side.cross(along)
    side, up = side * math.cos(turn) + up * math.sin(turn), up * math.cos(turn) - side * math.sin(turn)
    at = lambda d: handle + along * d
    house.pipe([at(0.0), at(0.74), at(length - 0.72)], 0.021, PALE, 5)
    house.pipe([at(0.6), at(0.86)], 0.027, '#55534e', 5)
    rings = []
    for d, wide, thick in ((length - 0.74, 0.046, 0.04), (length - 0.5, 0.1, 0.022), (length - 0.02, 0.118, 0.014), (length, 0.1, 0.012)):
        a, b = side * (wide / 2), up * (thick / 2)
        rings.append([at(d) - a - b, at(d) + a - b, at(d) + a + b, at(d) - a + b])
    house.loft(rings, toned(PALE, 0.96), 50)


start()

house = House()
strakes(house)
painted = house.node('painted')

house = House()
backbone(house)
transom(house)
rails(house)
pin = breasthook(house)
frames(house)
risers(house)
thwarts(house)
stern_seat(house)
deck = bow_boards(house)
floor_boards(house)
rowlocks(house)
painter(house, pin, deck)
trim = house.node('trim')

house = House()
# They lie on the seat in the stern and on the middle thwart, blades aft.
seat, thwart = (-1.78, SEAT_HIGH + 0.02), (THWARTS[1], thwart_top(THWARTS[1]) + 0.024)
lie = lambda z: seat[1] + (thwart[1] - seat[1]) * (z - seat[0]) / (thwart[0] - seat[0])
oar(house, (-0.27, lie(0.42), 0.42), (-0.4, lie(-2.0) - 0.006, -2.0), 0.05)
oar(house, (0.37, lie(0.36), 0.36), (0.3, lie(-2.04) - 0.006, -2.04), -0.08)
oars = house.node('oars')

bake_shade([painted, trim, oars], [painted, trim, oars], reach=0.45, darkest=0.5)

# From far off: the hull as one shell in its paint, its lid the grey of the planking inside, which takes the paint
# too; and lying on the lid what is seen in the boat from above: the seat in the stern, the red boards to stand
# on and the boards in the bow. The transom is a board on the hull's end.
ALONG = (0.0, 0.3, 0.6, 0.86, 1.0)
simple = House()
rings = []
for along in ALONG:
    side = [point(5, along), point(3, along), point(1, along)]
    rings.append(port(side) + list(reversed(side)))
simple.loft(rings, [PAINT] * 5 + [toned(INSIDE, 0.85)], 60)
far_painted = simple.node('far.painted')


def rim(z):
    """The starboard edge of the far hull's lid at `z`: the lid is flat from one ring to the next."""
    edge = [ring[5] for ring in rings]
    for one, two in zip(edge, edge[1:]):
        if z <= two.z or two is edge[-1]:
            return one.lerp(two, (z - one.z) / (two.z - one.z))


def lying(aft, fore, half, tone):
    """A board on the lid from `aft` to `fore`, `half(z)` wide to either side, in `tone`."""
    marks = [aft] + [ring[5].z for ring in rings if aft < ring[5].z < fore] + [fore]
    slab = []
    for z in marks:
        edge = rim(z)
        wide = min(half(z), edge.x * 0.93)
        slab.append([Vector((side * wide, edge.y + lift, z)) for side, lift in ((-1, 0.012), (1, 0.012), (1, -0.02), (-1, -0.02))])
    simple.loft(slab, tone)


simple = House()
lying(STERN + 0.03, STERN_SEAT + 0.06, lambda z: 0.63, toned(VARNISH, 0.95))
lying(STERN_SEAT + 0.08, THWARTS[2] + 0.05, lambda z: 0.36, toned(RED, 0.85))
lying(THWARTS[2] + 0.11, 1.86, lambda z: 1.0, VARNISH)
middle = sum(rings[0], Vector()) / len(rings[0])
simple.loft([[middle + (at - middle) * 0.96 + Vector((0, 0, shift)) for at in rings[0]] for shift in (-0.012, 0.02)], VARNISH)
far = simple.node('far')
bake_shade([far_painted, far], [far_painted, far], reach=0.45, darkest=0.6)
export('prop', __file__)
