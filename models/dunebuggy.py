# The dune buggy: the glass-fibre beach car of the sixties on the shortened floor of a small
# family car. One moulding is all of its body: a blunt bonnet, wings that swoop over the front
# wheels, drop to a low sill where you step in, and rise again to a square tail over the engine.
# Round lamps stand on the wings, a flat screen stands upright, a bright hoop behind the seats,
# and the flat engine hangs out at the back with its pipes swept up into one silencer.
# Blender -b --factory-startup -P models/dunebuggy.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.people.seated import at_the_wheel, on_the_rim  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.cars import capped_rim, stand_wheels, steering_wheel  # noqa: E402
from kit.vehicle.fourbyfour import SOFT  # noqa: E402
from kit.vehicle.opentop import along, moulded, sheet, turned_over  # noqa: E402

from mathutils import Vector  # noqa: E402

PAINT = '#ffffff'
GLASS = '#16232a'
BLACK = '#24282b'
HOLE = '#1a1d1f'
CHROME = '#c9cecc'
ALLOY = '#a9b0b0'
WHITE_RIM = '#e2e2da'
HIDE = '#2b2d30'

# The body is measured from the real thing: SCALE makes it that much bigger than life, and LIFT
# raises it so that the wheels clear the wings.
SCALE, LIFT = 1.12, 0.145
FRONT_AXLE, REAR_AXLE = 1.015 * SCALE, -1.015 * SCALE
FRONT_WHEEL = dict(x=0.775, radius=0.37, width=0.21, rim=0.205)
REAR_WHEEL = dict(x=0.80, radius=0.44, width=0.33, rim=0.22)
FRONT_TYRES = dict(segments=19, grooves=2, shoulder=0.045)
REAR_TYRES = dict(segments=19, grooves=2, shoulder=0.05)
RIMS = dict(colour=WHITE_RIM, cap=CHROME, slots=False)


def P(x, y, z):
    return (x * SCALE, y * SCALE, z * SCALE + LIFT)


def stood(solid):
    """Takes a solid from the measured body to where it stands."""
    for v in solid.verts:
        v.co = Vector(P(*v.co))
    return solid


def paths(m, lines, radius, colour, sides=8, both=False):
    for line in lines:
        solid = pipe([P(*p) for p in line], radius, colour, 5 if m.far else sides)
        m.add('trim', mirrored(solid) if both else solid, 70)


