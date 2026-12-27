# The formula racing car: a single-seater of the middle 2000s, with grooved tyres out in the open, a long nose
# drooping over a front wing with a dip in its middle, a narrow intake standing behind the driver's helmet,
# pods undercut at their feet and drawn in to the back, white boards ahead of them and a wing on
# two plates behind. Blender -b --factory-startup -P models/formula.py
import math
import os
import sys

from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import painted  # noqa: E402
from kit.vehicle.cars import riding_lamp, steering_wheel  # noqa: E402
from kit.vehicle.odd import ball, blade, stand_wheels  # noqa: E402
from kit.vehicle.singles import grooved_wheel, leaning, sheet, smooth_skin  # noqa: E402
from kit.vehicle.skin import curve, tidy_flat, whole  # noqa: E402

PAINT = '#ffffff'
PLAIN = '#f1f0ea'
CARBON, LINING, INLET = '#2c3034', '#23272b', '#121416'
METAL, SPOKE, NUT = '#b9bec0', '#9aa1a5', '#c9cdc6'
CREAM = '#efe8d6'

# The wheels: where the axles are, and each pair's distance out, radius and width.
FRONT_AXLE, REAR_AXLE = 1.525, -1.525
STEERED = dict(x=0.735, radius=0.332, width=0.325)
DRIVEN = dict(x=0.7025, radius=0.334, width=0.38)
RIM = 0.20

# --- The tub with the nose, as curves along it ---------------------------------------------------
TOP = curve((2.428, 0.222), (2.40, 0.262), (2.34, 0.318), (2.27, 0.362), (2.07, 0.430), (1.88, 0.482), (1.69, 0.515), (1.44, 0.537), (1.0, 0.548), (0.55, 0.553), (0.36, 0.560), (0.12, 0.605), (-0.08, 0.690), (-0.25, 0.700))
FOOT = curve((2.428, 0.182), (2.40, 0.170), (2.34, 0.174), (2.17, 0.208), (1.92, 0.232), (1.6, 0.225), (1.2, 0.190), (0.7, 0.140), (0.3, 0.120), (-0.25, 0.120))
HALF = curve((2.428, 0.066), (2.40, 0.103), (2.34, 0.122), (2.2, 0.135), (1.92, 0.152), (1.64, 0.163), (1.2, 0.182), (0.8, 0.203), (0.4, 0.232), (-0.25, 0.262))
TUB = (2.428, 2.40, 2.33, 2.18, 1.92, 1.5, 1.05, 0.65, 0.36, 0.12, -0.08, -0.28)


def tub_ring(y):
    foot, top, half = FOOT(y), TOP(y), HALF(y)
    tall = top - foot
    ring = [(0, 0), (0.70, 0.0), (0.97, 0.10), (1.0, 0.36), (0.965, 0.72), (0.86, 0.93), (0.52, 0.985), (0, 1.0)]
    oval = [(0, 0), (0.52, 0.04), (0.88, 0.18), (1.0, 0.42), (0.95, 0.68), (0.74, 0.88), (0.40, 0.975), (0, 1.0)]
    much = step(1.7, 2.35, y)
    return [((x + (ox - x) * much) * half, y, foot + (z + (oz - z) * much) * tall) for (x, z), (ox, oz) in zip(ring, oval)]


# --- The pods, both in one skin that runs through under the tub and the cover -----------------------
WIDE = curve((0.33, 0.672), (0.22, 0.690), (0.0, 0.692), (-0.25, 0.680), (-0.5, 0.632), (-0.8, 0.520), (-1.1, 0.375), (-1.4, 0.235), (-1.6, 0.17))
ROOF = curve((0.33, 0.572), (0.22, 0.585), (-0.05, 0.580), (-0.3, 0.545), (-0.6, 0.485), (-0.9, 0.430), (-1.2, 0.395), (-1.6, 0.36))
BASE = curve((0.33, 0.115), (0.0, 0.108), (-1.0, 0.108), (-1.6, 0.16))
UNDER = curve((0.33, 0.74), (0.0, 0.80), (-0.4, 0.93), (-0.8, 0.96), (-1.6, 0.95))
POD = (0.33, 0.22, -0.05, -0.32, -0.6, -0.9, -1.2, -1.6)


