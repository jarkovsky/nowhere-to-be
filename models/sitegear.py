# What a building site hires: its fence, its skip, its mixer, its toilet and the rest.
#
# The fence, its nets, the red box for the current and the red and white barrier are after those in photographs of a new estate at
# Efferen near Cologne of 2020: panels 3.5 m long and 2 m high of wire in a frame of tubes, hung in feet of grey concrete with
# a clip between each two, nets hung on some of them. The mixer, the skip, the toilet, the barrow, the surveyor's
# tripod, the silo and the crane's bucket have no photograph of their own: they are drawn to the usual sizes of such things.
#
# Each stands on the ground round the origin, its front to +Z.
#
#   panel   3.4 m of fence along X, from its first post at X = 0      foot   a foot on its own, for the end of a run
#   net     the woven net on a panel, netloose one with a corner come loose (white: the game paints them)
#   profile the boards at a corner that is marked out: its strings are tied 0.6 m along each, 0.75 m up
#   trolley, hook    what runs along a crane's jib and what hangs from that, each from y = 0 down
#   barrier 2 m    box    the red box for the current
#   mixer   skip 3.6 m    toilet   barrow   tripod   silo 5.6 m high    bucket   the crane's, hung from y = 0
#
# Blender -b --factory-startup -P models/sitegear.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Matrix, Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, chance, toned, walls  # noqa: E402
from kit.site import rib, tube, wire  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STEEL, WIRE, CONCRETE, RED, WHITE, DARK = '#a3a9ae', '#b9bfc3', '#b4b1a8', '#c2443a', '#e8e6e0', '#34393c'
ORANGE, SKIP, BLUE, GREY, TYRE, YELLOW = '#dd7a34', '#d49a35', '#3f74b0', '#8a9196', '#2b2d2e', '#e0b32e'
start()
made = []


def piece(name, draw, simple=None, reach=0.5, painted=False):
    house = House()
    draw(house)
    near = house.node(name)
    bake_shade([near], reach=reach, darkest=0.5, floor=name not in ('bucket', 'hook', 'trolley'))
    if simple:
        house = House()
        simple(house)
        far = far_node(house, 'far.' + name)
        seen_as([far], [near], painted=[far] if painted else ())
        made.append(far)


def boxes(*those):
    def draw(house):
        for low, high, colour, *top in those:
            house.box(low, high, colour, top=top[0] if top else None)
    return draw


