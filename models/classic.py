# The classic: a grand prix car of the middle 1930s in bare silver. Its body is one smooth form, wider at
# its foot than above, with an upright grille of thin bars, rows of slits along the bonnet,
# a cockpit cut low at the sides and a tall narrow tail with a hump behind the driver's head;
# wire wheels stand clear of it, and its exhaust runs down the left side to the tail.
# Blender -b --factory-startup -P models/classic.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import flank, laid, painted  # noqa: E402
from kit.vehicle.cars import disc, riding_lamp, sitter, stand_wheels, steering_wheel, wire_rim  # noqa: E402
from kit.vehicle.singles import bullet, slits, smooth_skin  # noqa: E402
from kit.vehicle.skin import curve, tidy_flat, whole  # noqa: E402

PAINT = '#ffffff'
SILVER, SHADE = '#b3b9bb', '#5f6669'
BLACK, SLIT = '#1b1d20', '#2b2f33'
IRON, DRUM, BRIGHT = '#4a4f53', '#8d9598', '#c3c8c8'
LEATHER, SEAT, OVERALL, SKIN = '#8a5a38', '#5b4030', '#efe8d6', '#d9a884'
PIPE, WOOD, CLEAR = '#4d4944', '#6e452a', '#f2f0e8'
GLASS = '#16232a'

FRONT_AXLE, REAR_AXLE = 1.3625, -1.3625
FRONT_WHEELS = dict(x=0.735, radius=0.385, width=0.145, rim=0.262)
REAR_WHEELS = dict(x=0.715, radius=0.395, width=0.175, rim=0.262)
TYRES = dict(segments=21, grooves=0, shoulder=0.05, wall=0.5)

# --- The body, as curves along it --------------------------------------------------------------
FOOT = curve((-2.2, 0.245), (-1.95, 0.225), (-1.55, 0.195), (-1.0, 0.172), (0, 0.165), (0.8, 0.168), (1.2, 0.165), (1.4, 0.165))
# How far out its foot reaches: the fairings over the axles are part of it.
SILL = curve((-2.05, 0.150), (-1.92, 0.205), (-1.70, 0.335), (-1.50, 0.440), (-1.36, 0.500), (-1.20, 0.492), (-1.0, 0.504), (-0.5, 0.508), (0.6, 0.500), (0.80, 0.488), (0.92, 0.440), (1.04, 0.345), (1.19, 0.355), (1.36, 0.545), (1.46, 0.300))
SILL_TOP = curve((-2.05, 0.43), (-1.36, 0.445), (-1.0, 0.452), (0.6, 0.448), (0.9, 0.45), (1.18, 0.43), (1.36, 0.415))
VALLEY = curve((-2.05, 0.085), (-1.95, 0.120), (-1.68, 0.205), (-1.36, 0.298), (-1.0, 0.380), (-0.5, 0.415), (0.1, 0.405), (0.6, 0.370), (1.0, 0.320), (1.36, 0.268))
FLANK = curve((-2.05, 0.075), (-1.95, 0.108), (-1.68, 0.200), (-1.36, 0.295), (-1.0, 0.372), (-0.5, 0.408), (0.1, 0.398), (0.6, 0.362), (1.0, 0.315), (1.36, 0.262))
TOP = curve((-2.05, 0.715), (-1.8, 0.798), (-1.58, 0.848), (-1.05, 0.925), (-0.6, 0.945), (-0.34, 0.945), (-0.1, 0.905), (0.1, 0.892), (0.46, 0.885), (0.79, 0.877), (1.11, 0.860), (1.3, 0.810), (1.36, 0.788))
# The tail ends in an upright blade that leans: how far each height of it stands back.
BLADE = curve((0.225, -2.20), (0.27, -2.275), (0.36, -2.275), (0.51, -2.215), (0.65, -2.150), (0.715, -2.080))
STATIONS = (1.36, 1.20, 1.04, 0.86, 0.50, 0.10, -0.32, -0.66, -1.0, -1.36, -1.68, -1.95)
# The nose: the ring of the grille, one just outside it, and one round the front of the bonnet.
GRILLE = [(0, 1.590, 0.205), (0.085, 1.592, 0.209), (0.135, 1.605, 0.240), (0.157, 1.625, 0.315), (0.163, 1.625, 0.395), (0.165, 1.618, 0.465), (0.163, 1.600, 0.535), (0.156, 1.575, 0.605), (0.130, 1.548, 0.660), (0.072, 1.528, 0.690), (0, 1.524, 0.697)]
BROW = [(0, 1.545, 0.178), (0.100, 1.545, 0.183), (0.172, 1.555, 0.220), (0.200, 1.570, 0.310), (0.205, 1.568, 0.395), (0.205, 1.560, 0.470), (0.201, 1.542, 0.545), (0.190, 1.515, 0.625), (0.155, 1.490, 0.690), (0.085, 1.470, 0.722), (0, 1.465, 0.730)]
CHEEK = [(0, 1.450, 0.165), (0.130, 1.450, 0.170), (0.240, 1.465, 0.225), (0.285, 1.470, 0.315), (0.262, 1.462, 0.405), (0.240, 1.455, 0.490), (0.236, 1.440, 0.570), (0.224, 1.420, 0.655), (0.182, 1.400, 0.728), (0.100, 1.390, 0.768), (0, 1.388, 0.779)]
# The cockpit's edge, seen from the side.
PIT = [(-0.36, 1.10), (-0.385, 0.945), (-0.44, 0.865), (-0.525, 0.725), (-0.65, 0.600), (-0.80, 0.548), (-0.93, 0.572), (-1.01, 0.668), (-1.035, 0.80), (-1.03, 1.10)]


