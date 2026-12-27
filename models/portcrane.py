# A container crane as big ports have them: four red legs on bogies that run along the quay on rails, tied to each other
# low down and braced by long diagonals; over them, blue, two girders side by side that carry the trolley from behind the
# landward legs out over the ship, the machinery house on their back end; and over the seaward legs a frame of red and
# white struts drawn together in one point, from which the stays hold up the boom and the back of the girders.
#
# The front of the file is the sea. Its origin is on the quay between the four legs. The rails are 30.5 m apart, the legs
# stand 18 m apart along them, the girders lie 38 m up and the boom reaches 48.8 m past the seaward rail.
#
#   trim          what stands still: legs, girders as far as the boom's hinge, machinery house, struts, stairs
#   boom, boom.walk     the girders over the water, from their hinge at the seaward legs; it turns up about its own x axis
#   stay.down     the stays that hold the boom when it lies out; stay.up when it is turned up by RAISED degrees
#   trolley       what runs along the girders, from its middle, with the driver's cab hung under it on the side to the land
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

RED, WHITE, BLUE, PALE = '#c4513c', '#ece6da', '#3f709c', '#5b88ae'
IRON, DARK, STEEL, YELLOW, GLASS, LAMP = '#454b4f', '#2b3033', '#9aa19f', '#d9a83a', '#5b6f79', '#fff3d0'
SOFT = 180

#: The rails and the legs, the girders and their hinge, the ends, and the point the struts meet in.
RAIL, LEG, GIRDER, HINGE = 15.25, 9.0, 38.0, 17.25
TIP, BACK, SIDE_BY, APEX, TOP = 64.0, -33.25, 3.2, 58.0, 44.4
#: How far the boom of a crane at rest is turned up.
RAISED = 76.0
#: How high the trolley's middle is over the girders' middle.
TROLLEY = 2.4


def banded(start, end, width, height, bands, colours=(RED, WHITE), up=(0, 0, 1)):
    """A bar in bands of two colours, as what sticks up into the air is painted."""
    start, end = Vector(start), Vector(end)
    solid = bar(start, end, width, height, colours[0], up=up)
    way = end - start
    axis = max(range(3), key=lambda i: abs(way[i]))
    slice_at(solid, axis, [start[axis] + way[axis] * k / bands for k in range(1, bands)])
    paint(solid, colours[1], lambda p: int((p[axis] - start[axis]) / way[axis] * bands) % 2 == 1)
    return solid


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


