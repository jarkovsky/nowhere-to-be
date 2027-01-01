# The chapel on the summit: a round one of coursed brown stone under a cone of slates half hidden in snow, with a low apse.
#
# Traced from the rotunda of Saint Peter at Starý Plzenec, built in the tenth century (four photographs on Wikimedia
# Commons: the apse square on, the side with the window, and two from further off). What was measured from them, a
# grown person by the wall being 1.7 m, and brought to the 5.8 m across that the summit has room for:
#   the nave     a plain drum, 4.5 m high and 5.8 across, of flat brown stones in courses, and a dark beam under the eaves
#   the roof     a cone of slates at 45 degrees with hardly any eaves, its point in a cap of sheet
#   the cross    four round leaves in one plate, 0.9 m across, on a stem that grows out of the cap
#   the apse     3.5 m across and 3.1 m high, under half a cone of slates that leans on the nave
#   the windows  small, round-headed, deep in a surround of pale dressed stone: one in the apse, one high in the nave
# The door is on the side none of them shows: a round-headed way in the same pale stone. The second window in the nave,
# the lamp by the door and the snow are the game's.
#
#   summitchapel   all of it
#   far            the same drum, cones and apse, plain; the game sets the windows' glass on them
#
# Its frame is that of src/world/landmarks/summittop.js: the origin on the ground in the middle of the nave, the door to +Z.
#
# Blender -b --factory-startup -P models/summitchapel.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.grand import block  # noqa: E402
from kit.house import PANES, House, Place, chance, rect  # noqa: E402
from kit.peaks.courses import bedded, coursed, courses  # noqa: E402
from kit.peaks.far import take_after  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

STONES = ['#e6cba6', '#dfc29b', '#ecd4b0', '#dbbc94', '#e4c69c', '#ddc09f']
DRESSED, CAP, BEAM = '#e0cfae', '#b5a587', '#3a2f28'
SLATES, SHEET, IRON = ['#54565b', '#5d5f64', '#4c4e53'], '#6c6d70', '#33312f'
OAK, SNOW = '#6b4327', '#eef3f8'

SIDES = 18
R, WALL = 2.9, 4.5  # out to the corners of the nave, and up to its eaves
EAVE, REACH, POINT = 4.52, 3.12, 7.5
APSE_Z, APSE_R, APSE_WALL = -2.05, 1.72, 3.05
FLAT = R * math.cos(math.pi / SIDES)


def ring(radius, y, x=0.0, z=0.0, sides=SIDES):
    """A ring of `sides` corners with the middle of one side to the front, turning as an outline does."""
    step = 2 * math.pi / sides
    return [Vector((x + math.sin((k - 0.5) * step) * radius, y, z + math.cos((k - 0.5) * step) * radius)) for k in range(sides)]


def flat(corners):
    return [(p.x, p.z) for p in corners]


def facing(degrees, out):
    """A place on a round wall, `degrees` round to the right from the door, `out` from the middle of the nave."""
    a = math.radians(degrees)
    return Place((math.sin(a) * out, 0, math.cos(a) * out), (math.cos(a), 0, -math.sin(a)))


def arch(half, low, spring, steps=6):
    return [(-half, low), (half, low)] + [(math.cos(math.pi * k / steps) * half, spring + math.sin(math.pi * k / steps) * half) for k in range(steps + 1)]


def surround(house, place, half, low, spring, fill, band=0.2, proud=0.08, lit=False):
    """A round-headed opening in dressed stone that stands `proud` of the wall: the band round it, its slanting sides and
    what fills it, which lies just proud of the wall behind."""
    outer, inner = arch(half + band, low - (band * 0.7 if lit else 0), spring), arch(half, low, spring)
    faces = []
    rings = [[place(u, v, d) for u, v in line] for line, d in ((outer, -0.25), (outer, proud), (inner, proud), (inner, 0.02))]
    faces.append((rings[0], DRESSED))
    for one, two in zip(rings, rings[1:]):
        for i in range(len(one)):
            j = (i + 1) % len(one)
            faces.append(([one[i], one[j], two[j], two[i]], DRESSED if one is not rings[2] else CAP))
    faces.append((rings[3], fill))
    house.solid(faces, 50)