def across(y):
    """Half a cross-section of the body, from the middle of its foot to the middle of its top."""
    foot, sill, brim, valley, side, top = FOOT(y), SILL(y), SILL_TOP(y), VALLEY(y), FLANK(y), TOP(y)
    horn = max(0.0, 1 - abs(y - 1.36) / 0.17)
    tall = top - 0.66
    half = [
        (0, foot),
        (sill * 0.62, foot + 0.002 + 0.055 * horn),
        (sill * 0.95, foot + 0.045 + 0.050 * horn),
        (sill, (foot + 0.045 + brim) / 2 + 0.01),
        (sill * 0.975 - 0.006, brim),
        (valley + 0.002, 0.498),
        (side + 0.004, 0.640),
        (side * 0.965, 0.660 + tall * 0.42),
        (side * 0.760, 0.660 + tall * 0.80),
        (side * 0.400, 0.660 + tall * 0.965),
        (0, top),
    ]
    return [(x, y, z) for x, z in half]


def tail():
    """The last cross-section: narrow, and set back by the blade's lean."""
    heights = (0.225, 0.226, 0.245, 0.34, 0.44, 0.52, 0.60, 0.655, 0.69, 0.708, 0.713)
    wide = (0, 0.022, 0.038, 0.040, 0.038, 0.035, 0.032, 0.029, 0.025, 0.014, 0)
    return [(x, BLADE(z), z) for x, z in zip(wide, heights)]


def ledge(y):
    """How sharply its foot stands out from what is above: most along the middle."""
    return 0.95 * step(-2.0, -1.5, y) * (1 - step(0.75, 1.15, y))


def body_skin(far):
    stations = [GRILLE, BROW, CHEEK] + [across(y) for y in STATIONS] + [tail()]
    if far:
        keep = (0, 2, 4, 5, 7, 8, 10)
        stations = [[stations[i][k] for k in keep] for i in (0, 2, 3, 5, 7, 9, 11, 13, 15)]
    return smooth_skin(stations, SILVER, far, along={2: 0.35, 4: ledge, 5: ledge}, ends=(0.6, 0.35))


# The hump behind the driver's head: how wide it is at its foot and how high along the middle.
HUMP = curve((-2.02, 0.030), (-1.80, 0.120), (-1.55, 0.195), (-1.25, 0.252), (-1.05, 0.272))
CREST = curve((-2.06, 0.725), (-1.95, 0.808), (-1.765, 0.924), (-1.59, 1.002), (-1.42, 1.062), (-1.25, 1.106), (-1.13, 1.130), (-1.05, 1.135))
EDGE = curve((-2.05, 0.700), (-1.80, 0.782), (-1.58, 0.836), (-1.28, 0.886), (-1.05, 0.912))


def hump_ring(y, lean=0.0, grow=1.0):
    half, crest, edge = HUMP(y) * grow, CREST(y), EDGE(y)
    tall = (crest - edge) * grow
    ring = [(0, edge - 0.07), (half * 0.9, edge - 0.05), (half, edge), (half * 0.93, edge + tall * 0.38), (half * 0.72, edge + tall * 0.74), (half * 0.40, edge + tall * 0.95), (0, edge + tall)]
    return [(x, y - lean * max(0.0, (z - edge) / 0.23), z) for x, z in ring]


