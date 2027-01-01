# A container crane: one of the three that stand side by side on the quay of the Tollerort terminal in Hamburg, blue from the
# bogies up and red from the girders out. Photographs (Wikimedia Commons, kept while it was drawn in .probe/refs/cranes):
# "toll2" (the three from the air, their booms up: the legs, the bracing, the boom from end to end), "toll3" and "toll4" (the
# same from before them) and "toll1" (along the water, one with its boom out).
#
# What was taken from them, the boxes stacked between their legs giving the measure (2.6 m high and 12.2 m long):
#   the legs    four of one thickness all the way up, tied along the quay by a beam low down and another at their heads; fore
#               and aft by a girder a third of the way up, with a walkway on it, and over that by a K: a long brace from the
#               head of the seaward leg to the middle of the landward one, a strut back, and a shorter brace down again
#   the bogies  red: under each leg a beam like a flat roof, and two trucks with two wheels each
#   the girders two red boxes side by side all the way from behind the machinery house to the tip, tied by a cross beam at
#               the tip, one a quarter of the way in from there and one (blue beside red) near the middle, and from there
#               to the hinge by a zigzag; the trolley runs between them, its cab under it
#   over them   two blue tubes from the heads of the seaward legs to one head, thinner ones from that back to the landward
#               legs and on to the end of the girders, and a stair up the right-hand tube
#   behind      the machinery house, dark red, with a white-framed hatch in its end, a smaller one before it, and the
#               trolley's cable hanging in loops along the girder
#   the reel    a wheel of pale steel as high as two men, for the cable that feeds the crane, beside the low girder
# The game's own are the measures between: the rails 30.5 m apart, the legs 18 m apart along them, the girders 38 m up and the
# boom 48.8 m past the seaward rail; and the beam along the quay hangs higher, for cars drive under it.
#
# The front of the file is the sea. Its origin is on the quay between the four legs.
#
#   trim          what stands still: legs, girders as far as the boom's hinge, machinery house, tubes, stairs
#   boom, boom.walk     the girders over the water, from their hinge at the seaward legs; it turns up about its own x axis
#   stay.down     the stays that hold the boom when it lies out; stay.up when it is turned up by RAISED degrees
#   trolley       what runs between the girders, from its middle, with the driver's cab hung under it on the side to the land
#   glow.cab      the cab's windows, which hang from the trolley
#   spreader      the frame that takes hold of a container, from the top of the container
#   glow          the lamps under the girders; glow.boom the one under the boom
#   far, far.boom     plainer ones to be seen from far off, with the same stays
#
# Blender -b --factory-startup -P models/portcrane.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.ships import several  # noqa: E402

BLUE, NAVY, RED, HOUSE, WHITE = '#3d72a8', '#2f577f', '#bd4231', '#93372d', '#e6e2d8'
IRON, DARK, STEEL, YELLOW, GLASS, LAMP = '#454b4f', '#2b3033', '#a3a9a6', '#d9a83a', '#5b6f79', '#fff3d0'
SOFT = 180

#: The rails and the legs, the girders and their hinge, the ends, and the head the tubes meet in.
RAIL, LEG, GIRDER, HINGE = 15.25, 9.0, 38.0, 17.25
TIP, BACK, SIDE_BY, APEX, TOP = 64.0, -33.25, 3.2, 58.0, 44.4
#: How far the boom of a crane at rest is turned up.
RAISED = 76.0
#: How far either side of the trolley's middle its ropes hang.
ROPES = 1.9
#: The girder fore and aft between the legs, the beam along the quay, and where the K's strut is at either leg.
LOW, SILL, KNEE, NECK = 13.0, 6.7, 27.0, 24.6


def put(m, name, solid, at=(0, 0, 0), sharper=40):
    """A part with a place of its own. The far shape keeps the boom as a part too, for it lies out or stands up."""
    if not m.far:
        m.stand(name, solid, at, sharper)
    else:
        # Lying out where it belongs: whoever stands it up turns it about its hinge.
        m.parts['far.' + name] = crisp(m._checked(name, move(solid, at)), sharper)


def put_each(m, name, draw, places):
    """`several`, for what the far shape has as well: there it is drawn once for each place."""
    if not m.far:
        several(m, name, draw, places)
        return
    for at, (_, _, about) in places:
        class Placed:
            add = staticmethod(lambda part, solid, sharper=40, casts=True: m.add(part, move(turn(solid, 'Z', about), at), sharper, casts))
        draw(Placed)