def pod_ring(y):
    wide, roof, base, under = WIDE(y), ROOF(y), BASE(y), UNDER(y)
    tall = roof - base
    ring = [(0, 0), (under - 0.08, 0.0), (under, 0.06), (0.5 + under / 2 - 0.02, 0.24), (0.985, 0.56), (1.0, 0.78), (0.965, 0.91), (0.86, 0.985), (0.45, 1.0), (0, 0.99)]
    return [(x * wide, y, base + z * tall) for x, z in ring]


# --- The cover over the engine: the intake, its neck and the ridge that falls away behind it ---------
RIDGE = curve((-0.245, 0.930), (-0.32, 0.941), (-0.42, 0.922), (-0.57, 0.874), (-0.83, 0.770), (-1.09, 0.655), (-1.30, 0.590), (-1.54, 0.512), (-1.68, 0.478))
COVER = [
    # y, then half widths at the foot, the shoulder, the neck, the head's belly and near the top.
    (-0.245, 0.150, 0.125, 0.078, 0.082, 0.058),
    (-0.33, 0.185, 0.135, 0.082, 0.086, 0.060),
    (-0.48, 0.235, 0.140, 0.082, 0.066, 0.042),
    (-0.72, 0.270, 0.135, 0.062, 0.040, 0.026),
    (-1.0, 0.240, 0.110, 0.042, 0.027, 0.018),
    (-1.3, 0.170, 0.075, 0.028, 0.019, 0.013),
    (-1.68, 0.090, 0.040, 0.018, 0.013, 0.010),
]


def cover_ring(row):
    y, foot, shoulder, neck, belly, top = row
    high = RIDGE(y)
    low = 0.44 - 0.10 * step(0.5, 1.6, -y)
    tall = high - low
    ring = [(0, 0), (foot * 0.95, 0), (foot, 0.06), (shoulder, 0.30), (neck, 0.52), (belly, 0.74), (belly * 0.96, 0.88), (top, 0.975), (0, 1.0)]
    return [(x, y, low + z * tall) for x, z in ring]


COCKPIT = [(0.165, -0.20), (0.185, 0.02), (0.180, 0.24), (0.140, 0.44), (0.055, 0.52)]


def skins(m):
    far = m.far
    tub = smooth_skin([tub_ring(y) for y in (TUB[::2] if far else TUB)], PAINT, far, along={2: 0.35, 5: 0.2}, ends=(0.0, 1.0))
    pod = smooth_skin([pod_ring(y) for y in (POD[::2] + POD[-1:] if far else POD)], PAINT, far, along={2: 0.5, 6: 0.15}, ends=(0.75, 0.9))
    cover = smooth_skin([cover_ring(row) for row in (COVER[::2] if far else COVER)], PAINT, far, along={2: 0.4}, ends=(0.8, 0.8))
    m.skins += [cover, pod, tub]
    return tub, pod, cover


def openings(m, tub, pod, cover):
    """The mouths of the pods and of the intake, and the hole the driver sits in."""
    mouth = [(0.355, 0.455, 0.03), (0.605, 0.462, 0.05), (0.585, 0.330, 0.06), (0.535, 0.245, 0.06), (0.375, 0.225, 0.04)]
    intake = whole([(0, 0.752), (0.046, 0.762), (0.063, 0.820), (0.052, 0.885), (0.024, 0.912), (0, 0.916)])
    if m.far:
        pod.print([p[:2] for p in mouth], 'front', INLET)
        cover.print(intake, 'front', INLET, both=False)
        tub.print(whole([(0, -0.2), *COCKPIT, (0, 0.52)]), 'top', LINING, both=False, facing=0.2)
        return
    pod.sink(pod.region(mouth, 'front', facing=0.1), 0.16, INLET, LINING)
    cover.sink(cover.region(intake, 'front', both=False, facing=0.05), 0.10, INLET, LINING)
    hole = [(-x, y) for x, y in COCKPIT] + [(x, y) for x, y in reversed(COCKPIT)]
    for solid in (tub.solid, pod.solid):
        cut(solid, prism(hole, 0.20, 1.2, LINING, ABOVE))


