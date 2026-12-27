# The plane that came down in the meadow: a high-wing utility plane of the 1950s with a long deep nose,
# a cabin glazed all round under the wing and a tall square fin. It lies on its belly with one leg
# spread out beside it; the other leg, a wing and some panels came off on the way, and are parts of
# their own, each about its own middle and lying as it would on level ground.
#
#   body          the plane: what is left of it in one piece
#   wing          the wing that was torn off, its root to the left
#   wheel, leg    the wheel that came off, lying flat, and the leg it was on
#   door, cowl, sheet   three panels of its skin
#
# Blender -b --factory-startup -P models/wreck.py
import math
import os
import sys

import bmesh
from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import through  # noqa: E402
from kit.vehicle.odd import spun  # noqa: E402
from kit.vehicle.singles import ringed, sheet, slits  # noqa: E402
from kit.vehicle.skin import Skin, curve, finer, tidy_flat  # noqa: E402

# Paint that has stood in the sun for longer than anybody remembers, and what shows where it has gone.
CREAM, PALE, RED, LINE = '#e2d7ba', '#eae1c8', '#b25546', '#4b4744'
BARE, MUD, MOSS = '#cbc5b1', '#b39b78', '#c2bd93'
#: Where the sun has had the most of the red.
FADED = '#c27a68'
DECK, SEAM, DARK, INSIDE, RIB = '#5b5c59', '#a59d87', '#2f2e2b', '#5a574d', '#9c9f93'
GLASS, FRAME, SEAT, STEEL = '#8b9995', '#c9bfa4', '#7d5a41', '#7c7d78'
TYRE, WORN, OCHRE = '#383633', '#4a4743', '#c39a4a'

# How far ahead of the middle the skin of the nose starts: the wing's middle is just ahead of the origin.
NOSE = 2.77
HUB = (0, NOSE, 0.70)
#: The wing: its leading edge, its chord, the height of its middle and how far out its end is.
LEAD, CHORD, HIGH, REACH = 0.995, 1.75, 1.800, 6.96
#: How far out the right wing broke.
TEAR = 1.12


# --- The body ----------------------------------------------------------------------------------------

#: Along the body: half its width, its foot, the height it is widest at, its top, and how square it is
#: above and below that.
SHAPE = curve(
    (2.77, (0.425, 0.115, 0.70, 1.255, 2.2, 2.2)),
    (2.70, (0.462, 0.085, 0.70, 1.285, 2.2, 2.2)),
    (2.20, (0.500, 0.050, 0.69, 1.285, 2.4, 2.4)),
    (1.57, (0.540, 0.020, 0.66, 1.245, 2.8, 2.7)),
    (0.99, (0.570, 0.004, 0.64, 1.800, 3.6, 2.9)),
    (0.10, (0.580, 0.000, 0.64, 1.820, 3.8, 3.0)),
    (-0.53, (0.560, 0.004, 0.64, 1.780, 3.6, 3.0)),
    (-1.26, (0.500, 0.040, 0.66, 1.085, 2.7, 2.7)),
    (-2.60, (0.385, 0.150, 0.70, 1.065, 2.4, 2.4)),
    (-4.00, (0.245, 0.280, 0.74, 1.040, 2.3, 2.3)),
    (-4.90, (0.140, 0.370, 0.72, 0.985, 2.2, 2.2)),
    (-5.36, (0.050, 0.470, 0.64, 0.810, 2.0, 2.0)),
)
ALONG = [2.77, 2.70, 2.20, 1.57, 0.99, 0.10, -0.53, -1.26, -2.60, -4.00, -4.90, -5.36]
ROUND = [-90, -52, -18, 14, 42, 68, 90]


def station(y):
    half, low, belt, high, top, foot = SHAPE(y)
    places = []
    for angle in ROUND:
        a = math.radians(angle)
        c, s = abs(math.cos(a)), math.sin(a)
        power = top if s > 0 else foot
        x = 0.0 if abs(angle) == 90 else c ** (2 / power) * half
        places.append((x, y, belt + math.copysign(abs(s) ** (2 / power), s) * ((high - belt) if s > 0 else (belt - low))))
    return places


def dent(solid, at, way, wide, deep):
    """Pushes a soft hollow into a skin about a place: `deep` along `way` in the middle, nothing `wide` from it."""
    at, way = Vector(at), Vector(way).normalized()
    for vert in solid.verts:
        near = 1 - min(1.0, (vert.co - at).length / wide)
        vert.co += way * (deep * near * near * (3 - 2 * near))


def blotch(at, size, turn_, seed, long=1.0):
    """The outline of a patch where the paint has gone, round and uneven, no two alike."""
    a, b = at
    points = []
    for k in range(9):
        t = 2 * math.pi * k / 9
        r = size * (0.86 + 0.14 * math.sin(seed * 3.1 + 2 * t) + 0.08 * math.sin(seed * 1.7 + 3 * t))
        p, q = r * math.cos(t) * long, r * math.sin(t)
        points.append((a + p * math.cos(turn_) - q * math.sin(turn_), b + p * math.sin(turn_) + q * math.cos(turn_)))
    return points


