# The brick warehouses behind the quays: the goods shed on Dessauer Strasse in the free port of Hamburg (Kleiner Grasbrook),
# of dark red brick under a low roof of felt, with a gable like a house's front and a platform for lorries and goods wagons
# along its side. Photograph (Wikimedia Commons, kept while it was drawn in .probe/refs/halls): "dessauer" (its gable and the
# side with the platform, from the street).
#
# What was taken from it, in metres, the door giving the measure:
#   the gable      a low one, its edge a parapet with a dark coping that steps up at either shoulder; under it the bricks
#                  come out in a row of steps like teeth; a string course over the ground floor's windows
#   its windows    tall, in pairs, each under a flat arch of bricks set on end, white, with a cross bar high up; over them,
#                  in the middle of the gable, narrow ones side by side
#   its side       piers of brick with the wall set back between them, windows with flat arches, doors of boards on the platform
#   the roof       dark felt in long strips, hardly steeper than it must be, going out over the walls at the side
#   also           zinc pipes at the corners; a blue door
# What is not that shed's: the gable is a third wider; the gate for lorries in the middle of the front gable, the strips of
# milky glass and the ventilators in the roof, as on other sheds of that port.
#
# A kit: a shed is laid out in bays of 4 m.
#   front      the gable with the gate for lorries, its middle at 0 and its face at z = 0
#   back       the gable with windows only
#   bay        a bay of a long wall, its middle at 0, its face at z = 0
#   dockbay    the same with a doorway 1.12 over the ground, for the platform (models/loadingdock.py)
#   roof       a bay of roof, the middle of the shed at 0
#   skylight   the same with a strip of milky glass on either slope and a ventilator on its ridge
#   doors      the leaves of the front's gate, white: the game paints them
#   dockdoor   the leaf of a `dockbay`'s doorway, white too
#
# X to the right, Y up, Z out of the wall (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.coast import lantern  # noqa: E402
from kit.house import DARK, LAMP, PANES, Opening, Place, rect, toned, window  # noqa: E402
from kit.quays import IRON, Kit, arch_over, bricks  # noqa: E402

BAY, SPAN, EAVE, RIDGE = 4.0, 20.0, 6.3, 9.1
HALF = SPAN / 2
STEEP = (RIDGE - EAVE) / HALF
DOCK = 1.12
BRICK, TONES, ARCH = '#80483a', ['#71392f', '#8f5746', '#7b4b3d', '#8a4a3a'], '#945c49'
DARKER = '#6c3b30'
PLINTH, COPING, FELT, FRAME, SILL = '#8d8880', '#4c4a48', ['#55585a', '#5b5e60', '#505355'], '#ece9df', '#a59f93'
ZINC, BLUE, BACKING = '#8f9698', '#33568a', '#3b3532'
WHITE, BOARD = '#ffffff', '#e2e2e2'
OVER = 0.55
#: How far the parapets stand over the roof.
STAND = 0.5

wall = Place((0, 0, 0), (1, 0, 0))
verge = lambda u: RIDGE + STAND - STEEP * abs(u)  # noqa: E731


def lit(u, v, w, h, glass, arch=0.16, bars=(1, 0)):
    """A white window in the wall, and what finishes it: its bars, its arch of bricks and its sill."""
    hole, bar = window(wall, u, v, w, h, glass, FRAME, border=0.08, wall=DARKER, arch=arch, bars=bars, deep=0.13)

    def finish(house):
        bar(house)
        # The cross bar high up.
        house.bar(wall(u - w / 2, v + h * 0.2, -0.13), wall(u + w / 2, v + h * 0.2, -0.13), wall.out, 0.08, 0.04, FRAME)
        arch_over(house, wall, u, v + h / 2, w, arch, ARCH)
        house.sill(wall, u - w / 2 - 0.16, u + w / 2 + 0.16, v - h / 2 - 0.08, 0.09, SILL, thick=0.09)
    hole.box = (u - w / 2 - 0.1, v - h / 2 - 0.2, u + w / 2 + 0.1, v + h / 2 + arch + 0.4)
    return hole, finish


