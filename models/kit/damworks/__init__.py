"""What the gorge's great dam is made with: its concrete in lifts with the joints between, and what the water has left on it.

The concrete is that of the dam over Brno, of 1940:
  https://commons.wikimedia.org/wiki/File:Brno,_hráz_na_Brněnské_přehradě_1.JPG
  https://commons.wikimedia.org/wiki/File:Brno,_přehrada,_pohled_na_hráz_od_řeky_(01).jpg
It is warm grey, each lift a tone of its own, with a dark line where one was cast on the next; upright joints divide it into
blocks. White lime runs down from the joints, where the water finds its way through, and from under the edge of the crest;
what is always wet has gone the brown of algae.
"""
import math

from mathutils import Vector

from ..house import chance, toned

CONCRETE = ['#c4bfb1', '#bcb7a8', '#c9c4b6', '#b8b2a2']
JOINT, COPING, LIME, ALGAE, WET = '#8f8b7e', '#d3cec0', '#dad5c7', '#7c7665', '#9c9686'
#: Where water has run wide and thin: hardly darker than the rest.
DAMP = '#aaa596'
STEEL, STEEL_DARK, HOLLOW = '#5f6f74', '#48565b', '#2a2e30'
#: How high a lift of concrete is, and the joint under it.
LIFT, LINE = 1.5, 0.05


def cast(n, salt=0, base=None):
    """The tone of the block `n` of the concrete."""
    tones = base or CONCRETE
    return toned(tones[int(chance(n, salt, 2.7) * len(tones))], 0.97 + 0.06 * chance(n, salt, 6.1))


def lifts(top, bottom, first=LIFT):
    """The heights a face is cut at from `top` down to `bottom`, [(from, to, whether it is a joint)]."""
    rows, y, edge = [], top, top - first
    while edge > bottom + 0.3:
        rows += [(y, edge + LINE / 2, False), (edge + LINE / 2, edge - LINE / 2, True)]
        y, edge = edge - LINE / 2, edge - LIFT
    return rows + [(y, bottom, False)]


def swept(house, at, stations, ring, colour, crease=30):
    """A solid with the section `ring`, [(out, height)] all round, drawn along `stations`; `colour(station, side)` is that of the
    face from a station to the next and from a corner of the section to the next. `at(u, out, y)` puts a point in its place."""
    rows = [[at(u, out, y) for out, y in ring] for u in stations]
    count, faces = len(ring), []
    for i in range(len(stations) - 1):
        for k in range(count):
            n = (k + 1) % count
            faces.append(([rows[i][k], rows[i][n], rows[i + 1][n], rows[i + 1][k]], colour(i, k)))
    faces += [(rows[0], colour(0, 0)), (rows[-1], colour(0, 0))]
    return house.solid(faces, crease)


def streak(house, on, rows, colour, proud=0.01):
    """What ran down a wall: a film from height to height, `rows` of (height, its left edge, its right edge) from the top down.
    `on(u, y, proud)` is a point on the wall. Behind, it goes into the wall to a line, so that it is closed."""
    front = [[on(a, y, proud), on(b, y, proud)] for y, a, b in rows]
    back = [on((a + b) / 2, y, -0.06) for y, a, b in rows]
    faces = []
    for i in range(len(rows) - 1):
        (a, b), (c, d) = front[i], front[i + 1]
        faces += [([a, b, d, c], colour), ([a, c, back[i + 1], back[i]], colour), ([b, back[i], back[i + 1], d], colour)]
    faces += [([front[0][0], front[0][1], back[0]], colour), ([front[-1][0], front[-1][1], back[-1]], colour)]
    return house.solid(faces, 60)


def ran(u, top, long, wide, salt=0, steps=4, half=0):
    """The rows of a streak that starts at `top` about `u` and thins out `long` metres down. `half` is the side of `u` it is on
    alone, where the other half is the next length's: -1 to the left of it, 1 to the right. It keeps most of its width,
    as what runs down a wall does, and breaks off at a joint."""
    rows = []
    for k in range(steps + 1):
        s = k / steps if steps > 2 else (0, 0.7, 1)[k]
        w = wide * (1 - 0.3 * s if s < 0.99 else 0.4) * (0.75 + 0.5 * chance(k, salt, 1.9)) / 2
        slip = 0.0 if half else 0.12 * (chance(k, salt, 4.3) - 0.5) * (k > 0)
        rows.append((top - long * s, u + slip - (0 if half > 0 else w), u + slip + (0 if half < 0 else w)))
    return rows
