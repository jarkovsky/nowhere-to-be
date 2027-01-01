# The power station at the foot of the gorge's great dam: its hall under a vaulted metal roof. The pipes that bring it the
# water are damintake.py.
#
# Traced from the one at the dam at Pastviny, on the Divoká Orlice, of 1938:
#   https://commons.wikimedia.org/wiki/File:Přehrada_Pastviny,_hráz.jpg
# What the photographs give, with the front's width as 1:
#   - the render goes up 0.75 over a base of dark stone 0.2 high, and a flat vault rises 0.17 over that
#   - the front under the vault is a field of its own over a cornice, and the sheet metal goes a little out over it
#   - the metal is laid in strips with standing seams, and the eaves are a flat strip of it on either side
#   - the windows are slots, five to a group and three groups in a row: one row right over the base, one under the cornice
#   - the corner towards the river is a pier, a shade paler than the wall
# Here the gate for the machines is in the middle of the front, where the yard comes up to it.
#
# About the middle of its plan, on its floor: 13 m wide, 9.4 m deep. X to the right as you stand before its gate, Y up from
# the floor, Z out of it (see kit/house).
import math
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

from kit import export, start  # noqa: E402
from kit.damworks import CONCRETE, COPING, ran, streak  # noqa: E402
from kit.far import far_node, not_too_dark, seen_as  # noqa: E402
from kit.house import DARK, PANES, House, Opening, chance, even_walls, rect, toned, walls  # noqa: E402
from kit.lakeland import far_wall  # noqa: E402
from kit.works.base import bake_shade, darken_low  # noqa: E402

W, D, FOOT, BASE, EAVE, RISE = 6.5, 4.7, -2.4, 1.75, 11.6, 2.3
RENDER, FIELD, PIER, REVEAL = '#d6c9ae', '#cfc2a8', '#ddd2ba', '#b6aa92'
GRANITE = ['#77746b', '#6c6a63', '#827e74', '#716c62']
METAL, RIM, SEAM = ['#8d979b', '#949da0', '#879195'], '#c3c5c0', '#767f83'
GATE, GATE_DARK = '#5f7480', '#4a5b65'
GAP = '#57544c'
GROUPS = {
    'front': [(-4.2, 9.55, PANES[0]), (0.0, 9.55, DARK), (4.2, 9.55, PANES[1]), (-4.35, 3.0, PANES[2]), (4.35, 3.0, DARK)],
    'left': [(-2.3, 9.55, DARK), (2.3, 9.55, PANES[3]), (-2.3, 3.0, PANES[1]), (2.3, 3.0, DARK)],
    'right': [(-2.3, 9.55, PANES[2])],
    'back': [],
}
HALF_U, HALF_V, DEEP = 1.5, 0.75, 0.24
DOOR, HEAD = 1.8, 4.3
#: How far the stone of the base stands out of the wall.
PROUD = 0.145
RADIUS = (W * W + RISE * RISE) / (2 * RISE)
HALF = math.asin(W / RADIUS)


def vault(steps, by=0.0):
    """The line of the vault from the right to the left, (across, up), `by` over its underside."""
    middle = EAVE + RISE - RADIUS
    turns = [HALF - 2 * HALF * k / steps for k in range(steps + 1)]
    return [(math.sin(t) * (RADIUS + by), middle + math.cos(t) * (RADIUS + by)) for t in turns]


