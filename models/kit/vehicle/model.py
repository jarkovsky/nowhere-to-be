"""A vehicle as the game loads it: named parts put together from solids, wheels and other parts
with a place of their own, named points, and a plain far shape.

A script's `build(m)` fills a Model. Writing it makes every part a node of the scene (see
..scene) with its normals, smooth over a panel and split at its creases, its base colours and
its baked shade, ready for ..export.
"""
import math

import bmesh
import bpy
import numpy
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

from ..scene import add_copy, add_mesh, add_point, model_matrix
from ..surface import _set_shade, _shade_of
from ..surface import paint as paint_node
from .skin import without_slivers
from .solids import PALETTE, crisp, join

__all__ = ['Model']

#: The shade of the deepest crease, and how far a surface looks for what stands over it.
DEEPEST = 0.46
REACH = 0.75
#: How many ways a corner looks, near and for the far shape.
LOOKS = 48
FAR_LOOKS = 24
#: Road dirt: how dark the body is at the ground, and the heights between which that eases off.
LOW = (0.86, 0.15, 1.0)


def _frame(at, turn):
    """The place and turn of a part or a point as a matrix; `turn` is in degrees about X, Y and Z."""
    return Matrix.Translation(Vector(at)) @ Euler([math.radians(angle) for angle in turn], 'XYZ').to_matrix().to_4x4()


def _placed(solid, matrix):
    """Takes a solid from the frame it was made in to where it stands in the vehicle."""
    solid.transform(matrix)
    return solid


class Model:
    """What a script's `build(m)` fills: once for the model and once, with `far` set, for its
    far shape, which the kit's parts make plainer by themselves."""

    def __init__(self, far=False, paintable=True):
        """`paintable` is whether the vehicle takes the garage's paint: if not, its painted
        panels join the trim."""
        self.far = far
        self.paintable = paintable
        self.parts = {}
        #: Where each standing part stands in the vehicle, as a matrix.
        self.places = {}
        self.borrowed = {}
        #: The standing part each part or point hangs from, if it moves with another.
        self.parents = {}
        self.points = {}
        #: Everything that shades what is near it, as one solid.
        self.shadow = bmesh.new()
        #: The smooth skins the body was printed on (see .skin), whose light it takes.
        self.skins = []
        #: How many edges were found that do not join exactly two faces: a closed solid has none.
        self.open = 0

    def _checked(self, part, solid):
        count = sum(1 for edge in solid.edges if not edge.is_manifold)
        if count:
            self.open += count
            print('NOTE %s%s: a solid with %d open edges' % (part, ' (far)' if self.far else '', count))
        return solid

    def add(self, part, solid, sharper=40, casts=True):
        """Adds a solid to the part called `part` ('painted', 'trim', 'glass', 'cargo', a lamp).
        Edges sharper than `sharper` degrees shade as creases. A thin piece lying on a panel (a
        badge, an insert) should not shade the panel round it: `casts=False`. Lamps and the
        luggage never do. The solid is used up."""
        crisp(self._checked(part, solid), sharper)
        if part == 'painted' and not self.paintable:
            part = 'trim'
        if self.far:
            if part == 'cargo':
                solid.free()
                return
            part = 'far.painted' if part == 'painted' else 'far'
        elif casts and part != 'cargo' and not part.startswith('lamp.'):
            join(self.shadow, solid.copy())
        if part in self.parts:
            join(self.parts[part], solid)
        else:
            self.parts[part] = solid

    def _stands(self, name, at, turn, parent):
        """Where something stands in the vehicle that is `at`, turned by `turn`, in the frame of
        the standing part `parent`, or in the vehicle's own if it has none."""
        if not parent:
            return _frame(at, turn)
        self.parents[name] = parent
        return self.places[parent] @ _frame(at, turn)

    def stand(self, part, solid, at, sharper=40, like=None, turn=(0, 0, 0), parent=None):
        """A part with a place of its own (a wheel, a part that moves): the solid is given
        round its own origin and stands `at`, turned by `turn` degrees about X, Y and Z. `like`
        names a part already standing whose mesh it shares, and the solid is then None.
        `parent` names the standing part it hangs from and moves with: `at` and `turn` are then
        in that part's own frame."""
        place = self.places[part] = self._stands(part, at, turn, parent)
        if self.far:
            if solid is not None:
                self.add(part, _placed(solid, place), sharper)
            return
        if solid is not None:
            self._checked(part, solid)
        if like:
            self.borrowed[part] = like
        else:
            self.parts[part] = crisp(solid, sharper)
        join(self.shadow, _placed(self.parts[like or part].copy(), place))

    def point(self, name, at, turn=(0, 0, 0), parent=None):
        """A named point `at`, turned by `turn` degrees about X, Y and Z. Unturned it faces
        the front of the vehicle. `parent` names the standing part it moves with: `at` and
        `turn` are then in that part's own frame."""
        self.points[name] = self._stands(name, at, turn, parent)

    def triangles(self):
        """How many triangles each part has so far."""
        return {part: sum(len(face.verts) - 2 for face in solid.faces) for part, solid in self.parts.items()}


