"""Someone of this family sitting at a wheel, on a motorcycle or beside a driver, or standing in a
cab: the head with its hair or its hat, the trunk from the seat up and both arms out to what they
hold, for a vehicle's script to put in its place.
The same builds, heads and hats as the people who stand about the world (figure.py, heads.py),
posed here once and for all, in the colours the script gives: a vehicle's driver is part of its
file and is not dressed by the game.

A script of kit.vehicle calls, where it called its own sitter:

    from kit.people.seated import at_the_wheel
    at_the_wheel(m, hips=(-0.36, -0.42, 0.50), wheel=(-0.36, 0.02, 0.84), top='#54707e',
                 hat='cap', hat_colour='#c9b48a')

`hips` is where the hip joints are, 0.09 m over the seat's top; `wheel` is the middle of the rim.
Whoever holds something else is given `hands`, a place for each, and whoever's legs are seen `feet`.
Everything is in the vehicle's own space: Z up, its front towards +Y. Any other kit is given the
same person as plain lists by `seated`, and a part that stands in a place of its own as one solid
by `solid_of`.
"""
import math

from mathutils import Matrix, Vector

from . import figure, heads
from .builds import MAN
from .figure import BLACK, COLOURS, GREY, LEFT, RIGHT, WHITE
from .forms import Shape, box, ring, strap
from .forms import skin as closed

__all__ = ['HATS', 'at_the_wheel', 'on_the_rim', 'seat_in', 'seated', 'solid_of']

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
    'riding': lambda: ([riding_helmet()], [heads.goggles()]),
    'headset': lambda: ([headset()], []),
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


def riding_helmet():
    """A motorcyclist's helmet of the old sort, which leaves the face open: down over the ears and
    the nape, and up to the brow in front."""
    low = ring(0.075, 0.103, 0.104, 0.122, sides=8, turn=0, n=2.1)
    for point in low:
        if point.y > 0.05:
            point.z = 0.172
    rings = [low] + [ring(z, w, front, back, sides=8, turn=0, n=2.1)
                     for z, w, front, back in ((0.196, 0.102, 0.109, 0.122), (0.254, 0.084, 0.092, 0.102))]
    return closed(Shape(), rings, end=(0, -0.004, 0.288))


def headset():
    """A flyer's headset over the hair: a cup on each ear and the band across the top."""
    shape = Shape()
    for side in (LEFT, RIGHT):
        inner, outer = sorted((side * 0.082, side * 0.122))
        box(shape, (inner, -0.034, 0.068), (outer, 0.03, 0.148), taper=0.86)
    turns = [math.radians(20 + 35 * k) for k in range(5)]
    path = [((0.106 * math.cos(a), -0.004, 0.118 + 0.154 * math.sin(a)), (math.cos(a), 0, math.sin(a))) for a in turns]
    return strap(shape, path, 0.03, 0.01)


def hair_under_a_hat():
    """Short hair as far up as a hat leaves it to be seen."""
    rings = [ring(z, w, front, back, y=y, sides=8, turn=0)
             for z, y, w, front, back in ((0.045, -0.047, 0.07, 0.034, 0.062), (0.118, -0.022, 0.0935, 0.046, 0.094),
                                          (0.186, 0.0, 0.0945, 0.104, 0.1165))]
    return closed(Shape(), rings, end=(0, -0.008, 0.2))


def _lap(build, side):
    """A thigh of someone who sits, cut flat at both ends: under the trunk and under a dashboard."""
    x = side * build['hip'][0]
    rings = [ring(z, w, front, back, x=x, sides=5) for z, w, front, back in build['thigh']]
    return closed(Shape(), rings)


