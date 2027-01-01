# A tracked road paver of the compact kind, for lanes and byroads: a hopper in front with its two sides
# folded half up, the engine under a cover behind it, the drivers' platform under a yellow roof, and on
# two long arms at the back the screed that lays the tarmac flat.
#
#   body               the dark fittings: the tracks, the arms, the platform, the screed, on the ground
#   painted            the hopper and the engine's covers, which take the paint
#   glass              the windscreen
#   driver             who works it, in hard hat and overalls: left out of one that stands parked
#   track.left, track.right   the tracks, which draw one shape
#   load               the tarmac in the hopper, heaped as when it is full: sinks as it is laid
#   far, far.*         the simple shape: far.<name> stands for the node <name>
#
# Build it with: blender -b --factory-startup -P models/paver.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix

from kit.yard.shapes import bent, rod
from kit.people.builds import WOMAN
from kit.people.seated import seat_in
from kit.works.base import add_copy, add_mesh, bake_shade, darken_low, export, start
from kit.works.plant import CHROME, DARK, GLASS, LENS, RED, STEEL, WORN, beacon, nub, track
from kit.works.solids import ABOVE, FRONT, SIDE, Shape, arc, rounded

PAINT = '#ffffff'
ROOF, UNDER = '#f0c53a', '#4b5154'
IRON, SCREED, TAR = '#555b5e', '#4e5457', '#2f3032'
#: The tracks' links and pads, dusty from the road.
LINKS, PADS = '#43474a', '#75797a'

#: Half the width of the body and of the strip it lays; where the hopper is, from front to back.
HALF, STRIP, HOPPER = 0.92, 1.0, (2.32, 0.6)
#: The canopy: how high its top is, and its ends.
CANOPY, CANOPY_FRONT, CANOPY_BACK = 2.96, 0.0, -1.86


def hopper(paint, trim):
    """Two sides hinged along the floor, that lean out, open in front: coloured outside and black within."""
    simple = paint.simple
    front, back = HOPPER
    side = rounded([(back, 0.66), (front - 0.16, 0.6, 0.05), (front, 0.82, 0.08), (front, 1.36, 0.2), (back + 0.1, 1.6, 0.06), (back, 1.6)], 1 if simple else 4)
    for s in (-1, 1):
        for shape, low, high, colour in ((paint, 0.0, 0.05, PAINT), (trim, -0.035, 0.001, TAR)):
            if shape is trim and simple:
                continue
            since = shape.mark()
            low, high = sorted((s * low, s * high))
            if simple or shape is trim:
                nub(shape, side, low, high, colour)
            else:
                shape.prism(side, low, high, colour, SIDE, 0.012)
            # It leans out as it rises.
            bent(shape, since, lambda x, y, z: (x + s * (0.5 + (z - 0.6) * 0.56), y, z))
        if simple:
            continue
        # The flap at the front of each side, folded in to hold the tarmac.
        flap = [(s * 0.46, 0.62), (s * 0.9, 1.34), (s * 0.68, 1.26), (s * 0.36, 0.7)]
        nub(trim, flap if s < 0 else flap[::-1], front - 0.12, front - 0.07, IRON, FRONT)
    # The floor, with the two conveyors in it, and the wall behind.
    rod(trim, (-0.52, back - 0.1, 0.5), (0.52, front - 0.02, 0.62), IRON)
    rod(trim, (-0.94, back - 0.08, 0.6), (0.94, back + 0.02, 1.52), TAR)
    if not simple:
        for x in (-0.24, 0.24):
            rod(trim, (x - 0.18, back, 0.6), (x + 0.18, front, 0.635), WORN)


def nose(trim):
    """The rollers in front that push the lorry along while it tips."""
    y = HOPPER[0] + 0.24
    rod(trim, (-0.85, y - 0.26, 0.38), (0.85, y - 0.12, 0.54), IRON)
    for s in (-1, 1):
        if trim.simple:
            rod(trim, (s * 0.06, y - 0.08, 0.38), (s * 0.84, y + 0.08, 0.54), STEEL)
            continue
        trim.cylinder((s * 0.08, y, 0.46), (s * 0.82, y, 0.46), 0.085, WORN, 8)
        for x in (0.06, 0.84):
            rod(trim, (s * (x - 0.02), y - 0.16, 0.4), (s * (x + 0.02), y + 0.03, 0.52), IRON)