# The lines along the right half of the moulding, front to back; each row holds, outwards, the fold
# where the wing meets the bonnet (behind the screen the edge of the tub), the top of the wing,
# its outer edge and its lower lip. The last rows go round the tail to the middle.
RIBBON = [
    ((0.346, 1.369, 0.476), (0.405, 1.357, 0.538), (0.475, 1.341, 0.608), (0.548, 1.318, 0.668)),
    ((0.372, 1.290, 0.552), (0.462, 1.272, 0.662), (0.578, 1.255, 0.758), (0.642, 1.235, 0.698)),
    ((0.408, 1.150, 0.630), (0.505, 1.130, 0.722), (0.632, 1.115, 0.784), (0.690, 1.110, 0.700)),
    ((0.462, 0.950, 0.692), (0.552, 0.940, 0.760), (0.645, 0.930, 0.788), (0.700, 0.930, 0.688)),
    ((0.512, 0.770, 0.726), (0.580, 0.765, 0.766), (0.650, 0.760, 0.783), (0.700, 0.760, 0.655)),
    ((0.538, 0.650, 0.733), (0.598, 0.648, 0.758), (0.656, 0.645, 0.764), (0.694, 0.640, 0.600)),
    ((0.546, 0.560, 0.728), (0.602, 0.558, 0.730), (0.664, 0.552, 0.704), (0.692, 0.545, 0.545)),
    ((0.553, 0.460, 0.712), (0.604, 0.460, 0.696), (0.664, 0.455, 0.670), (0.696, 0.450, 0.520)),
    ((0.555, 0.300, 0.690), (0.602, 0.290, 0.694), (0.668, 0.280, 0.686), (0.705, 0.280, 0.540)),
    ((0.560, 0.000, 0.704), (0.608, 0.000, 0.712), (0.682, 0.000, 0.704), (0.716, 0.000, 0.602)),
    ((0.560, -0.300, 0.738), (0.612, -0.300, 0.745), (0.692, -0.300, 0.733), (0.726, -0.300, 0.646)),
    ((0.548, -0.470, 0.806), (0.606, -0.480, 0.800), (0.698, -0.480, 0.784), (0.731, -0.480, 0.677)),
    ((0.520, -0.600, 0.935), (0.586, -0.620, 0.900), (0.704, -0.620, 0.872), (0.736, -0.620, 0.737)),
    ((0.505, -0.750, 0.990), (0.572, -0.770, 0.944), (0.712, -0.780, 0.914), (0.742, -0.780, 0.776)),
    ((0.502, -1.000, 1.000), (0.566, -1.000, 0.948), (0.718, -1.000, 0.920), (0.748, -1.000, 0.780)),
    ((0.500, -1.170, 1.004), (0.565, -1.185, 0.948), (0.708, -1.190, 0.915), (0.740, -1.195, 0.777)),
    ((0.488, -1.225, 1.004), (0.535, -1.285, 0.948), (0.640, -1.325, 0.893), (0.664, -1.345, 0.775)),
    ((0.430, -1.240, 1.004), (0.465, -1.318, 0.948), (0.535, -1.396, 0.875), (0.548, -1.428, 0.765)),
    ((0.350, -1.240, 1.004), (0.368, -1.324, 0.948), (0.405, -1.418, 0.870), (0.410, -1.468, 0.757)),
    ((0.255, -1.240, 1.004), (0.262, -1.326, 0.948), (0.272, -1.424, 0.870), (0.275, -1.486, 0.756)),
    ((0.205, -1.240, 1.004), (0.208, -1.326, 0.949), (0.212, -1.398, 0.890), (0.214, -1.450, 0.800)),
    ((0.160, -1.240, 1.004), (0.162, -1.322, 0.952), (0.164, -1.362, 0.925), (0.165, -1.385, 0.895)),
    ((0.000, -1.240, 1.004), (0.000, -1.322, 0.952), (0.000, -1.362, 0.930), (0.000, -1.388, 0.905)),
]
# The bonnet beside the first of those rows: its middle, halfway, and its shoulder.
BONNET = [
    ((0, 1.355, 0.608), (0.150, 1.350, 0.604), (0.282, 1.330, 0.586)),
    ((0, 1.250, 0.655), (0.158, 1.247, 0.652), (0.287, 1.235, 0.634)),
    ((0, 1.090, 0.712), (0.178, 1.089, 0.709), (0.330, 1.085, 0.694)),
    ((0, 0.920, 0.764), (0.205, 0.920, 0.761), (0.390, 0.918, 0.747)),
    ((0, 0.765, 0.808), (0.230, 0.765, 0.805), (0.442, 0.765, 0.793)),
    ((0, 0.645, 0.841), (0.245, 0.645, 0.839), (0.476, 0.642, 0.829)),
    ((0, 0.550, 0.866), (0.257, 0.550, 0.864), (0.500, 0.548, 0.856)),
    ((0, 0.455, 0.892), (0.265, 0.455, 0.890), (0.517, 0.455, 0.883)),
]
# The blunt nose under it, out to the foremost line and back under.
NOSE = [
    ((0, 1.355, 0.608), (0.150, 1.350, 0.604), (0.282, 1.330, 0.586), (0.346, 1.369, 0.476)),
    ((0, 1.412, 0.560), (0.155, 1.405, 0.556), (0.285, 1.376, 0.534), (0.346, 1.369, 0.476)),
    ((0, 1.440, 0.502), (0.160, 1.432, 0.500), (0.295, 1.402, 0.487), (0.346, 1.369, 0.470)),
    ((0, 1.408, 0.372), (0.158, 1.402, 0.373), (0.285, 1.380, 0.379), (0.337, 1.358, 0.387)),
]
SCREEN = 7  # the row of RIBBON where the bonnet ends and the tub begins
FLOOR = 0.30
SCREEN_FOOT, SCREEN_TOP = (0.462, 0.880), (0.297, 1.278)
HOOP = -0.555
LAMP_AT, LAMP = (0.446, 1.285, 0.765), 0.082


