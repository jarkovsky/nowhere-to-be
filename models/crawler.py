# The crawler: an open utility 4x4 of the late seventies built to climb rocks. Seven upright slots
# between round lamps, a bonnet that widens to the scuttle, flat wings folded down at the front, a
# plain tub whose sides drop low where the doors were, a flat screen on hinges; and with it a cage
# of tube, long leaf springs over beam axles, huge soft tyres, a winch bumper and its spare behind.
# Blender -b --factory-startup -P models/crawler.py
import math
import os
import sys

# The kit is in the folder beside this script; a build leaves nothing behind but the model.
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit.people.seated import at_the_wheel, on_the_rim  # noqa: E402
from kit.vehicle import *  # noqa: E402,F403
from kit.vehicle.fourbyfour import CHASSIS, HOLE, SOFT, axle, rails, seat, steering_wheel, tubes, wing  # noqa: E402
from kit.vehicle.opentop import leaf_spring, sections, sheet  # noqa: E402
from kit.vehicle.solids import sweep  # noqa: E402
from kit.vehicle.trail import surround  # noqa: E402

from mathutils import Vector  # noqa: E402

PAINT = '#ffffff'
GLASS = '#16232a'
BLACK = '#24282b'
PLASTIC = '#2f3437'
SLOT = '#121416'
CHROME = '#c3c8c6'
SILVER = '#b9bfbe'
RIM_WHITE = '#dcddd6'
HIDE = '#a5764c'
FLOOR = '#33373a'
SHOCK = '#b8452f'

# The wheels.
FRONT_AXLE, REAR_AXLE, TRACK = 1.27, -1.30, 0.90
RADIUS, TYRE, RIM = 0.55, 0.38, 0.235
TYRES = dict(lugs=12, depth=0.04, land=0.58, shoulder=0.07)
RIMS = dict(style='steel', colour=RIM_WHITE, windows=8, dish=0.10, hub=0.07, slot=0.62)

# The body is measured as it left the works, standing on its own small wheels: SCALE makes it that
# much bigger than life and LIFT stands it on its long springs.
SCALE, LIFT = 1.054, 0.30
HALF = 0.757  # the tub's half width
NOSE, TAIL = 1.50, -1.735


def T(y, z, *radius):
    """A place on the body seen from the side or, given an x, from the front, where it stands in the vehicle."""
    return (y * SCALE, z * SCALE + LIFT, *(r * SCALE for r in radius))


def P(x, y, z):
    return (x * SCALE, y * SCALE, z * SCALE + LIFT)


def out(points):
    return [T(*point) for point in points]


def stood(solid):
    """Takes a solid from the measured body to where it stands."""
    for v in solid.verts:
        v.co = Vector(P(*v.co))
    return solid


# The openings over the wheels, front to back, and the tub's side with the low place for a leg.
FRONT_ARCH = [(1.632, 0.735), (1.555, 0.822), (1.44, 0.878), (1.25, 0.890), (1.04, 0.875), (0.905, 0.80), (0.80, 0.67), (0.725, 0.52)]
REAR_ARCH = [(-0.785, 0.50), (-0.835, 0.665), (-0.925, 0.81), (-1.075, 0.895), (-1.27, 0.91), (-1.46, 0.865), (-1.575, 0.755), (-1.645, 0.585)]
SIDE_OF_TUB = [
    (0.68, 0.512), *FRONT_ARCH[:3:-1], (1.04, 0.945), (0.165, 0.945), (0.145, 0.648, 0.085), (-0.69, 0.640, 0.15), (-0.782, 1.078, 0.012),
    (-1.655, 1.084), (-1.655, 0.585), *REAR_ARCH[::-1], (-0.77, 0.512),
]

