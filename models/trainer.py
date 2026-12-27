# The airfield's trainer: a low-wing two-seater of the 1970s with a narrow, deep nose over an engine in
# line, a big clear canopy over two seats side by side, square-cut wings that lean a little forward, a
# tall swept fin on a long low spine, and three wheels on sprung legs that never fold away.
#
#   painted     everything in the colours of the club: white takes the colour of the body, and the two
#               colours TRIM and STRIPE below are changed for whatever trim and stripe are asked for
#   trim        what has a colour of its own: the cockpit, the legs, the dark of the gaps
#   glass       the canopy, one closed bubble, for a clear material
#   propeller   the blades and the spinner (in TRIM), turning about the line it flies along
#   pilot       whoever flies it, for a plane that has somebody in it
#
# Blender -b --factory-startup -P models/trainer.py
import math
import os
import sys

import bmesh
from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import ball, guard, spun  # noqa: E402
from kit.vehicle.singles import slits, smooth_skin  # noqa: E402
from kit.vehicle.skin import FAR_PANE, Skin, curve, tidy_flat  # noqa: E402

BODY, TRIM, STRIPE = '#ffffff', '#c8402f', '#2f5d8a'
#: The matt black in front of the windscreen, which keeps the sun out of the pilot's eyes.
MATT, GAP, STEP = '#2b2e2f', '#2a2c2d', '#565a59'
LEG, GAITER, HUB, PALE = '#dcdcd4', '#25282a', '#a9afae', '#c4c8c4'
COCKPIT, COAMING, PANEL, DIAL, SEAT, BELT = '#6f6a60', '#33363a', '#d3c8ae', '#23282b', '#7a4a34', '#cfc7b2'
BLADE, TIP = '#4b5154', '#e3b83c'
LAMP_RED, LAMP_GREEN = '#b3352c', '#3f8f5c'

# Where the wheels are, along and up, and how far out: the origin is on the ground just ahead of the main ones.
MAIN, NOSE = (1.165, -0.10, 0.210), (0.0, 1.565, 0.178)
HUB_AT = (0, 2.47, 1.335)
# The canopy: its foot, and where it starts and ends along the plane. Its front edge leans back to the foot.
SILL, FRONT, REAR = 1.285, 0.86, -1.06
FOOT = 0.655


# --- The body ----------------------------------------------------------------------------------------


#: Along the body: half its width, its foot, the height it is widest at, its top, and how square it is
#: above and below that. The canopy is part of this one outline, and is cut out of it as glass.
SHAPE = curve(
    (2.41, (0.262, 0.800, 1.16, 1.485, 2.9, 3.0)),
    (2.36, (0.292, 0.782, 1.16, 1.503, 2.9, 3.0)),
    (2.15, (0.322, 0.765, 1.16, 1.512, 2.9, 3.0)),
    (1.70, (0.382, 0.672, 1.15, 1.525, 2.7, 3.0)),
    (1.20, (0.455, 0.560, 1.14, 1.538, 2.5, 3.0)),
    (0.87, (0.505, 0.530, 1.13, 1.550, 2.4, 3.1)),
    (0.60, (0.532, 0.520, 1.12, 1.692, 2.2, 3.2)),
    (0.18, (0.562, 0.515, 1.11, 1.832, 2.2, 3.3)),
    (-0.17, (0.575, 0.525, 1.11, 1.875, 2.2, 3.3)),
    (-0.50, (0.576, 0.550, 1.11, 1.848, 2.2, 3.3)),
    (-1.06, (0.552, 0.620, 1.11, 1.672, 2.2, 3.2)),
    (-1.70, (0.472, 0.712, 1.11, 1.552, 2.2, 3.0)),
    (-2.60, (0.342, 0.800, 1.11, 1.408, 2.2, 2.8)),
    (-3.50, (0.215, 0.872, 1.09, 1.268, 2.2, 2.6)),
    (-4.12, (0.120, 0.925, 1.07, 1.205, 2.2, 2.4)),
    (-4.22, (0.060, 0.962, 1.065, 1.165, 2.0, 2.0)),
)
ALONG = [2.41, 2.36, 2.15, 1.70, 1.20, 0.87, 0.60, 0.18, -0.17, -0.50, -1.06, -1.70, -2.60, -3.50, -4.12, -4.22]
ROUND = [-90, -62, -38, -16, 8, 28, 48, 68, 90]