def shell(m):
    """The whole moulding in one skin."""
    if m.far:
        rows = [RIBBON[i] for i in (0, 3, 7, 9, 11, 13, 15, 17, 19, 22)]
        bonnet, cut_at, steps = [BONNET[i] for i in (0, 3, 7)], 2, 1
    else:
        rows, bonnet, cut_at, steps = RIBBON, BONNET, SCREEN, 2
    fold, top, edge, lip = [along([row[k] for row in rows], steps) for k in range(4)]
    inner = [Vector((max(0.0, p.x - 0.03) if p.x > 1e-4 else 0.0, max(p.y, -1.225), 0.42 if p.y > -0.5 else 0.60)) for p in fold[cut_at * steps:]]
    middle, half, shoulder = [along([row[k] for row in bonnet], steps) for k in range(3)]
    beside = fold[:cut_at * steps + 1]
    if m.far:
        patches = [[middle, shoulder, beside], [fold, edge, lip]]
        nose = [NOSE[0], NOSE[2], NOSE[3]]
        patches.append([[Vector(p) for p in (row[0], row[2], row[3])] for row in nose])
    else:
        patches = [[middle, half, *turned_over(half, shoulder, beside, 0.24), beside], [fold, top, *turned_over(top, edge, lip, 0.36), lip]]
        # The nose has to meet the bonnet's own first points, those round its shoulder too.
        front = [line[0] for line in patches[0]]
        rows = [front]
        for row in NOSE[1:]:
            ends = [Vector(p) for p in row]
            around = turned_over([ends[1]], [ends[2]], [ends[3]], 0.24)
            rows.append([ends[0], ends[1], around[0][0], around[1][0], ends[3]])
        patches.append(rows)
    patches.append([inner, fold[cut_at * steps:]])
    m.add('painted', stood(moulded(patches, PAINT, 0.02)), 42)


def tub(m):
    """What the shell sits on and holds: the dark flat side below it, the floor, the dash and seats."""
    far = m.far
    side = [(0.685, 0.60), (0.60, 0.625), (0.50, 0.635), (0.0, 0.665), (-0.42, 0.71), (-0.56, 0.80), (-0.66, 0.80), (-0.60, 0.42), (-0.58, 0.255), (0.685, 0.262)]
    m.add('trim', mirrored(stood(prism(rounded(side, 2), 0.546, 0.566, BLACK))))
    m.add('trim', stood(prism([(-0.55, -0.60), (0.55, -0.60), (0.55, 0.685), (0.32, 0.72), (0.30, 1.30), (-0.30, 1.30), (-0.32, 0.72), (-0.55, 0.685)], 0.262, FLOOR, BLACK, ABOVE)))
    m.add('trim', stood(prism([(-0.55, 0.27), (0.55, 0.27), (0.55, 0.60), (0.50, 0.70), (-0.50, 0.70), (-0.55, 0.60)], 0.655, 0.675, BLACK, FRONT)))
    # Under the bonnet, and round the well behind the seats.
    m.add('trim', stood(prism([(0.44, 0.28), (0.44, 0.80), (0.95, 0.68), (1.28, 0.52), (1.34, 0.40), (1.28, 0.28)], -0.315, 0.315, HOLE)))
    if far:
        return
    m.add('trim', stood(box((1.056, 0.012, 0.26), (0, -1.256, 0.725), HOLE)))
    m.add('trim', mirrored(stood(prism([(-0.62, 0.58), (-0.62, 0.84), (-1.249, 0.854), (-1.249, 0.58)], 0.514, 0.526, HOLE))))
    m.add('trim', stood(prism([(-0.58, 0.28), (-0.58, 0.44), (-0.70, 0.60), (-1.235, 0.60), (-1.235, 0.57), (-0.72, 0.57), (-0.61, 0.42), (-0.61, 0.28)], -0.52, 0.52, HOLE)))
    m.add('trim', stood(prism(rounded([(0.44, 0.62), (0.44, 0.868), (0.36, 0.868, 0.03), (0.335, 0.80), (0.365, 0.62)], 2), -0.50, 0.50, BLACK)))
    for x, size in ((-0.27, 0.052), (-0.13, 0.036), (-0.03, 0.036)):
        dial = lathe([(0, 0), (size, 0), (size, -0.014), (size * 0.84, -0.014), (size * 0.84, -0.008), (0, -0.008)], 12, CHROME, axis=1)
        paint(dial, HOLE, lambda at: at.y < -0.004 and math.hypot(at.x, at.z) < size * 0.8)
        m.add('trim', move(dial, P(x, 0.343, 0.775)), 50)
    m.add('trim', stood(box((0.13, 1.0, 0.09), (0, -0.10, 0.34), BLACK)))
    m.add('trim', stood(pipe([(0, 0.02, 0.36), (0, -0.05, 0.60)], 0.009, CHROME, 5)), 70)
    m.add('trim', move(lathe([(0, -0.024), (0.02, -0.014), (0.024, 0), (0.02, 0.014), (0, 0.024)], 8, HOLE, axis=2), P(0, -0.052, 0.61)), 70)
    steering_wheel(m, P(-0.27, 0.13, 0.86), 0.175, 32, HOLE, spoke=CHROME, column=0.26)


