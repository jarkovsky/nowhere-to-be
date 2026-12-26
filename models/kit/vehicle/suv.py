"""The big family SUV that the police and the doctors of the emergency service drive: one body with
its lamps, windows and fittings, which the two scripts (police.py and rv.py) dress each in its own
livery. A tall blunt nose with a ribbed grille in a dark frame between lamps swept back into the
wings, deep doors under a waist that rises to the tail, square arches edged in dark plastic, and
tail lamps bent round its corners. It is drawn as one smooth skin (see .skin).
"""
import math

from . import fit_wheels
from .body import arches
from .emergency import beacon_bar
from .fittings import BLUE, RED, WARM, WHITE, aerial, roof_rails
from .skin import Skin, curve, shell, thinned, tidy_flat, whole
from .solids import arch, bar, box, mirrored, pipe, prism, soften

__all__ = ['NOSE', 'suv']

PLASTIC, GLOSS, GLASS = '#26292b', '#121518', '#1c2a33'
HOUSING, GRILLE, RIB, SKID = '#20272c', '#0e1012', '#3b4246', '#a9b0af'
ALLOY, SMOKED, CLEAR = '#a7adaf', '#7c1512', '#d9dedd'

FRONT_AXLE, REAR_AXLE, TRACK = 1.395, -1.395, 0.8
RADIUS, TYRE, RIM = 0.37, 0.24, 0.25
ARCH = dict(half=0.425, rise=0.415, power=2.35)
TRIM = 0.062
NOSE, TAIL = 2.30, -2.39

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, from the middle of the nose to the middle of the tail; the
# first and last ACROSS steps run across the car.
ACROSS = 4
PLAN = [
    (0, 2.30), (0.2, 2.297), (0.4, 2.283), (0.6, 2.25), (0.76, 2.19), (0.878, 2.10), (0.927, 1.96), (0.932, 1.75),
    (0.937, 1.5), (0.941, 1.2), (0.941, 0.8), (0.941, 0.4), (0.941, 0), (0.941, -0.4), (0.941, -0.8), (0.941, -1.2),
    (0.938, -1.5), (0.93, -1.78), (0.925, -2.02), (0.882, -2.195), (0.76, -2.29), (0.6, -2.345), (0.4, -2.373), (0.2, -2.386), (0, -2.39),
]
# The fold along its shoulder, the edge the bonnet and the windows rise from, and the bonnet's middle.
SHOULDER = curve((-1.95, 1.085), (0, 1.02), (1.0, 0.985), (1.95, 0.95))
WAIST = curve((-2.2, 1.20), (-1.5, 1.19), (0, 1.14), (0.9, 1.115), (1.3, 1.085), (1.7, 1.025), (1.95, 0.975), (2.17, 0.955))
BONNET = curve((2.17, 0.987), (2.08, 1.035), (1.9, 1.085), (1.6, 1.13), (1.3, 1.158), (1.0, 1.18), (0.5, 1.18), (-1.5, 1.2), (-2.3, 1.205))
# Its belts from the sill up: how high each runs on the nose, the sides and the tail, and how far
# in from the outline there.
BELTS = [
    ((0.25, 0.26, 0.34), (0.10, 0.085, 0.10)),
    ((0.31, 0.32, 0.41), (0.03, 0.04, 0.03)),
    ((0.40, 0.40, 0.50), (0, 0.018, 0)),
    ((0.50, 0.48, 0.60), (0, 0.034, 0.004)),
    ((0.62, 0.60, 0.72), (0.008, 0.028, 0.045)),
    ((0.76, 0.76, 0.86), (0.025, curve((1.3, 0.010), (1.95, 0.05)), 0.065)),
    ((0.87, 0.89, 0.98), (0.045, curve((1.2, 0.004), (1.6, 0.03), (1.95, 0.09)), 0.08)),
    ((0.94, SHOULDER, 1.085), (0.075, curve((0.9, 0), (1.5, 0.025), (1.95, 0.11)), 0.095)),
    ((0.966, lambda y: SHOULDER(y) * 0.65 + WAIST(y) * 0.35, 1.13), (0.10, curve((0.9, 0.014), (1.5, 0.05), (1.95, 0.13)), 0.115)),
    ((0.985, WAIST, 1.20), (0.14, curve((-1, 0.05), (0.8, 0.055), (1.3, 0.105), (1.95, 0.18)), 0.175)),
]
FOLDS = {2: 0.5, 7: curve((0.6, 0.8), (1.7, 0.25)), 9: curve((0.7, 0.95), (1.15, 0))}

