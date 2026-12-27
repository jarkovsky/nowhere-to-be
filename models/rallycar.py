# The rally car: a small two-door coupe with blistered wings, a scoop in its bonnet, round lamps
# in a deep front bumper, a tall wing across its boot, golden wheels and mud flaps.
# Blender -b --factory-startup -P models/rallycar.py
import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import above, ahead, between, car_belt, chip, coupe_cage, eye, far_skin, hood_scoop, laid, outwards, painted, race_rim, through  # noqa: E402
from kit.vehicle.cars import plate_holder, stand_wheels  # noqa: E402
from kit.vehicle.skin import FAR_PANE, Skin, curve, tidy_flat, whole  # noqa: E402

PAINT = '#ffffff'
GOLD = '#d6a537'
NAVY, SIGNAL, ORANGE = '#1f2b4b', '#d0392f', '#e58a3a'
GLASS, GLOSS, BLACK, NIGHT = '#16232a', '#121518', '#0f1113', '#1a1d20'
HOUSING, CLEAR, RIB = '#5d666a', '#c3cbcc', '#3a4044'
BRIGHT, METAL, CARBON = '#c9cdc6', '#8d9290', '#24272b'

FRONT_AXLE, REAR_AXLE, TRACK = 1.26, -1.26, 0.745
RADIUS, TYRE, RIM = 0.315, 0.235, 0.222
ARCH = dict(half=0.365, rise=0.345, power=2.1)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 2.190), (0.25, 2.175), (0.48, 2.125), (0.68, 2.025), (0.80, 1.880), (0.862, 1.600), (0.885, 1.260), (0.868, 0.930), (0.838, 0.700),
    (0.830, 0.350), (0.830, 0.0), (0.830, -0.350), (0.842, -0.660), (0.870, -0.950), (0.885, -1.260), (0.872, -1.570), (0.840, -1.820),
    (0.770, -1.990), (0.62, -2.090), (0.42, -2.140), (0.21, -2.165), (0, -2.170),
]
FOOT = [
    (0, 1.000), (0.20, 0.992), (0.40, 0.962), (0.56, 0.905), (0.662, 0.825), (0.715, 0.720), (0.733, 0.500), (0.738, 0.280), (0.738, 0.100),
    (0.736, -0.100), (0.733, -0.300), (0.728, -0.500), (0.720, -0.680), (0.711, -0.860), (0.700, -1.030), (0.684, -1.180), (0.655, -1.320),
    (0.597, -1.430), (0.46, -1.490), (0.31, -1.515), (0.15, -1.525), (0, -1.530),
]
HEAD = [
    (0, 0.300), (0.15, 0.294), (0.30, 0.272), (0.42, 0.225), (0.495, 0.145), (0.530, 0.020), (0.546, -0.100), (0.553, -0.200), (0.557, -0.300),
    (0.558, -0.400), (0.558, -0.500), (0.557, -0.580), (0.554, -0.660), (0.549, -0.730), (0.541, -0.800), (0.529, -0.870), (0.510, -0.930),
    (0.473, -0.980), (0.36, -1.010), (0.24, -1.025), (0.12, -1.032), (0, -1.035),
]
FOOT_Z = curve((1.0, 0.905), (0.90, 0.892), (0.825, 0.880), (0.5, 0.876), (-0.3, 0.880), (-0.86, 0.888), (-1.18, 0.900), (-1.43, 0.938), (-1.53, 0.950))
SHOULDER = curve((2.02, 0.712), (1.87, 0.716), (1.6, 0.752), (1.26, 0.792), (0.93, 0.812), (0.5, 0.822), (-0.35, 0.830), (-0.95, 0.842), (-1.26, 0.855), (-1.57, 0.878), (-1.82, 0.915), (-2.1, 0.940))
EDGE = curve((0.300, 1.308), (0.145, 1.275), (0.02, 1.283), (-0.2, 1.298), (-0.5, 1.303), (-0.8, 1.293), (-0.93, 1.280), (-1.035, 1.296))
BONNET = curve((2.02, 0.712), (1.9, 0.752), (1.7, 0.800), (1.4, 0.850), (1.15, 0.885), (1.0, 0.905))
DECK = curve((-1.53, 0.950), (-1.8, 0.955), (-2.1, 0.944))
ROOF = curve((0.300, 1.318), (0.05, 1.350), (-0.35, 1.369), (-0.75, 1.352), (-1.035, 1.308))
BULGE = {3: 0.030, 4: 0.030, 5: 0.022, 6: 0.016, 7: 0.010}


