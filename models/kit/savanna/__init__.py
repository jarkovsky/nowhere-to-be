"""How the savanna's beasts are made: each modelled as one skin over all of it, that bends where the animal does.

A beast is built from the tubes and eggs of forms.py, melted into each other (sculpt.py): the thigh runs into the
flank and the trunk into the face with no line between them. Every corner of the skin then says which joint it moves
with (`_JOINT`, see skin.py), so the shoulder of a walking elephant stretches and nothing slides in and out of
anything else. `finish` in beast.py makes the far shape, shades it and writes the file."""