def roof(house, steps, seams=True):
    under, over = vault(steps, 0.0), vault(steps, 0.24)
    z0, z1 = -D - 0.3, D + 0.38
    ring = under + over[::-1]
    count = len(ring)
    at = [[Vector((x, y, z)) for x, y in ring] for z in (z0, z1)]
    faces = []
    for k in range(steps):
        a, b = k, 2 * steps + 1 - k
        # The ends, in pieces as it is not convex.
        for row in at:
            faces.append(([row[a], row[a + 1], row[b - 1], row[b]], RIM))
        faces.append(([at[0][a], at[0][a + 1], at[1][a + 1], at[1][a]], SEAM))
        faces.append(([at[0][b], at[0][b - 1], at[1][b - 1], at[1][b]], METAL[int(chance(k, 4.1) * 3)]))
    for a, b in ((0, count - 1), (steps, steps + 1)):
        faces.append(([at[0][a], at[1][a], at[1][b], at[0][b]], RIM))
    house.solid(faces, 20)
    for s in (-1, 1):
        # Its underside goes up outwards, as a soffit does.
        inner, outer = s * (W - 0.2), s * (W + 0.42)
        house.loft([[Vector((inner, EAVE - 0.34, z)), Vector((outer, EAVE - 0.02, z)), Vector((outer, EAVE + 0.16, z)), Vector((inner, EAVE + 0.16, z))] for z in (z0 + 0.02, z1 - 0.02)], RIM)
    if seams:
        middle = Vector((0, EAVE + RISE - RADIUS, 0))
        for x, y in over[1:-1]:
            out = Vector((x, y, 0)) - middle
            house.bar((x, y, z0 + 0.02), (x, y, z1 - 0.02), out, 0.07, 0.06, SEAM)


