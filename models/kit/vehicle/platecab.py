"""The heavy off-road lorry of an army or a fire service, on one thick tube for a spine and tall
single tyres: a low cab folded from flat plates, its bumper that juts out like a plough, and its
wheels. `fireengine.py` and `sixwheeler.py` stand on it, the one
under the older shape of cab and the other under the newer.

The heights of the cab are given from the ground and its lengths from its front axle.
"""
import math

from mathutils import Vector

from .cabover import CLEAR, Facets, GLOSS, GRILLE, PLASTIC, glazed, moved, square_arch
from .emergency import ROUND
from .fittings import AMBER, SILVERED, WARM
from .skin import tidy_flat, whole
from .solids import bar, box, lathe, mirrored, move, paint, pipe, prism, soften
from .wheel import facing_left, wheel

__all__ = [
    'CAB_BACK', 'FLANGE', 'FRAME', 'LID', 'NOSE', 'OPENING', 'RADIUS', 'ROOF', 'STEEL', 'broad_cab', 'block_wheels', 'plate_cab', 'plough',
]

FRAME = '#2a2e33'
STEEL = '#c9cdcb'

# The wheels, and how far out they stand.
TRACK = 1.0
RADIUS, TYRE, RIM = 0.62, 0.44, 0.3
TYRES = dict(lugs=12, depth=0.04, land=0.55)
RIMS = dict(style='steel', colour='#454b4f', windows=8, dish=0.07, hub=0.15, slot=0.2)

# The cab, from the front axle: its nose and its back, the edge of its roof and the lid over it.
NOSE, CAB_BACK = 1.40, -0.45
CAB_ROOF, LID = 2.70, 2.92
CAB = [
    (1.12, 1.40, 0.95), (1.12, 1.40, 1.72), (1.12, 1.33, 1.99), (1.06, 0.98, 2.70),
    (1.25, 1.22, 0.95), (1.25, 1.22, 1.72), (1.25, 1.15, 1.99), (1.16, 0.85, 2.70),
    (1.25, CAB_BACK, 0.95), (1.25, CAB_BACK, 1.99), (1.16, CAB_BACK, 2.70),
]  # fmt: skip
# The newer cab: one sheet of glass from side to side, and a flat roof with nothing on it.
ROOF = 2.80
BROAD = [
    (1.17, 1.42, 0.95), (1.17, 1.37, 1.97), (1.07, 1.00, 2.73),
    (1.25, 1.28, 0.95), (1.25, 1.23, 1.97), (1.16, 0.90, 2.73),
    (1.25, CAB_BACK, 0.95), (1.25, CAB_BACK, 1.97), (1.16, CAB_BACK, 2.73),
    (1.00, 0.88, ROOF), (1.00, CAB_BACK, ROOF),
]  # fmt: skip
# The arches: what is cut out over each wheel, from its axle, and the flange round it.
OPENING = [(-0.94, 0.0), (-0.94, 0.86), (-0.46, 1.45), (0.46, 1.45), (0.94, 0.90), (0.94, 0.0)]
FLANGE = [(-1.03, 0.70), (-1.03, 0.90), (-0.51, 1.545), (0.51, 1.545), (1.03, 0.94), (1.03, 0.70)]