# The bonnet and the scuttle in rows from the nose back: the foot of its side, up over its shoulder
# to the middle, with a low flat panel raised along it.
BONNET = [
    (1.458, [(0.531, 0.945), (0.529, 0.988), (0.512, 1.046), (0.473, 1.090), (0.406, 1.117), (0.306, 1.130), (0.186, 1.134), (0.166, 1.147), (0, 1.150)]),
    (1.340, [(0.572, 0.945), (0.569, 1.000), (0.549, 1.070), (0.505, 1.115), (0.435, 1.147), (0.320, 1.163), (0.192, 1.168), (0.172, 1.183), (0, 1.187)]),
    (1.100, [(0.650, 0.945), (0.647, 1.008), (0.623, 1.086), (0.577, 1.132), (0.500, 1.168), (0.350, 1.189), (0.202, 1.196), (0.182, 1.211), (0, 1.216)]),
    (0.800, [(0.742, 0.945), (0.739, 1.012), (0.713, 1.095), (0.663, 1.146), (0.580, 1.187), (0.400, 1.210), (0.215, 1.218), (0.195, 1.232), (0, 1.237)]),
    (0.489, [(0.757, 0.945), (0.757, 1.015), (0.735, 1.100), (0.685, 1.155), (0.600, 1.198), (0.420, 1.222), (0.225, 1.230), (0.205, 1.243), (0, 1.247)]),
]
SCUTTLE = [
    (0.481, [(0.757, 0.945), (0.757, 1.015), (0.735, 1.100), (0.685, 1.155), (0.600, 1.198), (0.420, 1.222), (0.225, 1.230), (0.205, 1.233), (0, 1.237)]),
    (0.300, [(0.757, 0.945), (0.757, 1.040), (0.742, 1.120), (0.700, 1.164), (0.615, 1.194), (0.420, 1.210), (0.225, 1.216), (0.205, 1.216), (0, 1.218)]),
    (0.165, [(0.757, 0.945), (0.757, 1.060), (0.748, 1.130), (0.715, 1.166), (0.625, 1.184), (0.420, 1.194), (0.225, 1.198), (0.205, 1.198), (0, 1.200)]),
]

# The face: half its outline, and the slots.
FACE = [(0, 0.615), (0.385, 0.615, 0.03), (0.408, 0.690), (0.500, 0.860), (0.520, 0.960), (0.503, 1.030), (0.464, 1.074), (0.400, 1.101), (0.300, 1.113), (0, 1.128)]
SLOTS = [(k * 0.0665, 0.859) for k in range(-3, 4)]
LAMP, LAMP_AT, PARKING_AT = 0.089, (0.343, 0.966), (0.311, 0.768)

# The screen: its frame leans back a little; what is drawn on it is (across, up the glass).
SCREEN_FOOT, SCREEN_TOP = (0.175, 1.165), (-0.045, 1.760)

# The cage: the two hoops, and the heights of its feet and its roof.
TUBE = 0.029
HOOP_FRONT, HOOP_BACK, ROOF = -0.115, -0.985, 1.800


def whole(half):
    return list(half) + [(-p[0], *p[1:]) for p in reversed(half) if p[0] > 1e-6]


