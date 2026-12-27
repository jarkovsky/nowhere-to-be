# The motorcycle and sidecar: a touring machine of the late 1950s in dark red, its headlamp, bars and fork in one
# bulbous casing, bright sides to its round tank and a boxed-in frame, with a sidecar like a
# slipper on its right: a round nose with a bright band, a hump ahead of a tall curved screen, and
# a mudguard as deep as a tear drop. The rider wears a pale helmet and a dog sits up in the
# sidecar. Blender -b --factory-startup -P models/sidecar.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.odd import ball, guard, stack  # noqa: E402
from kit.vehicle.singles import drummed_wheel, smooth_skin  # noqa: E402
from kit.vehicle.skin import curve, tidy_flat  # noqa: E402

RED, RED_LAMP = '#8e1f28', '#d0342c'
CHROME, ALLOY, IRON, FINS = '#b9bfc1', '#8f9596', '#2a2e30', '#565b5e'
SADDLE, WELL = '#26282b', '#1b1d1f'
SCREEN = '#9db7b6'
LINE = '#d9b766'
COAT, TROUSERS, GLOVE, BOOT = '#6d4431', '#3d5673', '#4a3226', '#2d2420'
SKIN, HELMET, STRAP = '#d6a585', '#efe8d6', '#5d3a26'
DOG, EAR, MUZZLE, SCARF = '#8a5f3c', '#6b4629', '#e6d8bd', '#d8a93f'

# The motorcycle's middle, the sidecar's and its mudguard's, and the wheels: across, along, radius, width.
BIKE, CAR, POD = -0.42, 0.11, 0.625
AXLE = 0.665
LEADING = (BIKE, AXLE, 0.288, 0.095)
DRIVING = (BIKE, -AXLE, 0.290, 0.100)
THIRD = (0.62, -0.42, 0.288, 0.095)
RIM = 0.218
# Where the rider sits and where the dog does.
SEAT = (BIKE, -0.24, 0.845)
PLACE = (CAR, -0.265, 0.69)


# --- The motorcycle ---------------------------------------------------------------------------------


def oval(y, half, low, high, square=0.0):
    """Half a rounded cross-section, `square` 1 for a boxy one."""
    tall = high - low
    round_ = [(0, 0), (0.55, 0.05), (0.90, 0.24), (1.0, 0.52), (0.88, 0.80), (0.52, 0.96), (0, 1.0)]
    boxy = [(0, 0), (0.80, 0.0), (1.0, 0.14), (1.0, 0.52), (1.0, 0.86), (0.80, 1.0), (0, 1.0)]
    return [((x + (bx - x) * square) * half, y, low + (z + (bz - z) * square) * tall) for (x, z), (bx, bz) in zip(round_, boxy)]


def tank(m):
    rows = [(0.292, 0.050, 0.735, 0.845), (0.265, 0.100, 0.685, 0.880), (0.170, 0.137, 0.655, 0.905), (0.030, 0.138, 0.652, 0.888), (-0.090, 0.105, 0.675, 0.845), (-0.160, 0.050, 0.710, 0.800)]
    skin = smooth_skin([oval(*row) for row in (rows[::2] + rows[-1:] if m.far else rows)], RED, m.far, x=BIKE, ends=(0.2, 0.3))
    m.skins += [skin]
    # Its bright sides, rounder at the front and drawn out to a point behind.
    side = [(0.238, 0.700, 0.03), (0.246, 0.790, 0.05), (0.180, 0.848, 0.05), (0.040, 0.850, 0.05), (-0.125, 0.800, 0.04), (-0.125, 0.725, 0.04), (0.030, 0.675, 0.05), (0.180, 0.675, 0.04)]
    for view in ('side', 'left'):
        skin.print(side, view, CHROME, both=False, facing=0.12)
    m.add('trim', tidy_flat(skin.solid, 14 if m.far else 6), 80 if m.far else 50)
    if not m.far:
        m.add('trim', stack([(0, 0), (0.034, 0), (0.036, 0.018), (0, 0.028)], 8, CHROME, (BIKE, 0.145, 0.900)), 50)


