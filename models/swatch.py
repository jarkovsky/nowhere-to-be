# A calibration model: one small thing for each point of the contract in README.md, so that the
# way from Blender to the game can be checked by eye and by measurement. It is not in the game.
#
#   sphere, box      smooth normals beside crisp ones
#   palette          a tile in each named colour, shade 1, to measure against the same colour in code
#   crease           a groove that the baked shade darkens towards its foot
#   painted          a white dome with a grey skirt, which take the paint and a darker shade of it
#   glass            a dark pane
#   arm              a post carrying two beams on hinges, with the point arm.tip at the far end
#   wheel.left/right two nodes drawing one mesh, each turning about its own centre
#   front            a point 3.4 m ahead of the origin and 0.3 m up, to show which way is forward
#   far, far.painted the whole thing as one simple shape
#
# Build it with `npm run models`, or: blender -b --factory-startup -P models/swatch.py
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh
from mathutils import Matrix, Vector

from kit import add_copy, add_mesh, add_point, bake_shade, export, far_shape, paint, start

PALETTE = {
    'orange': '#d16b38',
    'sage': '#72947d',
    'blue': '#5f97ab',
    'berry': '#ac6075',
    'yellow': '#dfbb57',
    'cream': '#eee4c8',
    'rubber': '#303a35',
    'glass': '#4f6f73',
    'chrome': '#c9cdc6',
    'dark': '#2a2e33',
    'white': '#ffffff',
    'grey': '#808080',
}
#: The tiles stand in two rows of six, this far apart, with room beside each for its twin in code.
TILE = 0.4
PITCH = (0.5, 1.0)


def claim(made, slot):
    """Gives the faces an operator has just made a slot: the place in a node's list of colours
    that paint() looks their colour up in. Returns the faces."""
    faces = {face for vert in made['verts'] for face in vert.link_faces}
    for face in faces:
        face.material_index = slot
    return faces


def box(shape, low, high, slot=0):
    """Adds a block between two opposite corners."""
    low, high = Vector(low), Vector(high)
    size = high - low
    matrix = Matrix.Translation((low + high) / 2) @ Matrix.Diagonal((*size, 1))
    claim(bmesh.ops.create_cube(shape, size=1, matrix=matrix), slot)
    return shape


def beam(shape, start_at, end_at, thickness, slot=0):
    """Adds a square beam from one point to another."""
    start_at, end_at = Vector(start_at), Vector(end_at)
    along = end_at - start_at
    turn = along.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    matrix = Matrix.Translation((start_at + end_at) / 2) @ turn @ Matrix.Diagonal((thickness, thickness, along.length, 1))
    claim(bmesh.ops.create_cube(shape, size=1, matrix=matrix), slot)
    return shape


