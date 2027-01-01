# A family house of clay blocks as it goes up, in the stages a place sets down: a bare slab with its bars, or the whole
# shell of two storeys under the timbers of its roof.
#
# After the semi-detached houses of red clay blocks on a new estate at Efferen near Cologne, in photographs of 2020: bare
# block walls in courses 24 cm high, a grey band of concrete where each floor lies on them, lintels over every opening, the
# edge boards still on the topmost floor. Those houses are flat-roofed; the roof here, a purlin roof with its rafters,
# collar beams and laths and the sheet under the tiles on its back slope so far, is drawn by the rule of such roofs and
# not from a photograph.
#
# 11 m long and 9.5 m deep round the origin, its front to +Z, the top of its slab 0.3 m up, its eaves 6.1 m, its ridge 9.5 m.
#
#   slab    the slab        bars    the bars standing round its edge, where the walls will be
#   shell   both storeys, the floors, the gables, a wall inside and the props still under the upper floor
#   roof    the timbers, the laths and the sheet on them
#
# Blender -b --factory-startup -P models/rawhouse.py
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import House, chance, toned, walls  # noqa: E402
from kit.site import block_wall, tube, wire  # noqa: E402
from kit.works.base import bake_shade  # noqa: E402

CLAY, CONCRETE, PALE, EDGE = '#b67d5f', '#b7b3a8', '#c6c2b7', '#b9473a'
TONES = [CLAY, toned(CLAY, 1.1), toned(CLAY, 0.9), toned(CLAY, 1.04)]
MORTAR, CORNER = '#cdb8a2', '#c29072'
TIMBER, LATH, SHEET, RUST, PROP = '#cda46a', '#bd9159', '#8fa3ad', '#7b5140', '#d5a92e'
W, D, SLAB, COURSE = 11.0, 9.5, 0.3, 0.24
UPPER, EAVE, RIDGE = 3.2, 6.1, 9.5
ROOF = (RIDGE - EAVE) / (D / 2)
start()
sides = walls(W, D)
inside = walls(W, D - 0.6)

# --- The slab ----------------------------------------------------------------------------------------------------------------------------------------
house = House()
house.box((-W / 2 - 0.3, -0.15, -D / 2 - 0.3), (W / 2 + 0.3, 0.16, D / 2 + 0.3), toned(CONCRETE, 0.9))
house.box((-W / 2 - 0.1, 0.1, -D / 2 - 0.1), (W / 2 + 0.1, SLAB, D / 2 + 0.1), CONCRETE, bevel=0.03, top=PALE)
slab = house.node('slab')
house = House()
for name, place in sides.items():
    half = W / 2 if name in ('front', 'back') else D / 2
    count = round(2 * half / 0.95)
    for k in range(count):
        u = -half + 0.2 + (2 * half - 0.4) * k / count
        high = 1.0 + 0.25 * chance(k, half)
        for d in (-0.08, -0.26):
            lean = 0.05 * (chance(k, d, 3) - 0.5)
            wire(house, place(u, SLAB - 0.03, d), place(u + lean, SLAB + high + 0.08, d + lean), RUST, 0.022)
    tube(house, place(-half + 0.15, SLAB + 0.5, -0.08), place(half - 0.15, SLAB + 0.5, -0.08), RUST, 0.012)
bars = house.node('bars')

# --- The shell ---------------------------------------------------------------------------------------------------------------------------------------
house = House()


def storey(house, base, first, far=False):
    """The four walls of a storey, eleven courses of blocks on `base`; from far off in one tone, its courses told apart only where a hole begins or ends."""
    courses = [base + COURSE * k for k in range(12)]
    sill, head, last = courses[4], courses[10], courses[11]
    rows = [base, sill, head, last] if far else courses
    tones = [CLAY] if far else TONES

    def hole(u, wide, foot=None):
        return (u - wide / 2, foot or sill, u + wide / 2, head, None if far else CONCRETE)

    holes = {
        'front': [hole(-2.86, 1.88), hole(3.08, 1.88), hole(0.1, 1.24, base) if first else hole(0.1, 1.1)],
        'back': [hole(0.0, 3.9, base) if first else hole(0.0, 3.2)],
        'left': [hole(0.0, 1.7)],
        'right': [hole(0.0, 1.7)],
    }
    for k, (name, place) in enumerate({**sides, **{side: inside[side] for side in ('left', 'right')}}.items()):
        half = W / 2 if name in ('front', 'back') else (D - 0.6) / 2
        block_wall(house, place, half, rows, tones, holes[name], long=2.6, seed=base + k, mortar=None if far else MORTAR, corner=None if far else CORNER)
    # A wall inside, seen through the windows, with a doorway in it.
    door = courses[9]
    block_wall(house, inside['front'].moved(0.0, 0.0, -3.9), W / 2 - 0.3, [base, door, last], [toned(CLAY, 0.94)], [(0.9, base, 1.9, door, None)], thick=0.12, long=2.6)
    return last