def casing(m):
    """The headlamp, the bars' middle and the head of the fork, all in one casing, with the fork's shrouds below it."""
    rows = [(0.518, 0.102, 0.788, 0.992), (0.460, 0.100, 0.782, 0.994), (0.370, 0.090, 0.800, 0.988), (0.290, 0.068, 0.862, 0.965), (0.245, 0.034, 0.895, 0.940)]
    skin = smooth_skin([oval(*row) for row in (rows[::2] if m.far else rows)], RED, m.far, x=BIKE, ends=(1.0, 0.2))
    m.skins += [skin]
    m.add('trim', tidy_flat(skin.solid, 14 if m.far else 6), 80 if m.far else 50)
    round_lamp(m, 'lamp.head', (BIKE, 0.518, 0.890), 0.086, 1, bezel=CHROME, proud=0.020, both=False)
    for side in (-1, 1):
        x = BIKE + side * 0.090
        top, joint, foot = Vector((x, 0.405, 0.845)), Vector((x, 0.578, 0.455)), Vector((x, AXLE + 0.012, 0.268))
        if m.far:
            m.add('trim', bar(top, foot, 0.045, 0.045, RED, up=(1, 0, 0)), 180)
            continue
        m.add('trim', pipe([top, joint], 0.029, RED, 7), 100)
        m.add('trim', pipe([joint, foot], 0.0215, CHROME, 7), 100)
    if m.far:
        m.add('trim', bar((BIKE - 0.34, 0.24, 0.985), (BIKE + 0.34, 0.24, 0.985), 0.04, 0.04, IRON), 180)
        return
    # The casing runs down into the fork, and closes it in as far as the horn.
    yoke = [(0.475, 0.830), (0.345, 0.850), (0.385, 0.745), (0.415, 0.690), (0.478, 0.690)]
    m.add('trim', soften(move(prism(yoke, -0.104, 0.104, RED), (BIKE, 0, 0)), 0.014, 1), 60)
    # The horn between the legs of the fork.
    m.add('trim', move(lathe([(0, -0.03), (0.046, -0.02), (0.048, 0.008), (0.036, 0.016), (0.034, 0.008), (0, 0.010)], 10, CHROME, axis=1), (BIKE, 0.490, 0.722)), 50)
    m.add('trim', move(lathe([(0, 0.0), (0.030, 0.0), (0.030, 0.013), (0, 0.013)], 8, WELL, axis=1), (BIKE, 0.490, 0.722)), 50)
    # The bars, their grips, levers and a round mirror.
    for side in (-1, 1):
        m.add('trim', pipe([(BIKE + side * 0.05, 0.36, 0.960), (BIKE + side * 0.17, 0.375, 1.000), (BIKE + side * 0.25, 0.310, 1.005), (BIKE + side * 0.36, 0.215, 0.990)], 0.012, CHROME, 6), 100)
        m.add('trim', pipe([(BIKE + side * 0.268, 0.294, 1.003), (BIKE + side * 0.375, 0.202, 0.988)], 0.020, IRON, 7), 100)
        m.add('trim', pipe([(BIKE + side * 0.20, 0.375, 0.990), (BIKE + side * 0.36, 0.270, 0.972)], 0.0065, CHROME, 4), 100)
    m.add('trim', pipe([(BIKE - 0.24, 0.318, 1.010), (BIKE - 0.30, 0.355, 1.130)], 0.0065, CHROME, 5), 100)
    m.add('trim', move(turn(lathe([(0, -0.008), (0.045, -0.006), (0.045, 0.010), (0, 0.016)], 10, CHROME, axis=1), 'Z', 14), (BIKE - 0.305, 0.352, 1.160)), 50)


def mudguards(m):
    """Deep ones: the front one flares out behind the wheel almost to the ground."""
    for (x, y, z, _), radius, start, end, half, steps in ((LEADING, 0.332, 42, 220, 0.072, 8), (DRIVING, 0.338, 60, 186, 0.078, 6)):
        m.add('trim', guard((x, y, z), radius, start, end, half, RED, 4 if m.far else steps, 0.055), 60)
    if m.far:
        return
    for side in (-1, 1):
        # Stays from the axle, and a fine line along the front one's edge.
        for angle in (60, 182):
            a = math.radians(angle)
            m.add('trim', pipe([(BIKE + side * 0.066, AXLE, 0.29), (BIKE + side * 0.072, AXLE + 0.312 * math.cos(a), 0.288 + 0.312 * math.sin(a))], 0.0085, RED, 5), 100)
        m.add('trim', pipe([(BIKE + side * 0.070, -AXLE, 0.29), (BIKE + side * 0.076, -0.93, 0.43)], 0.009, RED, 5), 100)


