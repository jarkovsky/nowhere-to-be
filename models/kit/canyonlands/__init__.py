"""What the canyonlands' rock is made with. Its beds lie level and at the same height across the whole land,
so an arch, a wall beside the road and a mesa far off all show the same lines: BEDS says which and where, in
metres above the basin's floor. src/world/landmarks/canyonlands-beds.js has the same table for the rock built in
code, and tests/canyonlands-beds.test.js holds the two to each other.

A rock is a few rough solids run together, worn, thinned to big plain faces, and cut along its beds:

    stone = rock('trim', [leg, span], voxel=0.35, triangles=1800, base=38)
"""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from ..animal import shade_by_rays
from ..scene import _link, settle
from ..surface import BASE, linear, paint

#: Each bed: the height it reaches up to, its colour, and whether a groove is worn in along its foot.
BEDS = [
    (3.0, '#87483a', False),
    (4.0, '#a4634c', True),
    (7.4, '#8f4e3d', False),
    (9.0, '#7a4137', True),
    (11.0, '#e8cfa8', True),
    (17.0, '#bb5c3c', True),
    (18.2, '#cd7753', False),
    (27.0, '#c2643f', False),
    (28.0, '#ab5437', True),
    (34.0, '#c96c46', False),
    (35.4, '#8c4b3d', True),
    (36.6, '#a9604a', True),
    (38.0, '#84463b', True),
    (41.6, '#d8935f', True),
    (42.9, '#e2a878', True),
    (46.8, '#d58e5b', True),
    (48.0, '#e3ab7c', True),
    (52.0, '#d99765', True),
    (54.0, '#c47a51', True),
    (56.5, '#b8683f', True),
    (999.0, '#ab5a3e', True),
]
#: Finer lines between the beds, each worn in a little, all over the land at the same heights as well.
LINES = (5.6, 14.1, 22.4, 31.0, 40.1, 44.6, 50.3)
VARNISH = '#5e362f'
DUST = '#e6bb8f'


def bed_at(height):
    """The bed a height above the basin's floor lies in, as its place in BEDS."""
    for index, (top, _, _) in enumerate(BEDS):
        if height < top:
            return index
    return len(BEDS) - 1


def solid(shape):
    """A bmesh of a shape of forms.py, or of several."""
    made = bmesh.new()
    for one in shape if isinstance(shape, (list, tuple)) else [shape]:
        points = [made.verts.new(point) for point in one.points]
        for corners in one.faces:
            made.faces.new([points[index] for index in corners])
    return made


def _evaluated(node):
    return bpy.data.meshes.new_from_object(node.evaluated_get(bpy.context.evaluated_depsgraph_get()))


def worn(shapes, voxel, smooth=2, rough=0.25, grain=3.0, salt=0.0, stretch=1.0):
    """The shapes run together into one solid with no seams between them, its corners rounded and its faces
    lumpy by up to `rough` metres at every `grain` metres; `stretch` over 1 makes the lumps taller than wide."""
    made = solid(shapes)
    mesh = bpy.data.meshes.new('rough')
    made.to_mesh(mesh)
    made.free()
    node = bpy.data.objects.new('rough', mesh)
    bpy.context.scene.collection.objects.link(node)
    melt = node.modifiers.new('melt', 'REMESH')
    melt.mode = 'VOXEL'
    melt.voxel_size = voxel
    melted = _evaluated(node)
    bpy.data.objects.remove(node)
    bpy.data.meshes.remove(mesh)
    made = bmesh.new()
    made.from_mesh(melted)
    bpy.data.meshes.remove(melted)
    for _ in range(smooth):
        bmesh.ops.smooth_vert(made, verts=made.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    made.normal_update()
    moves = []
    for vert in made.verts:
        at = Vector((vert.co.x / grain + salt, vert.co.y / grain - salt, vert.co.z / (grain * stretch) + 0.37 * salt))
        lump = noise.noise(at) + 0.45 * noise.noise(at * 2.3 + Vector((7.1, 3.3, 1.9)))
        moves.append(vert.normal * lump * rough)
    for vert, move in zip(made.verts, moves):
        vert.co += move
    return made


def thinned(made, triangles):
    """A bmesh with its faces run together until there are at most `triangles`."""
    bmesh.ops.triangulate(made, faces=made.faces)
    settle(made)
    mesh = bpy.data.meshes.new('thick')
    made.to_mesh(mesh)
    made.free()
    node = bpy.data.objects.new('thick', mesh)
    bpy.context.scene.collection.objects.link(node)
    thin = node.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1.0, triangles / max(1, len(mesh.polygons)))
    fewer = _evaluated(node)
    bpy.data.objects.remove(node)
    bpy.data.meshes.remove(mesh)
    made = bmesh.new()
    made.from_mesh(fewer)
    bpy.data.meshes.remove(fewer)
    return made


def cut(made, height):
    """Cuts the faces of a bmesh along a level line, without opening it."""
    bmesh.ops.bisect_plane(made, geom=made.verts[:] + made.edges[:] + made.faces[:], dist=0.02, plane_co=(0, 0, height), plane_no=(0, 0, 1))