def covers(paint, trim):
    """The engine's covers, wide as the tracks: the top climbs from the hopper to the drivers' feet, and
    the side comes down in one sweep behind the grille."""
    simple = paint.simple
    since = paint.mark()
    back = HOPPER[1] - 0.06
    side = rounded([(back, 0.86), (-0.5, 0.86, 0.1), (-0.86, 1.16, 0.3), (-1.5, 1.3, 0.05), (-1.5, 1.46), (-0.62, 1.52, 0.1), (-0.5, 1.92, 0.06), (0.1, 1.84, 0.2), (back, 1.6, 0.04)], 1 if simple else 4)
    paint.prism(side, -HALF, HALF, PAINT, SIDE, 0.045)
    if not simple:
        paint.sliced(since, [((0, 0, 1.2), (0, 0, 1)), ((0, 0, 1.52), (0, 0, 1)), ((0, 0.2, 0), (0, 1, 0)), ((-0.5, 0, 0), (1, 0, 0)), ((0.5, 0, 0), (1, 0, 0))])
    # The top draws in a little over the grille.
    bent(paint, since, lambda x, y, z: (x * (1 - 0.14 * max(0.0, z - 1.2) / 0.7), y, z))
    if simple:
        for s in (-1, 1):
            rod(trim, (s * 0.8, -0.38, 1.12), (s * (HALF + 0.006), 0.12, 1.58), TAR)
        return
    for s in (-1, 1):
        # The grille: a dark mouth leaning back, five blades across it.
        def at(y, z, out=0.0):
            return (s * (HALF * (1 - 0.14 * max(0.0, z - 1.2) / 0.7) + out), y - (z - 1.05) * 0.14, z)
        trim.pane([at(-0.3, 1.04), at(0.26, 1.04), at(0.26, 1.72), at(-0.3, 1.72)], (s, 0, 0.18), TAR, 0.008, 0.05)
        for k in range(5):
            z = 1.1 + k * 0.126
            foot, top = at(-0.27, z, -0.02), at(0.23, z + 0.05, 0.024)
            rod(paint, foot, (top[0], top[1], z + 0.05), PAINT)
        rod(trim, (s * (HALF - 0.01), 0.36, 0.95), (s * (HALF + 0.004), 0.375, 1.55), UNDER)
    rod(trim, (-0.2, -0.12, 1.875), (0.2, -0.08, 1.915), UNDER)