def livery(m, tub, pod, cover):
    """The white parts of the paint, which stay white whatever the driver's colour: the flanks of the cover."""
    flag = [(-0.415, 0.575), (-0.405, 0.918), (-0.57, 0.868), (-0.83, 0.764), (-1.09, 0.650), (-1.19, 0.618), (-1.19, 0.552)]
    if m.far:
        painted(m, cover, cover.region(flag, 'side', facing=0.05), 0.012, PLAIN, 'trim')
        return
    painted(m, cover, cover.region(flag, 'side', facing=0.02), 0.004, PLAIN, 'trim', flat=3)


def boards(m):
    """The white boards between the front wheels and the pods, with a line of the paint along the foot."""
    lift = 0.03
    outline = [(0.355, 0.062 + lift), (0.355, 0.150), (0.70, 0.375, 0.05), (0.86, 0.398), (1.07, 0.402, 0.04), (1.125, 0.375, 0.03), (1.13, 0.215), (1.17, 0.205), (1.18, 0.125 + lift * 0.5)]
    out = curve((0.36, 0.695), (0.55, 0.560), (0.75, 0.430), (0.95, 0.330), (1.18, 0.255))
    bends = () if m.far else (0.50, 0.65, 0.80, 0.97)
    m.add('trim', mirrored(leaning(rounded(outline, 1 if m.far else 3), out, 0.014, PLAIN, bends)))
    if m.far:
        return
    line = [(0.36, 0.115), (0.36, 0.150), (1.155, 0.200), (1.160, 0.168)]
    m.add('painted', mirrored(leaning(line, lambda y: out(y) + 0.013, 0.006, PAINT, bends)), casts=False)
    # What holds each board: a shelf from its foot in to the tub, and a stay at the top.
    for y, z in ((0.55, 0.115), (1.06, 0.170)):
        m.add('trim', mirrored(bar((0.10, y - 0.04, z + 0.02), (out(y) + 0.005, y, z), 0.13, 0.012, CARBON)))
    # The small white vanes hung under the nose.
    m.add('trim', mirrored(leaning(rounded([(1.50, 0.26), (1.72, 0.255), (1.70, 0.13, 0.05), (1.50, 0.115, 0.04), (1.36, 0.14)], 2), lambda y: 0.115, 0.010, PLAIN)))


def floor(m):
    """The flat dark floor out to the edges of the pods, the plank ahead of it and the diffuser."""
    edge = [(0.13, 1.02, 0.05), (0.20, 0.42), (0.68, 0.36, 0.03), (0.705, 0.28), (0.705, -1.08, 0.06), (0.50, -1.17, 0.05), (0.485, -1.45)]
    outline = rounded(edge + [(-x, y, *r) for x, y, *r in reversed(edge)], 1 if m.far else 2)
    m.add('trim', prism(outline, 0.092, 0.112, CARBON, ABOVE))
    m.add('trim', prism([(-1.44, 0.092), (-1.80, 0.17), (-1.98, 0.265), (-1.98, 0.280), (-1.78, 0.19), (-1.44, 0.112)], -0.485, 0.485, CARBON))
    if m.far:
        return
    for x in (0.10, 0.30, 0.474):
        m.add('trim', mirrored(prism([(-1.47, 0.10), (-1.80, 0.100), (-1.975, 0.125), (-1.975, 0.268), (-1.80, 0.175)], x, x + 0.010, LINING)))


# --- The front wing: across it from the middle to the tip -------------------------------------------
LEAD = curve((0, (2.415, 0.130)), (0.23, (2.395, 0.128)), (0.41, (2.335, 0.108)), (0.56, (2.245, 0.100)), (0.700, (2.215, 0.100)))
SLOT = curve((0, (2.275, 0.165)), (0.12, (2.265, 0.165)), (0.27, (2.180, 0.158)), (0.48, (2.120, 0.158)), (0.700, (2.090, 0.158)))
TRAIL = curve((0.10, (1.99, 0.160)), (0.17, (1.965, 0.163)), (0.26, (1.950, 0.178)), (0.355, (1.945, 0.248)), (0.47, (1.940, 0.300)), (0.60, (1.940, 0.292)), (0.700, (1.940, 0.285)))