def doorway(u0, v0, u1, v1):
    """A doorway without its leaves: a hole with a dark back a little way in."""
    hole = Opening(rect(u0, v0, u1, v1), [(0.0, 0.0, DARKER), (0.0, -0.3, DARKER)], BACKING, foot=False)
    hole.box = (u0 - 0.1, v0, u1 + 0.1, v1 + 0.4)
    return hole


# --- The gables ---------------------------------------------------------------------------------------------------------------------

GATE = (-2.3, 0.02, 2.3, 4.5)
LEVELS = (0.5, 2.4)


def panes_of(front):
    found = []
    for k, u in enumerate((-8.15, -6.45, 6.45, 8.15) if front else (-8.15, -6.45, -3.1, -1.4, 1.4, 3.1, 6.45, 8.15)):
        found.append(lit(u, 2.35, 1.15, 2.3, PANES[(k * 3 + front) % 4] if k % 3 != 1 else DARK))
    for k, u in enumerate((-1.5, 0.0, 1.5)):
        found.append(lit(u, 6.55, 0.85, 1.5, PANES[2] if k == 1 else DARK, arch=0.14, bars=(0, 0)))
    return found


def gable(house, front):
    windows = panes_of(front)
    holes = [hole for hole, _ in windows]
    if front:
        holes.append(doorway(*GATE))
        holes.append(doorway(3.55, 0.3, 4.6, 2.6))
    edges = [(-0.3, -HALF, HALF), (verge(HALF), -HALF, HALF), (verge(0), 0, 0)]
    house.slab_wall(wall, edges, holes, BRICK, 0.42, LEVELS)
    for _, finish in windows:
        finish(house)
    bricks(house, wall, 46, (-HALF + 0.9, 0.5, HALF - 0.9, verge), [hole.box for hole in holes] + [(-HALF, 4.3, HALF, 4.7)], TONES, salt=front + 3)
    # The plinth, as far as the doorways.
    for a, b in ((-HALF - 0.05, GATE[0]), (GATE[2], 3.5), (4.65, HALF + 0.05)) if front else ((-HALF - 0.05, HALF + 0.05),):
        house.box((a, -0.29, -0.2), (b, 0.5, 0.08), PLINTH, wall, bevel=0.03)
    # The string course over the windows; over the gate it goes up with a beam of steel.
    for a, b in ((-HALF, GATE[0] - 0.3), (GATE[2] + 0.3, HALF)) if front else ((-HALF, HALF),):
        house.box((a, 4.42, -0.02), (b, 4.62, 0.07), ARCH, wall)
    if front:
        house.box((GATE[0] - 0.35, GATE[3], -0.35), (GATE[2] + 0.35, GATE[3] + 0.28, 0.05), toned(IRON, 1.2), wall)
        for u in (GATE[0] - 1.9, GATE[2] + 1.9):
            lantern(house, wall, u, 3.95 if abs(u) > 4.5 else 4.9, IRON)
        # Posts that a lorry's wheels rub along.
        for u in (GATE[0] - 0.3, GATE[2] + 0.3):
            house.lathe(wall(u, 0, 0.36), [(0.15, -0.2), (0.15, 0.85), (0.1, 0.98), (0.0, 1.0)], '#c9a23a', sides=7)
        # The blue door, with its step.
        house.box((3.57, 0.3, -0.24), (4.58, 2.58, -0.16), BLUE, wall)
        for v in (0.75, 1.75):
            house.box((3.72, v - 0.3, -0.165), (4.43, v + 0.42, -0.135), toned(BLUE, 1.2), wall)
        house.box((3.35, -0.2, 0.0), (4.8, 0.3, 0.5), SILL, wall, bevel=0.03)
    teeth(house, True)
    piers(house)
    # Zinc pipes at the corners.
    for s in (-1, 1):
        u = s * (HALF - 1.12)
        house.pipe([wall(u, EAVE - 0.35, 0.1), wall(u, 0.35, 0.1), wall(u, 0.12, 0.24)], 0.065, ZINC, sides=5)
        house.box((u - 0.13, EAVE - 0.36, 0.0), (u + 0.13, EAVE - 0.05, 0.2), ZINC, wall)