def tube(a, b, radius, colour, few, sides=7):
    """A round strut from one place to another; from far off a square one."""
    return bar(a, b, radius * 1.8, radius * 1.8, colour) if few else pipe([a, b], radius, colour, sides)


def railed(ends, wide, posts=4, high=1.05, sides=(-1, 1)):
    """A walkway from one place to another with a rail along both its sides, or one: 1 is to the right for whoever walks there."""
    a, b = (Vector(p) for p in ends)
    out = (b - a).normalized().cross(Vector((0, 0, 1))) * (wide / 2 - 0.05)
    floor = bar(a, b, wide, 0.12, STEEL)
    for s in sides:
        for k in range(posts):
            p = a.lerp(b, (k + 0.02) / (posts - 0.96)) + out * s
            join(floor, bar(p, p + Vector((0, 0, high)), 0.07, 0.07, STEEL, up=(0, 1, 0)))
        for up in (0.55, high):
            join(floor, bar(a + out * s + Vector((0, 0, up)), b + out * s + Vector((0, 0, up)), 0.06, 0.06, STEEL))
    return floor


def bogies(k, few):
    """What a leg stands on: a beam like a flat roof along the rail, and under it two trucks with two wheels each."""
    k.add('trim', prism([(-2.75, 1.75), (2.75, 1.75), (2.75, 2.15), (1.05, 3.5), (-1.05, 3.5), (-2.75, 2.15)], -0.62, 0.62, RED, FRONT), 40)
    for s in (-1, 1):
        x = s * 1.5
        k.add('trim', prism([(x - 1.3, 0.75), (x + 1.3, 0.75), (x + 1.3, 1.15), (x + 0.55, 1.95), (x - 0.55, 1.95), (x - 1.3, 1.15)], -0.5, 0.5, RED, FRONT), 40)
        if few:
            continue
        # The motor on the truck's side, its cover, and the buffer at the end of the crane.
        for w in (-1, 1):
            k.add('trim', box((0.7, 0.55, 0.6), (x + s * 0.55, w * 0.74, 1.05), RED), 40)
        k.add('trim', box((0.3, 0.75, 0.5), (s * 2.9, 0, 1.0), YELLOW), 40)


def legs(m):
    few = m.far

    def leg(k):
        k.add('trim', box((1.7, 1.9, TOP - 3.4), (0, 0, (TOP + 3.4) / 2), BLUE), 40)
        bogies(k, few)
        if few:
            return
        # A collar where the girders meet the leg, and the plates it was bolted together at.
        for z in (20.0, 33.4):
            k.add('trim', box((1.86, 2.06, 0.34), (0, 0, z), NAVY), 40)

    def side(k):
        # Fore and aft: the low girder, the one at the head, and between them the K.
        k.add('trim', box((1.3, 2 * RAIL - 1.7, 1.9), (0, 0, LOW), BLUE), 40)
        k.add('trim', box((1.3, 2 * RAIL - 1.7, 1.6), (0, 0, 41.9), BLUE), 40)
        sea, land = RAIL - 0.6, -RAIL + 0.6
        k.add('trim', tube((0, sea, 40.9), (0, land, KNEE + 0.5), 0.5, BLUE, few), 40)
        k.add('trim', tube((0, land, KNEE - 0.4), (0, sea, NECK + 0.3), 0.38, BLUE, few), 40)
        k.add('trim', tube((0, sea, NECK - 0.5), (0, land, LOW + 1.5), 0.45, BLUE, few), 40)
        if few:
            return
        # The plates the braces are welded to.
        for y, z, tall in ((land, KNEE, 2.4), (sea, NECK, 2.2)):
            k.add('trim', box((0.3, 1.5, tall), (0, y, z), NAVY), 40)

    places = [((x, y, 0), (0, 0, 0 if x > 0 else 180)) for x in (-LEG, LEG) for y in (-RAIL, RAIL)]
    put_each(m, 'leg', leg, places)
    put_each(m, 'side', side, [((x, 0, 0), (0, 0, 0)) for x in (-LEG, LEG)])
    for y in (-RAIL, RAIL):
        # Along the quay: low down, with its ends drawn down into the legs, and over the girders' heads.
        half = LEG - 0.75
        under = [(-half, SILL - 1.1), (half, SILL - 1.1)] if few else [(-half, SILL - 2.3), (-half + 1.6, SILL - 1.1), (half - 1.6, SILL - 1.1), (half, SILL - 2.3)]
        m.add('trim', prism(under + [(half, SILL + 1.1), (-half, SILL + 1.1)], y - 0.68, y + 0.68, BLUE, FRONT), 40)
        m.add('trim', box((2 * LEG + 1.5, 1.94, 2.2), (0, y, 43.5), BLUE), 40)
    put_each(m, 'hanger', lambda k: k.add('trim', box((0.5, 1.3, 5.2), (0, 0, 0), BLUE), 40), [((x * (SIDE_BY + 0.78), y, GIRDER + 2.2), (0, 0, 0)) for y in (-RAIL, RAIL) for x in (-1, 1)])
    if few:
        return
    wheels = [(x + a, y, 0.42) for x in (-LEG, LEG) for y in (-RAIL, RAIL) for a in (-2.25, -0.75, 0.75, 2.25)]
    several(m, 'wheel', lambda k: k.add('trim', lathe([(0, -0.2), (0.4, -0.2), (0.4, 0.2), (0, 0.2)], 8, DARK, axis=1), 50, casts=False), wheels)
    reel(m)
    # A walkway with its rail along the top of each low girder, and one along the heads of the seaward legs.
    for s in (-1, 1):
        m.add('trim', railed([(s * (LEG + 1.05), -13.8, LOW + 1.0), (s * (LEG + 1.05), 13.8, LOW + 1.0)], 0.8, posts=6, sides=(s,)), SOFT, casts=False)
    m.add('trim', railed([(-LEG, RAIL - 1.3, TOP + 0.25), (LEG, RAIL - 1.3, TOP + 0.25)], 0.9, posts=6, sides=(-1, 1)), SOFT, casts=False)