def _plain(build):
    """The parts of someone who is only seen through the window of a cab, from some way off: the
    trunk down to the waist, the neck, and for each side the two halves of an arm, in as few faces as
    still give them their outline. `_plain_hand` goes with them."""
    def square(row, x=0.0, sides=4):
        return ring(row[0], row[1], row[2], row[3], x=x, sides=sides)

    waist, _, shoulder, collar = build['torso']
    waist = (waist[0] - 0.1, *waist[1:])
    neck_y, neck_z = build['neck']
    wide = build['throat'][0] * 1.1
    trunk = closed(Shape(), [square(row, sides=6) for row in (waist, shoulder, collar)], end=(0, neck_y * 0.5, collar[0] + 0.016))
    neck = closed(Shape(), [ring(z, wide, wide, wide, y=neck_y, sides=4) for z in build['throat'][3:]])
    arms = {}
    for side in (LEFT, RIGHT):
        x = side * build['shoulder'][0]
        (top, wide, *_), (elbow, *_) = build['arm']
        arms[side] = (
            closed(Shape(), [square(row, x) for row in build['arm']], start=(x - side * wide * 0.6, 0, top + wide * 0.8),
                 end=(x, 0, elbow - wide * 0.6)),
            closed(Shape(), [square(row, x) for row in build['forearm']], start=(x, 0, elbow + wide * 0.6),
                 end=(x, 0, build['forearm'][-1][0] - 0.02)))
    return trunk, neck, arms


def _plain_hand(build, side):
    x = side * build['shoulder'][0]
    wrist, palm, tip, thick, wide = build['hand']
    return box(Shape(), (x - thick, -wide * 0.9, tip + 0.01), (x + thick, wide * 0.9, wrist + 0.02), taper=0.8)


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

    def take(self, shape, matrix, colour=None, other=None):
        """Adds `shape` moved by `matrix`: dyed `colour`, or in its own colours without one. `other`
        is a second colour and what tells, from the middle of a face, that it takes that one."""
        first = len(self.points)
        self.points.extend(matrix @ point for point in shape.points)
        for corners, slot in zip(shape.faces, shape.slots):
            self.faces.append([first + index for index in corners])
            dye = colour
            if other and other[1](sum((shape.points[index] for index in corners), Vector()) / len(corners)):
                dye = other[0]
            self.colours.append(_shade(dye, slot) if dye else COLOURS[slot])


def _about(joint, turn):
    """A turn about a joint, as a matrix that leaves the joint where it is."""
    joint = Vector(joint)
    return Matrix.Translation(joint) @ turn.to_4x4() @ Matrix.Translation(-joint)


def _towards(way):
    """The turn that takes a limb hanging straight down to point along `way`."""
    return Vector((0, 0, -1)).rotation_difference(Vector(way).normalized()).to_matrix()


def _bent(root, end, upper, lower, way):
    """A limb of two bones from `root` to `end`, its joint bent out towards `way`: where the joint
    and the end come to. The limb is as long as it is, and an end out of its reach is not reached."""
    reach = end - root
    far = min(reach.length, (upper + lower) * 0.995)
    along = reach.normalized()
    near = (upper * upper - lower * lower + far * far) / (2 * far)
    way = Vector(way)
    out = (way - along * way.dot(along)).normalized()
    return root + along * near + out * math.sqrt(max(0.0, upper * upper - near * near)), root + along * far