def station(y):
    """Half a cross-section of the body. The nose is cut back under the spinner, less and less to the back."""
    half, low, belt, high, top, foot = SHAPE(y)
    cut_back = 0.58 * min(1.0, max(0.0, (y - 1.6) / 0.5))
    places = []
    for angle in ROUND:
        a = math.radians(angle)
        c, s = abs(math.cos(a)), math.sin(a)
        power = top if s > 0 else foot
        x = 0.0 if abs(angle) == 90 else c ** (2 / power) * half
        z = belt + math.copysign(abs(s) ** (2 / power), s) * ((high - belt) if s > 0 else (belt - low))
        places.append((x, y - cut_back * max(0.0, 1.16 - z), z))
    return places


def fuselage(m):
    """The body's skin with everything painted on it, the canopy cut away and the cockpit let into it."""
    along = ALONG[::2] + [REAR, ALONG[-1]] if m.far else ALONG
    along = sorted(set(along) | {0.87}, reverse=True)
    crease = {along.index(0.87): 0.55}
    skin = smooth_skin([station(y) for y in along], BODY, m.far, round_=crease, ends=(0.55, 0.3))
    whole = copy(skin.solid)
    if not m.far:
        m.skins += [skin]

    # The bands along the side, which turn down over the nose, one in each colour.
    skin.print([(-4.1, 1.005), (1.22, 1.005), (1.52, 0.5), (1.76, 0.5), (1.39, 1.065), (-4.1, 1.065)], 'side', STRIPE)
    skin.print([(-4.1, 1.090), (1.43, 1.090), (1.83, 0.5), (2.10, 0.5), (1.58, 1.165), (-4.1, 1.165)], 'side', TRIM)
    skin.print([(0.965, 1.405), (2.165, 1.375), (2.165, 1.7), (0.965, 1.7)], 'side', MATT, facing=-0.02)
    if m.far:
        for outline in ([(REAR, SILL), (FOOT, SILL), (FRONT, 1.56), (FRONT, 2.0), (REAR, 2.0)],):
            skin.print(outline, 'side', FAR_PANE, facing=-0.02)
        m.add('painted', tidy_flat(skin.solid, 16), 100)
        whole.free()
        return skin

    # The seams of the cowling and of the panel behind the cabin.
    skin.seam([(0.945, 0.5), (0.945, 1.7)], 'side', GAP, 0.010, facing=0.02)
    skin.seam([(0.945, 0.86), (2.165, 0.90)], 'side', GAP, 0.009)
    skin.seam([(-1.30, 0.5), (-1.30, 1.8)], 'side', '#b9bab4', 0.008, facing=0.05)
    # Louvres on the right of the engine, and its air on the left of the nose.
    slits(skin, [((1.43 + 0.075 * k, 0.985), (1.43 + 0.075 * k, 1.225)) for k in range(9)], 0.024, both=False, colour=GAP)
    skin.sink(skin.region([(-0.235, 0.915, 0.05), (-0.055, 0.905, 0.05), (-0.055, 1.095, 0.05), (-0.235, 1.125, 0.05)], 'front', both=False, facing=0.2), 0.08, DIAL, GAP)
    solid = skin.solid
    tidy_flat(solid, 4.6)

    def over(foot, front, ends=0.0):
        """The room of the canopy, seen from the side, from its `foot` up."""
        outline = [(REAR + ends, foot), (FOOT - ends, foot), (FRONT - ends, 1.56), (FRONT - ends, 2.3), (REAR + ends, 2.3)]
        return prism(outline, -0.8, 0.8, front)

    glass = cut(whole, over(SILL + 0.004, BODY, 0.003), operation='INTERSECT')
    paint(glass, '#c6dadd')
    m.add('glass', tidy_flat(glass, 5.0), 50, casts=False)
    cut(solid, over(SILL, COAMING))
    well = [(-0.90, 0.80), (0.36, 0.80), (0.30, 1.6), (-0.72, 1.6), (-0.86, 1.12)]
    cut(solid, soften(prism(well, -0.455, 0.455, COCKPIT), 0.05, 1, where=lambda e: runs(e, 2, 0.4)))
    m.add('painted', solid, 42)
    return skin