# --- The cabin ------------------------------------------------------------------------------
# Where its walls stand on the body and where they meet the roof, corner for corner.
FOOT = [
    (0, 1.12), (0.22, 1.112), (0.44, 1.08), (0.64, 1.01), (0.80, 0.90), (0.88, 0.72), (0.910, 0.4), (0.916, 0), (0.916, -0.4),
    (0.916, -0.9), (0.912, -1.4), (0.898, -1.75), (0.866, -2.0), (0.785, -2.15), (0.60, -2.235), (0.40, -2.268), (0.2, -2.282), (0, -2.286),
]
HEAD = [
    (0, 0.36), (0.2, 0.355), (0.38, 0.335), (0.54, 0.29), (0.64, 0.21), (0.68, 0.05), (0.70, -0.2), (0.707, -0.45), (0.707, -0.7),
    (0.704, -1.0), (0.695, -1.35), (0.68, -1.6), (0.65, -1.77), (0.57, -1.86), (0.44, -1.905), (0.3, -1.925), (0.15, -1.933), (0, -1.935),
]
CANT = curve((0.36, 1.535), (0, 1.56), (-0.5, 1.575), (-1, 1.572), (-1.5, 1.555), (-1.95, 1.525))
ROOF = curve((0.33, 1.578), (0.1, 1.618), (-0.3, 1.65), (-0.7, 1.657), (-1.2, 1.645), (-1.6, 1.615), (-1.9, 1.572))
CABIN_FOOT = 1.08


def _outwards(line, c):
    """Which way a point of a half outline faces, seen from above."""
    if c in (0, len(line) - 1):
        return (0.0, 1.0 if line[c][1] > 0 else -1.0)
    (x0, y0), (x1, y1) = line[c - 1], line[c + 1]
    long = math.hypot(x1 - x0, y1 - y0)
    return (-(y1 - y0) / long, (x1 - x0) / long)


def _body():
    def of(value, y):
        return value(y) if callable(value) else value

    belts = []
    for heights, insets in BELTS:
        belt = []
        for c, (x, y) in enumerate(PLAN):
            nx, ny = _outwards(PLAN, c)
            end, end_at = ny * ny, 0 if y > 0 else 2
            z = end * heights[end_at] + (1 - end) * of(heights[1], y)
            inset = end * insets[end_at] + (1 - end) * of(insets[1], y)
            belt.append((max(x - nx * inset, 0), y - ny * inset, z))
        belts.append(belt)
    return shell(belts, ACROSS, ACROSS, lambda x, y, s, u: WAIST(y) + (BONNET(y) - WAIST(y)) * (1 - u**2.5) + (0.02 * max(0.0, min(1.0, (2.0 - y) / 0.4)) if u < 0.3 and y > 1 else 0), sharp=FOLDS, folds=[(1, 0.9)])


def _cabin():
    belts = []
    for t, out, up in ((0, 0, 0), (0.12, 0.004, 0), (0.4, 0.016, 0), (0.7, 0.016, 0), (0.95, 0.006, 0), (1.0, -0.035, 0.032)):
        belt = []
        for c, ((x0, y0), (x1, y1)) in enumerate(zip(FOOT, HEAD)):
            nx, ny = _outwards(FOOT, c)
            z = CABIN_FOOT + (CANT(y1) - CABIN_FOOT) * t + up
            belt.append((max(x0 + (x1 - x0) * t + nx * out, 0), y0 + (y1 - y0) * t + ny * out, z))
        belts.append(belt)

    def roof(x, y, s, u):
        edge = CANT(y) + 0.032
        return edge + (ROOF(y) - edge) * (1 - u**2.6)

    return shell(belts, ACROSS, ACROSS, roof)