def _ordered(solid):
    """The same solid with its corners and faces in an order that depends on nothing but where
    they are, and its corners on a grid of a hundredth of a millimetre: Blender's bevels and
    cuts do not always hand their work back in the same order, and two builds must write one
    file."""

    def place(vert):
        return (round(vert.co.x, 5), round(vert.co.y, 5), round(vert.co.z, 5))

    made = bmesh.new()
    new = {vert: made.verts.new(place(vert)) for vert in sorted(solid.verts, key=place)}
    rows = []
    for face in solid.faces:
        places = [place(vert) for vert in face.verts]
        first = places.index(min(places))
        rows.append((places[first:] + places[:first], face, first))
    for _, face, first in sorted(rows, key=lambda row: row[0]):
        corners = [new[vert] for vert in face.verts]
        copy = made.faces.new(corners[first:] + corners[:first])
        copy.material_index = face.material_index
    for edge in solid.edges:
        if not edge.smooth:
            made.edges.get([new[vert] for vert in edge.verts]).smooth = False
    made.normal_update()
    return made


def _pieces(solid):
    """Which piece each corner belongs to, by its index: corners joined by edges are one piece."""
    solid.verts.index_update()
    piece = [-1] * len(solid.verts)
    for first in solid.verts:
        if piece[first.index] >= 0:
            continue
        piece[first.index] = first.index
        reach = [first]
        while reach:
            for edge in reach.pop().link_edges:
                for vert in edge.verts:
                    if piece[vert.index] < 0:
                        piece[vert.index] = first.index
                        reach.append(vert)
    return piece


def _hung(node, place, parent):
    """Stands a node at `place` in the vehicle, hanging from the node `parent` if there is one."""
    if parent:
        node.parent = parent
        node.matrix_parent_inverse = Matrix.Identity(4)
        place = model_matrix(parent).inverted() @ place
    node.matrix_basis = place
    return node