def tub(m):
    """The tub: two sides, a back with round corners, wheel boxes, a floor and a dashboard."""
    far = m.far
    side = sheet(SIDE_OF_TUB, HALF - 0.03, HALF, PAINT, SIDE, edge=0 if far else 0.007)
    if not far:
        flank, origin = side_plane(HALF, 0, 0)
        groove(side, [(0.485, 0.50), (0.485, 0.96)], flank, origin, both=False, width=0.009)
        groove(side, [(0.885, 0.96), (0.862, 0.875), (0.79, 0.76), (0.675, 0.545), (0.485, 0.545)], flank, origin, both=False, width=0.008)
    m.add('painted', mirrored(stood(side)))

    # The back: a sheet bent round the corners, seen from above.
    r, thick = 0.062, 0.03
    bend = rounded([(HALF, -1.655), (HALF, TAIL, r), (-HALF, TAIL, r), (-HALF, -1.655)], 3, loop=False)
    inner = rounded([(HALF - thick, -1.655), (HALF - thick, TAIL + thick, r - thick), (-HALF + thick, TAIL + thick, r - thick), (-HALF + thick, -1.655)], 3, loop=False)
    back = prism(bend + inner[::-1], 0.585, 1.084, PAINT, ABOVE)
    if not far:
        behind, behind_origin, _ = raked_plane((TAIL, 0), (TAIL, 1), -1)
        for x in (-0.425, 0.425):
            groove(back, [(x, 0.625), (x, 1.10)], behind, behind_origin, both=False, width=0.009)
        groove(back, [(-0.43, 0.625), (0.43, 0.625)], behind, behind_origin, both=False, width=0.009)
    m.add('painted', stood(back))
    if far:
        m.add('trim', stood(box((2 * HALF - 0.05, 2.1, 0.05), (0, -0.6, 0.62), FLOOR)))
        return

    # Inside: the boxes over the back wheels, the floor, the bulkhead and the dashboard.
    lined = [(y, z + 0.004) for y, z in REAR_ARCH]
    wing(m, 'painted', out(lined), 0.47 * SCALE, (HALF - 0.012) * SCALE, PAINT, 0.018)
    m.add('painted', mirrored(stood(prism(REAR_ARCH, 0.455, 0.475, PAINT))))
    m.add('trim', stood(box((2 * HALF - 0.05, 1.25, 0.03), (0, -0.155, 0.545), FLOOR)))
    m.add('trim', stood(box((0.94, 0.96, 0.03), (0, -1.24, 0.60), FLOOR)))
    m.add('trim', stood(box((0.94, 0.03, 0.072), (0, -0.772, 0.573), FLOOR)))
    m.add('trim', stood(box((2 * HALF - 0.08, 0.03, 0.54), (0, 0.448, 0.815), BLACK)))
    dash = prism(rounded([(0.17, 0.93), (0.17, 1.165), (0.055, 1.165, 0.03), (0.045, 0.95, 0.02)], 2), -0.725, 0.725, PAINT)
    m.add('painted', stood(dash))
    m.add('trim', stood(prism(rounded([(-0.55, 0.985, 0.03), (-0.17, 0.985, 0.03), (-0.17, 1.125, 0.03), (-0.55, 1.125, 0.03)], 2), 0.036, 0.06, BLACK, FRONT)))
    m.add('trim', stood(turned_up(0.055, 0.012, CHROME, (-0.36, 0.036, 1.055))))


def turned_up(radius, thick, colour, at):
    """A round plate facing back."""
    return move(lathe([(0, 0), (radius, 0), (radius, -thick), (0, -thick)], 12, colour, axis=1), at)