def ribbon(skin, middle, ways, wide, colour, proud=0.010, deep=0.022):
    """A frame that lies on the skin where lines from `middle` leave it, `ways` being their angles across the plane."""
    rings = []
    for angle in ways:
        a = math.radians(angle)
        way = Vector((math.cos(a), 0, math.sin(a)))
        ring = []
        for y, by in ((-wide / 2, -deep), (wide / 2, -deep), (wide / 2, proud), (-wide / 2, proud)):
            start = Vector(middle) + Vector((0, y, 0))
            ring.append(skin.tree.ray_cast(start, way)[0] + way * by)
        rings.append(ring)
    return sweep(rings, colour)


def canopy(m, skin):
    """The frame: a hoop behind the seats' heads, a rail down the middle of the windscreen, and one along the foot."""
    foot = math.degrees(math.atan2(SILL - 1.25, 0.57))
    ways = [foot + (180 - 2 * foot) * k / 12 for k in range(13)]
    m.add('painted', ribbon(skin, (0, -0.475, 1.25), ways, 0.075, BODY), 100, casts=False)
    rail = []
    for y in (0.85, 0.62, 0.35, 0.05, -0.20, -0.45):
        z = skin.tree.ray_cast(Vector((0.012, y, 3)), Vector((0, 0, -1)))[0].z
        rail.append([Vector((x, y, z + dz)) for x, dz in ((-0.016, -0.02), (0.016, -0.02), (0.016, 0.006), (-0.016, 0.006))])
    m.add('painted', sweep(rail, BODY), 100, casts=False)
    foot = []
    for y in (FOOT, 0.30, -0.10, -0.55, -0.85, REAR):
        x = skin.tree.ray_cast(Vector((3, y, SILL)), Vector((-1, 0, 0)))[0].x
        foot.append([Vector((x + dx, y, SILL + dz)) for dx, dz in ((-0.035, -0.012), (0.011, -0.012), (0.009, 0.022), (-0.035, 0.022))])
    m.add('painted', mirrored(sweep(foot, BODY)), 100, casts=False)


def cockpit(m):
    """Two seats with their belts, the panel under its hood, two sticks and the lever between the seats."""
    for x in (-0.225, 0.225):
        pad = soften(prism(rounded([(0.02, 0.80), (0.04, 0.945, 0.04), (-0.40, 0.905, 0.03), (-0.42, 0.80)], 2), x - 0.19, x + 0.19, SEAT), 0.03, 1)
        back = soften(prism([(-0.335, 0.88), (-0.450, 0.88), (-0.625, 1.450), (-0.545, 1.475)], x - 0.18, x + 0.18, SEAT), 0.035, 1)
        head = soften(prism([(-0.548, 1.485), (-0.622, 1.480), (-0.652, 1.605), (-0.585, 1.615)], x - 0.10, x + 0.10, SEAT), 0.025, 1)
        for piece in (pad, back, head):
            m.add('trim', piece, 60)
        for side in (-0.075, 0.075):
            m.add('trim', bar((x + side, -0.342, 0.935), (x + side * 0.7, -0.535, 1.462), 0.036, 0.022, BELT, up=(0, 1, 0)), 180, casts=False)
        m.add('trim', pipe([(x, 0.10, 0.80), (x, 0.12, 0.98), (x, 0.085, 1.10)], 0.012, GAP, 5), 100)
        m.add('trim', pipe([(x, 0.087, 1.09), (x, 0.066, 1.19)], 0.020, GAP, 6), 100)
    m.add('trim', soften(box((0.09, 0.40, 0.17), (0, -0.12, 0.87), COCKPIT), 0.02, 1))
    m.add('trim', pipe([(0, 0.0, 0.93), (0, 0.06, 1.06)], 0.013, TIP, 5), 100)
    # The panel faces the seats; its hood stands over it.
    board = [(0.40, 0.98), (0.325, 0.985), (0.290, 1.325), (0.40, 1.335)]
    m.add('trim', prism(board, -0.43, 0.43, PANEL))
    hood = rounded([(0.62, 1.275), (0.60, 1.355, 0.05), (0.245, 1.372, 0.02), (0.235, 1.335), (0.40, 1.300)], 2)
    m.add('trim', soften(prism(hood, -0.455, 0.455, COAMING), 0.03, 1, where=lambda e: runs(e, 1, 0.4)), 50)
    lean = math.degrees(math.atan2(0.035, 0.34))
    for x, z, r in ((-0.345, 1.24, 0.042), (-0.235, 1.24, 0.042), (-0.125, 1.24, 0.042), (-0.29, 1.125, 0.042), (-0.18, 1.125, 0.042), (0.125, 1.24, 0.038), (0.225, 1.24, 0.038), (0.325, 1.24, 0.038)):
        dial = lathe([(0, -0.007), (r, -0.007), (r, 0.010), (0, 0.010)], 8, DIAL, axis=1)
        m.add('trim', move(turn(dial, 'X', lean), (x, 0.3245 - (z - 0.985) * 0.103, z)), 100, casts=False)
    m.add('trim', turn(box((0.10, 0.016, 0.23), (0, 0.310, 1.13), DIAL), 'X', lean, (0, 0.310, 1.13)), casts=False)