def teeth(house, fine):
    """What the bricks do under the coping, the coping itself, up both slopes of the gable."""
    angle = math.atan(STEEP)
    for s in (-1, 1):
        a, b = wall(s * (HALF - 0.9), verge(HALF - 0.9) - 0.16, -0.17), wall(0, verge(0) - 0.16, -0.17)
        if fine:
            count = 11
            for k in range(count):
                u = s * (0.45 + (HALF - 1.6) * k / (count - 1))
                top = verge(u) - 0.3
                house.box((u - 0.17, top - 0.34, -0.02), (u + 0.17, top + 0.06, 0.07), ARCH, wall, soft=True)
        house.beam(a + Vector((0, -0.08, 0.11)), b + Vector((0, -0.08, 0.11)), 0.56, 0.2, DARKER)
        house.beam(a + Vector((0, 0.16, 0.01)) - Vector((s * 0.1, 0, 0)) * 0, b + Vector((0, 0.16, 0.01)), 0.6, 0.12, COPING)
    house.box((-0.45, RIDGE + STAND - 0.1, -0.5), (0.45, RIDGE + STAND + 0.34, 0.15), ARCH, wall)
    house.box((-0.53, RIDGE + STAND + 0.34, -0.56), (0.53, RIDGE + STAND + 0.48, 0.21), COPING, wall)


def piers(house):
    """The pier at either corner, which stands over the coping as a shoulder."""
    top = verge(HALF) + 0.55
    for s in (-1, 1):
        a, b = sorted((s * (HALF - 0.9), s * (HALF + 0.06)))
        house.box((a, 0.3, -0.48), (b, top, 0.1), BRICK, wall)
        house.box((a - 0.08, top, -0.56), (b + 0.08, top + 0.13, 0.18), COPING, wall)
        house.box((a - 0.05, top - 0.42, -0.53), (b + 0.05, top - 0.24, 0.15), ARCH, wall)


def gable_far(house, front):
    house.plate(wall, [(-HALF, -0.3), (HALF, -0.3), (HALF, verge(HALF)), (0, verge(0)), (-HALF, verge(HALF))], -0.42, 0.0, BRICK)
    for a, b in ((-HALF - 0.05, GATE[0]), (GATE[2], 3.5), (4.65, HALF + 0.05)) if front else ((-HALF - 0.05, HALF + 0.05),):
        house.box((a, -0.29, -0.2), (b, 0.5, 0.06), PLINTH, wall)
    if front:
        house.box((GATE[0], GATE[1], -0.1), (GATE[2], GATE[3], 0.07), BACKING, wall)
        house.box((3.55, 0.3, -0.1), (4.6, 2.6, 0.07), BLUE, wall)
        house.box((3.35, -0.2, 0.0), (4.8, 0.3, 0.5), SILL, wall)
    teeth(house, False)
    piers(house)


# --- The long walls -------------------------------------------------------------------------------------------------------------------

def long_wall(house, dock):
    windows = [lit(0, 4.45, 2.0, 0.95, PANES[3 if dock else 0], arch=0.16, bars=(2, 0))] if not dock else []
    if not dock:
        windows.append(lit(0, 1.95, 1.15, 1.75, DARK))
    holes = [hole for hole, _ in windows] + ([doorway(-1.3, DOCK, 1.3, 3.85)] if dock else [])
    house.slab_wall(wall, [(-0.3, -BAY / 2, BAY / 2), (EAVE, -BAY / 2, BAY / 2)], holes, BRICK, 0.38, LEVELS)
    for _, finish in windows:
        finish(house)
    bricks(house, wall, 9, (-1.55, 0.5, 1.55, EAVE - 0.5), [hole.box for hole in holes], TONES, salt=dock + 11)
    house.box((-BAY / 2, -0.29, -0.2), (BAY / 2, 0.5, 0.07), PLINTH, wall)
    # A pier where two bays meet, half of it in each, and steps of brick out to the eaves.
    for s in (-1, 1):
        a, b = sorted((s * BAY / 2, s * (BAY / 2 - 0.32)))
        house.box((a, 0.45, -0.1), (b, EAVE - 0.5, 0.16), BRICK, wall)
    for k, out in enumerate((0.09, 0.17, 0.25)):
        house.box((-BAY / 2, EAVE - 0.52 + k * 0.17, -0.1), (BAY / 2, EAVE - 0.35 + k * 0.17 + (0.02 if k == 2 else 0), out), (ARCH, DARKER, BRICK)[k], wall)
    if dock:
        house.box((-1.55, 3.85, -0.3), (1.55, 4.1, 0.05), toned(IRON, 1.2), wall)


