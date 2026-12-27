# A feeder container ship, of the kind that takes the boxes from the big ports to the small ones: a long low side of one
# colour that sweeps up to a high flared bow, with a wall of ribs behind it that keeps the seas off the first row of
# boxes; the frames the boxes are lashed to along the deck, red with rust paint; and right aft a tall narrow white
# house, with a bridge on top as broad as the ship, its wings held up by struts, and the funnel behind.
#
# Its origin is on the water in the middle of its length; it is 148 m long and 26 m broad. The boxes themselves are the
# game's: they stand 9.4 m up, ten abreast, in eight bays 12.8 m apart of which the hindmost is 42 m aft.
#
#   painted      what is in the ship's own colour: the sides of the hull and the bow
#   trim         the rest of it but for what the next two hold
#   boxes        the coaming, the lashing frames and the posts that the boxes stand on: a ship without boxes goes without
#   glow         the windows of the house and the bridge, which light up at night
#   moor.a to moor.d     where its lines leave it, from the bow aft, on the left; the right is the same
#   gangway      the edge of the deck where the gangway is made fast, on the left
#
# Blender -b --factory-startup -P models/boxship.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.model import Model  # noqa: E402
from kit.vehicle.ships import *  # noqa: E402,F403

PAINT, PAINT_DARK = '#ffffff', '#d9dadb'
WHITE, SHADE, BOOT, DECK, RUST = '#efece2', '#d2d2ca', '#8e4236', '#7a5a4e', '#8f4636'
STEEL, BLACK, GLASS, ORANGE = '#aeb4b1', '#2a2f32', '#c9d2d2', '#e2632e'
SOFT = 180

FORE, MIDDLE, AFTER, AFT = 74.5, 24.0, -50.0, -73.0
#: The decks: under the boxes, behind the bow, and round the house. FIRST and LAST are the ends of the boxes.
LOW, HIGH, REAR, FLOOR = 7.0, 11.4, 9.0, 9.38
FIRST, LAST = 54.6, -49.0


def rail(y):
    """How high the side of the hull reaches."""
    return line((-73, 10.1), (-48, 10.0), (-44.5, 7.9), (12, 7.9), (36, 11.4), (54, 13.4), (75, 14.8))(y)


#: Each line along the hull: how high it is, where its stem is, its half breadth and how full its bow is.
KEEL = (lambda y: -2.6, 66.0, 12.0, 1.9)
WATER = (lambda y: 1.0, 68.5, 12.95, 2.0)
KNUCKLE = (lambda y: 1.0 + (rail(y) - 1.0) * 0.62, 72.0, 13.05, 3.1)
TOP = (rail, 74.5, 13.1, 4.4)


def half(y, front, full, fine):
    if y > MIDDLE:
        return full * max(0.0, 1 - ((y - MIDDLE) / (front - MIDDLE)) ** fine) ** 0.66
    if y < AFTER:
        return full * (1 - 0.16 * ((AFTER - y) / (AFTER - AFT)) ** 2.4)
    return full


#: Where the hull is cut across: how far along the bow from the middle, then the parallel side, then the stern.
BOW = [1, 0.97, 0.90, 0.80, 0.68, 0.606, 0.45, 0.24, 0.0]
STERN = [12.0, -44.5, -48.0, AFTER - 4.0, -66.0, -71.0, AFT]


def stations(m):
    bow = [1, 0.93, 0.75, 0.606, 0.35, 0.0] if m.far else BOW
    stern = [12.0, -44.5, -48.0, AFTER - 4.0, AFT] if m.far else STERN
    return [('bow', t) for t in bow] + [('at', y) for y in stern]


def spot(line_, station):
    height, front, full, fine = line_
    how, t = station
    y = MIDDLE + t * (front - MIDDLE) if how == 'bow' else t
    if t == AFT:
        # The stern slopes in under the water.
        y += {KEEL: 5.0, WATER: 2.6, KNUCKLE: 0.8}.get(line_, 0)
    return (half(y, front, full, fine), y, height(y))


def within(low, high, inside, floor, back):
    """Where the inside of the bulwark meets a deck: as far in from the hull's side as at the top, for that side leans out."""
    k = (high[2] - floor) / (high[2] - low[2])
    return (max(0.0, inside[0] - (high[0] - low[0]) * k), inside[1] - (high[1] - low[1]) * k - back, floor)


def beside(y, z):
    """How far out the side of the hull is at a height: it leans out from the water to the knuckle, and on to the rail."""
    under, over = (KNUCKLE, TOP) if z > KNUCKLE[0](y) else (WATER, KNUCKLE)
    k = (z - under[0](y)) / (over[0](y) - under[0](y))
    low, high = half(y, *under[1:]), half(y, *over[1:])
    return low + (high - low) * k