def bedded(made, base, groove=0.16, tall=0.3, skip=()):
    """Cuts a rock along the beds it goes through and wears a groove in along the foot of each that has one. `base` is
    how high above the basin's floor the model's own ground will stand."""
    low, high = min(v.co.z for v in made.verts), max(v.co.z for v in made.verts)
    lines = [(BEDS[i][0] - base, BEDS[i + 1][2]) for i in range(len(BEDS) - 1)]
    lines = [(at, 1.0 if worn_in else 0) for at, worn_in in lines] + ([(at - base, 0.8) for at in LINES] if groove else [])
    lines = [(at, worn_in) for at, worn_in in sorted(lines) if low + 0.15 < at < high - 0.15 and at not in skip]
    for at, worn_in in lines:
        cut(made, at)
        if worn_in and groove:
            cut(made, at + tall)
    made.normal_update()
    if groove:
        moves = {}
        for at, worn_in in lines:
            if worn_in:
                for vert in made.verts:
                    if abs(vert.co.z - at) < 0.025 and abs(vert.normal.z) < 0.8:
                        level = Vector((vert.normal.x, vert.normal.y, 0))
                        if level.length > 1e-3:
                            moves[vert] = -level.normalized() * groove * worn_in * min(1.3, max(0.06, 0.45 + 2.2 * noise.noise(vert.co * 0.3 + Vector((at * 3, 0, 0)))))
        for vert, move in moves.items():
            vert.co += move
    return made


def tidy(made):
    """Triangles only, all facing out, and any small hole the thinning left closed."""
    bmesh.ops.holes_fill(made, edges=[edge for edge in made.edges if len(edge.link_faces) == 1], sides=6)
    bmesh.ops.triangulate(made, faces=made.faces)
    bmesh.ops.recalc_face_normals(made, faces=made.faces)
    return made


def stone_node(name, made, base, crease=33, streaks=0.55, dust=0.5, tone=None, reach=3.0, darkest=0.5, salt=0.0, origin=(0, 0, 0), parent=None):
    """The node of a finished rock: each face the colour of the bed it is in, dark streaks of varnish down its
    steep sides, dust on its ledges, and its shade. `tone(point)`, if given, returns a colour and how much of it
    goes over the bed's own there."""
    from ..scene import add_mesh
    node = add_mesh(name, made, origin, parent)
    mesh = node.data
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=math.radians(crease))
    paint(node, '#ffffff')
    beds = [Vector(linear(colour)) for _, colour, _ in BEDS]
    dark, pale = Vector(linear(VARNISH)), Vector(linear(DUST))
    colours = []
    shift = Vector(origin)
    normals = mesh.corner_normals
    for face in mesh.polygons:
        ground = beds[bed_at(face.center.z + shift.z + base)]
        for corner in face.loop_indices:
            at = mesh.vertices[mesh.loops[corner].vertex_index].co + shift
            facing = normals[corner].vector
            colour = ground.copy()
            steep = max(0.0, 1 - abs(facing.z) * 1.6)
            run = noise.noise(Vector((at.x * 0.55 + salt, at.y * 0.55 - salt, at.z * 0.06)))
            colour = colour.lerp(dark, streaks * steep * min(1.0, max(0.0, run * 2.2 - 0.25)))
            colour = colour.lerp(pale, dust * min(1.0, max(0.0, (facing.z - 0.55) * 2.6)))
            colour *= 1 + 0.1 * noise.noise(at * 0.23 + Vector((salt, 0, 5)))
            if tone:
                over = tone(at)
                if over:
                    colour = colour.lerp(Vector(linear(over[0])), over[1])
            colours += [*colour, 1.0]
    mesh.color_attributes[BASE].data.foreach_set('color', colours)
    shade_by_rays(node, darkest=darkest, reach=reach, under=0.2, rays=40, floor=False, soften=2)
    return node


def rock(name, shapes, voxel, triangles, base=0.0, rough=0.25, grain=3.0, stretch=1.0, smooth=2, groove=0.16, tall=0.3, salt=0.0, foot=None, **finish):
    """A whole rock from rough solids: see the top of this file. `foot` is a height it is cut off flat at."""
    made = worn(shapes, voxel, smooth, rough, grain, salt, stretch)
    if foot is not None:
        level(made, foot)
    made = thinned(made, triangles)
    bedded(made, base, groove, tall)
    return stone_node(name, tidy(made), base, salt=salt, **finish)


def level(made, foot):
    """Presses everything below `foot` flat on to it."""
    for vert in made.verts:
        vert.co.z = max(vert.co.z, foot)


def far_rock(shapes, name, voxel, triangles, base=0.0, foot=None, **finish):
    """The simple shape that stands in for a rock far away: the same solids, thinned to a few faces, with the
    lines of its beds still on it."""
    made = worn(shapes, voxel, 1, 0.0)
    if foot is not None:
        level(made, foot)
    made = thinned(made, triangles)
    bedded(made, base, 0)
    return stone_node(name, tidy(made), base, **finish)
