"""What the small trailers drawn by a car have in common: the coupling that drops over the car's
ball with its damper and brake lever, the jockey wheel that winds down beside it, boards of
pressed sheet and the posts that hold them, the bar with the lamps at the back, and road
wheels that all share one mesh. A trailer's origin is on the ground under its axle, or midway
between its two, and its ball is at `(0, eye, height)`.
"""
from mathutils import Vector

from .fittings import AMBER, RED, RUBBER, WHITE
from .odd import guard
from .solids import ABOVE, FRONT, bar, box, join, lathe, mirrored, move, paint, pipe, prism, slice_at, sweep
from .wheel import wheel

__all__ = [
    'BLACK', 'GALVANISED', 'GRIP', 'SMOOTH', 'TIMBER', 'WEATHERED', 'ZINC', 'board', 'coupling', 'drawbar', 'far_wheel', 'fluted', 'jockey',
    'lamp_bar', 'mudguard', 'planks', 'ring_wheel', 'road_wheels', 'stand_road_wheels', 'tail_lamp',
]

GALVANISED = '#b0b4ae'
ZINC = '#979c97'
BLACK = '#282c2f'
GRIP = '#b3322a'
TIMBER = '#b98a5c'
WEATHERED = '#a5794f'

# The angle for a thin plate or a small rod whose edges need not be sharp: its corners are then
# shared by the faces that meet there, which halves what it costs in the file, and the widest
# of them keeps it looking flat.
SMOOTH = 120


# --- Wheels -------------------------------------------------------------------------------------


def road_wheels(m, axles, x, radius, width=0.18, rim=0.18, colour='#c3c9c8', windows=8):
    """The wheels of a small road trailer, plain steel ones on road tyres: `axles` are how far
    along each axle is, from the front. They are all one mesh."""
    fit = dict(style='steel', colour=colour, windows=windows, dish=0.045, hub=0.05, sunk=0.02, slot=0.5)
    near = dict(tread='road', sides=20, grooves=0, shoulder=0.03)
    solid = far_wheel(radius, width, rim, colour) if m.far else wheel(radius, width, rim, near, fit)
    stand_road_wheels(m, axles, x, radius, solid)


def far_wheel(radius, width, rim, colour):
    """A road wheel from far off: a drum with a disc of the rim's colour on its outer face."""
    half = width / 2
    solid = lathe([(0, -half), (radius, -half), (radius, half), (rim * 1.05, half), (0, half + 0.004)], 9, RUBBER)
    return paint(solid, colour, lambda at: at.x > half and abs(at.y) < rim and abs(at.z - 0) < rim)


def stand_road_wheels(m, axles, x, radius, solid):
    """Stands copies of one right-hand wheel at both ends of every axle, those on the left turned round."""
    first = None
    letters = 'r' if len(axles) == 1 else 'fr'
    for letter, y in zip(letters, axles):
        for side, sign in (('r', 1), ('l', -1)):
            name, at = 'wheel.%s%s' % (letter, side), (sign * x, y, radius)
            turn = (0, 0, 0) if sign > 0 else (0, 0, 180)
            if m.far:
                m.stand(name, solid.copy(), at, turn=turn)
            elif first:
                m.stand(name, None, at, like=first, turn=turn)
            else:
                m.stand(name, solid, at)
                first = name


def ring_wheel(radius, width, rim, colour, hub, segments=10):
    """A little wheel that only stands: a tyre with rounded shoulders, and its disc painted on it."""
    half = width / 2
    solid = lathe([(0, -half), (rim, -half), (radius * 0.96, -half), (radius, 0), (radius * 0.96, half), (rim, half), (0, half)], segments, colour)
    return paint(solid, hub, lambda at: abs(at.x) > half - 1e-4 and at.y ** 2 + at.z ** 2 < (rim * 0.98) ** 2)


# --- What goes to the car -----------------------------------------------------------------------