def front_wing(m):
    spans = (0, 0.40, 0.700) if m.far else (0, 0.14, 0.26, 0.34, 0.42, 0.56, 0.700)
    whole_span = [-x for x in reversed(spans[1:])] + list(spans)
    m.add('trim', blade([(x, *LEAD(abs(x)), *SLOT(abs(x)), 0.022) for x in whole_span], PLAIN))
    spans = (0.10, 0.45, 0.700) if m.far else (0.10, 0.18, 0.255, 0.32, 0.385, 0.46, 0.58, 0.700)
    rows = []
    for x in spans:
        (y0, z0), (y1, z1) = SLOT(x), TRAIL(x)
        y0, z0 = y0 + 0.012, z0 + 0.016
        rows.append([(x, y0, z0), (x, (y0 + y1) / 2, z0 + (z1 - z0) * 0.36), (x, y1, z1)])
    m.add('trim', mirrored(sheet(rows, 0.012, PLAIN)))
    # The end plates, with a foot turned out along each and a small fin on top at the back.
    side = [(2.375, 0.085), (2.375, 0.262, 0.02), (2.10, 0.262, 0.02), (2.06, 0.318, 0.02), (1.875, 0.330, 0.02), (1.875, 0.085)]
    m.add('painted', mirrored(prism(rounded(side, 1 if m.far else 2), 0.692, 0.708, PAINT)))
    if m.far:
        return
    m.add('painted', mirrored(sheet([[(0.700, 2.38, 0.150), (0.700, 1.88, 0.100)], [(0.752, 2.38, 0.096), (0.745, 1.90, 0.088)]], 0.010, PAINT)))
    m.add('painted', mirrored(sheet([[(0.700, 2.24, 0.258), (0.700, 1.90, 0.325)], [(0.622, 2.09, 0.312), (0.622, 1.885, 0.356)]], 0.010, PAINT)))
    # The line of the paint along the front edge, and the two plates that hang it from the nose.
    for x0, x1 in zip(whole_span, whole_span[1:]):
        a, b = (Vector((x, LEAD(abs(x))[0] + 0.001, LEAD(abs(x))[1] - 0.004)) for x in (x0, x1))
        m.add('painted', bar(a, b, 0.012, 0.012, PAINT), casts=False)
    hang = [(2.345, 0.140), (2.330, 0.235), (2.10, 0.260), (2.13, 0.165)]
    m.add('painted', mirrored(prism(hang, 0.086, 0.100, PAINT)))


def rear_wing(m):
    """Two white planes and their flap between plates that are the paint's outside and dark within."""
    half = 0.485
    m.add('trim', blade([(x, -1.735, 0.640, -1.965, 0.690, 0.026) for x in (-half, half)], PLAIN))
    m.add('trim', blade([(x, -1.950, 0.705, -2.150, 0.805, 0.022) for x in (-half, half)], PLAIN))
    plate = [(-1.700, 0.795, 0.03), (-1.700, 0.560), (-1.760, 0.330), (-2.165, 0.330), (-2.165, 0.815)]
    corners = rounded(plate, 1 if m.far else 2)
    m.add('painted', mirrored(prism(corners, half + 0.003, half + 0.012, PAINT)))
    m.add('trim', mirrored(prism(corners, half - 0.007, half + 0.0025, CARBON)))
    if m.far:
        return
    m.add('painted', bar((-half, -1.733, 0.632), (half, -1.733, 0.632), 0.014, 0.014, PAINT), casts=False)
    m.add('trim', blade([(x, -1.870, 0.355, -2.080, 0.385, 0.024) for x in (-half, half)], CARBON))
    # The white head of each plate.
    m.add('trim', mirrored(prism([(-1.712, 0.725), (-2.160, 0.725), (-2.160, 0.808), (-1.725, 0.795)], half + 0.006, half + 0.0155, PLAIN)), casts=False)