def front(m):
    """The bonnet, the scuttle, the face and the two flat wings."""
    far = m.far
    if far:
        thin = [0, 2, 4, 8]
        rows = [(y, [line[i] for i in thin]) for y, line in (BONNET[0], BONNET[3], SCUTTLE[-1])]
        m.add('painted', stood(sections(rows, PAINT)))
    else:
        m.add('painted', stood(sections(BONNET, PAINT)), 25)
        m.add('painted', stood(sections(SCUTTLE, PAINT)), 25)
        m.add('trim', stood(sections([(0.50, BONNET[-1][1]), (0.47, SCUTTLE[0][1])], SEAM, inset=0.008)), casts=False)

    # The face with its slots, and what is dark behind them and between the wings.
    face = sheet(whole(FACE), NOSE - 0.05, NOSE, PAINT, FRONT, edge=0 if far else 0.008)
    if far:
        m.add('trim', stood(box((0.44, 0.02, 0.43), (0, NOSE, 0.859), SLOT)))
    else:
        for x, z in SLOTS:
            window(face, [(x - 0.0185, z - 0.217, 0.0185), (x + 0.0185, z - 0.217, 0.0185), (x + 0.0185, z + 0.217, 0.0185), (x - 0.0185, z + 0.217, 0.0185)], FRONT, (0, NOSE, 0), 0.035, both=False, steps=2, colour=SLOT)
    m.add('painted', stood(face))
    m.add('trim', stood(box((0.84, 0.99, 0.43), (0, 0.955, 0.725), HOLE)))

    # A wing: flat over the wheel and folded down in front, its outer edge turned under.
    path = [(0.88, 0.936, 0.60), (1.40, 0.930, 0.46), (1.455, 0.916, 0.475), (1.49, 0.880, 0.47), (1.598, 0.735, 0.40)]
    if far:
        path = [path[0], path[2], path[4]]
    edge, thick, lip = 0.784, 0.02, 0.05
    rings = []
    for i, (y, z, inside) in enumerate(path):
        before, after = path[max(i - 1, 0)], path[min(i + 1, len(path) - 1)]
        way = Vector((after[0] - before[0], after[1] - before[1])).normalized()
        up = Vector((-way.y, way.x))
        section = [(inside, thick), (edge - 0.03, thick), (edge - 0.008, thick - 0.008), (edge, thick - 0.03), (edge, -lip), (edge - 0.014, -lip), (edge - 0.014, 0), (inside, 0)]
        rings.append([Vector((x, y + up.x * d, z + up.y * d)) for x, d in section])
    m.add('painted', mirrored(stood(sweep(rings, PAINT))), 35)
    if not far:
        # The rolled foot of it, the amber lamp on its side and the catch that holds the bonnet.
        m.add('painted', mirrored(stood(pipe([(0.405, 1.598, 0.738), (0.776, 1.598, 0.738)], 0.012, PAINT, 6))), 70)
        m.add('trim', mirrored(stood(box((0.016, 0.115, 0.034), (0.788, 1.36, 0.914), AMBER))), casts=False)
        m.add('trim', mirrored(stood(join(box((0.014, 0.020, 0.075), (0.562, 1.40, 0.985), BLACK), box((0.045, 0.026, 0.014), (0.553, 1.40, 1.020), BLACK), box((0.04, 0.03, 0.014), (0.570, 1.40, 0.951), BLACK)))), SOFT)


def flares(m):
    """The black brows over the wheels."""
    for arch_of in (FRONT_ARCH, REAR_ARCH):
        path = arch_of[::2] if m.far else arch_of
        wing(m, 'trim', out(path), (HALF - 0.004) * SCALE, 0.852 * SCALE, PLASTIC, 0.045 * SCALE, lip=0.012)


def screen(m):
    """The flat screen in its square frame, which would fold down on the bonnet."""
    plane, origin, length = raked_plane(SCREEN_FOOT, SCREEN_TOP, 1)
    frame = [(-0.700, 0, 0.02), (0.700, 0, 0.02), (0.705, length, 0.075), (-0.705, length, 0.075)]
    hole = [(-0.650, 0.195, 0.05), (0.650, 0.195, 0.05), (0.650, length - 0.055, 0.055), (-0.650, length - 0.055, 0.055)]
    if m.far:
        m.add('painted', stood(sheet(frame, -0.02, 0.02, PAINT, plane, origin, steps=1)))
        m.add('trim', stood(prism([p[:2] for p in hole], -0.028, 0.028, '#4b5964', plane, origin)))
        return
    m.add('painted', stood(sheet(frame, -0.02, 0.02, PAINT, plane, origin, [hole], edge=0.006)))
    m.add('glass', stood(prism(rounded(grown(hole, 0.006), 3), -0.006, 0.004, GLASS, plane, origin)))
    rubber = surround(hole, plane, origin, 0.013, 0.026, BLACK, both=False, sunk=-0.002)
    m.add('trim', stood(rubber), casts=False)
    m.add('trim', stood(prism([(-0.655, 0.062), (0.655, 0.062), (0.655, 0.085), (-0.655, 0.085)], 0.01, 0.03, BLACK, plane, origin)), casts=False)
    up, away = plane[1], plane[2]
    for x in (-0.30, 0.22):
        foot = origin + Vector((x + 0.16, 0, 0)) + up * 0.172 + away * 0.028
        m.add('trim', stood(join(bar(foot, foot + Vector((-0.17, 0, 0)) + up * 0.10 + away * 0.006, 0.012, 0.010, BLACK, up=away), bar(foot + Vector((-0.33, 0, 0)) + up * 0.17 + away * 0.004, foot + Vector((-0.02, 0, 0)) + up * 0.055 + away * 0.004, 0.012, 0.012, BLACK, up=away), box((0.03, 0.03, 0.03), foot - away * 0.008, STEEL))), SOFT)
    # The hinges it folds on.
    m.add('trim', mirrored(stood(box((0.026, 0.085, 0.10), (0.712, 0.185, 1.175), BLACK))), SOFT)