def engine(m):
    """The twin's cylinders in fins, the smooth egg-shaped case, the pipes and the long silencers."""
    case = [(0.150, 0.350, 0.05), (0.100, 0.450, 0.06), (-0.020, 0.490, 0.06), (-0.180, 0.445, 0.07), (-0.215, 0.360, 0.05), (-0.120, 0.285, 0.06), (0.080, 0.275, 0.06)]
    solid = move(prism(rounded(case, 1 if m.far else 3), -0.135, 0.135, ALLOY), (BIKE, 0, 0))
    m.add('trim', solid if m.far else soften(solid, 0.040, 2, sharper=60), 60)
    lean = -14
    if m.far:
        m.add('trim', turn(box((0.24, 0.17, 0.20), (BIKE, 0.09, 0.545), FINS), 'X', lean, (BIKE, 0.06, 0.45)))
        for side in (-1, 1):
            m.add('trim', bar((BIKE + side * 0.165, 0.20, 0.27), (BIKE + side * 0.165, -0.98, 0.33), 0.07, 0.07, CHROME), 180)
        return
    m.add('trim', turn(box((0.20, 0.13, 0.20), (BIKE, 0.075, 0.53), WELL), 'X', lean, (BIKE, 0.06, 0.45)))
    for k in range(6):
        grown = 0.012 if k < 5 else 0.0
        m.add('trim', turn(box((0.236 + grown, 0.165 + grown, 0.013), (BIKE, 0.078, 0.470 + k * 0.028), ALLOY if k == 5 else FINS), 'X', lean, (BIKE, 0.06, 0.45)), casts=k in (0, 5))
    for dx in (-0.065, 0, 0.065):
        m.add('trim', turn(box((0.012, 0.13, 0.030), (BIKE + dx, 0.078, 0.625), ALLOY), 'X', lean, (BIKE, 0.06, 0.45)))
    for side in (-1, 1):
        x = BIKE + side * 0.165
        m.add('trim', pipe([(BIKE + side * 0.075, 0.165, 0.500), (BIKE + side * 0.115, 0.232, 0.480), (x, 0.236, 0.365), (x, 0.170, 0.268), (x, 0.060, 0.240), (x, -0.330, 0.268)], 0.0195, CHROME, 8), 100)
        silencer = lathe([(0, -0.72), (0.012, -0.72), (0.030, -0.60), (0.042, -0.42), (0.042, -0.10), (0.022, 0.0), (0, 0.0)], 8, CHROME, axis=1)
        m.add('trim', move(turn(silencer, 'X', -5), (x, -0.27, 0.262)), 100)
        m.add('trim', pipe([(BIKE + side * 0.10, -0.120, 0.330), (BIKE + side * 0.250, -0.120, 0.330)], 0.014, IRON, 6), 100)
        m.add('trim', pipe([(BIKE + side * 0.10, -0.360, 0.375), (BIKE + side * 0.225, -0.360, 0.375)], 0.013, IRON, 6), 100)


