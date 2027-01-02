"""Draws the home-screen icon and the title's pictures: the off-roader coming over the brow of a hill, the evening
sun behind it.

    blender -b --factory-startup -P scripts/icon.py                # all of them
    blender -b --factory-startup -P scripts/icon.py -- landscape   # only those named

Writes public/icon-512.png and public/icon-180.png, and the same scene from further back behind the title, one
picture for screens wider than they are tall and one for the others: public/title/landscape.webp and portrait.webp.
The car is models/offroader.glb, so run it again when that changes. The tab's icon, public/favicon.svg, is the same
scene drawn by hand. Axes are Blender's: Z is up and the car faces +Y.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
#: Each picture: where the camera stands, what it looks at and its lens, where the sun is in it and how big, as shares
#: of its height (across from the left edge, and up), how wide and high it is, and the files it goes to, each with how
#: wide that is. A title's picture is as wide for its height as the widest screen it is for, and the page cuts its
#: sides off: so the car stands within the middle half of it, with room over it for the name and under it for the button.
PICTURES = {
    'icon': dict(at=(4.1, 8.2, 0.95), to=(0, 0, 1.16), lens=71, sun=(0.70, 0.69), disc=0.17,
                 shape=(1, 1), files={'icon-512.png': 512, 'icon-180.png': 180}),
    'landscape': dict(at=(8.3, 16.6, 1.5), to=(0.2, 0, 1.25), lens=36, sun=(1.36, 0.6), disc=0.2,
                      shape=(2.4, 1), files={'title/landscape.webp': 2880}),
    'portrait': dict(at=(8.3, 16.6, 1.5), to=(0.15, 0, 1.3), lens=50, sun=(0.46, 0.57), disc=0.15,
                     shape=(0.75, 1), files={'title/portrait.webp': 1350}),
}
HAZE, HAZE_FROM, HAZE_TO, HAZE_MOST = '#ff9f86', 14, 150, 0.86
PAINT = '#f0602c'


def lin(colour):
    parts = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return (*(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in parts), 1)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# Materials


def emission(name, colour, power=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    e = nodes.new('ShaderNodeEmission')
    e.inputs['Color'].default_value = lin(colour)
    e.inputs['Strength'].default_value = power
    links.new(e.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs[0])
    return m


def surface(name, tint='#ffffff', corners=True, shade=False, rough=1.0, spec=0.0, coat=0.0):
    """A lit surface that fades into the haze: `corners` takes the colours painted on the mesh,
    `shade` the shade baked into a model file."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    nodes.clear()
    lit = nodes.new('ShaderNodeBsdfPrincipled')
    lit.inputs['Roughness'].default_value = rough
    lit.inputs['Specular IOR Level'].default_value = spec
    lit.inputs['Coat Weight'].default_value = coat
    lit.inputs['Coat Roughness'].default_value = 0.15

    def times(a, b):
        node = nodes.new('ShaderNodeMix')
        node.data_type, node.blend_type = 'RGBA', 'MULTIPLY'
        node.inputs[0].default_value = 1
        links.new(a, node.inputs[6])
        links.new(b, node.inputs[7])
        return node.outputs[2]

    def attribute(which, output):
        node = nodes.new('ShaderNodeAttribute')
        node.attribute_name = which
        return node.outputs[output]

    base = nodes.new('ShaderNodeRGB')
    base.outputs[0].default_value = lin(tint)
    colour = base.outputs[0]
    if corners:
        colour = times(attribute('Color', 'Color'), colour)
    if shade:
        colour = times(colour, attribute('_SHADE', 'Fac'))
    links.new(colour, lit.inputs['Base Color'])

    away = nodes.new('ShaderNodeMapRange')
    for i, value in enumerate((HAZE_FROM, HAZE_TO, 0, HAZE_MOST), 1):
        away.inputs[i].default_value = value
    links.new(nodes.new('ShaderNodeCameraData').outputs['View Distance'], away.inputs[0])
    haze = nodes.new('ShaderNodeEmission')
    haze.inputs['Color'].default_value = lin(HAZE)
    blend = nodes.new('ShaderNodeMixShader')
    links.new(away.outputs[0], blend.inputs[0])
    links.new(lit.outputs[0], blend.inputs[1])
    links.new(haze.outputs[0], blend.inputs[2])
    links.new(blend.outputs[0], nodes.new('ShaderNodeOutputMaterial').inputs[0])
    return m


# Things


def add(node):
    bpy.context.scene.collection.objects.link(node)
    return node


def mesh(name, corners, faces, colours, material, flat):
    data = bpy.data.meshes.new(name)
    data.from_pydata(corners, [], faces)
    painted = data.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, colour in enumerate(colours):
        painted.data[i].color = colour
    for face in data.polygons:
        face.use_smooth = not flat
    data.materials.append(material)
    return data


def land(name, x0, x1, y0, y1, nx, ny, height, colour, material, flat=False):
    corners = []
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            corners.append((x, y, height(x, y)))
    row = nx + 1
    faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i)
             for j in range(ny) for i in range(nx)]
    colours = [colour(x, y) for x, y, _ in corners]
    add(bpy.data.objects.new(name, mesh(name, corners, faces, colours, material, flat)))


