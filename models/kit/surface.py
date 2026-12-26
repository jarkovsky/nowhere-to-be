"""What a model's surfaces carry: a base colour and a baked shade, each corner of each face its own.

The base colour is the exact palette colour of the surface, with no shading in it. The shade is
a number from 1 in the open down to about 0.5 in the deepest crease, and the game multiplies the
two. They travel apart because some things in the game repaint a model by its exact colours.
"""
import bpy
import numpy

#: The names of the two attributes. The export writes them as COLOR_0 and _SHADE.
BASE = 'base'
SHADE = '_SHADE'


def linear(colour):
    """The linear red, green and blue of an sRGB colour written '#rrggbb'. Files hold linear
    colour, so a script that means '#c8553d' passes it through here (paint() does)."""
    values = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values)


def _corners(mesh, faces):
    """Which corners belong to `faces`: every one when it is None, the faces whose indices it
    lists, or those a function of the face says yes to."""
    wanted = numpy.zeros(len(mesh.loops), dtype=bool)
    if faces is None:
        wanted[:] = True
        return wanted
    chosen = [f for f in mesh.polygons if faces(f)] if callable(faces) else [mesh.polygons[i] for i in faces]
    for face in chosen:
        wanted[face.loop_start:face.loop_start + face.loop_total] = True
    return wanted


def _shade_of(mesh):
    """The shade attribute of `mesh` as an array, made and set to 1 if it has none yet."""
    values = numpy.ones(len(mesh.loops), dtype=numpy.float32)
    if SHADE in mesh.attributes:
        mesh.attributes[SHADE].data.foreach_get('value', values)
    else:
        mesh.attributes.new(SHADE, 'FLOAT', 'CORNER').data.foreach_set('value', values)
    return values


def _set_shade(mesh, values):
    """Writes the shade, kept between 0 and 1 and to the 255 steps the game stores it in."""
    stepped = numpy.round(numpy.clip(values, 0, 1) * 255) / 255
    mesh.attributes[SHADE].data.foreach_set('value', stepped.astype(numpy.float32))


def paint(node, colour, faces=None):
    """Gives the faces of `node` their base colour. `colour` is one colour ('#rrggbb') or a
    list of them, from which each face takes the one at its slot (its material index, set while
    the shape is built: a wheel's tyre in slot 0, its rim in slot 1). With `faces`, only those
    are painted: a list of face indices, or a function that is given a face and says whether it
    is one. A node painted for the first time also gets a shade of 1 everywhere."""
    mesh = node.data
    layer = mesh.color_attributes.get(BASE) or mesh.color_attributes.new(BASE, 'FLOAT_COLOR', 'CORNER')
    mesh.color_attributes.active_color = layer
    colours = numpy.empty(len(mesh.loops) * 4, dtype=numpy.float32)
    layer.data.foreach_get('color', colours)
    colours = colours.reshape(-1, 4)
    wanted = _corners(mesh, faces)
    if isinstance(colour, str):
        colours[wanted] = (*linear(colour), 1)
    else:
        table = numpy.array([(*linear(one), 1) for one in colour], dtype=numpy.float32)
        slots = numpy.empty(len(mesh.polygons), dtype=numpy.int32)
        mesh.polygons.foreach_get('material_index', slots)
        if slots.max() >= len(table):
            raise ValueError('%s has a face in slot %d and %d colour(s)' % (node.name, slots.max(), len(table)))
        totals = numpy.empty(len(mesh.polygons), dtype=numpy.int32)
        mesh.polygons.foreach_get('loop_total', totals)
        starts = numpy.empty(len(mesh.polygons), dtype=numpy.int32)
        mesh.polygons.foreach_get('loop_start', starts)
        of_corner = numpy.empty(len(mesh.loops), dtype=numpy.int32)
        of_corner[numpy.repeat(starts, totals) + _within(totals)] = numpy.repeat(slots, totals)
        colours[wanted] = table[of_corner[wanted]]
    layer.data.foreach_set('color', colours.ravel())
    _shade_of(mesh)


def _within(totals):
    """For faces of `totals` corners each, every corner's place within its own face."""
    ends = numpy.cumsum(totals)
    return numpy.arange(ends[-1]) - numpy.repeat(ends - totals, totals)


def _smooth_groups(mesh):
    """For each corner, the number of the group it shades with: the corners at one point that
    share a normal there. Across a crisp edge the corners keep shades of their own."""
    count = len(mesh.loops)
    points = numpy.empty(count, dtype=numpy.int32)
    mesh.loops.foreach_get('vertex_index', points)
    normals = numpy.empty(count * 3, dtype=numpy.float32)
    mesh.corner_normals.foreach_get('vector', normals)
    keys = numpy.column_stack((points, numpy.round(normals.reshape(-1, 3) * 500).astype(numpy.int32)))
    _, groups = numpy.unique(keys, axis=0, return_inverse=True)
    return groups.reshape(-1)