def frame(m):
    """The pressed frame: a post down from the head, a cradle, and boxes that close it in under the saddle."""
    middle = [(-0.055, 0.700, 0.03), (-0.120, 0.590, 0.10), (-0.200, 0.480, 0.08), (-0.230, 0.330), (-0.420, 0.310, 0.05), (-0.560, 0.480, 0.05), (-0.580, 0.700)]
    solid = move(prism(rounded(middle, 1 if m.far else 2), -0.088, 0.088, RED), (BIKE, 0, 0))
    m.add('trim', solid if m.far else soften(solid, 0.020, 1), 50)
    chest = [(-0.250, 0.405, 0.05), (-0.235, 0.655, 0.05), (-0.455, 0.655, 0.05), (-0.485, 0.405, 0.05)]
    solid = move(prism(rounded(chest, 1 if m.far else 2), -0.135, 0.135, RED), (BIKE, 0, 0))
    m.add('trim', solid if m.far else soften(solid, 0.024, 1), 50)
    if m.far:
        return
    m.add('trim', bar((BIKE, 0.335, 0.855), (BIKE, 0.135, 0.300), 0.052, 0.060, RED, up=(1, 0, 0)), 180)
    m.add('trim', pipe([(BIKE, 0.330, 0.810), (BIKE, 0.180, 0.700), (BIKE, -0.100, 0.665)], 0.030, RED, 6), 100)
    for side in (-1, 1):
        x = BIKE + side * 0.075
        m.add('trim', pipe([(x, 0.160, 0.290), (x, -0.300, 0.250), (x, -0.400, 0.330)], 0.016, RED, 5), 100)
        # The arm of the back wheel, and the spring that stands on it.
        m.add('trim', pipe([(x, -0.300, 0.340), (x, -AXLE, 0.290)], 0.021, RED, 6), 100)
        m.add('trim', pipe([(BIKE + side * 0.112, -AXLE + 0.035, 0.330), (BIKE + side * 0.112, -0.545, 0.640)], 0.019, CHROME, 7), 100)
        m.add('trim', bar((BIKE + side * 0.112, -AXLE + 0.035, 0.345), (x, -AXLE + 0.035, 0.300), 0.03, 0.03, IRON), 180)
        m.add('trim', bar((BIKE + side * 0.112, -0.545, 0.640), (x, -0.545, 0.640), 0.03, 0.03, IRON), 180)
        # The lines on the lid of each box.
        for k in range(3):
            m.add('trim', box((0.003, 0.10, 0.005), (BIKE + side * 0.136, -0.360, 0.525 + k * 0.016), LINE), 180, casts=False)
    # The long saddle, which dips between the two who ride on it.
    pad = [(-0.030, 0.730, 0.03), (-0.040, 0.808, 0.04), (-0.180, 0.836, 0.06), (-0.330, 0.822, 0.06), (-0.430, 0.852, 0.05), (-0.620, 0.840, 0.05), (-0.630, 0.745, 0.03), (-0.460, 0.725, 0.05), (-0.340, 0.688, 0.06), (-0.150, 0.700, 0.05)]
    m.add('trim', soften(move(prism(rounded(pad, 3), -0.128, 0.128, SADDLE), (BIKE, 0, 0)), 0.034, 1, sharper=60), 100)
    m.add('trim', soften(box((0.075, 0.055, 0.070), (BIKE, -0.985, 0.520), RED), 0.012, 1))
    m.add('trim', box((0.150, 0.008, 0.085), (BIKE, -1.012, 0.425), IRON))
    m.add('trim', bar((BIKE, -1.000, 0.50), (BIKE, -1.010, 0.43), 0.03, 0.01, IRON), 180)


def motorcycle(m):
    tank(m)
    casing(m)
    mudguards(m)
    engine(m)
    frame(m)
    lens = lathe([(0, -0.02), (0.026, -0.02), (0.026, 0.008), (0, 0.018)], 6 if m.far else 8, RED_LAMP, axis=1)
    m.add('lamp.tail', move(turn(lens, 'Z', 180), (BIKE, -0.990 if m.far else -1.012, 0.522)))
    if m.far:
        m.add('trim', box((0.24, 0.58, 0.11), (BIKE, -0.33, 0.78), SADDLE))


# --- Those who ride ----------------------------------------------------------------------------------