def shell_of(house, far=False):
    top = storey(house, SLAB, True, far)
    house.box((-W / 2 - 0.02, top, -D / 2 - 0.02), (W / 2 + 0.02, UPPER, D / 2 + 0.02), CONCRETE, top=PALE)
    top = storey(house, UPPER, False, far)
    house.box((-W / 2 - 0.02, top, -D / 2 - 0.02), (W / 2 + 0.02, EAVE - 0.03, D / 2 + 0.02), CONCRETE, top=PALE)
    # The edge boards of the topmost floor are still on, along the front and the back.
    for name in ('front', 'back'):
        house.box((-W / 2 - 0.04, top - 0.06, 0.01), (W / 2 + 0.04, EAVE + 0.02, 0.05), EDGE, sides[name])
    # The gables, the blocks stepped under the rafters.
    for k, name in enumerate(('left', 'right')):
        if far:
            hole = (-0.6, EAVE + 0.78, 0.6, EAVE + 2.13, None)
            edges = [(EAVE - 0.03, -D / 2, D / 2), (RIDGE - 0.05, 0, 0)]
            place = sides[name]
            for u0, u1 in ((-D / 2, -0.6), (0.6, D / 2)):
                outer, inner = (u0, u1) if u0 < 0 else (u1, u0)
                high = RIDGE - 0.05 - abs(inner) * ROOF
                house.plate(place, [(u0, EAVE - 0.03), (u1, EAVE - 0.03), (inner, high)], -0.24, 0.0, CLAY)
            house.box((-0.6, EAVE - 0.03, -0.24), (0.6, hole[1], 0.0), CLAY, place)
            house.plate(place, [(-0.6, hole[3]), (0.6, hole[3]), (0.6, RIDGE - 0.05 - 0.6 * ROOF), (0.0, RIDGE - 0.05), (-0.6, RIDGE - 0.05 - 0.6 * ROOF)], -0.24, 0.0, CLAY)
            continue
        rows = [EAVE - 0.03 + 0.27 * r for r in range(13)]
        block_wall(house, sides[name], D / 2, rows, TONES, [(-0.6, rows[3], 0.6, rows[8], CONCRETE)], lambda u: RIDGE - abs(u) * ROOF, long=0.5, thick=0.24, seed=20 + k)
    if not far:
        # Props under the lower floor and the upper, seen through the openings.
        for y in (SLAB, UPPER):
            for x in (-4.2, -2.3, 2.5, 4.3):
                for z in (2.9, -2.4):
                    tube(house, (x, y, z), (x, y + 2.63, z), PROP, 0.04, 4)


shell_of(house)
shell = house.node('shell')

# --- The roof ----------------------------------------------------------------------------------------------------------------------------------------
house = House()
OVER = 0.55


def along(z):
    """How high the underside of the rafters is over `z`."""
    return RIDGE - abs(z) * ROOF


house.box((-W / 2 - 0.35, RIDGE - 0.24, -0.08), (W / 2 + 0.35, RIDGE - 0.02, 0.08), TIMBER)
for z in (-1, 1):
    house.box((-W / 2 - 0.35, EAVE, z * (D / 2 - 0.16) - 0.07), (W / 2 + 0.35, EAVE + 0.13, z * (D / 2 - 0.16) + 0.07), TIMBER)
    house.box((-W / 2 - 0.35, along(2.4) - 0.22, z * 2.4 - 0.07), (W / 2 + 0.35, along(2.4), z * 2.4 + 0.07), TIMBER)