def cage(m):
    """The cage of tube: a hoop behind the screen, one behind the seats, stays and a roof."""
    foot = 0.56
    hoop = lambda y, lean, x: [(-x, y + lean, foot), (-x + 0.01, y, 1.60), (-x + 0.03, y, 1.72), (-x + 0.12, y, ROOF), (x - 0.12, y, ROOF), (x - 0.03, y, 1.72), (x - 0.01, y, 1.60), (x, y + lean, foot)]
    front_hoop = hoop(HOOP_FRONT, 0.0, 0.675)
    front_hoop[0] = (-0.700, 0.145, 1.08)
    front_hoop[-1] = (0.700, 0.145, 1.08)
    paths = [front_hoop, hoop(HOOP_BACK, 0.0, 0.700), [(-0.55, HOOP_FRONT, ROOF), (0.55, HOOP_BACK, ROOF)], [(-0.69, HOOP_BACK, 1.33), (0.69, HOOP_BACK, 1.33)]]
    if m.far:
        paths = [[p for i, p in enumerate(path) if i not in (1, 3, 4, 6)] if len(path) == 8 else path for path in paths[:2]]
    tubes(m, 'trim', [[P(*p) for p in path] for path in paths], TUBE, BLACK, 8)
    pair = [
        [(0.56, HOOP_FRONT, ROOF), (0.56, HOOP_BACK, ROOF)],
        [(0.675, HOOP_BACK, 1.66), (0.700, -1.62, 1.06)],
    ]
    if m.far:
        pair[0] = [(0.645, HOOP_FRONT, 1.72), (0.67, HOOP_BACK, 1.72)]
    tubes(m, 'trim', [[P(*p) for p in path] for path in pair], TUBE, BLACK, 8, both=True)


def inside(m):
    """Two high seats and a bench in tan hide, and the wheel."""
    for x in (-0.37, 0.37):
        seat(m, P(x, -0.40, 0.655), HIDE, width=0.47, height=0.64, lean=15)
        if not m.far:
            m.add('trim', stood(box((0.36, 0.34, 0.10), (x, -0.40, 0.61), BLACK)))
    if m.far:
        m.add('trim', stood(box((0.88, 0.36, 0.20), (0, -1.33, 0.71), HIDE)))
        return
    m.add('trim', soften(stood(box((0.88, 0.36, 0.20), (0, -1.33, 0.71), HIDE)), 0.03, 1))
    m.add('trim', soften(turn(stood(box((0.88, 0.10, 0.36), (0, -1.52, 0.90), HIDE)), 'X', 8, P(0, -1.52, 0.75)), 0.03, 1))
    # A cool box on the bench, which stays at home when the tent comes along.
    m.add('cargo', soften(stood(box((0.52, 0.30, 0.22), (0.10, -1.31, 0.915), '#5f7f8a')), 0.02, 1))
    m.add('cargo', soften(stood(box((0.54, 0.32, 0.06), (0.10, -1.31, 1.05), '#ded9ca')), 0.015, 1))
    steering_wheel(m, P(-0.36, -0.055, 1.235), 0.19, 32, HOLE)
    # The levers of the gearbox and the transfer box.
    for x, y, top in ((0.02, -0.05, 0.93), (0.10, -0.12, 0.84)):
        m.add('trim', stood(pipe([(x, y + 0.10, 0.55), (x, y, top)], 0.010, BLACK, 5)), 70)
        m.add('trim', stood(box((0.035, 0.035, 0.045), (x, y, top), BLACK)), SOFT)


