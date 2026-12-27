# The racing coupe: a low silver coupe built for the track, with a bonnet as long as the rest of
# it, a cabin set far back that runs out into round haunches, a wide grille of upright bars, a
# great flat splitter, deep vents behind the front wheels and a wing on two arms that hold it from above.
# Blender -b --factory-startup -P models/gt.py
import math
import os
import sys

import bmesh
from mathutils import Vector

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.buses import above, ahead, between, car_belt, chip, coupe_cage, far_skin, fin, laid, outwards, painted, race_rim, scoop, through  # noqa: E402
from kit.vehicle.cars import stand_wheels  # noqa: E402
from kit.vehicle.skin import FAR_PANE, Skin, curve, tidy_flat, whole  # noqa: E402

SILVER = '#8f979c'
PAINT = '#ffffff'
GLASS, GLOSS = '#16232a', '#121518'
CARBON, BLACK, HOUSING = '#24272b', '#0f1113', '#1d2225'
HOLLOW, HOLLOW_TOP = '#7b8387', '#7b8388'
BRIGHT, METAL = '#c9cdc6', '#a9aeac'

FRONT_AXLE, REAR_AXLE, TRACK = 1.315, -1.315, 0.84
RADIUS, TYRE, RIM = 0.355, 0.31, 0.255
ARCH = dict(half=0.395, rise=0.362, power=2.2)

# --- The body -------------------------------------------------------------------------------
# Half its outline seen from above, at its widest, from the middle of the nose to the middle of the tail.
ACROSS = 4
PLAN = [
    (0, 2.150), (0.26, 2.135), (0.50, 2.085), (0.70, 1.960), (0.85, 1.765), (0.945, 1.580), (1.000, 1.310), (0.985, 1.000), (0.955, 0.720),
    (0.950, 0.350), (0.950, 0.0), (0.950, -0.350), (0.962, -0.680), (0.992, -0.980), (1.010, -1.315), (0.980, -1.620), (0.905, -1.850),
    (0.790, -2.030), (0.62, -2.150), (0.42, -2.212), (0.21, -2.238), (0, -2.245),
]
# Where the glasshouse stands on it, and the edge of the roof, corner for corner.
FOOT = [
    (0, 0.42), (0.22, 0.41), (0.42, 0.37), (0.59, 0.30), (0.705, 0.20), (0.755, 0.05), (0.775, -0.12), (0.785, -0.28), (0.79, -0.42),
    (0.79, -0.56), (0.785, -0.70), (0.775, -0.86), (0.755, -1.02), (0.725, -1.18), (0.690, -1.34), (0.650, -1.50), (0.600, -1.64),
    (0.530, -1.72), (0.40, -1.755), (0.27, -1.775), (0.13, -1.785), (0, -1.79),
]
HEAD = [
    (0, -0.10), (0.16, -0.105), (0.32, -0.12), (0.48, -0.145), (0.60, -0.19), (0.625, -0.30), (0.635, -0.42), (0.640, -0.52), (0.640, -0.62),
    (0.640, -0.70), (0.635, -0.78), (0.625, -0.86), (0.610, -0.93), (0.590, -1.00), (0.565, -1.07), (0.535, -1.13), (0.500, -1.18),
    (0.450, -1.22), (0.34, -1.245), (0.22, -1.26), (0.11, -1.265), (0, -1.27),
]
SHOULDER = curve((2.15, 0.555), (1.96, 0.610), (1.78, 0.650), (1.59, 0.690), (1.31, 0.732), (1.0, 0.745), (0.7, 0.750), (0.35, 0.760), (-0.35, 0.770), (-0.68, 0.785), (-0.98, 0.808), (-1.32, 0.825), (-1.62, 0.805), (-1.86, 0.765), (-2.04, 0.742), (-2.25, 0.735))
FOOT_Z = curve((0.42, 0.858), (0.30, 0.835), (0.20, 0.806), (0.05, 0.808), (-0.28, 0.822), (-0.56, 0.836), (-0.86, 0.850), (-1.18, 0.880), (-1.34, 0.905), (-1.5, 0.922), (-1.64, 0.930), (-1.79, 0.935))
EDGE = curve((-0.10, 1.085), (-0.19, 1.030), (-0.30, 1.068), (-0.42, 1.092), (-0.62, 1.112), (-0.86, 1.105), (-1.07, 1.075), (-1.22, 1.058), (-1.27, 1.085))
BONNET = curve((2.15, 0.555), (2.05, 0.605), (1.9, 0.675), (1.6, 0.775), (1.26, 0.826), (0.9, 0.848), (0.6, 0.856), (0.42, 0.858))
DECK = curve((-1.79, 0.935), (-1.95, 0.862), (-2.1, 0.795), (-2.245, 0.735))
BULGE = {3: 0.03, 4: 0.035, 5: 0.022, 6: 0.015, 7: 0.01, 13: 0.012, 14: 0.022, 15: 0.022, 16: 0.014}
ROOF = curve((-0.1, 1.105), (-0.35, 1.172), (-0.62, 1.200), (-0.9, 1.180), (-1.27, 1.112))