def fuselage(m):
    """The skin with its faded bands and its worn places, the cabin hollow inside it, and a panel gone from the nose."""
    along = ALONG if not m.far else [2.77, 2.20, 1.57, 0.99, -0.53, -1.26, -4.00, -5.36]
    cage = through(ringed([station(y) for y in along], round_={3 if not m.far else 2: 0.4}, ends=(0.7, 0.3)), -9)
    if not m.far:
        # Finer first, for the hollows it was pushed into when it struck to be round ones.
        cage = finer(cage, 1)
        dent(cage, (0.10, 2.75, 0.02), (-0.1, -0.5, 1), 0.75, 0.15)
        dent(cage, (-0.52, 1.85, 0.45), (1, 0, 0.1), 0.55, 0.09)
        dent(cage, (0.50, -1.75, 0.62), (-1, 0, 0), 0.70, 0.10)
        dent(cage, (-0.28, -3.35, 0.72), (1, 0, -0.1), 0.65, 0.07)
        dent(cage, (0.05, -2.4, 1.08), (0, 0, -1), 0.55, 0.05)
    skin = Skin(cage, CREAM, 0)
    wrap = {'facing': -0.02}
    skin.print([(2.70, 0.525), (2.70, 0.875), (-0.6, 0.835), (-5.6, 0.955), (-5.6, 0.525)], 'side', RED)
    if m.far:
        skin.print([(2.60, 1.11), (1.60, 1.07), (1.60, 1.4), (2.60, 1.4)], 'side', DECK, **wrap)
        skin.print([(2.60, -0.1), (2.9, -0.1), (2.9, 1.5), (2.60, 1.5)], 'side', RED, **wrap)
        skin.print([(1.40, 1.23), (0.66, 1.00), (-1.22, 1.00), (-0.55, 1.66), (0.95, 1.68)], 'side', DARK)
        skin.print([(-0.44, 1.27), (0.44, 1.27), (0.36, 1.70), (-0.36, 1.70)], 'front', DARK, both=False, facing=0.1)
        m.add('body', tidy_flat(skin.solid, 20), 100)
        return
    skin.print([(2.70, 0.450), (2.70, 0.490), (-0.6, 0.490), (-5.6, 0.490), (-5.6, 0.450)], 'side', LINE)
    skin.print([(2.60, 1.11), (1.60, 1.07), (1.60, 1.4), (2.60, 1.4)], 'side', DECK, **wrap)
    skin.print([(2.66, -0.1), (2.9, -0.1), (2.9, 1.5), (2.66, 1.5)], 'side', RED, **wrap)
    # What the earth and the years have done to it: a tide line of mud, bare metal, moss where it stays damp.
    foot = [(2.9, 0.20), (2.2, 0.24), (1.5, 0.15), (0.7, 0.20), (-0.3, 0.13), (-1.2, 0.17), (-2.1, 0.25), (-2.9, 0.24), (-3.4, 0.10)]
    skin.print(foot + [(-3.4, -0.2), (2.9, -0.2)], 'side', MUD, **wrap)
    for k, (at, size, turn_, long, view, colour) in enumerate((
        ((-3.60, 0.76), 0.16, -0.05, 2.4, 'left', FADED),
        ((-2.05, 0.80), 0.15, 0.05, 2.2, 'side', FADED),
        ((0.02, -2.00), 0.19, 0.4, 1.5, 'top', MOSS),
    )):
        skin.print(blotch(at, size, turn_, k + 1, long), view, colour, both=False)
    # Seams, louvres, and the glass that is still in: the panes of the left side and the back of the cabin.
    for y in (1.52, -1.42):
        skin.seam([(y, -0.2), (y, 1.5)], 'side', SEAM, 0.010, facing=0.03)
    slits(skin, [((1.80 + 0.085 * k, 0.94), (1.80 + 0.085 * k, 1.07)) for k in range(6)], 0.030, colour=DARK)
    skin.seam([(0.63, 0.24), (0.63, 1.0)], 'left', SEAM, 0.012)
    for pane in (
        [(1.36, 1.215), (1.02, 1.03), (0.67, 1.02), (0.67, 1.66), (0.96, 1.66)],
        [(0.60, 1.02), (-0.10, 1.00), (-0.10, 1.67), (0.60, 1.67)],
        [(-0.17, 1.00), (-0.80, 1.00), (-0.60, 1.66), (-0.17, 1.67)],
    ):
        skin.print(pane, 'left', GLASS, both=False)
    skin.print([(-0.88, 1.01), (-1.24, 1.05), (-1.24, 2), (-0.55, 2), (-0.69, 1.66)], 'side', GLASS, **wrap)
    for x in (-0.24, 0.24):
        skin.seam([(x, -1.4), (x, -0.5)], 'top', FRAME, 0.045, both=False, facing=0.1)
    # The mouth of the cowling, dark round the spinner.
    mouth = [(0.335 * math.cos(math.pi * k / 7), HUB[2] + 0.02 + 0.40 * math.sin(math.pi * k / 7)) for k in range(14)]
    skin.sink(skin.region(mouth, 'front', both=False, facing=0.5), 0.16, DARK, DARK)
    solid = skin.solid
    tidy_flat(solid, 8.5)

    # The room inside, as wide as the walls let it be, and the ways into it on the side that was torn open.
    room = prism([(1.30, 0.26), (1.27, 1.10), (0.93, 1.66), (-0.52, 1.66), (-0.80, 1.20), (-0.72, 0.60), (-0.70, 0.26)], -0.6, 0.6, INSIDE)
    room = cut(room, prism([(-0.36, 0.2), (0.36, 0.2), (0.46, 0.46), (0.49, 1.10), (0.39, 1.7), (-0.39, 1.7), (-0.49, 1.10), (-0.46, 0.46)], -2, 2, INSIDE, FRONT), operation='INTERSECT')
    cut(solid, room)
    for outline in (
        [(0.60, 0.30), (0.60, 1.66), (-0.10, 1.66), (-0.10, 0.30)],
        [(1.34, 1.200), (1.00, 1.03), (0.67, 1.02), (0.67, 1.66), (0.95, 1.66)],
        [(-0.17, 1.00), (-0.80, 1.00), (-0.60, 1.66), (-0.17, 1.66)],
    ):
        cut(solid, prism(outline, 0.34, 0.9, FRAME))
    for low, high in ((-0.40, -0.03), (0.03, 0.40)):
        cut(solid, prism([(low, 1.285), (high, 1.285), (high * 0.86, 1.70), (low * 0.86, 1.70)], 0.80, 1.60, FRAME, FRONT))
    # The panel that is gone from the right of the nose.
    cut(solid, prism([(2.42, 0.58), (2.46, 0.90), (1.74, 0.89), (1.70, 0.52), (2.08, 0.50)], 0.20, 0.7, DARK))
    m.add('body', solid, 55)