def platform(trim, glass):
    simple = trim.simple
    # What the drivers stand on, over the back of the tracks, and the panel before them.
    deck = trim.prism if not simple else lambda *a: nub(trim, *a[:5])
    deck(rounded([(-0.5, 1.4), (-1.78, 1.4), (-1.78, 1.56, 0.03), (-0.66, 1.56), (-0.6, 1.98, 0.05), (-0.42, 1.98, 0.05)], 1), -0.84, 0.84, UNDER, SIDE, 0.015)
    # The roof on its four posts: rolled down along its edges, a little higher in front.
    since = trim.mark()
    top = rounded([(-0.92, CANOPY - 0.13), (0.92, CANOPY - 0.13), (0.92, CANOPY - 0.04, 0.06), (0.62, CANOPY, 0.2), (-0.62, CANOPY, 0.2), (-0.92, CANOPY - 0.04, 0.06)], 3)
    if simple:
        top = [(p[0], p[1]) for p in top[:2]] + [(0.92, CANOPY - 0.05), (0.6, CANOPY), (-0.6, CANOPY), (-0.92, CANOPY - 0.05)]
    trim.prism(top, CANOPY_BACK, CANOPY_FRONT, ROOF, FRONT, 0.03)
    if not simple:
        trim.sliced(since, [((0, -0.3, 0), (0, 1, 0)), ((0, -1.5, 0), (0, 1, 0))])
    bent(trim, since, lambda x, y, z: (x, y, z - 0.09 * max(0.0, -0.3 - y) - 0.2 * max(0.0, y + 0.3)))
    if not simple:
        rod(trim, (-0.8, CANOPY_BACK + 0.12, CANOPY - 0.31), (0.8, CANOPY_FRONT - 0.12, CANOPY - 0.22), UNDER)
    for s in (-1, 1):
        for foot, head in (((-0.56, 1.5), (-0.34, 2.86)), ((-1.72, 1.5), (-1.66, 2.76))):
            since = trim.mark()
            rod(trim, (s * 0.76, foot[0] - 0.045, foot[1]), (s * 0.83, foot[0] + 0.045, head[1]), UNDER)
            bent(trim, since, lambda x, y, z: (x, y + (head[0] - foot[0]) * (z - foot[1]) / (head[1] - foot[1]), z))
    # The windscreen between the front posts.
    glass.pane([(-0.75, -0.48, 1.97), (0.75, -0.48, 1.97), (0.75, -0.35, 2.76), (-0.75, -0.35, 2.76)], (0, 1, -0.16), GLASS, 0.012, 0.012)
    if simple:
        return
    # A seat out at each side, so that each driver sees along his own edge of the road; between them the desk.
    for s in (-1, 1):
        seat = [(-1.08, 1.74), (-1.1, 1.86), (-1.46, 1.85), (-1.52, 2.36), (-1.61, 2.36), (-1.58, 1.76)]
        trim.prism(seat, s * 0.5 - 0.22, s * 0.5 + 0.22, DARK, SIDE, 0.03)
        rod(trim, (s * 0.5 - 0.09, -1.4, 1.54), (s * 0.5 + 0.09, -1.2, 1.74), UNDER)
        # The rail outside it, the ladder's rail behind.
        trim.pipe([(s * 0.83, -1.02, 1.56), (s * 0.83, -1.02, 2.0), (s * 0.83, -1.66, 2.0)], 0.02, UNDER, 4)
        trim.pipe([(s * 0.3, -1.8, 1.1), (s * 0.3, -1.84, 2.1)], 0.018, UNDER, 3)
        for z in (0.75, 1.05):
            rod(trim, (s * 0.3 - 0.16, -1.92, z), (s * 0.3 + 0.16, -1.76, z + 0.035), STEEL)
        # A mirror on an arm at the front of the roof.
        trim.pipe([(s * 0.8, -0.2, 2.68), (s * 1.0, -0.02, 2.62)], 0.014, UNDER, 4)
        rod(trim, (s * 0.94, -0.02, 2.4), (s * 1.08, 0.03, 2.66), UNDER)
    rod(trim, (-0.2, -0.92, 1.54), (0.2, -0.7, 2.04), UNDER)
    trim.cylinder((0, -0.95, 2.08), (0, -1.0, 2.11), 0.16, DARK, 8)
    trim.pipe([(0, -0.86, 1.98), (0, -0.97, 2.09)], 0.025, DARK, 4)


def exhaust(trim):
    if trim.simple:
        rod(trim, (-0.7, -0.12, 1.7), (-0.6, -0.02, 2.95), STEEL)
        return
    trim.cylinder((-0.65, -0.05, 1.7), (-0.65, -0.05, 2.2), 0.075, UNDER, 8)
    trim.pipe([(-0.65, -0.05, 2.18), (-0.65, -0.05, 2.98), (-0.65, 0.05, 3.1)], 0.04, STEEL, 5)