def cage(far):
    rows = [
        car_belt(PLAN, (0.15, 0.115, 0.15), (0.10, 0.030, 0.13)),
        car_belt(PLAN, (0.22, 0.160, 0.24), (0.045, 0.004, 0.050)),
        car_belt(PLAN, (0.36, 0.330, 0.42), (0.004, 0.0, 0.004)),
        car_belt(PLAN, (0.475, 0.560, 0.62), (0.010, 0.004, 0.0)),
    ]
    crest = []
    for c, (x, y) in enumerate(PLAN):
        nx, ny = outwards(PLAN, c)
        by = 0.055 if c < 4 else 0.072 if c < 8 else 0.045 if c < 16 else 0.014
        crest.append((max(x - nx * by, 0), y - ny * by, SHOULDER(y)))
    foot = [(x, y, FOOT_Z(y)) for x, y in FOOT]
    head = [(x, y, EDGE(y)) for x, y in HEAD]

    def swell(share):
        def height(c, x, y, z):
            if c <= 2:
                return BONNET(y) - 0.006 * c
            if c >= 18:
                return DECK(y)
            return z + BULGE.get(c, 0.0) * 4 * share * (1 - share)

        return height

    rows += [crest, between(crest, foot, 0.34, swell(0.34)), between(crest, foot, 0.70, swell(0.70)), foot]
    rows += [between(foot, head, 0.5, lambda c, x, y, z: z + 0.012), head]

    def lid(x, y, s, u):
        return EDGE(y) + (ROOF(y) - EDGE(y)) * (1 - u**2.2)

    if far:
        # A few of the belts and of the corners in each carry the shape from far off.
        keep = (0, 2, 4, 6, 8, 10, 12, 14, 16, 17, 19, 21)
        return coupe_cage([[rows[n][c] for c in keep] for n in (0, 2, 4, 6, 7, 9)], 2, lid)
    made = coupe_cage(rows, ACROSS, lid, sharp={4: lambda y: 0.5 if y < -1.9 else 0.0, 7: 0.35})
    return through(made, 0.2)


# --- What is printed on it, seen from the side (y, z), the front or the back (x, z) or from above (x, y) ---
WINDOWS = [(-0.02, 0.858), (-0.20, 0.990), (-0.42, 1.082), (-0.65, 1.104), (-0.90, 1.094), (-1.12, 1.045), (-1.335, 0.925, 0.02), (-1.27, 0.880, 0.02), (-0.82, 0.852), (-0.30, 0.842)]
PANES = [
    [(-0.075, 0.872), (-0.225, 0.985), (-0.43, 1.066), (-0.64, 1.086), (-0.845, 1.076, 0.02), (-0.79, 0.868, 0.02), (-0.30, 0.858)],
    [(-0.985, 0.985, 0.03), (-1.10, 0.985, 0.03), (-1.225, 0.925, 0.02), (-1.17, 0.898, 0.03), (-0.99, 0.890, 0.03)],
]
SCREEN = whole([(0, 0.866), (0.40, 0.848), (0.66, 0.822), (0.716, 0.822, 0.02), (0.600, 1.000, 0.05), (0.49, 1.072, 0.04), (0.25, 1.114), (0, 1.126)])
VISOR = whole([(0, 1.046), (0.30, 1.030), (0.588, 0.978), (0.580, 0.998), (0.483, 1.057, 0.03), (0.25, 1.099), (0, 1.111)])
BACK = whole([(0, 0.915), (0.26, 0.918), (0.43, 0.932, 0.06), (0.525, 0.985, 0.06), (0.50, 1.060, 0.05), (0.38, 1.116, 0.05), (0.25, 1.136), (0, 1.144)])
GRILLE = whole([(0, 0.522), (0.30, 0.516), (0.462, 0.498, 0.04), (0.513, 0.430, 0.03), (0.536, 0.345, 0.04), (0.495, 0.298, 0.03), (0.30, 0.272), (0, 0.255)])
LAMP = [(0.617, 0.527, 0.02), (0.630, 0.446, 0.02), (0.675, 0.430), (0.790, 0.440), (0.845, 0.480), (0.890, 0.570), (0.890, 0.645, 0.02), (0.862, 0.664), (0.790, 0.650), (0.700, 0.602)]
BRIGHT_BAND = [(0.632, 0.520), (0.640, 0.482), (0.700, 0.545), (0.800, 0.608), (0.878, 0.625), (0.878, 0.646), (0.858, 0.655), (0.790, 0.640), (0.702, 0.592)]