# --- What is printed on it: every line below was drawn from the side (y, z), or from the front
# or the back (x, z) ---------------------------------------------------------------------------
WINDOWS = [(0.835, 1.078), (0.631, 1.265), (0.436, 1.452, 0.05), (0.178, 1.494), (-0.196, 1.510), (-0.966, 1.506), (-1.447, 1.484), (-1.56, 1.437, 0.05), (-1.752, 1.196, 0.03), (-1.65, 1.172), (-1.23, 1.162), (-0.193, 1.116), (0.70, 1.068)]
PANES = [
    [(0.503, 1.27), (0.375, 1.422, 0.04), (0.177, 1.472), (-0.176, 1.489), (-0.092, 1.137), (0.503, 1.108)],
    [(0.755, 1.099), (0.632, 1.215), (0.535, 1.30), (0.535, 1.107)],
    [(-0.329, 1.490), (-0.980, 1.486), (-0.955, 1.176), (-0.284, 1.148)],
    [(-1.003, 1.485), (-1.080, 1.481), (-1.150, 1.186), (-0.977, 1.178)],
    [(-1.150, 1.476), (-1.445, 1.461), (-1.533, 1.42, 0.04), (-1.706, 1.212, 0.03), (-1.65, 1.196), (-1.243, 1.187)],
]
SCREEN = whole([(0, 1.12), (0.50, 1.119), (0.705, 1.112), (0.612, 1.462, 0.04), (0.40, 1.505), (0, 1.518)])
BACK_BLACK = whole([(0, 1.225), (0.70, 1.222, 0.03), (0.625, 1.42), (0.56, 1.495, 0.05), (0.40, 1.515), (0, 1.52)])
BACK_PANE = whole([(0, 1.243), (0.655, 1.24, 0.03), (0.535, 1.43, 0.03), (0, 1.45)])
FRAME = whole([(0, 0.926), (0.096, 0.926), (0.172, 0.949), (0.522, 0.953, 0.01), (0.564, 0.888), (0.494, 0.762, 0.02), (0.425, 0.715, 0.03), (0, 0.712)])
MOUTH = whole([(0, 0.565), (0.321, 0.572), (0.60, 0.605), (0.74, 0.65), (0.80, 0.63), (0.80, 0.50), (0.622, 0.487), (0.421, 0.455), (0, 0.45)])
GRILLE_LINE = whole([(0, 0.906), (0.105, 0.906), (0.181, 0.930), (0.497, 0.932), (0.532, 0.887), (0.468, 0.775, 0.02), (0.408, 0.740, 0.02), (0, 0.740)])


def _glass(m, cabin):
    cabin.glaze(m, WINDOWS, 'side', PANES, GLOSS, GLASS)
    cabin.glaze(m, SCREEN, 'front', [SCREEN], GLOSS, GLASS, both=False, facing=0.2)
    cabin.glaze(m, BACK_BLACK, 'back', [BACK_PANE], GLOSS, GLASS, both=False, facing=0.2)


