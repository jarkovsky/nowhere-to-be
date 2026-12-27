# The rally car: a short five-door hatchback as wide as the rules allow, its wings great open
# boxes over the wheels, with a deep splitter under a square mouth, vents down its bonnet, a scoop on its roof and a
# wing of two storeys over its tail.
# Blender -b --factory-startup -P models/rallycar.py
import math
import os
import sys

import bmesh
from mathutils import Vector
from mathutils.kdtree import KDTree

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import above, ahead, between, chip, coupe_cage, far_skin, flank, hood_scoop, laid, painted, through, uprights  # noqa: E402
from kit.vehicle.cars import plate_holder, stand_wheels  # noqa: E402
from kit.vehicle.skin import FAR_PANE, Skin, curve, finer, tidy_flat, whole  # noqa: E402

PAINT = '#ffffff'
# The two colours of its patches, which must sit well beside every paint there is.
CREAM, NAVY = '#efe6d2', '#27304a'
GLASS, GLOSS = '#16232a', '#121518'
CARBON, BLACK, MESH, HOUSING = '#33373c', '#131618', '#3b4045', '#1f2428'
CLEAR, METAL, RIMS = '#c3cbcc', '#a9aeac', '#e4ddcc'

FRONT_AXLE, REAR_AXLE, TRACK = 1.315, -1.315, 0.815
RADIUS, TYRE, RIM = 0.325, 0.225, 0.205

# --- The body -------------------------------------------------------------------------------
# The belts round the right half, from the middle of the nose to the middle of the tail, corner for corner: four
# steps across the nose, the front wing (its end folded square, behind the wheel), the doors,
# the rear wing, and four across the tail.
ACROSS = 4
# Seen from above: the outline of the bumpers and the wings, and that of the doors between them.
Y = [2.085, 2.075, 2.035, 1.945, 1.790, 1.620, 1.315, 1.000, 0.868, 0.848, 0.420, -0.060, -0.420, -0.600, -0.820, -1.020, -1.310, -1.620, -1.860, -1.985, -2.025, -2.045, -2.050]


def belt(xs, zs, back=None):
    """One belt: how far out and how high each corner is, and how far each stands back (towards the
    middle of the car) from the outline Y."""
    back = back or [0.0] * len(Y)
    return [(x, y - (b if y > 0 else -b), z) for x, y, z, b in zip(xs, Y, zs, back)]


