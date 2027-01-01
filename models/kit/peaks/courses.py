"""A round wall of squared stone, laid in true courses.

A round wall that is built of flat sides has an upright joint up every corner of it, and reads as a barrel of staves.
Here every block bends over the corners: the wall has many narrow facets, each block covers two of them, and the
blocks of a course lie over the joints of the one below. Two blocks side by side are never of one tone, but all tones
are near each other, and it is the joints that make it a wall: bedded() shades each block towards its bed and one of its
ends, as the mortar and the edge above it would.

Everything is in the frame of kit/house: X to the right as seen from the front, Y up, Z out of the front.
"""
import math

from mathutils import Vector

from ..house import chance, toned
from ..surface import BASE, _set_shade, _shade_of, linear

__all__ = ['bedded', 'coursed', 'courses']


def courses(low, high, about=0.28, salt=0):
    """Heights from `low` to `high` of courses `about` as high, no two alike."""
    count = max(1, round((high - low) / about))
    steps = [0.88 + 0.24 * chance(k, salt, 2.9) for k in range(count)]
    scale = (high - low) / sum(steps)
    out = [low]
    for step in steps:
        out.append(out[-1] + step * scale)
    out[-1] = high
    return out


def coursed(house, x, z, radius, levels, tones, facets, arc=None, foot=(), salt=0):
    """A round wall about the upright through (x, z), a course between each two of `levels`, of `facets` narrow sides
    all round, in blocks of two of them, in one or other of `tones`. With `arc`, the facets
    (first, last) it stands on, counted from the front to the right, and flat across behind. `foot` darkens the lowest
    courses, each by its own share. Gives back the tones it used, for bedded()."""
    first, last = arc or (0, facets)
    count = last - first
    around = count if arc is None else count + 1

    def ring(y):
        return [Vector((x + math.sin(2 * math.pi * (first + k) / facets) * radius, y, z + math.cos(2 * math.pi * (first + k) / facets) * radius)) for k in range(around)]

    rings = [ring(y) for y in levels]
    faces, used = [], set()
    for k, (one, two) in enumerate(zip(rings, rings[1:])):
        share = foot[k] if k < len(foot) else 1.0
        joints = list(range(k % 2, count + 1, 2))
        before, opening = None, None
        blocks = [(a, b) for a, b in zip(joints, joints[1:])]
        if arc is None and k % 2:
            blocks.append((joints[-1], joints[0] + count) if joints[-1] < count + joints[0] else (0, 0))
        elif k % 2:
            blocks = [(0, 1)] + blocks + ([(joints[-1], count)] if joints[-1] < count else [])
        elif joints[-1] < count:
            blocks.append((joints[-1], count))
        blocks = [(a, b) for a, b in blocks if b > a]
        for m, (a, b) in enumerate(blocks):
            pick = int(chance(m * 1.3, k * 2.1, salt + 1.7) * len(tones))
            while pick == before or (m == len(blocks) - 1 and arc is None and pick == opening):
                pick = (pick + 1) % len(tones)
            before = pick
            opening = pick if opening is None else opening
            tone = toned(tones[pick], share) if share != 1.0 else tones[pick]
            used.add(tone)
            for i in range(a, b):
                i, j = i % around, (i + 1) % around
                faces.append(([one[i], one[j], two[j], two[i]], tone))
    faces.append((rings[0], tones[0]))
    faces.append((rings[-1], tones[0]))
    if arc is not None:
        faces.append(([line[0] for line in rings] + [line[-1] for line in reversed(rings)], tones[0]))
    house.solid(faces, 50)
    return sorted(used)


def bedded(node, tones, bed=0.74, end=0.86):
    """Shades every block of the walls of `node` painted one of `tones`, after bake_shade(): down to `bed` along its
    foot, and to `end` at the end where it meets another block, easing off over the block."""
    mesh = node.data
    base = mesh.color_attributes[BASE].data
    wanted = [linear(tone) for tone in tones]
    shade = _shade_of(mesh)
    own = {}
    for face in mesh.polygons:
        painted = base[face.loop_start].color
        if abs(face.normal.z) < 0.3 and any(all(abs(a - b) < 1e-3 for a, b in zip(painted, one)) for one in wanted):
            own[face.index] = tuple(round(part, 4) for part in painted)
    beside = {}
    for index in own:
        for edge in mesh.polygons[index].edge_keys:
            beside.setdefault(edge, []).append(index)
    for index in own:
        face = mesh.polygons[index]
        corners = list(face.loop_indices)
        heights = [mesh.vertices[mesh.loops[corner].vertex_index].co.z for corner in corners]
        middle = (min(heights) + max(heights)) / 2
        for n, corner in enumerate(corners):
            here, then = mesh.loops[corner].vertex_index, mesh.loops[corners[(n + 1) % len(corners)]].vertex_index
            back = mesh.loops[corners[n - 1]].vertex_index
            share = bed if heights[n] < middle else 1.0
            for other, upright in ((then, heights[(n + 1) % len(corners)] - heights[n]), (back, heights[n - 1] - heights[n])):
                if abs(upright) < 0.02:
                    continue
                near = [one for one in beside.get((min(here, other), max(here, other)), []) if one != index]
                # One of the two ends of a block, the one its face runs up to, is the darker.
                if near and own[near[0]] != own[index] and upright > 0:
                    share *= end
            shade[corner] *= share
    _set_shade(mesh, shade)