def reel(m):
    """The reel that takes up the cable the crane is fed by: a wheel with spokes beside the low girder, and the cable down from it."""
    x, y, z, r = LEG + 2.0, 3.0, LOW + 2.2, 2.55
    steps = 16
    rings = []
    for k in range(steps):
        a = 2 * math.pi * k / steps
        c, s = math.cos(a), math.sin(a)
        rings.append([Vector((x + d, y + c * q, z + s * q)) for d, q in ((-0.2, r), (0.2, r), (0.16, r - 0.75), (-0.16, r - 0.75))])
    m.add('trim', sweep(rings, STEEL, loop=True), 50)
    for k in range(4):
        a = math.pi * k / 4
        m.add('trim', bar((x, y - math.cos(a) * (r - 0.6), z - math.sin(a) * (r - 0.6)), (x, y + math.cos(a) * (r - 0.6), z + math.sin(a) * (r - 0.6)), 0.14, 0.18, STEEL, up=(1, 0, 0)), SOFT, casts=False)
    m.add('trim', move(lathe([(0, -1.2), (0.55, -1.2), (0.6, 0.3), (0, 0.3)], 8, NAVY, axis=0), (x, y, z)), 50)
    m.add('trim', pipe([(x, y + r - 0.2, z), (x, y + r - 0.2, 4.0), (x - 0.6, RAIL - 4.5, 0.5)], 0.07, DARK, 4), SOFT, casts=False)


def zigzag(y0, y1, count, x, z, thick, colour):
    """Braces back and forth between two girders, `x` to either side."""
    solid = None
    for k in range(count):
        a, b = y0 + (y1 - y0) * k / count, y0 + (y1 - y0) * (k + 1) / count
        s = 1 if k % 2 else -1
        one = bar((-s * x, a, z), (s * x, b, z), thick, thick, colour)
        solid = join(solid, one) if solid else one
    return solid