def hull(m):
    along = stations(m)
    m.add('trim', loft([[spot(KEEL, t), spot(WATER, t)] for t in along], [BOOT]), 50)
    m.add('painted', loft([[spot(WATER, t), spot(KNUCKLE, t)] for t in along], [PAINT]), 40)
    # The side above that, its inside, and the decks within it.
    rows = []
    for t in along:
        x, y, z = spot(TOP, t)
        inside = (max(0.0, x - 0.3), y - (0.3 if t == ('bow', 1) else -0.3 if y == AFT else 0))
        floors = [HIGH, LOW] if t == ('bow', 0.606) else [LOW, REAR] if t[1] == -48.0 else [HIGH] if y > FIRST else [LOW] if y > -48 else [REAR]
        for k, floor in enumerate(floors):
            # The deck under the boxes climbs with the side of the hull towards the bow, just under them.
            floor = max(floor, KNUCKLE[0](y) + 0.2)
            # A step between two decks leans by a hair, so that no face of it folds to nothing.
            foot = within(spot(KNUCKLE, t), (x, y, z), inside, floor, 0.02 * k)
            rows.append([spot(KNUCKLE, t), (x, y, z), (*inside, z), foot])
    top = loft(rows, [PAINT, PAINT_DARK, PAINT_DARK])
    for f in top.faces:
        at = f.calc_center_median()
        if f.normal.z > 0.8 and KNUCKLE[0](at.y) + 0.05 < at.z < rail(at.y) - 0.5:
            f.material_index = ink(DECK)
    m.add('painted', top, 40)
    if m.far:
        return
    # The bulb under the bow, just awash.
    m.add('trim', move(lathe([(0, -7), (1.9, -7), (2.0, -2), (1.5, 1.2), (0.7, 2.6), (0, 2.9)], 9, BOOT, axis=1), (0, 70.0, -1.1)), 60)
    # The anchors in their pockets, the holes for the lines, and the strake along the low side.
    for s in (1, -1):
        slots = [((s * beside(y, rail(y) - 1.35), y, rail(y) - 1.35), y) for y in (66.5, 62.0, -57.0, -68.0)]
        for at, y in slots:
            way = Vector((beside(y + 0.6, at[2]) - beside(y - 0.6, at[2]), 1.2, 0)).normalized()
            m.add('trim', bar(Vector(at) - Vector((s * way.x, way.y, 0)) * 0.9, Vector(at) + Vector((s * way.x, way.y, 0)) * 0.9, 0.24, 0.7, BLACK), SOFT, casts=False)
        m.add('trim', bar((s * beside(61.6, 6.6), 61.6, 6.6), (s * beside(63.4, 6.6), 63.4, 6.6), 0.7, 1.7, BLACK), SOFT, casts=False)


def bow(m):
    """The ribbed wall before the first boxes, sloped back from the foredeck, the mast and the winches."""
    y = FIRST + 0.5
    m.add('painted', prism([(y, HIGH - 0.2), (y + 4.6, HIGH - 0.2), (y + 0.6, 17.6), (y, 17.6)], -9.8, 9.8, PAINT), 40)
    if m.far:
        m.add('trim', bar((0, 67.5, HIGH), (0, 67.5, 24), 0.7, 0.7, WHITE, up=(0, 1, 0)), 40)
        return
    several(m, 'rib', lambda k: k.add('painted', prism([(0.55, 17.75), (0.35, 17.75), (4.4, HIGH - 0.1), (5.3, HIGH - 0.1)], -0.14, 0.14, PAINT_DARK), 40), [(x, y, 0) for x in (-9.4, -7.05, -4.7, -2.35, 0, 2.35, 4.7, 7.05, 9.4)])
    m.add('trim', pipe([(0, 67.5, HIGH - 0.1), (0, 67.5, 24.5)], 0.42, WHITE, 6), 60)
    m.add('trim', box((3.0, 1.6, 0.25), (0, 67.5, 20.6), WHITE), 40)
    m.add('trim', box((1.6, 1.0, 1.2), (0, 67.8, 24.2), WHITE), 40)
    for s in (1, -1):
        m.add('trim', box((2.6, 2.4, 1.3), (s * 4.2, 63.6, HIGH + 0.6), STEEL), 40)
        m.add('trim', move(lathe([(0, -1.6), (0.85, -1.6), (0.85, 1.6), (0, 1.6)], 9, BLACK, axis=0), (s * 4.2, 63.6, HIGH + 1.5)), 50)