def legs(m):
    few = m.far

    def leg(k):
        k.add('trim', box((1.7, 1.9, TOP - 3.0), (0, 0, (TOP + 3.0) / 2), RED), 40)
        if few:
            k.add('trim', box((5.8, 1.5, 2.7), (0, 0, 1.75), RED), 40)
            return
        # It stands on a beam along the rail, that on two bogies with four wheels each, and there is a bumper at its end.
        k.add('trim', prism([(-2.7, 1.85), (2.7, 1.85), (2.7, 2.4), (1.2, 3.3), (-1.2, 3.3), (-2.7, 2.4)], -0.75, 0.75, RED, FRONT), 40)
        for s in (-1, 1):
            k.add('trim', box((2.5, 1.1, 1.15), (s * 1.55, 0, 1.35), IRON), 40)
        k.add('trim', box((0.34, 0.8, 0.6), (2.95, 0, 1.3), YELLOW), 40)

    def side(k):
        # Fore and aft: the tie low down, the girder at the top, the long diagonal, and two braces under the tie.
        k.add('trim', box((1.3, 2 * RAIL - 1.7, 1.7), (0, 0, 13.0), RED), 40)
        k.add('trim', box((1.3, 2 * RAIL - 1.7, 1.5), (0, 0, 41.0), RED), 40)
        k.add('trim', bar((0, -RAIL + 0.6, 14.2), (0, RAIL - 0.6, 39.9), 0.85, 0.95, RED), 40)
        for s in (-1, 1) if not few else ():
            k.add('trim', bar((0, s * (RAIL - 0.7), 5.6), (0, s * 4.6, 12.6), 0.6, 0.65, RED), 40)

    places = [((x, y, 0), (0, 0, 0 if x > 0 else 180)) for x in (-LEG, LEG) for y in (-RAIL, RAIL)]
    put_each(m, 'leg', leg, places)
    put_each(m, 'side', side, [((x, 0, 0), (0, 0, 0)) for x in (-LEG, LEG)])
    for y in (-RAIL, RAIL):
        # Across, along the quay: low down, and over the girders' heads, clear of the trolley and its load.
        m.add('trim', box((2 * LEG - 1.5, 1.2, 1.5), (0, y, 13.0), RED), 40)
        m.add('trim', box((2 * LEG + 1.5, 1.94, 1.9), (0, y, 43.65), RED), 40)
    put_each(m, 'hanger', lambda k: k.add('trim', box((0.5, 1.1, 5.0), (0, 0, 0), RED), 40), [((x * (SIDE_BY + 0.78), y, GIRDER + 2.4), (0, 0, 0)) for y in (-RAIL, RAIL) for x in (-1, 1)])
    if few:
        return

    def wheel(k):
        k.add('trim', lathe([(0, -0.2), (0.36, -0.2), (0.36, 0.2), (0, 0.2)], 8, STEEL, axis=1), 50, casts=False)

    several(m, 'wheel', wheel, [(x + a, y, 0.38) for x in (-LEG, LEG) for y in (-RAIL, RAIL) for a in (-2.35, -0.8, 0.8, 2.35)])
    # The reel that takes up the power cable, standing on the tie behind the seaward leg.
    reel = lathe([(0, -0.22), (2.45, -0.22), (2.6, 0), (2.45, 0.22), (0, 0.22)], 14, IRON, axis=0)
    m.add('trim', move(reel, (LEG + 1.55, 11.6, 12.6)), 50)
    m.add('trim', move(lathe([(0, -1.0), (0.7, -1.0), (0.7, 0.34), (0, 0.34)], 8, STEEL, axis=0), (LEG + 1.55, 11.6, 12.6)), 50)
    # A walkway with its rail along each low tie, on the outside.
    for s in (-1, 1):
        m.add('trim', railed([(s * (LEG + 1.05), -13.8, 14.0), (s * (LEG + 1.05), 8.4 if s > 0 else 13.8, 14.0)], 0.8, sides=(s,)), SOFT, casts=False)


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


def girders(m):
    """The part of the girders that stands still, and what is on it: the machinery house and the walkways."""
    for x in (-SIDE_BY, SIDE_BY):
        m.add('trim', box((1.1, HINGE - BACK, 2.3), (x, (HINGE + BACK) / 2, GIRDER), BLUE), 40)
    for y in (BACK + 0.6, -24.0):
        m.add('trim', box((2 * SIDE_BY, 1.0, 1.5), (0, y, GIRDER), BLUE), 40)
    house = prism([(-4.7, 0.0), (4.7, 0.0), (4.7, 5.0), (3.6, 5.9), (-3.6, 5.9), (-4.7, 5.0)], -31.8, -18.6, BLUE, FRONT, (0, 0, GIRDER + 1.1))
    if not m.far:
        soften(house, 0.14, 1)
    m.add('trim', house, 35)
    if m.far:
        return
    # Its door, its louvres and the hoists on its roof.
    several(m, 'louvre', lambda k: k.add('trim', box((0.12, 1.4, 1.7), (0, 0, 0), PALE), 40, casts=False), [(s * 4.7, y, GIRDER + 4.2) for y in (-29.3, -27.3, -25.3) for s in (-1, 1)])
    m.add('trim', box((1.1, 0.14, 2.1), (-2.4, -18.6, GIRDER + 2.4), WHITE), 40, casts=False)
    m.add('trim', box((2.6, 3.4, 1.0), (0.6, -28.4, GIRDER + 7.5), WHITE), 40)
    m.add('trim', box((1.6, 1.6, 0.7), (-1.6, -22.4, GIRDER + 7.4), STEEL), 40)
    # Walkways outside the girders.
    for s in (-1, 1):
        m.add('trim', railed([(s * (SIDE_BY + 1.0), -17.4, GIRDER + 0.3), (s * (SIDE_BY + 1.0), HINGE - 3.4, GIRDER + 0.3)], 0.9, posts=5, sides=(s,)), SOFT, casts=False)
    # The lamps that light the apron, under the girders.
    lamps = ((-SIDE_BY, -11.25), (SIDE_BY, -11.25), (-SIDE_BY, 11.25), (SIDE_BY, 11.25))
    several(m, 'lamp', lambda k: k.add('trim', box((0.9, 1.1, 0.3), (0, 0, 0), DARK), 40, casts=False), [(x, y, GIRDER - 1.25) for x, y in lamps])
    for x, y in lamps:
        m.add('glow', box((0.74, 0.94, 0.12), (x, y, GIRDER - 1.42), LAMP), SOFT, casts=False)


