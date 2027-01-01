"""Colours and shades a building's far shape by what the building itself shows there, in place of baking it by itself
(see "The far shape of a building" in the readme).

    plain = far_node(simple, 'far')     # the far shape, drawn on a House as the near one is
    seen_as([plain], [body, roof])      # once the near nodes have their shade
"""
import math

from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.interpolate import poly_3d_calc

from ..house import DARK, LAMP, PANES
from ..scene import model_matrix
from ..surface import BASE, SHADE, linear


def far_node(house, name, **how):
    """The node of a far shape, as house.node gives it, with every surface of it (a face as it was drawn, before it was
    cut into triangles) numbered for seen_as."""
    layer = house.shape.faces.layers.int.new('surface')
    for number, face in enumerate(house.shape.faces):
        face[layer] = number + 1
    return house.node(name, **how)


def _screen(value):
    """How light the screen shows a linear `value`, of 255."""
    return 255 * (value * 12.92 if value <= 0.0031308 else 1.055 * value ** (1 / 2.4) - 0.055)


def _light(colour):
    return 0.2126 * colour[0] + 0.7152 * colour[1] + 0.0722 * colour[2]


def _gathered(nodes):
    """All faces of `nodes` in the model's space, to look at: the tree, their corners, and of each face its corners'
    numbers, its mesh and its number there."""
    points, rounds, whose = [], [], []
    for node in nodes:
        matrix, mesh = model_matrix(node), node.data
        first = len(points)
        points.extend(matrix @ vert.co for vert in mesh.vertices)
        rounds.extend(tuple(first + index for index in face.vertices) for face in mesh.polygons)
        whose.extend((mesh, face.index) for face in mesh.polygons)
    return BVHTree.FromPolygons(points, rounds), points, rounds, whose