def seats(m):
    """Two buckets with round tops."""
    for x in (-0.27, 0.27):
        back = [(-0.205, 0.0, 0.05), (0.205, 0.0, 0.05), (0.215, 0.36, 0.06), (0.165, 0.56, 0.13), (-0.165, 0.56, 0.13), (-0.215, 0.36, 0.06)]
        plane, origin, _ = raked_plane((-0.30, 0.38), (-0.49, 0.94), 1)
        upright = prism(rounded(back, 1 if m.far else 3), -0.05, 0.05, HIDE, plane, origin + Vector((x, 0, 0)))
        if m.far:
            m.add('trim', stood(upright))
            continue
        m.add('trim', stood(soften(upright, 0.03, 2)), 50)
        cushion = prism(rounded([(x - 0.21, -0.36, 0.05), (x + 0.21, -0.36, 0.05), (x + 0.205, 0.12, 0.09), (x - 0.205, 0.12, 0.09)], 3), FLOOR, 0.46, HIDE, ABOVE)
        m.add('trim', stood(soften(cushion, 0.035, 2, where=lambda edge: edge.verts[0].co.z > 0.4 and edge.verts[1].co.z > 0.4)), 50)
        for k in (-1, 0, 1):
            pleat = prism([(k * 0.085 - 0.004, 0.10), (k * 0.085 + 0.004, 0.10), (k * 0.085 + 0.004, 0.50), (k * 0.085 - 0.004, 0.50)], 0.045, 0.0535, HOLE, plane, origin + Vector((x, 0, 0)))
            m.add('trim', stood(pleat), casts=False)


def driver(m):
    """Whoever drives it, in an open helmet and goggles: drawn only while somebody does."""
    at_the_wheel(m, P(-0.27, -0.185, 0.545), None, hands=on_the_rim(P(-0.27, 0.13, 0.86), 0.175, 32), feet=(P(-0.36, 0.36, 0.40), P(-0.18, 0.36, 0.40)), lean=18, casts=False, without=('shoes',), top='#e8dcc0', sleeves='short', bottom='#5a6a7a', skin='#e0ad84', hat='riding', hat_colour='#b8452f', hairstyle='bald')


def screen(m):
    """The flat screen in its bright frame, whose posts run down the shell's sides, and the hoop."""
    plane, origin, long = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    outside = [(-0.540, 0.0), (0.540, 0.0), (0.516, long, 0.075), (-0.516, long, 0.075)]
    inside = [(-0.512, 0.030, 0.01), (0.512, 0.030, 0.01), (0.490, long - 0.026, 0.055), (-0.490, long - 0.026, 0.055)]
    if m.far:
        m.add('glass', stood(prism([p[:2] for p in outside], -0.006, 0.006, GLASS, plane, origin)))
    else:
        m.add('trim', stood(sheet(outside, -0.014, 0.014, CHROME, plane, origin, [inside], steps=4)), 50)
        m.add('glass', stood(prism(rounded(grown(inside, 0.006), 4), -0.004, 0.004, GLASS, plane, origin)))
        up = plane[1]
        top = origin + Vector((0.527, 0, 0)) + up * 0.05
        m.add('trim', mirrored(stood(bar(top, top - up * 0.235, 0.024, 0.026, CHROME, up=plane[2]))))
        for x in (-0.22, 0.20):
            foot = Vector((x + 0.13, 0.500, 0.884))
            tip = foot + Vector((-0.27, -0.035, 0.030))
            m.add('trim', stood(bar(foot, tip, 0.012, 0.010, BLACK)), SOFT)
            m.add('trim', stood(box((0.03, 0.03, 0.03), foot - Vector((0, 0, 0.006)), BLACK)), SOFT)
    half = [(-0.495, HOOP + 0.02, 0.42), (-0.520, HOOP, 0.90), (-0.530, HOOP, 1.16), (-0.524, HOOP, 1.245), (-0.485, HOOP, 1.310), (-0.415, HOOP, 1.335)]
    if m.far:
        half = [half[0], half[2], half[5]]
    paths(m, [half + [(-x, y, z) for x, y, z in reversed(half)]], 0.029, CHROME, 8)