def cage(far):
    end = lambda front, back: list(front) + [0.0] * 13 + list(back)  # noqa: E731
    rows = [
        belt([0, .24, .47, .69, .83, .875, .885, .885, .87, .735, .735, .735, .735, .74, .83, .87, .875, .86, .79, .60, .41, .20, 0],
             [.17, .17, .17, .17, .17, .18, .19, .20, .21, .225, .225, .225, .225, .225, .23, .24, .25, .26, .27, .27, .27, .27, .27],
             end((.06, .06, .06, .06, .05), (.05, .07, .08, .08, .08))),
        belt([0, .25, .49, .715, .865, .915, .925, .925, .915, .770, .772, .772, .770, .775, .885, .925, .930, .915, .855, .665, .45, .22, 0],
             [.25, .25, .25, .25, .26, .27, .28, .29, .30, .31, .31, .31, .31, .31, .31, .32, .33, .34, .35, .35, .35, .35, .35],
             end((.02, .02, .02, .02, .015), (.015, .03, .03, .03, .03))),
        belt([0, .25, .50, .73, .885, .930, .940, .940, .932, .790, .792, .792, .790, .797, .905, .938, .944, .932, .885, .700, .47, .235, 0],
             [.40, .40, .40, .40, .42, .43, .44, .45, .46, .46, .46, .46, .46, .46, .46, .47, .48, .48, .48, .48, .48, .48, .48],
             end((0, 0, 0, 0, 0), (0, 0, 0, 0, 0))),
        belt([0, .25, .50, .73, .880, .930, .940, .940, .932, .798, .800, .800, .800, .812, .905, .938, .944, .932, .888, .720, .47, .235, 0],
             [.52, .52, .52, .53, .56, .60, .64, .66, .66, .63, .63, .63, .63, .63, .63, .64, .65, .65, .65, .650, .652, .652, .652],
             end((.004, .004, .006, .012, .02), (0, .005, .010, .015, .018))),
        belt([0, .245, .48, .690, .845, .915, .930, .932, .930, .802, .804, .804, .804, .815, .880, .930, .938, .930, .885, .710, .46, .225, 0],
             [.60, .60, .605, .635, .690, .775, .866, .884, .890, .77, .77, .77, .77, .775, .775, .808, .830, .806, .790, .735, .690, .682, .680],
             end((.012, .012, .02, .045, .06), (.004, .015, .070, .098, .105))),
        belt([0, .240, .455, .620, .760, .790, .792, .792, .794, .802, .803, .802, .802, .806, .812, .805, .800, .782, .722, .605, .44, .22, 0],
             [.655, .655, .66, .700, .745, .800, .885, .900, .902, .885, .87, .87, .88, .885, .89, .885, .868, .838, .826, .846, .878, .89, .89],
             end((.022, .022, .035, .085, .10), (.05, .12, .145, .15, .15))),
        belt([0, .225, .420, .565, .690, .720, .734, .748, .764, .774, .788, .790, .788, .786, .780, .772, .762, .745, .695, .580, .43, .215, 0],
             [.740, .738, .735, .760, .805, .850, .902, .916, .916, .914, .922, .940, .955, .965, .972, .982, .990, .995, 1.00, 1.03, 1.04, 1.045, 1.045],
             end((.13, .13, .14, .16, .15), (.11, .16, .165, .165, .165))),
    ]
    foot = [(0, 1.170, .985), (.22, 1.155, .982), (.44, 1.105, .972), (.60, 1.030, .955), (.690, .935, .930), (.718, .880, .918), (.734, .840, .914), (.748, .790, .912), (.764, .740, .908), (.768, .690, .910),
            (.774, .380, .930), (.772, -.050, .965), (.768, -.400, .995), (.764, -.600, 1.012), (.758, -.800, 1.030), (.748, -1.000, 1.046), (.733, -1.210, 1.062), (.708, -1.420, 1.080), (.655, -1.600, 1.095), (.54, -1.700, 1.10), (.38, -1.750, 1.105), (.19, -1.775, 1.108), (0, -1.780, 1.108)]
    head = [(0, .360, 1.352), (.18, .355, 1.350), (.36, .340, 1.345), (.49, .305, 1.336), (.550, .255, 1.332), (.560, .205, 1.350), (.563, .150, 1.368), (.565, .095, 1.384), (.566, .040, 1.395), (.567, -.020, 1.402),
            (.568, -.190, 1.408), (.568, -.380, 1.410), (.567, -.560, 1.410), (.566, -.700, 1.410), (.565, -.840, 1.409), (.564, -.980, 1.407), (.561, -1.120, 1.402), (.556, -1.270, 1.388), (.545, -1.420, 1.355), (.42, -1.470, 1.350), (.28, -1.490, 1.352), (.14, -1.500, 1.354), (0, -1.502, 1.354)]
    out = {5: .006, 6: .010, 7: .012, 8: .013, 9: .014, 10: .016, 11: .018, 12: .018, 13: .018, 14: .018, 15: .018, 16: .016, 17: .012, 18: .006}
    glass = lambda share: [(x + out.get(c, 0) * 4 * share * (1 - share), y, z) for c, (x, y, z) in enumerate(between(foot, head, share))]  # noqa: E731
    eaves = [  # just under the edge of the roof, where the windows end
(x + (.028 if 5 <= c <= 17 else .014 if c in (4, 18) else 0), y + (.022 if c < 3 else .020 if c == 3 else .014 if c == 4 else -.012 if c == 18 else -.02 if c > 18 else 0), z - (.042 if 5 <= c <= 17 else .026 if c in (4, 18) else .020 if c in (3, 19) else .016))
        for c, (x, y, z) in enumerate(head)
    ]
    rows += [foot, glass(0.5), eaves, head]

    def lid(x, y, s, u):
        edge = head[4][2]
        z = curve(*[(p[1], p[2]) for p in head[4:19]])(y)
        return z + 0.036 * (1 - u**2.4) * min(1.0, 0.35 + 4 * s * (1 - s))

    wings = lambda y: 1.0 if 0.8 < y < 1.5 or y < -0.75 else 0.6 if y > 0 else 0.0  # noqa: E731
    if far:
        # A few of the belts and of the corners in each carry the shape from far off.
        keep = (0, 2, 4, 6, 8, 9, 11, 13, 15, 17, 18, 20, 22)
        return coupe_cage([[rows[n][c] for c in keep] for n in (0, 2, 4, 5, 6, 7, 9, 10)], 2, lid)
    made = coupe_cage(rows, ACROSS, lid, sharp={3: lambda y: 1.0 if y < -1.95 else 0.0, 4: wings, 5: lambda y: 0.8 if y > 1.99 else 0.3 if y > 0.8 else 0.5 if y < -1.2 else 0.0, 6: lambda y: 0.35 if -1.7 < y < 0.8 else 0.0, 10: 0.35})
    uprights(made, rows, [(8, 0, 5, 1.0), (9, 0, 5, 1.0)])
    return through(made, 0.2)


