"""Someone of this family sitting at a wheel: the head with its hair or its hat, the trunk from
the seat up and both arms out to the rim, for a vehicle's script to put behind its windscreen.
The same builds, heads and hats as the people who stand about the world (figure.py, heads.py),
posed here once and for all, in the colours the script gives: a vehicle's driver is part of its
file and is not dressed by the game.

A script of kit.vehicle calls, where it called its own sitter:

    from kit.people.seated import at_the_wheel
    at_the_wheel(m, hips=(-0.36, -0.42, 0.50), wheel=(-0.36, 0.02, 0.84), top='#54707e',
                 hat='cap', hat_colour='#c9b48a')

`hips` is where the hip joints are, 0.09 m over the seat's top; `wheel` is the middle of the rim.
Everything is in the vehicle's own space: Z up, its front towards +Y. Any other kit is given the
same person as plain lists by `seated`.
"""
import math

from mathutils import Matrix, Vector

from . import figure, heads
from .builds import MAN
from .figure import BLACK, COLOURS, GREY, LEFT, RIGHT, WHITE
from .forms import Shape

__all__ = ['HATS', 'at_the_wheel', 'seated']

SKIN = '#e0ad84'
HAIR = '#4c3627'

#: What may be worn on the head: each gives the shapes that take the hat's colour and those that keep their own.
HATS = {
    'straw': lambda: ([heads.straw_hat()], []),
    'cap': lambda: ([heads.flat_cap()], []),
    'beanie': lambda: ([heads.beanie()], []),
    'hardhat': lambda: ([heads.hard_hat()], []),
    'climbing': lambda: ([heads.climbing_helmet()], []),
    'fire': lambda: ([heads.fire_helmet()[0]], [heads.fire_helmet()[1]]),
    'officer': lambda: ([heads.officer_cap()[0]], [heads.officer_cap()[1]]),
    'helmet': lambda: ([racing_helmet()], []),
}
HAIRS = {'short': heads.short_hair, 'long': heads.long_hair, 'bun': heads.bun_hair}


def racing_helmet():
    """A helmet that closes over the whole head, with a dark visor across the eyes: worn in place
    of the head, which it hides."""
    def visor(r, k, at):
        return BLACK if r == 2 and at.y > 0.03 else GREY if r == 0 else WHITE

    rows = [(-0.03, 0.098, 0.118, 0.1), (0.03, 0.118, 0.14, 0.122), (0.095, 0.124, 0.142, 0.13),
            (0.165, 0.124, 0.136, 0.136), (0.235, 0.104, 0.112, 0.122), (0.272, 0.062, 0.068, 0.08)]
    return heads._shell(rows, (0, -0.008, 0.288), visor)


def _linear(colour):
    return [((int(colour[k:k + 2], 16) / 255 + 0.055) / 1.055) ** 2.4 if int(colour[k:k + 2], 16) > 10
            else int(colour[k:k + 2], 16) / 255 / 12.92 for k in (1, 3, 5)]


def _shade(colour, slot):
    """The colour a face of `slot` has on a thing dyed `colour`: white is the colour itself, and a
    grey a darker shade of it, as the game makes it of a mesh that takes a colour."""
    mixed = [a * b for a, b in zip(_linear(colour), _linear(COLOURS[slot]))]
    return '#%02x%02x%02x' % tuple(
        round(255 * (12.92 * v if v < 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055)) for v in mixed)


class _Person:
    """The shapes of one person gathered into one, each face with its colour."""

    def __init__(self):
        self.points, self.faces, self.colours = [], [], []

    def take(self, shape, matrix, colour=None):
        """Adds `shape` moved by `matrix`: dyed `colour`, or in its own colours without one."""
        first = len(self.points)
        self.points.extend(matrix @ point for point in shape.points)
        for corners, slot in zip(shape.faces, shape.slots):
            self.faces.append([first + index for index in corners])
            self.colours.append(_shade(colour, slot) if colour else COLOURS[slot])


def _about(joint, turn):
    """A turn about a joint, as a matrix that leaves the joint where it is."""
    joint = Vector(joint)
    return Matrix.Translation(joint) @ turn.to_4x4() @ Matrix.Translation(-joint)


def _towards(way):
    """The turn that takes a limb hanging straight down to point along `way`."""
    return Vector((0, 0, -1)).rotation_difference(Vector(way).normalized()).to_matrix()