def tail(m):
    """The gearbox behind the cover, the lamp on its end and what holds the back wheels."""
    box_ = [(-1.50, 0.42), (-1.70, 0.44), (-2.02, 0.405), (-2.13, 0.385), (-2.13, 0.290), (-1.85, 0.235), (-1.50, 0.16)]
    case = prism(box_, -0.085, 0.085, CARBON)
    m.add('trim', case if m.far else soften(case, 0.02, 1))
    riding_lamp(m, 'lamp.tail', (0, -2.128, 0.337), 0.034, -1, CARBON, RED, 0.02, sides=10, both=False)
    riding_lamp(m, 'lamp.reverse', (0.056, -2.128, 0.337), 0.016, -1, CARBON, WHITE, 0.018, sides=6, both=False)


def flicks(m, pod):
    """What stands on the pods: the ramps that sweep up ahead of the back wheels, the small wings on their
    posts, the dark pipes and the mirrors."""
    rows = []
    for y, z, inner, outer in (
        (-0.50, 0.318, 0.615, 0.665),
        (-0.70, 0.318, 0.545, 0.700),
        (-0.88, 0.345, 0.455, 0.705),
        (-1.00, 0.402, 0.395, 0.705),
        (-1.09, 0.480, 0.370, 0.700),
        (-1.16, 0.560, 0.365, 0.640),
        (-1.26, 0.612, 0.365, 0.500),
        (-1.40, 0.620, 0.375, 0.440),
    ):
        rows.append([(inner, y, z), (outer, y, z - 0.006)])
    if m.far:
        rows = rows[1::2]
    m.add('painted', mirrored(sheet(rows, 0.014, PAINT)), 50)
    if m.far:
        return
    # The wall from the ramp down to the floor's edge beside the gearbox, which closes its inner side.
    m.add('painted', mirrored(sheet([[(0.380, -1.02, 0.41), (0.372, -1.20, 0.585), (0.385, -1.38, 0.610)], [(0.335, -1.02, 0.36), (0.300, -1.20, 0.36), (0.270, -1.38, 0.35)]], 0.014, PAINT)), 50)
    post = [(-0.560, 0.44), (-0.590, 0.605), (-0.700, 0.605), (-0.655, 0.44)]
    m.add('painted', mirrored(prism(post, 0.500, 0.514, PAINT)))
    m.add('painted', mirrored(sheet([[(0.500, -0.585, 0.608), (0.500, -0.720, 0.604)], [(0.698, -0.580, 0.618), (0.698, -0.770, 0.610)]], 0.012, PAINT)))
    m.add('painted', mirrored(prism(rounded([(-0.578, 0.612), (-0.592, 0.530, 0.02), (-0.780, 0.520, 0.02), (-0.775, 0.612)], 2), 0.686, 0.698, PAINT)))
    # Behind the posts two dark horns let the heat out.
    for y, x, high in ((-0.80, 0.355, 0.575), (-0.94, 0.315, 0.545)):
        horn = sweep(
            [
                [Vector((x + r * math.cos(a), y - back + r * 1.2 * math.sin(a), z)) for a in [math.pi * k / 4 for k in range(8)]]
                for r, back, z in ((0.062, 0, 0.40), (0.050, 0.03, 0.48), (0.022, 0.075, high))
            ],
            CARBON,
        )
        m.add('trim', mirrored(horn), 60)
    # The mirrors stand on the front edge of the pods.
    shell_ = soften(box((0.150, 0.095, 0.060), (0.475, 0.315, 0.618), PAINT), 0.022, 2)
    m.add('painted', mirrored(shell_), 60)
    m.add('trim', mirrored(box((0.118, 0.006, 0.040), (0.475, 0.267, 0.618), '#b8c4c8')))
    m.add('painted', mirrored(bar((0.455, 0.305, 0.555), (0.460, 0.315, 0.620), 0.045, 0.020, PAINT)))