def seated(hips, wheel=None, build=MAN, top='#5b7fa3', bottom='#38465a', skin=SKIN, hair=HAIR, hairstyle='short',
           beard=False, hat=None, hat_colour='#6b4f35', jacket=False, sleeves='long', gloves=None, shoes='#3a2e26',
           lean=10, radius=0.17, grip=30, legs=False, knee=80, hands=None, elbows=None, feet=None, knees=0.35,
           plain=False, without=()):
    """The person as plain lists: (points, faces, colours, hands). `faces` are corners by number,
    `colours` one '#rrggbb' to a face, and `hands` where the two hands came to, the left first: the
    arms are as long as they are, and a wheel out of their reach is not reached.

        build       MAN, WOMAN or YOUNGSTER of builds.py
        top, bottom, skin, hair, shoes, gloves   colours; hands are bare without gloves
        hairstyle   'short', 'long', 'bun', 'cropped' (a colour and no shape) or 'bald'; beard: True for a beard
        hat         one of HATS, in hat_colour: 'helmet' closes over the whole head
        jacket      True for a jacket in place of shirtsleeves; sleeves: 'short' bares the forearms
        lean        how far back the seat leans them, in degrees; the head stays upright
        radius      the rim's; grip: how far above its middle the hands hold it, in degrees (30 is ten to two)
        legs        True for the lap and the legs as well, in an open car: the thighs out ahead,
                    the shins down from knees bent by `knee` degrees; 'lap' for the thighs alone,
                    as far as a dashboard hides the rest
        hands       where the left hand and the right one are, in place of a wheel's rim
        elbows      which way each arm bends, the left one first: down and a little out without it
        feet        where the left ankle and the right one are, with the soles level: the legs bend
                    between there and the hips, the knees ahead and out by `knees`
        plain       True for someone seen through the window of a cab, from the waist up, in half the faces
        without     what is left out because nothing shows it: 'hips', 'shoes', 'thumbs', 'hand.l', 'hand.r'
    """
    person = _Person()
    sx, sz = build['shoulder']
    hx, hz = build['hip']
    ny, nz = build['neck']
    elbow = build['forearm'][0][0]
    wrist, palm = build['hand'][0], build['hand'][1]
    upper, lower = sz - elbow, elbow - ((wrist + palm) / 2 - 0.02)

    body = Matrix.Translation(Vector(hips)) @ Matrix.Rotation(math.radians(lean), 4, 'X') @ Matrix.Translation((0, 0, -hz))
    if plain:
        trunk, neck, arms = _plain(build)
    else:
        trunk, neck = figure.jacket(build) if jacket else figure.trunk(build), figure.neck(build)
    person.take(trunk, body, top)
    person.take(neck, body, skin)
    if not plain and 'hips' not in without:
        person.take(figure.hips(build), body, bottom)

    # The head, as much larger or smaller as the build's is, upright on a trunk that leans.
    wide, deep, tall = heads.STYLE
    scale = (build['crown'] - nz) / (heads.CROWN * tall)
    on_neck = (body @ Matrix.Translation((0, ny, nz)) @ Matrix.Rotation(math.radians(-lean * 0.8), 4, 'X')
               @ Matrix.Diagonal((wide * scale, deep * scale, tall * scale, 1)))
    dyed, undyed = HATS[hat]() if hat else ([], [])
    if hat != 'helmet':
        face, eyes = heads.head()
        # Cropped hair is no more than the colour of the skull behind the ears and over them.
        cropped = (hair, lambda at: at.y < -0.02 and at.z > 0.03 or at.z > 0.14 and at.y < 0.04)
        person.take(face, on_neck, skin, cropped if hairstyle == 'cropped' else None)
        person.take(eyes, on_neck)
        if hairstyle in HAIRS:
            under = hairstyle == 'short' and hat and hat != 'headset'
            person.take(hair_under_a_hat() if under else HAIRS[hairstyle](), on_neck, hair)
        if beard:
            person.take(heads.beard(), on_neck, hair)
    for shape in dyed:
        person.take(shape, on_neck, hat_colour)
    for shape in undyed:
        person.take(shape, on_neck)

    # Each arm: from the shoulder to the rim, the elbow down and a little out.
    held = []
    for side in (LEFT, RIGHT):
        shoulder = body @ Vector((side * sx, 0, sz))
        if hands:
            goal = Vector(hands[0 if side == LEFT else 1])
        else:
            angle = math.radians(grip)
            goal = Vector(wheel) + Vector((side * radius * math.cos(angle), 0, radius * math.sin(angle)))
        way = elbows[0 if side == LEFT else 1] if elbows else (side * 0.45, 0, -1)
        bend, hand = _bent(shoulder, goal, upper, lower, way)
        arm = Matrix.Translation(shoulder) @ _towards(bend - shoulder).to_4x4() @ Matrix.Translation((-side * sx, 0, -sz))
        fore = Matrix.Translation(bend) @ _towards(hand - bend).to_4x4() @ Matrix.Translation((-side * sx, 0, -elbow))
        if plain:
            above, below, palm = *arms[side], _plain_hand(build, side)
        else:
            above, below = figure.upper_arm(build, side), figure.forearm(build, side)
            palm = _plain_hand(build, side) if 'thumbs' in without else figure.hand(build, side)
        person.take(above, arm, top)
        person.take(below, fore, skin if sleeves == 'short' else top)
        if ('hand.l' if side == LEFT else 'hand.r') not in without:
            person.take(palm, fore, gloves or skin)
        held.append(tuple(round(value, 4) for value in hand))

    knee_z, ankle = build['shin'][0][0], build['foot'][5]
    if feet:
        for side, foot in zip((LEFT, RIGHT), feet):
            root = body @ Vector((side * hx, 0, hz))
            bend, end = _bent(root, Vector(foot), hz - knee_z, knee_z - ankle, (side * knees, 1, 0.3))
            thigh = Matrix.Translation(root) @ _towards(bend - root).to_4x4() @ Matrix.Translation((-side * hx, 0, -hz))
            shin = Matrix.Translation(bend) @ _towards(end - bend).to_4x4() @ Matrix.Translation((-side * hx, 0, -knee_z))
            person.take(figure.thigh(build, side), thigh, bottom)
            person.take(figure.shin(build, side), shin, bottom)
            if 'shoes' not in without:
                person.take(figure.shoe(build, side), Matrix.Translation(end - Vector((side * hx, 0, ankle))), shoes)
    if legs:
        for side in (LEFT, RIGHT):
            thigh = _about((side * hx, 0, hz), Matrix.Rotation(math.radians(88 - lean), 4, 'X'))
            shin = _about((side * hx, 0, knee_z), Matrix.Rotation(math.radians(-knee), 4, 'X'))
            foot = _about((side * hx, 0, ankle), Matrix.Rotation(math.radians(knee - 88), 4, 'X'))
            if legs == 'lap':
                person.take(_lap(build, side), body @ thigh, bottom)
                continue
            person.take(figure.thigh(build, side), body @ thigh, bottom)
            person.take(figure.shin(build, side), body @ thigh @ shin, bottom)
            person.take(figure.shoe(build, side), body @ thigh @ shin @ foot, shoes)
    return person.points, person.faces, person.colours, held