def _in(outline, by):
    """An outline drawn in by so much all round."""
    return grown(rounded(outline, 3), -by)


def glass(m, body):
    if m.far:
        body.glaze(m, WINDOWS, 'side', PANES, GLOSS, GLASS)
    else:
        faces = body.region(WINDOWS, 'side')
        body.ink(faces, CARBON)
        for pane in PANES:
            m.add('glass', tidy_flat(body.lift(body.region(pane, 'side'), 0.006, GLASS, thick=0.004), 2.0), 60)
    behind = lambda at: at.y < 0.58 - 0.45 * abs(at.x)  # noqa: E731
    faces = body.region(SCREEN, 'front', both=False, facing=0.12, where=behind)
    body.ink(faces, FAR_PANE if m.far else GLOSS)
    if not m.far:
        pane = [face for face in body.region(_in(SCREEN, 0.018), 'front', both=False, facing=0.12, where=behind)]
        m.add('glass', tidy_flat(body.lift(pane, 0.006, GLASS, thick=0.004), 2.0), 60)
        painted(m, body, body.region(VISOR, 'front', both=False, facing=0.12, where=behind), 0.012)
    rear = lambda at: at.y < -0.9  # noqa: E731
    body.ink(body.region(BACK, 'back', both=False, facing=0.12, where=rear), FAR_PANE if m.far else GLOSS)
    if not m.far:
        pane = whole([(0, 0.935), (0.25, 0.938), (0.41, 0.950, 0.05), (0.500, 0.990, 0.05), (0.470, 1.050, 0.04), (0.40, 1.085, 0.03), (0, 1.100)])
        m.add('glass', tidy_flat(body.lift(body.region(pane, 'back', both=False, facing=0.12, where=rear), 0.006, GLASS, thick=0.004), 2.0), 60)


def stripes(m, body):
    """The driver's colour: a broad band with a thin one beside it, off the middle, up the nose and
    the bonnet, over the roof and down the tail, and a sweep along the foot of each door."""
    lanes = [[(-0.47, -3), (-0.47, 3), (-0.335, 3), (-0.335, -3)], [(-0.315, -3), (-0.315, 3), (-0.285, 3), (-0.285, -3)]]
    for lane in lanes[: 1 if m.far else 2]:
        for near, away in ((0.56, 2.04 if m.far else 2.12), (-0.92, -0.30), (-2.085, -1.80))[: 2 if m.far else 3]:
            cut_ = [(x, max(near, min(away, y))) for x, y in lane]
            painted(m, body, body.region(cut_, 'top', both=False, facing=0.2))
    top, low = curve((0.35, 0.446), (-0.3, 0.474), (-0.9, 0.513)), curve((0.35, 0.300), (-0.3, 0.335), (-0.60, 0.366), (-0.78, 0.410), (-0.88, 0.505))
    ys = (0.285, -0.80) if m.far else (0.285, -0.3, -0.6, -0.78, -0.862)
    for lift, share in ((0, 1),) if m.far else ((0.0, 0.80), (0.86, 1.0)):
        upper = [(y, low(y) + (top(y) - low(y)) * share) for y in ys]
        lower = [(y, low(y) + (top(y) - low(y)) * lift) for y in ys]
        painted(m, body, body.region(upper + lower[::-1], 'side'))