def cage(far):
    rows = [
        car_belt(PLAN, (0.165, 0.170, 0.205), (0.050, 0.055, 0.110)),
        car_belt(PLAN, (0.205, 0.225, 0.265), (0.012, 0.022, 0.035)),
        car_belt(PLAN, (0.360, 0.380, 0.430), (0.004, 0.006, 0.002)),
        car_belt(PLAN, (0.515, 0.500, 0.560), (0.0, 0.0, 0.0)),
        car_belt(PLAN, (0.556, 0.585, 0.605), (0.100, 0.004, 0.030)),
        car_belt(PLAN, (0.665, 0.700, 0.770), (0.135, lambda y: 0.028 if y > -1.4 else 0.050, 0.062)),
    ]
    crest = []
    for c, (x, y) in enumerate(PLAN):
        nx, ny = outwards(PLAN, c)
        by = (0.180, 0.180, 0.180, 0.170, 0.120, 0.078, 0.070, 0.068)[c] if c < 8 else 0.066 if c < 14 else (0.075, 0.095, 0.120, 0.135, 0.120, 0.095, 0.085, 0.085)[c - 14]
        crest.append((max(x - nx * by, 0), y - ny * by, SHOULDER(y - ny * by)))
    foot = [(x, y, FOOT_Z(y)) for x, y in FOOT]
    head = [(x, y, EDGE(y)) for x, y in HEAD]

    def swell(share):
        def height(c, x, y, z):
            if c <= 2:
                return BONNET(y) - 0.004 * c
            if c >= 18:
                return DECK(y)
            return z + BULGE.get(c, 0.0) * 4 * share * (1 - share)

        return height

    rows += [crest, between(crest, foot, 0.34, swell(0.34)), between(crest, foot, 0.70, swell(0.70)), foot]
    rows += [between(foot, head, 0.5, lambda c, x, y, z: z + 0.010), head]

    def lid(x, y, s, u):
        return EDGE(y) + (ROOF(y) - EDGE(y)) * (1 - u**2.6)

    if far:
        # A few of the belts and of the corners in each carry the shape from far off.
        keep = (0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 19, 21)
        return coupe_cage([[rows[n][c] for c in keep] for n in (0, 3, 4, 6, 8, 9, 11)], 2, lid)
    made = coupe_cage(rows, ACROSS, lid, sharp={3: lambda y: 0.6 if y > 1.7 else 0.0, 4: lambda y: 0.6 if y > 1.7 else 0.2 if y < -1.8 else 0.0, 6: lambda y: 0.5 if abs(y) > 1.8 else 0.0, 9: 0.4})
    return through(made, 0.25)


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WINDOWS = [(0.765, 0.872), (0.555, 0.978), (0.19, 1.222, 0.03), (-0.05, 1.279), (-0.41, 1.297), (-0.68, 1.281), (-0.93, 1.195, 0.06), (-1.14, 1.005), (-1.225, 0.918, 0.03), (-1.20, 0.898), (-0.47, 0.886)]
PANES = [
    [(0.690, 0.892), (0.545, 0.958), (0.195, 1.190, 0.03), (-0.05, 1.253), (-0.385, 1.272), (-0.445, 0.906)],
    [(-0.425, 1.272), (-0.665, 1.257), (-0.905, 1.178, 0.05), (-1.115, 0.997), (-1.185, 0.930, 0.02), (-0.485, 0.908)],
]
SCREEN = whole([(0, 0.916), (0.35, 0.907), (0.585, 0.894), (0.640, 0.894, 0.02), (0.490, 1.240, 0.04), (0.30, 1.272), (0, 1.284)])
BACK = whole([(0, 0.972), (0.42, 0.966), (0.570, 0.958, 0.03), (0.472, 1.240, 0.04), (0.28, 1.262), (0, 1.270)])
LAMP = [(0.364, 0.574, 0.01), (0.374, 0.651, 0.01), (0.500, 0.672), (0.641, 0.685), (0.770, 0.676, 0.03), (0.786, 0.638, 0.02), (0.772, 0.576, 0.02), (0.650, 0.568)]
BEAM = [(0.382, 0.586), (0.391, 0.643), (0.500, 0.660), (0.622, 0.672), (0.632, 0.581), (0.500, 0.578)]
CORNER = [(0.650, 0.581), (0.640, 0.673), (0.762, 0.665, 0.02), (0.774, 0.636, 0.02), (0.762, 0.588, 0.02)]
TAIL = [(0.368, 0.638), (0.364, 0.748, 0.02), (0.420, 0.773), (0.680, 0.772), (0.752, 0.738, 0.03), (0.784, 0.680, 0.02), (0.768, 0.650), (0.633, 0.638)]
REDS = [(0.380, 0.696), (0.378, 0.744, 0.02), (0.424, 0.761), (0.676, 0.760), (0.742, 0.730, 0.03), (0.772, 0.680, 0.02), (0.752, 0.662), (0.728, 0.696)]