def lamps(m):
    """Round lamps on stalks on the front wings, turn lamps on their edges, long ones on the tail."""
    x, y, z = P(*LAMP_AT)
    r = LAMP * SCALE
    pod = lathe([(0, -0.135), (r * 0.42, -0.125), (r * 0.80, -0.090), (r * 1.04, -0.040), (r * 1.10, 0.0), (r * 1.10, 0.022), (r * 0.96, 0.030), (r * 0.93, 0.012), (0, 0.012)], 8 if m.far else 16, CHROME, axis=1)
    m.add('trim', mirrored(move(pod, (x, y, z))), 50)
    lens = lathe([(0, 0.008), (r * 0.95, 0.008), (r * 0.95, 0.018), (r * 0.6, 0.032), (0, 0.040)], 8 if m.far else 16, WARM, axis=1)
    m.add('lamp.head', mirrored(move(lens, (x, y, z))), 60)
    # A long lamp each side of the tail: red below, the clear reversing lamp in its upper part.
    for part, colour, low, high in (('lamp.tail', RED, -1.0, 0.18), ('lamp.reverse', WHITE, 0.18, 0.62), ('trim', CHROME, 0.62, 1.0)):
        if m.far and part == 'trim':
            continue
        ring = [low + (high - low) * k / (2 if m.far else 3 if part == 'trim' else 5) for k in range((2 if m.far else 3 if part == 'trim' else 5) + 1)]
        egg = lathe([(0, ring[0]), *[(math.sqrt(max(0.0, 1 - v * v)), v) for v in ring if abs(v) < 0.999], (0, ring[-1])], 5 if m.far else 12, colour, axis=2)
        for v in egg.verts:
            v.co = Vector((v.co.x * 0.050, v.co.y * 0.045, v.co.z * 0.098))
        place(egg)
        m.add(part, mirrored(stood(egg)), 60)
    if m.far:
        return
    m.add('trim', mirrored(pipe([(x, y - 0.035, z - r * 0.95), (x, y - 0.045, z - r * 1.55)], 0.022, CHROME, 8)), 70)
    small = lathe([(0, -0.03), (0.036, -0.03), (0.036, 0.012), (0.030, 0.016), (0.030, 0.012), (0, 0.022)], 12, CHROME, axis=1)
    paint(small, AMBER, lambda at: at.y > 0.008 and math.hypot(at.x, at.z) < 0.031)
    m.add('trim', mirrored(move(small, P(0.440, 1.352, 0.568))), 50)
    back = lathe([(0, 0), (1, 0), (1, 1), (0, 1)], 14, CHROME, axis=1)
    for v in back.verts:
        v.co = Vector((v.co.x * 0.054, v.co.y * 0.045 - 0.032, v.co.z * 0.103))
    place(back)
    m.add('trim', mirrored(stood(back)), 50)


def place(solid):
    """Leans what is made for the tail lamps with the tail."""
    move(turn(turn(solid, 'X', -32), 'Z', 12), (0.455, -1.392, 0.872))