def creases(body, frame, sharper=28):
    """Along its folds the skin is lit by the flat faces on either side, each its own way, so that they stay crisp."""
    fine = finer(frame, 3)
    fine.normal_update()
    spots = [at for e in fine.edges if len(e.link_faces) == 2 and math.degrees(e.calc_face_angle()) > sharper for at in (e.verts[0].co.copy(), (e.verts[0].co + e.verts[1].co) / 2, e.verts[1].co.copy())]
    fine.free()
    tree = KDTree(len(spots))
    for k, at in enumerate(spots):
        tree.insert(at, k)
    tree.balance()
    smooth = body.normal
    body.normal = lambda at, within=0.06: None if tree.find(at)[2] < 0.012 else smooth(at, within)


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WINDOWS = [(0.800, 0.926, 0.01), (0.612, 1.086), (0.408, 1.206), (0.170, 1.308), (-0.074, 1.358), (-0.312, 1.367), (-0.665, 1.357), (-0.982, 1.334), (-1.130, 1.318, 0.03), (-1.254, 1.271), (-1.376, 1.200), (-1.448, 1.143, 0.012), (-1.418, 1.128), (-1.194, 1.058), (-0.935, 1.040), (-0.249, 0.978), (0.780, 0.904, 0.01)]
PANES = [
    [(0.668, 0.936, 0.01), (0.545, 1.092), (0.392, 1.182), (0.165, 1.284), (-0.074, 1.334), (-0.252, 1.342, 0.01), (-0.178, 0.997, 0.01)],
    [(-0.338, 1.010, 0.01), (-0.385, 1.342, 0.01), (-0.665, 1.334), (-0.885, 1.318, 0.01), (-0.925, 1.062, 0.01)],
]
# The last side window is a scoop of carbon that cools the engine's battery.
QUARTER = [(-0.905, 1.328, 0.02), (-1.000, 1.330), (-1.125, 1.314, 0.03), (-1.250, 1.266), (-1.370, 1.195), (-1.428, 1.146, 0.012), (-1.194, 1.066), (-0.952, 1.048, 0.02), (-0.888, 1.230)]
SCREEN = whole([(0, 0.962), (0.387, 0.955), (0.60, 0.938), (0.688, 0.930, 0.02), (0.640, 1.075), (0.548, 1.310, 0.02), (0.29, 1.332), (0, 1.336)])
SCREEN_PANE = whole([(0, 0.982), (0.387, 0.975), (0.59, 0.958), (0.652, 0.952, 0.02), (0.606, 1.090), (0.560, 1.206), (0.31, 1.240), (0, 1.252)])
HATCH = whole([(0, 0.924), (0.353, 0.920), (0.600, 0.992), (0.660, 1.030), (0.646, 1.146), (0.600, 1.262), (0.535, 1.318, 0.02), (0.30, 1.330), (0, 1.334)])
HATCH_PANE = whole([(0, 1.140), (0.50, 1.130, 0.03), (0.596, 1.152, 0.03), (0.545, 1.262, 0.03), (0.40, 1.292), (0, 1.302)])
PILLAR = [(-1.330, 1.250), (-1.461, 1.318), (-1.602, 1.180), (-1.80, 1.053), (-1.80, 0.995), (-1.724, 1.028), (-1.530, 1.146)]
LAMP = [(0.424, 0.608), (0.499, 0.648), (0.655, 0.703), (0.722, 0.754), (0.815, 0.796), (0.868, 0.800), (0.862, 0.746), (0.848, 0.640), (0.745, 0.588), (0.602, 0.535)]
BROW = [(0.452, 0.610), (0.505, 0.637), (0.655, 0.690), (0.725, 0.740), (0.812, 0.778), (0.840, 0.744), (0.828, 0.690), (0.802, 0.690), (0.796, 0.732), (0.735, 0.712), (0.655, 0.664), (0.520, 0.618)]
BEAM = [(0.548, 0.596), (0.600, 0.560), (0.742, 0.608), (0.786, 0.640), (0.780, 0.690), (0.660, 0.646)]
TAIL_BACK = [(0.353, 0.920), (0.475, 0.952), (0.612, 0.986), (0.90, 0.985), (0.90, 0.836), (0.742, 0.836), (0.610, 0.842), (0.562, 0.856), (0.353, 0.894)]
TAIL_SIDE = [(-1.382, 0.879, 0.01), (-1.445, 0.921), (-1.700, 0.982), (-1.95, 1.0), (-1.95, 0.838), (-1.790, 0.842), (-1.660, 0.850), (-1.411, 0.868, 0.01)]


# What belongs to one end of the car must not land on the wings at the other.
AHEAD = dict(facing=0.05, where=lambda at: at.y > 1.4)
BEHIND = dict(facing=0.05, where=lambda at: at.y < -1.3)


def glass(m, body):
    screen = lambda at: at.y > 0.2 and at.z > 0.9 and at.y < 1.30 - 0.55 * abs(at.x)  # noqa: E731
    rear = lambda at: at.y < -1.3  # noqa: E731
    dark = FAR_PANE if m.far else GLOSS
    body.ink(body.region(WINDOWS, 'side'), dark)
    body.ink(body.region(SCREEN, 'front', both=False, facing=0.12, where=screen), dark)
    body.ink(body.region(HATCH, 'back', both=False, facing=0.10, where=rear), dark)
    if m.far:
        return
    body.ink(body.region(PILLAR, 'side', facing=0.2), GLOSS)
    for pane in PANES:
        m.add('glass', tidy_flat(body.lift(body.region(pane, 'side'), 0.006, GLASS, thick=0.004), 5.0), 60)
    for pane, view, where in ((SCREEN_PANE, 'front', screen), (HATCH_PANE, 'back', rear)):
        m.add('glass', tidy_flat(body.lift(body.region(pane, view, both=False, facing=0.12, where=where), 0.006, GLASS, thick=0.004), 5.0), 60)
    painted(m, body, body.region(QUARTER, 'side'), 0.014, CARBON, 'trim', flat=4.0)