def driver(m):
    """Whoever drives it, in overalls and a climber's helmet: drawn only while somebody does."""
    at_the_wheel(m, (-0.39, -0.465, 1.205), None, hands=on_the_rim(P(-0.36, -0.055, 1.235), 0.19, 32), feet=((-0.49, 0.20, 0.96), (-0.28, 0.20, 0.96)), lean=14, casts=False, top='#4f6a72', bottom='#4f6a72', skin='#cc976c', shoes='#3a2e26', gloves='#3b3f3c', hat='climbing', hat_colour='#d9752e', hairstyle='bald', beard=True, hair='#4c3627')


def under(m):
    """The frame, the axles on their long leaf springs, shafts, dampers, and a bar to slide on."""
    far = m.far
    rails(m, 1.93, -1.84, 0.37, 0.71, 0.83, 0.08, cross=(1.62, 0.55, -0.62, -1.70))
    for y, offset in ((FRONT_AXLE, 0.21), (REAR_AXLE, 0.05)):
        axle(m, y, RADIUS, 0.74, tube=0.052, diff=0.165, offset=offset)
        leaf_spring(m, 0.47, y, RADIUS + 0.105, 0.56 if y > 0 else 0.50, 0.075)
    m.add('trim', box((0.62, 0.80, 0.12), (0, 0.12, 0.735), CHASSIS))
    slide = [[(0.80, 0.70, 0.795), (0.835, 0.60, 0.795), (0.835, -0.66, 0.795), (0.80, -0.76, 0.795)]]
    tubes(m, 'trim', slide, 0.034, BLACK, 6, both=True)
    if far:
        return
    m.add('trim', mirrored(join(*[box((0.46, 0.06, 0.05), (0.60, y, 0.79), CHASSIS) for y in (0.45, -0.50)])), SOFT)
    for sign, y, offset in ((1, FRONT_AXLE, 0.21), (-1, REAR_AXLE, 0.05)):
        m.add('trim', pipe([(0.12, sign * 0.40 + 0.06, 0.72), (offset, y - sign * 0.12, RADIUS + 0.02)], 0.032, METAL, 6), 70)
        # A damper each side: a pale sleeve and a red one over it.
        foot, top = Vector((0.60, y + sign * 0.13, RADIUS + 0.03)), Vector((0.455, y + sign * 0.17, 1.13))
        half = foot + (top - foot) * 0.45
        m.add('trim', mirrored(join(pipe([foot, half + (top - foot) * 0.05], 0.022, SILVER, 6), pipe([half, top], 0.031, SHOCK, 7))), 70)
        m.add('trim', mirrored(move(lathe([(0, 0), (0.13, 0), (0.13, 0.05), (0, 0.05)], 8, STEEL, axis=0), (0.70, y, RADIUS))), 50)
    m.add('trim', pipe([(-0.70, FRONT_AXLE + 0.17, RADIUS + 0.03), (0.70, FRONT_AXLE + 0.17, RADIUS + 0.03)], 0.018, STEEL, 6), 70)
    m.add('trim', mirrored(bar((0.70, FRONT_AXLE + 0.18, RADIUS + 0.03), (0.70, FRONT_AXLE + 0.02, RADIUS + 0.03), 0.046, 0.036, STEEL)))
    exhaust(m, (0.52, -1.40, 0.78), (0.52, -1.99, 0.74), 0.03)


