"""The rock town's sandstone: towers and walls of pale stone that upright cracks have parted into pillars standing
close, each with nearly straight sides and a rounded, broken head. Its beds lie level and run through all the pillars
of a rock at one height; most are thin lines, which the game draws (see src/world/landmarks/rockstone.js), and a few
have worn in so deep that they cut the outline, and those are modelled here.

    rock('tower', [Pillar((0, 0), (1.4, 1.3), 23), Pillar((1.6, 0.6), (1.0, 1.2), 17)], DEEP)

Every pillar is a closed solid of a few level rings, and a rock is all of them run together. Where two of them stand
a little apart, before a third one that closes the gap at the back, there is a cleft from the foot to the head, dark
inside. Blocks that have come down lie about the foot, one solid with the rock they lie against.
"""
import math
import random

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

from ..animal import shade_by_rays
from ..scene import add_mesh, settle
from ..surface import BASE, SHADE, linear, paint

#: How far into the ground a rock's foot goes.
SUNK = 1.4

GREY, BUFF, PALE = '#c9c6be', '#c8bda8', '#dbd8cf'
WET, OCHRE, LICHEN, CLEFT = '#7d7a73', '#c69a62', '#a9aa98', '#4b4842'

#: The section of a pillar: a block with its corners worn off, as shares of its half width and half depth.
#: The coarse one is for far off.
COARSE = [(0.98, -0.6), (0.98, 0.62), (0.1, 1.03), (-0.97, 0.6), (-0.97, -0.62), (-0.1, -1.03)]
SECTION = [(1, -0.5), (1, 0.45), (0.62, 0.97), (-0.1, 1.04), (-0.66, 0.95), (-1, 0.5), (-1, -0.45), (-0.6, -0.98), (0.12, -1.04), (0.68, -0.94)]


class Pillar:
    """One pillar of a rock: where its middle is, half its width and depth, how high it stands, how far it is turned
    (in degrees), how far its head leans over, how much narrower it is at its head, and which way and how steeply
    its head is broken off: `slant` metres of fall for each metre towards `way` degrees."""

    def __init__(self, at, half, top, turn=0, lean=(0, 0), taper=0.1, slant=0.35, way=0, head=1.7, salt=0, notch=None):
        self.at, self.half, self.top, self.turn = at, half, top, math.radians(turn)
        #: How high the one deep bed is that its shape for far off still shows.
        self.notch = notch
        self.lean, self.taper, self.slant, self.way, self.head, self.salt = lean, taper, slant, math.radians(way), head, salt


def _levels(pillar):
    """The rings of a pillar from its foot up, each its height and how large it is, and where its head begins: a dome in
    two steps, where a bed has worn back further than the one over it stands in."""
    neck = pillar.top - pillar.head * min(pillar.half)
    rise = pillar.top - neck
    chance = random.Random(3000 + pillar.salt)
    step = chance.uniform(0.3, 0.46)
    shape = [(0, 0.97), (step - 0.06, 0.95), (step, 0.74), (step + 0.26, 0.72), (step + 0.32, 0.54), (0.95, 0.4), (1, 0.24)]
    return [(-SUNK, 1.05), (neck * 0.5, 1)] + [(neck + rise * up, size) for up, size in shape], neck


def _solid(pillar, section, plain=False):
    chance = random.Random(1000 + pillar.salt)
    rings, neck = _levels(pillar)
    if plain:
        # The damp of the foot ends low down, and its head keeps one of the two steps and the dome.
        (neck_at, _), (shoulder, wide), (ledge, narrow) = rings[2:5]
        notch = [(pillar.notch - 1.1, 1.02), (pillar.notch - 0.1, 0.84), (pillar.notch + 0.5, 0.98)] if pillar.notch else []
        rings = rings[:1] + ([(1.5, 1.03)] if pillar.notch else []) + notch + [(neck_at, 0.99), (shoulder, wide), (ledge, narrow)] + ([((ledge + 2 * pillar.top) / 3, 0.54)] if pillar.notch else []) + [(pillar.top, 0.22)]
    made = bmesh.new()
    cosine, sine = math.cos(pillar.turn), math.sin(pillar.turn)
    corners = [(x * chance.uniform(0.93, 1.05), y * chance.uniform(0.93, 1.05)) for x, y in section]
    loops = []
    for height, size in rings:
        up = max(0, height) / pillar.top
        size *= 1 - pillar.taper * up
        loop = []
        for x, y in corners:
            x, y = x * size * pillar.half[0], y * size * pillar.half[1]
            x, y = x * cosine - y * sine, x * sine + y * cosine
            over = max(0, height - neck) / max(0.1, pillar.top - neck)
            fall = (x * math.cos(pillar.way) + y * math.sin(pillar.way)) * pillar.slant * min(1, over * 2)
            point = Vector((x + pillar.at[0] + pillar.lean[0] * up, y + pillar.at[1] + pillar.lean[1] * up, height - fall))
            loop.append(made.verts.new(point))
        loops.append(loop)
    return _skinned(made, loops)