def drum(shape, centre, radius, width, sides=24, slot=0):
    """Adds a cylinder lying along X, round its curve and crisp at its two flat ends."""
    matrix = Matrix.Translation(Vector(centre)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    made = bmesh.ops.create_cone(
        shape, cap_ends=True, segments=sides, radius1=radius, radius2=radius, depth=width, matrix=matrix)
    for face in claim(made, slot):
        if len(face.verts) == 4:
            face.smooth = True
        else:
            for edge in face.edges:
                edge.smooth = False
    return shape


def ball(shape, centre, radius, height=None, slot=0):
    """Adds a smooth sphere, squashed to `height` if one is given."""
    squash = (height or radius * 2) / (radius * 2)
    matrix = Matrix.Translation(Vector(centre)) @ Matrix.Diagonal((1, 1, squash, 1))
    made = bmesh.ops.create_uvsphere(shape, u_segments=24, v_segments=12, radius=radius, matrix=matrix)
    for face in claim(made, slot):
        face.smooth = True
    return shape


def grooved_block(shape, centre, width, depth, height):
    """Adds a block with a groove cut down into its top, narrowing towards its foot."""
    x, y = centre
    half = width / 2
    outline = [
        (-half, 0), (half, 0), (half, height), (0.1, height), (0.05, 0.1), (-0.05, 0.1), (-0.1, height),
        (-half, height),
    ]
    front = [shape.verts.new((x + px, y - depth / 2, pz)) for px, pz in outline]
    back = [shape.verts.new((x + px, y + depth / 2, pz)) for px, pz in outline]
    shape.faces.new(front)
    shape.faces.new(reversed(back))
    for i in range(len(outline)):
        j = (i + 1) % len(outline)
        shape.faces.new((front[j], front[i], back[i], back[j]))
    return shape


start()

sphere = add_mesh('sphere', ball(bmesh.new(), (-1.6, 0.6, 0.5), 0.5))
paint(sphere, PALETTE['cream'])
block = add_mesh('box', box(bmesh.new(), (-0.95, 0.15, 0), (-0.05, 1.05, 0.9)))
paint(block, PALETTE['cream'])
crease = add_mesh('crease', grooved_block(bmesh.new(), (0.6, 0.6), 0.9, 0.9, 0.6))
paint(crease, PALETTE['cream'])

tiles = bmesh.new()
for index in range(len(PALETTE)):
    x = (index % 6 - 2.5) * PITCH[0]
    y = 1.6 + (index // 6) * PITCH[1]
    box(tiles, (x - TILE / 2, y - TILE / 2, 0), (x + TILE / 2, y + TILE / 2, 0.08), slot=index)
palette = add_mesh('palette', tiles)
paint(palette, list(PALETTE.values()))

painted = add_mesh('painted', ball(bmesh.new(), (1.65, 0.75, 0.16), 0.45, height=0.32))
paint(painted, '#ffffff')
paint(painted, '#a6a6a6', faces=lambda face: face.center.z < 0.1)

glass = add_mesh('glass', box(bmesh.new(), (1.25, 0.12, 0), (2.05, 0.18, 0.5)))
paint(glass, '#1f2c33')

# The arm: a post with a pin through its shoulder, an upper beam hinged there with a pin through
# its elbow, and a fore beam hinged at the elbow. Both hinges turn about X.
SHOULDER = (2.7, 0.6, 0.95)
ELBOW = (2.7, 1.4, 1.5)
TIP = (2.7, 2.2, 1.1)
post = add_mesh('arm', drum(box(bmesh.new(), (2.55, 0.45, 0), (2.85, 0.75, 1.1)), SHOULDER, 0.07, 0.4, 12))
paint(post, PALETTE['dark'])
upper = add_mesh('arm.upper', drum(beam(bmesh.new(), SHOULDER, ELBOW, 0.16), ELBOW, 0.06, 0.28, 12), SHOULDER, post)
paint(upper, PALETTE['yellow'])
fore = add_mesh('arm.fore', beam(bmesh.new(), ELBOW, TIP, 0.11), ELBOW, upper)
paint(fore, PALETTE['orange'])
slope = math.atan2(TIP[2] - ELBOW[2], TIP[1] - ELBOW[1])
add_point('arm.tip', TIP, rotation=(slope, 0, 0), parent=fore)

# A wheel: the tyre, a rim standing 5 mm proud of it on each side, and one lug off centre, so
# that a turn shows.
LEFT = (-3.4, 0.6, 0.45)
tyre = drum(bmesh.new(), LEFT, 0.45, 0.3)
drum(tyre, LEFT, 0.28, 0.31, 16, slot=1)
box(tyre, (LEFT[0] - 0.185, LEFT[1] - 0.05, LEFT[2] + 0.12), (LEFT[0] + 0.185, LEFT[1] + 0.05, LEFT[2] + 0.22), slot=2)
wheel = add_mesh('wheel.left', tyre, LEFT)
paint(wheel, [PALETTE['rubber'], PALETTE['chrome'], PALETTE['orange']])
other = add_copy('wheel.right', wheel, (-2.6, 0.6, 0.45))

add_point('front', (0, 3.4, 0.3))

# The palette keeps a shade of 1, so its colours can be measured as they are.
shaded = [sphere, block, crease, painted, glass, post, upper, fore, wheel]
bake_shade(shaded)
far_shape([painted], 'far.painted', triangles=120)
far_shape([node for node in shaded if node is not painted] + [other, palette], 'far', triangles=900)

export('prop', __file__)