def long_far(house, dock):
    house.box((-BAY / 2, -0.3, -0.38), (BAY / 2, EAVE, 0.03), BRICK)
    house.box((-BAY / 2, -0.29, -0.2), (BAY / 2, 0.5, 0.08), PLINTH)
    house.box((-BAY / 2, EAVE - 0.4, -0.1), (BAY / 2, EAVE, 0.2), DARKER)
    if dock:
        house.box((-1.3, DOCK, -0.1), (1.3, 3.85, 0.05), BACKING)


# --- The roof ---------------------------------------------------------------------------------------------------------------------------

def roof(house, glazed, fine=True):
    for s in (-1, 1):
        down = Vector((s * HALF, EAVE - RIDGE, 0)).normalized()
        out = Vector((-s * (EAVE - RIDGE), HALF, 0)).normalized()
        reach = math.hypot(HALF + OVER, STEEP * (HALF + OVER))
        house.slope((0, RIDGE, -BAY / 2), (0, 0, 1), down, BAY, reach, FELT if fine else [FELT[0]], 4 if fine else 1, pieces=1, thick=0.14, step=0.03 if fine else 0.0,
                    under='#6f675c', salt=s + 3 * glazed)
        if fine:
            # The laps of the felt, and the gutter.
            for z in (-BAY / 2 + 0.02, 0.0):
                house.bar(Vector((0, RIDGE, z + 0.4)) + down * 0.4 + out * 0.15, Vector((0, RIDGE, z + 0.4)) + down * (reach - 0.1) + out * 0.16, out, 0.12, 0.05, FELT[2])
            x = s * (HALF + OVER + 0.06)
            house.gutter((x, EAVE - STEEP * OVER + 0.06, -BAY / 2), (x, EAVE - STEEP * OVER + 0.06, BAY / 2), (s, 0, 0), ZINC, 0.1)
        if glazed:
            at = lambda d, z, h: Vector((0, RIDGE, z)) + down * d + out * h  # noqa: E731
            low, high = (0.1, 0.27) if fine else (0.05, 0.27)
            house.loft([[at(d, z, h) for z, h in ((-1.25, low), (1.25, low), (1.25, high), (-1.25, high))] for d in (3.0, 6.6)], FRAME if fine else '#aeb9ba')
            if fine:
                house.loft([[at(d, z, h) for z, h in ((-1.12, 0.2), (1.12, 0.2), (1.12, 0.285), (-1.12, 0.285))] for d in (3.12, 6.48)], '#aebfc2')
                for z in (-0.56, 0.0, 0.56):
                    house.bar(at(3.12, z, 0.285), at(6.48, z, 0.285), out, 0.06, 0.03, FRAME)
    house.loft([[Vector((x, RIDGE + y, z)) for x, y in ((-0.35, 0.02), (0.35, 0.02), (0.35, 0.13), (0.0, 0.24), (-0.35, 0.13))] for z in (-BAY / 2, BAY / 2)], COPING)
    if glazed:
        cowl(house, 8 if fine else 5)


def cowl(house, sides):
    """A ventilator on the ridge: a round neck, a drum with slots and a flat cone over it."""
    house.lathe((0, RIDGE, 0), [(0.3, 0.0), (0.3, 0.62), (0.52, 0.68), (0.52, 1.02), (0.6, 1.06), (0.0, 1.36)] if sides > 5 else [(0.38, 0.0), (0.5, 0.7), (0.5, 1.05), (0.0, 1.36)],
                ZINC, sides=sides, crease=50)