count = 13
for k in range(count):
    x = -W / 2 - 0.27 + (W + 0.54) * k / (count - 1)
    for z in (-1, 1):
        low, high = z * (D / 2 + OVER), z * 0.02
        house.beam((x, along(low) + 0.09, low), (x, along(high) + 0.09, high), 0.11 + 0.012 * z, 0.18, toned(TIMBER, 0.94 + 0.12 * chance(k, z)))
    if k % 2:
        y = along(2.4) + 0.02
        house.box((x + 0.05, y, -2.5), (x + 0.1, y + 0.16, 2.5), TIMBER, soft=True)
# The posts under the middle purlins stand on the floor.
for x in (-3.4, 0.4, 3.6):
    for z in (-2.4, 2.4):
        house.box((x - 0.07, EAVE - 0.04, z - 0.07), (x + 0.07, along(2.4) - 0.2, z + 0.07), TIMBER, soft=True)
# Behind, the sheet is on, with its laths over it; in front only the lowest laths are nailed down yet.
run = Vector((0, -(D / 2 + OVER) * ROOF, -(D / 2 + OVER)))
out = Vector((0, 1, -ROOF)).normalized()
start_at = Vector((0, RIDGE + 0.09, 0))


def slope(side, t, lift):
    at = start_at + run * t + out * lift
    return Vector((at.x, at.y, at.z * side))


def strip(side, t0, t1, x0, x1, low, high, colour):
    """A strip across the rafters of one side, from `t0` to `t1` of the way down from the ridge."""
    house.loft([[slope(side, t, lift) + Vector((x, 0, 0)) for t, lift in ((t0, low), (t1, low), (t1, high), (t0, high))] for x in (x0, x1)], colour)


strip(1, 0.02, 1.0, -W / 2 - 0.36, W / 2 - 1.2, 0.1, 0.125, SHEET)
for k in range(15):
    strip(1, 0.03 + 0.066 * k, 0.03 + 0.066 * k + 0.011, -W / 2 - 0.38, W / 2 - 0.9 - 0.4 * (k % 2), 0.12, 0.165, toned(LATH, 0.95 + 0.1 * chance(k, 1)))
for k in range(5):
    strip(-1, 0.97 - 0.066 * k, 0.98 - 0.066 * k, -W / 2 - 0.38, W / 2 + 0.35 - 0.5 * k, 0.09, 0.135, LATH)
roof = house.node('roof')
bake_shade([slab, bars, shell, roof], among=[slab, shell, roof], reach=1.1, darkest=0.5)

# --- From far off ------------------------------------------------------------------------------------------------------------------------------------
plain = House()
plain.box((-W / 2 - 0.3, -0.15, -D / 2 - 0.3), (W / 2 + 0.3, 0.16, D / 2 + 0.3), CONCRETE)
plain.box((-W / 2 - 0.1, 0.1, -D / 2 - 0.1), (W / 2 + 0.1, SLAB, D / 2 + 0.1), CONCRETE, top=PALE)
far_slab = far_node(plain, 'far.slab')
plain = House()
shell_of(plain, True)
far_shell = far_node(plain, 'far.shell')
plain = House()
for k in range(count):
    x = -W / 2 - 0.27 + (W + 0.54) * k / (count - 1)
    for z in (-1, 1):
        low = z * (D / 2 + OVER)
        plain.pipe([(x, along(low) + 0.07, low), (x, RIDGE + 0.07, z * 0.02)], 0.085, TIMBER, 3, 180)
for y, z in ((RIDGE - 0.13, 0), (EAVE + 0.06, D / 2 - 0.16), (EAVE + 0.06, 0.16 - D / 2), (along(2.4) - 0.1, 2.4), (along(2.4) - 0.1, -2.4)):
    plain.pipe([(-W / 2 - 0.35, y, z), (W / 2 + 0.35, y, z)], 0.11, TIMBER, 3, 180)
house = plain
strip(1, 0.02, 1.0, -W / 2 - 0.36, W / 2 - 1.0, 0.1, 0.14, SHEET)
for k in range(5):
    strip(-1, 0.97 - 0.066 * k, 0.98 - 0.066 * k, -W / 2 - 0.38, W / 2 + 0.35 - 0.5 * k, 0.09, 0.135, LATH)
far_roof = far_node(plain, 'far.roof')
seen_as([far_slab], [slab])
seen_as([far_shell], [shell])
seen_as([far_roof], [roof])
not_too_dark([far_slab, far_shell, far_roof])
export('landmark', __file__)
