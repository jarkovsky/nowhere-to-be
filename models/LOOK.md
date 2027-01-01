# How a model is judged

By eye, beside a photograph of the real thing and beside the best models already in the game
(`farmhouse`, `cabin`, `offroader`, `excavator`), from where the driver's camera sees it. The tests
come after: they hold a model to its contract and its budget, and say nothing of how it looks.

A model fails when anyone can tell at a glance that it was put together from boxes. This page is
the order of work that keeps that from happening, and the list a reviewer goes down.

## 1. Trace one real thing

- **One** real building, machine, boat or animal, not a type of thing. A named mountain hut, a
  particular lookout tower, one breed of cow. Where the game already names the real thing (a hut,
  a peak, a church), that is the one.
- Find photographs of its front, its side and a three-quarter view. Write where they are from at
  the head of the script, and the proportions you took from them **as numbers**: length to height,
  where the eaves sit, how many windows and how far apart, the pitch of the roof.
- Give it its real size, in metres. A door is 2 m, a storey 2.8 to 3.2 m, a person 1.75 m.
- Name no maker or brand, in the script or anywhere else.

## 2. Plain shape first

Build the whole outline in one plain colour and compare it with the photograph **from the same
angle** before adding a single window. Wrong proportions are not saved by detail or by the right
colours. Go on only when the two outlines agree.

## 3. What tells a model from boxes

Go down this list for every model. Each line is something a typed shape lacks.

- **Depth at every opening.** A window is a frame set into the wall, with a reveal, a sill, bars
  and glass behind them. A door has a frame, a threshold and a step. Nothing is a flat patch of
  another colour laid on a wall.
- **Thickness at every edge.** A roof has eaves that overhang, with a thickness, boards along its
  verges and a capping on its ridge. A wall stands on a plinth and stops under the roof, not at it.
- **Courses, boards and logs** where the real thing has them and the camera will come within
  twenty metres: tiles or shingles in rows, planks with a groove between, logs that cross at the
  corners, stones in a plinth. Cut into the shape, not painted on.
- **The small things that make it lived in**: gutters and downpipes, a chimney with a cap, a lamp
  by the door, shutters, a bench, a stack of firewood, a sign board without lettering.
- **Soft where it is worn, crisp where it is cut.** Bevel what is cast, rolled, weathered or
  handled; keep the edges of sawn timber, sheet metal and glass sharp.
- **Shade baked into every corner**, with the ground under it: under the eaves, in the reveals,
  where a wall meets the ground. Then a gentle gradient: darker low on a wall, lighter up a roof.
- **Few clear colours.** Take them from the photograph and from what stands near by in the game.
  Two faces of different colours never share a plane.
- **Nothing paper-thin, nothing floating, nothing seen through from behind.**

## 4. At the size it is seen

- From 10 to 40 m, from a camera three metres up: the last two tiles of
  `npm run sheet -- place <id>` are drawn from there, and `npm run sheet -- model <name>` shows the
  model alone from five sides. Detail that vanishes at that size was triangles spent for
  nothing; an outline that reads as a box at that size needs a stronger shape, not more detail.
- Its far shape has the same outline and the same colours, so nothing is seen to change. For a
  building that is measured: the game draws the far shape only from where its worst difference
  from the near shape is too small to see, so a rough one leaves its place drawn in full from far
  off. It keeps the footing below the ground and whatever stands beside the building in the same
  model; every wall, roof, plinth, door and shutter in its own colour and shade; and a node
  `far.<name>` for each node the game paints. It has no glass: the game sets the near shape's
  panes on its walls, so the same windows are there by day and lit at night.
  `npm run sheet -- model <name>` says how far apart the two are and where, and its sixth tile is
  the far shape as the game draws it (README, "The far shape of a building").
- At night, where it has windows: some of them lit. A pane says so by its colour alone (`PANES` in
  `models/kit/house`), and the sheet's third row shows which light up.

## 5. In the game

- Stand it where the typed one stood, on the ground, with nothing buried and no gap under it on a
  slope. Delete the typed shape and whatever only it used.
- What a car can touch still stops a car, along the model's true outline.
- `npm run check` for the place, `npm test`, and the look again in the browser, by day and at dusk.

## What a reviewer asks

1. Which real thing is this, and where are the photographs?
2. Does the plain outline match from the photograph's angle?
3. Does every line of section 3 hold?
4. Beside a typed thing and beside `farmhouse`, which one does it look like?
5. Is the typed shape it replaced gone?