def crawler(shape):
    """One track about its own middle, with its frame and the little wheels that carry it."""
    track(shape, 0, 0.3, (1.42, 0.33), (-1.02, 0.33), 0.3, 18, 0.06, 0.028, LINKS, PADS)
    if shape.simple:
        return
    nub(shape, rounded([(1.4, 0.2), (1.5, 0.33), (1.4, 0.46), (-1.0, 0.46), (-1.1, 0.33), (-1.0, 0.2)], 1), -0.13, 0.13, IRON)
    for y in (1.42, 0.2, -1.02):
        big = y in (1.42, -1.02)
        r, z = (0.19, 0.33) if big else (0.1, 0.17)
        shape.lathe([(0, -0.16), (r, -0.155), (r, 0.155), (0, 0.16)], STEEL, 6, (0, y, z))


def arms(trim):
    """The long arms from the middle of the tracks back to the screed, bent up over the track's end."""
    for s in (-1, 1):
        x0, x1 = sorted((s * 0.89, s * 0.97))
        arm = [(0.62, 0.5), (0.7, 0.62), (0.56, 0.74), (-0.3, 0.82), (-0.86, 1.02), (-1.6, 0.98), (-2.1, 0.72), (-2.1, 0.5), (-1.62, 0.76), (-0.9, 0.82), (-0.3, 0.64)]
        if trim.simple:
            rod(trim, (x0, -2.1, 0.62), (x1, 0.6, 0.88), IRON)
            continue
        nub(trim, arm, x0, x1, IRON)
        # The ram that lifts the screed, from the platform's corner.
        trim.cylinder((s * 0.88, -1.62, 1.44), (s * 0.88, -1.76, 0.98), 0.04, UNDER, 5)
        trim.cylinder((s * 0.88, -1.76, 0.98), (s * 0.88, -1.84, 0.74), 0.024, CHROME, 4)
        trim.cylinder((s * 0.98, 0.62, 0.62), (s * 0.86, 0.62, 0.62), 0.07, STEEL, 7)


def screed(trim):
    """What lays the tarmac: a heavy plate across, a screw before it, plates at its ends."""
    if trim.simple:
        rod(trim, (-STRIP, -2.36, 0.1), (STRIP, -1.86, 0.58), SCREED)
        rod(trim, (-STRIP, -2.62, 0.3), (STRIP, -2.36, 0.36), STEEL)
        rod(trim, (-0.9, -2.3, 0.6), (0.9, -2.2, 1.12), SCREED)
        return
    trim.prism(rounded([(-1.86, 0.1, 0.02), (-1.9, 0.56, 0.05), (-2.24, 0.6, 0.03), (-2.36, 0.36, 0.03), (-2.36, 0.1)], 1), -STRIP, STRIP, SCREED, SIDE)
    rod(trim, (-0.94, -1.7, 0.24), (0.94, -1.62, 0.32), STEEL)
    for k in range(4):
        x = -0.75 + k * 0.5
        trim.lathe([(0, -0.03), (0.17, 0, True), (0, 0.03)], WORN, 6, (x, -1.66, 0.28))
    # The step the men walk along behind, with its rail, and the boxes they steer it by.
    rod(trim, (-STRIP, -2.64, 0.3), (STRIP, -2.34, 0.345), STEEL)
    trim.pipe([(-0.86, -2.28, 0.56), (-0.86, -2.3, 1.12), (0.86, -2.3, 1.12), (0.86, -2.28, 0.56)], 0.022, UNDER, 4)
    rod(trim, (-0.86, -2.3, 0.82), (0.86, -2.28, 0.86), UNDER)
    rod(trim, (-0.5, -2.24, 0.58), (0.5, -1.98, 0.78), UNDER)
    for s in (-1, 1):
        x0, x1 = sorted((s * STRIP, s * (STRIP + 0.035)))
        trim.prism(rounded([(-1.5, 0.05), (-1.5, 0.34, 0.06), (-1.8, 0.52, 0.04), (-2.5, 0.52, 0.05), (-2.5, 0.05)], 1), x0, x1, WORN, SIDE)
        rod(trim, (s * 0.94 - 0.11, -2.5, 0.98), (s * 0.94 + 0.11, -2.38, 1.2), DARK)
        rod(trim, (s * (STRIP - 0.02), -2.28, 0.52), (s * (STRIP + 0.03), -2.24, 0.98), STEEL)