def engine(m):
    """The heads of the cylinders where the panel is gone, and the short exhausts of the other side."""
    if m.far:
        return
    m.add('body', box((0.10, 0.76, 0.30), (0.20, 2.08, 0.70), STEEL))
    for y in (1.88, 2.09, 2.30):
        fins = [(0, 0.22), (0.060, 0.24)]
        for x in (0.27, 0.33, 0.39):
            fins += [(0.060, x), (0.088, x + 0.006), (0.088, x + 0.022), (0.060, x + 0.028)]
        m.add('body', move(lathe(fins + [(0, 0.430)], 6, RIB, axis=0), (-0.03, y, 0.70)), 100)
        m.add('body', pipe([(-0.42, y - 0.02, 0.33), (-0.55, y - 0.09, 0.27)], 0.034, STEEL, 5), 100)


def cabin(m):
    """Two seats, the panel in front of them and a stick each, seen through the doorway."""
    if m.far:
        return
    for x in (-0.24, 0.24):
        m.add('body', soften(prism([(0.42, 0.40), (0.42, 0.53), (0.00, 0.50), (0.00, 0.40)], x - 0.19, x + 0.19, SEAT), 0.03, 1), 100)
        back = [(0.03, 0.48), (-0.07, 0.48), (-0.22, 1.10), (-0.13, 1.13)]
        m.add('body', soften(prism(back, x - 0.18, x + 0.18, SEAT), 0.035, 1), 100)
        m.add('body', box((0.30, 0.34, 0.17), (x, 0.20, 0.32), DARK))
        m.add('body', pipe([(x, 0.66, 0.24), (x * 1.05, 0.53, 0.80)], 0.014, DARK, 5), 100)
    m.add('body', prism([(1.24, 0.80), (1.05, 0.80), (1.00, 1.15), (1.20, 1.19)], -0.47, 0.47, DECK))
    for x, z in ((-0.30, 1.05), (-0.18, 1.05), (-0.24, 0.94), (0.18, 1.05), (0.30, 1.05)):
        m.add('body', move(lathe([(0, -0.006), (0.046, -0.006), (0.046, 0.02), (0, 0.02)], 8, DARK, axis=1), (x, 1.05 - (z - 0.80) * 0.143, z)), 60)


# --- The wings ---------------------------------------------------------------------------------------

#: How thick a wing is along its chord, as a share of its greatest thickness.
FAT = curve((0, 0.0), (0.012, 0.30), (0.05, 0.60), (0.13, 0.86), (0.30, 1.0), (0.50, 0.88), (0.72, 0.55), (1.0, 0.04))
#: Where the wing's fixed part ends and the flap hangs behind it.
HINGE = 0.73