def suspension(m, axle, wheel, root, high, low, legs):
    """Flat dark arms, a rod aslant between them, and the brake's duct inside each wheel."""
    if m.far:
        return
    hub, z = wheel['x'] - wheel['width'] / 2 + 0.03, wheel['radius']
    for end in legs:
        m.add('trim', mirrored(bar((root, axle + end, high), (hub, axle - 0.01, z + 0.110), 0.052, 0.014, CARBON)))
        m.add('trim', mirrored(bar((root * 0.8, axle + end, low), (hub, axle, z - 0.130), 0.046, 0.014, CARBON)))
    drum = lathe([(0, -0.055), (0.12, -0.055), (0.150, -0.02), (0.150, 0.045), (0, 0.045)], 14, LINING)
    m.add('trim', mirrored(move(drum, (hub - 0.002, axle, z))), 40)


def driver(m):
    """The helmet low between the padding, the arms and the small wheel."""
    if m.far:
        m.add('trim', move(lathe([(0, -0.14), (0.10, -0.13), (0.13, 0.02), (0.075, 0.125), (0, 0.135)], 6, CREAM, axis=2), (0, -0.005, 0.632)))
        return
    head = (0, -0.005, 0.632)
    m.add('trim', soften(box((0.34, 0.20, 0.22), (0, -0.05, 0.42), CREAM), 0.06, 2))
    m.add('trim', ball(0.132, head, CREAM, (0.94, 1.12, 1.02)), 80)
    m.add('trim', ball(0.128, (0, 0.024, 0.641), INLET, (0.97, 1.12, 0.40)), 80)
    band = lathe([(0.120, -0.026), (0.1385, -0.026), (0.1385, 0.026), (0.120, 0.026)], 16, PAINT)
    for vert in band.verts:
        vert.co.y *= 1.12
    cut(band, box((0.2, 0.3, 0.3), (0, 0.205, -0.02), PAINT))
    m.add('painted', move(band, head), 60)
    for side in (-1, 1):
        m.add('trim', pipe([(side * 0.135, -0.02, 0.485), (side * 0.150, 0.17, 0.455), (side * 0.085, 0.355, 0.520)], 0.042, CREAM, 6), 70)
    steering_wheel(m, (0, 0.375, 0.545), 0.105, 20, LINING, CARBON, 0.12)
    # The high collar either side of his head, which runs back into the foot of the intake.
    rows = []
    for y, inner, high, outer, foot in ((0.36, 0.168, 0.568, 0.205, 0.545), (0.20, 0.158, 0.625, 0.262, 0.555), (0.02, 0.150, 0.690, 0.318, 0.555), (-0.18, 0.135, 0.706, 0.340, 0.540), (-0.38, 0.085, 0.672, 0.325, 0.505), (-0.60, 0.040, 0.590, 0.285, 0.455)):
        wide = outer - inner
        rows.append([Vector(p) for p in ((inner, y, foot - 0.06), (inner, y, high - 0.012), (inner + wide * 0.16, y, high), (inner + wide * 0.42, y, high - (high - foot) * 0.18), (inner + wide * 0.74, y, foot + (high - foot) * 0.34), (outer, y, foot - 0.01), (outer, y, foot - 0.06))])
    m.add('painted', mirrored(sweep(rows, PAINT)), 60)
    m.add('trim', soften(prism(rounded([(0.146, -0.145, 0.06), (0.146, -0.235), (-0.146, -0.235), (-0.146, -0.145, 0.06)], 3), 0.500, 0.690, LINING, ABOVE), 0.015, 1, sharper=50), 60)