def engine(m):
    """The flat four in the open: its case, a bank of cylinders each side, the belt's two wheels, the
    air cleaner, and four pipes that sweep across into one silencer with its tail turned up."""
    far = m.far
    m.add('trim', stood(box((0.30, 0.50, 0.26), (0, -1.33, 0.40), HOLE)))
    banks = box((0.20, 0.34, 0.15), (0.245, -1.34, 0.42), BLACK)
    m.add('trim', mirrored(stood(banks)))
    if far:
        paths(m, [[(-0.05, -1.68, 0.52), (0.36, -1.68, 0.46)]], 0.075, ALLOY)
        return
    m.add('trim', stood(soften(box((0.52, 0.13, 0.30), (0, -1.33, 0.64), BLACK), 0.05, 2)), 50)
    m.add('trim', mirrored(soften(stood(box((0.05, 0.33, 0.13), (0.365, -1.34, 0.42), CHROME)), 0.02, 1)))
    for k in range(4):
        m.add('trim', mirrored(stood(box((0.012, 0.36, 0.17), (0.175 + k * 0.042, -1.34, 0.42), METAL))))
    for z, radius in ((0.665, 0.060), (0.400, 0.085)):
        disc = lathe([(0, 0.10), (radius, 0.10), (radius, 0.03), (radius * 0.86, 0.02), (radius * 0.86, 0), (radius, -0.01), (radius, -0.03), (radius * 0.4, -0.035), (0, -0.045)], 14, ALLOY, axis=1)
        m.add('trim', move(disc, P(0.03, -1.60, z)), 50)
    m.add('trim', stood(bar((0.03, -1.52, 0.665), (0.03, -1.52, 0.40), 0.09, 0.10, HOLE)))
    dynamo = lathe([(0, 0), (0.060, 0), (0.078, 0.02), (0.078, 0.15), (0.066, 0.17), (0, 0.17)], 12, ALLOY, axis=1)
    m.add('trim', move(dynamo, P(0.03, -1.565, 0.665)), 50)
    can = lathe([(0, -0.03), (0.075, -0.03), (0.080, -0.02), (0.080, 0.05), (0.070, 0.06), (0, 0.065)], 12, CHROME, axis=2)
    m.add('trim', move(can, P(-0.13, -1.40, 0.70)), 50)
    m.add('trim', stood(pipe([(-0.13, -1.40, 0.50), (-0.13, -1.40, 0.70)], 0.045, HOLE, 6)), 70)
    # The pipes, low on both sides, gathered left of the middle; then the silencer and its tail.
    y = -1.70
    pipes = [
        [(-0.33, -1.24, 0.36), (-0.39, -1.52, 0.37), (-0.37, y + 0.03, 0.40), (-0.28, y, 0.44), (-0.14, y, 0.53), (-0.06, y, 0.545)],
        [(-0.30, -1.44, 0.35), (-0.31, -1.62, 0.35), (-0.27, y + 0.02, 0.37), (-0.20, y + 0.01, 0.42), (-0.13, y + 0.01, 0.485), (-0.05, y, 0.510)],
        [(0.33, -1.24, 0.36), (0.37, -1.52, 0.34), (0.33, y + 0.04, 0.325), (0.10, y + 0.03, 0.325), (-0.16, y + 0.02, 0.325), (-0.23, y + 0.02, 0.365), (-0.19, y + 0.02, 0.43), (-0.06, y + 0.01, 0.49)],
        [(0.30, -1.44, 0.36), (0.31, -1.60, 0.37), (0.25, y + 0.05, 0.375), (0.02, y + 0.03, 0.38), (-0.045, y + 0.02, 0.42), (-0.02, y + 0.01, 0.48)],
    ]
    paths(m, pipes, 0.024, ALLOY, 7)
    start, end = Vector(P(-0.07, y, 0.530)), Vector(P(0.50, y - 0.015, 0.435))
    long = (end - start).length
    can = lathe([(0, 0), (0.040, 0), (0.046, 0.10), (0.040, 0.16), (0.068, 0.20), (0.070, long - 0.14), (0.040, long - 0.10), (0.032, long), (0, long)], 12, ALLOY, axis=0)
    can.transform(Vector((1, 0, 0)).rotation_difference(end - start).to_matrix().to_4x4())
    m.add('trim', move(can, start), 50)
    paths(m, [[(0.485, y - 0.015, 0.437), (0.55, y - 0.02, 0.425), (0.615, y - 0.035, 0.435), (0.665, y - 0.055, 0.470)]], 0.032, ALLOY, 8)
    tip = lathe([(0, 0), (0.026, 0), (0.026, 0.004), (0, 0.004)], 8, HOLE, axis=2)
    way = Vector(P(0.665, y - 0.055, 0.470)) - Vector(P(0.615, y - 0.035, 0.435))
    tip.transform(Vector((0, 0, 1)).rotation_difference(way).to_matrix().to_4x4())
    m.add('trim', move(tip, P(0.665, y - 0.055, 0.470)))