# --- The fence ---------------------------------------------------------------------------------------------------------------------------------------
def foot(house, x=0.0):
    house.loft([[Vector((x + sx * (0.36 - by), y, sz * (0.12 - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for by, y in ((0.0, -0.05), (0.03, 0.15))], CONCRETE)


def panel(house):
    foot(house)
    a, b = 0.05, 3.35
    for x in (a, b):
        tube(house, (x, 0.1, 0), (x, 2.02, 0), STEEL, 0.028)
    for y in (0.2, 1.96):
        tube(house, (a, y, 0), (b, y, 0), STEEL, 0.024)
    for k in range(1, 8):
        x = a + (b - a) * k / 8
        wire(house, (x, 0.19, 0), (x, 1.99, 0), WIRE, 0.012)
    for y in (0.79, 1.38):
        wire(house, (a, y, 0.012), (b + 0.03, y, 0.012), WIRE, 0.012)
    tube(house, (-0.08, 1.54, 0), (0.08, 1.54, 0), DARK, 0.055)


def far_panel(house):
    house.box((-0.35, -0.05, -0.12), (0.35, 0.14, 0.12), CONCRETE)
    for x in (0.05, 3.35):
        tube(house, (x, 0.1, 0), (x, 2.02, 0), STEEL, 0.028)
    for y in (0.2, 1.06, 1.96):
        tube(house, (0.05, y, 0), (3.35, y, 0), STEEL, 0.02)


def net(loose, far=False):
    """A woven net hung from the top rail by six eyelets: it sags between them, hangs in a few folds from some of them, and its
    lower hem is doubled. Where it is `loose` the ties of its lower right corner have gone, and that has blown back over itself."""
    def draw(house):
        columns = 9 if far else 15
        rows = [0.0, 0.3, 0.65, 1.0] if far else [0.0, 0.35, 0.67, 0.96, 1.0]
        folds = ((0.13, 0.06, 0.1, 0.08), (0.4, 0.07, 0.11, -0.07), (0.67, 0.06, 0.09, 0.05))

        def at(t, v):
            # How deep it sags halfway between two eyelets, each time a little differently.
            k = min(int(t * 5), 4)
            between = 0.04 * (1 + loose) if far else math.sin(math.pi * (t * 5 - k)) * (0.055 + 0.045 * chance(k, 3, loose))
            x = 0.15 + 3.1 * t + 0.02 * math.sin(v * 5 + t * 9) * v
            y = 1.925 - between * (1 - 0.75 * v) - v * (1.6 + 0.05 * math.sin(t * 7 + loose))
            z = 0.05 + 0.014 * loose + 0.03 * v * (1 + math.sin(t * 8 + 2 * v + loose))
            for middle, wide, deep, lean in folds:
                z += deep * math.exp(-(((t - middle - 0.03 * loose - lean * v) / wide) ** 2)) * (0.35 + 0.65 * math.sin(math.pi * min(v * 0.8 + 0.1, 1.0)))
            if loose:
                # How far past the line the corner has folded up along: it lies in front of the rest and hangs over a little.
                past = max(0.0, (t - 0.76) * 3.1 + (v - 0.72) * 1.6)
                x, y, z = x - past * 0.62, y + past * 0.5, z + 0.16 * math.sin(min(past * 2.6, 1.9))
            return Vector((x, y, z))

        points = [[at(k / columns, v) for k in range(columns + 1)] for v in rows]
        faces = []
        back = Vector((0, 0, -0.008))
        for r in range(len(rows) - 1):
            # The hem below, and the dust that has splashed up from the ground.
            row = '#ffffff' if far else ('#f4f4f4', '#ffffff', '#f6f0e6', '#cfc5b4')[r]
            for k in range(columns):
                # The weave is closer to the eye, and darker, where a fold turns away: light comes through the rest of it.
                turn = (points[r][k + 1].z + points[r + 1][k + 1].z - points[r][k].z - points[r + 1][k].z) / 2 / (3.1 / columns)
                tone = toned(row, 1 if far else 0.9 - 0.3 * max(-1.0, min(1.0, turn * 2)) if turn > 0 else 0.9 - 0.1 * max(-1.0, turn * 2))
                ring = [points[r][k], points[r + 1][k], points[r + 1][k + 1], points[r][k + 1]]
                for side in ((ring[0], ring[1], ring[2]), (ring[0], ring[2], ring[3])):
                    faces += [(list(side), tone), ([p + back for p in reversed(side)], tone)]
        edge = [(r, 0) for r in range(len(rows))] + [(len(rows) - 1, k) for k in range(1, columns + 1)]
        edge += [(r, columns) for r in range(len(rows) - 2, -1, -1)] + [(0, k) for k in range(columns - 1, 0, -1)]
        for (r, k), (s, n) in zip(edge, edge[1:] + edge[:1]):
            a, b = points[r][k], points[s][n]
            faces.append(([a, b, b + back, a + back], '#d2d2d2'))
        house.solid(faces, 75)
        for k in () if far else range(6):
            # The tie through each eyelet, round the rail.
            a = points[0][k * 3]
            wire(house, (a.x - 0.018, a.y - 0.03, a.z + 0.004), (a.x + 0.01, 1.995, -0.005), '#ffffff', 0.014)
    return draw

piece('foot', foot)
piece('panel', panel, far_panel)
piece('net', net(0), net(0, True), painted=True)
piece('netloose', net(1), net(1, True), painted=True)


def barrier(house):
    for x in (-0.8, 0.8):
        house.box((x - 0.1, 0.0, -0.3), (x + 0.1, 0.08, 0.3), DARK)
        house.box((x - 0.03, 0.05, -0.03), (x + 0.03, 1.0, 0.03), WHITE)
    for y in (0.3, 0.78):
        for k in range(5):
            house.box((-1.0 + 0.4 * k, y, 0.03), (-0.6 + 0.4 * k, y + 0.24, 0.06), RED if k % 2 == 0 else WHITE)


piece('barrier', barrier)
piece('box', lambda h: (h.box((-0.42, 0.45, -0.24), (0.42, 1.5, 0.24), RED, bevel=0.03), h.box((-0.36, 0.5, 0.235), (0.36, 1.42, 0.26), toned(RED, 1.12)), h.box((-0.14, 1.0, 0.25), (0.14, 1.22, 0.27), WHITE), h.box((0.24, 0.9, 0.25), (0.3, 1.02, 0.29), DARK),
      [h.pipe([(x, 0.5, 0), (x, 0.03, 0), (x, 0.03, 0.34)], 0.022, GREY, 4, 180) for x in (-0.36, 0.36)], h.pipe([(0.1, 0.5, -0.1), (0.14, 0.05, -0.2), (0.7, 0.03, -0.5), (1.3, 0.03, -0.3)], 0.025, DARK, 4, 180)))

# --- The mixer ---------------------------------------------------------------------------------------------------------------------------------------


def turned(house, profile, colour, at, lean, sides=12, crease=40):
    """A solid turned about a line that leans back by `lean`, its foot at `at`."""
    spin = Matrix.Rotation(lean, 3, 'X')
    rings, tones = [], []
    for radius, high, *tone in profile:
        rings.append([Vector(at) + spin @ Vector((radius * math.cos(2 * math.pi * k / sides), high, radius * math.sin(2 * math.pi * k / sides))) for k in range(sides)])
        tones.append(tone[0] if tone else tones[-1] if tones else colour)
    faces = []
    for tone, one, two in zip(tones, rings, rings[1:]):
        faces += [([one[i], one[(i + 1) % sides], two[(i + 1) % sides], two[i]], tone) for i in range(sides)]
    house.solid(faces + [(rings[0], tones[0]), (rings[-1], tones[-1])], crease)


DRUM = [(0.2, 0.0), (0.4, 0.14), (0.43, 0.42), (0.455, 0.42, toned(ORANGE, 0.72)), (0.455, 0.5, ORANGE), (0.43, 0.5), (0.28, 0.9), (0.24, 0.9, '#8d887c'), (0.33, 0.55)]


def mixer(house):
    turned(house, DRUM, ORANGE, (0.0, 0.78, -0.12), math.radians(38), 8)
    # The yoke it tips in, its stand, the wheels, the motor in its box and the big wheel it is tipped by.
    for x in (-0.53, 0.53):
        tube(house, (x, 0.98, 0.02), (x, 0.62, 0.02), GREY, 0.035)
        tube(house, (x, 0.66, 0.02), (x * 0.9, 0.04, 0.46), GREY, 0.03)
        tube(house, (x, 0.66, 0.02), (x * 0.9, 0.18, -0.42), GREY, 0.03)
        house.pipe([(x * 0.94, 0.18, -0.42), (x * 1.12, 0.18, -0.42)], 0.18, TYRE, 8, 50)
        house.pipe([(x * 1.1, 0.18, -0.42), (x * 1.15, 0.18, -0.42)], 0.1, WHITE, 5, 50)
    tube(house, (-0.53, 0.64, 0.02), (0.53, 0.64, 0.02), GREY, 0.035)
    tube(house, (-0.47, 0.06, 0.45), (0.47, 0.06, 0.45), GREY, 0.03)
    house.box((-0.86, 0.76, -0.16), (-0.55, 1.14, 0.2), toned(ORANGE, 0.9), bevel=0.04)
    wheel = [Vector((0.62, 0.95 + 0.26 * math.sin(math.pi * k / 3), 0.02 + 0.26 * math.cos(math.pi * k / 3))) for k in range(6)]
    for a, b in zip(wheel, wheel[1:] + wheel[:1]):
        tube(house, a, b, DARK, 0.017)
    tube(house, wheel[0], wheel[3], DARK, 0.015)


def far_mixer(house):
    turned(house, [(0.25, 0.0), (0.44, 0.16), (0.44, 0.5), (0.28, 0.88)], ORANGE, (0.0, 0.78, -0.12), math.radians(38), 8)
    for x in (-0.53, 0.53):
        house.pipe([(x, 0.95, 0.02), (x, 0.64, 0.02), (x * 0.9, 0.04, 0.46)], 0.04, GREY, 3, 180)
        house.pipe([(x, 0.62, 0.02), (x * 1.02, 0.18, -0.42)], 0.04, GREY, 3, 180)
        house.pipe([(x * 0.94, 0.18, -0.42), (x * 1.14, 0.18, -0.42)], 0.18, TYRE, 6)
    house.pipe([(-0.5, 0.06, 0.45), (0.5, 0.06, 0.45)], 0.035, GREY, 3, 180)
    house.box((-0.86, 0.76, -0.16), (-0.55, 1.14, 0.2), ORANGE)


piece('mixer', mixer, far_mixer)

# --- The skip ----------------------------------------------------------------------------------------------------------------------------------------
HALF = [(-1.8, 1.45), (-1.15, 0.06), (1.15, 0.06), (1.8, 1.45)]


def skip(house):
    """A trough with sloping ends, ribs down its sides and two lugs a side to lift it by, heaped with rubble."""
    side = [Vector((x, y, 0)) for x, y in HALF]
    out = lambda z, by=0.0: [Vector((p.x * (1 - by), p.y + (0.06 if by and p.y < 1 else 0), z)) for p in side]
    outer = [out(-0.87), out(0.87)]
    inner = [[Vector((-1.7, 1.45, z)), Vector((-1.35, 0.95, z)), Vector((1.35, 0.95, z)), Vector((1.7, 1.45, z))] for z in (-0.81, 0.81)]
    faces = [(outer[0], SKIP), (outer[1], SKIP)]
    for i in range(3):
        faces.append(([outer[0][i], outer[0][i + 1], outer[1][i + 1], outer[1][i]], toned(SKIP, 0.92)))
        faces.append(([inner[0][i], inner[0][i + 1], inner[1][i + 1], inner[1][i]], toned('#9b958a', 0.95) if i == 1 else toned(SKIP, 0.8)))
    faces += [(inner[0], toned(SKIP, 0.8)), (inner[1], toned(SKIP, 0.8))]
    for a, b in ((0, 0), (1, 1)):
        faces.append(([outer[a][0], inner[b][0], inner[b][3], outer[a][3]], SKIP))
    for k in (0, 3):
        faces.append(([outer[0][k], outer[1][k], inner[1][k], inner[0][k]], SKIP))
    house.solid(faces)
    for z in (-1, 1):
        house.box((-1.84, 1.38, z * 0.87 - 0.045), (1.84, 1.47, z * 0.87 + 0.045), toned(SKIP, 0.86))
        for x in (-0.95, 0.0, 0.95):
            house.box((x - 0.05, 0.1, z * 0.895 - 0.035), (x + 0.05, 1.4, z * 0.895 + 0.035), toned(SKIP, 0.9))
        for x in (-1.12, 1.12):
            house.pipe([(x, 1.02, z * 0.86), (x, 1.02, z * 1.02)], 0.07, DARK, 8)
    for x in (-0.8, 0.8):
        house.box((x - 0.06, 0.0, -0.86), (x + 0.06, 0.08, 0.86), DARK)
    house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1.48, -0.79), (1.48, -0.79), (1.48, 0.79), (-1.48, 0.79))] for s, y in ((0.99, 1.0), (0.99, 1.33), (0.4, 1.6))], '#a5a097')
    for k in range(10):
        a, r = k * 2.4, 0.42 * math.sqrt(k)
        x, z = 0.92 * r * math.cos(a), 0.36 * r * math.sin(a)
        size, turn = 0.12 + 0.09 * chance(k, 5), 3 * chance(k, 6)
        c, s, y = math.cos(turn), math.sin(turn), 1.64 - 0.22 * r
        house.loft([[Vector((x + size * (u * c - w * s), y + up * size * 0.8 + 0.3 * size * u, z + size * (u * s + w * c))) for u, w in ((-1.3, -0.7), (1.2, -0.8), (1.1, 0.7), (-1.2, 0.8))] for up in (-1.2, 1.0)], ['#b9694c', '#a5a097', '#8f6a4a', WHITE, '#8b867c'][k % 5])
    house.beam((-1.3, 1.5, 0.3), (0.9, 2.0, -0.35), 0.16, 0.05, '#b08a57')