def slab(y, z, chord, thick, start=0.0, end=1.0, few=False):
    """A cross-section of a wing from `start` to `end` along its chord, as (along, up) places."""
    upper = [0.0, 0.05, 0.30, 0.72, 1.0] if few else [0.0, 0.02, 0.10, 0.30, 0.55, 1.0]
    ats = [start] + [t for t in upper if start < t < end] + [end]
    top = [(y - t * chord, z + (FAT(t) * thick / 2 + 0.06 * t * (1 - t)) * chord) for t in ats]
    foot = [(y - t * chord, z - (FAT(t) * thick / 2 - 0.06 * t * (1 - t)) * chord) for t in ats]
    if start == 0.0:
        foot = foot[1:]
    return top + foot[::-1]


def ring(x, start=0.0, end=HINGE, back=0.0, chord=None, thick=0.125, lift=0.0, few=False):
    return [Vector((x, a, b)) for a, b in slab(LEAD - back, HIGH + lift, chord or CHORD, thick, start, end, few)]


def other_side(solid):
    """The same on the left."""
    for vert in solid.verts:
        vert.co.x = -vert.co.x
    bmesh.ops.reverse_faces(solid, faces=solid.faces[:])
    return solid


def outer(first):
    """The outer wing from `first` out, its end rounded off and cut back behind."""
    rings = [ring(first), ring(6.30), ring(6.66, back=0.03, thick=0.115), ring(6.86, back=0.13, chord=1.60, thick=0.085), ring(REACH, back=0.34, chord=1.28, thick=0.030)]
    skin = Skin(sweep(rings, CREAM), CREAM, 0)
    skin.print([(6.30, -3), (7.2, -3), (7.2, 3), (6.30, 3)], 'top', RED, both=False, facing=-2)
    for x in (2.05, 4.15):
        if x > first + 0.3:
            skin.seam([(x, -3), (x, 3)], 'top', SEAM, 0.011, both=False, facing=0.1)
            skin.print([(x + 0.006, -3), (x + 1.05, -3), (x + 1.05, 3), (x + 0.006, 3)], 'top', PALE, both=False, facing=0.1)
    return skin


def flap(low, high, drop, colour=CREAM, tip=None):
    """A flap or an aileron: a small wing of its own hung under the end of the big one, `drop` degrees down."""
    y, z, chord = LEAD - (HINGE + 0.012) * CHORD, HIGH - 0.022, 0.47
    rings = [[Vector((x, a, b)) for a, b in slab(y, z, wide, 0.13)] for x, wide in ((low, chord), (high, chord)) + ((tip,) if tip else ())]
    return turn(sweep(rings, colour), 'X', drop, (0, y - 0.06, z))


def rib(x, thick=0.012):
    """One of the frames inside a wing, a plate with two holes in it."""
    plate_ = sweep([ring(x - thick / 2, 0.03, 0.70, thick=0.112), ring(x + thick / 2, 0.03, 0.70, thick=0.112)], RIB)
    for t, r in ((0.20, 0.058), (0.42, 0.058)):
        hole = lathe([(0, -0.05), (r, -0.05), (r, 0.05), (0, 0.05)], 7, RIB, axis=0)
        cut(plate_, move(hole, (x, LEAD - t * CHORD, HIGH + 0.06 * t * (1 - t) * CHORD)))
    return plate_


def torn(solid, at, way, seed):
    """Tears a wing across at `at`: hollow as far as half a metre in, and its skin ragged. `way` is 1 where the
    wing goes on to the left of the tear, and -1 where it goes on to the right."""
    inside = [ring(at - way * d, 0.045, HINGE - 0.018, thick=0.110) for d in (0.55, -0.6)]
    cut(solid, sweep(inside, DARK))
    edge = []
    for k in range(10):
        y = LEAD + 0.05 - (CHORD * HINGE + 0.10) * k / 9
        edge.append((at + 0.085 * math.sin(seed + k * 2.3) + (0.05 if k % 2 else -0.05), y))
    cut(solid, prism(edge + [(at + way * 1.2, edge[-1][1]), (at + way * 1.2, edge[0][1])], 1.4, 2.2, STEEL, ABOVE))
    return solid


def spars(at, way, reaches):
    """The two beams that carried the wing, broken off beyond the tear."""
    out = []
    for t, reach in zip((0.16, 0.60), reaches):
        y, high = LEAD - t * CHORD, HIGH + 0.06 * t * (1 - t) * CHORD
        deep = (FAT(t) * 0.112) * CHORD * 0.96
        start, knee, end = at - way * 0.5, at + way * 0.05, at + way * reach
        rings = []
        for x, dz, share in ((start, 0, 1), (knee, 0, 1), (end, -0.05 * reach / 0.3, 0.7)):
            h = deep * share / 2
            rings.append([Vector((x, y - 0.018, high + dz - h)), Vector((x, y + 0.018, high + dz - h)), Vector((x, y + 0.018, high + dz + h)), Vector((x, y - 0.018, high + dz + h))])
        out.append(sweep(rings, RIB))
    return out