def _node(part, solid, skins=()):
    """A solid as a node of the model, in its own frame: triangles, smooth but for its creases, with normals that
    keep a panel flat and let its rounded edges carry the turn, and its colours."""
    solid = _ordered(solid)
    bmesh.ops.dissolve_degenerate(solid, dist=1e-5, edges=solid.edges[:])
    bmesh.ops.triangulate(solid, faces=solid.faces[:], quad_method='BEAUTY', ngon_method='BEAUTY')
    # Where a face ran round a sliver, its triangles can come to lie back to back with the
    # sliver's own: on the same three corners, or on corners of the same piece in the same
    # places (to a fifth of a millimetre, which is one place to whatever reads the file). Such a
    # pair encloses nothing: both go, and corners that shared a place become one.
    solid.normal_update()
    piece = _pieces(solid)
    near = bmesh.ops.find_doubles(solid, verts=solid.verts[:], dist=2e-4)['targetmap']
    one = {vert: to for vert, to in near.items() if piece[vert.index] == piece[to.index]}
    first, flat, same = {}, [], {}
    for face in solid.faces:
        corners = frozenset(one.get(vert, vert).index for vert in face.verts)
        other = first.get(corners)
        if len(corners) == 3 and other and other.normal.dot(face.normal) < 0:
            del first[corners]
            flat += [other, face]
            same.update((vert, one[vert]) for vert in (*other.verts, *face.verts) if vert in one)
        else:
            first[corners] = face
    if flat:
        bmesh.ops.delete(solid, geom=flat, context='FACES_ONLY')
        same = {vert: to for vert, to in same.items() if vert.is_valid and to.is_valid}
        if same:
            bmesh.ops.weld_verts(solid, targetmap=same)
        loose = [edge for edge in solid.edges if not edge.link_faces]
        if loose:
            bmesh.ops.delete(solid, geom=loose, context='EDGES')
        loose = [vert for vert in solid.verts if not vert.link_edges]
        if loose:
            bmesh.ops.delete(solid, geom=loose, context='VERTS')
    if skins:
        without_slivers(solid, 1e-9)
    # The export refuses a part that is not closed; say where, which it cannot.
    for edge in solid.edges:
        if len(edge.link_faces) != 2:
            ends = ' to '.join('(%.3f, %.3f, %.3f)' % tuple(vert.co) for vert in edge.verts)
            print('NOTE %s: the edge from %s is shared by %d faces' % (part, ends, len(edge.link_faces)))
    node = add_mesh(part, solid)
    mesh = node.data
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    weigh = node.modifiers.new('normals', 'WEIGHTED_NORMAL')
    weigh.keep_sharp = True
    weigh.weight = 50
    weigh.mode = 'FACE_AREA'
    with bpy.context.temp_override(object=node, active_object=node, selected_objects=[node]):
        bpy.ops.object.modifier_apply(modifier=weigh.name)
    if skins:
        _as_smooth(mesh, skins)
    paint_node(node, PALETTE)
    return node


def _as_smooth(mesh, skins):
    """Gives the faces that lie on a smooth skin the skin's own normals, so that they are lit as it is."""
    normals = [corner.vector.copy() for corner in mesh.corner_normals]
    for face in mesh.polygons:
        for skin in skins:
            middle = skin.normal(face.center, 0.03)
            if middle is None or middle.dot(face.normal) < 0.86:
                continue
            for index in face.loop_indices:
                way = skin.normal(mesh.vertices[mesh.loops[index].vertex_index].co)
                if way is not None and way.dot(face.normal) > 0.7:
                    normals[index] = way
            break
    mesh.normals_split_custom_set(normals)


def _looks(count):
    """`count` ways to look out from a surface, spread evenly over the half of the sky above it."""
    golden = math.pi * (3 - math.sqrt(5))
    looks = []
    for i in range(count):
        k = (i + 0.5) / count
        looks.append((math.sqrt(k) * math.cos(i * golden), math.sqrt(k) * math.sin(i * golden), math.sqrt(1 - k)))
    return looks


def _tree(nodes, ground, solids=()):
    """What can stand in the light's way, to look for along a line: nodes as they stand, solids,
    the ground."""
    corners, faces = [], []
    for node in nodes:
        base = len(corners)
        matrix = model_matrix(node)
        corners.extend(matrix @ vert.co for vert in node.data.vertices)
        faces.extend(tuple(base + i for i in polygon.vertices) for polygon in node.data.polygons)
    for solid in solids:
        base = len(corners)
        solid.verts.index_update()
        corners.extend(vert.co.copy() for vert in solid.verts)
        faces.extend(tuple(base + vert.index for vert in face.verts) for face in solid.faces)
    if ground:
        base = len(corners)
        corners.extend(Vector((x, y, 0)) for x, y in ((-50, -50), (50, -50), (50, 50), (-50, 50)))
        faces.append((base, base + 1, base + 2, base + 3))
    return BVHTree.FromPolygons(corners, faces)