def pine(seed, boughs, tips, material, tiers=6, points=9):
    """A pine one unit high: drooping tiers with jagged hems, dark inside and pale at the tips."""
    r = random.Random(seed)
    bough, tip, bark = lin(boughs), lin(tips), lin('#6b4a35')
    dark = mix(bough, (0, 0, 0.02, 1), 0.45)
    corners, faces, colours = [], [], []
    for k in range(6):
        a = k * math.tau / 6
        corners += [(0.028 * math.cos(a), 0.028 * math.sin(a), -0.05), (0.02 * math.cos(a), 0.02 * math.sin(a), 0.4)]
        colours += [bark, bark]
    for k in range(6):
        a, b = 2 * k, 2 * ((k + 1) % 6)
        faces.append((a, b, b + 1, a + 1))
    for t in range(tiers):
        u = t / (tiers - 1)
        low, tall, wide = 0.13 + 0.68 * u ** 0.93, 0.30 - 0.10 * u, 0.235 * (1 - u) ** 0.85 + 0.05
        turn = r.random() * 6
        top = len(corners)
        corners.append((0, 0, min(1, low + tall)))
        colours.append(mix(bough, tip, 0.25))
        ring = []
        for k in range(points * 2):
            a, out = turn + k * math.pi / points, k % 2 == 0
            q = wide * (1.0 + r.uniform(-0.08, 0.1) if out else 0.66)
            ring.append(len(corners))
            corners.append((q * math.cos(a), q * math.sin(a), low - (0.035 if out else -0.02) + r.uniform(-0.01, 0.01)))
            colours.append(tip if out else bough)
        under = len(corners)
        corners.append((0, 0, low + 0.09))
        colours.append(dark)
        for k in range(points * 2):
            a, b = ring[k], ring[(k + 1) % (points * 2)]
            faces += [(top, a, b), (under, b, a)]
    return mesh('pine', corners, faces, colours, material, True)


def plant(tree, at, height, turn):
    node = add(bpy.data.objects.new('pine', tree))
    node.location, node.scale, node.rotation_euler.z = at, (height,) * 3, turn


def car(steer):
    """The game's own off-roader, its front wheels turned by `steer` degrees."""
    looks = {
        'painted': surface('painted', PAINT, shade=True, rough=0.35, spec=0.5, coat=0.5),
        'glass': surface('glass', '#33454f', corners=False, rough=0.12, spec=0.8, coat=0.6),
        'lamp.head': emission('lamp.head', '#fff3c8', 5),
        'lamp.tail': emission('lamp.tail', '#e02a1c', 1.2),
    }
    trim = surface('trim', shade=True, rough=0.6, spec=0.3)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'models', 'offroader.glb'))
    for node in bpy.context.selected_objects:
        if node.type != 'MESH':
            continue
        # The same thing again as a simple shape, for far away.
        node.hide_render = node.name.startswith('far')
        node.data.materials.clear()
        node.data.materials.append(looks.get(node.name, trim))
        if node.name in ('wheel.fl', 'wheel.fr'):
            node.rotation_mode = 'XYZ'
            node.rotation_euler.z += math.radians(steer)


# Light and sky