def hump(m):
    ys = (-1.06, -1.22, -1.48, -1.76, -2.04)
    skin = smooth_skin([hump_ring(y, 0.07 * step(-1.5, -1.05, y)) for y in (ys[::2] if m.far else ys)], SILVER, m.far, ends=(1.0, 0.3), along={1: 1.0})
    m.skins += [skin]
    return skin


def cockpit(m, body):
    """The opening, the seat and what the driver has before him."""
    if m.far:
        body.print([p[:2] for p in PIT[1:-1]], 'side', BLACK, facing=0.2)
        return
    cut(body.solid, prism(PIT, -0.7, 0.7, SHADE))
    well = [(-0.43, 1.10), (-0.445, 0.90), (-0.50, 0.73), (-0.51, 0.245), (-1.00, 0.245), (-1.0, 1.10)]
    cut(body.solid, prism(well, -0.355, 0.355, BLACK))


def grille(m, body):
    """An upright grille of thin bars, tall and rounded, in a rim of the driver's colour."""
    line = [(x, z) for x, _, z in GRILLE]
    outline = whole(line)
    if m.far:
        body.print(outline, 'front', BLACK, both=False, facing=0.1)
        return
    body.sink(body.region(outline, 'front', both=False, facing=0.1, steps=2), 0.030, BLACK, SHADE)
    high = curve(*[(x, z) for x, z in line[5:]][::-1])
    low = curve(*[(x, z) for x, z in line[:5]])
    bars = []
    for k in range(-6, 7):
        x = 0.0232 * k
        bars.append([(x, low(abs(x)) - 0.004), (x, 0.44), (x, high(abs(x)) + 0.004)])
    laid(m, body, bars, 'front', both=False, width=0.0105, proud=0.006, colour=BRIGHT, off=0.004)
    for z in (0.335, 0.565):
        laid(m, body, [[(-0.163, z), (0, z), (0.163, z)]], 'front', both=False, width=0.011, proud=0.011, colour=BRIGHT, off=0.004)
    rim = outline + outline[:1]
    laid(m, body, [rim], 'front', both=False, width=0.026, proud=0.013, colour=PAINT, off=0.012, part='painted')


def louvres(m, body):
    """Rows of slits along both sides of the bonnet and along its top, and a few low down ahead of the back wheels."""
    if m.far:
        for outline, view in (([(0.22, 0.60), (0.22, 0.755), (1.20, 0.745), (1.20, 0.60)], 'side'),):
            body.print(outline, view, SHADE)
        return
    slits(body, [((0.235 + 0.0415 * k, 0.592), (0.228 + 0.0415 * k, 0.758)) for k in range(24)], 0.017, colour=SLIT)
    slits(body, [((0.082, 0.075 + 0.0455 * k), (0.225 - 0.0022 * k, 0.075 + 0.0455 * k)) for k in range(24)], 0.018, 'top', colour=SLIT)
    slits(body, [((-0.985 + 0.026 * k, 0.255), (-0.985 + 0.026 * k, 0.425)) for k in range(4)], 0.013, colour=SLIT)


def seams(m, body, top):
    if m.far:
        return
    line = dict(width=0.008, proud=0.005, off=0.0018, colour=SHADE)
    laid(m, body, [[(0.196, 0.545), (0.172, 0.70), (0.190, 0.82)], [(1.300, 0.545), (1.325, 0.65), (1.305, 0.760)], [(0.196, 0.545), (0.70, 0.545), (1.300, 0.545)]], **line)
    for y in (0.19, 1.305):
        laid(m, body, [[(-0.33, y), (0, y), (0.33, y)]] if y < 1 else [[(-0.205, y), (0, y), (0.205, y)]], 'top', both=False, **line)
    laid(m, body, [[(-0.830, 0.19), (-0.830, 0.42), (-0.815, 0.52)], [(-1.93, 0.25), (-1.95, 0.41)], [(-1.04, 0.535), (-1.50, 0.530), (-1.90, 0.470)]], **line)
    # The catches that hold the bonnet down.
    for y in (0.34, 0.76, 1.12):
        x = flank(body, y, 0.55)
        m.add('trim', mirrored(bar((x + 0.004, y, 0.585), (x + 0.016, y, 0.505), 0.010, 0.010, BRIGHT)), casts=False)


def marks(m, body, top):
    """A disc of the driver's colour on each side of the hump, and a blank white one by the cockpit."""
    if m.far:
        return
    spot = lambda y, z, r: [(y + a, z + b) for a, b in disc(r, 14)]  # noqa: E731
    painted(m, top, top.region(spot(-1.245, 1.000, 0.058), 'side', facing=0.05), 0.005, PAINT, 'painted')
    painted(m, body, body.region(spot(-0.265, 0.735, 0.062), 'side'), 0.004, CLEAR, 'trim')


