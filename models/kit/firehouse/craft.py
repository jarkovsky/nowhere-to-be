"""What makes the station's buildings look built and not stacked: every edge chamfered and lit round, walls cut with
deep openings and laid out so that shade and weather can run over them, frames of a real section, and lettering set in
type. Craft is the House of kit/house with these added; call `light_faces` on each node
once it is made.

A chamfer costs triangles but no corners: each corner of a chamfered block takes the light of its biggest face, so
the flat faces stay flat and only the narrow strips between them turn.
"""
import math
import os

import bmesh
import bpy
import numpy
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from mathutils.noise import noise

from . import DARK_METAL, DOOR_WHITE, GLASS, GRANITE, RED, STEEL
from ..house import TO_MODEL, House, chance, grown, rect, toned
from ..surface import BASE, _set_shade, _shade_of, linear

#: How wide the red frame round a doorway is.
PORTAL = 0.34


class Craft(House):
    def _behind(self, low):
        """`low`, or a few millimetres behind it: the backs of things that hang on one wall never lie in one plane."""
        self._hung = getattr(self, '_hung', 0) + 1
        return low - 0.003 * (self._hung % 13)

    # --- Blocks and plates ------------------------------------------------------------------

    def block(self, low, high, colour, bevel=0.02, place=None):
        """A block between two corners with every edge cut off by `bevel`."""
        at = place or (lambda u, v, d: Vector((u, v, d)))
        ends = [sorted(pair) for pair in zip(low, high)]
        b = min([bevel] + [(hi - lo) * 0.45 for lo, hi in ends])

        def corner(axis, signs):
            """The corner of the face across `axis` nearest the block's corner `signs`."""
            return at(*(ends[k][s] + (0 if k == axis else b if s == 0 else -b) for k, s in enumerate(signs)))

        faces = []
        for axis in range(3):
            i, j = (axis + 1) % 3, (axis + 2) % 3
            for s in (0, 1):
                def signs(a, c):
                    out = [0, 0, 0]
                    out[axis], out[i], out[j] = s, a, c
                    return tuple(out)
                faces.append(([corner(axis, signs(a, c)) for a, c in ((0, 0), (1, 0), (1, 1), (0, 1))], colour))
                # The strip between the faces across i and j, along this axis.
        for axis in range(3):
            i, j = (axis + 1) % 3, (axis + 2) % 3
            for a in (0, 1):
                for c in (0, 1):
                    one, two = [0, 0, 0], [0, 0, 0]
                    one[axis], one[i], one[j] = 0, a, c
                    two[axis], two[i], two[j] = 1, a, c
                    faces.append(([corner(i, one), corner(i, two), corner(j, two), corner(j, one)], colour))
        for x in (0, 1):
            for y in (0, 1):
                for z in (0, 1):
                    faces.append(([corner(axis, (x, y, z)) for axis in range(3)], colour))
        return self.solid(faces, 180)

    def plaque(self, place, u0, v0, u1, v1, low, high, colour, bevel=0.015):
        """A block that hangs on a wall or stands in it: only the edges round its front are cut off."""
        return self.slab(place, rect(u0, v0, u1, v1), low, high, colour, min(bevel, (u1 - u0) * 0.45, (v1 - v0) * 0.45))

    def slab(self, place, outline, low, high, colour, bevel=0.02, both=False):
        """`outline` (turning left) pushed through from `low` to `high` out of `place`, its front edges cut off by `bevel`,
        its back ones too if `both`."""
        inner, low = grown(outline, -bevel), low if both else self._behind(low)
        rings = [(inner, low)] if both else []
        rings += [(outline, low + bevel if both else low), (outline, high - bevel), (inner, high)]
        return self.loft([[place(u, v, d) for u, v in ring] for ring, d in rings], colour, 180)

    def frame(self, place, u0, v0, u1, v1, wide, low, high, colour, bevel=0.012):
        """A frame round an opening from (u0, v0) to (u1, v1), its edge outside there and `wide` in from it, its front
        cut off along the inside: one ring all round."""
        low = self._behind(low)
        section = [(0.0, low), (0.0, high), (wide - bevel, high), (wide, high - bevel), (wide, low)]
        rings = []
        for by, d in section:
            rings.append([place(u, v, d) for u, v in rect(u0 + by, v0 + by, u1 - by, v1 - by)])
        faces = []
        for one, two in zip(rings, rings[1:] + rings[:1]):
            for i in range(4):
                j = (i + 1) % 4
                faces.append(([one[i], one[j], two[j], two[i]], colour))
        return self.solid(faces, 180)

    # --- Walls ------------------------------------------------------------------------------

    def wall(self, place, u0, u1, v0, v1, holes, colour, thick=0.3, bevel=0.05, rows=(), columns=(), ends=(True, True), cap=True):
        """A wall `thick` through from (u0, v0) to (u1, v1), laid out in a grid so that shade can run over it: lines at
        `rows` and `columns` and at every edge of its `holes`. A hole is (u0, v0, u1, v1, how deep, the colour of its
        sides, what fills it); one with no depth goes right through, and stands on the foot of the wall.
        `ends` says whether the wall's own ends are chamfered, `cap` whether its top is."""
        b = bevel
        us, vs = {u0, u1}, {v0, v1}
        for a, c, d, e, *_ in holes:
            us |= {a - b, d + b}
            vs |= {e + b} | ({c - b} if c > v0 + 1e-6 else set())
        left, right, top = u0 + (b if ends[0] else 0), u1 - (b if ends[1] else 0), v1 - (b if cap else 0)
        us = {min(max(u, left), right) for u in us}
        vs = {min(v, top) for v in vs}

        def add(lines, more, gap=0.12):
            for line in more:
                if min(lines) < line < max(lines) and all(abs(line - other) > gap for other in lines):
                    lines.add(line)
            return sorted(lines)

        us, vs = add(us, columns), add(vs, rows)
        faces = []

        def inside(u, v):
            return any(a - b < u < d + b and c - (b if c > v0 + 1e-6 else 0) < v < e + b for a, c, d, e, *_ in holes)

        for a, c in zip(us, us[1:]):
            for d, e in zip(vs, vs[1:]):
                if not inside((a + c) / 2, (d + e) / 2):
                    faces.append(([place(a, d), place(c, d), place(c, e), place(a, e)], colour))
        # The chamfers round the wall, and its sides.
        if ends[0]:
            faces.append(([place(left, v0), place(left, top), place(u0, top, -b), place(u0, v0, -b)], colour))
        if ends[1]:
            faces.append(([place(right, v0), place(right, top), place(u1, top, -b), place(u1, v0, -b)], colour))
        if cap:
            faces.append(([place(left, top), place(right, top), place(u1, v1, -b), place(u0, v1, -b)], colour))
            for end, near, far in ((ends[0], left, u0), (ends[1], right, u1)):
                if end:
                    faces.append(([place(near, top), place(far, top, -b), place(far, v1, -b)], colour))
        lip = [-b if end else 0 for end in ends]
        for u, near in ((u0, lip[0]), (u1, lip[1])):
            crown = [place(u, top, near), place(u, v1, -b)] if cap else [place(u, v1, near)]
            faces.append(([place(u, v0, near)] + crown + [place(u, v1, -thick), place(u, v0, -thick)], colour))
        brow = [(u0, -b), (u1, -b)] if cap else [(u0, lip[0]), (left, 0), (right, 0), (u1, lip[1])]
        faces.append(([place(u, v1, d) for u, d in brow + [(u1, -thick), (u0, -thick)]], colour))
        # Its back and its foot, both cut in pieces by the holes that go through; the others on the ground are notches in the foot.
        back, line = [(u0, v1), (u0, v0)], [(u0, lip[0]), (left, 0)]
        feet = []
        for a, c, d, e, deep, *_ in sorted(hole for hole in holes if hole[1] <= v0 + 1e-6):
            line += [(a - b, 0), (a, -b)]
            if deep:
                line += [(a, -deep), (d, -deep)]
            else:
                back += [(a, v0), (a, e), (d, e), (d, v0)]
                feet.append(line + [(a, -thick), (line[0][0], -thick)])
                line = []
            line += [(d, -b), (d + b, 0)]
        feet.append(line + [(right, 0), (u1, lip[1]), (u1, -thick), (line[0][0], -thick)])
        back += [(u1, v0), (u1, v1)]
        faces.append(([place(u, v, -thick) for u, v in back], colour))
        faces += [([place(u, v0, d) for u, d in foot], colour) for foot in feet]
        for a, c, d, e, deep, tone, fill in holes:
            end = -deep if deep else -thick
            open_foot = c <= v0 + 1e-6
            wide, near = [(a - b, c - (0 if open_foot else b)), (d + b, c - (0 if open_foot else b)), (d + b, e + b), (a - b, e + b)], rect(a, c, d, e)
            for i in range(1 if open_foot else 0, 4):
                j = (i + 1) % 4
                faces.append(([place(*wide[i]), place(*wide[j]), place(*near[j], -b), place(*near[i], -b)], tone))
                faces.append(([place(*near[i], -b), place(*near[j], -b), place(*near[j], end), place(*near[i], end)], tone))
            if deep:
                faces.append(([place(u, v, end) for u, v in near], fill))
        return self.solid(faces, 180)

    # --- What is set in them ----------------------------------------------------------------

    def tall_window(self, place, u, v, width, height, red, metal, blinds=0, deep=0.2, slats='#e9e7de'):
        """What fills a hole `width` by `height` round (u, v) and `deep`: a frame, the rail a quarter of the way up, a metal
        sill and, where it is seen from near by, the sash in the frame and `blinds` upright slats, not quite even."""
        a, c, d, e = u - width / 2, v - height / 2, u + width / 2, v + height / 2
        rail = c + height * 0.27
        self.frame(place, a - 0.01, c - 0.01, d + 0.01, e + 0.01, 0.09, -deep - 0.01, -deep + 0.09, red)
        self.plaque(place, a + 0.05, rail - 0.05, d - 0.05, rail + 0.05, -deep - 0.01, -deep + 0.075, red, 0.012)
        self.sill(place, a - 0.05, d + 0.05, c + 0.012, 0.07, metal, 0.035, -deep + 0.02)
        if blinds:
            self.frame(place, a + 0.075, rail + 0.04, d - 0.075, e - 0.075, 0.045, -deep - 0.01, -deep + 0.055, red, 0.008)
        for k in range(blinds):
            lean = (chance(k, u, 4.1) - 0.5) * 0.02
            at = a + 0.12 + (width - 0.24) * (k + 0.5) / blinds
            self.bar(place(at + lean, c + 0.085, -deep), place(at + lean, e - 0.12, -deep), place.out, (width - 0.24) / blinds * 0.74, 0.012, slats)

    def plinth(self, place, u0, u1, salt, high=0.5, out=0.06, long=0.95):
        """The foot of a wall: blocks of granite, no two quite alike, with a joint between them."""
        count = max(1, round((u1 - u0) / long))
        for k in range(count):
            a, b = u0 + (u1 - u0) * k / count, u0 + (u1 - u0) * (k + 1) / count
            lean = 0.012 * chance(k, salt, 2.2)
            self.plaque(place, a + 0.008, -0.05, b - 0.008, high - lean, -0.12, out - lean, GRANITE[int(chance(k, salt, 6.6) * 4)], 0.025)

    def portal(self, place, u, half, head, thick, salt=0.0, out=0.15, foot=0.56):
        """The deep red frame round a doorway `half` to each side of `u`, standing on two feet of granite, and the strip of
        metal over its threshold."""
        # A hair narrower than the hole in the wall behind it.
        a, b, w, head = u - half + 0.004, u + half - 0.004, PORTAL, head - 0.004
        outline = [(b, foot), (b + w, foot), (b + w, head + w), (a - w, head + w), (a - w, foot), (a, foot), (a, head), (b, head)]
        self.slab(place, outline, -0.05, out, RED, 0.035)
        for k, (p, q) in enumerate(((a - w - 0.01, a + 0.012), (b - 0.012, b + w + 0.01))):
            self.block((p, -0.05, -thick - 0.02), (q, foot, out + 0.04), GRANITE[int(chance(k, salt, 1.9) * 4)], 0.035, place)
        self.box((a, -0.02, -thick - 0.02), (b, 0.03, 0.02), STEEL, place)

    def sectional(self, place, u, side, head, lights, panels=5, still=False):
        """A white door of panels, `side` to each side of `u`, the third all `lights` in a red frame, a rubber seal in every
        joint and two shallow folds pressed in the sheet of each of the others. A `still` one never runs up: what holds its
        panels together is one piece, and its rollers are left out."""
        each = head / panels
        if still:
            self.box((u - side + 0.01, 0.0, -0.03), (u + side - 0.01, head, 0.0), toned(DOOR_WHITE, 0.45), place)
        for k in range(panels):
            a, b = each * k, each * (k + 1)
            if k == 2:
                # The glass behind, one frame round it all and the bars across.
                self.box((u - side + 0.02, a + 0.03, -0.085), (u + side - 0.02, b - 0.03, 0.012), GLASS, place)
                self.frame(place, u - side, a + 0.008, u + side, b - 0.008, 0.085, -0.04, 0.05, RED, 0.012)
                middle = (a + b) / 2
                self.box((u - side + 0.06, middle - 0.035, 0.0), (u + side - 0.06, middle + 0.035, 0.042), RED, place)
                for n in range(1, lights):
                    m = u - side + 0.04 + (side * 2 - 0.08) * n / lights
                    self.box((m - 0.04, a + 0.07, 0.0), (m + 0.04, b - 0.07, 0.046), RED, place)
            else:
                ring = [(a + 0.01, -0.04), (a + 0.01, 0.03), (a + 0.03, 0.05), (a + each * 0.3, 0.05), (a + each * 0.325, 0.036), (a + each * 0.35, 0.05),
                        (b - each * 0.35, 0.05), (b - each * 0.325, 0.036), (b - each * 0.3, 0.05), (b - 0.03, 0.05), (b - 0.01, 0.03), (b - 0.01, -0.04)]
                self.loft([[place(m, v, d) for v, d in ring] for m in (u - side, u + side)], DOOR_WHITE, 40)
            if still:
                continue
            self.box((u - side + 0.01, a, -0.03), (u + side - 0.01, b, 0.0), toned(DOOR_WHITE, 0.45), place)
            for m in (u - side + 0.12, u + side - 0.12):
                self.box((m - 0.05, b - 0.13, 0.035), (m + 0.05, b - 0.02, 0.066), STEEL, place)
        self.plaque(place, u - side - 0.01, 0.0, u + side + 0.01, 0.075, -0.045, 0.062, DARK_METAL, 0.015)
        self.plaque(place, u - 0.22, 0.4, u + 0.22, 0.46, 0.04, 0.11, DARK_METAL, 0.015)

    def lettering(self, place, text, height, at, colour, out=0.0, thick=0.03, space=1.12, bold=0.022, words=None):
        """`text` in type, its capitals `height` high and its middle `at` (u, v), standing `thick` out of the wall."""
        curve = bpy.data.curves.new('lettering', 'FONT')
        fonts = bpy.utils.system_resource('DATAFILES', path='fonts')
        curve.font = bpy.data.fonts.load(os.path.join(fonts, 'Inter.woff2'), check_existing=True)
        curve.body, curve.align_x, curve.resolution_u = text, 'CENTER', 2
        curve.size, curve.space_character, curve.space_word = height / 0.727, space, words or 1.0
        curve.fill_mode = 'NONE'
        node = bpy.data.objects.new('lettering', curve)
        bpy.context.scene.collection.objects.link(node)
        mesh = bpy.data.meshes.new_from_object(node.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        loops = [_thinned(loop, height * 0.009) for loop in _loops(mesh)]
        # Type runs clockwise round its strokes: out from there is in for a House.
        loops = [grown(loop, -bold * height) for loop in loops]
        bpy.data.objects.remove(node)
        bpy.data.curves.remove(curve)
        bpy.data.meshes.remove(mesh)
        # Each outline with the holes in it, the one a counter of the other.
        within = {k: [n for n, other in enumerate(loops) if n != k and _holds(other, loops[k][0])] for k in range(len(loops))}
        slot = self._slot(colour)
        for k, loop in enumerate(loops):
            if len(within[k]) % 2:
                continue
            rounds = [loop] + [loops[n] for n in range(len(loops)) if k in within[n] and len(within[n]) == len(within[k]) + 1]
            flat = [p for ring in rounds for p in ring]
            starts = [sum(len(ring) for ring in rounds[:n]) for n in range(len(rounds))]
            outlines = [list(range(first, first + len(ring))) for first, ring in zip(starts, rounds)]
            # The triangles its strokes cover, which may cross each other, and round them the edges only one of them has.
            points, _, corners, *_ = delaunay_2d_cdt([Vector(p) for p in flat], [], outlines, 0, 1e-7)
            corners = [face for face in corners if _wound(rounds, (points[face[0]] + points[face[1]] + points[face[2]]) / 3)]
            sides = {}
            for face in corners:
                for a, b in zip(face, face[1:] + face[:1]):
                    if (b, a) in sides:
                        del sides[b, a]
                    else:
                        sides[a, b] = True
            behind = self._behind(-0.01)
            low, high = ([self.shape.verts.new(TO_MODEL @ place(at[0] + p.x, at[1] - height / 2 + p.y, out + d)) for p in points] for d in (behind, thick + 0.004 * (k % 3)))
            made = [self.shape.faces.new([verts[n] for n in face]) for verts in (low, high) for face in corners]
            made += [self.shape.faces.new([low[a], low[b], high[b], high[a]]) for a, b in sides]
            for vert in low + high:
                if not vert.link_faces:
                    self.shape.verts.remove(vert)
            for face in made:
                face.material_index, face.smooth = slot, True
            bmesh.ops.recalc_face_normals(self.shape, faces=made)
        return self


def _loops(mesh):
    """The outlines in a mesh of edges alone, each as its points in order."""
    beside = {}
    for edge in mesh.edges:
        a, b = edge.vertices
        beside.setdefault(a, []).append(b)
        beside.setdefault(b, []).append(a)
    seen, loops = set(), []
    for start in sorted(beside):
        if start in seen:
            continue
        loop, here = [], start
        while here is not None:
            seen.add(here)
            loop.append(tuple(mesh.vertices[here].co.xy))
            here = next((n for n in beside[here] if n not in seen), None)
        loops.append(loop)
    return loops


def _thinned(loop, least):
    """An outline without the points that lie within `least` of the line between their neighbours."""
    ring, k = list(loop), 0
    while k < len(ring) and len(ring) > 3:
        a, p, b = (Vector(ring[(k + n) % len(ring)]) for n in (-1, 0, 1))
        along = b - a
        off = abs(along.x * (p.y - a.y) - along.y * (p.x - a.x)) / max(along.length, 1e-9)
        if off < least or (p - a).length < least:
            ring.pop(k)
        else:
            k += 1
    return ring


def _holds(ring, point):
    """Whether `point` lies inside `ring`."""
    x, y = point
    inside = False
    for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
        if (y0 > y) != (y1 > y) and x < x0 + (x1 - x0) * (y - y0) / (y1 - y0):
            inside = not inside
    return inside


def _wound(rings, point):
    """How often `rings` run round `point`: not at all outside them and in their holes."""
    turns = 0
    for ring in rings:
        for (x0, y0), (x1, y1) in zip(ring, ring[1:] + ring[:1]):
            if (y0 > point.y) != (y1 > point.y) and point.x < x0 + (x1 - x0) * (point.y - y0) / (y1 - y0):
                turns += 1 if y1 > y0 else -1
    return turns


def light_faces(node):
    """Gives each corner of what is smooth the light of the biggest faces it belongs to, so that a chamfered block has flat
    faces and round edges. A crisp edge stays crisp."""
    mesh = node.data
    count = len(mesh.loops)
    normals = numpy.empty(count * 3, dtype=numpy.float32)
    mesh.corner_normals.foreach_get('vector', normals)
    normals = normals.reshape(-1, 3)
    of_vert = {}
    for face in mesh.polygons:
        for corner in face.loop_indices:
            of_vert.setdefault(mesh.loops[corner].vertex_index, []).append((corner, face))
    for corners in of_vert.values():
        groups = {}
        for corner, face in corners:
            if face.use_smooth:
                groups.setdefault(tuple(numpy.round(normals[corner] * 500).astype(int)), []).append((corner, face))
        for group in groups.values():
            if len(group) < 2:
                continue
            # Triangles of one flat face count as one.
            flats = []
            for _, face in group:
                for flat in flats:
                    if flat[0].dot(face.normal) > 0.999:
                        flat[1] += face.area
                        break
                else:
                    flats.append([face.normal.copy(), face.area])
            whole = Vector()
            for normal, area in flats:
                whole += normal * area ** 3
            if whole.length < 1e-20:
                continue
            whole.normalize()
            for corner, _ in group:
                normals[corner] = whole
    mesh.normals_split_custom_set(normals.tolist())


def weather(node, colour, stops, streaks=(), mottle=0.05, seed=0.0):
    """Ages what is painted `colour`: its shade follows `stops`, (height, shade) from the ground up, with a slow
    unevenness of `mottle` in it, and runs dark down from each of `streaks`: (the point it runs from, how wide, how
    long, how dark), in the frame a building is drawn in."""
    mesh = node.data
    base, shade = mesh.color_attributes[BASE].data, _shade_of(mesh)
    wanted = linear(colour)
    marks = [(TO_MODEL @ Vector(at), wide, far, dark) for at, wide, far, dark in streaks]
    lift = node.matrix_basis.translation
    for face in mesh.polygons:
        painted = base[face.loop_start].color
        if any(abs(a - b) > 1e-3 for a, b in zip(painted, wanted)):
            continue
        for corner in face.loop_indices:
            at = mesh.vertices[mesh.loops[corner].vertex_index].co + lift
            value = stops[-1][1]
            for (y0, s0), (y1, s1) in zip(stops, stops[1:]):
                if at.z <= y1:
                    value = s0 + (s1 - s0) * min(1, max(0, (at.z - y0) / (y1 - y0)))
                    break
            value *= 1 + mottle * noise(Vector((at.x * 0.31 + seed, at.y * 0.31, at.z * 0.45)))
            for point, wide, far, dark in marks:
                drop = point.z - at.z
                away = math.hypot(at.x - point.x, at.y - point.y)
                if -0.02 <= drop < far and away < wide:
                    value *= 1 - dark * (1 - drop / far) * (1 - (away / wide) ** 2)
            shade[corner] *= value
    _set_shade(mesh, numpy.maximum(shade, 0.32))