def struts(m, right=False):
    """The V of struts under the wing that is left, from the foot of the body, and what is left of the other."""
    foot = Vector((-0.66, 0.90, 0.42))
    out = 2.95
    sag = math.tan(math.radians(DROOP)) * (out - 0.6)
    for t in (0.18, 0.60):
        head = Vector((-out, LEAD - t * CHORD, HIGH - 0.055 - sag))
        m.add('body', bar(foot, head, 0.095, 0.042, CREAM, up=(0, 0.3, 1)), 40)
    if m.far:
        return
    m.add('body', soften(box((0.24, 0.20, 0.13), (-0.60, 0.90, 0.40), CREAM), 0.03, 1), 40)
    m.add('body', soften(box((0.20, 0.20, 0.13), (0.60, 0.90, 0.38), CREAM), 0.03, 1), 40)
    m.add('body', pipe([(0.66, 0.90, 0.40), (0.98, 0.80, 0.33), (1.30, 0.62, 0.13)], 0.030, CREAM, 6), 60)


#: How far the wing that is left hangs, in degrees.
DROOP = 2.6


def wings(m):
    hang = lambda solid: other_side(turn(solid, 'Y', DROOP, (0.6, 0, HIGH)))  # noqa: E731
    if m.far:
        rings = [ring(-TEAR, 0, 1, few=True), ring(0.6, 0, 1, few=True)]
        m.add('body', other_side(sweep(rings, CREAM)), 180)
        left = sweep([ring(0.5, 0, 1, few=True), ring(6.3, 0, 1, few=True)], CREAM)
        tip = sweep([ring(6.3, 0, 1, few=True), ring(REACH, 0, 1, back=0.25, chord=1.35, thick=0.03, few=True)], RED)
        m.add('body', hang(join(left, tip)), 180)
        return
    # Over the cabin, and out to where the right wing tore off.
    middle_ = sweep([ring(-0.60), ring(0.0), ring(TEAR + 0.35)], CREAM)
    m.add('body', torn(middle_, TEAR, 1, 0.4), 62)
    m.add('body', sweep([ring(-0.55, HINGE + 0.001, 1.0), ring(0.60, HINGE + 0.001, 1.0)], CREAM), 40)
    m.add('body', join(rib(TEAR - 0.22), *spars(TEAR, 1, (0.34, 0.16))), 30)
    # The left one.
    skin = outer(0.58)
    for k, (at, size, long, colour) in enumerate((((1.75, 0.30), 0.22, 1.7, BARE), ((3.85, 0.15), 0.26, 1.9, MOSS))):
        skin.print(blotch(at, size, 0.3 * k, k + 3, long), 'top', colour, both=False)
    m.add('body', hang(tidy_flat(skin.solid, 0.6)), 62)
    m.add('body', hang(flap(0.70, 3.55, 17)), 75)
    m.add('body', hang(flap(3.62, 6.36, 4, tip=(6.80, 0.36))), 75)
    for x in (1.0, 3.2, 3.95, 6.1):
        y = LEAD - (HINGE - 0.04) * CHORD
        m.add('body', hang(prism([(y, HIGH - 0.03), (y - 0.20, HIGH - 0.05), (y - 0.20, HIGH - 0.11), (y - 0.13, HIGH - 0.13)], x - 0.012, x + 0.012, CREAM)), 40)
    # The tube that feels the air, well ahead of the wing.
    m.add('body', hang(pipe([(5.2, 0.4, HIGH - 0.06), (5.2, 0.75, HIGH - 0.10), (5.2, 1.75, HIGH - 0.09)], 0.016, CREAM, 5)), 100)


def loose_wing(m):
    """The right wing as it lies: a hole where a panel of it is gone, half its flap gone with it."""
    if m.far:
        return
    skin = outer(TEAR - 0.35)
    for k, (at, size, long, colour) in enumerate((((2.35, 0.25), 0.24, 1.8, MOSS), ((5.05, 0.35), 0.22, 1.7, BARE))):
        skin.print(blotch(at, size, 0.4 * k, k + 5, long), 'top', colour, both=False)
    solid = tidy_flat(skin.solid, 0.6)
    torn(solid, TEAR, -1, 1.7)
    hole = prism([(3.20, 0.62), (3.62, 0.66), (4.05, 0.58), (4.02, 0.12), (3.70, 0.17), (3.16, 0.06)], HIGH - 0.035, HIGH + 0.3, DARK, ABOVE)
    cut(solid, hole)
    pieces = [solid, rib(TEAR + 0.20), *spars(TEAR, -1, (0.10, 0.26))]
    for x in (3.42, 3.80):
        pieces.append(sweep([ring(x - 0.012, 0.20, 0.52, thick=0.106), ring(x + 0.012, 0.20, 0.52, thick=0.106)], RIB))
    pieces.append(flap(3.62, 6.36, 9, tip=(6.80, 0.36)))
    for x in (1.7, 2.7, 3.95, 6.1):
        y = LEAD - (HINGE - 0.04) * CHORD
        pieces.append(prism([(y, HIGH - 0.03), (y - 0.20, HIGH - 0.05), (y - 0.20, HIGH - 0.11), (y - 0.13, HIGH - 0.13)], x - 0.012, x + 0.012, CREAM))
    # Its struts, folded flat under it.
    pieces.append(bar((3.0, LEAD - 0.18 * CHORD, HIGH - 0.125), (1.45, LEAD - 0.46 * CHORD, HIGH - 0.150), 0.095, 0.042, CREAM))
    whole = join(*pieces)
    m.stand('wing', move(whole, (-(TEAR + REACH) / 2, -LEAD + CHORD / 2, -HIGH + 0.175)), (4.9, -7.4, 0), 62, turn=(0, 0, 14))