def shell(house, groups, steps, distant=False):
    """The walls with the front and the back going up under the vault, closed above and below."""
    on = walls(2 * W, 2 * D)
    line = vault(steps)
    faces = []
    for name, place in on.items():
        ends = name in ('front', 'back')
        half = W if ends else D
        gate = [Opening(rect(-DOOR, 0.0, DOOR, HEAD), [(0.0, 0.0, REVEAL), (0.0, -0.34, REVEAL)], GATE)] if name == 'front' else []
        if distant:
            outline = [(-half, FOOT), (half, FOOT)] + (line if ends else [(half, EAVE), (-half, EAVE)])
            patches = [(-DOOR, 0.0, DOOR, HEAD, GATE)] if name == 'front' else []
            faces += far_wall(place, outline, RENDER, (BASE, EAVE - 0.35), patches)
            continue
        holes = [Opening(rect(u - HALF_U, v - HALF_V, u + HALF_U, v + HALF_V), [(0.0, 0.0, REVEAL), (0.0, -DEEP, REVEAL)], pane) for u, v, pane in groups[name]]
        edges = [(FOOT, -half, half), (EAVE, -half, half)]
        if ends:
            edges += [(y, -x, x) for x, y in line[1:steps // 2 + 1]]
        house.surface(faces, place, edges, holes + gate, RENDER, (BASE, 5.5, EAVE - 0.35))
    faces.append(([Vector((x, FOOT, z)) for x, z in ((-W, -D), (W, -D), (W, D), (-W, D))], RENDER))
    for (x0, y0), (x1, y1) in zip(line, line[1:]):
        faces.append(([Vector((x0, y0, -D)), Vector((x0, y0, D)), Vector((x1, y1, D)), Vector((x1, y1, -D))], RENDER))
    house.solid(faces)
    return on


def masonry(house, place, u0, u1, rows, pieces, salt, low=FOOT):
    """The stone of the base on one wall: blocks in courses, each set back a little on the one below, over the dark of the joints between."""
    top = BASE - 0.14
    house.box((u0 + 0.01, low - 0.01, -0.1), (u1 - 0.01, top, 0.1), GAP, place)
    high = (top - low) / rows
    for r in range(rows):
        cuts = [u0] + [u0 + (u1 - u0) * (k + (0.5 if r % 2 else 0.0) + 0.16 * (chance(k, r, salt) - 0.5)) / pieces for k in range(0 if r % 2 else 1, pieces)] + [u1]
        for k, (a, b) in enumerate(zip(cuts, cuts[1:])):
            house.box((a + (0.015 if k else 0.0), low + r * high + 0.015, 0.05), (b - (0.015 if k < len(cuts) - 2 else 0.0), low + (r + 1) * high - 0.01, PROUD + 0.012 * (rows - 1 - r)),
                      toned(GRANITE[int(chance(k, r, salt + 2) * 4)], 0.95 + 0.1 * chance(r, k, salt)), place)
    house.box((u0 + 0.004, top - 0.01, -0.1), (u1 - 0.004, BASE, PROUD - 0.014), COPING, place)


def gate(house, on):
    """The gate for the machines: two sliding leaves of steel on a rail, ribbed, a row of small panes high in them, and a door in one."""
    front = on['front'].moved(d=-0.34)
    for s in (-1, 1):
        u0, u1 = sorted((s * 0.02, s * (DOOR - 0.03)))
        for v in (0.06, 1.15, 2.25, 3.2, HEAD - 0.2):
            house.box((u0, v, -0.02), (u1, v + 0.12, 0.07), GATE_DARK, front)
        for u in (u0, (u0 + u1) / 2 - 0.06, u1 - 0.12):
            house.box((u, 0.07, -0.02), (u + 0.12, HEAD - 0.09, 0.06), GATE_DARK, front)
        for k in range(2):
            a = u0 + 0.16 + k * (u1 - u0) / 2
            house.box((a, 3.36, -0.02), (a + 0.62, 4.06, 0.03), PANES[3] if s > 0 else DARK, front)
    house.box((0.27, 0.2, -0.02), (0.88, 2.2, 0.035), toned(GATE, 1.03), front)
    house.box((0.78, 1.12, 0.03), (0.84, 1.3, 0.1), SEAM, front)
    wall = on['front']
    house.box((-DOOR - 1.4, HEAD + 0.12, 0.0), (DOOR + 0.3, HEAD + 0.24, 0.12), SEAM, wall)
    house.box((-DOOR - 0.35, HEAD + 0.5, -0.05), (DOOR + 0.35, HEAD + 0.64, 1.0), COPING, wall)
    for s in (-1, 1):
        # Its jambs, and the brackets under the slab over it.
        u0, u1 = sorted((s * (DOOR + 0.005), s * (DOOR + 0.26)))
        house.box((u0, FOOT, -0.05), (u1, HEAD + 0.1, 0.215), COPING, wall)
        house.beam(wall(s * (DOOR + 0.13), HEAD + 0.05, 0.1), wall(s * (DOOR + 0.13), HEAD + 0.5, 0.8), 0.1, 0.1, SEAM)
    house.box((-DOOR - 0.2, FOOT - 0.01, -0.3), (DOOR + 0.2, 0.03, 0.45), CONCRETE[1], wall)


def hall(distant):
    house = House()
    if distant:
        on = shell(house, GROUPS, 6, True)
        # Round the base, and up to the gate on the front.
        house.box((-W - 0.05, FOOT, -0.3), (W + 0.05, BASE - 0.02, 0.08), GRANITE[1], on['back'])
        for name, half in (('front', W), ('left', D), ('right', D)):
            for u0, u1 in (((-half - 0.06, -DOOR - 0.25), (DOOR + 0.25, half + 0.06)) if name == 'front' else ((-half - 0.03, half + 0.03),)):
                house.box((u0, FOOT, -0.3), (u1, BASE - 0.13, PROUD), GRANITE[0], on[name])
                house.box((u0 - 0.005, BASE - 0.14, -0.3), (u1 + 0.005, BASE, PROUD + 0.005), COPING, on[name])
        house.box((-DOOR - 0.35, HEAD + 0.5, -0.05), (DOOR + 0.35, HEAD + 0.64, 1.0), COPING, on['front'])
        for s in (-1, 1):
            u0, u1 = sorted((s * DOOR, s * (DOOR + 0.26)))
            house.box((u0, FOOT, -0.05), (u1, HEAD + 0.1, 0.205), COPING, on['front'])
        house.box((-W - 0.05, EAVE - 0.35, D - 0.1), (W + 0.05, EAVE + 0.02, D + 0.12), COPING)
        roof(house, 6, False)
        house.box((-0.6, EAVE + RISE + 0.1, -2.6), (0.6, EAVE + RISE + 0.62, 2.6), METAL[2])
        return house
    on = shell(house, GROUPS, 12)
    front, left, right = on['front'], on['left'], on['right']
    for k, (a, b) in enumerate(((-W - 0.06, -DOOR - 0.23), (DOOR + 0.23, W + 0.06))):
        masonry(house, front, a, b, 5, 3, 3 + k)
    masonry(house, left, -D - 0.03, D + 0.03, 5, 6, 7)
    masonry(house, right, -D - 0.03, D + 0.03, 4, 4, 11)
    house.box((-W - 0.05, FOOT + 0.01, -0.1), (W + 0.05, BASE - 0.02, 0.08), GRANITE[1], on['back'])
    gate(house, on)
    # The slots: four piers in each group of windows, and a sill under it.
    for name, groups in GROUPS.items():
        for u, v, _ in groups:
            for k in range(4):
                at = u - 0.9 + 0.6 * k
                house.box((at - 0.1, v - HALF_V - 0.02, -DEEP - 0.03), (at + 0.1, v + HALF_V + 0.02, -0.03), RENDER, on[name])
            house.box((u - HALF_U - 0.1, v - HALF_V - 0.13, -0.05), (u + HALF_U + 0.1, v - HALF_V - 0.005, 0.1), COPING, on[name])

            def face(a, y, proud, place=on[name]):
                return place(a, y, proud)

            for k in range(2):
                if v > 5 and chance(u, k, 2.2) > 0.25:
                    streak(house, face, ran(u + (HALF_U - 0.05) * (1 if k else -1), v - HALF_V - 0.14, 1.6 + 2.2 * chance(u, k, v), 0.26, k + u), toned(RENDER, 0.9))
    # The piers at the corners, the cornice, and the field under the vault set a little back behind it.
    for s in (-1, 1):
        u0, u1 = sorted((s * (W + 0.06), s * (W - 0.55)))
        house.box((u0, BASE - 0.02, -0.2), (u1, EAVE - 0.3, 0.07), PIER, front)
    house.box((-W - 0.1, EAVE - 0.35, -0.1), (W + 0.1, EAVE - 0.06, 0.16), COPING, front)
    house.box((-W - 0.02, EAVE - 0.5, -0.1), (W + 0.02, EAVE - 0.34, 0.09), PIER, front)
    roof(house, 12)
    # On the roof the long ventilator, with slats at its sides, and the conductor.
    crown = EAVE + RISE
    house.box((-0.5, crown + 0.1, -2.5), (0.5, crown + 0.5, 2.5), METAL[2])
    house.box((-0.68, crown + 0.5, -2.62), (0.68, crown + 0.6, 2.62), RIM)
    for s in (-1, 1):
        for k in range(3):
            y = crown + 0.27 + 0.08 * k
            house.box((min(s * 0.48, s * 0.55), y, -2.4), (max(s * 0.48, s * 0.55), y + 0.03, 2.4), SEAM)
    house.pipe([(0, crown + 0.15, 3.9), (0, crown + 2.0, 3.9)], 0.03, GAP, 4)
    # A rainwater pipe down each front corner at the side, into the ground.
    for name, u in (('left', D - 0.5), ('right', -D + 0.5)):
        place = on[name]
        house.pipe([place(u, EAVE - 0.05, 0.3), place(u, EAVE - 0.5, 0.12), place(u, BASE + 0.1, 0.12), place(u, BASE - 0.1, 0.28), place(u, FOOT, 0.28)], 0.07, SEAM, 5)
    house.lamp(front, DOOR + 0.85, 3.2, GAP)
    return house


start()
nodes = []
for distant in (False, True):
    house = hall(distant)
    if distant:
        far = far_node(house, 'far')
        seen_as([far], nodes)
        not_too_dark([far])
    else:
        near = house.node('hall')
        bake_shade([near], floor=False, reach=1.2, darkest=0.5)
        even_walls(near, RENDER, [(BASE, 0.84), (3.6, 0.97), (EAVE - 0.9, 0.97), (EAVE - 0.35, 0.8)])
        darken_low(near, -1.5, 1.2, 0.14)
        nodes.append(near)

export('landmark', __file__)