def face(m, body):
    """The grille of upright bars, the lamps swept back into the wings, the wide mouth under them and the splitter."""
    if m.far:
        body.print(GRILLE, 'front', BLACK, both=False, facing=0.2)
        painted(m, body, body.region(LAMP, 'front', facing=0.2), 0.004, WARM, 'lamp.head')
        body.print(whole([(0, 0.225), (0.52, 0.262), (0.66, 0.13), (0.66, 0), (0, 0)]), 'front', BLACK, both=False, facing=0.0)
        return
    body.sink(body.region(whole([(0, 0.222), (0.50, 0.256), (0.60, 0.215, 0.03), (0.66, 0.165), (0, 0.165)]), 'front', both=False, facing=0.1), 0.05, BLACK, BLACK)
    rim = body.region(GRILLE, 'front', both=False, facing=0.2)
    body.sink(rim, 0.045, BLACK, BLACK)
    # The bars, in two halves that lean with the grille.
    upper, lower = curve((0, 0.520), (0.30, 0.514), (0.45, 0.500), (0.50, 0.460)), curve((0, 0.258), (0.30, 0.276), (0.50, 0.306))
    for k in range(7):
        x = 0.036 + 0.0735 * k
        points = [(z, ahead(body, x, z) + 0.004) for z in (lower(x), (lower(x) + upper(x)) / 2, upper(x))]
        rings = [[Vector((x - 0.006, y - 0.022, z)), Vector((x, y, z)), Vector((x + 0.006, y - 0.022, z))] for z, y in points]
        solid = sweep(rings, BRIGHT)
        bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
        chip(m, 'trim', mirrored(solid))
    # The lamps: a dark well under clear glass, a bright band along its upper edge and a round lamp in it.
    painted(m, body, body.region(LAMP, 'front', facing=0.2), 0.006, HOUSING, 'trim', bevel=0.003)
    painted(m, body, body.region(BRIGHT_BAND, 'front', facing=0.2), 0.012, WARM, 'lamp.head', bevel=0.002)
    disc = [(0.755 + 0.050 * math.cos(math.pi * k / 7), 0.512 + 0.034 * math.sin(math.pi * k / 7) + 0.012 * math.cos(math.pi * k / 7)) for k in range(14)]
    painted(m, body, body.region(disc, 'front', facing=0.2), 0.012, WARM, 'lamp.head', bevel=0.002)


def splitter(m):
    """The flat shelf under the nose, with an edge in the driver's colour, and its cheeks."""
    half = [(0, 2.285), (0.28, 2.270), (0.52, 2.228), (0.74, 2.155), (0.90, 2.060), (0.985, 1.960), (1.0, 1.740)]
    if m.far:
        half = [half[0], half[2], half[4], half[6]]
    m.add('trim', prism(whole(half + [(0.80, 1.70), (0, 1.70)]), 0.108, 0.130, CARBON, ABOVE))
    if m.far:
        return
    edge = [[Vector((x, y - 0.012, 0.106)), Vector((x, y + 0.010, 0.106)), Vector((x, y + 0.010, 0.132)), Vector((x, y - 0.012, 0.132))] for x, y in [(-p[0], p[1]) for p in half[4:0:-1]] + half[:5]]
    solid = sweep(edge, PAINT)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('painted', solid, 50, casts=False)
    for y, x, z in ((1.99, 0.63, 0.22),):
        m.add('trim', mirrored(prism([(y + 0.16, 0.125), (y + 0.02, z - 0.02), (y - 0.12, z + 0.03), (y - 0.12, 0.125)], x, x + 0.014, CARBON)))