def rider(far):
    """The rider upright behind the bars, in a brown jacket and a pale helmet with a dark band over it, round the place where he sits."""
    x = BIKE
    torso = bar((x, -0.255, 0.930), (x, -0.165, 1.315), 0.37, 0.215, COAT, up=(0, 1, 0))
    if far:
        solid = join(torso, ball(0.140, (x, -0.108, 1.522), HELMET, (0.95, 1.0, 1.05), 6, 4))
        join(solid, bar((x, -0.150, 1.300), (x, -0.120, 1.440), 0.12, 0.12, SKIN, up=(0, 1, 0)))
        for side in (-1, 1):
            join(solid, bar((x + side * 0.11, -0.22, 0.89), (x + side * 0.20, 0.06, 0.74), 0.14, 0.14, TROUSERS))
            join(solid, bar((x + side * 0.20, 0.03, 0.74), (x + side * 0.20, -0.12, 0.36), 0.11, 0.11, TROUSERS, up=(0, 1, 0)))
            join(solid, bar((x + side * 0.2, -0.16, 1.26), (x + side * 0.31, 0.24, 1.02), 0.09, 0.09, COAT))
        return move(solid, [-v for v in SEAT])
    solid = soften(torso, 0.070, 1)
    join(solid, soften(box((0.32, 0.27, 0.17), (x, -0.245, 0.905), TROUSERS), 0.055, 1))
    join(solid, stack([(0, 0), (0.060, 0), (0.055, 0.09), (0, 0.09)], 8, SKIN, (x, -0.130, 1.305)))
    join(solid, stack([(0, 0), (0.092, 0), (0.078, 0.045), (0, 0.045)], 8, COAT, (x, -0.138, 1.298)))
    join(solid, ball(0.102, (x, -0.100, 1.465), SKIN, (0.93, 1.02, 1.10), 8, 4))
    # The helmet comes down over his ears, with goggles pushed up on it.
    shell = lathe([(0, 0.142), (0.066, 0.127), (0.112, 0.080), (0.130, 0.015), (0.128, -0.040), (0, -0.040)], 12, HELMET, axis=2)
    join(solid, move(shell, (x, -0.110, 1.525)))
    for side in (-1, 1):
        join(solid, soften(box((0.030, 0.125, 0.110), (x + side * 0.108, -0.135, 1.450), HELMET), 0.012, 1))
        join(solid, box((0.014, 0.025, 0.09), (x + side * 0.095, -0.072, 1.410), STRAP))
    for dx in (-0.021, 0.021):
        line = [Vector((x + dx, -0.110 + 0.1345 * math.cos(a), 1.523 + 0.1445 * math.sin(a))) for a in [math.radians(20 + 35 * k) for k in range(5)]]
        join(solid, pipe(line, 0.0075, STRAP, 4))
    join(solid, stack([(0, 0), (0.133, 0), (0.133, 0.020), (0, 0.020)], 12, STRAP, (x, -0.110, 1.542)))
    join(solid, soften(box((0.150, 0.045, 0.052), (x, 0.022, 1.552), '#c96a34'), 0.014, 1))
    for side in (-1, 1):
        join(solid, box((0.056, 0.012, 0.034), (x + side * 0.036, 0.042, 1.552), '#dfe4e0'))
        arm = [(x + side * 0.180, -0.165, 1.250), (x + side * 0.300, -0.020, 1.085), (x + side * 0.318, 0.215, 1.025)]
        join(solid, pipe(arm, 0.054, COAT, 6))
        join(solid, ball(0.045, (x + side * 0.318, 0.245, 1.005), GLOVE, (1, 1.15, 0.9), 7, 4))
        leg = [(x + side * 0.095, -0.215, 0.885), (x + side * 0.195, 0.085, 0.775), (x + side * 0.195, -0.130, 0.400)]
        join(solid, pipe(leg, 0.068, TROUSERS, 6))
        join(solid, soften(box((0.092, 0.250, 0.085), (x + side * 0.200, -0.095, 0.378), BOOT), 0.028, 1))
    return move(solid, [-v for v in SEAT])


def dog(far):
    """The dog sitting up in the sidecar with a scarf round its neck, round the place where it sits."""
    x, y, z = PLACE
    chest = turn(box((0.25, 0.24, 0.42), (x, y - 0.02, z + 0.06), DOG), 'X', -8, (x, y - 0.02, z - 0.08))
    head = ball(0.105, (x, y + 0.07, z + 0.35), DOG, (1, 1.12, 0.95), 6 if far else 8, 3 if far else 5)
    if far:
        return move(join(chest, head), [-v for v in PLACE])
    solid = join(soften(chest, 0.07, 1), head)
    join(solid, ball(0.062, (x, y + 0.20, z + 0.315), MUZZLE, (0.95, 1.5, 0.85), 8, 4))
    join(solid, ball(0.024, (x, y + 0.29, z + 0.33), BOOT, (1, 1, 1), 6, 3))
    join(solid, stack([(0, 0), (0.115, 0), (0.125, 0.027), (0.115, 0.055), (0, 0.055)], 8, SCARF, (x, y + 0.025, z + 0.21)))
    for side in (-1, 1):
        ear = soften(box((0.03, 0.1, 0.15), (x + side * 0.108, y + 0.05, z + 0.325), EAR), 0.012, 1)
        join(solid, turn(ear, 'Y', side * 12, (x + side * 0.1, y + 0.05, z + 0.40)))
        join(solid, ball(0.015, (x + side * 0.048, y + 0.162, z + 0.388), BOOT, (1, 1, 1), 6, 3))
    return move(solid, [-v for v in PLACE])