def pilot(m):
    """The one who flies, in the left seat: shirt, headset, a hand on the stick."""
    x, shirt, skin, ear, legs = -0.225, '#5f7f8f', '#d6a585', '#2c3033', '#4a4f57'
    torso = soften(bar((x, -0.275, 0.93), (x, -0.385, 1.375), 0.33, 0.19, shirt, up=(0, 1, 0)), 0.055, 1)
    m.add('pilot', torso, 70)
    m.add('pilot', pipe([(x, -0.375, 1.34), (x, -0.375, 1.47)], 0.052, skin, 6), 100)
    m.add('pilot', ball(0.105, (x, -0.352, 1.565), skin, (0.88, 1.0, 1.12), 8, 6), 180)
    m.add('pilot', ball(0.112, (x, -0.375, 1.595), '#5b4330', (0.90, 0.98, 1.0), 8, 6), 180)
    for side in (-1, 1):
        m.add('pilot', soften(box((0.035, 0.07, 0.085), (x + side * 0.105, -0.355, 1.565), ear), 0.012, 1))
        hand = (x, 0.055, 1.165) if side > 0 else (x - 0.02, 0.02, 1.04)
        m.add('pilot', pipe([(x + side * 0.165, -0.365, 1.31), (x + side * 0.195, -0.205, 1.09), hand], 0.042, shirt, 6), 100)
        m.add('pilot', ball(0.043, hand, skin, (1, 1, 1), 6, 4), 180)
        m.add('pilot', pipe([(x + side * 0.085, -0.25, 0.985), (x + side * 0.095, 0.17, 1.005), (x + side * 0.09, 0.30, 0.84)], 0.062, legs, 6), 100)


# --- The wings and the tail --------------------------------------------------------------------------

#: How thick a wing is along its chord, as a share of its greatest thickness.
FAT = curve((0, 0.0), (0.012, 0.30), (0.05, 0.60), (0.13, 0.86), (0.30, 1.0), (0.50, 0.86), (0.72, 0.51), (1.0, 0.03))


#: A gap ahead of a flap or a rudder shows as a dark line: this much of the chord ahead of it is dark as well.
LIP = 0.007


def slab(y, z, chord, thick, start=0.0, end=1.0, camber=0.012, few=False):
    """A cross-section of a wing from `start` to `end` along its chord, as (along, up) places: round at the
    front if it starts there, square where it is cut."""
    upper = [0.0, 0.012, 0.05, 0.13, 0.30, 0.50, 0.72, 1.0]
    if few:
        upper = [0.0, 0.05, 0.30, 0.72, 1.0]
    ats = [start] + [t for t in upper if start < t < end] + ([end - LIP] if end < 1 else []) + [end]
    top = [(y - t * chord, z + (FAT(t) * thick / 2 + camber * 4 * t * (1 - t)) * chord) for t in ats]
    foot = [(y - t * chord, z - (FAT(t) * thick / 2 - camber * 4 * t * (1 - t)) * chord) for t in ats]
    if start == 0.0:
        foot = foot[1:]
    return top + foot[::-1]


def wing_at(x):
    """The wing `x` out from the middle: its leading edge, the height it lies at and its chord. It leans forward
    and up on its way out, and is drawn out behind where it meets the body."""
    lead, height, chord = 0.520 + 0.076 * (x - 0.5), 0.800 + 0.105 * (x - 0.5), 1.42
    if x < 1.12:
        k = (1.12 - x) / 0.60
        lead, chord = lead + 0.17 * k**2.2, chord + 0.17 * k**2.2 + 0.74 * k**1.25
    return lead, height, chord