def bumpers(m):
    """A short winch bumper of plate ahead, the winch's bed on it, and a plain one behind."""
    plan = [(0.43, 2.03), (0.745, 1.885), (0.745, 1.80), (0.43, 1.80)]
    ahead = prism(plan + [(-x, y) for x, y in reversed(plan)], 0.825, 0.972, BLACK, ABOVE)
    m.add('trim', ahead if m.far else soften(ahead, 0.012, 1))
    m.add('trim', box((0.86, 0.46, 0.035), (0, 1.655, 0.942), BLACK))
    behind = box((1.50, 0.12, 0.17), (0, -1.905, 0.815), BLACK)
    m.add('trim', behind if m.far else soften(behind, 0.012, 1))
    if m.far:
        return
    for x, y, z, way in ((0.35, 2.03, 0.892, 1), (0.60, -1.965, 0.815, -1)):
        ring = [(x + math.cos(a) * 0.036, y + way * 0.036, z - 0.02 + math.sin(a) * 0.045) for a in [math.tau * k / 8 for k in range(8)]]
        m.add('trim', mirrored(join(pipe(ring, 0.012, METAL, 5, loop=True), box((0.03, 0.05, 0.06), (x, y + way * 0.012, z + 0.015), BLACK))), 70)
    m.add('trim', box((0.09, 0.34, 0.08), (0, -1.86, 0.70), BLACK))
    # The spare's carrier: a post at the right of the bumper and an arm across to its hub.
    y = -1.872
    m.add('trim', pipe([(0.70, y, 0.85), (0.70, y, 1.28), (0.55, y, 1.46), (0.0, y, 1.46)], 0.024, BLACK, 6), 70)
    m.add('trim', pipe([(0.70, y, 0.96), (0.0, y, 1.36)], 0.020, BLACK, 6), 70)
    m.add('trim', move(lathe([(0, 0.02), (0.12, 0.02), (0.12, -0.18), (0, -0.18)], 8, BLACK, axis=1), (0, y, SPARE[2])), 50)


SPARE = (0.0, -2.105, 1.47)


def lamps(m):
    x, z = LAMP_AT
    round_lamp(m, 'lamp.head', P(x, NOSE, z), LAMP * SCALE, bezel=CHROME, proud=0.034, sides=18)
    if not m.far:
        x, z = PARKING_AT
        round_lamp(m, 'trim', P(x, NOSE, z), 0.042 * SCALE, bezel=CHROME, lens='#d8dcd4', proud=0.024, sides=12)
    # A tall lamp each side of the tailgate: red, with the white of the reversing lamp over it.
    x, y, z = P(0.595, TAIL, 0.835)
    square_lamp(m, 'lamp.tail', (x, y, z), (0.125, 0.115), -1, housing=BLACK, proud=0.045, rim=0.016)
    square_lamp(m, 'lamp.reverse', (x, y, z + 0.118), (0.125, 0.045), -1, housing=BLACK, lens=WHITE, proud=0.045, rim=0.016)


def build(m):
    tub(m)
    front(m)
    flares(m)
    screen(m)
    cage(m)
    inside(m)
    driver(m)
    under(m)
    bumpers(m)
    lamps(m)
    mirror(m, P(0.735, 0.17, 1.20), 0.13, (0.15, 0.19), BLACK)

    fit_wheels(m, [('f', FRONT_AXLE), ('r', REAR_AXLE)], TRACK, RADIUS, TYRE, RIM, TYRES, RIMS)
    fit_spare(m, SPARE, RADIUS, TYRE, RIM, TYRES, RIMS)

    m.point('plate.front', (0, 2.032, 0.888))
    m.point('plate.rear', (0, -1.967, 0.815), (0, 0, 180))
    m.point('hitch', (0, -2.02, 0.80), (0, 0, 180))
    m.point('winch', (0, 2.06, 1.10))
    m.point('lamp.beam', (0, 1.66, P(0, 0, LAMP_AT[1])[2]))
    m.point('seat', (-0.39, -0.40, 1.115))
    m.point('rack', (0, (HOOP_FRONT + HOOP_BACK) / 2 * SCALE, P(0, 0, ROOF)[2] + TUBE + 0.016))
    m.point('flag', P(-0.58, HOOP_BACK - 0.005, ROOF + 0.02))
    m.point('teddy', (0.39, -0.40, 1.115))


make('garage', build, __file__)