# --- The sidecar -------------------------------------------------------------------------------------
WIDE = curve((0.925, 0.085), (0.900, 0.132), (0.800, 0.182), (0.600, 0.213), (0.300, 0.245), (0.0, 0.268), (-0.35, 0.285), (-0.65, 0.262), (-0.80, 0.205), (-0.87, 0.120))
FLOOR = curve((0.925, 0.375), (0.900, 0.332), (0.800, 0.290), (0.600, 0.268), (0.300, 0.258), (-0.40, 0.255), (-0.65, 0.270), (-0.80, 0.310), (-0.87, 0.370))
DECK = curve((0.925, 0.480), (0.900, 0.522), (0.830, 0.545), (0.60, 0.560), (0.30, 0.578), (-0.20, 0.595), (-0.55, 0.605), (-0.72, 0.590), (-0.82, 0.545), (-0.87, 0.480))
BAND = 0.425
SHELL = (0.925, 0.900, 0.800, 0.600, 0.300, -0.02, -0.35, -0.62, -0.80, -0.87)
# The hump over the legs: half its width and its height at each place along.
HUMP = [(0.842, 0.080, 0.562), (0.795, 0.142, 0.604), (0.700, 0.182, 0.655), (0.520, 0.215, 0.715), (0.340, 0.236, 0.760), (0.180, 0.246, 0.790)]
# The mudguard: along, half its width, its foot, the band's height and its top.
TEAR = [(0.012, 0.062, 0.285, 0.540), (-0.035, 0.092, 0.280, 0.612), (-0.190, 0.130, 0.280, 0.690), (-0.420, 0.146, 0.285, 0.722), (-0.650, 0.122, 0.300, 0.680), (-0.830, 0.078, 0.330, 0.575), (-0.905, 0.040, 0.370, 0.500)]
HOLE = [(-0.205, -0.42, 0.06), (0.205, -0.42, 0.06), (0.212, 0.182, 0.02), (-0.212, 0.182, 0.02)]


def shell_ring(y):
    wide, low, high = WIDE(y), FLOOR(y), DECK(y)
    tall = high - low
    ring = [(0, 0), (0.62, 0.0), (0.92, 0.15), (1.0, 0.46), (0.985, 0.72), (0.86, 0.93), (0.50, 0.995), (0, 1.0)]
    return [(x * wide, y, low + z * tall) for x, z in ring]


def hump_ring(row):
    y, half, high = row
    low = DECK(y) - 0.045
    tall = high - low
    ring = [(0, 0), (0.97, 0.0), (1.0, 0.22), (0.945, 0.50), (0.76, 0.79), (0.42, 0.955), (0, 1.0)]
    return [(x * half, y, low + z * tall) for x, z in ring]


def tear_ring(row):
    y, half, low, high = row
    # A narrower crest rises from the shoulder.
    shoulder = BAND + 0.045 + (high - BAND) * 0.30
    ring = [(0, low), (half * 0.90, low), (half * 0.96, low + 0.01), (half, BAND), (half * 0.965, (BAND + shoulder) / 2 + 0.01), (half * 0.76, shoulder + (high - shoulder) * 0.30), (half * 0.50, high - (high - shoulder) * 0.18), (0, high)]
    return [(x, y, z) for x, z in ring]


def band(skin, x, ys, nose, ways, proud=0.010):
    """A bright ridge along both sides of a skin whose middle is at `x`, from the first of `ys` round the front to
    the same place on the other side: round the front it is found along `ways` (degrees from straight ahead) out of the place `nose`."""

    def hit(y, way):
        return skin.tree.ray_cast(Vector((x, y, BAND)), way)[0]

    path = [hit(y, Vector((1, 0, 0))) for y in ys] + [hit(nose, Vector((math.sin(math.radians(a)), math.cos(math.radians(a)), 0))) for a in ways]
    path += [hit(nose, Vector((-math.sin(math.radians(a)), math.cos(math.radians(a)), 0))) for a in reversed(ways)] + [hit(y, Vector((-1, 0, 0))) for y in reversed(ys)]
    rings = []
    for i, at in enumerate(path):
        along = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
        out = Vector((along.y, -along.x, 0))
        rings.append([at - out * 0.012 + Vector((0, 0, 0.013)), at + out * proud + Vector((0, 0, 0.006)), at + out * proud - Vector((0, 0, 0.006)), at - out * 0.012 - Vector((0, 0, 0.013))])
    return sweep(rings, CHROME)


