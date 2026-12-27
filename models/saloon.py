# The saloon: a big plain family car from the north, its last and squarest years. Three boxes with
# a long bonnet that falls to an upright face, a tall glasshouse with three windows a side, a
# tail that hangs far out behind the wheels and black bumpers like shelves.
# Blender -b --factory-startup -P models/saloon.py
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import plate_holder, stand_wheels  # noqa: E402
from kit.vehicle.skin import Skin, curve, thinned, tidy_flat, whole  # noqa: E402
from kit.vehicle.smallcars import around, band, belted, cabin, hubcap_rim, lay, ring, wrapped  # noqa: E402

PAINT, GLASS, GLOSS = '#ffffff', '#1c2a33', '#121518'
BLACK, RUBBER_STRIP, GREY, CHROME = '#1f2325', '#2b2f31', '#6f7573', '#c3c8c6'
CLEAR, ORANGE, HOUSING, GRILLE, RIB = '#a9b6bb', '#e07a1f', '#9aa3a5', '#0e1012', '#2f3538'
COVER = '#aeb4b3'

FRONT_AXLE, REAR_AXLE, TRACK = 1.325, -1.325, 0.70
RADIUS, TYRE, RIM = 0.32, 0.20, 0.195
FRONT_ARCH = dict(half=0.385, rise=0.385, power=2.1)
REAR_ARCH = dict(half=0.365, rise=0.32, power=2.1)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 2.125), (0.22, 2.121), (0.45, 2.110), (0.68, 2.090), (0.80, 2.068), (0.834, 2.00), (0.838, 1.85), (0.846, 1.55), (0.853, 1.25),
    (0.857, 0.9), (0.858, 0.5), (0.858, 0.1), (0.858, -0.3), (0.858, -0.7), (0.857, -1.05), (0.853, -1.4), (0.846, -1.75), (0.836, -2.1),
    (0.826, -2.40), (0.795, -2.487), (0.68, -2.503), (0.45, -2.514), (0.22, -2.519), (0, -2.521),
]
# The line of the trim along its side, the edge of the wings and the doors, and the middle of the bonnet and the boot.
TRIM = curve((-2.5, 0.832), (-1.3, 0.827), (-0.25, 0.820), (0.8, 0.806), (2.0, 0.762))
EDGE = curve((-2.52, 0.930), (-2.3, 0.955), (-2.0, 0.965), (-1.5, 0.957), (0.7, 0.943), (1.2, 0.940), (1.6, 0.918), (1.87, 0.883), (2.08, 0.835))
MIDDLE = curve((-2.52, 0.945), (-2.35, 0.997), (-2.0, 1.050), (-1.6, 1.075), (0.6, 1.055), (0.83, 1.050), (1.24, 1.022), (1.58, 0.975), (1.87, 0.915), (2.08, 0.840))
# Its lower edge, which rises behind the wheels and before them.
UNDER = curve((-2.5, 0.325), (-2.1, 0.305), (-1.6, 0.255), (1.6, 0.255), (1.95, 0.325), (2.1, 0.330))
BELTS = [
    ((0.330, lambda y: UNDER(y), 0.320), (0.12, 0.06, 0.11)),
    ((0.365, lambda y: UNDER(y) + 0.038, 0.355), (0.09, 0.035, 0.08)),
    ((0.44, 0.42, 0.44), (0.05, 0.012, 0.03)),
    ((0.59, 0.58, 0.58), (0, 0.0, 0.004)),
    ((0.71, 0.70, 0.71), (0.022, 0.0, 0.0)),
    ((0.785, TRIM, 0.832), (0.040, 0.002, 0.0)),
    ((0.812, lambda y: TRIM(y) * 0.45 + EDGE(y) * 0.55, 0.893), (0.046, 0.016, 0.012)),
    ((0.836, EDGE, 0.934), (0.056, 0.052, 0.024)),
]
FOLDS = {3: 0.2, 5: 0.3, 7: 0.75}