# --- The tail ----------------------------------------------------------------------------------------


def tail(m):
    """The fin, still straight, with the rudder put over a little, and the tailplane, bent down on the right."""

    def fin(z, back=0.0, thin=1.0):
        lead, hinge = -4.16 - 0.255 * (z - 1.25) - back, -4.755 + 0.06 * (z - 1.0)
        shares = [(0, 0), (0.12, 0.80), (1.0, 0.95)] if m.far else [(0, 0), (0.04, 0.45), (0.14, 0.82), (0.40, 1.0), (1.0, 0.95)]
        half = 0.066 - 0.018 * (z - 1.0)
        right = [Vector((half * w * thin, lead - s * (lead - hinge), z)) for s, w in shares]
        return right + [Vector((-p.x, p.y, p.z)) for p in reversed(right[1:])]

    tops = [fin(0.90), fin(2.42), fin(2.52, 0.02), fin(2.57, 0.08, 0.5)] if not m.far else [fin(0.90), fin(2.42), fin(2.57)]
    skin = Skin(sweep(tops, CREAM), CREAM, 0)
    front = lambda z, by: (-4.16 - 0.255 * (z - 1.25) - by, z)  # noqa: E731
    skin.print([front(0.9, -0.2), front(3, -0.2), front(3, 0.115), front(0.9, 0.115)], 'side', RED, facing=-2)
    skin.print([(-3.5, 2.42), (-3.5, 3), (-6, 3), (-6, 2.42)], 'side', RED, both=False, facing=-2)
    m.add('body', tidy_flat(skin.solid, 0.5), 180 if m.far else 62)
    # The low spine that runs up into it.
    ridge = prism([(-2.60, 1.02), (-2.62, 1.075), (-4.10, 1.275), (-4.35, 1.24), (-4.35, 0.95)], -0.032, 0.032, RED)
    m.add('body', ridge if m.far else soften(ridge, 0.014, 1, where=lambda e: runs(e, 1, 0.3)), 40)

    rings = []
    for z, back, half in ((1.045, -5.02, 0.058), (2.40, -5.20, 0.038), (2.50, -5.20, 0.036)):
        hinge = -4.785 + 0.06 * (z - 1.0)
        rings.append([Vector((half, hinge, z)), Vector((half * 0.9, hinge - 0.13, z)), Vector((0.006, back, z)), Vector((-0.006, back, z)), Vector((-half * 0.9, hinge - 0.13, z)), Vector((-half, hinge, z))])
    rudder = Skin(sweep(rings, CREAM), CREAM, 0)
    rudder.print([(-4, 2.40), (-4, 3), (-6, 3), (-6, 2.40)], 'side', RED, both=False, facing=-2)
    m.add('body', turn(tidy_flat(rudder.solid, 0.5), 'Z', -11, (0, -4.77, 0)), 180 if m.far else 62)

    # The tailplane goes on into the elevators, which a dark line parts from it.
    def level(x, back=0.0, chord=0.98, thick=0.10, start=0.0, end=1.0):
        return [Vector((x, a, b)) for a, b in slab(-4.44 - back, 0.905, chord, thick, start, end, True)]

    for bent in (False, True):
        root = level(0.05)
        outside = [level(1.72, 0.06, 0.92), level(1.98, 0.10, 0.88), level(2.08, 0.20, 0.72, 0.04)]
        half = Skin(sweep([root] + (outside if not m.far else [outside[0], outside[-1]]), CREAM), CREAM, 0)
        half.print([(1.72, -7), (2.5, -7), (2.5, 0), (1.72, 0)], 'top', RED, both=False, facing=-2)
        if not m.far:
            half.seam([(0.15, -4.955), (2.2, -4.955)], 'top', DARK, 0.020, both=False, facing=0.1)
            half.seam([(1.0, -4.965), (1.0, -5.6)], 'top', SEAM, 0.012, both=False, facing=0.1)
        solid = tidy_flat(half.solid, 0.5)
        if bent:
            # It bent where it met the ground, more and more on its way out.
            slice_at(solid, 0, (0.55, 0.85, 1.15))
            for vert in solid.verts:
                over = max(0.0, vert.co.x - 0.5)
                vert.co.z -= 0.34 * min(over, 0.7) ** 2 / 1.4 + max(0.0, over - 0.7) * 0.34
        m.add('body', solid if bent else other_side(solid), 180 if m.far else 62)