def livery(m, body):
    """Calm patches in two colours: a band up the bonnet and over the roof between darker ones, a broad
    dark sweep over the doors with a pale line along it, a blank round board, and a pale panel on the tail."""
    def patch_(outline, view, colour, **how):
        painted(m, body, body.region(outline, view, **how), 0.005, colour, 'trim', flat=3.5)

    sweep_ = [(0.300, 0.350), (0.020, 0.600), (-0.260, 0.600), (-0.560, 0.905), (-0.960, 0.945), (-0.610, 0.590), (-0.700, 0.500), (-0.700, 0.350)]
    if m.far:
        # Fewer patches, and prouder ones: the far skin is too coarse for a thin one to lie on it.
        for outline, view, colour, both in (
            ([(0.300, 0.350), (0.020, 0.600), (-0.260, 0.600), (-0.560, 0.905), (-0.960, 0.945), (-0.610, 0.590), (-0.610, 0.350)], 'side', NAVY, True),
            (whole([(0, 1.90), (0.18, 1.90), (0.29, 1.22), (0, 1.25)]), 'top', CREAM, False),
            (whole([(0, 0.872), (0.52, 0.848), (0.45, 0.728), (0, 0.724)]), 'back', CREAM, False),
        ):
            m.add('trim', tidy_flat(body.lift(body.region(outline, view, both=both), 0.012, colour, thick=0.010), 4.0), 80, casts=False)
        return
    patch_(sweep_, 'side', NAVY)
    patch_(stroke([(0.340, 0.350), (0.036, 0.628), (-0.246, 0.628), (-0.543, 0.930)], 0.034), 'side', CREAM)
    disc = [(0.480 + 0.135 * math.cos(math.pi * k / 10), 0.675 + 0.135 * math.sin(math.pi * k / 10)) for k in range(20)]
    patch_(disc, 'side', CREAM)
    fold = lambda at: at.z < 0.955  # noqa: E731
    patch_(whole([(0, 1.935), (0.180, 1.928), (0.290, 1.190), (0, 1.235)]), 'top', CREAM, both=False, where=fold)
    patch_([(0.202, 1.926), (0.310, 1.186), (0.470, 1.120), (0.545, 1.080), (0.400, 1.500), (0.300, 1.910)], 'top', NAVY, where=fold)
    patch_(whole([(0, 0.27), (0.225, 0.27), (0.225, -1.40), (0, -1.40)]), 'top', CREAM, both=False)
    patch_([(0.245, 0.27), (0.330, 0.27), (0.330, -1.38), (0.245, -1.38)], 'top', NAVY)
    patch_(whole([(0, 0.872), (0.535, 0.848), (0.490, 0.742, 0.02), (0.44, 0.728), (0, 0.724)]), 'back', CREAM, both=False)
    # The bumper below its fold, round to the wheels.
    low = whole([(0, 0.640), (0.560, 0.642), (0.700, 0.690), (0.80, 0.740), (0.87, 0.763), (0.96, 0.774), (0.96, 0.420), (0.82, 0.420), (0.668, 0.392), (0.612, 0.540), (0.270, 0.570), (0, 0.569)])
    round_ = body.region(low, 'back', both=False, facing=0.35, where=BEHIND['where']) + body.region([(-1.712, 0.774), (-1.830, 0.774), (-1.890, 0.763), (-2.10, 0.70), (-2.10, 0.420), (-1.712, 0.420)], 'side', facing=0.35, where=BEHIND['where'])
    painted(m, body, list(dict.fromkeys(round_)), 0.005, NAVY, 'trim', flat=3.5)
    patch_([(0.505, 0.315), (0.490, 0.450), (0.462, 0.545), (0.600, 0.510), (0.748, 0.565), (0.795, 0.590), (0.800, 0.500), (0.765, 0.400), (0.690, 0.330), (0.600, 0.312)], 'front', NAVY, facing=0.2, where=AHEAD['where'])