def inside(m):
    """The seat, the padded edge behind the driver's head, the wheel and the small screen."""
    if m.far:
        # What the pane stands on from afar.
        m.add('trim', box((0.20, 0.03, 0.10), (0, -0.30, 0.895), SHADE))
        return
    pad = [[Vector(p) for p in whole(ring)] for ring in ([(x, y + 0.045, z) for x, y, z in hump_ring(-1.05, 0.07, 0.90)], [(x, y - 0.03, z) for x, y, z in hump_ring(-1.05, 0.07, 0.965)])]
    pad = [[Vector((p[0], p[1], p[2])) for p in ring] for ring in pad]
    m.add('trim', soften(sweep(pad, LEATHER), 0.014, 2), 50)
    back = [(-0.93, 0.26), (-0.905, 0.45), (-0.955, 0.66), (-1.005, 0.86), (-1.045, 0.99), (-1.10, 0.97), (-1.07, 0.80), (-1.03, 0.62), (-1.0, 0.26)]
    m.add('trim', soften(prism(rounded(back, 2), -0.27, 0.27, SEAT), 0.03, 2), 50)
    m.add('trim', soften(box((0.50, 0.44, 0.10), (0, -0.72, 0.285), SEAT), 0.03, 1))
    steering_wheel(m, (0, -0.505, 0.835), 0.195, 28, WOOD, BRIGHT, 0.20)
    # The dash with three dials, and the edge round the front of the cockpit.
    for x, r in ((0, 0.052), (-0.13, 0.036), (0.13, 0.036)):
        m.add('trim', move(lathe([(0, 0), (r, 0), (r, -0.014), (0, -0.014)], 12, BLACK, axis=1), (x, -0.40, 0.835 if x else 0.862)))
    frame = [(-0.115, -0.30, 0.925), (-0.112, -0.325, 1.055), (-0.075, -0.333, 1.092), (0.075, -0.333, 1.092), (0.112, -0.325, 1.055), (0.115, -0.30, 0.925)]
    m.add('trim', pipe(frame, 0.007, BRIGHT, 5), 70)
    pane = prism(rounded([(-0.108, 0), (0.108, 0), (0.107, 0.062), (-0.107, 0.062)], 2), -0.003, 0.003, GLASS, FRONT)
    m.add('glass', move(turn(pane, 'X', 13), (0, -0.303, 0.935)))


def driver(m):
    """The driver in a cream overall, a leather cap and goggles, and a scarf of his own colour."""
    hips = (0, -0.765, 0.315)
    if m.far:
        m.add('trim', box((0.36, 0.24, 0.40), (0, -0.78, 0.70), OVERALL))
        m.add('trim', move(lathe([(0, -0.17), (0.10, -0.15), (0.135, 0.0), (0.085, 0.13), (0, 0.15)], 6, LEATHER, axis=2), (0, -0.755, 1.02)))
        return
    sitter(m, hips, OVERALL, SKIN, None, LEATHER, hands=(0, -0.525, 0.88), part='driver')
    m.add('driver', soften(box((0.2, 0.05, 0.055), (0, hips[1] + 0.11, hips[2] + 0.71), BLACK), 0.015, 1))
    m.add('driver.painted', move(lathe([(0, 0), (0.085, 0), (0.09, 0.03), (0.085, 0.06), (0, 0.06)], 8, PAINT, axis=2), (0, hips[1], hips[2] + 0.5)))
    m.add('driver.painted', bar((0.06, hips[1] - 0.05, hips[2] + 0.545), (0.15, hips[1] - 0.17, hips[2] + 0.44), 0.08, 0.02, PAINT))
    for x in (-0.12, 0.12):
        m.add('driver', pipe([(x, -0.72, 0.38), (x * 1.3, -0.46, 0.50), (x * 1.2, -0.33, 0.33)], 0.07, OVERALL, 6), 70)


def exhaust_pipe(m):
    """One long pipe down the left side, from the bonnet to beside the tail, flattened at its end."""
    if m.far:
        m.add('trim', box((0.07, 2.9, 0.08), (-0.40, -0.65, 0.52), PIPE))
        return
    run = [(-0.375, 0.86, 0.525), (-0.425, 0.76, 0.522), (-0.462, 0.45, 0.520), (-0.476, -0.45, 0.518), (-0.460, -0.98, 0.518), (-0.392, -1.40, 0.518), (-0.275, -1.82, 0.518), (-0.190, -2.10, 0.520)]
    m.add('trim', pipe(run, 0.043, PIPE, 8), 70)
    for y, x in ((0.05, -0.470), (-0.62, -0.473)):
        m.add('trim', pipe([(x, y + 0.02, 0.519), (x, y - 0.02, 0.519)], 0.052, PIPE, 8), 50)
    end = [Vector((-0.183 + 0.040 * math.cos(a), -2.115, 0.520 + 0.030 * math.sin(a))) for a in [math.pi * k / 4 for k in range(8)]]
    m.add('trim', sweep([end, [p + Vector((-0.001, 0.02, 0)) for p in end]], BLACK))