# --- The cabin ------------------------------------------------------------------------------
FOOT = [
    (0, 1.06), (0.22, 1.05), (0.44, 1.015), (0.63, 0.94), (0.745, 0.83), (0.786, 0.66), (0.793, 0.3), (0.795, -0.1), (0.795, -0.55),
    (0.793, -1.0), (0.788, -1.40), (0.768, -1.62), (0.705, -1.745), (0.62, -1.785), (0.42, -1.82), (0.2, -1.835), (0, -1.84),
]
HEAD = [
    (0, 0.40), (0.18, 0.393), (0.36, 0.368), (0.515, 0.32), (0.60, 0.255), (0.624, 0.13), (0.630, -0.1), (0.632, -0.35), (0.632, -0.62),
    (0.630, -0.9), (0.624, -1.10), (0.606, -1.235), (0.560, -1.29), (0.49, -1.318), (0.34, -1.342), (0.17, -1.352), (0, -1.356),
]
CANT = curve((0.36, 1.362), (0.1, 1.383), (-0.4, 1.395), (-0.9, 1.390), (-1.3, 1.358))
ROOF = curve((0.36, 1.405), (0.15, 1.432), (-0.4, 1.455), (-0.95, 1.445), (-1.34, 1.398))
BASE = 0.905


def lid(x, y, s, u):
    # The bonnet's middle stands a finger higher, along a fold from the grille to the windscreen.
    fold = 0.016 * max(0.0, min(1.0, (y - 0.7) / 0.2, (2.12 - y) / 0.35)) if u < 0.6 else 0.0
    return EDGE(y) + (MIDDLE(y) - EDGE(y)) * (1 - u**4) + fold


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WINDOWS = [(0.665, 0.955), (0.262, 1.342, 0.03), (0.20, 1.357), (-0.27, 1.371), (-0.93, 1.368), (-1.10, 1.348, 0.05), (-1.18, 1.302, 0.04), (-1.505, 0.968)]
PANES = [
    [(0.590, 0.982), (0.245, 1.318, 0.03), (0.20, 1.332), (-0.215, 1.344), (-0.215, 0.984)],
    [(-0.325, 1.345), (-0.885, 1.343), (-0.960, 0.986), (-0.325, 0.984)],
    [(-1.000, 1.335), (-1.085, 1.318, 0.03), (-1.145, 1.285, 0.03), (-1.42, 0.994), (-1.075, 0.990)],
]
SCREEN = whole([(0, 0.985), (0.45, 0.985), (0.715, 0.98, 0.04), (0.600, 1.345, 0.05), (0.40, 1.372), (0, 1.385)])
BACK = whole([(0, 0.985), (0.45, 0.985), (0.690, 0.985, 0.05), (0.585, 1.335, 0.05), (0.40, 1.358), (0, 1.368)])


def _in(outline, by):
    """An outline drawn in by so much all round."""
    return grown(rounded(outline, 3), -by)


def glass(m, top):
    top.glaze(m, WINDOWS, 'side', PANES, GLOSS, GLASS)
    for outline, view in ((SCREEN, 'front'), (BACK, 'back')):
        if not m.far:
            top.print(outline, view, CHROME, both=False, facing=0.15)
        top.glaze(m, _in(outline, 0.014), view, [_in(outline, 0.032)], GLOSS, GLASS, both=False, facing=0.15)


def foot(body):
    """The black foot of the body, and the grey strip along the doors."""
    body.print([(FRONT_AXLE, 0), (FRONT_AXLE, 0.345), (REAR_AXLE, 0.345), (REAR_AXLE, 0)], 'side', BLACK, facing=0.1)
    for front, back in ((FRONT_AXLE, REAR_AXLE), (REAR_AXLE, -2.20)):
        body.print([(front, 0.345), (front, 0.420), (back, 0.420), (back, 0.345)], 'side', GREY)
    body.print(whole([(0, 0.50), (0.9, 0.50), (0.9, 0), (0, 0)]), 'front', BLACK, both=False, facing=0.1)
    body.print([(2.0, 0), (2.0, 0.50), (2.3, 0.50), (2.3, 0)], 'side', BLACK, facing=0.1)


def seams(body):
    for line in (
        [(0.640, 0.955), (0.666, 0.915), (0.677, 0.86), (0.679, 0.73), (0.670, 0.58), (0.645, 0.35)],
        [(-0.247, 0.950), (-0.247, 0.73), (-0.240, 0.35)],
        [(-1.040, 0.955), (-1.060, 0.91), (-1.067, 0.85), (-1.068, 0.73), (-1.055, 0.665), (-1.025, 0.61), (-0.975, 0.56)],
    ):
        body.seam(line, 'side')
    body.seam([(0.665, 2.10), (0.690, 1.60), (0.705, 0.93), (0.64, 0.85)], 'top', width=0.012)
    body.seam([(0.690, -1.70), (0.700, -2.20), (0.700, -2.60)], 'top', width=0.012)
    body.seam([(0.700, 0.92), (0.700, 0.80)], 'back')