def face(m, body):
    """The square mouth in its black frame, that leans out over it like a brow, and the lamps drawn back into the wings."""
    frame = whole([(0, 0.616), (0.198, 0.614), (0.388, 0.606), (0.430, 0.530), (0.463, 0.450), (0.485, 0.262), (0, 0.262)])
    mouth = whole([(0, 0.516), (0.410, 0.505, 0.01), (0.385, 0.284, 0.01), (0, 0.290)])
    if m.far:
        body.print(frame, 'front', BLACK, both=False)
        painted(m, body, body.region(LAMP, 'front', **AHEAD), 0.006, WARM, 'lamp.head', flat=5.0)
        return
    body.print(frame, 'front', CARBON, both=False)
    slot = [(0.424, 0.470), (0.436, 0.470), (0.462, 0.300), (0.408, 0.300)]
    body.sink(body.region(slot, 'front'), 0.020, BLACK, BLACK)
    body.sink(body.region(mouth, 'front', both=False), 0.035, BLACK, GLOSS)
    # The mesh in the mouth: a few bars each way, enough to catch the light.
    for z in (0.330, 0.375, 0.420, 0.465):
        rings = [[Vector((x, ahead(body, x, z) - 0.022, z - 0.004)), Vector((x, ahead(body, x, z) - 0.014, z)), Vector((x, ahead(body, x, z) - 0.022, z + 0.004))] for x in (-0.40, 0, 0.40)]
        chip(m, 'trim', _closed(sweep(rings, MESH)))
    for k in range(-4, 5):
        x = 0.082 * k
        rings = [[Vector((x - 0.004, ahead(body, x, z) - 0.024, z)), Vector((x + 0.004, ahead(body, x, z) - 0.024, z)), Vector((x, ahead(body, x, z) - 0.016, z))] for z in (0.280, 0.515)]
        chip(m, 'trim', _closed(sweep(rings, MESH)))
    painted(m, body, body.region(LAMP, 'front', **AHEAD), 0.005, HOUSING, 'trim', flat=5.0)
    painted(m, body, body.region(BROW, 'front', **AHEAD), 0.011, WARM, 'lamp.head', bevel=0.002, flat=5.0)
    painted(m, body, body.region(BEAM, 'front', **AHEAD), 0.011, WARM, 'lamp.head', bevel=0.004, flat=5.0)


def _closed(solid):
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    return solid


def splitter(m):
    """The deep chin under the nose, which runs round to the front wheels, with an edge in the driver's colour."""
    half = [(0, 2.165), (0.30, 2.153), (0.56, 2.118), (0.755, 2.040), (0.885, 1.900), (0.950, 1.695)]
    line = [(-x, y) for x, y in half[:0:-1]] + half
    if m.far:
        m.add('trim', prism(whole(half[::2] + [half[-1], (0, 1.70)]), 0.135, 0.265, CARBON, ABOVE))
        return
    for part, colour, section in (('trim', CARBON, [(-0.16, 0.135), (-0.006, 0.135), (0.0, 0.142), (0.0, 0.236), (-0.004, 0.240), (-0.16, 0.240)]), ('painted', PAINT, [(-0.16, 0.239), (0.001, 0.239), (0.001, 0.262), (-0.004, 0.268), (-0.10, 0.290), (-0.16, 0.290)])):
        rings = []
        for k, (x, y) in enumerate(line):
            a, b = line[max(k - 1, 0)], line[min(k + 1, len(line) - 1)]
            way = Vector((-(b[1] - a[1]), b[0] - a[0], 0)).normalized() if 0 < k < len(line) - 1 else Vector((math.copysign(1, x), 0, 0))
            rings.append([Vector((x, y, z)) + way * out for out, z in section])
        m.add(part, _closed(sweep(rings, colour)), 40)


def tail(m, body):
    """Lamps drawn round the corners and joined by a dark red bar, the black foot of the bumper with a vent on either side, and one exhaust in the middle."""
    foot = whole([(0, 0.555), (0.270, 0.556), (0.600, 0.528), (0.655, 0.380), (0.96, 0.420), (0.96, 0.20), (0, 0.20)])
    if m.far:
        body.print(foot, 'back', BLACK, both=False, **BEHIND)
        painted(m, body, body.region([(0.37, 0.90), (0.61, 0.98), (0.90, 0.97), (0.90, 0.79), (0.6, 0.835)], 'back', **BEHIND), 0.006, RED, 'lamp.tail', flat=5.0)
        return
    body.print(foot, 'back', CARBON, both=False, **BEHIND)
    body.sink(body.region([(0.318, 0.546), (0.632, 0.522, 0.02), (0.650, 0.440, 0.02), (0.622, 0.398, 0.02), (0.340, 0.416, 0.02), (0.316, 0.436)], 'back'), 0.035, BLACK, GLOSS)
    for z in (0.448, 0.488):
        rings = [[Vector((x, ahead(body, x, z, -1) + 0.030, z - 0.004)), Vector((x, ahead(body, x, z, -1) + 0.008, z - 0.002)), Vector((x, ahead(body, x, z, -1) + 0.030, z + 0.008))] for x in (0.31, 0.48, 0.65)]
        chip(m, 'trim', mirrored(_closed(sweep(rings, MESH))))
    lamp = lambda at: at.y < -1.2  # noqa: E731
    def round_(back, side):
        return list(dict.fromkeys(body.region(back, 'back', facing=0.42, where=lamp) + body.region(side, 'side', facing=0.42, where=lamp)))

    painted(m, body, round_(TAIL_BACK, TAIL_SIDE), 0.005, HOUSING, 'trim', flat=5.0)
    red_back = [(0.372, 0.902), (0.565, 0.868), (0.612, 0.850), (0.742, 0.842), (0.95, 0.842), (0.95, 0.880), (0.745, 0.880), (0.612, 0.892)]
    red_side = [(-1.95, 0.844), (-1.790, 0.848), (-1.690, 0.855), (-1.640, 0.890), (-1.700, 0.880), (-1.95, 0.880)]
    painted(m, body, round_(red_back, red_side), 0.011, RED, 'lamp.tail', bevel=0.0, flat=5.0)
    painted(m, body, body.region([(-1.425, 0.884), (-1.455, 0.908), (-1.700, 0.966), (-1.700, 0.944), (-1.560, 0.904)], 'side', facing=0.3, where=lamp), 0.011, CLEAR, 'trim', bevel=0.003, flat=5.0)
    painted(m, body, body.region([(0.470, 0.904), (0.480, 0.940), (0.600, 0.970), (0.600, 0.908), (0.560, 0.890)], 'back'), 0.011, WHITE, 'lamp.reverse', bevel=0.003, flat=5.0)
    painted(m, body, body.region(whole([(0, 0.916), (0.351, 0.914), (0.351, 0.897), (0, 0.899)]), 'back', both=False), 0.008, '#8e2a26', 'trim', flat=2.0)
    laid(m, body, [[(-0.566, 0.850), (-0.515, 0.735), (-0.450, 0.714), (0, 0.708), (0.450, 0.714), (0.515, 0.735), (0.566, 0.850)]], 'back', width=0.009, proud=0.007, off=0.0015)
    m.add('trim', pipe([(-0.008, -1.96, 0.372), (-0.008, -2.105, 0.378)], 0.046, METAL, 12), 60)
    m.add('trim', pipe([(-0.008, -2.09, 0.3775), (-0.008, -2.108, 0.3785)], 0.036, BLACK, 12), 60)