def _lamps(m, body):
    far = m.far

    lamp = ([(0.526, 0.951), (0.570, 0.888), (0.662, 0.880), (0.80, 0.880), (1.0, 0.880), (1.0, 0.966), (0.694, 0.966)], [(1.712, 0.926), (1.80, 0.880), (2.4, 0.880), (2.4, 0.966), (2.0, 0.966), (1.90, 0.960)])
    tail = ([(0.450, 1.050), (0.599, 0.986), (0.704, 0.942), (1.0, 0.942), (1.0, 1.080), (0.740, 1.080), (0.497, 1.066)], [(-1.798, 1.062), (-1.955, 0.942), (-2.5, 0.942), (-2.5, 1.080), (-2.1, 1.080)])
    if far:
        body.ink(body.corner(*lamp), CLEAR)
        body.ink(body.corner(*tail, 'back'), RED)
        return
    # The head lamps: a dark clear cover drawn back into the wing, and in it two square lenses
    # and a bright line that runs along the foot and turns up at the inner end.
    m.add('trim', body.lift(body.corner(*lamp), 0.004, HOUSING, bevel=0.003), casts=False)
    for front, side in (
        ([(0.606, 0.906), (0.660, 0.904), (0.666, 0.944), (0.612, 0.942)], None),
        ([(0.712, 0.904), (0.768, 0.903), (0.770, 0.945), (0.717, 0.945)], None),
        ([(0.560, 0.917), (0.572, 0.890), (0.70, 0.882), (1.0, 0.882), (1.0, 0.890), (0.70, 0.890), (0.580, 0.898), (0.570, 0.920)], [(1.84, 0.882), (2.4, 0.882), (2.4, 0.890), (1.83, 0.892)]),
    ):
        faces = body.corner(front, side) if side else body.region(front, 'front', facing=0.3)
        m.add('lamp.head', tidy_flat(body.lift(faces, 0.008, WARM), 3.0), casts=False)
    # The small ones under them.
    m.add('trim', body.lift(body.region([(0.682, 0.842), (0.80, 0.856), (0.80, 0.800), (0.697, 0.792)], 'front', facing=0.3), 0.004, HOUSING, bevel=0.003), casts=False)
    m.add('trim', body.lift(body.region([(0.712, 0.832), (0.765, 0.838), (0.765, 0.812), (0.718, 0.806)], 'front', facing=0.3), 0.007, CLEAR), casts=False)
    # The tail lamps: smoked glass round the corner, red along its top and down its outer end, and
    # a clear wedge between.
    m.add('trim', body.lift(body.corner(*tail, 'back'), 0.005, SMOKED, bevel=0.003), casts=False)
    m.add('lamp.tail', body.lift(body.corner([(0.478, 1.052), (0.60, 1.038), (0.76, 1.050), (1.0, 1.050), (1.0, 1.072), (0.740, 1.072), (0.52, 1.061)], [(-1.84, 1.057), (-1.868, 1.036), (-2.1, 1.050), (-2.5, 1.050), (-2.5, 1.072), (-2.1, 1.072)], 'back'), 0.010, RED), casts=False)
    m.add('lamp.tail', body.lift(body.region([(-1.90, 1.012), (-1.968, 0.958), (-2.10, 0.952), (-2.10, 1.022)], 'side', facing=0.42), 0.010, RED), casts=False)
    m.add('lamp.reverse', body.lift(body.region([(0.600, 1.018), (0.700, 0.970), (0.785, 0.960), (0.785, 1.028), (0.62, 1.022)], 'back', facing=0.42), 0.010, WHITE), casts=False)
    m.add('trim', body.lift(body.corner([(0.697, 0.704), (1.0, 0.704), (1.0, 0.660), (0.697, 0.660)], [(-2.045, 0.704), (-2.5, 0.704), (-2.5, 0.660), (-2.02, 0.660)], 'back'), 0.004, '#a01f18'), casts=False)


def _foot(body):
    """The dark plastic all along the foot of the car."""
    side_foot = [(1.9, 0.0), (1.9, 0.36), (-1.9, 0.40), (-1.9, 0.0)]
    body.print(side_foot, 'side', PLASTIC, facing=0.25)
    body.print(whole([(0, 0.40), (0.62, 0.41), (0.80, 0.40), (1.0, 0.36), (1.0, 0), (0, 0)]), 'front', PLASTIC, both=False, facing=0.2)
    body.print([(1.8, 0.0), (1.8, 0.36), (2.4, 0.36), (2.4, 0.0)], 'side', PLASTIC, facing=0.25)
    body.print(whole([(0, 0.50), (0.70, 0.485), (1.0, 0.46), (1.0, 0), (0, 0)]), 'back', PLASTIC, both=False, facing=0.2)
    body.print([(-1.8, 0.0), (-1.8, 0.40), (-2.45, 0.465), (-2.45, 0.0)], 'side', PLASTIC, facing=0.25)