#: A rib is small enough to shade as one round thing, and its edges are left soft: that takes a third of the corners.
RIBBED = 100


def ribs(solids, sections, places, start, colour=BODY, proud=0.0065, wide=0.017):
    """The pressed ribs across a moving surface: `sections(at)` gives the corner places (front upper, front
    lower, trailing) anywhere along it, and each rib is a wedge a little fatter than that."""
    for at in places:
        rings = []
        for by in (-wide / 2, wide / 2):
            upper, lower, back = sections(at + by)
            out = (upper - lower).normalized() * proud
            rings.append([upper + out, lower - out, back - out * 0.4, back + out * 0.4])
        solids.append(sweep(rings, colour))


def surface(solids, sections, low, high):
    """A flap, a rudder: a wedge between two places along it."""
    rings = []
    for at in (low, high):
        upper, lower, back = sections(at)
        thin = (upper - lower).normalized() * 0.005
        rings.append([upper, lower, back - thin, back + thin])
    solids.append(sweep(rings, BODY))


def wings(m):
    """The right wing, and its mirror image: the root drawn into the body, the wing's box, the flap and the
    aileron behind it with a gap ahead of them, and the painted tip."""
    few = m.far
    HINGE = 0.725

    def ring(x, start=0.0, end=1.0, thick=0.158, back=0.0, chord=None, lift=0.0):
        lead, height, wide = wing_at(x)
        return [Vector((x, a, b)) for a, b in slab(lead - back, height + lift, chord or wide, thick, start, end, few=few)]

    if m.far:
        body = sweep([ring(0.40, thick=0.11), ring(1.12), ring(4.18)], BODY)
        tip = sweep([ring(4.18), ring(4.56, thick=0.05, back=0.12, chord=1.33, lift=0.02)], TRIM)
        m.add('painted', mirrored(join(body, tip)), 80)
        return
    root = sweep([ring(x, thick=0.158 * 1.42 / wing_at(x)[2]) for x in (0.40, 0.62, 0.82, 1.12)], BODY)
    # Where feet may tread, beside the cabin.
    root = Skin(root, BODY, 0)
    root.print([(0.50, -0.95), (0.98, -0.80), (1.00, 0.28), (0.50, 0.28)], 'top', STEP, both=False, facing=0.5)
    m.add('painted', mirrored(tidy_flat(root.solid, 0.5)), 46)
    box_ = sweep([ring(1.12, end=HINGE - 0.012), ring(4.18, end=HINGE - 0.012)], BODY)
    paint(box_, GAP, lambda at: at.y < wing_at(at.x)[0] - (HINGE - 0.012 - LIP * 0.9) * 1.42)
    m.add('painted', mirrored(box_), 46)
    tip = sweep([ring(4.18), ring(4.40, back=0.015, chord=1.40, thick=0.150), ring(4.52, back=0.075, chord=1.35, thick=0.100, lift=0.012), ring(4.58, back=0.210, chord=1.23, thick=0.030, lift=0.022)], TRIM)
    m.add('painted', mirrored(tip), 46)

    def moving(x):
        lead, height, chord = wing_at(max(x, 1.12))
        places = slab(lead, height, chord, 0.158, HINGE, 1.0)
        return [Vector((x, *places[0])), Vector((x, *places[-1])), Vector((x, places[1][0], (places[1][1] + places[2][1]) / 2))]

    pieces = []
    surface(pieces, moving, 1.132, 2.600)
    surface(pieces, moving, 2.618, 4.166)
    ribs(pieces, moving, [1.30 + 0.285 * k for k in range(5)], HINGE)
    ribs(pieces, moving, [2.78 + 0.31 * k for k in range(5)], HINGE)
    m.add('painted', mirrored(join(*pieces)), RIBBED)
    # The lamp in each tip, red to the left and green to the right, and the tube that feels the air.
    lead, height, _ = wing_at(4.55)
    for side, colour in ((1, LAMP_GREEN), (-1, LAMP_RED)):
        m.add('trim', ball(0.034, (side * 4.525, lead - 0.30, height + 0.055), colour, (0.9, 1.5, 0.8), 6, 4), 180, casts=False)
    m.add('trim', pipe([(-3.30, 0.35, 0.99), (-3.30, 0.38, 0.92), (-3.30, 0.78, 0.92)], 0.011, PALE, 5), 100)