def frame(m):
    """The struts over the seaward legs, drawn together in one point, and the stays back from it."""
    bands = 5
    few = m.far
    for s in (-1, 1):
        m.add('trim', banded((s * LEG, RAIL, TOP - 0.2), (s * 2.3, RAIL, APEX), 0.95, 1.0, bands, up=(0, 1, 0)), SOFT)
        m.add('trim', banded((s * LEG, -RAIL, TOP - 0.2), (s * 2.3, RAIL - 0.6, APEX - 0.4), 0.85, 0.85, 5), SOFT)
        m.add('trim', banded((s * 2.6, RAIL - 0.8, APEX + 0.3), (s * 6.1, -31.4, GIRDER + 1.0), 0.42, 0.5, 6), SOFT)
        # The far end of the stay is held off the machinery house by an arm from the girder.
        if not few:
            m.add('trim', box((3.4, 0.7, 0.7), (s * 4.9, -31.2, GIRDER + 0.75), BLUE), 40)
    m.add('trim', box((6.2, 2.6, 1.5), (0, RAIL, APEX + 0.1), RED), 40)
    if m.far:
        return
    m.add('trim', railed([(-3.1, RAIL, APEX + 1.0), (3.1, RAIL, APEX + 1.0)], 2.4, posts=3), SOFT, casts=False)
    m.add('trim', bar((0, RAIL, APEX + 0.8), (0, RAIL, APEX + 4.0), 0.14, 0.14, WHITE, up=(0, 1, 0)), 40, casts=False)
    m.add('trim', box((0.4, 0.4, 0.5), (0, RAIL, APEX + 4.1), RED), 40, casts=False)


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
            k.add('trim', bar(a + Vector((s * 0.4, 0, 1.0)), b + Vector((s * 0.4, 0, 1.0)), 0.06, 0.06, WHITE), SOFT, casts=False)
        k.add('trim', box((1.5, 0.9, 0.12), (0.3, 1.9, rise), STEEL), SOFT, casts=False)

    several(m, 'flight', flight, [((x, -RAIL, low + rise * k), (0, 0, 180 * (k % 2))) if k % 2 == 0 else ((x, -RAIL, low + rise * k), (0, 0, 180)) for k in range(flights)])
    # Two rails that hold the landings, and the ladder up to the foot of the stairs.
    for y in (-RAIL - 2.25, -RAIL + 2.25):
        m.add('trim', bar((x - 0.35, y, low - 0.1), (x - 0.35, y, high + 0.6), 0.12, 0.12, STEEL, up=(0, 1, 0)), SOFT, casts=False)
    m.add('trim', box((1.5, 0.9, 0.12), (x + 0.3, -RAIL - 1.9, low), STEEL), SOFT, casts=False)
    for s in (-0.25, 0.25):
        m.add('trim', bar((x + 0.2 + s, -RAIL - 1.5, 3.0), (x + 0.2 + s, -RAIL - 1.5, low + 1.0), 0.08, 0.08, WHITE, up=(0, 1, 0)), SOFT, casts=False)
    m.add('trim', bar((x + 0.2, -RAIL - 1.5, 3.1), (-LEG, -RAIL - 0.7, 3.1), 0.3, 0.16, IRON), SOFT, casts=False)