def flanks(m, body):
    """The black foot of the side with its shelf, the box before the rear wheel, the intake in the rear wing, doors and handles."""
    if m.far:
        m.add('trim', mirrored(box((0.14, 1.66, 0.05), (0.85, -0.05, 0.225), CARBON)))
        return
    for f in body.solid.faces:  # the back of the front wing is open
        at = f.calc_center_median()
        if 0.840 < at.y < 0.872 and f.normal.y < -0.6 and abs(at.x) > 0.806 and at.z < 0.872:
            f.material_index = ink(BLACK)
    shelf = [(0.90, 0.880), (0.40, 0.930), (-0.30, 0.935), (-0.70, 0.940), (-0.91, 0.930)]
    rings = [[Vector((0.72, y, 0.205)), Vector((x - 0.01, y, 0.205)), Vector((x, y, 0.214)), Vector((x, y, 0.226)), Vector((0.80, y, 0.262)), Vector((0.72, y, 0.262))] for y, x in shelf]
    m.add('trim', mirrored(_closed(sweep(rings, CARBON))), 40)
    # What stands before the rear wheel, from the shelf up to the wing.
    block = []
    for y, out, top in ((-0.52, 0.800, 0.300), (-0.66, 0.862, 0.420), (-0.80, 0.930, 0.485), (-0.925, 0.947, 0.485)):
        block.append([Vector((0.72, y, 0.215)), Vector((out, y, 0.215)), Vector((out + 0.004, y, top - 0.02)), Vector((out - 0.012, y, top)), Vector((0.72, y, top))])
    m.add('trim', mirrored(_closed(sweep(block, CARBON))), 40)
    painted(m, body, body.region([(-0.640, 0.590), (-0.800, 0.690, 0.01), (-0.800, 0.560, 0.01)], 'side'), 0.006, BLACK, 'trim', flat=5.0)
    seam = dict(width=0.009, proud=0.007, off=0.0015)
    laid(m, body, [[(-0.252, 0.972), (-0.219, 0.737), (-0.216, 0.423), (-0.225, 0.300)], [(-1.166, 1.046), (-1.222, 0.955), (-1.205, 0.893)]], **seam)
    # The front door's handle, a blade over a dark hollow.
    body.print([(0.070, 0.748, 0.01), (0.060, 0.778, 0.01), (-0.095, 0.794, 0.01), (-0.100, 0.754, 0.01)], 'side', BLACK)
    chip(m, 'painted', mirrored(bar((flank(body, 0.075, 0.768) + 0.008, 0.075, 0.772), (flank(body, -0.115, 0.768) + 0.010, -0.115, 0.790), 0.014, 0.024, PAINT)))
    for low, high, out in (((1.955, 0.300), (1.760, 0.420), 0.060), ((1.900, 0.400), (1.740, 0.500), 0.045)):
        line = [(low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t**1.4) for t in (0, 0.33, 0.66, 1)]
        m.add('trim', mirrored(_fin(body, line, out)), 50, casts=False)


def _fin(body, points, reach):
    """A dive plane on the corner of the nose, that rises and widens as it runs back."""
    rings = []
    for k, (y, z) in enumerate(points):
        at = Vector((flank(body, y, z), y, z))
        out = body.normal(at) or Vector((1, 0, 0))
        out = Vector((out.x, out.y, 0)).normalized()
        wide = 0.012 + (reach - 0.012) * k / (len(points) - 1)
        rings.append([at - out * 0.03 - Vector((0, 0, 0.008)), at + out * wide - Vector((0, 0, 0.008)), at + out * wide, at - out * 0.03])
    return _closed(sweep(rings, CARBON))