def flanks(m, body):
    """Behind the front wheel the side falls in, deepest at the wheel and running out in the door; the sill
    has a hollow for the exhaust; and dive planes stand on the corners of the nose."""
    if m.far:
        body.print([(0.45, 0.645), (0.732, 0.640), (0.845, 0.585), (0.79, 0.455), (0.69, 0.33), (0.52, 0.226)], 'side', BLACK)
        return
    outline = [(0.325, 0.655), (0.735, 0.640), (0.850, 0.590, 0.03), (0.795, 0.455), (0.69, 0.33, 0.04), (0.52, 0.232, 0.04), (0.325, 0.228)]
    body.region([(0.70, 0.7), (0.90, 0.7), (0.90, 0.2), (0.62, 0.2)], 'side')
    scoop(body, body.region(outline, 'side'), lambda at: 0.085 * max(0.0, min(1.0, (at.y - 0.33) / 0.42)) ** 1.3, HOLLOW, BLACK)
    for f in body.solid.faces:
        if f.material_index == ink(HOLLOW):
            f.material_index = ink(BLACK if f.calc_center_median().y > 0.68 else SILVER)
    sill = [(-0.865, 0.135), (-0.79, 0.250, 0.03), (-0.71, 0.285, 0.03), (-0.32, 0.278, 0.04), (-0.18, 0.205, 0.03), (-0.26, 0.140)]
    body.sink(body.region(sill, 'side', facing=0.2), 0.045, BLACK, GLOSS)
    m.add('trim', mirrored(pipe([(0.86, -0.27, 0.205), (0.975, -0.31, 0.200)], 0.040, BRIGHT, 8)), 70)
    m.add('trim', mirrored(pipe([(0.96, -0.305, 0.201), (0.979, -0.3115, 0.200)], 0.028, BLACK, 8)), 70)
    for low, high, out in (((1.80, 0.215), (1.615, 0.395), 0.105), ((1.86, 0.140), (1.615, 0.250), 0.120)):
        line = [(low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t**1.3) for t in (0, 0.33, 0.66, 1)]
        m.add('trim', mirrored(fin(body, line, lambda s, o=out: 0.012 + (o - 0.012) * s, 0.008, CARBON)), 50, casts=False)
    laid(m, body, [[(0.302, 0.735), (0.312, 0.665), (0.330, 0.500), (0.333, 0.340), (0.312, 0.298), (-0.30, 0.330), (-0.60, 0.362), (-0.775, 0.405), (-0.875, 0.512), (-0.919, 0.636), (-0.915, 0.768), (-0.870, 0.825)]], width=0.010, proud=0.007, off=0.0015)
    # The handle, a blade in an oval hollow.
    oval = [(-0.625 + 0.085 * math.cos(math.pi * k / 7), 0.742 + 0.026 * math.sin(math.pi * k / 7)) for k in range(14)]
    body.sink(body.region(oval, 'side'), 0.012, GLOSS, GLOSS)
    chip(m, 'trim', mirrored(box((0.02, 0.15, 0.018), (0.944, -0.625, 0.748), METAL)))


def bonnet(m, body):
    """The great hollow in the bonnet, the slots over the front wheels, two mesh vents by the windscreen and the dark well at its foot."""
    well = [(x, y - 0.03) for x, y in FOOT[:5]] + [(0.60, 0.40), (0.40, 0.50), (0.20, 0.545), (0, 0.555)]
    if m.far:
        return
    body.print(whole(well), 'top', BLACK, both=False, facing=0.2, where=lambda at: at.z < 0.875)
    hollow = whole([(0, 1.815), (0.18, 1.790, 0.06), (0.305, 1.690, 0.08), (0.315, 1.500), (0.265, 1.250), (0.17, 1.070, 0.06), (0, 1.030)])
    body.region(whole([(0, 1.9), (0.4, 1.9), (0.4, 1.655), (0.2, 1.700), (0, 1.715)]), 'top', both=False)
    scoop(body, body.region(hollow, 'top', both=False), lambda at: 0.075 * max(0.0, min(1.0, (at.y - 1.05) / 0.6)) ** 1.1, HOLLOW_TOP, BLACK)
    for f in body.solid.faces:
        at = f.calc_center_median()
        if f.material_index == ink(HOLLOW_TOP):
            f.material_index = ink(BLACK if at.y > 1.715 - 0.375 * abs(at.x) ** 1.6 else SILVER)
    for k in range(5):
        y = 1.055 + 0.098 * k
        body.print([(0.882 - 0.008 * k, y), (0.882 - 0.008 * k, y + 0.026), (0.745, y + 0.078), (0.745, y + 0.052)], 'top', BLACK, facing=0.2)
    body.print([(0.40, 0.700), (0.62, 0.600), (0.60, 0.505), (0.40, 0.605)], 'top', GLOSS)
    laid(m, body, [[(0.03, 2.012), (0.30, 1.995), (0.555, 1.945), (0.625, 1.880), (0.668, 1.710), (0.695, 1.450), (0.705, 0.900), (0.700, 0.50)]], 'top', width=0.010, proud=0.007, off=0.0015)
    for x, y in ((0.545, 1.800),):
        chip(m, 'trim', mirrored(box((0.075, 0.04, 0.012), (x, y, above(body, x, y)), GLOSS)))