def glass(m, body):
    faces = body.region(WINDOWS, 'side')
    body.ink(faces, FAR_PANE if m.far else GLOSS)
    screen = lambda at: at.y < 1.06 - 0.33 * abs(at.x)  # noqa: E731
    rear = lambda at: at.y < -0.9  # noqa: E731
    for outline, view, where in ((SCREEN, 'front', screen), (BACK, 'back', rear)):
        body.ink(body.region(outline, view, both=False, facing=0.15, where=where), FAR_PANE if m.far else GLOSS)
    if m.far:
        return
    for pane in PANES:
        m.add('glass', tidy_flat(body.lift(body.region(pane, 'side'), 0.006, GLASS, thick=0.004), 2.0), 60)
    front = whole([(0, 0.946), (0.35, 0.936), (0.575, 0.922), (0.608, 0.922, 0.02), (0.474, 1.228, 0.04), (0.30, 1.256), (0, 1.268)])
    back = whole([(0, 0.988), (0.42, 0.982), (0.548, 0.975, 0.03), (0.458, 1.228, 0.04), (0.28, 1.246), (0, 1.254)])
    for outline, view, where in ((front, 'front', screen), (back, 'back', rear)):
        m.add('glass', tidy_flat(body.lift(body.region(outline, view, both=False, facing=0.15, where=where), 0.006, GLASS, thick=0.004), 2.0), 60)


def livery(m, body):
    """Three bars that lean back over the side behind the door."""
    for k, colour in enumerate((NAVY, SIGNAL, ORANGE)):
        foot = 0.02 - 0.150 * k
        bar_ = [(foot, 0.30), (foot - 0.42, 0.852), (foot - 0.55, 0.852), (foot - 0.13, 0.30)]
        if m.far:
            body.print(bar_, 'side', colour)
        else:
            painted(m, body, body.region(bar_, 'side'), 0.006, colour, 'trim')