def face(m, body):
    """The grille in its bright frame, the wide lamps beside it and the corner lamps, clear over orange."""
    low, high = 0.603, 0.829
    grille = whole([(0, 0.605), (0.302, 0.605), (0.302, 0.833), (0, 0.833)])
    corner = [(0.678, low), (1.0, low), (1.0, high), (0.678, high)]
    side = [(1.900, low), (2.4, low), (2.4, high), (1.915, high)]
    if m.far:
        body.print(grille, 'front', GRILLE, both=False)
        body.print([(0.32, low), (0.665, low), (0.665, high), (0.32, high)], 'front', CLEAR)
        body.ink(body.corner(corner, side), ORANGE)
        return
    lay(m, 'trim', body, body.region([(0.314, low), (0.668, low), (0.668, high), (0.314, high)], 'front'), 0.006, HOUSING, bevel=0.003)
    lay(m, 'lamp.head', body, body.region([(0.328, low + 0.014), (0.654, low + 0.014), (0.654, high - 0.016), (0.328, high - 0.016)], 'front'), 0.013, WARM, bevel=0.004)
    middle = 0.712
    lay(m, 'trim', body, body.corner([(0.678, middle), (1.0, middle), (1.0, high), (0.678, high)], [(1.908, middle), (2.4, middle), (2.4, high), (1.915, high)]), 0.012, CLEAR, bevel=0.003)
    lay(m, 'trim', body, body.corner([(0.678, low), (1.0, low), (1.0, middle), (0.678, middle)], [(1.900, low), (2.4, low), (2.4, middle), (1.908, middle)]), 0.012, ORANGE, bevel=0.003)
    inner = whole([(0, 0.622), (0.286, 0.622), (0.286, 0.814), (0, 0.814)])
    m.add('trim', body.lift(ring(body, grille, inner, 'front'), 0.014, CHROME, bevel=0.003), 50)
    body.sink(body.region(inner, 'front', both=False), 0.030, GRILLE, GRILLE)
    for k in range(11):
        x = -0.263 + 0.0526 * k
        m.add('trim', prism([(x - 0.009, 0.61), (x + 0.009, 0.61), (x + 0.009, 0.82), (x - 0.009, 0.82)], 2.050, 2.096, RIB, FRONT))


def tail(m, body):
    """The lamps, each in blocks: orange at the corner, white, and red inside and all along under them."""
    low, high, middle = 0.592, 0.782, 0.692
    side = -2.345
    blocks = (
        ('lamp.tail', RED, 0.405, low, 1.0, middle),
        ('lamp.tail', RED, 0.405, middle, 0.495, high),
        ('lamp.reverse', WHITE, 0.495, middle, 0.595, high),
        ('trim', ORANGE, 0.595, middle, 1.0, high),
    )
    for part, colour, x0, z0, x1, z1 in blocks:
        front = [(x0, z0), (x1, z0), (x1, z1), (x0, z1)]
        faces = body.corner(front, [(side, z0), (-2.8, z0), (-2.8, z1), (side, z1)], 'back') if x1 == 1.0 else body.region(front, 'back')
        lay(m, part, body, faces, 0.014, colour, bevel=0.004)


# The outline round the tail, from its middle to the side.
TAIL = [at for at in PLAN[::-1] if at[1] < -2.2] + [(0.830, -2.30)]


def trims(m, body):
    """The black strip with a bright edge all along the side and across the tail, and the lips of the arches."""
    if m.far:
        return
    ys = [1.885, 1.6, 1.2, 0.6, -0.2, -1.0, -1.7, -2.1, -2.32]
    for lift, wide, colour, proud in ((-0.003, 0.025, RUBBER_STRIP, 0.011), (0.013, 0.008, CHROME, 0.009)):
        m.add('trim', mirrored(band(body, [(y, TRIM(y) + lift) for y in ys], 'side', wide, colour, proud)), casts=False)
        low, high = 0.832 + lift - wide / 2, 0.832 + lift + wide / 2
        m.add('trim', wrapped(TAIL, [(-0.02, low), (proud - 0.007, low), (proud - 0.007, high), (-0.02, high)], colour), casts=False)
    for axle, like in ((FRONT_AXLE, FRONT_ARCH), (REAR_AXLE, REAR_ARCH)):
        lip = body.region(around(axle, RADIUS, like, 0.032, 0.33), 'side', facing=0.2, where=lambda at: abs(at.x) > 0.6)
        m.add('painted', body.lift(lip, 0.012, thick=0.04, bevel=0.007), 50)


