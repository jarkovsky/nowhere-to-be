"""What the last of the works machines share (the forklift, the paver, the mixer lorry and the mower),
written on top of kit/works: solids bent after they are made, so that a plate pushed through from a
side view can still draw in towards the roof or round off its corners, and tyres that cost little."""
from mathutils import Vector

from kit.works.plant import HUB, RIM, ROUND, RUBBER
from kit.works.solids import ink


def bent(shape, since, by):
    """Moves every point made since `since` (see Shape.mark) to where `by(x, y, z)` puts it."""
    shape.bm.faces.ensure_lookup_table()
    seen = set()
    for face in shape.bm.faces[since:]:
        for vert in face.verts:
            if vert in seen:
                continue
            seen.add(vert)
            vert.co = Vector(by(*vert.co))


def rod(shape, low, high, colour):
    """A thin square bar between two corners, shaded as if it were round: a third of the points of a crisp
    box, for the many bars, slats and straps nobody sees the edges of."""
    (x0, y0, z0), (x1, y1, z1) = low, high
    rings = [[(x, y0, z0), (x, y1, z0), (x, y1, z1), (x, y0, z1)] for x in (min(x0, x1), max(x0, x1))]
    for face in shape.loft(rings, colour, [True] * 4, [True] * 4, [True, True])[-1]:
        face[shape.weight] = ROUND


def tyre(shape, radius, width, rim, sides=18, colour=RIM, dish=0.05, hub=0.09, rubber=RUBBER, hub_colour=HUB):
    """A wheel round the origin with its axle along X, alike on both faces: a tyre with round shoulders,
    on a rim that is dished in round its hub."""
    half = width / 2
    if shape.simple:
        shape.lathe([(radius, -half), (radius, half)], rubber, 20)
        shape.lathe([(rim, -half - 0.012), (rim, half + 0.012)], colour, 14)
        return
    soft = min(0.05, width * 0.2)
    shape.lathe(
        [(rim * 1.01, -half * 0.86), (radius - soft * 1.5, -half, True), (radius, -half + soft, True), (radius, half - soft, True), (radius - soft * 1.5, half, True), (rim * 1.01, half * 0.86)],
        rubber, sides, ring=True)
    lip, deep = half * 0.86 + 0.028, half * 0.86 - dish
    faces = shape.lathe(
        [(0, -deep - 0.045), (hub, -deep - 0.03), (rim * 0.78, -deep), (rim * 1.06, -lip, True), (rim * 1.06, lip, True), (rim * 0.78, deep), (hub, deep + 0.03), (0, deep + 0.045)],
        colour, 12)
    for band in (faces[0], faces[6]):
        for face in band:
            face.material_index = ink(hub_colour)