def coupling(m, eye, height, tube=0.05, brake=True, grip=GRIP):
    """The coupling head over the car's ball at `(0, eye, height)`, its handle on top, the rubber
    bellows of the damper behind it, and with `brake` its housing and the lever of the parking brake. It ends 0.62 m behind the ball."""
    if m.far:
        m.add('trim', bar((0, eye + 0.05, height + 0.02), (0, eye - 0.62, height), 0.1, 0.1, GALVANISED))
        return
    # The head: a pressed cup, broad over the ball and drawn in to the shank.
    rows = [(0.075, 0.034, 0.01, 0.055), (0.05, 0.058, -0.02, 0.075), (-0.03, 0.062, -0.035, 0.08), (-0.10, 0.04, -0.03, 0.065), (-0.19, 0.036, -0.032, 0.04)]
    rings = []
    for y, half, low, high in rows:
        cut = half * 0.45
        rings.append([Vector((x, eye + y, height + z)) for x, z in ((-half, low), (half, low), (half, high - cut), (half - cut, high), (cut - half, high), (-half, high - cut))])
    m.add('trim', sweep(rings, GALVANISED), 50)
    m.add('trim', bar((0, eye - 0.02, height + 0.09), (0, eye - 0.19, height + 0.125), 0.036, 0.028, grip), SMOOTH)
    # The bellows, three folds of rubber.
    folds = [(0.0, 0.0)]
    for k in range(3):
        folds += [(0.036, 0.06 * k), (0.052, 0.06 * k + 0.03)]
    folds += [(0.036, 0.18), (0.0, 0.18)]
    m.add('trim', move(lathe(folds, 7, RUBBER, axis=1), (0, eye - 0.36, height)), SMOOTH)
    housing = [(-0.055, -0.06), (0.055, -0.06), (0.055, 0.045), (0.038, 0.06), (-0.038, 0.06), (-0.055, 0.045)]
    m.add('trim', prism([(x, height + z) for x, z in housing], eye - 0.63, eye - 0.35, ZINC, FRONT))
    if brake:
        m.add('trim', bar((0.035, eye - 0.52, height + 0.05), (0.035, eye - 0.40, height + 0.24), 0.024, 0.03, BLACK), SMOOTH)
        m.add('trim', bar((0.035, eye - 0.40, height + 0.24), (0.035, eye - 0.335, height + 0.343), 0.034, 0.038, grip), SMOOTH)


def drawbar(m, eye, height, back, spread, low, width=0.06, depth=0.1, colour=GALVANISED):
    """The two beams of an A-shaped drawbar, from the coupling's housing back to `spread` either side at `back`, `low` high there."""
    for side in (-1, 1):
        m.add('trim', bar((side * 0.05, eye - 0.40, height), (side * spread, back, low), width, depth, colour))
    if not m.far:
        # The plate they are drawn together on.
        m.add('trim', prism([(-0.085, eye - 0.50), (0.085, eye - 0.50), (0.135, eye - 0.70), (-0.135, eye - 0.70)], height - depth / 2 - 0.012, height - depth / 2 + 0.004, ZINC, ABOVE))


def jockey(m, eye, hinge, back=0.72, x=0.15, wheel_radius=0.1, tube=GALVANISED, grip=GRIP):
    """The jockey wheel, a part of its own that swings up about where it is clamped to the drawbar:
    `back` behind the ball and `x` to the right, `hinge` above the ground, standing on it."""
    if m.far:
        return
    solid = pipe([(0, 0, 0.27), (0, 0, -(hinge - 0.27))], 0.03, tube, 6)
    join(solid, pipe([(0, 0, -(hinge - 0.30)), (0, 0, -(hinge - 0.2))], 0.021, ZINC, 5))
    # The fork leans back, so that the wheel trails.
    reach = wheel_radius * 0.55
    fork = [(0.0, -(hinge - 0.215)), (-reach, -(hinge - wheel_radius))]
    for side in (-1, 1):
        join(solid, bar((side * 0.034, fork[0][0], fork[0][1]), (side * 0.034, fork[1][0], fork[1][1]), 0.012, 0.045, ZINC, up=(0, 1, 0)))
    join(solid, box((0.08, 0.05, 0.02), (0, 0, -(hinge - 0.215)), ZINC))
    join(solid, move(ring_wheel(wheel_radius, 0.05, wheel_radius * 0.55, RUBBER, '#c9cdc6'), (0, -reach, -(hinge - wheel_radius))))
    # The clamp, and the crank on top.
    join(solid, box((0.09, 0.07, 0.075), (-0.02, 0, 0), ZINC))
    join(solid, bar((0, 0, 0.285), (0.10, 0, 0.285), 0.022, 0.016, ZINC))
    join(solid, pipe([(0.092, 0, 0.29), (0.092, 0, 0.37)], 0.015, grip, 5))
    m.stand('jockey', solid, (x, eye - back, hinge), 75)


# --- Boards and decks ----------------------------------------------------------------------------


def fluted(height, thick, flutes=2, deep=0.011, start=0.0):
    """The section of a board of pressed sheet as (out, up) from its inner foot: long shallow
    channels run along its outer face."""
    outline = [(0.0, start), (thick, start)]
    pitch = height / flutes
    for k in range(flutes):
        foot = start + pitch * k
        outline += [(thick, foot + pitch * 0.16), (thick - deep, foot + pitch * 0.25), (thick - deep, foot + pitch * 0.72), (thick, foot + pitch * 0.81)]
    return outline + [(thick, start + height), (0.0, start + height)]