# --- What it stood on and what pulled it --------------------------------------------------------------


def rolling(radius, half, rim, segments):
    """A wheel the same on both sides: a fat round tyre on a small painted hub."""
    side = [(rim * 0.42, half * 0.40, OCHRE), (rim * 0.92, half * 0.40, OCHRE), (rim * 1.04, half * 0.82, TYRE), (radius * 0.84, half, TYRE), (radius * 0.975, half * 0.60, WORN)]
    outline = [(0, half * 0.62, STEEL)] + side
    outline += [(r, -x, colour) for (r, x, _), colour in zip(reversed(side), [WORN, TYRE, TYRE, OCHRE, OCHRE])] + [(0, -half * 0.62, STEEL)]
    return spun(outline, segments)


def leg(foot, hub, m):
    """A stout sprung leg, thick above and thin below, with a bright ram showing where it slides."""
    foot, hub = Vector(foot), Vector(hub)
    knee = foot.lerp(hub, 0.72)
    return [pipe([foot, knee], 0.062, CREAM, 8), pipe([foot.lerp(hub, 0.6), hub], 0.036, STEEL, 6)]


def undercarriage(m):
    """The left leg, spread out flat beside the body, with its wheel, and the little tail wheel pushed up under the tail."""
    foot, hub = (-0.62, 0.92, 0.36), (-1.56, 0.42, 0.25)
    if m.far:
        m.add('body', bar(foot, hub, 0.10, 0.10, CREAM), 40)
        wheel_ = lathe([(0, -0.09), (0.31, -0.09), (0.31, 0.09), (0, 0.09)], 8, TYRE, axis=2)
        m.add('body', move(turn(wheel_, 'Y', 24), (-1.66, 0.40, 0.23)), 40)
        return
    for piece in leg(foot, hub, m):
        m.add('body', piece, 60)
    m.add('body', pipe([(-0.46, -0.42, 0.16), (-1.50, 0.38, 0.22)], 0.028, CREAM, 6), 60)
    # The same wheel as the one that came off, leaning on the grass.
    m.stand('wheel.l', None, (-1.66, 0.38, 0.235), like='wheel', turn=(0, 24, 0))
    m.add('body', pipe([(0.03, -4.28, 0.36), (0.04, -4.48, 0.20)], 0.026, STEEL, 6), 60)
    tyre = lathe([(0, -0.030), (0.060, -0.034), (0.105, -0.034), (0.118, 0), (0.105, 0.034), (0.060, 0.034), (0, 0.030)], 9, TYRE, axis=0)
    m.add('body', move(turn(tyre, 'Z', 24), (0.04, -4.50, 0.15)), 60)


def propeller(m):
    """The spinner and two blades: one bent back over the nose, one curled under it."""
    side = [(0, -0.12), (0.225, -0.12), (0.232, 0.03), (0.210, 0.15), (0.160, 0.26), (0.090, 0.335), (0, 0.375)]
    spinner = lathe(side if not m.far else [side[0], side[1], side[3], side[-1]], 12 if not m.far else 6, RED, axis=1)
    if not m.far:
        for vert in spinner.verts:
            # Pushed in on one side.
            near = 1 - min(1.0, (vert.co - Vector((0.10, 0.30, -0.12))).length / 0.26)
            vert.co += Vector((-0.25, -1, 0.3)) * (0.10 * near * near)
    m.add('body', move(turn(spinner, 'X', -2), HUB), 60)
    pieces = []
    for angle, line_ in (
        (14, ((0.12, 0.02), (0.36, 0.02), (0.62, -0.03), (0.84, -0.16), (1.00, -0.36), (1.09, -0.60))),
        (194, ((0.12, 0.02), (0.30, 0.02), (0.47, -0.03), (0.585, -0.15), (0.615, -0.34), (0.60, -0.56))),
    ):
        if m.far:
            line_ = line_[::2] + line_[-1:]
        rings = []
        for k, (out, ahead) in enumerate(line_):
            before, after = Vector(line_[max(0, k - 1)]), Vector(line_[min(len(line_) - 1, k + 1)])
            along = (after - before).normalized()
            t = k / (len(line_) - 1)
            wide = (0.10 + 0.10 * math.sin(math.pi * min(1, t * 1.05 + 0.1))) * (0.62 if t == 1 else 1)
            thick = 0.030 - 0.018 * t
            pitch = math.radians(48 - 34 * t)
            # Along the blade, the way it faces, and across it, before the blade is turned about the hub.
            path, face = Vector((0, along.y, along.x)), Vector((0, along.x, -along.y))
            across = Vector((1, 0, 0)) * math.cos(pitch) + face * math.sin(pitch)
            through_ = path.cross(across).normalized()
            middle_ = Vector((0, ahead + 0.03, out))
            lens = [(-0.5, 0), (-0.1, 0.5), (0.5, 0), (-0.1, -0.4)]
            if m.far:
                lens = [(-0.5, 0), (0, 0.5), (0.5, 0), (0, -0.5)]
            rings.append([middle_ + across * (u * wide) + through_ * (v * thick) for u, v in lens])
        pieces.append(turn(sweep(rings, LINE), 'Y', angle))
    for piece in pieces:
        m.add('body', move(piece, HUB), 60)