def heap(shape):
    """The tarmac: a long heap, steep to the sides, that slopes down to the front of the hopper."""
    rings = []
    for y, wide, top in ((0.64, 0.78, 1.32), (1.0, 0.8, 1.46), (1.5, 0.76, 1.4), (1.95, 0.66, 1.08), (2.18, 0.52, 0.76)):
        sway = 0.04 if y in (1.0, 1.95) else -0.03
        rings.append([(-wide * 0.62, y, 0.56), (-wide * 0.98, y, 0.6 + (top - 0.6) * 0.5), (-wide * 0.45 + sway, y, top - 0.04), (wide * 0.12 + sway, y, top), (wide * 0.6 + sway, y, top - 0.1), (wide * 0.97, y, 0.6 + (top - 0.6) * 0.42), (wide * 0.62, y, 0.56)])
    if shape.simple:
        rings = [rings[0], rings[2], rings[4]]
    shape.loft(rings, TAR, [True] * 7, [True] * 7, [True] * len(rings))


start()
paint, trim, glass, head, amber, tail, tar = (Shape() for _ in range(7))
hopper(paint, trim)
nose(trim)
covers(paint, trim)
platform(trim, glass)
exhaust(trim)
rod(trim, (-0.6, -1.5, 0.36), (0.6, 2.1, 0.88), UNDER)
arms(trim)
screed(trim)
for s in (-1, 1):
    # Work lamps under the front of the roof and the back of it, lamps for the road at the platform's corners.
    rod(trim, (s * 0.46, -0.12, 2.73), (s * 0.62, -0.02, 2.84), DARK)
    rod(head, (s * 0.48, -0.03, 2.75), (s * 0.6, -0.008, 2.825), LENS)
    rod(tail, (s * 0.66, -1.8, 1.42), (s * 0.8, -1.76, 1.5), RED)
beacon(trim, amber, (0.6, -1.5, CANOPY - 0.13))
heap(tar)
body = add_mesh('body', trim)
painted = add_mesh('painted', paint, parent=body)
panes = add_mesh('glass', glass, parent=body)
lamps = [add_mesh(name, lit, parent=body) for name, lit in (('lamp.head', head), ('lamp.amber', amber), ('lamp.tail', tail))]
load = add_mesh('load', tar, origin=(0, 1.4, 0.6), parent=body)
shape = Shape()
crawler(shape)
belt = add_mesh('track.left', shape, parent=body, frame=Matrix.Translation((-0.72, 0, 0)))
belts = [belt, add_copy('track.right', belt, (0.72, 0, 0), body)]
standing = [body, painted, panes, load] + lamps
bake_shade(standing, standing + belts)
bake_shade([belt], standing + belts)
darken_low(painted, 0.6, 1.2, 0.07)
# Who works it is shaded by the machine and leaves no shade on it.
someone = Shape()
seat_in(someone, (-0.5, -1.35, 1.925), hands=((-0.8, -0.98, 2.03), (-0.155, -1.0, 2.13)), feet=((-0.62, -0.86, 1.645), (-0.4, -0.86, 1.645)), lean=-24, build=WOMAN, top='#c8642a', bottom='#c8642a', skin='#e0ad84', gloves='#3b3f3c', hat='hardhat', hat_colour='#f1ece0', hairstyle='short', hair='#7b5634')
bake_shade([add_mesh('driver', someone, parent=body)], standing)

# The far shape.
paint, trim, tar = (Shape(simple=True) for _ in range(3))
hopper(paint, trim)
nose(trim)
covers(paint, trim)
platform(trim, trim)
exhaust(trim)
rod(trim, (-0.6, -1.5, 0.36), (0.6, 2.1, 0.88), UNDER)
for s in (-1, 1):
    with trim.at(Matrix.Translation((s * 0.72, 0, 0))):
        crawler(trim)
arms(trim)
screed(trim)
heap(tar)
bake_shade([add_mesh('far', trim), add_mesh('far.painted', paint), add_mesh('far.load', tar, origin=(0, 1.4, 0.6))])
export('machine', __file__)