def plate_cab(m, axle, colour, livery=None, words=None, lamps=None, part='painted'):
    """The cab over a front axle at `axle`: a low box folded from flat plates that leans back above its
    waist, with two raked windscreens, a door on each side, a lid raised over most of its roof, and
    arches cut square. `livery(body)` prints on it before anything is fitted, `words(lid)` on the
    face of the lid, and `lamps(m, places)` is given the places at the front corners of the roof."""
    far = m.far

    def along(points):
        return moved(points, axle)

    body = Facets([(x, y + axle, z) for x, y, z in CAB], colour, 0.0 if far else 0.03)
    if livery:
        livery(body)
    hood = whole([(0, 1.36), (0.52, 1.36), (0.52, 1.64), (0.40, 1.985), (0, 1.985)])
    body.print(hood, 'front', colour, both=False, facing=0.3)
    if not far:
        body.seam([*hood, hood[0]], 'front', both=False, facing=0.3, width=0.014)
        for line in (
            [(0.27, 2.68), (0.27, 1.56), (0.50, 1.56), (0.86, 1.13), (1.21, 1.13)],
            [(1.18, 1.13), (1.18, 1.74), (1.12, 2.00), (0.85, 2.66)],
            [(-0.44, 2.675), (0.84, 2.675)],
        ):
            body.seam(along(line), 'side', width=0.014)
    # Below the doors the lorry's own step, a bright edge over it.
    body.print(along([(0.92, 1.05), (1.4, 1.05), (1.4, 1.115), (0.86, 1.115)]), 'side', STEEL, facing=0.4)
    square_arch(m, body, axle, OPENING, FLANGE, colour, part)
    # The windscreens, a post between them, and the windows of the doors.
    pane = [(0.075, 2.045), (1.05, 2.045), (0.995, 2.635), (0.075, 2.635)]
    rim = [(0.045, 2.015), (1.085, 2.015), (1.025, 2.665), (0.045, 2.665)]
    for way in (1, -1):
        glazed(m, body, [(x * way, z) for x, z in rim], 'front', [[(x * way, z) for x, z in pane]], both=False)
    glazed(m, body, along([(0.31, 2.00), (0.31, 2.645), (0.835, 2.645), (1.105, 2.09), (1.105, 2.00)]), 'side', [along([(0.35, 2.04), (0.35, 2.605), (0.805, 2.605), (1.06, 2.08), (1.06, 2.04)])])
    m.add(part, body.solid if far else tidy_flat(body.solid, 1.0), 30)

    # The lid on the roof: a raised box that leaves the front corners free for lamps.
    lid = Facets([(0.80, 0.86 + axle, 2.68), (0.76, 0.76 + axle, LID), (0.80, CAB_BACK + axle + 0.01, 2.68), (0.76, CAB_BACK + axle + 0.01, LID)], colour, 0 if far else 0.02, 1)
    if words and not far:
        words(lid)
    m.add(part, lid.solid, 30)
    wide = Facets([(1.10, 0.42 + axle, 2.672), (1.06, 0.36 + axle, LID - 0.012), (1.10, CAB_BACK + axle + 0.018, 2.672), (1.06, CAB_BACK + axle + 0.018, LID - 0.012)], colour, 0 if far else 0.02, 1)
    m.add(part, wide.solid, 30)
    if lamps:
        lamps(m, [Vector((side * 0.94, axle + 0.70, CAB_ROOF)) for side in (-1, 1)])
    if far:
        return
    # Ribs along the lid, the wipers, small lamps on the nose and the door's handle.
    for y in (0.22, -0.18):
        m.add(part, soften(box((2.02, 0.10, 0.03), (0, axle + y, LID), colour), 0.01, 1))
    slope = (1.33 - 0.98) / (2.70 - 1.99)

    def on_screen(x, z, proud=0.025):
        return Vector((x, axle + 1.33 - (z - 1.99) * slope + proud, z))

    for foot, tip in ((0.50, 0.10), (-0.55, -0.95)):
        for shift in (0, 0.035):
            m.add('trim', bar(on_screen(foot, 1.95), on_screen(tip + shift, 2.40), 0.022, 0.02, GLOSS), ROUND)
        m.add('trim', box((0.075, 0.05, 0.04), on_screen(foot, 1.94, 0.01), GLOSS))
    m.add('trim', mirrored(soften(box((0.15, 0.03, 0.06), (0.93, axle + NOSE + 0.006, 1.79), FRAME), 0.008, 1)), casts=False)
    m.add('trim', mirrored(box((0.10, 0.012, 0.035), (0.93, axle + NOSE + 0.024, 1.79), CLEAR)), casts=False)
    m.add('trim', mirrored(box((0.02, 0.17, 0.07), (1.252, axle + 0.42, 1.60), PLASTIC)))
    for z in (1.24, 1.50):
        m.add(part, mirrored(box((0.03, 0.13, 0.08), (1.252, axle + 1.17, z), colour)))
    # The mirrors: a small head over a tall one on a bowed arm.
    out, y = 1.45, axle + 1.12
    m.add('trim', mirrored(pipe([(1.21, y - 0.06, 1.90), (out - 0.02, y + 0.03, 1.94), (out, y + 0.03, 2.10), (out, y + 0.03, 2.62), (out - 0.06, y, 2.70), (1.13, y - 0.18, 2.68)], 0.018, PLASTIC, 5)), 70)
    for low, high in ((2.05, 2.42), (2.46, 2.64)):
        m.add('trim', mirrored(soften(box((0.21, 0.13, high - low), (out - 0.01, y + 0.03, (low + high) / 2), PLASTIC), 0.03, 2)))
        m.add('trim', mirrored(box((0.17, 0.01, high - low - 0.05), (out - 0.01, y - 0.04, (low + high) / 2), SILVERED)))
    # The round mirror that looks down over the nose.
    m.add('trim', bar((0.22, axle + 0.88, 2.74), (0.27, axle + NOSE - 0.04, 2.72), 0.025, 0.025, PLASTIC), ROUND)
    m.add('trim', soften(box((0.23, 0.05, 0.15), (0.27, axle + NOSE - 0.02, 2.65), PLASTIC), 0.02, 1))