def under_boxes(m):
    """What the boxes stand on: the coaming of the holds, the posts along the side and the frames between the bays."""
    solid = box((22.4, 36.0 - LAST, FLOOR - LOW + 0.2), (0, (36.0 + LAST) / 2, (FLOOR + LOW - 0.2) / 2), RUST)
    # Under the first rows it is narrower, as the hull is there.
    join(solid, box((17.0, FIRST - 35.0, FLOOR - LOW + 0.16), (0, (FIRST + 35.0) / 2, (FLOOR + LOW - 0.24) / 2), RUST))
    if m.far:
        m.add('trim', solid, 40)
        return
    m.stand('boxes', solid, (0, 0, 0), 40)
    bays = [-42 + 12.8 * k for k in range(8)]

    def frame(k):
        k.add('trim', box((24.3, 0.36, 2.8), (0, 0, LOW + 2.4 + 1.4), RUST), 40)
        for s in (1, -1):
            k.add('trim', box((0.5, 0.5, 5.4), (s * 11.95, 0, LOW + 2.9), RUST), 40)

    def post(k):
        k.add('trim', box((0.42, 0.42, FLOOR - LOW + 0.1), (0, 0, (FLOOR - LOW) / 2), RUST), 40)

    beam = join(*[box((1.0, 30.0 - LAST - 0.6, 0.3), (s * 12.0, (30.0 + LAST) / 2, FLOOR - 0.16), RUST) for s in (1, -1)])
    m.stand('boxes.edge', beam, (0, 0, 0), 40)
    own(m, 'boxes.frame', frame, [(0, y - 6.4, 0) for y in bays])
    own(m, 'boxes.post', post, [(s * 12.05, y + dy, LOW) for y in bays[:5] for dy in (-3.2, 0, 3.2) for s in (1, -1)])


def own(m, name, draw, places):
    """`several`, under a name of its own, for what is to be left out together."""
    one = Model()
    draw(one)
    first = '%s.0' % name
    m.stand(first, one.parts['trim'], places[0])
    for k, at in enumerate(places[1:], 1):
        m.stand('%s.%d' % (name, k), None, at, like=first)


#: The house: half its breadth, its back and its front, and how high the bridge's floor and its roof are.
WIDE, HIND, FRONT_, BRIDGE, ROOF = 7.6, -64.0, -54.2, 29.6, 33.0


def bridge_ring(z, ahead=0.0, out=0.0):
    right = [(12.9, -58.4), (12.9, -55.6), (6.6, -52.6)]
    right = [(x + out, y + (ahead + out if y > -58 else -out)) for x, y in right]
    return [Vector((x, y, z)) for x, y in right + [(-x, y) for x, y in reversed(right)]]