def bumpers(m):
    """The black shelves at either end, each with a bright strip along its top."""
    front = [(0, 2.130), (0.45, 2.120), (0.76, 2.092), (0.838, 2.025), (0.848, 1.745)]
    back = [(0, -2.510), (0.45, -2.503), (0.765, -2.480), (0.828, -2.415), (0.842, -2.085)]
    for path, low in ((front, 0.418), (back, 0.418)):
        if m.far:
            m.add('trim', wrapped([path[0], path[2], path[3], path[4]], [(0, low), (0.07, low), (0.07, 0.555), (0, 0.555)], BLACK))
            continue
        m.add('trim', wrapped(path, [(-0.03, low), (0.045, low - 0.004), (0.066, low + 0.03), (0.070, 0.488), (0.057, 0.495), (0.060, 0.532), (0.045, 0.548), (-0.03, 0.548)], RUBBER_STRIP), 30)
        m.add('trim', wrapped(path, [(-0.02, 0.544), (0.040, 0.544), (0.034, 0.563), (-0.02, 0.567)], CHROME), 30)


def fittings(m, top):
    for y in (-0.115, -0.945):
        m.add('trim', mirrored(soften(box((0.03, 0.150, 0.056), (0.836, y, 0.886), GLOSS), 0.006, 1)))
        m.add('trim', mirrored(box((0.03, 0.110, 0.020), (0.840, y, 0.894), GREY)))
    m.add('trim', mirrored(box((0.02, 0.05, 0.030), (0.853, 0.772, 0.742), ORANGE)))
    # The mirrors, black and square, at the front corners of the windows.
    shell_ = box((0.17, 0.085, 0.115), (0.925, 0.475, 1.050), GLOSS)
    for v in shell_.verts:
        if v.co.y > 0.475:
            v.co.x = 0.90 + (v.co.x - 0.925) * 0.8
            v.co.z = 1.050 + (v.co.z - 1.050) * 0.75
    m.add('trim', mirrored(soften(shell_, 0.018, 2)))
    m.add('trim', mirrored(box((0.145, 0.008, 0.09), (0.925, 0.4295, 1.050), '#8fa3ad')))
    m.add('trim', mirrored(bar((0.755, 0.50, 1.010), (0.87, 0.48, 1.025), 0.06, 0.035, GLOSS)))
    for line in ([(-0.60, 1.035), (-0.25, 1.060), (0.02, 1.100)], [(0.0, 1.050), (0.30, 1.060), (0.60, 1.100)]):
        m.add('trim', band(top, line, 'front', 0.018, GLOSS, 0.022, 0.010), casts=False)
    m.add('trim', mirrored(box((0.22, 0.02, 0.20), (0.70, -1.755, 0.24), BLACK)))
    exhaust(m, (-0.42, -2.30, 0.27), (-0.42, -2.60, 0.25), 0.028)
    aerial(m, (-0.745, -1.74, 0.985), 0.28, 0)


def build(m):
    far = m.far
    body = Skin(belted(PLAN, BELTS, ACROSS, lid, FOLDS, [(2, 0.55)]), PAINT)
    top = Skin(cabin(FOOT, HEAD, BASE, CANT, ROOF, ACROSS, [(0, 0), (0.1, 0.002), (0.4, 0.010), (0.72, 0.010), (0.95, 0.004)], sharp={5: 0.35}), PAINT)
    m.skins += [body, top]
    foot(body)
    if not far:
        seams(body)
    glass(m, top)
    for axle, like in ((FRONT_AXLE, FRONT_ARCH), (REAR_AXLE, REAR_ARCH)):
        arches([body.solid], [(axle, RADIUS)], inner=0.46, far=far, steps=14, **like)
    trims(m, body)
    face(m, body)
    tail(m, body)
    for skin in (body, top):
        m.add('painted', thinned(skin.solid, 600 if skin is body else 480) if far else tidy_flat(skin.solid), 50)
    bumpers(m)
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=24, grooves=0, shoulder=0.035), hubcap_rim, colour=COVER)
    plate_holder(m, (0, 2.212, 0.490), 1, GLOSS, (0.54, 0.13))
    plate_holder(m, (0, -2.565, 0.700), -1, GLOSS, (0.54, 0.13))
    m.point('hitch', (0, -2.62, 0.38), (0, 0, 180))
    m.point('winch', (0, 2.20, 0.38))
    m.point('lamp.beam', (0, 2.16, 0.715))
    m.point('seat', (-0.37, -0.15, 0.85))
    m.point('rack', (0, -0.48, 1.462))
    m.point('flag', (0.52, -1.10, 1.405))
    m.point('teddy', (-0.28, 0.05, 1.428))
    if not far:
        fittings(m, top)


make('garage', build, __file__)
