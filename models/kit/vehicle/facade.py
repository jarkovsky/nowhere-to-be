"""The fronts of new buildings: walls with their windows let into them, a metal frame round each
pane at the back of its opening and a sill under it. Windows of one size are one shape in the file,
which stands wherever there is such a window.

    windows = Windows(b)
    front = Facade(windows, (0, 1), 0.0)         # the face of a wall that looks along +Y, at y = 0
    front.window(-3.0, 1.0, 2.0, 1.6, lights=2)
    front.let_into(body)                         # cuts every opening of it out of the solid
    windows.hang()                               # once, when all of them are in
"""
from .building import block, twins
from .solids import cut, join, paint

import bmesh

__all__ = ['Facade', 'Windows']

FRAME, PANE, METAL = '#454b51', '#48565f', '#90969a'


#: How many places one part of a model can stand in (see twins).
PLACES = 10


class Windows:
    """What stands in the openings of a building, by kind: each kind is made once."""

    def __init__(self, b):
        self.b = b
        self.kinds = {}

    def put(self, part, kind, make, place):
        """Another of the `kind` made by `make()`, a list of solids about its own origin, at `place`."""
        self.kinds.setdefault((part, kind), (make, []))[1].append(place)

    def hang(self):
        """Puts them all into the model, as parts called after the part they belong to with a number behind."""
        count = {}
        for (part, _), (make, places) in self.kinds.items():
            for k in range(0, len(places), PLACES):
                number = count[part] = count.get(part, 0) + 1
                twins(self.b, '%s%d' % (part, number), make(), places=places[k:k + PLACES], casts=False)


class Facade:
    """One face of a building: `way` is where it looks, (x, y), and `at` how far out along that it is.
    Along it `u` runs with X on the front and back, with Y on the sides; `d` is out of the face."""

    def __init__(self, windows, way, at, frame=FRAME, pane=PANE, deep=0.2):
        self.windows, self.way, self.at = windows, way, at
        self.frame, self.pane, self.deep = frame, pane, deep
        self.tools = []
        self.backs = []

    def spans(self, u, d):
        """The box's reach along X and along Y of what goes from u[0] to u[1] and from d[0] to d[1]."""
        x, y = self.way
        reach = sorted((self.at + d[0], self.at + d[1]))
        if x < 0 or y < 0:
            reach = sorted((-value for value in reach))
        return (tuple(reach), tuple(sorted(u))) if x else (tuple(sorted(u)), tuple(reach))

    def block(self, u, d, z, colour, soft=0.0, where=None):
        x, y = self.spans(u, d)
        return block(x, y, z, colour, soft, where)

    def window(self, u, z, wide, high, lights=2, rail=None, part='glow.a', deep=None, inside='#dedbd2', sill=True, border=0.07, blind=0.0, frame=None):
        """An opening with its foot at `z` and its middle at `u`, its panes `lights` side by side, in the
        part called `part`. `rail` puts a bar across at that share of its height, and `blind` a blind of slats
        down over that share of it from the top."""
        deep = deep or self.deep
        a0, a1 = u - wide / 2, u + wide / 2
        self.tools.append(self.block((a0, a1), (-deep, 0.3), (z, z + high), inside))
        self.backs.append((a0, a1, z, z + high, deep, frame or self.frame))
        x, y = self.way
        turned = {(0, 1): 0, (0, -1): 180, (1, 0): -90, (-1, 0): 90}[(x, y)]
        place = (x * self.at, u, z, turned) if x else (u, y * self.at, z, turned)
        half = wide / 2

        def panes():
            step = (wide - border) / lights
            top = high - border - (high - 2 * border) * blind
            rows = [(border, high - border)]
            if rail:
                rows = [(border, high * rail - border / 2), (high * rail + border / 2, high - border)]
            made = []
            for low, tall in rows:
                if min(tall, top) - low < 0.05:
                    continue
                for k in range(lights):
                    left = border + step * k - half
                    made.append(block((left, left + step - border), (-deep - 0.02, -deep + 0.014), (low, min(tall, top)), self.pane))
            return made

        def rest():
            made = []
            if blind:
                foot = border + (high - 2 * border) * (1 - blind)
                count = max(1, round((high - foot) / 0.24))
                each = (high - 0.02 - foot) / count
                for k in range(count):
                    made.append(block((0.03 - half, half - 0.03), (-deep - 0.02, -deep + 0.03 + 0.012 * (k % 2)), (foot + each * k, foot + each * (k + 1)), '#b9bdbd'))
            if sill:
                made.append(block((-half - 0.04, half + 0.04), (-deep + 0.05, 0.06), (-0.04, 0.015), METAL))
            return made

        kind = (wide, high, lights, rail, blind, sill, deep, border)
        self.windows.put(part, kind, panes, place)
        if sill or blind:
            self.windows.put('sill', kind, rest, place)

    def let_into(self, body):
        """Cuts the openings out of a solid, the back of each in the colour of its frame."""
        if not self.tools:
            return body
        tool = bmesh.new()
        for one in self.tools:
            join(tool, one)
        cut(body, tool)
        x, y = self.way
        for a0, a1, z0, z1, deep, frame in self.backs:
            def back(p, a0=a0, a1=a1, z0=z0, z1=z1, deep=deep):
                out = p.x * x + p.y * y - self.at
                u = p.y if x else p.x
                return abs(out + deep) < 0.005 and a0 < u < a1 and z0 < p.z < z1
            paint(body, frame, back)
        self.tools, self.backs = [], []
        return body