def car(m):
    far = m.far
    body = smooth_skin([shell_ring(y) for y in (SHELL[1::2] if far else SHELL)], RED, far, x=CAR, ends=(0.1, 0.1))
    hump = smooth_skin([hump_ring(row) for row in (HUMP[::2] + HUMP[-1:] if far else HUMP)], RED, far, x=CAR, ends=(0.6, 1.0))
    tear = smooth_skin([tear_ring(row) for row in (TEAR[::2] if far else TEAR)], RED, far, x=POD, ends=(0.2, 0.2), along={2: 0.8})
    m.skins += [hump, body, tear]
    if far:
        body.print([(CAR + x, y) for x, y, *_ in HOLE], 'top', WELL, both=False)
    else:
        cut(body.solid, prism([(CAR + x, y) for x, y in rounded(HOLE, 3)], 0.33, 1.0, WELL, ABOVE))
        # The hump is open behind, over the passenger's feet.
        paint(hump.solid, WELL, lambda at: at.y < 0.1802)
        paint(tear.solid, WELL, lambda at: at.z < 0.2875 and at.y > -0.7)
    for skin in (body, hump, tear):
        m.add('trim', tidy_flat(skin.solid, 14 if far else 6), 80 if far else 50)
    # The tubes that carry it, across to the motorcycle and out to its wheel.
    for y in (0.20, -0.42):
        m.add('trim', pipe([(BIKE + 0.05, y, 0.275), (CAR - 0.22, y, 0.215), (POD - 0.04, y - 0.10 if y > 0 else y, 0.215)][: 2 if far and y > 0 else 3], 0.022, RED, 4 if far else 6), 100)
    if far:
        m.add('trim', band(body, CAR, (-0.62, -0.02, 0.60), 0.72, (36, 8), 0.024), 100, casts=False)
        back = box((0.40, 0.07, 0.30), (CAR, -0.455, 0.665), SADDLE)
        m.add('trim', turn(back, 'X', 12, (CAR, -0.455, 0.56)))
        return

    m.add('trim', pipe([(POD - 0.03, 0.10, 0.215), (POD - 0.03, -0.10, 0.225), (POD - 0.03, -0.42, 0.288)], 0.024, RED, 6), 100)
    m.add('trim', pipe([(CAR - 0.14, 0.32, 0.215), (CAR - 0.14, -0.55, 0.215)], 0.020, RED, 5), 100)
    m.add('trim', pipe([(CAR + 0.14, 0.32, 0.215), (CAR + 0.14, -0.55, 0.215)], 0.020, RED, 5), 100)
    for y in (0.15, -0.40):
        for x in (-0.14, 0.14):
            m.add('trim', box((0.04, 0.05, 0.07), (CAR + x, y, 0.245), IRON), 180)
    # Two stays up to the motorcycle's frame.
    m.add('trim', pipe([(BIKE + 0.03, 0.225, 0.560), (CAR - 0.20, 0.250, 0.290)], 0.014, RED, 5), 100)
    m.add('trim', pipe([(BIKE + 0.11, -0.420, 0.560), (CAR - 0.24, -0.420, 0.330)], 0.014, RED, 5), 100)

    # The bright bands, the plate on its nose and the small lamp and the glass on the mudguard's front.
    m.add('trim', band(body, CAR, (-0.80, -0.60, -0.30, 0.05, 0.40, 0.66), 0.72, (62, 40, 19, 10)), 60, casts=False)
    m.add('trim', band(tear, POD, (-0.89, -0.80, -0.60, -0.42, -0.20), -0.12, (70, 48, 34, 20)), 60, casts=False)
    plate = lathe([(0, -0.02), (0.078, -0.02), (0.078, 0.008), (0.060, 0.013), (0.056, 0.009), (0, 0.012)], 16, CHROME, axis=1)
    for vert in plate.verts:
        vert.co.z *= 0.58
    paint(plate, '#6d7476', lambda at: at.y > 0.0095 and (at.x**2 + (at.z / 0.58) ** 2) < 0.054**2)
    m.add('trim', move(plate, (CAR, 0.929, BAND)), 50)
    m.add('trim', move(lathe([(0, -0.03), (0.030, -0.03), (0.030, 0.006), (0, 0.006)], 10, CHROME, axis=1), (POD, 0.004, 0.492)), 50)
    m.add('trim', move(lathe([(0, 0.0), (0.024, 0.0), (0.022, 0.014), (0, 0.022)], 8, '#efe3b8', axis=1), (POD, 0.004, 0.492)), 70)
    m.add('trim', prism(rounded([(POD - 0.034, 0.295), (POD + 0.034, 0.295), (POD + 0.024, 0.372, 0.03), (POD - 0.024, 0.372, 0.03)], 2), -0.02, 0.019, ALLOY, FRONT, (0, 0, 0)))
    lens = lathe([(0, -0.03), (0.026, -0.03), (0.026, 0.010), (0, 0.020)], 8, RED_LAMP, axis=1)
    m.add('lamp.tail', move(turn(lens, 'Z', 180), (POD, -0.905, 0.462)))

    # The screen: one tall sheet bent round the hump, with a dark strip at its foot and three bright brackets.
    columns = []
    for k in range(7):
        s = -1 + k / 3
        x = 0.238 * math.sin(math.radians(80 * s)) / math.sin(math.radians(80))
        back = 0.055 * (1 - math.cos(math.radians(80 * s)))
        arch = math.sqrt(max(0.0, 1 - (x / 0.252) ** 2))
        foot = 0.585 + 0.212 * arch**0.8
        top = 0.985 + 0.150 * arch
        lean = lambda z: 0.205 - 0.235 * (z - 0.62)  # noqa: E731
        columns.append([Vector((CAR + x, lean(z) - back, z)) for z in (foot, (foot + top) / 2, top)])
    rings = [[*column, *[p - Vector((0, 0.007, 0)) for p in reversed(column)]] for column in columns]
    m.add('glass', sweep(rings, SCREEN), 70)
    m.add('trim', pipe([column[0] + Vector((0, 0.002, 0.002)) for column in columns], 0.012, SADDLE, 5), 100)
    m.add('trim', pipe([column[2] for column in columns], 0.004, CHROME, 4), 100)
    for column in (columns[0], columns[-1]):
        m.add('trim', bar(column[0] + Vector((0, 0.115, -0.006)), column[0] + Vector((0, -0.005, 0.004)), 0.026, 0.014, CHROME), 180)
        m.add('trim', bar(column[0] + Vector((0, 0.0, 0.0)), column[1] + Vector((0, 0.0, 0.02)), 0.014, 0.022, CHROME, up=(1, 0, 0)), 180)
    m.add('trim', bar((CAR, 0.275, 0.783), (CAR, 0.195, 0.812), 0.034, 0.014, CHROME), 180)
    m.add('trim', bar((CAR, 0.200, 0.800), (CAR, 0.150, 0.880), 0.030, 0.012, CHROME), 180)

    # The seat, its rounded back leaning, and the hoop that stands behind it.
    back = prism(rounded([(-0.205, -0.20), (0.205, -0.20), (0.218, 0.06, 0.06), (0.150, 0.215, 0.12), (-0.150, 0.215, 0.12), (-0.218, 0.06, 0.06)], 3), -0.035, 0.035, SADDLE, FRONT)
    m.add('trim', move(turn(soften(back, 0.022, 1, sharper=60), 'X', 14), (CAR, -0.440, 0.600)), 100)
    m.add('trim', soften(box((0.38, 0.34, 0.10), (CAR, -0.225, 0.400), SADDLE), 0.03, 1))
    hoop = [(CAR + 0.215 * math.cos(a), -0.625, 0.945 + 0.215 * math.sin(a)) for a in [math.radians(-28 + 21.45 * k) for k in range(12)]]
    hoop = [(CAR + 0.200, -0.600, 0.575), *hoop, (CAR - 0.200, -0.600, 0.575)]
    m.add('trim', pipe(hoop, 0.0095, CHROME, 5), 100)


def build(m):
    motorcycle(m)
    car(m)
    # The riders stand as parts of their own, so a machine left parked can be shown without them.
    m.stand('rider', rider(m.far), SEAT, 62)
    m.stand('passenger', dog(m.far), PLACE, 62)
    for part, (x, y, radius, width) in (('wheel.fl', LEADING), ('wheel.rl', DRIVING), ('wheel.rr', THIRD)):
        # Shaded round, so that the spokes look like wire and not like strips.
        m.stand(part, drummed_wheel(radius, width, RIM, CHROME, ALLOY, plain=m.far), (x, y, radius), 95)

    # It is too small to carry a plate of the size the others wear.
    m.point('lamp.beam', (BIKE, 0.545, 0.890))
    m.point('seat', SEAT)


make('traffic', build, __file__, paintable=False)