def seated(hips, wheel, build=MAN, top='#5b7fa3', bottom='#38465a', skin=SKIN, hair=HAIR, hairstyle='short',
           beard=False, hat=None, hat_colour='#6b4f35', jacket=False, sleeves='long', gloves=None, shoes='#3a2e26',
           lean=10, radius=0.17, grip=30, legs=False, knee=80):
    """The person as plain lists: (points, faces, colours, hands). `faces` are corners by number,
    `colours` one '#rrggbb' to a face, and `hands` where the two hands came to, the left first: the
    arms are as long as they are, and a wheel out of their reach is not reached.

        build       MAN, WOMAN or YOUNGSTER of builds.py
        top, bottom, skin, hair, shoes, gloves   colours; hands are bare without gloves
        hairstyle   'short', 'long', 'bun' or 'bald'; beard: True for a beard
        hat         one of HATS, in hat_colour: 'helmet' closes over the whole head
        jacket      True for a jacket in place of shirtsleeves; sleeves: 'short' bares the forearms
        lean        how far back the seat leans them, in degrees; the head stays upright
        radius      the rim's; grip: how far above its middle the hands hold it, in degrees (30 is ten to two)
        legs        True for the lap and the legs as well, in an open car: the thighs out ahead,
                    the shins down from knees bent by `knee` degrees
    """
    person = _Person()
    sx, sz = build['shoulder']
    hx, hz = build['hip']
    ny, nz = build['neck']
    elbow = build['forearm'][0][0]
    wrist, palm = build['hand'][0], build['hand'][1]
    upper, lower = sz - elbow, elbow - ((wrist + palm) / 2 - 0.02)

    body = Matrix.Translation(Vector(hips)) @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Translation((0, 0, -hz))
    person.take(figure.jacket(build) if jacket else figure.trunk(build), body, top)
    person.take(figure.neck(build), body, skin)
    person.take(figure.hips(build), body, bottom)

    # The head, as much larger or smaller as the build's is, upright on a trunk that leans.
    wide, deep, tall = heads.STYLE
    scale = (build['crown'] - nz) / (heads.CROWN * tall)
    on_neck = (body @ Matrix.Translation((0, ny, nz)) @ Matrix.Rotation(math.radians(-lean * 0.8), 4, 'X')
               @ Matrix.Diagonal((wide * scale, deep * scale, tall * scale, 1)))
    dyed, plain = HATS[hat]() if hat else ([], [])
    if hat != 'helmet':
        face, eyes = heads.head()
        person.take(face, on_neck, skin)
        person.take(eyes, on_neck)
        if hairstyle in HAIRS:
            person.take(HAIRS[hairstyle](), on_neck, hair)
        if beard:
            person.take(heads.beard(), on_neck, hair)
    for shape in dyed:
        person.take(shape, on_neck, hat_colour)
    for shape in plain:
        person.take(shape, on_neck)

    # Each arm: from the shoulder to the rim, the elbow down and a little out.
    hands = []
    for side in (LEFT, RIGHT):
        shoulder = body @ Vector((side * sx, 0, sz))
        angle = math.radians(grip)
        rim = Vector(wheel) + Vector((side * radius * math.cos(angle), 0, radius * math.sin(angle)))
        reach = rim - shoulder
        far = min(reach.length, (upper + lower) * 0.995)
        along = reach.normalized()
        hand = shoulder + along * far
        near = (upper * upper - lower * lower + far * far) / (2 * far)
        out = Vector((side * 0.45, 0, -1))
        out = (out - along * out.dot(along)).normalized()
        bend = shoulder + along * near + out * math.sqrt(max(0.0, upper * upper - near * near))
        arm = Matrix.Translation(shoulder) @ _towards(bend - shoulder).to_4x4() @ Matrix.Translation((-side * sx, 0, -sz))
        fore = Matrix.Translation(bend) @ _towards(hand - bend).to_4x4() @ Matrix.Translation((-side * sx, 0, -elbow))
        person.take(figure.upper_arm(build, side), arm, top)
        person.take(figure.forearm(build, side), fore, skin if sleeves == 'short' else top)
        person.take(figure.hand(build, side), fore, gloves or skin)
        hands.append(tuple(round(value, 4) for value in hand))

    if legs:
        knee_z, ankle = build['shin'][0][0], build['foot'][5]
        for side in (LEFT, RIGHT):
            thigh = _about((side * hx, 0, hz), Matrix.Rotation(math.radians(88 - lean), 4, 'X'))
            shin = _about((side * hx, 0, knee_z), Matrix.Rotation(math.radians(-knee), 4, 'X'))
            foot = _about((side * hx, 0, ankle), Matrix.Rotation(math.radians(knee - 88), 4, 'X'))
            person.take(figure.thigh(build, side), body @ thigh, bottom)
            person.take(figure.shin(build, side), body @ thigh @ shin, bottom)
            person.take(figure.shoe(build, side), body @ thigh @ shin @ foot, shoes)
    return person.points, person.faces, person.colours, hands


def as_shape(points, faces, colours):
    """The same as one shape of this kit and the palette its slots are numbers in."""
    palette = sorted(set(colours))
    shape = Shape()
    shape.points, shape.faces, shape.slots = list(points), list(faces), [palette.index(colour) for colour in colours]
    return shape, palette


def at_the_wheel(m, hips, wheel, part='driver', sharper=52, **look):
    """Adds the person (see `seated`) to the part `part` of a model of kit.vehicle, and gives where
    the hands came to. Nobody is drawn in a far shape."""
    if m.far:
        return None
    import bmesh

    from ..vehicle.solids import ink

    points, faces, colours, hands = seated(hips, wheel, **look)
    solid = bmesh.new()
    corners = [solid.verts.new(point) for point in points]
    for face, colour in zip(faces, colours):
        solid.faces.new([corners[index] for index in face]).material_index = ink(colour)
    m.add(part, solid, sharper)
    return hands