def _face(m, body):
    """The grille with its ribs, and the wide mouth under it."""
    far = m.far
    if far:
        body.print(FRAME, 'front', GRILLE, both=False)
        body.print(MOUTH, 'front', GRILLE, both=False)
        return
    m.add('trim', body.lift(_ring(body, FRAME, GRILLE_LINE), 0.012, GLOSS, bevel=0.004))
    body.sink(body.region(GRILLE_LINE, 'front', both=False), 0.05, GRILLE, GRILLE)
    # Upright ribs standing in it, almost as far out as the frame.
    for k in range(10):
        x = 0.022 + 0.0495 * k
        top, low = 0.95, 0.70
        m.add('trim', body.lift(body.region([(x, low), (x + 0.021, low), (x + 0.021, top), (x, top)], 'front', where=lambda at: body.depth(at) > 0.03), 0.044, RIB, thick=0.002, bevel=0.004))
    body.sink(body.region(MOUTH, 'front', both=False), 0.035, GRILLE, GRILLE)
    for z in (0.488, 0.527, 0.566):
        reach = 0.60 if z < 0.55 else 0.40
        line = [(x, 2.283 - 0.13 * x**2 - 0.02 * abs(x), z) for x in (-reach, -reach / 2, 0, reach / 2, reach)]
        m.add('trim', pipe(line, 0.007, PLASTIC, 4), 70)
    # Bright plates under the nose and the tail.
    m.add('trim', body.lift(body.region(whole([(0, 0.375), (0.46, 0.380), (0.36, 0.29), (0, 0.285)]), 'front', both=False, facing=0.2), 0.006, SKID, bevel=0.004), casts=False)
    m.add('trim', body.lift(body.region(whole([(0, 0.462), (0.52, 0.452), (0.42, 0.385), (0, 0.385)]), 'back', both=False, facing=0.2), 0.006, SKID, bevel=0.004), casts=False)


def _ring(body, outer, inner):
    """The faces between two outlines drawn on the nose."""
    around = body.region(outer, 'front', both=False)
    hole = set(body.region(inner, 'front', both=False))
    return [f for f in body.region(outer, 'front', both=False) if f not in hole] if around else []


def _seams(body):
    for line in (
        [(0.915, 1.112), (0.932, 0.985), (0.953, 0.75), (0.950, 0.55), (0.925, 0.36)],
        [(-0.193, 1.135), (-0.154, 1.04), (-0.111, 0.872), (-0.108, 0.39)],
        [(-1.243, 1.180), (-1.264, 1.073), (-1.20, 0.75)],
        [(0.93, 0.395), (-0.108, 0.42), (-0.96, 0.45)],
        [(1.712, 0.930), (1.352, 0.952), (0.935, 0.975)],
    ):
        body.seam(line, 'side', where=lambda at: abs(at.x) > 0.6)
    body.seam([(0.722, 1.215), (0.700, 1.09)], 'back')
    body.seam([(0.700, 0.948), (0.697, 0.665), (0, 0.690), (-0.697, 0.665), (-0.700, 0.948)], 'back', both=False)
    body.seam([(1.0, 0.585), (0.60, 0.592), (0, 0.600), (-0.60, 0.592), (-1.0, 0.585)], 'back', both=False, width=0.008)