def boom(m):
    """The girders over the water, drawn from their hinge."""
    long = TIP - HINGE
    solid = None
    for x in (-SIDE_BY, SIDE_BY):
        beam = prism([(-0.4, -1.08), (long, -0.6), (long, 1.08), (-0.4, 1.08)], x - 0.5, x + 0.5, BLUE)
        slice_at(beam, 1, [long - 15 + 3.75 * k for k in range(4)])
        paint(beam, RED, lambda p: p.y > long - 15 and int((p.y - long + 15) / 3.75) % 2 == 0)
        paint(beam, WHITE, lambda p: p.y > long - 15 and int((p.y - long + 15) / 3.75) % 2 == 1)
        solid = join(solid, beam) if solid else beam
    for y in (long - 14.5, long - 0.5):
        join(solid, box((2 * SIDE_BY, 0.9, 1.3), (0, y, 0.2), RED))
    if not m.far:
        walks = None
        for s in (-1, 1):
            walk = railed([(s * (SIDE_BY + 0.95), 0.6, 0.3), (s * (SIDE_BY + 0.95), long - 1.0, 0.3)], 0.9, posts=7, sides=(s,))
            walks = join(walks, walk) if walks else walk
        # The posts the stays are made fast to, and the lamps.
        for x in (-SIDE_BY, SIDE_BY):
            for y in STAYS:
                join(walks, box((0.5, 1.3, 1.5), (x, y, 1.7), RED if y > 30 else BLUE))
            join(walks, box((0.9, 1.1, 0.3), (x, 14.0, -1.05), DARK))
        glow = join(*[box((0.74, 0.94, 0.12), (x, 14.0, -1.24), LAMP) for x in (-SIDE_BY, SIDE_BY)])
    put(m, 'boom', solid, (0, HINGE, GIRDER))
    if not m.far:
        m.stand('boom.walk', walks, (0, HINGE, GIRDER), SOFT)
        m.stand('glow.boom', glow, (0, HINGE, GIRDER), SOFT)


#: How far out along the boom the stays are made fast.
STAYS = (17.5, 36.0)


def stays(m):
    if m.far:
        return
    head = Vector((0, RAIL + 0.8, APEX + 0.3))
    for name, lift in (('stay.down', 0.0), ('stay.up', RAISED)):
        solid = None
        c, s_ = math.cos(math.radians(lift)), math.sin(math.radians(lift))
        for reach in STAYS:
            y, z = reach, 2.2
            foot = (HINGE + y * c - z * s_, GIRDER + y * s_ + z * c)
            for s in (-1, 1):
                one = banded((s * 2.5, head.y, head.z), (s * SIDE_BY, *foot), 0.3, 0.42, 5 if reach > 20 else 3)
                solid = join(solid, one) if solid else one
        m.stand(name, solid, (0, 0, 0), SOFT)