def bonnet(m, body):
    """Two vents on either side with raised rims, an opening in the nose, the catches and the edge of the lid."""
    body.sink(body.region(whole([(0, 2.068), (0.074, 2.064, 0.008), (0.104, 1.992, 0.006), (0, 1.988)]), 'top', both=False), 0.030, BLACK, PAINT)
    for outline, inner in (
        ([(0.550, 1.418), (0.440, 1.452), (0.334, 1.800, 0.02), (0.360, 1.868, 0.02), (0.432, 1.862, 0.02), (0.462, 1.820, 0.02)], [(0.528, 1.444), (0.452, 1.468), (0.354, 1.802, 0.02), (0.374, 1.846, 0.01), (0.424, 1.842, 0.01), (0.444, 1.812, 0.02)]),
        ([(0.690, 0.985), (0.500, 1.120, 0.01), (0.468, 1.215), (0.498, 1.338, 0.02), (0.632, 1.275, 0.02)], [(0.662, 1.030), (0.512, 1.136, 0.01), (0.488, 1.215), (0.512, 1.312, 0.01), (0.616, 1.262, 0.01)]),
    ):
        painted(m, body, body.region(outline, 'top', facing=0.2), 0.012, CARBON, 'trim', bevel=0.007, flat=5.0)
        painted(m, body, body.region(inner, 'top', facing=0.2), 0.0145, BLACK, 'trim', flat=5.0)
    catch = [(0.590 + 0.036 * math.cos(math.pi * k / 4), 1.695 + 0.030 * math.sin(math.pi * k / 4)) for k in range(8)]
    painted(m, body, body.region(catch, 'top'), 0.006, CARBON, 'trim', flat=5.0)
    laid(m, body, [[(-0.655, 1.795), (-0.549, 1.888), (-0.286, 1.936), (0, 1.954), (0.286, 1.936), (0.549, 1.888), (0.655, 1.795)]], 'top', both=False, width=0.009, proud=0.007, off=0.0015)
    laid(m, body, [[(0.655, 1.795), (0.690, 1.620), (0.708, 1.300), (0.716, 1.060)]], 'top', width=0.009, proud=0.007, off=0.0015)


def wing_(m):
    """The wing: a broad lower blade between two outer plates, and a second one above it held by two tall plates."""
    lower = [(-1.700, 1.085), (-1.80, 1.080), (-1.95, 1.102), (-2.092, 1.186), (-2.092, 1.206), (-1.97, 1.146), (-1.82, 1.108), (-1.705, 1.102)]
    upper = [(-1.855, 1.352), (-1.94, 1.350), (-2.04, 1.392), (-2.094, 1.440), (-2.094, 1.458), (-2.01, 1.412), (-1.93, 1.376), (-1.858, 1.370)]
    tall = [(-1.735, 1.150), (-1.775, 1.298), (-1.822, 1.400), (-1.858, 1.440), (-1.900, 1.455), (-2.098, 1.462), (-2.098, 1.105), (-1.92, 1.066), (-1.74, 1.072)]
    outer = [(-1.700, 1.078), (-1.712, 1.176), (-1.800, 1.180), (-1.905, 1.205), (-1.975, 1.255), (-2.025, 1.312), (-2.098, 1.334), (-2.098, 1.118), (-1.90, 1.078)]
    ends = [(-1.720, 1.086), (-1.85, 1.092), (-1.96, 1.150), (-2.05, 1.240), (-2.096, 1.322), (-2.096, 1.296), (-2.04, 1.205), (-1.95, 1.118), (-1.85, 1.078)]
    if m.far:
        for blade_, half, low in ((lower, 0.745, 0), (upper, 0.555, 0)):
            m.add('trim', prism([blade_[0], blade_[3], blade_[4], blade_[7]], -half, half, CARBON))
        m.add('trim', mirrored(prism([(-1.735, 1.080), (-1.820, 1.420), (-2.098, 1.462), (-2.098, 1.090)], 0.548, 0.566, CARBON)))
        m.add('trim', mirrored(prism([(-1.700, 1.080), (-1.720, 1.178), (-2.098, 1.334), (-2.098, 1.110)], 0.742, 0.758, CARBON)))
        return
    m.add('trim', prism(lower, -0.555, 0.555, CARBON), 30)
    m.add('trim', prism(upper, -0.555, 0.555, CARBON), 30)
    m.add('trim', mirrored(prism(rounded([(*p, 0.03) if k in (3, 4) else p for k, p in enumerate(tall)], 2), 0.549, 0.567, CARBON)), 40)
    m.add('trim', mirrored(prism(outer, 0.741, 0.757, CARBON)), 40)
    # Between the plates on either side the blade turns up steeply.
    m.add('trim', mirrored(prism(ends, 0.560, 0.748, CARBON)), 30)
    # The driver's colour along the edge of the lower blade.
    m.add('painted', box((1.090, 0.008, 0.020), (0, -2.0945, 1.196), PAINT))
    # The foot it stands on, out of the back of the roof's edge.
    m.add('trim', mirrored(prism([(-1.60, 1.190), (-1.74, 1.140), (-1.90, 1.105), (-1.90, 1.080), (-1.80, 1.000), (-1.66, 1.090)], 0.520, 0.545, CARBON)), 40)