def tail(m, body):
    """Slim lamps drawn round the corners, a lip across the lid with a red lamp in it, an opening behind each rear wheel and the
    diffuser with its upright fins."""
    back = [(0.357, 0.676, 0.02), (0.42, 0.716), (0.637, 0.745), (0.80, 0.748), (0.888, 0.740), (0.880, 0.652), (0.70, 0.634), (0.52, 0.640), (0.40, 0.655)]
    if m.far:
        painted(m, body, body.region([(0.357, 0.676), (0.45, 0.735), (0.84, 0.748), (0.84, 0.640), (0.42, 0.645)], 'back', facing=0.2), 0.004, RED, 'lamp.tail')
        body.print(whole([(0, 0.275), (0.553, 0.275), (0.61, 0.10), (0.61, 0), (0, 0)]), 'back', BLACK, both=False, facing=0.1)
        return
    painted(m, body, body.region(back, 'back', facing=0.05), 0.006, HOUSING, 'trim', bevel=0.003)
    inner = [(0.500, 0.700), (0.50, 0.722), (0.637, 0.733), (0.80, 0.736), (0.876, 0.729), (0.870, 0.664), (0.70, 0.648), (0.50, 0.654)]
    painted(m, body, body.region(inner, 'back', facing=0.05), 0.012, RED, 'lamp.tail', bevel=0.003)
    painted(m, body, body.region([(0.382, 0.677), (0.428, 0.705), (0.485, 0.716), (0.485, 0.655), (0.43, 0.660)], 'back'), 0.012, WHITE, 'lamp.reverse', bevel=0.003)
    end = [(0.665, 0.440, 0.04), (0.790, 0.468, 0.04), (0.870, 0.455, 0.03), (0.884, 0.360), (0.884, 0.190, 0.02), (0.665, 0.190, 0.03)]
    body.sink(body.region(end, 'back', facing=0.05), 0.05, BLACK, BLACK)
    body.sink(body.region(whole([(0, 0.278), (0.550, 0.272), (0.600, 0.245, 0.02), (0.612, 0.168), (0, 0.168)]), 'back', both=False, facing=0.1), 0.06, BLACK, BLACK)
    for x in (0.0, 0.19, 0.36, 0.49, 0.60):
        plate = prism([(-1.98, 0.108), (-2.04, 0.235), (-2.275 + 0.12 * x, 0.245), (-2.315 + 0.12 * x, 0.108)], x - 0.006, x + 0.006, CARBON)
        m.add('trim', mirrored(plate) if x else plate, casts=False)
    m.add('trim', prism(whole([(0, -2.255), (0.60, -2.175), (0.60, -2.02), (0, -2.02)]), 0.236, 0.250, CARBON, ABOVE), casts=False)
    laid(m, body, [[(-0.44, 0.360), (-0.33, 0.420), (-0.25, 0.445), (0.25, 0.445), (0.33, 0.420), (0.44, 0.360)], [(0.534, 0.735), (0.400, 0.716), (0.338, 0.668), (-0.338, 0.668), (-0.400, 0.716), (-0.534, 0.735)]], 'back', width=0.009, proud=0.007, off=0.0015)
    laid(m, body, [[(0.560, -1.40), (0.584, -1.776), (0.545, -2.12)]], 'top', width=0.009, proud=0.007, off=0.0015)
    rings = []
    for k in range(9):
        x = -0.52 + 0.13 * k
        y = -2.125 + 0.10 * x * x
        z, rise = above(body, x, y), 0.030 * (1 - (abs(x) / 0.56) ** 4)
        rings.append([Vector((x, y + 0.10, z + 0.030)), Vector((x, y - 0.005, z + 0.004 + rise)), Vector((x, y - 0.018, z + rise)), Vector((x, y - 0.018, z - 0.020)), Vector((x, y + 0.10, z))])
    solid = sweep(rings, SILVER)
    bmesh.ops.recalc_face_normals(solid, faces=solid.faces[:])
    m.add('coat', solid, 40)
    m.add('lamp.tail', soften(box((0.28, 0.02, 0.022), (0, -2.140, above(body, 0, -2.125) + 0.006), RED), 0.005, 1))