def board(m, side, at, low, high, foot, height, colour, thick=0.028, flutes=2, stripe=None, part='trim'):
    """A board standing on the edge of a deck, its foot at `foot`: with `side` 'left', 'right', 'front' or 'back'
    it faces that way from `at` out by `thick`, and runs from `low` to `high` along the deck or across it. `stripe`
    is a colour for the floor of its topmost channel."""
    way = 1 if side in ('right', 'front') else -1
    along = Vector((0, 1, 0)) if side in ('left', 'right') else Vector((1, 0, 0))
    out = (Vector((1, 0, 0)) if side in ('left', 'right') else Vector((0, 1, 0))) * way
    frame = (out, Vector((0, 0, 1)), along)
    origin = Vector((at, 0, foot)) if side in ('left', 'right') else Vector((0, at, foot))
    section = [(0, 0), (thick, 0), (thick, height), (0, height)] if m.far else fluted(height, thick, flutes)
    solid = prism(section, low, high, colour, frame, origin)
    if stripe and not m.far:
        floor, top = at + way * (thick - 0.011), foot + height * (1 - 0.6 / flutes)
        axis = 0 if side in ('left', 'right') else 1
        paint(solid, stripe, lambda place: abs(place[axis] - floor) < 1e-3 and place.z > top)
    m.add(part, solid, 24)
    return solid


def planks(m, half, front, back, top, count, thick=0.04, colours=(TIMBER, WEATHERED, '#c0946a')):
    """A deck of `count` planks lying along the trailer, one solid with a colour to each."""
    solid = box((half * 2, front - back, thick), (0, (front + back) / 2, top - thick / 2), colours[0])
    if not m.far:
        wide = half * 2 / count
        slice_at(solid, 0, [-half + wide * k for k in range(1, count)], lambda face: face.normal.z > 0.5)
        for k in range(count):
            low = -half + wide * k
            paint(solid, colours[(k * 2) % len(colours)], lambda at, low=low: low < at.x < low + wide and at.z > top - 0.001)
    m.add('trim', solid)


# --- Behind ----------------------------------------------------------------------------------------


def tail_lamp(m, at, size=(0.24, 0.13), housing=BLACK):
    """The two lamp clusters at the back: `at` is the middle of the right-hand one on the face it stands on. From
    the outer end each has its indicator, the tail lamp, and a little clear one to reverse by."""
    x, y, z = at
    w, h = size
    if m.far:
        m.add('lamp.tail', mirrored(box((w, 0.03, h), (x, y - 0.01, z), RED)))
        return
    m.add('trim', mirrored(box((w + 0.03, 0.045, h + 0.03), (x, y - 0.012, z), housing)), SMOOTH)
    amber, clear = w * 0.24, w * 0.16
    red = w - amber - clear
    for part, start, wide, colour in (('trim', 0, clear, WHITE), ('lamp.tail', clear, red, RED), ('trim', clear + red, amber, AMBER)):
        left = x - w / 2 + start
        m.add(part, mirrored(box((wide - 0.006, 0.022, h), (left + wide / 2, y - 0.038, z), colour)), SMOOTH, casts=False)


def lamp_bar(m, y, low, high, half, lamp, colour=GALVANISED, plate=0.0, depth=0.05, triangle=None, lamp_size=(0.24, 0.13)):
    """The beam across the back that carries the lamps, `lamp` out from the middle, and a blank
    number plate `plate` from it. Its outer face is at `y`. Each outer end has a red `triangle`
    at the height given, or the plain reflectors a braked trailer carries."""
    middle = (low + high) / 2
    if m.far:
        m.add('trim', box((half * 2, depth, high - low), (0, y + depth / 2, middle), colour))
    else:
        lip = 0.018
        section = [(0, low), (0.03, low), (0.03, low + lip), (depth, low + lip), (depth, high - lip), (0.03, high - lip), (0.03, high), (0, high)]
        m.add('trim', prism([(y + a, z) for a, z in section], -half, half, colour), 30)
        m.add('trim', box((0.54, 0.02, 0.135), (plate, y - 0.004, middle), BLACK), SMOOTH, casts=False)
        m.add('trim', box((0.51, 0.012, 0.108), (plate, y - 0.0125, middle), '#e6e6dd'), SMOOTH, casts=False)
        if triangle:
            shape = [(lamp - 0.2 - 0.075, triangle - 0.06), (lamp - 0.2 + 0.075, triangle - 0.06), (lamp - 0.2, triangle + 0.07)]
            m.add('trim', mirrored(prism(shape, y - 0.014, y + 0.01, '#a8281f', FRONT)), SMOOTH, casts=False)
    tail_lamp(m, (lamp, y, middle), lamp_size)


def mudguard(m, at, radius, half, colour, start=6, end=174, steps=9, deep=0.05):
    """A mudguard over the wheels of an axle, `radius` out from the right-hand one's middle `at` and `half` wide either side of it."""
    m.add('trim', mirrored(guard(at, radius, start, end, half, colour, 4 if m.far else steps, deep)), 40)