def trolley(m):
    """What runs on the girders: a frame on eight wheels with the winch's sheaves, and the cab under it."""
    if m.far:
        return
    solid = box((6.9, 1.1, 0.8), (0, -1.9, -0.3), BLUE)
    join(solid, box((6.9, 1.1, 0.8), (0, 1.9, -0.3), BLUE))
    for x in (-1, 1):
        join(solid, box((0.9, 5.0, 0.72), (x * SIDE_BY, 0, -0.3), BLUE))
        for y in (-2.0, 2.0):
            join(solid, move(lathe([(0, -0.22), (0.45, -0.22), (0.45, 0.22), (0, 0.22)], 7, DARK, axis=0), (x * SIDE_BY, y, -0.80)))
        # The sheaves the ropes run over.
        for y in (-1.0, 1.0):
            join(solid, move(lathe([(0, -0.16), (0.62, -0.16), (0.62, 0.16), (0, 0.16)], 6, YELLOW, axis=0), (x * 2.5, y, -0.45)))
        join(solid, bar((x * 2.5, -1.9, -0.45), (x * 2.5, 1.9, -0.45), 0.2, 0.2, IRON))
    join(solid, soften(box((4.2, 3.0, 1.3), (0, 0, 0.7), PALE), 0.12, 1))
    # The cab hangs behind the ropes on two posts, its floor glazed at the front, for he looks down past his knees.
    drop = -TROLLEY - 1.5
    for x in (-1, 1):
        join(solid, bar((x * 0.9, -2.2, -0.4), (x * 0.9, -4.9, drop + 0.1), 0.22, 0.3, BLUE))
    y0, y1, z0, z1 = -6.6, -3.6, drop - 2.5, drop
    cab = prism([(y0, z0), (y1 - 0.9, z0), (y1, z0 + 0.75), (y1 + 0.15, z1), (y0, z1)], -1.25, 1.25, WHITE)
    join(solid, soften(cab, 0.12, 1))
    join(solid, box((2.7, 3.3, 0.14), (0, (y0 + y1) / 2, z1 + 0.05), BLUE))
    join(solid, bar((1.25, y0 - 0.5, z0 + 0.05), (-1.25, y0 - 0.5, z0 + 0.05), 1.0, 0.1, STEEL))
    m.stand('trolley', solid, (0, 0, GIRDER + TROLLEY), 50)
    up = Vector((0, 0.15, z1 - z0 - 0.75)).normalized()
    glass = prism([(y1 - 0.80, z0 + 0.10), (y1 - 0.86, z0 + 0.02), (y1 + 0.03, z0 + 0.72), (y1 + 0.17, z1 - 0.30), (y1 + 0.10, z1 - 0.30), (y1 - 0.06, z0 + 0.74)], -1.05, 1.05, GLASS)
    for s in (-1, 1):
        join(glass, prism([(y0 + 0.9, z0 + 1.0), (y1 - 0.25, z0 + 1.0), (y1 - 0.08, z1 - 0.32), (y0 + 0.9, z1 - 0.32)], *sorted((s * 1.2, s * 1.275)), GLASS))
    m.stand('glow.cab', glass, (0, 0, GIRDER + TROLLEY), 40)


def spreader(m):
    """Two long beams with a cross piece at each end, and on them the block the ropes lift. Twelve metres long along the quay."""
    if m.far:
        return
    half = 6.1
    solid = box((2 * half - 0.3, 0.34, 0.42), (0, -0.62, 0.32), YELLOW)
    join(solid, box((2 * half - 0.3, 0.34, 0.42), (0, 0.62, 0.32), YELLOW))
    for s in (-1, 1):
        join(solid, box((0.42, 2.44, 0.5), (s * (half - 0.21), 0, 0.27), YELLOW))
        join(solid, box((0.3, 1.0, 0.36), (s * 2.6, 0, 0.32), YELLOW))
        for y in (-1.0, 1.0):
            # The guides at the corners, and the sheave each rope goes round.
            join(solid, box((0.34, 0.12, 0.8), (s * (half - 0.2), y * 1.25, 0.05), RED))
            join(solid, move(lathe([(0, -0.14), (0.36, -0.14), (0.36, 0.14), (0, 0.14)], 6, IRON, axis=0), (s * 2.5, y, 1.12)))
        join(solid, box((0.5, 2.3, 0.36), (s * 2.5, 0, 0.86), IRON))
    join(solid, soften(box((5.6, 1.1, 0.7), (0, 0, 0.86), IRON), 0.08, 1))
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