def fittings(m, tub):
    """The small screen, the camera on the intake, the little horns behind it and the nose's probe."""
    # The dome behind the helmet, at the foot of the intake.
    dome = lathe([(0, 0.0), (0.142, 0.0), (0.140, 0.05), (0.118, 0.115), (0.070, 0.155), (0, 0.170)], 12, PAINT, axis=2)
    for vert in dome.verts:
        vert.co.y *= 0.85
    if m.far:
        return
    m.add('painted', move(dome, (0, -0.265, 0.535)), 70)
    screen = [Vector((0.175 * math.sin(a), 0.36 + 0.185 * math.cos(a), 0)) for a in [math.radians(-68 + 17 * k) for k in range(9)]]
    rings = [[Vector((p.x, p.y, 0.545)), Vector((p.x * 0.90, p.y - 0.045, 0.600)), Vector((p.x * 0.90, p.y - 0.051, 0.598)), Vector((p.x * 0.96, p.y - 0.008, 0.545))] for p in screen]
    m.add('painted', sweep(rings, PAINT), 60)
    m.add('trim', box((0.016, 0.12, 0.040), (0, -0.335, 0.955), CARBON))
    m.add('trim', soften(box((0.130, 0.070, 0.020), (0, -0.325, 0.980), CARBON), 0.006, 1))
    m.add('trim', pipe([(0, -0.40, 0.92), (0, -0.415, 1.045)], 0.004, CARBON, 5))
    m.add('trim', mirrored(sheet([[(0.035, -0.48, 0.880), (0.035, -0.60, 0.850)], [(0.165, -0.53, 0.892), (0.165, -0.61, 0.884)]], 0.010, PLAIN)))
    m.add('trim', pipe([(0, 1.44, 0.53), (0, 1.44, 0.63), (0, 1.52, 0.645)], 0.005, METAL, 5), 70)
    m.add('painted', soften(prism([(0.80, 0.545), (0.86, 0.575), (0.92, 0.545)], -0.045, 0.045, PAINT), 0.006, 1))


def lamps(m):
    """The real car has none: a small pair hides in pods at the root of the front arms."""
    at = (0.190, 1.80, 0.40)
    if not m.far:
        shell_ = lathe([(0, -0.12), (0.022, -0.08), (0.034, 0), (0.034, 0.03), (0, 0.03)], 10, CARBON, axis=1)
        m.add('trim', mirrored(move(shell_, at)), 60)
    m.add('lamp.head', mirrored(move(lathe([(0, 0.02), (0.027, 0.02), (0.027, 0.036), (0, 0.046)], 10, WARM, axis=1), at)))


def build(m):
    far = m.far
    tub, pod, cover = skins(m)
    openings(m, tub, pod, cover)
    livery(m, tub, pod, cover)
    for skin in (tub, pod, cover):
        m.add('painted', tidy_flat(skin.solid, 14 if far else 2.5), 80 if far else 40)
    boards(m)
    floor(m)
    front_wing(m)
    rear_wing(m)
    tail(m)
    flicks(m, pod)
    suspension(m, FRONT_AXLE, STEERED, 0.150, 0.455, 0.265, (0.16, -0.30))
    suspension(m, REAR_AXLE, DRIVEN, 0.090, 0.415, 0.250, (0.30, -0.18))
    if not far:
        m.add('trim', mirrored(bar((0.140, 1.45, 0.505), (0.560, 1.51, 0.380), 0.044, 0.018, CARBON)))
        m.add('trim', mirrored(bar((0.07, REAR_AXLE, 0.33), (0.560, REAR_AXLE, 0.334), 0.045, 0.045, LINING)))
    driver(m)
    fittings(m, tub)
    lamps(m)
    for letter, axle, wheel in (('f', FRONT_AXLE, STEERED), ('r', REAR_AXLE, DRIVEN)):
        stand_wheels(m, letter, axle, wheel['x'], wheel['radius'], lambda plain, w=wheel: grooved_wheel(w['radius'], w['width'], RIM, METAL, SPOKE, NUT, plain=plain))

    # A racing car wears no number plates.
    m.point('hitch', (0, -2.15, 0.337), (0, 0, 180))
    m.point('winch', (0, 2.44, 0.215))
    m.point('lamp.beam', (0, 1.90, 0.40))
    m.point('seat', (0, -0.05, 0.36))
    m.point('rack', (0, -1.95, 0.815))
    m.point('flag', (0.487, -2.06, 0.80))
    m.point('teddy', (0.42, -0.10, 0.575))


make('garage', build, __file__)