def loose_pieces(m):
    """What lies along the furrow: a wheel, its leg, the right-hand door, a panel of the cowling and one of the wing."""
    if m.far:
        return
    flat = turn(rolling(0.32, 0.092, 0.165, 14), 'Y', -90)
    m.stand('wheel', flat, (3.3, 1.6, 0.092), 80)
    m.stand('leg', join(*leg((-0.50, 0, 0.065), (0.52, 0.02, 0.045), m), box((0.05, 0.20, 0.09), (-0.50, 0, 0.060), STEEL)), (3.2, 2.35, 0), 60)

    # The door, its window gone, a little out of true.
    outline = rounded([(-0.70, -0.35, 0.05), (0.70, -0.33, 0.04), (0.70, 0.33, 0.06), (-0.70, 0.35, 0.05)], 2)
    door = prism(outline, 0.0, 0.035, CREAM, ABOVE)
    cut(door, prism(rounded([(0.06, -0.27, 0.04), (0.63, -0.26, 0.04), (0.63, 0.26, 0.04), (0.06, 0.27, 0.04)], 2), -0.1, 0.1, FRAME, ABOVE))
    skin = Skin(door, CREAM, 0)
    paint(skin.solid, INSIDE, lambda at: at.z < 0.001)
    skin.print([(-0.17, -1), (0.0, -1), (0.0, 1), (-0.17, 1)], 'top', RED, both=False)
    skin.print(blotch((-0.45, 0.05), 0.12, 0.5, 3, 1.5), 'top', BARE, both=False)
    slice_at(skin.solid, 0, (-0.3, 0.03))
    door = tidy_flat(skin.solid, 0.3)
    slice_at(door, 0, (-0.35, 0.03, 0.35))
    for vert in door.verts:
        vert.co.z += 0.085 * abs(vert.co.x / 0.7) ** 2 + 0.03 * vert.co.y
    m.stand('door', join(door, pipe([(-0.35, 0.10, 0.045), (-0.35, 0.12, 0.085), (-0.35, 0.24, 0.085), (-0.35, 0.26, 0.05)], 0.010, STEEL, 5)), (3.4, 0.3, 0), 40, turn=(0, 0, 25))

    # A panel off the nose, still round, with its louvres.
    def curved(x):
        return 0.17 * (1 - (x / 0.40) ** 2)

    rows = [[(x, y, curved(x) + 0.025 + 0.02 * math.sin(3 * y + 5 * x)) for x in (-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36)] for y in (-0.42, -0.14, 0.14, 0.42)]
    cowl = Skin(sheet(rows, 0.014, CREAM), CREAM, 0)
    cowl.print([(-0.6, -1), (-0.13, -1), (-0.13, 1), (-0.6, 1)], 'top', RED, both=False, facing=0.05)
    cowl.print([(-0.13, -1), (-0.10, -1), (-0.10, 1), (-0.13, 1)], 'top', LINE, both=False, facing=0.05)
    for k in range(6):
        cowl.print([(0.08, -0.30 + 0.11 * k), (0.25, -0.30 + 0.11 * k), (0.25, -0.272 + 0.11 * k), (0.08, -0.272 + 0.11 * k)], 'top', DARK, both=False, facing=0.05)
    m.stand('cowl', tidy_flat(cowl.solid, 0.5), (3.3, -1.0, 0), 50, turn=(0, 0, -20))

    # A piece of the wing's skin, curled up at one corner, two of its stiffeners still on it.
    rows = []
    for y in (-0.30, -0.10, 0.10, 0.30):
        rows.append([(x * (1 + 0.12 * math.sin(4 * y + 1)), y + 0.05 * math.sin(6 * x), 0.022 + 0.20 * max(0.0, x * 0.9 + y * 0.8 - 0.18) ** 1.5 + 0.02 * math.cos(5 * x)) for x in (-0.48, -0.24, 0.0, 0.24, 0.48)])
    plate_ = Skin(sheet(rows, 0.012, CREAM), CREAM, 0)
    paint(plate_.solid, BARE, lambda at: at.z < 0.012)
    plate_.print(blotch((-0.18, 0.05), 0.13, 0.4, 6, 1.5), 'top', BARE, both=False)
    m.stand('sheet', tidy_flat(plate_.solid, 0.5), (3.3, -2.3, 0), 50, turn=(0, 0, 35))


def build(m):
    fuselage(m)
    engine(m)
    cabin(m)
    wings(m)
    struts(m)
    tail(m)
    propeller(m)
    loose_wing(m)
    loose_pieces(m)
    undercarriage(m)


make('traffic', build, __file__, paintable=False)