def girders(m):
    """The part of the girders that stands still, and what is on it: the machinery house and the walkways."""
    for x in (-SIDE_BY, SIDE_BY):
        m.add('trim', box((1.1, HINGE - BACK, 2.3), (x, (HINGE + BACK) / 2, GIRDER), RED), 40)
    for y in (BACK + 0.6, -16.6, HINGE - 1.0):
        m.add('trim', box((2 * SIDE_BY, 0.9, 0.6), (0, y, GIRDER + 1.3), RED), 40)
    # The machinery house on its frame, and the one with the switches before it.
    floor = GIRDER + 1.5
    house = prism([(-4.6, 0.0), (4.6, 0.0), (4.6, 5.0), (3.9, 5.6), (-3.9, 5.6), (-4.6, 5.0)], -31.9, -20.4, HOUSE, FRONT, (0, 0, floor))
    m.add('trim', house if m.far else soften(house, 0.12, 1), 35)
    front = box((6.0, 3.6, 3.2), (-0.8, -18.2, floor + 1.6), RED)
    m.add('trim', front if m.far else soften(front, 0.1, 1), 35)
    m.add('trim', box((9.6, 15.9, 0.34), (0, -24.3, floor - 0.1), NAVY), 40)
    if m.far:
        return
    m.add('trim', zigzag(-15.6, HINGE - 1.6, 5, SIDE_BY - 0.4, GIRDER + 1.25, 0.3, RED), SOFT, casts=False)
    # Its hatch with a white frame, its louvres, the ribs of its sides, what is on its roof and the rail round that.
    for x0, x1, z0, z1 in ((-2.2, -1.9, 0.5, 4.2), (1.9, 2.2, 0.5, 4.2), (-2.2, 2.2, 3.9, 4.2)):
        m.add('trim', box((x1 - x0, 0.16, z1 - z0), ((x0 + x1) / 2, -31.9, floor + (z0 + z1) / 2), WHITE), 40, casts=False)
    several(m, 'louvre', lambda k: k.add('trim', box((0.12, 1.5, 1.7), (0, 0, 0), NAVY), 40, casts=False), [(s * 4.6, y, floor + 3.0) for y in (-29.8, -23.0) for s in (-1, 1)])
    several(m, 'seam', lambda k: k.add('trim', box((0.14, 0.16, 4.7), (0, 0, 0), RED), 40, casts=False), [(s * 4.6, y, floor + 2.5) for y in (-27.9, -26.1, -24.9) for s in (-1, 1)])
    m.add('trim', box((3.0, 4.0, 1.3), (-0.6, -28.0, floor + 6.0), HOUSE), 40)
    m.add('trim', box((1.7, 1.7, 0.9), (1.9, -22.6, floor + 5.9), STEEL), 40)
    m.add('trim', box((1.3, 1.3, 0.8), (-2.2, -18.2, floor + 3.5), STEEL), 40)
    for s in (-1, 1):
        m.add('trim', railed([(s * 5.1, -31.9, floor - 0.1), (s * 5.1, -16.6, floor - 0.1)], 0.8, posts=5, sides=(s,)), SOFT, casts=False)
        m.add('trim', railed([(s * (SIDE_BY + 1.0), -16.2, GIRDER + 0.3), (s * (SIDE_BY + 1.0), HINGE - 3.4, GIRDER + 0.3)], 0.9, posts=6, sides=(s,)), SOFT, casts=False)
    # The trolley's cable, in loops from a rail along the girder.
    x = SIDE_BY + 1.35
    m.add('trim', bar((x, BACK + 0.4, GIRDER - 1.0), (x, 1.0, GIRDER - 1.0), 0.2, 0.3, IRON), SOFT, casts=False)
    for y in (-30.0, -2.0):
        m.add('trim', box((1.0, 0.2, 0.16), (x - 0.4, y, GIRDER - 0.8), IRON), SOFT, casts=False)
    drops = [2.9, 3.3, 3.1, 3.4, 3.0, 3.2, 2.6, 2.2, 1.7]
    for k, drop in enumerate(drops):
        y0, wide = BACK + 1.2 + k * 2.3, 2.1
        points = [(x, y0 + wide * u, GIRDER - 1.1 - drop * v) for u, v in ((0, 0), (0.1, 0.62), (0.5, 1), (0.9, 0.62), (1, 0))]
        m.add('trim', pipe(points, 0.09, DARK, 3), SOFT, casts=False)
    # The lamps that light the apron, under the girders.
    lamps = ((-SIDE_BY, -11.25), (SIDE_BY, -11.25), (-SIDE_BY, 11.25), (SIDE_BY, 11.25))
    several(m, 'lamp', lambda k: k.add('trim', box((0.9, 1.1, 0.3), (0, 0, 0), DARK), 40, casts=False), [(x, y, GIRDER - 1.25) for x, y in lamps])
    for x, y in lamps:
        m.add('glow', box((0.74, 0.94, 0.12), (x, y, GIRDER - 1.42), LAMP), SOFT, casts=False)