class Slab:
    """One block of a rock that is a stack of a few: where its middle is, half its width and depth, from how low to how
    high it reaches, how far it is turned (in degrees), and how large its underside and its top are of its middle."""

    def __init__(self, at, half, low, top, turn=0, under=0.8, over=0.72, salt=0):
        self.at, self.half, self.low, self.top, self.turn = at, half, low, top, math.radians(turn)
        self.under, self.over, self.salt = under, over, salt


def _slab(slab, section, plain=False):
    chance = random.Random(7000 + slab.salt)
    tall = slab.top - slab.low
    rings = [(0, slab.under), (0.3, 1), (0.68, 0.98), (1, slab.over)]
    if not plain:
        rings = [(0, slab.under), (0.12, (slab.under + 1) / 2 + 0.06), (0.34, 1), (0.66, 0.98), (0.86, (slab.over + 1) / 2 + 0.05), (1, slab.over)]
    cosine, sine = math.cos(slab.turn), math.sin(slab.turn)
    corners = [(x * chance.uniform(0.9, 1.06), y * chance.uniform(0.9, 1.06)) for x, y in section]
    made, loops = bmesh.new(), []
    for up, size in rings:
        loop = []
        for x, y in corners:
            x, y = x * size * slab.half[0], y * size * slab.half[1]
            loop.append(made.verts.new((x * cosine - y * sine + slab.at[0], x * sine + y * cosine + slab.at[1], slab.low + tall * up)))
        loops.append(loop)
    return _skinned(made, loops)


class Beam:
    """A long block of a rock that lies along Y: its section as corners (x, z), where it begins and ends, and how much
    smaller the section is at its two ends, so that a crack shows where two of them meet."""

    def __init__(self, section, start, end, ends=0.9, salt=0):
        self.section, self.start, self.end, self.ends, self.salt = section, start, end, ends, salt
        self.top = max(z for _, z in section)


def _beam(beam, plain=False):
    chance = random.Random(9000 + beam.salt)
    middle = [sum(p[k] for p in beam.section) / len(beam.section) for k in (0, 1)]
    made, loops = bmesh.new(), []
    along = [(beam.start, beam.ends), (beam.start + 0.7, 1), ((beam.start + beam.end) / 2, 1), (beam.end - 0.7, 1), (beam.end, beam.ends)]
    for y, size in along[::4] if plain else along:
        loops.append([made.verts.new((middle[0] + (x - middle[0]) * size + chance.uniform(-0.1, 0.1), y, middle[1] + (z - middle[1]) * size + chance.uniform(-0.1, 0.1))) for x, z in beam.section])
    return _skinned(made, loops, strip=True)


def _skinned(made, loops, strip=False):
    """Faces between each two of the rings `loops` of a solid, and over its two ends: as a `strip` from one half of the ring
    to the other where it is bent like a horseshoe."""
    for low, high in zip(loops, loops[1:]):
        for k in range(len(low)):
            n = (k + 1) % len(low)
            made.faces.new((low[k], low[n], high[n], high[k]))
    for loop in (loops[0][::-1], loops[-1]):
        if strip:
            low, high = 0, len(loop) - 1
            while high - low > 1:
                made.faces.new((loop[low], loop[low + 1], loop[high]))
                low += 1
                if high - low > 1:
                    made.faces.new((loop[low], loop[high - 1], loop[high]))
                    high -= 1
        else:
            made.faces.new(loop)
    bmesh.ops.triangulate(made, faces=made.faces)
    bmesh.ops.recalc_face_normals(made, faces=made.faces)
    return made


