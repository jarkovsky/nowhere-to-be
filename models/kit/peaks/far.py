"""A far shape that takes after its building.

The game draws a building that is set down whole as its far shape from where the two can't be told apart, and
it measures that by what is seen of each from every side (models/README.md, "The far shape of a building"). What
is seen of a wall is not its paint alone: it is the paint with the shade baked into it, the frames and boards
that stand on it, the several tones of the stones it is laid in. So a far shape is modelled here as plain closed
blocks and then takes its colours and its shade from the building itself: take_after() gives each of its
triangles the one tone that most of what stands before it in the building shows.

Everything is in the frame of kit/house: X to the right as seen from the front, Y up, Z out of the front.
"""
import math
import os

import bmesh
import numpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

from ..house import DARK, LAMP, PANES, TO_MODEL
from ..scene import model_matrix
from ..surface import BASE, SHADE, linear

__all__ = ['take_after']

#: How far apart two tones may be in red, green or blue, of 255, before the game tells them apart.
TOLD = 26


def _screen(tones):
    """Linear colours as the screen shows them, each part from 0 to 255."""
    tones = numpy.clip(tones, 0, 1)
    return 255 * numpy.where(tones <= 0.0031308, tones * 12.92, 1.055 * tones ** (1 / 2.4) - 0.055)


def _hex(tone):
    return '#%02x%02x%02x' % tuple(int(round(float(part))) for part in _screen(numpy.asarray(tone, dtype=float)))


def _attributes(mesh):
    """The base colour of each corner of `mesh`, linear, and its shade."""
    count = len(mesh.loops)
    base = numpy.empty(count * 4, dtype=numpy.float32)
    mesh.color_attributes[BASE].data.foreach_get('color', base)
    shade = numpy.ones(count, dtype=numpy.float32)
    if SHADE in mesh.attributes:
        mesh.attributes[SHADE].data.foreach_get('value', shade)
    return base.reshape(-1, 4), shade


def _building(nodes):
    """The triangles of `nodes` in model space as a tree to look into, and for each its base colour, the tone it
    is drawn in (as the game's measure has it: the mean of its corners' colours by the mean of their shades) and
    whether it is glass."""
    points, faces, bases, tones = [], [], [], []
    for node in nodes:
        mesh = node.data
        mesh.calc_loop_triangles()
        matrix = model_matrix(node)
        first = len(points)
        points.extend(matrix @ vertex.co for vertex in mesh.vertices)
        base, shade = _attributes(mesh)
        for triangle in mesh.loop_triangles:
            corners = list(triangle.loops)
            faces.append(tuple(first + index for index in triangle.vertices))
            colour = base[corners, :3].mean(axis=0)
            bases.append(colour)
            tones.append(colour * shade[corners].mean())
    bases, tones = numpy.array(bases, dtype=numpy.float64), numpy.array(tones, dtype=numpy.float64)
    panes = numpy.array([linear(colour) for colour in (*PANES, DARK, LAMP)])
    glass = (numpy.abs(bases[:, None, :] - panes[None, :, :]).max(axis=2) < 2e-3).any(axis=1)
    return BVHTree.FromPolygons(points, faces, all_triangles=True), bases, tones, glass


def _seen(tree, point, way, before, behind):
    """The triangle of the building that is seen at `point` looking along -`way` from `before` metres outside
    it, to `behind` metres inside: the first that faces the eye. None if there is none."""
    origin, left = point + way * before, before + behind
    for _ in range(8):
        place, normal, index, gone = tree.ray_cast(origin, -way, left)
        if index is None:
            return None
        if normal.dot(way) > 0.02:
            return index
        # The back of something: the eye was inside it, or it is a sheet seen from behind. On through it.
        origin, left = place - way * 1e-4, left - gone - 1e-4
        if left <= 0:
            return None
    return None


_GRIDS = {}


def _grid(steps):
    """Points spread evenly over a triangle, as the share of its second and third corners in each."""
    if steps not in _GRIDS:
        spots = []
        for i in range(steps):
            for j in range(steps - i):
                spots.append(((i + 1 / 3) / steps, (j + 1 / 3) / steps))
                if j < steps - i - 1:
                    spots.append(((i + 2 / 3) / steps, (j + 2 / 3) / steps))
        _GRIDS[steps] = spots
    return _GRIDS[steps]