def frame(m):
    """The tubes over the seaward legs, drawn together in one head, and those back from it."""
    few = m.far
    for s in (-1, 1):
        m.add('trim', tube((s * (LEG - 0.1), RAIL, TOP), (s * 2.0, RAIL, APEX), 0.55, BLUE, few, 8), 40)
        m.add('trim', tube((s * 2.2, RAIL - 0.5, APEX - 0.3), (s * (LEG - 1.2), -RAIL, TOP), 0.38, BLUE, few), 40)
        m.add('trim', tube((s * 1.5, RAIL - 0.9, APEX + 0.2), (s * 5.2, -31.4, GIRDER + 1.2), 0.2, NAVY, few, 5), SOFT)
    m.add('trim', box((5.6, 2.4, 1.7), (0, RAIL, APEX + 0.1), BLUE), 40)
    if few:
        return
    # The head: a platform with a rail, the sheaves the boom's ropes run over, a mast and its red lamp.
    m.add('trim', railed([(-3.3, RAIL, APEX + 1.05), (3.3, RAIL, APEX + 1.05)], 3.0, posts=4), SOFT, casts=False)
    several(m, 'sheave', lambda k: k.add('trim', lathe([(0, -0.2), (0.75, -0.2), (0.75, 0.2), (0, 0.2)], 8, NAVY, axis=0), 50), [(x, RAIL + 0.5, APEX + 1.3) for x in (-1.3, 1.3)])
    m.add('trim', bar((2.6, RAIL - 1.0, APEX + 1.0), (2.6, RAIL - 1.0, APEX + 4.4), 0.14, 0.14, WHITE, up=(0, 1, 0)), 40, casts=False)
    m.add('trim', box((0.4, 0.4, 0.5), (2.6, RAIL - 1.0, APEX + 4.5), RED), 40, casts=False)
    # The stair up the right-hand tube, in three flights with a landing between.
    places = [Vector((LEG - 1.0, RAIL - 1.25, TOP + 0.6)).lerp(Vector((3.1, RAIL - 1.25, APEX + 1.0)), t) for t in (0, 1 / 3, 2 / 3, 1)]
    for a, b in zip(places, places[1:]):
        b = b - Vector((-0.8, 0, 0))
        m.add('trim', bar(a, b, 0.75, 0.12, STEEL), SOFT, casts=False)
        m.add('trim', box((1.5, 0.85, 0.1), (b.x - 0.5, b.y, b.z), STEEL), SOFT, casts=False)
        for w in (-1, 1):
            m.add('trim', bar(a + Vector((0, w * 0.37, 1.0)), b + Vector((0, w * 0.37, 1.0)), 0.06, 0.06, STEEL), SOFT, casts=False)


def stairs(m):
    """The stairs up the outside of a landward leg, back and forth, from over the bogies to the girders."""
    if m.far:
        return
    x, flights, low, high = -LEG - 1.55, 8, 6.2, 39.0
    rise = (high - low) / flights

    def flight(k):
        a, b = Vector((0, -1.5, 0)), Vector((0, 1.5, rise))
        k.add('trim', bar(a, b, 0.8, 0.14, STEEL), SOFT, casts=False)
        for s in (-1, 1):
            k.add('trim', bar(a + Vector((s * 0.4, 0, 1.0)), b + Vector((s * 0.4, 0, 1.0)), 0.06, 0.06, STEEL), SOFT, casts=False)
        k.add('trim', box((1.5, 0.9, 0.12), (0.3, 1.9, rise), STEEL), SOFT, casts=False)

    several(m, 'flight', flight, [((x, -RAIL, low + rise * k), (0, 0, 180 * (k % 2))) for k in range(flights)])
    # Two rails that hold the landings, and the ladder up to the foot of the stairs.
    for y in (-RAIL - 2.25, -RAIL + 2.25):
        m.add('trim', bar((x - 0.35, y, low - 0.1), (x - 0.35, y, high + 0.6), 0.14, 0.14, NAVY, up=(0, 1, 0)), SOFT, casts=False)
    m.add('trim', box((1.5, 0.9, 0.12), (x + 0.3, -RAIL - 1.9, low), STEEL), SOFT, casts=False)
    for s in (-0.25, 0.25):
        m.add('trim', bar((x + 0.2 + s, -RAIL - 1.5, 3.0), (x + 0.2 + s, -RAIL - 1.5, low + 1.0), 0.08, 0.08, STEEL, up=(0, 1, 0)), SOFT, casts=False)
    m.add('trim', bar((x + 0.2, -RAIL - 1.5, 3.1), (-LEG, -RAIL - 0.5, 3.1), 0.3, 0.16, IRON), SOFT, casts=False)