def face(m, body):
    """Wide lamps under the bonnet's edge, the low grille between them, and the deep bumper with its mouth and two round lamps."""
    grille = whole([(0, 0.654), (0.335, 0.650), (0.298, 0.566), (0, 0.564)])
    mouth = whole([(0, 0.492), (0.42, 0.476, 0.02), (0.375, 0.298, 0.03), (0, 0.292)])
    if m.far:
        body.print(grille, 'front', BLACK, both=False)
        body.print(mouth, 'front', BLACK, both=False)
        painted(m, body, body.region(LAMP, 'front', facing=0.05), 0.006, WARM, 'lamp.head')
        return
    body.sink(body.region(grille, 'front', both=False), 0.030, BLACK, PAINT)
    m.add('painted', box((0.075, 0.03, 0.075), (0, 2.030, 0.610), PAINT))
    for z in (0.592, 0.628):
        m.add('trim', box((0.58, 0.012, 0.009), (0, 2.026, z), RIB), casts=False)
    body.sink(body.region(mouth, 'front', both=False), 0.075, BLACK, PAINT)
    duct = [(0.612, 0.398), (0.772, 0.408), (0.755, 0.360), (0.680, 0.318, 0.03), (0.610, 0.318, 0.01)]
    body.sink(body.region(duct, 'front', facing=0.1), 0.030, BLACK, PAINT)
    painted(m, body, body.region(LAMP, 'front', facing=0.05), 0.005, HOUSING, 'trim', bevel=0.002)
    painted(m, body, body.region(BEAM, 'front', facing=0.05), 0.012, WARM, 'lamp.head', bevel=0.003)
    painted(m, body, body.region(CORNER, 'front', facing=0.05), 0.012, CLEAR, 'trim', bevel=0.003)
    painted(m, body, body.region([(0.598, 0.468), (0.772, 0.476, 0.01), (0.784, 0.452), (0.776, 0.424, 0.01), (0.612, 0.422)], 'front', facing=0.05), 0.010, ORANGE, 'trim', bevel=0.003)
    # The round lamps, each in a boss of the bumper that stands forward of it.
    boss = lathe([(0, -0.08), (0.112, -0.08), (0.108, 0.0), (0.094, 0.010), (0, 0.010)], 14, PAINT, axis=1)
    bmesh.ops.rotate(boss, verts=boss.verts[:], cent=(0, 0, 0), matrix=Matrix.Rotation(-0.24, 3, 'Z'))
    m.add('painted', mirrored(move(boss, (0.500, ahead(body, 0.500, 0.372) + 0.002, 0.372))), 40)
    eye(m, 'lamp.head', body, 0.500, 0.372, 0.074, WARM, BRIGHT, out=0.014, sides=14, turn=0.24)
    laid(m, body, [[(0.350, 0.556), (0.500, 0.554), (0.650, 0.552), (0.790, 0.558)], [(-0.350, 0.556), (-0.500, 0.554), (-0.650, 0.552), (-0.790, 0.558)]], 'front', width=0.010, proud=0.006, off=0.0015)


def tail(m, body):
    """Wide lamps, red over clear, the exhaust and the lip of the bumper."""
    if m.far:
        painted(m, body, body.region(TAIL, 'back', facing=0.05), 0.006, RED, 'lamp.tail')
        return
    painted(m, body, body.region(TAIL, 'back', facing=0.05), 0.005, HOUSING, 'trim', bevel=0.002)
    painted(m, body, body.region(REDS, 'back', facing=0.05), 0.012, RED, 'lamp.tail', bevel=0.003)
    painted(m, body, body.region([(0.380, 0.650), (0.380, 0.690), (0.490, 0.690), (0.490, 0.649)], 'back'), 0.012, WHITE, 'lamp.reverse', bevel=0.003)
    painted(m, body, body.region([(0.498, 0.649), (0.498, 0.690), (0.722, 0.690), (0.744, 0.660), (0.633, 0.649)], 'back', facing=0.05), 0.012, CLEAR, 'trim', bevel=0.003)
    laid(m, body, [[(0.541, 0.779), (0.560, 0.840), (0.566, 0.900)], [(-0.541, 0.779), (-0.560, 0.840), (-0.566, 0.900)], [(0.372, 0.634), (0.377, 0.606)], [(-0.372, 0.634), (-0.377, 0.606)], [(-0.775, 0.612), (-0.60, 0.602), (0, 0.602), (0.60, 0.602), (0.775, 0.612)]], 'back', width=0.009, proud=0.007, off=0.0015)
    exhaust(m, (-0.27, -1.95, 0.235), (-0.27, -2.225, 0.250), 0.050, METAL)