def tail(m):
    """The fin on its long spine with the rudder behind it, and the tailplane with the elevators."""
    few = m.far

    def fin_at(z):
        lead, hinge, back = -3.13 - 0.545 * (z - 1.60), -3.665 - 0.232 * (z - 1.25), -4.105 - 0.176 * (z - 1.28)
        return lead, hinge, back, 0.118 - 0.034 * (z - 1.2)

    def ring(z, full=False, back=0.0, thin=1.0):
        lead, hinge, end, thick = fin_at(z)
        lead -= back
        chord = lead - (end if full else hinge)
        shares = [(0, 0), (0.03, 0.42), (0.12, 0.80), (0.35, 1.0), (1.0, 0.92 if not full else 0.06)]
        if few:
            shares = [(0, 0), (0.12, 0.80), (1.0, 0.92 if not full else 0.06)]
        right = [Vector((thick / 2 * w * thin, lead - s * chord, z)) for s, w in shares]
        return right + [Vector((-p.x, p.y, p.z)) for p in reversed(right[1:])]

    spine = [(-1.62, 1.49), (-1.66, 1.592), (-3.16, 1.605), (-3.30, 1.20)]
    ridge = prism(spine, -0.026, 0.026, BODY)
    if m.far:
        fin = Skin(sweep([ring(1.10, True), ring(2.50, True), ring(2.71, True)], BODY), BODY, 0)
    else:
        soften(ridge, 0.012, 1, where=lambda e: runs(e, 1, 0.2))
        fin = Skin(sweep([ring(1.10), ring(2.50), ring(2.685), ring(2.715, back=0.05, thin=0.5)], BODY), BODY, 0)
        paint(fin.solid, GAP, lambda at: at.y < fin_at(at.z)[1] + 0.002)
    # The bands of the body's side turn up along the fin.
    lead = lambda z, by: (fin_at(z)[1] + by, z)  # noqa: E731
    for colour, low, a, b in ((STRIPE, 1.485, 0.030, 0.125), (TRIM, 1.535, 0.150, 0.270)):
        fin.print([lead(low, a), lead(2.50, a), lead(2.50, b), lead(low + 0.05, b), (-2.6, low + 0.05), (-2.6, low)], 'side', colour)
    fin.print([(-2.5, 2.50), (-2.5, 2.9), (-5, 2.9), (-5, 2.50)], 'side', TRIM, both=False, facing=-2)
    m.add('painted', join(ridge, tidy_flat(fin.solid, 0.5)), 80 if m.far else 46)

    def rudder(z):
        _, hinge, back, thick = fin_at(z)
        # Its foot is cut up a little to clear the elevators.
        return [Vector((thick * 0.46, hinge - 0.014, z)), Vector((-thick * 0.46, hinge - 0.014, z)), Vector((0, back, z))]

    if not m.far:
        pieces = []
        surface(pieces, rudder, 1.265, 2.498)
        ribs(pieces, rudder, [1.36 + 0.104 * k for k in range(11)], 0)
        m.add('painted', join(*pieces), RIBBED)
        cap = []
        surface(cap, rudder, 2.502, 2.705)
        m.add('painted', paint(cap[0], TRIM), 30)
        m.add('trim', box((0.013, 0.085, 0.29), (0, -4.275, 2.02), PALE))
        m.add('trim', move(lathe([(0, 0), (0.036, 0), (0.034, 0.045), (0.018, 0.078), (0, 0.084)], 8, LAMP_RED, axis=2), (0, -3.90, 2.705)), 60)

    # The tailplane, level, and square at its ends, where the elevators run forward to the front of it.
    lead, height, chord, hinge = -3.72, 1.165, 0.86, 0.47

    def flat(x, start=0.0, end=1.0, back=0.0, thick=0.098):
        return [Vector((x, a, b)) for a, b in slab(lead - back, height, chord - back, thick, start, end, 0.0, few=True)]

    if m.far:
        m.add('painted', mirrored(sweep([flat(0.03), flat(1.45)], BODY)), 80)
        return
    front = sweep([flat(0.03, end=hinge - 0.012), flat(1.235, end=hinge - 0.012)], BODY)
    paint(front, GAP, lambda at: at.y < lead - (hinge - 0.012 - LIP * 0.9) * chord)
    ends = sweep([flat(1.250), flat(1.400), flat(1.450, back=0.05, thick=0.05)], TRIM)

    def moving(x):
        places = slab(lead, height, chord, 0.098, hinge, 1.0, 0.0, few=True)
        return [Vector((x, *places[0])), Vector((x, *places[-1])), Vector((x, places[-2][0], height))]

    pieces = []
    surface(pieces, moving, 0.075, 1.250)
    ribs(pieces, moving, [0.24 + 0.205 * k for k in range(5)], 0)
    m.add('painted', mirrored(join(front, ends)), 46)
    m.add('painted', mirrored(join(*pieces)), RIBBED)