def _arches(m, body):
    for axle in (FRONT_AXLE, REAR_AXLE):
        foot = 0.27
        # It reaches a little into the opening: a cut along a printed line would fail.
        inner = arch(axle, RADIUS, ARCH['half'] - 0.004, ARCH['rise'] - 0.004, ARCH['power'], 14, foot)
        outer = arch(axle, RADIUS, ARCH['half'] + TRIM, ARCH['rise'] + TRIM * 0.9, ARCH['power'], 14, foot)
        band = body.region(outer + inner[::-1], 'side', facing=0.2, where=lambda at: abs(at.x) > 0.6)
        if m.far:
            body.ink(band, PLASTIC)
        else:
            m.add('trim', body.lift(body.ink(band, PLASTIC), 0.014, thick=0.05, bevel=0.006), 50)
    arches([body.solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.5, far=m.far, steps=14, **ARCH)


def _mirrors(m, colour):
    # A rounded shell on a short foot at the corner of the front window.
    shell_ = box((0.20, 0.11, 0.135), (0.985, 0.66, 1.165), colour)
    for v in shell_.verts:
        if v.co.y > 0.66:
            v.co.x = 0.985 + (v.co.x - 0.985) * 0.78 - 0.012
            v.co.z = 1.165 + (v.co.z - 1.165) * 0.74
    soften(shell_, 0.028, 3)
    m.add('painted', mirrored(shell_))
    m.add('trim', mirrored(box((0.165, 0.008, 0.10), (0.985, 0.603, 1.165), '#8fa3ad')))
    m.add('trim', mirrored(bar((0.80, 0.68, 1.10), (0.93, 0.665, 1.12), 0.075, 0.035, GLOSS)))


def _handles(m, colour):
    for y, z in ((0.015, 0.925), (-1.035, 0.965)):
        # A dark hollow behind and a rounded grip across it.
        m.add('trim', mirrored(box((0.012, 0.13, 0.05), (0.934, y, z - 0.004), GLOSS)))
        grip = box((0.030, 0.225, 0.034), (0.957, y, z), colour)
        m.add('painted', mirrored(soften(grip, 0.012, 2)), 70)


def suv(m, colour, livery, lenses=(BLUE, RED), guard=None):
    """The whole car in `colour`. `livery(body, cabin, far)` prints the livery on the two skins before
    anything else is fitted to them; `lenses` are the colours of the light bar's left and right
    halves; and `guard(m)` adds what is fitted to its nose."""
    far = m.far
    body, cabin = Skin(_body(), colour), Skin(_cabin(), colour)
    m.skins += [body, cabin]
    livery(body, cabin, far)
    if not far:
        _seams(body)
    _glass(m, cabin)
    _foot(body)
    # The arches are cut before anything is let into the skin, while the cut is a simple one.
    _arches(m, body)
    _face(m, body)
    _lamps(m, body)
    for skin in (body, cabin):
        if far:
            thinned(skin.solid, 620 if skin is body else 330)
        else:
            tidy_flat(skin.solid)
        m.add('painted', skin.solid, 50)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(tread='road', sides=28, shoulder=0.04), dict(style='alloy', colour=ALLOY))
    beacon_bar(m, (0, -0.12, 1.69), 0.60, depth=0.25, height=0.075, middle='#dfe4e2', lens=lenses, feet=0.72, drop=0.05, pieces=3)
    m.point('winch', (0, NOSE + 0.01, 0.42))
    m.point('plate.rear', (0, -2.342, 0.93), (0, 0, 180))
    m.point('hitch', (0, TAIL - 0.05, 0.42), (0, 0, 180))
    m.point('lamp.beam', (0, NOSE, 0.92))
    m.point('seat', (-0.38, 0.05, 0.95))
    m.point('rack', (0, -0.95, 1.70))
    m.point('flag', (0.60, -1.45, 1.66))
    m.point('teddy', (-0.35, -0.75, 1.655))
    if guard:
        guard(m)
    else:
        if not far:
            m.add('trim', box((0.53, 0.02, 0.125), (0, 2.298, 0.625), PLASTIC))
        m.point('plate.front', (0, 2.311, 0.625))
    if far:
        return

    m.add('trim', box((0.53, 0.03, 0.125), (0, -2.322, 0.93), PLASTIC))
    _mirrors(m, colour)
    _handles(m, colour)
    roof_rails(m, [(0.02, 1.60), (-0.16, 1.672), (-0.75, 1.690), (-1.35, 1.672), (-1.72, 1.585)], 0.60, PLASTIC, 0.017)
    # The lip over the back window, the wipers and the aerial.
    lip = prism([(-1.74, 1.602), (-1.86, 1.592), (-2.045, 1.553), (-2.05, 1.535), (-1.88, 1.505), (-1.74, 1.52)], -0.52, 0.52, colour)
    for v in lip.verts:
        v.co.y += 0.32 * v.co.x**2
        v.co.z -= 0.09 * v.co.x**2
    m.add('painted', soften(lip, 0.008, 1))
    m.add('trim', bar((0.02, -2.195, 1.262), (0.33, -2.165, 1.275), 0.022, 0.016, GLOSS))
    for a, b in (((-0.62, 1.03, 1.128), (0.02, 1.075, 1.162)), ((0.0, 1.10, 1.142), (0.60, 0.965, 1.182))):
        m.add('trim', bar(a, b, 0.02, 0.014, GLOSS))
    # Small flashing lamps in the grille and at the head of the back window, crosswise to the bar's.
    for way, front, rear, tint, other in ((-1, 'lamp.blue.b', 'lamp.blue.a', lenses[1], lenses[0]), (1, 'lamp.blue.a', 'lamp.blue.b', lenses[0], lenses[1])):
        m.add(front, box((0.12, 0.03, 0.034), (way * 0.30, 2.252, 0.86), tint))
        m.add(rear, box((0.22, 0.03, 0.03), (way * 0.30, -1.972, 1.495), other))
    aerial(m, (0.0, -1.62, 1.61), 0.34, 28)