def flanks(m, body):
    """The doors, a moulding along them, the skirt under them, handles, repeaters and the filler's flap."""
    if m.far:
        return
    seam = dict(width=0.009, proud=0.006, off=0.0015)
    laid(m, body, [[(0.780, 0.850), (0.815, 0.766), (0.853, 0.590), (0.868, 0.290)], [(-0.475, 0.878), (-0.520, 0.800), (-0.532, 0.746), (-0.505, 0.500), (-0.440, 0.330), (-0.350, 0.272)], [(0.868, 0.280), (-0.350, 0.266)]], **seam)
    laid(m, body, [[(1.545, 0.572), (1.830, 0.560)], [(-1.545, 0.572), (-1.840, 0.590)]], **seam)
    laid(m, body, [[(-1.593, 0.822), (-1.632, 0.720), (-1.450, 0.710), (-1.402, 0.812), (-1.593, 0.822)]], both=False, **seam)
    laid(m, body, [[(0.840, 0.556), (-0.484, 0.553)], [(-0.520, 0.553), (-0.850, 0.555)]], width=0.026, proud=0.012, colour=PAINT, off=0.002, part='painted')
    skirt = prism(rounded([(0.800, 0.175), (0.852, 0.180, 0.01), (0.868, 0.205, 0.01), (0.862, 0.235, 0.01), (0.825, 0.268)], 2), -0.888, 0.888, PAINT, FRONT)
    m.add('painted', mirrored(skirt), 50)
    oval_ = [(-0.352 + 0.078 * math.cos(math.pi * k / 6), 0.743 + 0.030 * math.sin(math.pi * k / 6)) for k in range(12)]
    body.sink(body.region(oval_, 'side'), 0.012, NIGHT, PAINT)
    chip(m, 'painted', mirrored(soften(box((0.026, 0.120, 0.026), (0.795, -0.350, 0.749), PAINT), 0.006, 1)))
    painted(m, body, body.region([(0.905, 0.690, 0.012), (0.905, 0.722, 0.012), (0.985, 0.724, 0.012), (0.985, 0.692, 0.012)], 'side'), 0.010, ORANGE, 'trim', bevel=0.003)


def bonnet(m, body):
    """The scoop in the bonnet, two slotted vents before it, and the bonnet's edge."""
    hood_scoop(m, body, [(0.345, 1.430), (0.330, 1.120), (0.200, 1.060)], [(0.272, 1.375, 0.058), (0.225, 1.150, 0.028), (0.150, 1.085, 0.006)], (0.238, 0.010, 0.048), PAINT)
    if m.far:
        return
    for k in (0, 1):
        y = 1.528 + 0.062 * k
        body.print([(0.372 - 0.006 * k, y + 0.012), (0.372 - 0.006 * k, y + 0.038), (0.535, y - 0.010), (0.535, y - 0.036)], 'top', BLACK, facing=0.2)
    laid(m, body, [[(0.335, 1.665), (0.360, 1.545), (0.375, 1.530), (0.545, 1.468), (0.560, 1.480), (0.556, 1.610), (0.540, 1.622), (0.335, 1.665)]], 'top', width=0.008, proud=0.006, off=0.0015)
    laid(m, body, [[(0.650, 1.880), (0.652, 1.750), (0.672, 1.400), (0.690, 1.050), (0.690, 0.86)]], 'top', width=0.009, proud=0.006, off=0.0015)
    laid(m, body, [[(-0.648, 0.696), (-0.450, 0.680), (-0.350, 0.666), (0.350, 0.666), (0.450, 0.680), (0.648, 0.696)]], 'front', width=0.010, proud=0.006, off=0.0015)


def spoiler(m, body):
    """The tall wing: a blade between two plates that sweep up from a lip along the edge of the boot."""
    if m.far:
        m.add('painted', box((1.06, 0.20, 0.030), (0, -1.985, 1.175), PAINT))
        m.add('painted', mirrored(prism([(-2.10, 1.190), (-1.87, 1.205), (-1.52, 0.930), (-2.04, 0.920)], 0.52, 0.56, PAINT)))
        return
    blade = prism(rounded([(-1.875, 1.170, 0.012), (-1.98, 1.156), (-2.105, 1.166, 0.004), (-2.110, 1.180, 0.004), (-1.98, 1.192), (-1.885, 1.196, 0.012)], 2), -0.508, 0.508, PAINT)
    m.add('painted', blade, 40)
    # Each plate leans outwards as it comes down and turns into the lip.
    levels = ((1.200, 0.496, -2.108, -1.870), (1.120, 0.514, -2.100, -1.800), (1.030, 0.538, -2.078, -1.690), (0.965, 0.562, -2.052, -1.580), (0.900, 0.586, -2.030, -1.470))
    rings = []
    for z, x, rear, front in levels:
        rings.append([Vector((x - 0.013, rear, z)), Vector((x + 0.013, rear, z)), Vector((x + 0.020, (rear + front) / 2, z)), Vector((x + 0.006, front, z)), Vector((x - 0.006, front, z)), Vector((x - 0.018, (rear + front) / 2, z))])
    plate = sweep(rings, PAINT)
    bmesh.ops.recalc_face_normals(plate, faces=plate.faces[:])
    m.add('painted', mirrored(plate), 50)
    rings = []
    for k in range(9):
        x = -0.60 + 0.15 * k
        y = -2.080 + 0.16 * x * x
        z = DECK(-2.05) + 0.004 - 0.09 * x * x
        rings.append([Vector((x, y + 0.36, z + 0.002)), Vector((x, y + 0.04, z + 0.026)), Vector((x, y - 0.008, z + 0.022)), Vector((x, y - 0.014, z - 0.016)), Vector((x, y + 0.05, z - 0.085)), Vector((x, y + 0.36, z - 0.05))])
    lip = sweep(rings, PAINT)
    bmesh.ops.recalc_face_normals(lip, faces=lip.faces[:])
    m.add('painted', lip, 40)
    m.add('lamp.tail', soften(box((0.30, 0.016, 0.018), (0, -2.096, above(body, 0, -2.05) + 0.007), RED), 0.004, 1))