#: How far out along the boom its cross beams are, and where the stays are made fast.
MIDDLE, OUTER = 20.0, 34.0
STAYS = (MIDDLE, OUTER)


def boom(m):
    """The girders over the water, drawn from their hinge."""
    long = TIP - HINGE
    solid = None
    for x in (-SIDE_BY, SIDE_BY):
        beam = prism([(-0.4, -1.1), (long, -0.75), (long, 1.1), (-0.4, 1.1)], x - 0.5, x + 0.5, RED)
        solid = join(solid, beam) if solid else beam
    for y, colour in ((0.7, RED), (MIDDLE, RED), (MIDDLE + 1.7, BLUE), (OUTER, RED), (long - 0.5, RED)):
        join(solid, box((2 * SIDE_BY, 0.9, 0.9 if y < long - 1 else 1.7), (0, y, 0.95 if y < long - 1 else 0.2), colour))
    join(solid, zigzag(1.4, MIDDLE - 0.6, 4, SIDE_BY - 0.35, 1.0, 0.45, RED))
    if not m.far:
        walks = None
        for s in (-1, 1):
            walk = railed([(s * (SIDE_BY + 0.95), 0.6, 0.3), (s * (SIDE_BY + 0.95), long - 1.0, 0.3)], 0.9, posts=8, sides=(s,))
            walks = join(walks, walk) if walks else walk
        # A platform with a rail at the tip, the posts the stays are made fast to, and the lamps.
        join(walks, railed([(-SIDE_BY - 1.2, long + 0.55, 0.9), (SIDE_BY + 1.2, long + 0.55, 0.9)], 1.2, posts=6, sides=(-1, 1)))
        for x in (-SIDE_BY, SIDE_BY):
            for y in STAYS:
                join(walks, box((0.44, 1.5, 1.3), (x, y, 1.65), RED))
            join(walks, box((0.9, 1.1, 0.3), (x, 14.0, -1.1), DARK))
        glow = join(*[box((0.74, 0.94, 0.12), (x, 14.0, -1.29), LAMP) for x in (-SIDE_BY, SIDE_BY)])
    put(m, 'boom', solid, (0, HINGE, GIRDER))
    if not m.far:
        m.stand('boom.walk', walks, (0, HINGE, GIRDER), SOFT)
        m.stand('glow.boom', glow, (0, HINGE, GIRDER), SOFT)


def stays(m):
    if m.far:
        return
    head = Vector((0, RAIL + 0.8, APEX + 0.3))
    for name, lift in (('stay.down', 0.0), ('stay.up', RAISED)):
        solid = None
        c, s_ = math.cos(math.radians(lift)), math.sin(math.radians(lift))
        for reach in STAYS:
            y, z = reach, 2.15
            foot = (HINGE + y * c - z * s_, GIRDER + y * s_ + z * c)
            for s in (-1, 1):
                one = bar((s * 2.3, head.y, head.z), (s * SIDE_BY, *foot), 0.26, 0.42, NAVY)
                solid = join(solid, one) if solid else one
        m.stand(name, solid, (0, 0, 0), SOFT)