def far_skip(house):
    house.loft([[Vector((x, y, z)) for x, y in HALF] for z in (-0.92, 0.92)], SKIP, ends=SKIP)
    house.loft([[Vector((x * s, y, z * s)) for x, z in ((-1.5, -0.75), (1.5, -0.75), (1.5, 0.75), (-1.5, 0.75))] for s, y in ((1.06, 1.4), (1.06, 1.475), (0.45, 1.76))], '#a5a097')


piece('skip', skip, far_skip)

# --- The toilet --------------------------------------------------------------------------------------------------------------------------------------


def toilet(house):
    house.box((-0.58, 0.0, -0.6), (0.58, 0.16, 0.6), DARK)
    house.box((-0.55, 0.15, -0.55), (0.55, 2.02, 0.55), BLUE)
    sides = walls(1.1, 1.1)
    for name, place in sides.items():
        # The posts of its corners, two sides of each at a time.
        if name in ('front', 'back'):
            for u in (-0.515, 0.515):
                house.box((u - 0.065, 0.16, -0.09), (u + 0.065, 2.01, 0.03), toned(BLUE, 0.82), place)
        if name != 'front':
            for k in range(4):
                rib(house, (-0.36 + 0.2 * k, 0.28, 0), (-0.24 + 0.2 * k, 1.62, 0.018), toned(BLUE, 1.1), place)
            for k in range(3):
                rib(house, (-0.34, 1.72 + 0.085 * k, 0), (0.34, 1.76 + 0.085 * k, 0.02), toned(BLUE, 0.84), place)
    door = sides['front']
    house.box((-0.42, 0.2, -0.01), (0.42, 1.96, 0.035), toned(BLUE, 1.14), door)
    for v0, v1 in ((0.32, 0.95), (1.06, 1.72)):
        house.box((-0.32, v0, 0.03), (0.32, v1, 0.05), BLUE, door)
    house.box((0.28, 0.98, 0.03), (0.38, 1.1, 0.07), WHITE, door)
    house.box((-0.1, 1.4, 0.045), (0.1, 1.6, 0.058), WHITE, door)
    # A roof of milky plastic with its corners rounded off, and the pipe through it.
    house.loft([[Vector((sx * (0.6 - by), y, sz * (0.6 - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for by, y in ((0.0, 2.0), (0.0, 2.08), (0.12, 2.2), (0.35, 2.26))], WHITE)
    house.pipe([(-0.36, 2.1, -0.36), (-0.36, 2.5, -0.36)], 0.05, DARK, 6)


piece('toilet', toilet, lambda h: (boxes(((-0.58, 0.0, -0.6), (0.58, 0.16, 0.6), DARK), ((-0.57, 0.15, -0.57), (0.57, 2.02, 0.57), BLUE))(h),
      h.loft([[Vector((sx * (0.6 - by), y, sz * (0.6 - by))) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for by, y in ((0.0, 2.0), (0.0, 2.08), (0.25, 2.25))], WHITE),
      h.box((-0.4, 2.1, -0.4), (-0.32, 2.5, -0.32), DARK)))


# --- The smaller things -------------------------------------------------------------------------------------------------------------------------------
def barrow(house):
    """A wheelbarrow, its wheel to +Z."""
    house.loft([[Vector((x * w, y, z)) for x, z in ((-1, -b), (1, -b), (0.8, f), (-0.8, f))] for w, b, f, y in ((0.2, 0.18, 0.16, 0.34), (0.33, 0.36, 0.46, 0.64))], '#4b7f5c', ends='#3a6348')
    house.loft([[Vector((x * w, y, z)) for x, z in ((-1, -b), (1, -b), (0.8, f), (-0.8, f))] for w, b, f, y in ((0.28, 0.3, 0.38, 0.63), (0.14, 0.14, 0.2, 0.74))], '#d8c48e')
    for x in (-0.24, 0.24):
        house.pipe([(x * 0.3, 0.2, 0.62), (x, 0.36, 0.1), (x * 1.05, 0.55, -0.85)], 0.022, GREY, 4, 180)
        tube(house, (x, 0.38, -0.2), (x, 0.0, -0.28), GREY, 0.02)
        tube(house, (x * 1.05, 0.545, -0.82), (x * 1.06, 0.56, -1.0), DARK, 0.03, 5)
    house.pipe([(-0.05, 0.19, 0.62), (0.05, 0.19, 0.62)], 0.19, TYRE, 10, 50)
    house.pipe([(-0.06, 0.19, 0.62), (0.06, 0.19, 0.62)], 0.1, RED, 8, 50)


def tripod(house):
    """A surveyor's instrument on its legs, its glass to +Z."""
    for k in range(3):
        a = 2 * math.pi * k / 3 + 0.5
        for s in (-0.05, 0.05):
            tube(house, (0.52 * math.cos(a), 0.0, 0.52 * math.sin(a)), (0.07 * math.cos(a) - s * math.sin(a), 1.35, 0.07 * math.sin(a) + s * math.cos(a)), YELLOW, 0.016)
    house.lathe((0, 1.33, 0), [(0.1, 0.0), (0.1, 0.04), (0.06, 0.05), (0.06, 0.1)], DARK, 8)
    house.box((-0.1, 1.42, -0.06), (0.1, 1.66, 0.06), YELLOW, bevel=0.02)
    house.pipe([(0, 1.56, -0.11), (0, 1.56, 0.13)], 0.045, DARK, 8)
    house.box((-0.06, 1.66, -0.012), (0.06, 1.7, 0.012), DARK)


def silo(house):
    """A silo of dry mortar on four legs, its pump under it."""
    house.lathe((0, 0, 0), [(0.14, 1.15), (0.2, 1.3), (1.02, 2.5), (1.06, 2.56), (1.06, 5.2), (1.0, 5.32), (0.24, 5.55), (0.24, 5.62), (0.0, 5.62)], '#dfe0dc', 11, 40)
    for y in (2.52, 3.85, 5.14):
        house.lathe((0, y, 0), [(1.05, 0.0), (1.1, 0.015), (1.1, 0.075), (1.05, 0.09)], '#8fa0ab', 14, 35)
    for sx in (-1, 1):
        for sz in (-1, 1):
            house.beam((sx * 0.84, 0.0, sz * 0.84), (sx * 0.76, 2.9, sz * 0.76), 0.11, 0.11, '#7c8d98', up=(0, 0, 1))
            house.box((sx * 0.84 - 0.16, 0.0, sz * 0.84 - 0.16), (sx * 0.84 + 0.16, 0.04, sz * 0.84 + 0.16), DARK)
    for s in (-1, 1):
        for a, b in (((-1, s), (1, s)), ((s, -1), (s, 1))):
            tube(house, (a[0] * 0.82, 0.5, a[1] * 0.82), (b[0] * 0.78, 1.9, b[1] * 0.78), '#7c8d98', 0.03, 4)
    house.box((-0.3, 0.1, -0.28), (0.5, 0.62, 0.28), YELLOW, bevel=0.04)
    house.pipe([(0, 1.2, 0), (0, 0.6, 0)], 0.12, DARK, 8)
    house.pipe([(0.48, 0.3, 0.0), (0.95, 0.06, 0.25), (1.3, 0.05, 0.9), (0.9, 0.05, 1.5)], 0.04, DARK, 5, 180)
    # The ladder up its side.
    for x in (-0.18, 0.18):
        tube(house, (x, 0.5, 1.14), (x, 5.3, 1.14), STEEL, 0.02)
    for k in range(14):
        wire(house, (-0.18, 0.7 + 0.33 * k, 1.14), (0.2, 0.7 + 0.33 * k, 1.14), STEEL, 0.02)


def far_silo(house):
    house.lathe((0, 0, 0), [(0.16, 1.15), (1.06, 2.54), (1.08, 5.24), (0.24, 5.6)], '#dfe0dc', 9, 60)
    for sx in (-1, 1):
        for sz in (-1, 1):
            house.pipe([(sx * 0.84, 0.0, sz * 0.84), (sx * 0.78, 2.7, sz * 0.78)], 0.08, '#7c8d98', 3, 180)
    house.box((-0.3, 0.1, -0.28), (0.5, 0.62, 0.28), YELLOW)
    house.pipe([(0, 1.25, 0), (0, 0.55, 0)], 0.13, DARK, 4)
    house.pipe([(0, 0.5, 1.14), (0, 5.3, 1.14)], 0.05, STEEL, 3)


def bucket(house):
    """The bucket concrete is let down in: a funnel under a ring, its bail over it, a flap at the foot."""
    house.lathe((0, -2.1, 0), [(0.14, 0.0), (0.16, 0.16), (0.5, 0.72), (0.52, 1.3), (0.56, 1.3), (0.56, 1.36), (0.48, 1.36, '#a5a097'), (0.0, 1.24)], '#5f7f96', 12, 35)
    for s in (-1, 1):
        tube(house, (s * 0.53, -0.76, 0), (0.0, -0.05, 0), DARK, 0.03, 4)
        tube(house, (0.4 * s, -1.4, 0.32), (0.34 * s, -2.12, 0.28), DARK, 0.025)
        tube(house, (0.4 * s, -1.4, -0.32), (0.34 * s, -2.12, -0.28), DARK, 0.025)
    house.pipe([(0.15, -1.95, 0), (0.55, -1.8, 0), (0.8, -1.55, 0)], 0.025, RED, 4, 180)


piece('barrow', barrow)
piece('tripod', tripod)


def profile(house):
    """The boards a corner of a house is marked out on: three posts and two boards at a right angle, the string tied round each."""
    for x, z in ((0.0, 0.0), (1.25, 0.0), (0.0, -1.25)):
        house.box((x - 0.035, -0.1, z - 0.035), (x + 0.035, 0.82, z + 0.035), '#b9935c')
    house.box((-0.12, 0.6, 0.035), (1.4, 0.74, 0.06), '#d2ae72')
    house.box((-0.06, 0.59, -1.4), (-0.035, 0.73, 0.12), '#c8a266')
    for a, b in (((0.6, 0.745, 0.02), (0.6, 0.745, 0.075)), ((-0.075, 0.735, -0.6), (-0.02, 0.735, -0.6))):
        tube(house, a, b, '#c8503a', 0.018)


piece('profile', profile)


def trolley(house):
    """What runs along a crane's jib, hung under it at y = 0: two side plates, four wheels, the drum the rope goes round."""
    for z in (-0.34, 0.34):
        house.box((-0.45, -0.3, z - 0.03), (0.45, -0.06, z + 0.03), '#55595c', bevel=0.03)
        for x in (-0.32, 0.32):
            house.pipe([(x, -0.06, z - 0.07), (x, -0.06, z + 0.07)], 0.09, DARK, 8, 50)
    for x in (-0.36, 0.36):
        house.box((x - 0.04, -0.28, -0.33), (x + 0.04, -0.18, 0.33), '#55595c')
    house.pipe([(0, -0.24, -0.33), (0, -0.24, 0.33)], 0.1, '#7b8186', 8, 50)


def hook(house):
    """The block on the end of the rope, its foot under y = 0, and the hook in it."""
    for z in (-0.09, 0.09):
        house.loft([[Vector((x, y, z + by)) for x, y in ((-0.19, -0.1), (-0.1, 0.0), (0.1, 0.0), (0.19, -0.1), (0.15, -0.42), (0.06, -0.52), (-0.06, -0.52), (-0.15, -0.42))] for by in (-0.022, 0.022)], RED, ends=RED)
    house.pipe([(0, -0.2, -0.08), (0, -0.2, 0.08)], 0.17, DARK, 10, 50)
    bend = [(0.0, -0.45, 0.0), (0.0, -0.62, 0.0)] + [(0.1 - 0.12 * math.cos(a), -0.72 - 0.12 * math.sin(a), 0.0) for a in (0.0, 0.8, 1.6, 2.4, 3.2)]
    house.pipe([Vector(p) for p in bend], 0.035, DARK, 5, 60)


piece('trolley', trolley)
piece('hook', hook)
piece('silo', silo, far_silo)
piece('bucket', bucket)
not_too_dark(made)
export('landmark', __file__)