def _soften(mesh, values, passes):
    """Evens the baked values out: corners that shade together take their average, and then
    each group moves halfway to the average of the groups it shares a face's edge with, `passes`
    times. That takes the noise of the bake away without blurring across a crisp edge."""
    groups = _smooth_groups(mesh)
    size = groups.max() + 1
    members = numpy.bincount(groups, minlength=size)
    grouped = numpy.bincount(groups, weights=values, minlength=size) / members
    starts = numpy.empty(len(mesh.polygons), dtype=numpy.int32)
    totals = numpy.empty(len(mesh.polygons), dtype=numpy.int32)
    mesh.polygons.foreach_get('loop_start', starts)
    mesh.polygons.foreach_get('loop_total', totals)
    # The corner after each corner round its face.
    following = numpy.arange(len(values)) + 1
    ends = starts + totals - 1
    following[ends] = starts
    a, b = groups, groups[following]
    for _ in range(passes):
        total = numpy.bincount(a, weights=grouped[b], minlength=size) + numpy.bincount(b, weights=grouped[a], minlength=size)
        links = numpy.bincount(a, minlength=size) + numpy.bincount(b, minlength=size)
        grouped = 0.5 * grouped + 0.5 * total / numpy.maximum(links, 1)
    return grouped[groups]


def bake_shade(nodes, darkest=0.5, reach=1.0, floor=True, samples=128, soften=1):
    """Bakes the ambient shade of the mesh nodes `nodes` into their shade attribute: 1 in the
    open, down to `darkest` where a surface is shut in on every side within `reach` metres.
    Every mesh in the scene that shows shades the others, so bake before making the far shape.
    With `floor`, the ground under the model shades it as well: softly, since only what is
    within `reach` counts, so the underside and the foot of the body come out darker. The
    result has the bake's noise taken out (`soften` passes, see _soften) and is replaced, not
    added to: paint gradients afterwards.
    """
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.seed = 0
    scene.render.bake.target = 'VERTEX_COLORS'
    if not scene.world:
        scene.world = bpy.data.worlds.new('world')
    scene.world.light_settings.distance = reach

    ground = None
    if floor:
        plane = bpy.data.meshes.new('floor')
        plane.from_pydata([(-200, -200, 0), (200, -200, 0), (200, 200, 0), (-200, 200, 0)], [], [(0, 1, 2, 3)])
        ground = bpy.data.objects.new('floor', plane)
        scene.collection.objects.link(ground)

    # A mesh drawn by several nodes (the wheels) is baked once, on the first of them.
    first = {}
    for node in nodes:
        first.setdefault(node.data.name, node)
    for item in scene.objects:
        item.select_set(False)
    for node in first.values():
        mesh = node.data
        _shade_of(mesh)
        mesh.color_attributes.active_color = mesh.color_attributes.new('bake', 'FLOAT_COLOR', 'CORNER')
        node.select_set(True)
        bpy.context.view_layer.objects.active = node
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')

    for node in first.values():
        mesh = node.data
        baked = numpy.empty(len(mesh.loops) * 4, dtype=numpy.float32)
        mesh.color_attributes['bake'].data.foreach_get('color', baked)
        open_to_sky = _soften(mesh, baked.reshape(-1, 4)[:, 0].astype(numpy.float64), soften)
        _set_shade(mesh, darkest + (1 - darkest) * open_to_sky)
        mesh.color_attributes.remove(mesh.color_attributes['bake'])
        if BASE in mesh.color_attributes:
            mesh.color_attributes.active_color = mesh.color_attributes[BASE]
        node.select_set(False)
    if ground:
        bpy.data.objects.remove(ground)
        bpy.data.meshes.remove(plane)


def darken_low(node, low, high, by=0.12):
    """A gentle painted gradient: the shade of `node` is taken down by `by` at height `low`
    (in model space, metres) and below, easing to nothing at `high`: road dirt low on a body."""
    from .scene import model_matrix
    mesh = node.data
    matrix = model_matrix(node)
    heights = numpy.array([(matrix @ mesh.vertices[loop.vertex_index].co).z for loop in mesh.loops])
    t = numpy.clip((heights - low) / max(high - low, 1e-6), 0, 1)
    eased = t * t * (3 - 2 * t)
    _set_shade(mesh, _shade_of(mesh) * (1 - by * (1 - eased)))