def _shaped(part, section, plain=False):
    if isinstance(part, Beam):
        return _beam(part, plain)
    return (_slab if isinstance(part, Slab) else _solid)(part, section, plain)


def _object(made):
    mesh = bpy.data.meshes.new('pillar')
    made.to_mesh(mesh)
    made.free()
    node = bpy.data.objects.new('pillar', mesh)
    bpy.context.scene.collection.objects.link(node)
    return node


def melted(solids, voxel, opening=None):
    """One solid of several that stand in each other, its corners worn round, without what is inside the Beam `opening`."""
    made = bmesh.new()
    for one in solids:
        mesh = bpy.data.meshes.new('one')
        one.to_mesh(mesh)
        one.free()
        made.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    node = _object(made)
    melt = node.modifiers.new('melt', 'REMESH')
    melt.mode, melt.voxel_size = 'VOXEL', voxel
    if not opening:
        return _applied(node)
    cutter = _object(_beam(opening))
    cut = node.modifiers.new('cut', 'BOOLEAN')
    cut.operation, cut.solver, cut.object = 'DIFFERENCE', 'EXACT', cutter
    again = node.modifiers.new('again', 'REMESH')
    again.mode, again.voxel_size = 'VOXEL', voxel
    made = _applied(node)
    data = cutter.data
    bpy.data.objects.remove(cutter)
    bpy.data.meshes.remove(data)
    return made