def house(m):
    few = m.far
    # A broad low storey round the foot of the tower, the tower, and the ribs up its front.
    m.add('trim', box((19.0, 15.6, 3.0), (0, -60.2, REAR + 1.4), WHITE), 40)
    m.add('trim', box((2 * WIDE, FRONT_ - HIND, BRIDGE - REAR), (0, (HIND + FRONT_) / 2, (BRIDGE + REAR) / 2), WHITE), 40)
    # The bridge: the floor that carries it out to both sides, the wall under its windows, and the roof.
    m.add('trim', sweep([bridge_ring(BRIDGE - 0.35, 0, 0.35), bridge_ring(BRIDGE, 0, 0.35)], SHADE), 40)
    m.add('trim', sweep([bridge_ring(BRIDGE - 0.1), bridge_ring(BRIDGE + 1.25, 0.1)], WHITE), 30)
    m.add('trim' if few else 'glow', sweep([bridge_ring(BRIDGE + 1.2, 0.06, -0.1), bridge_ring(ROOF - 0.55, 0.65, -0.1)], '#4d626b' if few else GLASS), 30, casts=False)
    m.add('trim', sweep([bridge_ring(ROOF - 0.65, 0.75), bridge_ring(ROOF, 0.85, 0.12)], WHITE), 30)
    # The struts under the wings.
    for s in (1, -1):
        for y in (-57.8, -56.0) if not few else (-57.0,):
            m.add('trim', bar((s * (WIDE - 0.3), y, BRIDGE - 6.2), (s * 12.0, y, BRIDGE - 0.3), 0.45, 0.6, WHITE), SOFT)
    # The funnel, close behind, with a dark top.
    stack = prism([(-3.0, REAR), (3.0, REAR), (2.5, 32.4), (-2.5, 32.4)], -70.4, -64.6, WHITE, FRONT)
    slice_at(stack, 2, [27.4, 30.2])
    paint(stack, PAINT_DARK, lambda p: 27.4 < p.z < 30.2)
    paint(stack, BLACK, lambda p: p.z > 30.2)
    m.add('trim', stack, 40)
    m.add('trim', box((1.4, 1.4, 1.4), (0, -67.6, 32.9), BLACK), 40)
    # The mast on the bridge.
    m.add('trim', bar((0, -57.2, ROOF - 0.1), (0, -57.2, 41.5), 0.7, 0.7, WHITE, up=(0, 1, 0)), 40)
    if few:
        return
    for z, wide in ((36.0, 4.2), (38.6, 3.0)):
        m.add('trim', box((wide, 0.9, 0.22), (0, -57.2, z), WHITE), 40, casts=False)
    m.add('trim', box((3.6, 0.3, 0.3), (0, -56.74, 36.5), WHITE), SOFT, casts=False)
    m.add('trim', move(dome(0.8, 1.5, WHITE, 8), (4.6, -57.0, ROOF - 0.05)), 60)
    several(m, 'spine', lambda k: k.add('trim', box((0.26, 0.3, BRIDGE - REAR - 3.4), (0, 0.1, (BRIDGE + REAR + 2.6) / 2), SHADE), 40, casts=False), [(x, FRONT_, 0) for x in (-7.4, -4.4, -1.5, 1.5, 4.4, 7.4)])
    # Windows: three to a deck in front, and two on each side.
    faces = [((x, FRONT_, 14.2 + 3.0 * k), (-1, 0, 0)) for k in range(5) for x in (-3.0, 0, 3.0)]
    faces += [((s * WIDE, y, 14.2 + 3.0 * k), (0, s, 0)) for k in range(5) for s in (1, -1) for y in (-56.6, -61.6)]
    faces += [((s * 9.5, y, REAR + 1.6), (0, s, 0)) for s in (1, -1) for y in (-54.6, -57.6)]
    first = pane((0, 0, 0), *FACE, 1.0, 1.0, 0, 0.05, GLASS)
    for k, (at, across) in enumerate(faces):
        place, turn_ = wall(at, across)
        if k == 0:
            m.stand('glow.0', first, place, SOFT, turn=turn_)
        else:
            m.stand('glow.%d' % k, None, place, like='glow.0', turn=turn_)
    # The stairs up the side of the tower, a rail round the low storey's roof, and a boat hung on each side.
    # Every other flight stands a little further out, so that their sides are never in one plane.
    flights = [(s * (WIDE + 0.75 + 0.03 * (k % 2)), -59.2, REAR + 2.9 + 2.95 * k) for s in (1, -1) for k in range(6)]

    def flight(k):
        k.add('trim', bar((0, -1.6, 0), (0, 1.6, 2.95), 1.0, 0.2, SHADE), SOFT, casts=False)
        k.add('trim', box((1.3, 1.1, 0.16), (0, 1.9, 2.95), SHADE), SOFT, casts=False)

    several(m, 'flight', flight, [(at, (0, 0, 180 * (i % 2))) for i, at in enumerate(flights)])
    roof = REAR + 2.9
    for up in (0.6, 1.15):
        m.add('trim', pipe([(x, y, roof + up) for x, y in ((9.3, -52.7), (9.3, -67.7), (-9.3, -67.7), (-9.3, -52.7))], 0.05, WHITE, 3, loop=True), SOFT, casts=False)
    several(m, 'post', lambda k: k.add('trim', bar((0, 0, -0.1), (0, 0, 1.15), 0.09, 0.09, WHITE, up=(0, 1, 0)), SOFT, casts=False), [(s * 9.3, y, roof) for s in (1, -1) for y in (-52.7, -56.4, -60.2, -64.0, -67.7)])
    for s in (1, -1):
        for y in (-66.8, -62.2):
            m.add('trim', pipe([(s * 9.0, y, roof - 0.1), (s * 9.4, y, roof + 3.6), (s * 11.4, y, roof + 4.4)], 0.2, WHITE, 4), 60)

    def boat(k):
        lifeboat(k, (0, 0, 0), 7.0, 2.4, 2.5, ORANGE)

    several(m, 'boat', boat, [(s * 11.2, -64.5, roof + 0.9) for s in (1, -1)])
    for s in (1, -1):
        for y in (-66.8, -62.2):
            m.add('trim', bar((s * 11.3, y, roof + 4.4), (s * 11.3, y, roof + 2.6), 0.08, 0.08, BLACK, up=(0, 1, 0)), SOFT, casts=False)


def build(m):
    hull(m)
    bow(m)
    under_boxes(m)
    house(m)
    for name, y in (('a', 66.5), ('b', 39.0), ('c', -43.0), ('d', -68.0)):
        m.point('moor.' + name, (-half(y, *TOP[1:]) + 0.1, y, rail(y) + 0.05))
    m.point('gangway', (-13.0, -24.0, rail(-24.0)))


make('machine', build, __file__)