def running_gear(m):
    """The axles out of their fairings, the big drums behind the wheels and the arms that hold them."""
    if m.far:
        return
    for axle, wheels in ((FRONT_AXLE, FRONT_WHEELS), (REAR_AXLE, REAR_WHEELS)):
        x, z = wheels['x'] - wheels['width'] / 2, wheels['radius']
        drum = lathe([(0, -0.060), (0.10, -0.060), (0.185, -0.035), (0.195, 0.0), (0.195, 0.035), (0, 0.035)], 16, DRUM)
        m.add('trim', mirrored(move(drum, (x - 0.012, axle, z))), 40)
        for dz in (-0.075, 0.075) if axle > 0 else (0,):
            m.add('trim', mirrored(pipe([(0.40, axle, 0.345 + dz * 0.6), (x - 0.03, axle, z + dz)], 0.022 if axle > 0 else 0.045, IRON, 6)), 70)
    for sign in (-1, 1):
        m.add('trim', bar((sign * 0.50, FRONT_AXLE - 0.05, 0.33), (sign * 0.60, FRONT_AXLE - 0.05, 0.40), 0.03, 0.03, IRON))


def lamps(m):
    """The real car had none: a small pair stands on the front fairings, and two on the tail."""
    if not m.far:
        m.add('trim', mirrored(bullet((0.310, 1.500, 0.505), 0.050, 0.10, BRIGHT, 12)), 60)
        m.add('trim', mirrored(pipe([(0.310, 1.45, 0.465), (0.310, 1.40, 0.37)], 0.016, BRIGHT, 5)), 70)
    lens = lathe([(0, -0.01), (0.043, -0.01), (0.043, 0.004), (0.026, 0.014), (0, 0.018)], 8 if m.far else 12, WARM, axis=1)
    m.add('lamp.head', mirrored(move(lens, (0.310, 1.500, 0.505))))
    riding_lamp(m, 'lamp.tail', (0.072, -2.165, 0.400), 0.026, -1, BRIGHT, RED, 0.02, sides=10)


def fittings(m, body):
    if m.far:
        return
    # A mirror on each side of the scuttle.
    m.add('trim', mirrored(bullet((0.415, -0.10, 0.965), 0.042, 0.075, BRIGHT, 10, -1)), 60)
    m.add('trim', mirrored(pipe([(0.330, -0.06, 0.845), (0.405, -0.06, 0.945)], 0.008, BRIGHT, 5)), 70)


def build(m):
    far = m.far
    body = body_skin(far)
    top = hump(m)
    m.skins += [body]
    louvres(m, body)
    grille(m, body)
    cockpit(m, body)
    seams(m, body, top)
    marks(m, body, top)
    m.add('coat', tidy_flat(body.solid, 14 if far else 2.5), 80 if far else 40)
    m.add('coat', tidy_flat(top.solid, 14 if far else 2.5), 80 if far else 40)
    if far:
        m.add('painted', box((0.30, 0.02, 0.04), (0, 1.535, 0.70), PAINT))
    inside(m)
    driver(m)
    exhaust_pipe(m)
    running_gear(m)
    lamps(m)
    fittings(m, body)
    for letter, axle, wheels in (('f', FRONT_AXLE, FRONT_WHEELS), ('r', REAR_AXLE, REAR_WHEELS)):
        stand_wheels(m, [(letter, axle)], wheels['x'], wheels['radius'], wheels['width'], wheels['rim'], TYRES, wire_rim, colour=BRIGHT, spokes=18, nut=BRIGHT, segments=15)
    m.point('hitch', (0, -2.30, 0.36), (0, 0, 180))
    m.point('winch', (0, 1.66, 0.30))
    m.point('lamp.beam', (0, 1.66, 0.52))
    m.point('seat', (0, -0.765, 0.36))
    m.point('flag', (0.07, -1.90, CREST(-1.90) - 0.05))
    m.point('teddy', (0, -1.40, CREST(-1.40) - 0.005))


make('garage', build, __file__)