# --- What it stands on and what pulls it --------------------------------------------------------------


def rolling(radius, half, rim, segments):
    """A wheel that is the same on both sides: a round tyre on a small bright rim."""
    side = [(rim * 0.42, half * 0.72, PALE), (rim * 0.86, half * 0.36, PALE), (rim, half * 0.78, RUBBER), (rim * 1.16, half * 0.92, RUBBER), (radius * 0.84, half, RUBBER), (radius * 0.965, half * 0.68, TREAD)]
    outline = [(0, half * 0.82, HUB)] + side + [(radius, half * 0.30, TREAD), (radius, -half * 0.30, TREAD)]
    behind = [RUBBER, RUBBER, RUBBER, RUBBER, PALE, HUB]
    outline += [(r, -x, colour) for (r, x, _), colour in zip(reversed(side), behind)] + [(0, -half * 0.82, HUB)]
    return spun(outline, segments, turn=-math.pi / 2)


def wheels(m):
    for name, at, radius, half, rim in (('wheel.r', MAIN, 0.210, 0.072, 0.105), ('wheel.n', NOSE, 0.178, 0.064, 0.088)):
        if m.far:
            solid = lathe([(0, -half), (radius, -half), (radius, half), (0, half)], 8, RUBBER, turn=-math.pi / 2)
            m.add('trim', move(copy(solid), at))
            if name == 'wheel.r':
                m.add('trim', move(copy(solid), (-at[0], at[1], at[2])))
            solid.free()
            continue
        m.stand(name, rolling(radius, half, rim, 14 if name == 'wheel.r' else 12), at, sharper=50)
        if name == 'wheel.r':
            m.stand('wheel.l', None, (-at[0], at[1], at[2]), like='wheel.r', turn=(0, 0, 180))


def legs(m):
    """The main legs are flat springs bowed out from under the cabin; the nose leg has a rubber gaiter over
    its spring and a fork with a little guard behind the wheel."""
    path = curve((0.0, (0.36, -0.03, 0.62)), (0.30, (0.66, -0.045, 0.60)), (0.60, (0.875, -0.065, 0.475)), (0.82, (0.985, -0.085, 0.330)), (1.0, (1.040, -0.100, 0.200)))
    steps = 3 if m.far else 7
    rings = []
    for k in range(steps + 1):
        t = k / steps
        at, ahead, behind = Vector(path(t)), Vector(path(min(1, t + 0.04))), Vector(path(max(0, t - 0.04)))
        along = (ahead - behind).normalized()
        wide, thick = Vector((0, 0.062 - 0.022 * t, 0)), Vector((along.z, 0, -along.x)).normalized() * 0.013
        rings.append([at - wide - thick, at + wide - thick, at + wide + thick, at - wide + thick])
    m.add('trim', mirrored(sweep(rings, LEG)), 100)
    top, knee = Vector((0, 1.455, 0.66)), Vector((0, 1.545, 0.355))
    if m.far:
        m.add('trim', bar(top, NOSE, 0.07, 0.07, GAITER, up=(1, 0, 0)))
        return
    m.add('trim', mirrored(pipe([(1.03, MAIN[1], MAIN[2]), (1.13, MAIN[1], MAIN[2])], 0.026, HUB, 6)), 100)
    m.add('trim', mirrored(pipe([(1.052, MAIN[1], MAIN[2]), (1.092, MAIN[1], MAIN[2])], 0.082, GAITER, 10)), 60)
    m.add('trim', pipe([top + Vector((0, -0.02, 0.06)), top.lerp(knee, 0.36)], 0.050, LEG, 8), 60)
    rings = []
    turns = 11
    for k in range(turns):
        at = top.lerp(knee, 0.34 + 0.56 * k / (turns - 1))
        r = 0.044 if k % 2 else 0.032
        rings.append([at + Vector((r * math.cos(a), r * math.sin(a), 0)) for a in (2 * math.pi * n / 8 for n in range(8))])
    m.add('trim', sweep(rings, GAITER), 100)
    m.add('trim', soften(box((0.215, 0.085, 0.045), (0, 1.538, 0.392), LEG), 0.014, 1))
    for side in (-1, 1):
        m.add('trim', bar((side * 0.092, 1.538, 0.390), (side * 0.092, NOSE[1], NOSE[2] - 0.01), 0.022, 0.048, LEG, up=(0, 1, 0)), 100)
    m.add('trim', pipe([(-0.108, NOSE[1], NOSE[2]), (0.108, NOSE[1], NOSE[2])], 0.022, HUB, 6), 100)
    m.add('trim', guard(NOSE, 0.203, 88, 172, 0.074, LEG, 5), 60)


