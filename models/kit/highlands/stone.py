# Rock and ice that has been shaped: one skin wrapped round an upright line, ring over ring, that a script can then push
# out and in where a brow or a hollow is wanted. Places are those of kit/house: X to the right, Y up, Z out of the front.
import math

import bmesh
from mathutils import Matrix, Vector

from kit.house import TO_MODEL, chance


def drift(x, y, z, salt=0.0):
    """A slow unevenness at a place, from about -1 to 1, the same every time."""
    return (math.sin(x * 1.7 + z * 0.9 + salt) + math.sin(z * 1.35 - y * 1.1 + 1.9 + salt * 2.1) + math.sin(x * 0.8 - z * 2.3 + y * 1.9 + salt * 0.7)) / 3


def between(table, y):
    """The row of numbers for height `y` in a `table` of (height, numbers...), lowest first, eased from one to the next."""
    if y <= table[0][0]:
        return table[0][1:]
    for low, high in zip(table, table[1:]):
        if y <= high[0]:
            t = (y - low[0]) / (high[0] - low[0])
            t = t * t * (3 - 2 * t) * 0.5 + t * 0.5
            return tuple(a + (b - a) * t for a, b in zip(low[1:], high[1:]))
    return table[-1][1:]


def crag(house, table, levels, turns, tone, push=None, crease=None, square=2.0):
    """A closed lump whose rings lie at the heights `levels` and have a corner at each of `turns` (degrees, 0 out of the
    front and 90 to the right). `table` gives (height, half width, half depth, x, z) up it; `push(point, turn)` moves a
    point of the skin, and `tone(middle, normal)` gives the colour of a face."""
    rings = []
    for y in levels:
        wide, deep, cx, cz = between(table, y)
        ring = []
        for turn in turns:
            s, c = math.sin(math.radians(turn)), math.cos(math.radians(turn))
            reach = (abs(s) ** square + abs(c) ** square) ** (-1 / square)
            at = Vector((cx + wide * reach * s, y, cz + deep * reach * c))
            ring.append(push(at, turn) if push else at)
        rings.append(ring)
    count = len(turns)
    points = [point for ring in rings for point in ring]
    faces = []

    def face(*around):
        corners = [points[i] for i in around]
        normal = (corners[1] - corners[0]).cross(corners[2] - corners[0])
        middle = sum(corners, Vector()) / len(corners)
        axis = between(table, middle.y)
        if normal.dot(middle - Vector((axis[2], middle.y, axis[3]))) < 0:
            normal = -normal
        faces.append((around, tone(middle, normal.normalized() if normal.length > 1e-9 else Vector((0, 1, 0)))))

    for r in range(len(rings) - 1):
        for i in range(count):
            j = (i + 1) % count
            a, b, c, d = r * count + i, r * count + j, (r + 1) * count + j, (r + 1) * count + i
            # Cut across the shorter way, so that a ridge stays a ridge.
            if (points[a] - points[c]).length < (points[b] - points[d]).length:
                face(a, b, c)
                face(a, c, d)
            else:
                face(a, b, d)
                face(b, c, d)
    for r, way in ((0, -1), (len(rings) - 1, 1)):
        peak = sum(rings[r], Vector()) / count
        peak.y += way * 0.04
        points.append(peak)
        for i in range(count):
            face(r * count + i, r * count + (i + 1) % count, len(points) - 1)
    wrap(house, points, faces, crease)
    return rings


def wrap(house, points, faces, crease=None):
    """Adds a closed solid whose `faces`, each (which of the `points`, its colour), share their corners already. House.solid
    joins a corner to any edge it lies on, as walls need, and tears a skin of slivers as fine as this one."""
    made = [house.shape.verts.new(TO_MODEL @ point) for point in points]
    out = []
    for around, colour in faces:
        face = house.shape.faces.new([made[i] for i in around])
        face.material_index = house._slot(colour)
        face.smooth = crease is not None
        out.append(face)
    bmesh.ops.recalc_face_normals(house.shape, faces=out)
    if crease is not None:
        for edge in {edge for face in out for edge in face.edges}:
            if edge.calc_face_angle(0) > math.radians(crease):
                edge.smooth = False


def along(point, line):
    """How far `point` is, seen from the front, from the nearest place on a `line` of (x, y)."""
    best = 1e9
    for (ax, ay), (bx, by) in zip(line, line[1:]):
        dx, dy = bx - ax, by - ay
        t = max(0.0, min(1.0, ((point.x - ax) * dx + (point.y - ay) * dy) / (dx * dx + dy * dy)))
        best = min(best, math.hypot(point.x - ax - dx * t, point.y - ay - dy * t))
    return best


def bumps(point, places):
    """The sum of the swellings at `places`, each (x, y, how wide, how high, how far out)."""
    return sum(far * math.exp(-((point.x - x) / a) ** 2 - ((point.y - y) / b) ** 2) for x, y, a, b, far in places)


def put(house, name, at=(0, 0, 0), spin=0.0):
    """What `house` holds, made round the middle, set down `at` a place and turned by `spin` degrees: the mesh node `name`, which
    turns about that place."""
    place = Matrix.Translation(at) @ Matrix.Rotation(math.radians(spin), 4, 'Y')
    house.shape.transform(TO_MODEL.to_4x4() @ place @ TO_MODEL.to_4x4().inverted())
    return house.node(name, at)


__all__ = ['along', 'between', 'bumps', 'chance', 'crag', 'drift', 'put']