def broad_cab(m, axle, colour, part='painted'):
    """The same cab in its newer shape: crisp plates under a flat roof, one wide windscreen with three
    wipers, a raised panel on the nose, one tall mirror a side, and black edging round the arches."""
    far = m.far

    def along(points):
        return moved(points, axle)

    body = Facets([(x, y + axle, z) for x, y, z in BROAD], colour, 0.0 if far else 0.018, 1)
    if not far:
        for line in (
            [(0.27, 2.68), (0.27, 1.56), (0.50, 1.56), (0.86, 1.13), (1.21, 1.13)],
            [(1.21, 1.13), (1.20, 1.78), (1.15, 2.00), (0.90, 2.68), (0.27, 2.68)],
            [(0.21, 2.68), (0.21, 1.60), (-0.40, 1.60), (-0.40, 2.68), (0.21, 2.68)],
        ):
            body.seam(along(line), 'side', width=0.014)
        body.seam([(-1.14, 1.90), (1.14, 1.90)], 'front', both=False, facing=0.3, width=0.014)
        body.seam([(-0.645, 1.41), (0.645, 1.41), (0.645, 1.795), (-0.645, 1.795), (-0.645, 1.41)], 'front', both=False, facing=0.3, width=0.014)
    # What is below the door is black, as the step and the arch are.
    body.print(along([(0.80, 0.90), (1.5, 0.90), (1.5, 1.10), (0.80, 1.10)]), 'side', PLASTIC, facing=0.3)
    square_arch(m, body, axle, OPENING, FLANGE, PLASTIC, 'trim')
    screen = [(-1.10, 2.02), (1.10, 2.02), (1.015, 2.665), (-1.015, 2.665)]
    pane = [(-1.065, 2.05), (1.065, 2.05), (0.985, 2.635), (-0.985, 2.635)]
    glazed(m, body, screen, 'front', [pane], both=False)
    glazed(m, body, along([(0.31, 2.00), (0.31, 2.645), (0.865, 2.645), (1.105, 2.09), (1.105, 2.00)]), 'side', [along([(0.35, 2.04), (0.35, 2.605), (0.835, 2.605), (1.06, 2.08), (1.06, 2.04)])])
    m.add(part, body.solid if far else tidy_flat(body.solid, 1.0), 30)
    if far:
        return

    def on_nose(x, z, proud=0.0):
        return Vector((x, axle + 1.42 - (z - 0.95) * 0.05 / 1.02 + proud, z))

    def on_screen(x, z, proud=0.025):
        return Vector((x, axle + 1.37 - (z - 1.97) * 0.37 / 0.76 + proud, z))

    m.add(part, soften(box((1.26, 0.07, 0.36), on_nose(0, 1.60, 0.004), colour), 0.018, 1), 30)
    for foot in (-0.50, 0.14, 0.78):
        m.add('trim', bar(on_screen(foot, 1.96), on_screen(foot - 0.29, 2.135), 0.022, 0.02, GLOSS), ROUND)
        m.add('trim', bar(on_screen(foot - 0.52, 2.12), on_screen(foot - 0.06, 2.15), 0.022, 0.02, GLOSS), ROUND)
        m.add('trim', box((0.075, 0.05, 0.05), on_screen(foot, 1.95, 0.01), GLOSS), ROUND)
    # Hinges of the nose, marker lamps at the roof's front corners, an amber lamp on each side and the door's handle.
    m.add('trim', mirrored(box((0.05, 0.02, 0.10), on_nose(1.0, 1.90, 0.006), GLOSS)), ROUND)
    m.add('trim', mirrored(box((0.13, 0.03, 0.04), on_screen(0.90, 2.70, 0.012), CLEAR)), ROUND, casts=False)
    m.add('trim', mirrored(box((0.03, 0.12, 0.045), (1.255, axle + 0.05, 1.70), AMBER)), ROUND, casts=False)
    m.add('trim', mirrored(box((0.02, 0.11, 0.13), (1.252, axle + 0.38, 1.74), PLASTIC)), ROUND)
    # The mirrors hang on bowed arms from the roof's edge to the door.
    out, y = 1.45, axle + 1.02
    m.add('trim', mirrored(pipe([(1.24, y, 1.88), (out - 0.05, y + 0.04, 1.93), (out, y + 0.04, 2.06), (out, y + 0.04, 2.60), (out - 0.07, y, 2.70), (1.14, y - 0.18, 2.70)], 0.018, PLASTIC, 5)), 70)
    m.add('trim', mirrored(soften(box((0.23, 0.13, 0.46), (out, y + 0.04, 2.31), PLASTIC), 0.03, 2)))
    m.add('trim', mirrored(box((0.19, 0.01, 0.40), (out, y - 0.03, 2.31), SILVERED)))