def cone(house, x, z, reach, low, top, courses, sides=SIDES, thick=0.09):
    """A cone of slates in `courses`, each standing off the one below it, each of three stretches of its own tone."""
    rise = top - low
    lines = [ring(reach - 0.03, low - thick, x, z, sides)]
    for k in range(courses):
        # Only what the snow leaves bare is laid in courses.
        t0, t1 = k / 9, (k + 1) / 9
        if k == courses - 1:
            t1 = 0.97
        lines += [ring(reach * (1 - t0) + 0.03, low + rise * t0 + 0.03, x, z, sides), ring(reach * (1 - t1), low + rise * t1, x, z, sides)]
    faces = [(lines[0], BEAM)]
    for n, (one, two) in enumerate(zip(lines, lines[1:])):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], SLATES[int(chance((i + n) % sides // 3, n // 2, 5.5) * 3)]))
    faces.append((lines[-1], SLATES[0]))
    house.solid(faces, 40)


def snowcap(house, x, z, reach, low, top, upto, bare, sides=SIDES, deep=0.3, plain=False):
    """The snow on a cone: it lies `bare(angle)` of the way up from the eaves, where the wind or the sun has had the rest,
    up to `upto` of the way, and ends in a round lip."""
    rise = top - low
    step = 2 * math.pi / sides

    def line(t_of, over):
        out = []
        for k in range(sides):
            a = (k - 0.5) * step
            t = t_of(k, a)
            out.append(Vector((x + math.sin(a) * reach * (1 - t), low + rise * t + over, z + math.cos(a) * reach * (1 - t))))
        return out

    lines = [line(lambda k, a: bare(a), 0.0), line(lambda k, a: bare(a) + 0.005, deep * 0.55), line(lambda k, a: bare(a) + 0.07, deep),
             line(lambda k, a: upto - 0.05, deep * 0.7), line(lambda k, a: upto, 0.02)]
    if plain:
        lines = [lines[0], line(lambda k, a: bare(a) + 0.03, deep), line(lambda k, a: upto, 0.1)]
    faces = [(lines[0], SNOW), (lines[-1], SNOW)]
    for one, two in zip(lines, lines[1:]):
        for i in range(sides):
            j = (i + 1) % sides
            faces.append(([one[i], one[j], two[j], two[i]], SNOW))
    house.solid(faces, 50)


start()
house = House()

# --- The nave and the apse: squared stones in courses, the foot of them dark with damp -----------------------------------------
levels = [-0.6, 0.2] + courses(0.2, APSE_WALL, salt=3)[1:]
low = levels[:]
levels += courses(APSE_WALL, WALL, salt=6)[1:]
FOOT = (0.66, 0.76, 0.88, 0.95)
laid = coursed(house, 0, 0, R - 0.04, levels, STONES, 48, foot=FOOT, salt=3)
laid += coursed(house, 0, APSE_Z, APSE_R - 0.05, low, STONES, 30, arc=(7, 23), foot=FOOT, salt=8)
house.lathe((0, 0, 0), [(R - 0.1, WALL - 0.16), (R + 0.07, WALL - 0.15), (R + 0.09, WALL + 0.04), (R - 0.1, WALL + 0.05)], BEAM, SIDES, 40, math.pi / SIDES)

# --- The roofs, their snow, the cap and the cross ------------------------------------------------------------------------------
cone(house, 0, 0, REACH, EAVE, POINT, 4)
def bared(a):
    return 0.02 + 0.3 * max(0.0, math.cos(a - 0.5)) ** 1.5 + 0.05 * chance(int(a * 9), 2.2)


# The weather comes from the back: the sun has the front of the roof half clear.
snowcap(house, 0, 0, REACH, EAVE + 0.02, POINT, 0.9, bared)
cone(house, 0, APSE_Z, APSE_R + 0.2, APSE_WALL + 0.02, APSE_WALL + 1.2, 1, sides=14)
snowcap(house, 0, APSE_Z, APSE_R + 0.2, APSE_WALL + 0.04, APSE_WALL + 1.2, 0.8, lambda a: 0.02 + 0.05 * chance(int(a * 9), 7.2), sides=14, deep=0.34)
house.lathe((0, 0, 0), [(0.3, POINT - 0.3), (0.31, POINT - 0.26), (0.06, POINT + 0.06), (0.04, POINT + 0.22), (0.05, POINT + 0.34), (0.0, POINT + 0.35)], SHEET, 8, 50)
leaves = []
for k in range(24):
    a = 2 * math.pi * k / 24
    near = abs(((a + math.pi / 4) % (math.pi / 2)) - math.pi / 4)  # how far round from the middle of a leaf
    far_out = 0.27 * math.cos(near) + math.sqrt(max(0.0, 0.17 ** 2 - (0.27 * math.sin(near)) ** 2)) if near < 0.68 else 0.17
    leaves.append((math.cos(a) * far_out, POINT + 0.74 + math.sin(a) * far_out))
house.plate(Place((0, 0, 0), (1, 0, 0)), leaves, -0.025, 0.025, IRON, 30)

# --- The windows and the door ---------------------------------------------------------------------------------------------------
for degrees, out, v, pick in ((80, FLAT, 2.95, 1), (-80, FLAT, 2.95, 2), (180, -APSE_Z + APSE_R * math.cos(math.pi / 14), 1.55, 0)):
    here = facing(degrees, out)
    surround(house, here, 0.2, v, v + 0.5, PANES[pick], band=0.14, lit=True)
    house.bar(here(0, v, 0.02), here(0, v + 0.69, 0.02), here.out, 0.035, 0.03, IRON)
    for up in (0.25, 0.5):
        house.bar(here(-0.2, v + up, 0.02), here(0.2, v + up, 0.02), here.out, 0.03, 0.025, IRON)
door = facing(0, FLAT)
surround(house, door, 0.55, 0.12, 1.6, OAK, band=0.26, proud=0.2)
for u in (-0.33, -0.11, 0.11, 0.33):
    house.bar(door(u, 0.16, 0.02), door(u, 1.58 + math.sqrt(0.53 ** 2 - u * u), 0.02), door.out, 0.035, 0.018, '#4d2f1b')
for v in (0.55, 1.5):
    house.bar(door(-0.52, v, 0.03), door(0.3, v, 0.03), door.out, 0.07, 0.035, IRON)
house.box((0.34, 0.98, 0.03), (0.42, 1.12, 0.1), IRON, door, soft=True)
house.lamp(facing(20, FLAT), 0.02, 1.95)
# The step.
house.box((-0.95, -0.4, FLAT - 0.1), (0.95, 0.1, FLAT + 0.75), CAP, bevel=0.04)
body = house.node('summitchapel')

# --- The far shape --------------------------------------------------------------------------------------------------------------
plain = House()
for a, b in ((-0.6, 0.2), (0.2, 1.1), (1.1, 2.7), (2.7, WALL - 0.14)):
    plain.lathe((0, 0, 0), [(R - 0.02, a), (R - 0.02, b)], STONES[0], 14, 40, math.pi / 14)
outline = [(math.sin(2 * math.pi * k / 30) * (APSE_R - 0.04), APSE_Z + math.cos(2 * math.pi * k / 30) * (APSE_R - 0.04)) for k in range(7, 24, 2)]
plain.lathe((0, 0, 0), [(REACH - 0.1, WALL - 0.2), (REACH + 0.02, EAVE), (0.3, POINT - 0.28), (0.08, POINT + 0.04), (0.05, POINT + 0.4)], SLATES[0], 12, 40, math.pi / 12)
snowcap(plain, 0, 0, REACH, EAVE + 0.02, POINT, 0.9, bared, sides=12, deep=0.28, plain=True)
for a, b in ((-0.6, 0.2), (0.2, 1.1), (1.1, APSE_WALL)):
    block(plain, outline, a, b, STONES[0])
plain.lathe((0, 0, APSE_Z), [(APSE_R + 0.1, APSE_WALL - 0.06), (APSE_R + 0.2, APSE_WALL + 0.12), (APSE_R + 0.02, APSE_WALL + 0.42), (0.3, APSE_WALL + 1.2)], SNOW, 10, 40, math.pi / 10)
plain.plate(Place((0, 0, 0), (1, 0, 0)), [(math.cos(math.pi * k / 4) * 0.4, POINT + 0.74 + math.sin(math.pi * k / 4) * 0.4) for k in range(8)], -0.03, 0.03, IRON)
plain.plate(door, arch(0.81, 0.12, 1.6, 4), -0.2, 0.19, DRESSED)
plain.plate(door, arch(0.55, 0.12, 1.6, 4), 0.1, 0.2, OAK)
plain.box((-0.95, -0.4, FLAT - 0.1), (0.95, 0.1, FLAT + 0.75), CAP)
for degrees, out, v in ((80, FLAT, 2.95), (-80, FLAT, 2.95), (180, -APSE_Z + APSE_R * math.cos(math.pi / 14), 1.55)):
    plain.plate(facing(degrees, out), rect(-0.33, v - 0.1, 0.33, v + 0.8), -0.2, 0.015, DRESSED)
far = plain.node('far')

bake_shade([body], reach=0.9, darkest=0.6)
bedded(body, laid, bed=0.76, end=0.88)
bake_shade([far], reach=1.0, darkest=0.65)
take_after(far, [body], finest=1.4, within=18)
export('landmark', __file__)