def fittings(m, body):
    """Mirrors, wipers, an aerial and the flaps behind the wheels."""
    shell_ = box((0.205, 0.110, 0.122), (0.862, 0.595, 0.952), PAINT)
    for v in shell_.verts:
        if v.co.y > 0.595:
            v.co.x = 0.850 + (v.co.x - 0.862) * 0.80
            v.co.z = 0.950 + (v.co.z - 0.952) * 0.74
    m.add('painted', mirrored(soften(shell_, 0.030, 2)), 60)
    m.add('trim', mirrored(box((0.165, 0.006, 0.086), (0.862, 0.5385, 0.952), '#8fa3ad')))
    m.add('painted', mirrored(bar((0.700, 0.640, 0.905), (0.800, 0.612, 0.930), 0.085, 0.045, PAINT)))
    laid(m, body, [[(-0.02, 0.938), (0.22, 0.944), (0.50, 0.932)], [(-0.47, 0.934), (-0.25, 0.944), (-0.06, 0.938)]], 'front', width=0.020, proud=0.016, colour=BLACK)
    laid(m, body, [[(0.02, 1.000), (-0.18, 1.004), (-0.36, 1.012)]], 'back', width=0.018, proud=0.016, colour=BLACK)
    aerial(m, (-0.30, -0.92, ROOF(-0.92) - 0.026), 0.32)
    for y in (FRONT_AXLE - 0.392, REAR_AXLE - 0.392):
        flap = prism([(0.640, 0.100), (0.865, 0.100), (0.868, 0.300), (0.640, 0.300)], y - 0.012, y, BLACK, FRONT)
        m.add('trim', mirrored(flap))


def build(m):
    far = m.far
    body = far_skin(cage(far), PAINT) if far else Skin(cage(far), PAINT)
    m.skins += [body]
    glass(m, body)
    livery(m, body)
    bonnet(m, body)
    arches([body.solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.55, far=far, steps=14, **ARCH)
    face(m, body)
    tail(m, body)
    flanks(m, body)
    spoiler(m, body)
    m.add('painted', tidy_flat(body.solid, 14 if far else 4.0), 80 if far else 50)
    # The scoop in the roof makes way for a tent.
    hood_scoop(m, body, [(0.150, 0.075), (0.140, -0.300), (0.090, -0.360)], [(0.118, 0.030, 0.070), (0.105, -0.220, 0.045), (0.070, -0.320, 0.008)], (0.105, 0.014, 0.058), CARBON, 'cargo')
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=22, grooves=0, shoulder=0.030), race_rim, colour=GOLD, spokes=8, twin=0.046, thin=0.014, hub=0.070, sunk=0.03, nut='#3a3d3f')
    plate_holder(m, (0, 2.205, 0.436), 1, GLOSS, (0.52, 0.12))
    plate_holder(m, (0, -2.182, 0.428), -1, GLOSS, (0.54, 0.13))
    m.point('hitch', (0, -2.3, 0.27), (0, 0, 180))
    m.point('winch', (0, 2.25, 0.25))
    m.point('lamp.beam', (0, 2.12, 0.62))
    m.point('seat', (-0.37, -0.12, 0.72))
    m.point('rack', (0, -0.42, 1.372))
    m.point('flag', (0.50, -1.99, 1.198))
    m.point('teddy', (-0.28, -0.42, 1.360))
    if not far:
        fittings(m, body)


make('garage', build, __file__)