def plough(m, axle, colour, part='trim', well=('#7d8588', '#8f9698')):
    """The bumper of such a cab: a plate that leans out over its own foot, its ends swept back and down
    along the sides, with a grille of slanted slots in its middle, the lamps in wells behind bars of
    wire at its ends and a winch under the grille. `well` are the colours of the wells' floors and walls."""
    far = m.far
    front = axle + NOSE
    top, foot = 1.36, 0.80
    face, under = front + 0.34, front + 0.20
    plate = Facets([
        (1.04, face, top), (1.04, front - 0.04, top), (0.98, under, foot), (0.98, front - 0.30, foot),
        (1.275, face - 0.24, top - 0.09), (1.20, under - 0.20, foot), (1.275, front - 0.17, 1.09), (1.24, front - 0.17, foot),
    ], colour, 0 if far else 0.018, 1)  # fmt: skip
    lean = (face - under) / (top - foot)

    def on_face(x, z, proud=0.0):
        return Vector((x, face - (top - z) * lean + proud, z))

    if far:
        plate.print(whole([(0, 0.93), (0.46, 0.93), (0.46, 1.25), (0, 1.25)]), 'front', '#8d9294', both=False)
        m.add(part, plate.solid, 30)
        for side in (-1, 1):
            m.add('lamp.head', box((0.36, 0.04, 0.13), on_face(side * 0.82, 0.98), WARM))
        return
    # The grille in its middle: three rows of slanted slots.
    for row in range(3):
        for k in range(9):
            x, z = (k - 4) * 0.092, 1.245 - row * 0.095
            plate.print([(x - 0.028, z + 0.036), (x + 0.006, z + 0.036), (x + 0.028, z - 0.036), (x - 0.006, z - 0.036)], 'front', GRILLE, both=False)
    # The wells of the lamps, drawn back round the corners, with bars of wire across them.
    lamps = plate.region([(0.64, 1.075), (1.4, 1.075), (1.4, 0.875), (0.70, 0.875)], 'front', facing=0.25)
    plate.sink(lamps, 0.05, *well)
    m.add(part, tidy_flat(plate.solid, 1.0), 30)
    for side in (-1, 1):
        for x, lit in ((0.77, AMBER), (0.90, WARM), (1.03, WARM)):
            lens = lathe([(0, -0.02), (0.056, -0.02), (0.056, 0.012), (0.03, 0.022), (0, 0.024)], 10, lit, axis=1)
            m.add('lamp.head' if lit == WARM else 'trim', move(lens, on_face(side * x, 0.975, -0.035 - max(0, x - 0.98) * 0.5)), 50)
        for k in range(4):
            z = 0.895 + k * 0.053
            ends = on_face(side * (0.70 - k * 0.018), z, 0.012), on_face(side * 1.03, z, 0.012)
            m.add(part, bar(*ends, 0.012, 0.012, colour), ROUND, casts=False)
        for x in (0.835, 0.965):
            m.add(part, bar(on_face(side * x, 0.875, 0.014), on_face(side * x, 1.075, 0.014), 0.012, 0.012, colour), ROUND, casts=False)
        # The hooks, the bolts beside the grille, and the dark steps that hang under the ends.
        m.add('trim', soften(box((0.10, 0.12, 0.13), on_face(side * 0.50, 0.96, 0.04), FRAME), 0.02, 1))
        m.add('trim', bar(on_face(side * 0.50 - 0.09, 0.96, 0.11), on_face(side * 0.50 + 0.09, 0.96, 0.11), 0.045, 0.045, FRAME), ROUND)
        for x, z in ((0.50, 1.26), (0.57, 1.26), (0.53, 1.18), (0.60, 1.18)):
            m.add('trim', move(lathe([(0, 0), (0.016, 0), (0.012, 0.012), (0, 0.012)], 6, FRAME, axis=1), on_face(side * x, z)), 50, casts=False)
        for x in (1.17, 0.90):
            m.add('trim', prism([(front - 0.20, 0.82), (front + 0.12, 0.82), (front + 0.06, 0.52), (front - 0.18, 0.52)], side * x - 0.015, side * x + 0.015, PLASTIC))
        m.add('trim', box((0.28, 0.24, 0.03), (side * 1.035, front - 0.06, 0.535), STEEL))
    # The winch under the grille.
    m.add('trim', soften(box((0.62, 0.16, 0.15), on_face(0, 0.90, -0.02), FRAME), 0.015, 1))
    m.add('trim', box((0.26, 0.02, 0.07), on_face(0, 0.90, 0.066), STEEL))


def _big_wheel(plain, bright):
    """A tall tyre with blocks on a dark steel wheel, its hub standing out of the middle and its rim `bright`, if that is a colour."""
    solid = wheel(RADIUS, TYRE, RIM, TYRES, RIMS, plain)
    if bright and not plain:
        paint(solid, bright, lambda at: RIM * 0.84 < math.hypot(at.y, at.z) < RIM + 0.012 and at.x > 0.08)
    return solid


def block_wheels(m, axles, bright=None):
    """Stands the wheels: `axles` are (letter, y) from the front. The wheels of a side share one mesh."""
    first = axles[0][0]
    for letter, y in axles:
        for side, sign in (('r', 1), ('l', -1)):
            at, name = (sign * TRACK, y, RADIUS), 'wheel.%s%s' % (letter, side)
            if letter != first and not m.far:
                m.stand(name, None, at, like='wheel.' + first + side)
                continue
            solid = _big_wheel(m.far, bright)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)