def under(m):
    """The two tubes of the front axle with an arm to each wheel, the swinging axles, and dampers."""
    if m.far:
        return
    tubes_at = (0.21, 0.32)
    for z in tubes_at:
        paths(m, [[(-0.50, 1.14, z), (0.50, 1.14, z)]], 0.036, BLACK, 7)
    m.add('trim', pipe([(-0.68, REAR_AXLE, 0.44), (0.68, REAR_AXLE, 0.44)], 0.05, BLACK, 8), 70)
    for z in tubes_at:
        m.add('trim', mirrored(bar(P(0.50, 1.14, z), (0.65, FRONT_AXLE, z * SCALE + LIFT), 0.035, 0.055, BLACK)))
    m.add('trim', mirrored(box((0.06, 0.07, 0.26), (0.655, FRONT_AXLE, 0.43), BLACK)))
    m.add('trim', mirrored(move(lathe([(0, 0), (0.12, 0), (0.12, 0.06), (0, 0.06)], 10, BLACK, axis=0), (0.65, FRONT_AXLE, FRONT_WHEEL['radius']))), 50)
    m.add('trim', mirrored(pipe([(0.55, FRONT_AXLE + 0.07, 0.40), (0.50, FRONT_AXLE + 0.06, 0.70)], 0.026, ALLOY, 6)), 70)
    m.add('trim', mirrored(pipe([(0.60, REAR_AXLE - 0.09, 0.42), (0.52, REAR_AXLE - 0.05, 0.71)], 0.028, ALLOY, 6)), 70)
    m.add('trim', mirrored(bar(P(0.50, -0.56, 0.31), (0.60, REAR_AXLE, 0.44), 0.09, 0.04, BLACK)))
    gear = lathe([(0, 0), (0.09, 0), (0.14, 0.14), (0.14, 0.30), (0.10, 0.52), (0, 0.52)], 8, HOLE, axis=1)
    m.add('trim', move(gear, (0, REAR_AXLE - 0.12, 0.46)), 50)


def bumper(m):
    """A light bumper of two bright tubes in front, each bent back and down at its ends."""
    upper = [(0.36, 1.33, 0.335), (0.34, 1.46, 0.372), (0.225, 1.520, 0.458), (0.12, 1.535, 0.466)]
    lower = [(0.36, 1.33, 0.310), (0.34, 1.45, 0.318), (0.25, 1.505, 0.330), (0.12, 1.520, 0.332)]
    for half in (upper,) if m.far else (upper, lower):
        paths(m, [half + [(-x, y, z) for x, y, z in reversed(half)]], 0.019, CHROME, 7)


def build(m):
    shell(m)
    tub(m)
    seats(m)
    driver(m)
    screen(m)
    lamps(m)
    engine(m)
    under(m)
    bumper(m)
    if not m.far:
        # The filler on the bonnet.
        filler = lathe([(0, -0.02), (0.050, -0.02), (0.050, 0.012), (0.044, 0.026), (0, 0.030)], 14, CHROME, axis=2)
        m.add('trim', move(turn(filler, 'X', -16), P(0, 0.937, 0.762)), 50)
        # The driver's mirror.
        glass = lathe([(0, 0.014), (0.058, 0.012), (0.062, 0), (0.050, -0.022), (0, -0.034)], 12, CHROME, axis=1)
        m.add('trim', turn(move(glass, P(-0.615, 0.40, 0.985)), 'Z', 180, P(-0.615, 0.40, 0.985)), 60)
        m.add('trim', stood(pipe([(-0.531, 0.424, 0.93), (-0.575, 0.425, 0.93), (-0.615, 0.415, 0.965)], 0.007, CHROME, 5)), 70)

    stand_wheels(m, [('f', FRONT_AXLE)], FRONT_WHEEL['x'], FRONT_WHEEL['radius'], FRONT_WHEEL['width'], FRONT_WHEEL['rim'], FRONT_TYRES, capped_rim, dish=0.05, **RIMS)
    stand_wheels(m, [('r', REAR_AXLE)], REAR_WHEEL['x'], REAR_WHEEL['radius'], REAR_WHEEL['width'], REAR_WHEEL['rim'], REAR_TYRES, capped_rim, dish=0.11, **RIMS)

    m.point('hitch', (0, -2.06, 0.54), (0, 0, 180))
    m.point('winch', (0, 1.94, 0.50))
    m.point('lamp.beam', P(0, 1.33, LAMP_AT[2]))
    m.point('seat', P(-0.27, -0.12, 0.46))
    m.point('rack', P(0, -0.905, 0.635))
    m.point('flag', P(-0.46, -1.20, 1.0))
    m.point('teddy', P(0.27, -0.12, 0.46))


make('garage', build, __file__)
