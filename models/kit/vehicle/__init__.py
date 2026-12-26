"""The vehicle kit: a body as a few solid panels, each drawn from the side, cut, then bent; what
is fitted to it; wheels; and the way from there to a model file.

A vehicle's script describes it in a `build(m)` function and hands that to `make` (see
README.md in this folder, and ../../offroader.py for a whole script):

    from kit.vehicle import *

`build` is run twice, for the model and for its far shape (`m.far`), which the kit's parts make
plainer by themselves.
"""
import os
import time

from ..export import export
from ..scene import start
from . import body as _body
from . import fittings as _fittings
from . import solids as _solids
from . import wheel as _wheel
from .body import *  # noqa: F401,F403
from .fittings import *  # noqa: F401,F403
from .model import Model, write
from .solids import *  # noqa: F401,F403
from .solids import PALETTE, turn
from .wheel import *  # noqa: F401,F403
from .wheel import facing_left, wheel

__all__ = sorted({*_body.__all__, *_fittings.__all__, *_solids.__all__, *_wheel.__all__, 'fit_spare', 'fit_wheels', 'make'})


def fit_wheels(m, axles, x, radius, width, rim, tyre_like=None, rim_like=None):
    """Stands the wheels: `axles` are (letter, y) from the front ('f', 'm', 'r'), `x` is how
    far out their middles are. The wheels of each side share one mesh."""
    for index, (letter, y) in enumerate(axles):
        for side, sign in (('r', 1), ('l', -1)):
            name = 'wheel.%s%s' % (letter, side)
            at = (sign * x, y, radius)
            if index and not m.far:
                m.stand(name, None, at, like='wheel.%s%s' % (axles[0][0], side))
                continue
            solid = wheel(radius, width, rim, tyre_like, rim_like, plain=m.far)
            m.stand(name, facing_left(solid) if sign < 0 else solid, at)


def fit_spare(m, at, radius, width, rim, tyre_like=None, rim_like=None):
    """Hangs a spare wheel on the back, its face to the rear and its middle `at`."""
    solid = wheel(radius, width, rim, tyre_like, rim_like, plain=m.far)
    m.stand('wheel.spare', turn(solid, 'Z', -90), at)


def make(kind, build, source, paintable=True):
    """Builds a vehicle and writes its model file beside its script (or where the command line
    says). `kind` is 'garage' for a vehicle the player drives, 'livery' for one of those with
    words painted on it and 'traffic' for one only ever seen on the roads (see ../../README.md
    for what each may take); `build(m)` describes the vehicle; `source` is the script's own
    `__file__`. A vehicle in a livery of its own is not `paintable`: it has no painted part."""
    started = time.time()
    start()
    PALETTE.clear()
    whole = Model(paintable=paintable)
    build(whole)
    far = Model(far=True, paintable=paintable)
    build(far)
    nodes = write(whole, far)
    path = export(kind, source)
    count = {True: 0, False: 0}
    for name, node in nodes.items():
        count[name == 'far' or name.startswith('far.')] += len(node.data.polygons)
    print('BUILT %s: %d triangles, far %d, %d open edges, in %.1f s' % (
        os.path.splitext(os.path.basename(path))[0], count[False], count[True], whole.open + far.open,
        time.time() - started))
    return path