def seen_as(nodes, among, reach=1.0, proud=0.3, painted=(), hollow=0.6, fine=0.35, near=23, tell=6):
    """Gives each surface of the far shape `nodes` (made with far_node) the one colour and shade that suit the most of
    what the building `among` shows there, looking square on to the surface from `proud` before it to `reach` behind it.

    Glass is left out (the game sets a building's glass on its far shape), and so is what another part of the far shape
    hides. What stands further before a wall than `proud`, a porch or a rail, is the far shape's to have as a part of
    its own. Where nothing of the building is behind a surface, as under an open porch, it keeps the colour it was
    drawn in, in the shade `hollow`.

    A surface takes the colour that the most of it is within `near` of 255 of, in red, green and blue: the game takes
    two colours for the same within 26. So the joints of a footing do not count, nor the hands of a clock. Where a
    patch `fine` across is mostly another colour, no one colour will do, and the far shape needs a surface of its own
    for it: a door, a footing, the dark under an eave, the foot of a wall. The `tell` surfaces with the most such
    patches are printed, in the frame the script draws in. The nodes `painted` keep the colour they were drawn in,
    which is the game's to paint, and take the shade alone."""
    tree, points, rounds, whose = _gathered(among)
    veil = _gathered(nodes)[0]
    glass = [Vector(linear(colour)[:3]) for colour in (*PANES, DARK, LAMP)]

    def shown_at(number, spot):
        """The colour of the building's face `number`, and its shade at `spot` on it."""
        mesh, own = whose[number]
        loops = mesh.polygons[own].loop_indices
        shades = mesh.attributes[SHADE].data
        weights = poly_3d_calc([points[i] for i in rounds[number]], spot)
        return colours[number], sum(shades[i].value * weight for i, weight in zip(loops, weights))

    colours = [Vector(mesh.color_attributes[BASE].data[mesh.polygons[own].loop_start].color[:3]) for mesh, own in whose]
    clear = [any((colour - pane).length < 0.004 for pane in glass) for colour in colours]

    def samples_of(surface, matrix, drawn):
        """What is seen before `surface`, a list of its faces: a list of (what the screen shows, colour, how light it
        is in its shade, patch, the area it stands for), the middle of where that is, and which way the surface faces."""
        turn = matrix.to_3x3()
        facing = (turn @ surface[0].normal).normalized()
        across = facing.orthogonal().normalized()
        along = facing.cross(across)
        samples, middle = [], Vector((0, 0, 0))
        for face in surface:
            corners = [matrix @ face.id_data.vertices[i].co for i in face.vertices]
            normal = (turn @ face.normal).normalized()
            # A surface that is still one face of many corners is cut into a fan of triangles here.
            for b, c in zip(corners[1:], corners[2:]):
                a = corners[0]
                area = (b - a).cross(c - a).length / 2
                if area < 1e-6:
                    continue
                each = min(600, max(60, int(area * 90)))
                for k in range(each):
                    # Spread evenly over the triangle, the same every time.
                    root, v = math.sqrt((k + 0.5) / each), (k * 0.6180339887 + 0.31) % 1.0
                    spot = a * (1 - root) + b * (root * (1 - v)) + c * (root * v)
                    eye = spot + normal * proud
                    # Not what another part of the far shape stands before, nor what is inside one.
                    if veil.ray_cast(eye, -normal, proud - 0.004)[0] is not None:
                        continue
                    out = veil.ray_cast(eye, normal, 4.0)
                    if out[0] is not None and out[1].dot(normal) > 0:
                        continue
                    at, _, number, _ = tree.ray_cast(eye, -normal, proud + reach)
                    if at is not None and clear[number]:
                        continue
                    tone, shade = shown_at(number, at) if at is not None else (drawn, hollow)
                    shown = Vector([_screen(channel * shade) for channel in tone])
                    patch = (math.floor(spot.dot(across) / fine), math.floor(spot.dot(along) / fine))
                    samples.append((shown, tone, _light(tone) * shade, patch, area / each))
                    middle += spot * (area / each)
        return samples, middle / max(sum(each[4] for each in samples), 1e-9), facing

    unlike = []
    for node in nodes:
        matrix, mesh = model_matrix(node), node.data
        base, shades = mesh.color_attributes[BASE].data, mesh.attributes[SHADE].data
        numbers = mesh.attributes['surface'].data
        surfaces = {}
        for face in mesh.polygons:
            surfaces.setdefault(numbers[face.index].value, []).append(face)
        for surface in surfaces.values():
            drawn = Vector(base[surface[0].loop_start].color[:3])
            samples, middle, facing = samples_of(surface, matrix, drawn)
            if not samples:
                continue

            def like(one, those):
                return [each for each in those if max(abs(a - b) for a, b in zip(each[0], one)) <= near]

            def area(those):
                return sum(each[-1] for each in those)

            # The colour most of it is like: of all those seen, a few of 255 apart, the one with the most like it, and
            # then the middle of those if that has no less.
            kinds = {}
            for shown, *_, size in samples:
                kind = kinds.setdefault(tuple(round(channel / 6) for channel in shown), [shown, 0.0])
                kind[1] += size
            centre = max(kinds.values(), key=lambda kind: area(like(kind[0], kinds.values())))[0]
            those = like(centre, samples)
            mean = sum((each[0] * each[4] for each in those), Vector((0, 0, 0))) / area(those)
            those = max(those, like(mean, samples), key=area)
            plain = sum((each[1] * each[4] for each in those), Vector((0, 0, 0))) / area(those)
            patches = {}
            for *_, patch, size in samples:
                patches.setdefault(patch, [0.0, 0.0])[0] += size
            for *_, patch, size in those:
                patches[patch][1] += size
            full = max(seen for seen, _ in patches.values())
            odd = sum(1 for seen, alike in patches.values() if seen > full / 4 and alike < seen / 2)
            own = drawn if node in painted else plain
            value = min(1.0, sum(each[2] * each[4] for each in those) / area(those) / max(_light(own), 1e-6))
            unlike.append((odd, len(patches), node.name, middle, facing))
            for face in surface:
                for i in face.loop_indices:
                    shades[i].value = round(value * 255) / 255
                    if node not in painted:
                        base[i].color = (*plain, 1.0)
        mesh.attributes.remove(mesh.attributes['surface'])
    for off, of, name, at, facing in sorted(unlike, key=lambda one: -one[0])[:tell]:
        if off > 1:
            print('NOTE %d of the %d patches of a surface of %s are mostly another colour than it: at x %.1f, y %.1f, z %.1f, '
                  'facing %.1f, %.1f, %.1f' % (off, of, name, -at.x, at.z, at.y, -facing.x, facing.z, facing.y))


def not_too_dark(nodes, least=0.32):
    """Lifts the shade of `nodes` to `least` where it is darker. `seen_as` gives a surface of a painted far shape the
    lightness of whatever is behind it, and behind the edge of a roof or a door that can be a dark timber, darker than
    a model file may hold (0.3)."""
    for node in nodes:
        for corner in node.data.attributes[SHADE].data:
            corner.value = max(corner.value, least)