def _applied(node):
    mesh = bpy.data.meshes.new_from_object(node.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    made = bmesh.new()
    made.from_mesh(mesh)
    bpy.data.meshes.remove(mesh)
    data = node.data
    bpy.data.objects.remove(node)
    bpy.data.meshes.remove(data)
    return made


def filled(made):
    """The same without the hollows shut up inside it: each is a skin of its own that faces inwards."""
    made.verts.ensure_lookup_table()
    seen, hollow = set(), []
    for first in made.verts:
        if first in seen:
            continue
        seen.add(first)
        skin, edge = [first], [first]
        while edge:
            for line in edge.pop().link_edges:
                for vert in line.verts:
                    if vert not in seen:
                        seen.add(vert)
                        skin.append(vert)
                        edge.append(vert)
        faces = {face for vert in skin for face in vert.link_faces}
        if sum(face.calc_center_median().dot(face.normal) * face.calc_area() for face in faces) < 0:
            hollow += skin
    bmesh.ops.delete(made, geom=hollow, context='VERTS')
    return made


def worn(made, deep, rough, salt):
    """Wears a rock: its deep beds in, each more here and less there and nowhere all the way round, the beds between
    them standing out a little differently, and its faces lumpy by `rough` metres, the lumps taller than wide."""
    for _ in range(2):
        bmesh.ops.smooth_vert(made, verts=made.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    made.normal_update()
    moves = []
    for vert in made.verts:
        at, out = vert.co, vert.normal
        level = Vector((out.x, out.y, 0))
        dip = at.z + 0.35 * noise.noise(Vector((at.x * 0.22, at.y * 0.22, salt)))
        push = rough * (noise.noise(Vector((at.x * 0.5 + salt, at.y * 0.5, at.z * 0.22))) + 0.5 * noise.noise(at * 1.1 + Vector((3, salt, 1))))
        which = sum(1 for height, _, _ in deep if dip > height)
        push += 0.9 * rough * noise.noise(Vector((at.x * 0.3, at.y * 0.3 + salt, which * 5.3)))
        for height, depth, thick in deep:
            away = (dip - height) / (thick * 0.4) if dip > height else (height - dip) / thick
            if away < 1:
                here = min(1.25, max(0.0, 0.55 + 1.5 * noise.noise(Vector((at.x * 0.19, at.y * 0.19, height * 2.7 + salt)))))
                push -= depth * here * (1 - away * away * (3 - 2 * away))
        moves.append(level * push if at.z > -SUNK + 0.2 else Vector())
    for vert, move in zip(made.verts, moves):
        vert.co += move
    return made


def thinned(made, triangles):
    """The same with its faces run together until there are at most `triangles`."""
    bmesh.ops.triangulate(made, faces=made.faces)
    settle(made)
    count = len(made.faces)
    node = _object(made)
    thin = node.modifiers.new('thin', 'DECIMATE')
    thin.ratio = min(1.0, triangles / count)
    made = _applied(node)
    bmesh.ops.triangulate(made, faces=made.faces)
    bmesh.ops.recalc_face_normals(made, faces=made.faces)
    return made


def _mix(colour, other, share):
    return colour.lerp(Vector(linear(other)), min(1.0, max(0.0, share)))


def colour_at(at, facing, top, deep):
    """The stone's colour at a point: a pale grey, warmer in some beds than in others, dark below where the water runs
    over an edge, ochre in patches under an overhang where a piece has broken off not long ago, and lichen on what lies
    open to the sky. The damp of the foot is the game's, which knows where the ground is."""
    bed = noise.noise(Vector((0.2, 0.7, at.z * 0.55)))
    colour = _mix(_mix(Vector(linear(GREY)), BUFF, 0.3 + 0.7 * bed), PALE, 0.3 + 0.7 * noise.noise(Vector((5, 1, at.z * 1.3))))
    steep = max(0.0, 1 - abs(facing.z) * 1.5)
    run = noise.noise(Vector((at.x * 0.9, at.y * 0.9, at.z * 0.05 + 3)))
    under = max([0.0] + [1 - (height - at.z) / 3.5 for height, _, _ in deep + [(top, 0, 0)] if 0 <= height - at.z < 3.5])
    colour = _mix(colour, WET, steep * (run * 1.4 + 0.08) * (0.3 + 0.7 * under))
    hung = max([0.0] + [1 - abs(height - 0.5 - at.z) / 1.1 for height, depth, _ in deep if depth >= 0.3])
    colour = _mix(colour, OCHRE, hung * 1.6 * (noise.noise(Vector((at.x * 0.3 + 4, at.y * 0.3 + 7, at.z * 0.12))) - 0.12))
    return _mix(colour, LICHEN, 1.3 * (facing.z - 0.45))


def held(made, reach):
    """Presses what stands further than `reach` metres from a rock's middle most of the way back to there: the game
    stops a car at a circle about it."""
    for vert in made.verts if reach else []:
        out = math.hypot(vert.co.x, vert.co.y)
        if out > reach:
            share = (reach + (out - reach) * 0.15) / out
            vert.co.x, vert.co.y = vert.co.x * share, vert.co.y * share
    return made


def fallen(at, half, turn, salt):
    """A block that has come down and lies at the foot: a few broad faces, tilted, and its underside so deep in the
    ground that none of it shows where the land falls away."""
    chance = random.Random(5000 + salt)
    made = bmesh.new()
    spin = Matrix.Rotation(math.radians(turn), 3, 'Z') @ Matrix.Rotation(chance.uniform(-0.35, 0.35), 3, 'X') @ Matrix.Rotation(chance.uniform(-0.3, 0.3), 3, 'Y')
    corners = []
    for z, size in ((-1, 0.9), (0.35, 1.0), (1, 0.66)):
        for x, y in ((1, -0.55), (0.6, 0.85), (-0.5, 1), (-1, 0.1), (-0.55, -0.95), (0.5, -1)):
            p = Vector((x * size * half[0], y * size * half[1], z * half[2])) * chance.uniform(0.9, 1.08)
            corner = spin @ p + Vector((at[0], at[1], half[2] * 0.42))
            corners.append(Vector((corner.x, corner.y, 0.15 - SUNK)) if z < 0 else corner)
    bmesh.ops.convex_hull(made, input=[made.verts.new(p) for p in corners])
    bmesh.ops.delete(made, geom=[v for v in made.verts if not v.link_faces], context='VERTS')
    bmesh.ops.triangulate(made, faces=made.faces)
    bmesh.ops.recalc_face_normals(made, faces=made.faces)
    return made


def united(made, others):
    """One solid of a rock and the `others` that lie against it, with the crisp edges between them kept."""
    for one in others:
        node, other = _object(made), _object(one)
        join = node.modifiers.new('join', 'BOOLEAN')
        join.operation, join.solver, join.object = 'UNION', 'MANIFOLD', other
        made = _applied(node)
        data = other.data
        bpy.data.objects.remove(other)
        bpy.data.meshes.remove(data)
    bmesh.ops.triangulate(made, faces=made.faces)
    settle(made)
    bmesh.ops.triangulate(made, faces=made.faces)
    return made


def _together(made, others):
    for one in others:
        mesh = bpy.data.meshes.new('one')
        one.to_mesh(mesh)
        one.free()
        made.from_mesh(mesh)
        bpy.data.meshes.remove(mesh)
    return made


def ringed(made, heights=(0.3, 1.3)):
    """Cuts level rings of corners into a rock near its foot, by which the game darkens it where it stands in the ground."""
    for height in heights:
        bmesh.ops.bisect_plane(made, geom=[*made.verts, *made.edges, *made.faces], dist=0.02, plane_co=(0, 0, height), plane_no=(0, 0, 1))
    bmesh.ops.triangulate(made, faces=made.faces)
    return made


def rock(name, pillars, deep, triangles, voxel=0.15, rough=0.2, salt=1.0, reach=None, blocks=(), opening=None):
    """A rock called `name` of `pillars` (or of slabs) run together, with its deep beds [height, how far in, how thick] worn into
    it, held within `reach` of its middle, and the `blocks` (see fallen) about its foot.
    `opening` is a Beam that is cut through it."""
    made = worn(filled(melted([_shaped(p, SECTION) for p in pillars], voxel, opening)), deep, rough, salt)
    made = ringed(thinned(held(made, reach), triangles))
    made = united(made, [fallen(*block, k) for k, block in enumerate(blocks)])
    return _finished(name, made, pillars, deep, closed=True)


def far_rock(name, near, pillars, reach=None):
    """The simple shape for far off: every pillar on its own, a few faces each, so that the cracks between them stay.
    `near` is the whole rock's node, whose colour and shade it takes over, evened out. Leave the slightest pillars out."""
    made = _together(bmesh.new(), [_shaped(pillar, COARSE, plain=True) for pillar in pillars])
    node = _finished(name, held(made, reach), pillars, [])
    seen = near.data
    shade = seen.attributes[SHADE].data
    colour = seen.color_attributes[BASE].data
    points = []
    for face in seen.polygons:
        tone = sum((Vector(colour[k].color[:3]) * shade[k].value for k in face.loop_indices), Vector((0, 0, 0))) / len(face.loop_indices)
        points.append((face.center.copy(), face.normal.copy(), tone, face.area))
    mesh = node.data
    tones = []
    for loop in mesh.loops:
        at, facing = mesh.vertices[loop.vertex_index].co, mesh.corner_normals[loop.index].vector
        total, weight = Vector((0, 0, 0)), 1e-9
        for centre, normal, tone, area in points:
            away = (centre - at).length
            if away < 4.5 and normal.dot(facing) > 0.1:
                share = area * (1 - away / 4.5) ** 2
                total, weight = total + tone * share, weight + share
        tones += [*(total / weight if weight > 1e-6 else Vector(linear(GREY)) * 0.9), 1.0]
    mesh.color_attributes[BASE].data.foreach_set('color', tones)
    mesh.attributes[SHADE].data.foreach_set('value', [1.0] * len(mesh.loops))
    return node


def _finished(name, made, pillars, deep, crease=42, closed=False):
    node = add_mesh(name, made)
    mesh = node.data
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.set_sharp_from_angle(angle=math.radians(crease))
    paint(node, '#ffffff')
    shade_by_rays(node, darkest=0.45, reach=2.6, under=0.16, rays=40, floor=False, soften=1)
    shut = mesh.attributes[SHADE].data
    top = max(p.top for p in pillars)
    normals = mesh.corner_normals
    colours = []
    for loop in mesh.loops:
        colour = colour_at(mesh.vertices[loop.vertex_index].co, normals[loop.index].vector, top, deep)
        # Deep in a cleft the stone is black with damp.
        if closed:
            colour = _mix(colour, CLEFT, 0.9 * (0.72 - shut[loop.index].value) / 0.22)
        colours += [*colour, 1.0]
    mesh.color_attributes[BASE].data.foreach_set('color', colours)
    return node