def _open(tree, at, normal, looks, reach, inwards=None):
    """How open a place on a surface is: 1 with nothing over it, 0 in the deepest crease. It
    looks from just off the surface, a little `inwards` over its own faces, so that a corner
    does not look from inside the wall beside it."""
    side = normal.orthogonal().normalized()
    other = normal.cross(side)
    origin = at + normal * 0.005
    if inwards is not None:
        origin += inwards * 0.004
    blocked = 0.0
    behind = 0
    for x, y, z in looks:
        way = side * x + other * y + normal * z
        where, facing, _, distance = tree.ray_cast(origin, way, reach)
        if where is None:
            continue
        if facing.dot(way) > 0:
            behind += 1
        blocked += 1 - (distance / reach) ** 2
    # A corner that is buried in another solid sits in the crease between the two.
    if behind > len(looks) * 0.4:
        return 0.0
    return 1 - blocked / len(looks)


def _shade(node, tree, looks, low=None, reach=REACH):
    """Bakes the shade of a node from what `tree` holds: for each corner how much of the sky
    over it is open, and with `low` (shade at the ground, the height it starts from, the height
    it ends at) a body's darker foot."""
    mesh = node.data
    matrix = model_matrix(node)
    turn = matrix.to_3x3()
    normals = mesh.corner_normals
    # Corners of one place that share a normal share their shade: gather them, with the way
    # from the place to the middles of their faces.
    keys = [None] * len(mesh.loops)
    inwards = {}
    for polygon in mesh.polygons:
        for index in polygon.loop_indices:
            loop = mesh.loops[index]
            normal = normals[index].vector
            key = (loop.vertex_index, round(normal.x, 2), round(normal.y, 2), round(normal.z, 2))
            keys[index] = key
            way = polygon.center - mesh.vertices[loop.vertex_index].co
            if way.length > 1e-6:
                inwards[key] = inwards.get(key, Vector()) + way.normalized()
    seen = {}
    values = []
    for loop in mesh.loops:
        key = keys[loop.index]
        if key not in seen:
            at = matrix @ mesh.vertices[loop.vertex_index].co
            lean = inwards.get(key)
            if lean is not None:
                lean = turn @ (lean / max(1.0, lean.length))
            normal = (turn @ normals[loop.index].vector).normalized()
            value = DEEPEST + (1 - DEEPEST) * _open(tree, at, normal, looks, reach, lean) ** 0.8
            if low:
                dim, foot, knee = low
                k = min(1.0, max(0.0, (at.z - foot) / (knee - foot)))
                value *= dim + (1 - dim) * k * k * (3 - 2 * k)
            seen[key] = value
        values.append(seen[key])
    _shade_of(mesh)
    _set_shade(mesh, numpy.array(values))


def write(model, far=None):
    """Makes the nodes of a model and of its far shape, painted and shaded, and its points."""
    parts = dict(model.parts)
    if far:
        parts.update(far.parts)
    nodes = {}

    def made(part):
        """The node of a part, the part it hangs from made before it."""
        if part not in nodes:
            above = model.parents.get(part)
            above = made(above) if above else None
            node = add_copy(part, made(model.borrowed[part]), (0, 0, 0)) if part in model.borrowed else _node(part, parts[part], model.skins + (far.skins if far else []))
            nodes[part] = _hung(node, model.places.get(part, Matrix.Identity(4)), above)
        return nodes[part]

    for part in [*parts, *model.borrowed]:
        made(part)

    # The shade. Wheels turn, so each is shaded by itself alone; the luggage on the roof can be
    # taken off, so nothing else is shaded by it; glass and lamps keep a shade of 1; the far
    # shape is shaded by itself.
    looks = _looks(LOOKS)
    shadow = _ordered(model.shadow)
    body = _tree([], True, [shadow])
    distant = [nodes[part] for part in parts if part == 'far' or part.startswith('far.')]
    for part in parts:
        node = nodes[part]
        if node in distant or part == 'glass' or part.startswith('lamp.'):
            continue
        if part.startswith('wheel.') and part != 'wheel.spare':
            _shade(node, _tree([node], False), looks, reach=0.22)
        elif part == 'cargo':
            _shade(node, _tree([node], True, [shadow]), looks, LOW)
        else:
            _shade(node, body, looks, LOW)
    if distant:
        tree = _tree(distant, True)
        for node in distant:
            _shade(node, tree, _looks(FAR_LOOKS), LOW)

    for name, place in model.points.items():
        above = model.parents.get(name)
        _hung(add_point(name, (0, 0, 0)), place, nodes[above] if above else None)
    return nodes