def fittings(m, body):
    """The mirrors on their bent arms, wipers, an aerial and the flaps behind the wheels."""
    shell_ = box((0.185, 0.115, 0.082), (0.940, 0.462, 1.062), CARBON)
    for v in shell_.verts:
        if v.co.y > 0.46:
            v.co.x = 0.935 + (v.co.x - 0.940) * 0.76
            v.co.z = 1.062 + (v.co.z - 1.062) * 0.70
    m.add('trim', mirrored(soften(shell_, 0.026, 2)), 60)
    m.add('trim', mirrored(box((0.150, 0.006, 0.058), (0.940, 0.4025, 1.062), '#8fa3ad')))
    m.add('trim', mirrored(pipe([(0.79, 0.415, 0.892), (0.862, 0.430, 0.905), (0.898, 0.445, 0.945), (0.902, 0.455, 1.040)], 0.017, CARBON, 6)), 70)
    laid(m, body, [[(-0.02, 0.992), (0.30, 0.995), (0.58, 0.972)], [(-0.56, 0.975), (-0.30, 1.000), (-0.08, 0.992)]], 'front', width=0.018, proud=0.016, colour=BLACK)
    aerial(m, (0.0, -1.18, above(body, 0, -1.18) - 0.010), 0.30)
    for y in (0.925, REAR_AXLE - 0.392):
        rear = y < 0
        flap = prism([(0.655, 0.085), (0.915, 0.085), (0.920, 0.40 if rear else 0.36), (0.655, 0.40 if rear else 0.36)], y - 0.012, y, BLACK, FRONT)
        m.add('trim', mirrored(flap))


def gravel_rim(rim, width, colour):
    """A stout wheel for gravel: a dish with a ring of small windows round its edge, and one nut."""
    lip = width / 2 - 0.022
    solid = lathe([(0, lip - 0.09), (rim + 0.014, lip - 0.09), (rim + 0.014, lip), (rim - 0.008, lip + 0.005), (rim - 0.024, lip - 0.022), (rim * 0.60, lip - 0.014), (rim * 0.36, lip - 0.040), (0, lip - 0.040)], 20, colour)
    for face in solid.faces:
        at = face.calc_center_median()
        out = math.hypot(at.y, at.z)
        if at.x < lip - 0.06 or (rim * 0.62 < out < rim * 0.90 and abs(at.x - lip + 0.017) < 0.004 and round(math.atan2(at.z, at.y) / (math.pi / 10) - 0.5) % 2 == 0):
            face.material_index = ink(BLACK)
    return join(solid, lathe([(0, lip - 0.05), (0.034, lip - 0.05), (0.028, lip - 0.012), (0, lip - 0.010)], 6, '#3a3d3f'))


def build(m):
    far = m.far
    frame = cage(far)
    body = far_skin(frame, PAINT) if far else Skin(frame, PAINT)
    m.skins += [body]
    glass(m, body)
    livery(m, body)
    if not far:
        bonnet(m, body)
    for middle, half, rise in ((1.315, 0.385, 0.500), (-1.298, 0.365, 0.462)):
        arches([body.solid], [(middle, RADIUS)], inner=0.55, far=far, steps=14, half=half, rise=rise, power=2.1)
    if not far:
        # The front wing ends above the sill, with the tyre bare behind it.
        cut(body.solid, mirrored(box((0.20, 0.24, 0.30), (0.906, 0.92, 0.265), BLACK)))
    face(m, body)
    tail(m, body)
    flanks(m, body)
    splitter(m)
    wing_(m)
    m.add('painted', tidy_flat(body.solid, 14 if far else 6.0), 80 if far else 36)
    # The scoop on the roof makes way for a tent.
    hood_scoop(m, body, [(0.165, 0.275), (0.150, -0.190)], [(0.165, 0.262, 0.050), (0.145, -0.175, 0.030)], (0.150, 0.010, 0.040), CARBON, 'cargo')
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(lugs=12, depth=0.014, land=0.66, shoulder=0.034), gravel_rim, colour=RIMS)
    # A rally car drives home on the road, so it has its plates: on the lip over the mouth, and between the vents.
    plate_holder(m, (0, 2.096, 0.562), 1, BLACK, (0.52, 0.10))
    plate_holder(m, (0, -2.062, 0.492), -1, BLACK, (0.54, 0.12))
    m.point('hitch', (0, -2.25, 0.28), (0, 0, 180))
    m.point('winch', (0, 2.17, 0.22))
    m.point('lamp.beam', (0, 2.10, 0.68))
    m.point('seat', (-0.36, -0.06, 0.92))
    m.point('rack', (0, -0.50, 1.448))
    m.point('flag', (0.558, -1.98, 1.458))
    m.point('teddy', (-0.28, -0.50, 1.436))
    if not far:
        fittings(m, body)
        creases(body, frame)


make('garage', build, __file__)