def belly(m):
    """The scoop under the engine, which the nose leg stands in, two short exhausts and the step behind the wing."""
    chin = [(1.80, 0.72), (1.735, 0.535), (1.08, 0.470), (0.72, 0.560)]
    scoop = prism(chin, -0.165, 0.165, BODY)
    if not m.far:
        soften(scoop, 0.03, 1, where=lambda e: not runs(e, 0) and middle(e).z < 0.70)
        paint(scoop, GAP, lambda at: at.y > 1.75)
    m.add('painted', scoop, 40)
    if m.far:
        return
    for x in (-0.150, -0.085):
        m.add('trim', pipe([(x, 1.955, 0.80), (x, 1.925, 0.63)], 0.029, '#8f8d86', 8), 70)
        m.add('trim', pipe([(x, 1.93, 0.66), (x, 1.9243, 0.626)], 0.021, GAP, 6), 70)
    # The ledge along the left of the cowling, under the black.
    m.add('painted', soften(box((0.05, 0.98, 0.028), (-0.355, 1.61, 1.335), BODY), 0.010, 1), casts=False)
    m.add('trim', pipe([(-0.50, -1.12, 0.72), (-0.53, -1.15, 0.52), (-0.67, -1.15, 0.52)], 0.013, PALE, 5), 100)
    m.add('trim', pipe([(0.05, -1.95, 1.47), (0.05, -2.18, 1.92)], 0.006, GAP, 4), 100)


def propeller(m):
    """Two broad blades, turned less and less towards their yellow tips, through a spinner as deep as it is wide."""
    if m.far:
        # Its blades are drawn apart however far away it is, as they turn.
        m.add('painted', move(lathe([(0, -0.045), (0.169, -0.045), (0.150, 0.150), (0.060, 0.290), (0, 0.310)], 8, TRIM, axis=1), HUB_AT), 100)
        return
    spinner = lathe([(0, -0.045), (0.168, -0.045), (0.170, 0.050), (0.157, 0.135), (0.123, 0.220), (0.071, 0.285), (0, 0.318)], 16, TRIM, axis=1)
    sections = [(0.10, 0.075, 0.060, 62), (0.20, 0.092, 0.046, 52), (0.34, 0.140, 0.034, 40), (0.55, 0.158, 0.026, 29), (0.78, 0.140, 0.019, 22), (0.89, 0.122, 0.015, 19.5), (0.965, 0.096, 0.011, 18), (0.995, 0.040, 0.007, 18)]
    rings = []
    for reach, chord, thick, pitch in sections:
        a = math.radians(pitch)
        across, through = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
        lens = [(-0.5, 0), (-0.30, 0.42), (0.10, 0.60), (0.5, 0.05), (0.10, -0.30), (-0.30, -0.25)]
        rings.append([Vector((0, 0.03, reach)) + across * (u * chord) + through * (v * thick) for u, v in lens])
    blade = sweep(rings, BLADE)
    paint(blade, TIP, lambda at: at.z > 0.89)
    join(spinner, turn(copy(blade), 'Y', 180), blade)
    m.stand('propeller', spinner, HUB_AT, sharper=48)


def build(m):
    skin = fuselage(m)
    wings(m)
    tail(m)
    wheels(m)
    legs(m)
    belly(m)
    propeller(m)
    if m.far:
        return
    canopy(m, skin)
    cockpit(m)
    pilot(m)


make('traffic', build, __file__)