def wing_(m):
    """The wing, held from above by two arms, with a plate of the driver's colour at either end."""
    if not m.far:
        for x in (0.40,):
            arm = [(-1.985, 0.835), (-2.075, 0.785), (-2.120, 0.965), (-2.360, 1.198), (-2.345, 1.222), (-2.160, 1.090), (-2.040, 1.195), (-2.015, 1.185), (-2.075, 1.020), (-2.055, 0.930)]
            m.add('trim', mirrored(prism(arm, x - 0.007, x + 0.007, BLACK)), 30)
    blade = prism(rounded([(-1.985, 1.180, 0.01), (-2.10, 1.158), (-2.25, 1.170), (-2.395, 1.212), (-2.395, 1.224), (-2.22, 1.196), (-2.06, 1.196)], 2) if not m.far else [(-1.985, 1.180), (-2.15, 1.158), (-2.395, 1.212), (-2.395, 1.226), (-2.1, 1.2)], -0.955, 0.955, CARBON)
    m.add('trim', blade, 30)
    if m.far:
        m.add('trim', mirrored(box((0.03, 0.08, 0.36), (0.40, -2.08, 1.0), BLACK)))
    else:
        m.add('painted', box((1.90, 0.012, 0.018), (0, -2.402, 1.219), PAINT))
    plate = [(-1.955, 1.215), (-1.965, 1.035), (-2.06, 1.015), (-2.405, 1.015), (-2.425, 1.235), (-2.10, 1.222)]
    m.add('trim', mirrored(prism([(y, z) for y, z in plate], 0.953, 0.967, CARBON)))
    m.add('painted', mirrored(prism([(-1.952, 1.150), (-1.952, 1.222), (-2.10, 1.229), (-2.430, 1.242), (-2.422, 1.168)], 0.951, 0.971, PAINT)))


def fittings(m, body):
    """The mirrors on their arms, the wiperand an aerial."""
    shell_ = box((0.20, 0.105, 0.088), (0.955, 0.175, 0.938), SILVER)
    for v in shell_.verts:
        if v.co.y > 0.175:
            v.co.x = 0.955 + (v.co.x - 0.955) * 0.72
            v.co.z = 0.938 + (v.co.z - 0.938) * 0.62
    m.add('coat', mirrored(soften(shell_, 0.026, 2)), 60)
    m.add('trim', mirrored(box((0.165, 0.006, 0.062), (0.955, 0.1205, 0.938), '#8fa3ad')))
    m.add('painted', mirrored(pipe([(0.755, 0.190, 0.845), (0.82, 0.195, 0.882), (0.975, 0.190, 0.890)], 0.013, PAINT, 6)), 70)
    laid(m, body, [[(-0.30, 0.885), (-0.05, 0.915), (0.24, 0.925)], [(0.10, 0.880), (0.14, 0.905), (0.10, 0.922)]], 'front', width=0.018, proud=0.012, colour=BLACK)
    aerial(m, (0.0, -0.86, ROOF(-0.86) - 0.012), 0.26)


def build(m):
    far = m.far
    body = far_skin(cage(far), SILVER) if far else Skin(cage(far), SILVER)
    m.skins += [body]
    glass(m, body)
    stripes(m, body)
    bonnet(m, body)
    arches([body.solid], [(FRONT_AXLE, RADIUS), (REAR_AXLE, RADIUS)], inner=0.76 if far else 0.55, far=far, steps=14, **(dict(ARCH, rise=0.315) if far else ARCH))
    face(m, body)
    flanks(m, body)
    tail(m, body)
    splitter(m)
    wing_(m)
    m.add('coat', tidy_flat(body.solid, 14 if far else 4.0), 80 if far else 50)
    stand_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, dict(segments=21, grooves=0, shoulder=0.035), race_rim, colour='#444a4f', spokes=10, twin=0.026, thin=0.014)
    m.point('hitch', (0, -2.46, 0.28), (0, 0, 180))
    m.point('winch', (0, 2.33, 0.25))
    m.point('lamp.beam', (0, 2.24, 0.52))
    m.point('seat', (-0.38, -0.62, 0.50))
    m.point('rack', (0, -0.62, 1.205))
    m.point('flag', (0.72, -2.20, 1.200))
    m.point('teddy', (-0.28, -0.62, 1.185))
    if not far:
        fittings(m, body)


make('garage', build, __file__)