def trolley(m):
    """What runs between the girders, on a rail along the inside of each: a frame on four wheels with the ropes' sheaves, and the
    cab under it."""
    if m.far:
        return
    solid = None
    for y in (-2.0, 2.0):
        one = box((4.9, 0.7, 0.8), (0, y, -0.55), RED)
        solid = join(solid, one) if solid else one
    for x in (-1, 1):
        join(solid, box((0.6, 4.8, 0.7), (x * 1.9, 0, -0.5), RED))
        for y in (-1.6, 1.6):
            join(solid, move(lathe([(0, -0.16), (0.4, -0.16), (0.4, 0.16), (0, 0.16)], 7, DARK, axis=0), (x * 2.4, y, -0.5)))
        # The sheaves the ropes run over.
        for y in (-1.0, 1.0):
            join(solid, move(lathe([(0, -0.16), (0.55, -0.16), (0.55, 0.16), (0, 0.16)], 7, YELLOW, axis=0), (x * ROPES, y, 0.0)))
    join(solid, soften(box((3.3, 2.6, 0.7), (0, 0, -0.1), STEEL), 0.08, 1))
    # The landing beside the cab, with its rail.
    join(solid, railed([(-2.3, -3.6, -1.0), (2.3, -3.6, -1.0)], 2.2, posts=3, sides=(1,)))
    # The cab hangs behind the ropes, its floor glazed at the front, for he looks down past his knees.
    drop = -1.5
    for x in (-1, 1):
        join(solid, bar((x * 0.9, -2.2, -0.7), (x * 0.9, -4.6, drop + 0.1), 0.22, 0.3, NAVY))
    y0, y1, z0, z1 = -6.6, -3.6, drop - 2.5, drop
    cab = prism([(y0, z0), (y1 - 0.9, z0), (y1, z0 + 0.75), (y1 + 0.15, z1), (y0, z1)], -1.25, 1.25, WHITE)
    join(solid, soften(cab, 0.12, 1))
    join(solid, box((2.7, 3.3, 0.14), (0, (y0 + y1) / 2, z1 + 0.05), RED))
    join(solid, bar((1.25, y0 - 0.5, z0 + 0.05), (-1.25, y0 - 0.5, z0 + 0.05), 1.0, 0.1, STEEL))
    m.stand('trolley', solid, (0, 0, GIRDER), 50)
    glass = prism([(y1 - 0.80, z0 + 0.10), (y1 - 0.86, z0 + 0.02), (y1 + 0.03, z0 + 0.72), (y1 + 0.17, z1 - 0.30), (y1 + 0.10, z1 - 0.30), (y1 - 0.06, z0 + 0.74)], -1.05, 1.05, GLASS)
    for s in (-1, 1):
        join(glass, prism([(y0 + 0.9, z0 + 1.0), (y1 - 0.25, z0 + 1.0), (y1 - 0.08, z1 - 0.32), (y0 + 0.9, z1 - 0.32)], *sorted((s * 1.2, s * 1.275)), GLASS))
    m.stand('glow.cab', glass, (0, 0, GIRDER), 40)


def spreader(m):
    """Two long beams with a cross piece at each end, and on them the block the ropes lift. Twelve metres long along the quay."""
    if m.far:
        return
    half = 6.1
    solid = box((2 * half - 0.3, 0.34, 0.42), (0, -0.62, 0.32), YELLOW)
    join(solid, box((2 * half - 0.3, 0.34, 0.42), (0, 0.62, 0.32), YELLOW))
    for s in (-1, 1):
        join(solid, box((0.42, 2.44, 0.5), (s * (half - 0.21), 0, 0.27), YELLOW))
        join(solid, box((0.3, 1.0, 0.36), (s * 2.8, 0, 0.32), YELLOW))
        for y in (-1.0, 1.0):
            # The guides at the corners, and the sheave each rope goes round.
            join(solid, box((0.34, 0.12, 0.8), (s * (half - 0.2), y * 1.25, 0.05), RED))
            join(solid, move(lathe([(0, -0.14), (0.36, -0.14), (0.36, 0.14), (0, 0.14)], 6, IRON, axis=0), (s * ROPES, y, 1.12)))
        join(solid, box((0.5, 2.3, 0.36), (s * ROPES, 0, 0.86), RED))
    join(solid, soften(box((5.0, 1.1, 0.7), (0, 0, 0.86), RED), 0.08, 1))
    # In the file it lies on the quay under the crane, for it hangs from ropes, which are the game's.
    m.stand('spreader', solid, (0, 2.0, 0.35), 50)


def build(m):
    if m.far:
        # Seen from so far, creases are not worth their corners.
        near = m.add
        m.add = lambda part, solid, sharper=40, casts=True: near(part, solid, 91 if sharper < 91 else sharper, casts)
    legs(m)
    girders(m)
    frame(m)
    stairs(m)
    boom(m)
    stays(m)
    trolley(m)
    spreader(m)


make('machine', build, __file__, paintable=False)