def sky(stops, sun, disc, reach, wide):
    """Painted on the picture itself: `stops` are (height, colour), from 0 to 1, and `sun` is (x, y) in heights of the
    picture, which is `wide` of them across."""
    world = bpy.data.worlds.new('sky')
    bpy.context.scene.world = world
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    nodes.clear()
    split = nodes.new('ShaderNodeSeparateXYZ')
    links.new(nodes.new('ShaderNodeTexCoord').outputs['Window'], split.inputs[0])
    ramp = nodes.new('ShaderNodeValToRGB')
    links.new(split.outputs[1], ramp.inputs[0])
    marks = ramp.color_ramp.elements
    marks.remove(marks[1])
    marks[0].position, marks[0].color = stops[0][0], lin(stops[0][1])
    for at, colour in stops[1:]:
        marks.new(at).color = lin(colour)

    place, across = nodes.new('ShaderNodeCombineXYZ'), nodes.new('ShaderNodeMath')
    across.operation = 'MULTIPLY'
    links.new(split.outputs[0], across.inputs[0])
    across.inputs[1].default_value = wide
    links.new(across.outputs[0], place.inputs[0])
    links.new(split.outputs[1], place.inputs[1])
    off = nodes.new('ShaderNodeVectorMath')
    off.operation = 'DISTANCE'
    links.new(place.outputs[0], off.inputs[0])
    off.inputs[1].default_value = (*sun, 0)
    seen = ramp.outputs[0]
    for near, far, colour, most, kind in (
        (disc * 0.8, disc + reach, '#ffdca0', 0.9, 'SMOOTHERSTEP'),
        (disc - 0.004, disc + 0.004, '#fff4d6', 1, 'LINEAR'),
    ):
        fade = nodes.new('ShaderNodeMapRange')
        fade.interpolation_type = kind
        for i, value in enumerate((near, far, most, 0), 1):
            fade.inputs[i].default_value = value
        links.new(off.outputs['Value'], fade.inputs[0])
        over = nodes.new('ShaderNodeMix')
        over.data_type = 'RGBA'
        links.new(fade.outputs[0], over.inputs[0])
        links.new(seen, over.inputs[6])
        over.inputs[7].default_value = lin(colour)
        seen = over.outputs[2]

    # What the camera sees is the picture; what lights the scene is an even lilac.
    picture, fill = nodes.new('ShaderNodeBackground'), nodes.new('ShaderNodeBackground')
    links.new(seen, picture.inputs[0])
    fill.inputs[0].default_value, fill.inputs[1].default_value = lin('#d9b8e0'), 0.75
    choose = nodes.new('ShaderNodeMixShader')
    links.new(nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray'], choose.inputs[0])
    links.new(fill.outputs[0], choose.inputs[1])
    links.new(picture.outputs[0], choose.inputs[2])
    links.new(choose.outputs[0], nodes.new('ShaderNodeOutputWorld').inputs[0])


def sunlight(towards, colour, power, soft):
    light = bpy.data.lights.new('sun', 'SUN')
    light.color, light.energy, light.angle = lin(colour)[:3], power, math.radians(soft)
    node = add(bpy.data.objects.new('sun', light))
    node.rotation_euler = Vector(towards).to_track_quat('Z', 'Y').to_euler()


def camera(at, to, lens):
    data = bpy.data.cameras.new('camera')
    data.lens, data.clip_end = lens, 5000
    node = add(bpy.data.objects.new('camera', data))
    node.location = at
    node.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = node


# The scene


def brow(x, y):
    along, across = max(0, abs(y) - 1.7), max(0, abs(x) - 1.2)
    return -0.03 * along * along * (1 if y < 0 else 0.8) - 0.006 * across * across


def brow_colour(x, y):
    grass = mix(lin('#d9932f'), lin('#b9702a'), 0.5 + 0.5 * noise.noise((x * 0.25, y * 0.25, 3)))
    return mix(grass, lin('#f3d9a4'), smooth(1.75, 1.45, abs(x + 0.006 * y * y)))


def valley(x, y):
    return -9 + 7 * noise.noise((x * 0.02, y * 0.02, 7)) + max(0, -y - 40) * 0.10


def ridge(x, y):
    peaks = 26 * max(0, 1 - abs(x - 52) / 62) + 34 * max(0, 1 - abs(x + 75) / 80)
    return (peaks + 9 * noise.noise((x * 0.05, y * 0.05, 1))) * max(0, 1 - abs((y + 230) / 60)) - 6


bpy.ops.wm.read_factory_settings(use_empty=True)
ground, needles = surface('ground'), surface('needles')
land('brow', -26, 26, -26, 30, 520, 280, brow, brow_colour, ground)
land('valley', -160, 160, -190, -24, 90, 80, valley, lambda x, y: lin('#c9782e'), ground)
land('ridge', -230, 230, -290, -170, 60, 20, ridge, lambda x, y: lin('#8d5a7c'), ground, True)

pines = [pine(seed, '#2f5a48', '#5f8a52', needles) for seed in range(3)] + [pine(9, '#c9821f', '#f2b53a', needles)]
chance = random.Random(4)
for x, y, height, kind in [(0.55, -8.5, 4.6, 0), (-0.35, -11, 4.3, 3), (1.9, -10.5, 6.4, 1), (-11.2, -13, 6.6, 2),
                           (-13.5, -14, 5.0, 3)]:
    plant(pines[kind], (x, y, brow(x, y) - 0.1), height, chance.random() * 6)
for _ in range(170):
    x, y = chance.uniform(-90, 90), chance.uniform(-150, -34)
    plant(pines[chance.choice([0, 1, 2, 3])], (x, y, valley(x, y) - 0.3), chance.uniform(5, 9), chance.random() * 6)

car(steer=-12)
sunlight((-0.75, 0.65, 0.62), '#ffe2b8', 4.2, 2)
sunlight((0.5, -1, 0.45), '#ff9a5c', 2.6, 4)

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 128
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.view_settings.view_transform = 'Standard'
# An icon with see-through parts gets a black ground on a home screen, so there is none.
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.quality = 84

asked = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
for name in asked or PICTURES:
    picture = PICTURES[name]
    wide, high = picture['shape']
    sky([(0, '#ffcf9c'), (0.35, '#ffc08e'), (0.65, '#ff9a80'), (1, '#e8707c')], picture['sun'], picture['disc'], 0.42, wide)
    camera(picture['at'], picture['to'], picture['lens'])
    for file, across in picture['files'].items():
        scene.render.resolution_x, scene.render.resolution_y = across, round(across * high / wide)
        scene.render.image_settings.file_format = 'WEBP' if file.endswith('.webp') else 'PNG'
        scene.render.filepath = os.path.join(ROOT, 'public', file)
        bpy.ops.render.render(write_still=True)