def _best(tones, shown, bases, mixed, within):
    """The colour and shade that most of what is seen are within `within` of, on the screen: `tones` are its
    linear colours and `shown` the same as the screen has them. The base colour is one of `bases`, the likeliest
    first, or `mixed` if that does much better than any of them. Returns (base, shade, the share within)."""
    found = None
    for rank, base in enumerate([*bases, mixed]):
        if base is None or float(base @ base) < 1e-9:
            continue
        # The shades worth trying: from the darkest to the lightest thing seen, as shares of this colour.
        shares = (tones @ base) / float(base @ base)
        low, high = max(0.05, float(shares.min())), min(1.0, max(0.05, float(shares.max())))
        shades = numpy.linspace(min(low, high), high, 56)
        drawn = _screen(base[None, :] * shades[:, None])
        near = (numpy.abs(shown[None, :, :] - drawn[:, None, :]).max(axis=2) <= within).mean(axis=1)
        top = float(near.max())
        # Of the shades that do as well, the middle one: the most room either way.
        good = numpy.flatnonzero(near >= top - 1e-9)
        shade = float(shades[good[len(good) // 2]])
        # A mixed colour is no colour of the building's: it must earn its place.
        worth = top - (0.1 if rank == len(bases) else 0.01 * rank)
        if found is None or worth > found[0]:
            found = (worth, base, shade, top)
    return found[1:]


def take_after(far, nears, grain=0.2, before=1.0, behind=1.5, repaint=True, within=TOLD - 2, finest=1.5, rounds=4, cut=0.85, slender=0.22, said=6, label=None):
    """Gives each triangle of the far shape `far` the tone that most of the building shows there. `nears` are
    the building's own nodes, shaded already (so this comes last, after every bake_shade and darken_low).

    Each triangle is looked at from outside, every `grain` metres across it: straight on, and an upright one
    also from 45 degrees to either side, as the game's measure looks at a wall. What the building shows at each
    spot, from `before` metres before the far shape to `behind` metres inside it, is gathered, its glass left
    out (the game sets the building's own panes on a far shape). The triangle then takes the base colour and
    the shade that the most of those spots are within `within` of, of 255: with `repaint` the base colour is
    one the building has there, or a mix of them where the building is a mix (laths with the dark between
    them); without it the triangle keeps its colour and takes the shade alone, as a node the game paints must.
    A triangle before which the building shows nothing keeps what it had.

    A long triangle whose two ends the building shows in tones that can be told apart is cut in two across its
    longest edge, with its neighbour there, and looked at again, `rounds` times at the most and never to
    pieces shorter than `finest` metres (apart is when the tones its two ends would take differ by more than
    `cut` of what the game tells apart): a wall of one colour that is in the shade of a wing at one end, a
    plinth whose stone changes along it.

    A slender piece of the far shape, a leg, a plank, a rail (one whose every corner is within `slender` metres of
    the line along it), takes one tone all round and is never cut: it is too thin for the game to tell one side
    of it from another, and a piece made soft then shares its corners, which is what a file's size goes by.

    Prints what share of the far shape is then within what the game tells apart, and the `said` worst triangles
    (`npm run models` shows nothing of a script that does not fail: with FAR_NOTES in the environment naming a
    file, the same is written at the end of it). Returns that share.
    """
    tree, bases, tones, glass = _building(nears)
    shown = _screen(tones)
    mesh = far.data
    matrix = model_matrix(far)
    to_kit = TO_MODEL.inverted()
    turns = [Matrix.Rotation(math.radians(angle), 3, 'Z') for angle in (45, -45)]
    shape = bmesh.new()
    shape.from_mesh(mesh)
    bmesh.ops.triangulate(shape, faces=shape.faces[:])
    plain = len(shape.faces)
    colours, shades = shape.loops.layers.float_color[BASE], shape.loops.layers.float[SHADE]

    # What of the far shape can't be seen from anywhere, a block's top inside the roof over it or its foot in the
    # ground, is left as it is: nothing is looked up for it and it is never cut.
    whole = BVHTree.FromBMesh(shape)
    up = matrix.to_3x3().inverted() @ Vector((0, 0, 1))
    ground = matrix.inverted() @ Vector((0, 0, 0))

    def hidden(face):
        normal = face.normal
        if normal.dot(up) < -0.7 and all((vertex.co - ground).dot(up) < 0.05 for vertex in face.verts):
            return True
        aside = normal.orthogonal().normalized()
        across = normal.cross(aside)
        ways = [normal] + [(normal * 0.64 + lean * 0.77).normalized() for lean in (aside, across, -aside, -across)]
        a, b, c = (vertex.co for vertex in face.verts)
        for u, v in ((1 / 3, 1 / 3), (0.15, 0.15), (0.7, 0.15), (0.15, 0.7)):
            spot = a + (b - a) * u + (c - a) * v + normal * 0.02
            if any(whole.ray_cast(spot, way, 300.0)[2] is None for way in ways):
                return False
        return True

    buried = {face.index for face in shape.faces if hidden(face)}
    inside = shape.faces.layers.int.new('inside')
    for face in shape.faces:
        face[inside] = face.index in buried

    # The slender pieces: each face knows which it is of, through every cut.
    slim = shape.faces.layers.int.new('slim')
    reached, pieces = set(), 0
    for seed in shape.faces:
        if seed in reached:
            continue
        piece, edge = [seed], 0
        reached.add(seed)
        while edge < len(piece):
            for vertex in piece[edge].verts:
                for other in vertex.link_faces:
                    if other not in reached:
                        reached.add(other)
                        piece.append(other)
            edge += 1
        spots = numpy.array([tuple(vertex.co) for vertex in {vertex for face in piece for vertex in face.verts}])
        spots = spots - spots.mean(axis=0)
        along = numpy.linalg.eigh(spots.T @ spots)[1][:, -1]
        if numpy.linalg.norm(spots - numpy.outer(spots @ along, along), axis=1).max() <= slender:
            pieces += 1
            for face in piece:
                face[slim] = pieces

    def looked(face):
        """What the building shows before `face`: its corners, its area, the triangles of the building seen and
        the share of each of the face's corners in the spot each was seen at."""
        a, b, c = (matrix @ vertex.co for vertex in face.verts)
        normal = (b - a).cross(c - a)
        area = normal.length / 2
        if area < 1e-7:
            return None
        normal.normalize()
        ways = [normal]
        if abs(normal.z) < 0.5:
            ways += [(turn @ normal).normalized() for turn in turns]
        steps = min(40, max(2, math.ceil(max((b - a).length, (c - b).length, (a - c).length) / grain)))
        hits, shares = [], []
        own = [vertex.co for vertex in face.verts]
        for u, v in _grid(steps):
            # A spot of the face that is inside another block of the far shape is not seen, and says nothing.
            inner = own[0] + (own[1] - own[0]) * u + (own[2] - own[0]) * v
            cover = whole.ray_cast(inner + face.normal * 0.005, face.normal, 300.0)
            if cover[2] is not None and cover[1].dot(face.normal) > 0.02:
                continue
            point = a + (b - a) * u + (c - a) * v
            for way in ways:
                index = _seen(tree, point, way, before, behind)
                if index is not None and not glass[index]:
                    hits.append(index)
                    shares.append((1 - u - v, u, v))
        return (a, b, c), area, numpy.array(hits, dtype=numpy.int64), numpy.array(shares)

    def chosen(face, hits):
        """The base colour and the shade for `face`, and the share of `hits` they are within."""
        if repaint:
            # The colours the building has here, the commonest first.
            keys, counts = numpy.unique(numpy.round(bases[hits] * 4096).astype(numpy.int64), axis=0, return_counts=True)
            choices = [keys[i] / 4096 for i in numpy.argsort(-counts)[:5]]
            mixed = bases[hits].mean(axis=0) if len(keys) > 1 else None
        else:
            choices, mixed = [numpy.mean([loop[colours][:3] for loop in face.loops], axis=0)], None
        return _best(tones[hits], shown[hits], choices, mixed, within)

    for turn in range(rounds + 1):
        found, cuts = {}, set()
        for face in shape.faces:
            seen = None if face[inside] else looked(face)
            if seen is None:
                continue
            corners, area, hits, shares = seen
            if len(hits) < 3:
                found[face] = (corners, area, None)
                continue
            found[face] = (corners, area, (hits, *chosen(face, hits)))
            if turn == rounds or face[slim]:
                continue
            # Its longest edge, and what each end of it would take on its own.
            lengths = [(corners[k] - corners[(k + 1) % 3]).length for k in range(3)]
            k = lengths.index(max(lengths))
            if lengths[k] < 2 * finest:
                continue
            one = shares[:, k] > shares[:, (k + 1) % 3]
            if one.sum() < 6 or (~one).sum() < 6:
                continue
            ends = [chosen(face, hits[part]) for part in (one, ~one)]
            if numpy.abs(_screen(ends[0][0] * ends[0][1]) - _screen(ends[1][0] * ends[1][1])).max() > TOLD * cut:
                pair = {face.verts[k], face.verts[(k + 1) % 3]}
                cuts.add(next(edge for edge in face.edges if set(edge.verts) == pair))
        if not cuts:
            break
        bmesh.ops.subdivide_edges(shape, edges=list(cuts), cuts=1)
        bmesh.ops.triangulate(shape, faces=[face for face in shape.faces if len(face.verts) > 3])

    # Neighbours that lie in one plane and came out all but alike take one tone between them: a wall is then one
    # colour from end to end, and its triangles share their corners, which is what a file's size goes by.
    alike = {face: face for face in found}

    def first(face):
        while alike[face] is not face:
            alike[face] = alike[alike[face]]
            face = alike[face]
        return face

    drawn_as = {face: _screen(taken[1] * taken[2]) for face, (_, _, taken) in found.items() if taken}
    for edge in shape.edges:
        pair = [face for face in edge.link_faces if face in drawn_as]
        if len(pair) == 2 and pair[0].normal.dot(pair[1].normal) > 0.9995 and numpy.abs(drawn_as[pair[0]] - drawn_as[pair[1]]).max() <= TOLD * 0.75:
            alike[first(pair[0])] = first(pair[1])
    groups = {}
    for face in drawn_as:
        groups.setdefault(first(face), []).append(face)
    for members in groups.values():
        if len(members) < 2:
            continue
        pooled = numpy.concatenate([found[face][2][0] for face in members])
        colour, value, share = chosen(members[0], pooled)
        together = _screen(colour * value)
        for face in members:
            corners, area, (hits, _, _, own) = found[face]
            # One that the shared tone would serve much worse than its own keeps its own.
            if float((numpy.abs(shown[hits] - together[None, :]).max(axis=1) <= within).mean()) >= own - 0.05:
                found[face] = (corners, area, (hits, colour, value, share))

    # A slender piece takes the one tone that serves the most of what is seen of it, and what of it is hidden too.
    slender_tones = {}
    for piece in range(1, pieces + 1):
        members = [face for face in drawn_as if face[slim] == piece]
        if not members:
            continue
        pooled = numpy.concatenate([found[face][2][0] for face in members])
        colour, value, share = chosen(members[0], pooled)
        slender_tones[piece] = (colour, value)
        for face in members:
            corners, area, (hits, _, _, _) = found[face]
            found[face] = (corners, area, (hits, colour, value, share))

    total = matched = unseen = 0.0
    faults = []
    for face, (corners, area, taken) in found.items():
        total += area
        if taken is None:
            unseen += area
            continue
        hits, colour, value, _ = taken
        value = round(min(max(value, 0.0), 1.0) * 255) / 255
        for loop in face.loops:
            if repaint:
                loop[colours] = (*colour, 1.0)
            loop[shades] = value
        drawn = _screen(colour * value)
        off = numpy.abs(shown[hits] - drawn[None, :]).max(axis=1) > TOLD
        fit = 1 - float(off.mean())
        matched += area * fit
        if fit < 0.75:
            middle = to_kit @ ((corners[0] + corners[1] + corners[2]) / 3)
            faults.append((area * (1 - fit), 'at %5.1f %5.1f %5.1f, %5.1f m2, %3d%% within: drawn %s, the rest about %s' % (
                middle.x, middle.y, middle.z, area, round(fit * 100), _hex(colour * value),
                '#%02x%02x%02x' % tuple(int(part) for part in numpy.median(shown[hits][off], axis=0)))))
    for face in shape.faces:
        if face[slim] in slender_tones and not (found.get(face) or (0, 0, None))[2]:
            colour, value = slender_tones[face[slim]]
            for loop in face.loops:
                if repaint:
                    loop[colours] = (*colour, 1.0)
                loop[shades] = round(min(max(value, 0.0), 1.0) * 255) / 255
    count = len(shape.faces)
    shape.faces.layers.int.remove(shape.faces.layers.int['slim'])
    shape.faces.layers.int.remove(shape.faces.layers.int['inside'])
    shape.to_mesh(mesh)
    shape.free()
    share = matched / (total - unseen) if total > unseen else 0.0
    lines = ['%s takes after its building in %d triangles (%d before it was cut): %d%% of it within what is told apart, %.1f m2 of %.1f m2 before nothing' % (
        label or far.name, count, plain, round(share * 100), unseen, total)]
    lines += ['  ' + line for _, line in sorted(faults, reverse=True)[:said]]
    for line in lines:
        print('NOTE ' + line)
    if os.environ.get('FAR_NOTES'):
        with open(os.environ['FAR_NOTES'], 'a') as notes:
            notes.write('\n'.join(lines) + '\n')
    return share