def as_shape(points, faces, colours):
    """The same as one shape of this kit and the palette its slots are numbers in."""
    palette = sorted(set(colours))
    shape = Shape()
    shape.points, shape.faces, shape.slots = list(points), list(faces), [palette.index(colour) for colour in colours]
    return shape, palette


def solid_of(hips, wheel=None, at=(0, 0, 0), **look):
    """The person (see `seated`) as one solid of kit.vehicle, given from `at`, and where the hands
    came to."""
    import bmesh

    from ..vehicle.solids import ink

    points, faces, colours, hands = seated(hips, wheel, **look)
    solid = bmesh.new()
    corners = [solid.verts.new(Vector(point) - Vector(at)) for point in points]
    for face, colour in zip(faces, colours):
        solid.faces.new([corners[index] for index in face]).material_index = ink(colour)
    return solid, hands


def at_the_wheel(m, hips, wheel=None, part='driver', sharper=52, casts=True, **look):
    """Adds the person (see `seated`) to the part `part` of a model of kit.vehicle, and gives where
    the hands came to. Nobody is drawn in a far shape. Whoever is not always there is given
    `casts=False`, and leaves no shade on the seat when they are away."""
    if m.far:
        return None
    solid, hands = solid_of(hips, wheel, **look)
    m.add(part, solid, sharper, casts=casts)
    return hands


def on_the_rim(wheel, radius, lean, grip=20):
    """Where the two hands are on a wheel with its middle at `wheel` whose top leans `lean` degrees
    forward, `grip` degrees above its middle: for `hands`."""
    a, tip = math.radians(grip), math.radians(lean)
    up = radius * math.sin(a)
    return [(wheel[0] + side * radius * math.cos(a), wheel[1] + up * math.sin(tip), wheel[2] + up * math.cos(tip)) for side in (LEFT, RIGHT)]


def seat_in(shape, hips, wheel=None, sharper=52, **look):
    """Adds the person (see `seated`) to a Shape of kit.works, and gives where the hands came to."""
    from ..works.solids import ROUND, ink

    points, faces, colours, hands = seated(hips, wheel, **look)
    corners = [shape._point(point) for point in points]
    added = [shape._face([corners[index] for index in face], ink(colour), ROUND) for face, colour in zip(faces, colours)]
    for edge in {edge for face in added for edge in face.edges}:
        if len(edge.link_faces) == 2 and edge.calc_face_angle() > math.radians(sharper):
            edge.smooth = False
    return hands