# --- The leaves of the doors ------------------------------------------------------------------------------------------------------------

def leaf(house, u0, v0, u1, v1, front, fine=True):
    """A sliding leaf of upright boards in a frame, `front` out of the wall, with a brace across it."""
    house.box((u0, v0, front - 0.06), (u1, v1, front), BOARD if fine else WHITE, wall)
    if not fine:
        return
    count = max(3, round((u1 - u0) / 0.32))
    wide = (u1 - u0) / count
    for k in range(count):
        house.box((u0 + wide * k + 0.012, v0 + 0.02, front - 0.02), (u0 + wide * (k + 1) - 0.012, v1 - 0.02, front + 0.018 + 0.004 * (k % 2)), (WHITE, '#f1f1f1', '#e9e9e9')[k % 3], wall, soft=True)
    for (a, b), (c, d) in (((u0 + 0.09, v0), (u0 + 0.09, v1)), ((u1 - 0.09, v0), (u1 - 0.09, v1)), ((u0, v0 + 0.12), (u1, v0 + 0.12)), ((u0, v1 - 0.12), (u1, v1 - 0.12)),
                           ((u0, (v0 + v1) / 2), (u1, (v0 + v1) / 2)), ((u0 + 0.1, v0 + 0.15), (u1 - 0.1, (v0 + v1) / 2 - 0.05))):
        house.bar(wall(a, b, front + 0.02), wall(c, d, front + 0.02), wall.out, 0.17, 0.05, WHITE)


def rail(house, u0, u1, v, front):
    """The rail a leaf hangs from, with its rollers."""
    house.box((u0, v, front - 0.05), (u1, v + 0.13, front + 0.09), '#565656', wall)
    for u in (u0 + 0.5, (u0 + u1) / 2 - 0.3, (u0 + u1) / 2 + 0.3, u1 - 0.5):
        house.box((u - 0.07, v - 0.24, front + 0.02), (u + 0.07, v + 0.03, front + 0.115), '#4a4a4a', wall, soft=True)


def great(house, fine=True):
    u0, v0, u1, v1 = GATE
    leaf(house, u0 - 0.12, v0, -0.02, v1 + 0.06, 0.2, fine)
    leaf(house, 0.02, v0, u1 + 0.12, v1 + 0.06, 0.2, fine)
    rail(house, u0 - 0.3, u1 + 0.3, v1 + 0.08, 0.16) if fine else house.box((u0 - 0.3, v1 + 0.06, 0.05), (u1 + 0.3, v1 + 0.21, 0.25), '#565656', wall)


def small(house, fine=True):
    # It stands open by a third.
    leaf(house, -0.74, DOCK + 0.03, 1.88, 3.9, 0.3, fine)
    rail(house, -1.5, 2.0, 3.92, 0.26) if fine else house.box((-1.5, 3.9, 0.15), (2.0, 4.05, 0.35), '#565656', wall)


start()
kit = Kit()
LOW = (0.3, 1.8, 0.14)
kit.piece('front', lambda h: gable(h, 1), lambda h: gable_far(h, 1), -50, low=LOW)
kit.piece('back', lambda h: gable(h, 0), lambda h: gable_far(h, 0), -25, low=LOW)
kit.piece('bay', lambda h: long_wall(h, 0), lambda h: long_far(h, 0), -9, low=LOW)
kit.piece('dockbay', lambda h: long_wall(h, 1), lambda h: long_far(h, 1), -2, low=LOW)
kit.piece('roof', lambda h: roof(h, 0), lambda h: roof(h, 0, False), 14)
kit.piece('skylight', lambda h: roof(h, 1), lambda h: roof(h, 1, False), 39)
kit.piece('doors', great, lambda h: great(h, False), 55, True, low=(0.0, 1.2, 0.15))
kit.piece('dockdoor', small, lambda h: small(h, False), 62, True)
kit.shaded()
export('landmark', __file__)
