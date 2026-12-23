---
game: This wireframe cube can look like two different cubes, one facing you and one facing away.
howToPlay: Press 0 or 2 to shade one face and make it flip, or 1 for the plain picture. Drag the small dot or use the arrow keys to visit the corners.
---

Stare at the wireframe long enough and it seems to turn inside out. Bogomolny's applet gives three buttons: 0, 1 and 2. Here is what the drawing really contains, and why two answers can fit the same lines.

## One drawing, two readings

The original page says: *“When you stare at the wire frame model of a cube for a while, the cube seems to flip its orientation between two possible interpretations of the picture.”* That is exactly what the two shaded modes do: mode 0 lights up the upper square, mode 2 lights up the lower one, while every line stays where it was. This is the classic [Necker cube](wiki:Necker_cube), an [optical illusion](wiki:Optical_illusion) published in 1832 by the Swiss crystallographer Louis Albert Necker. The live cut-the-knot page still carries the Java `&lt;applet&gt;` tag, but no ordinary browser runs Java now, so the rules and paint order here were read from the archived `Necker.zip` bytecode; Wikipedia confirms the 1832 attribution.

## Why a flat picture cannot decide

The applet uses an [orthographic projection](wiki:Orthographic_projection): there is no shrinking with distance. Its own formulas are `a = round((min(w,h) &minus; 40)/(1 + &radic;2/2))` and `b = round((min(w,h) &minus; 40)/((1 + &radic;2/2)&radic;2))/2`. The back square is just the front square moved down by `a`, so every matching pair of edges has exactly the same length — checked over 7,744 canvas sizes. Without the perspective clues of a [perspective drawing](wiki:Perspective_(geometry)), the eye has no way to tell which square is nearer, and the brain takes turns guessing.

## The cube hiding in the lines

Nothing in the picture is impossible. The eight numbered corners and twelve edges form an ordinary [cube](wiki:Cube): three edges meet at every corner, the lines split into two four-edge squares joined in pairs, and the whole thing is a bipartite [graph](wiki:Graph_theory). The logic test walks that graph and checks all six four-sided faces. Only the *reading* is ambiguous; the geometry is perfectly consistent.

## What the three buttons change

Mode 1 draws all twelve edges in black with no filled faces — the plain wireframe. Mode 0 fills the upper square and the two side walls, and makes three edges gray; mode 2 fills the lower square and the same side walls, with a different three edges gray. Those gray edges are the [depth cues](wiki:Depth_perception) that tip your eye towards one reading. The test confirms each mode paints every edge exactly once and that no fourth mode exists. One deliberate deviation from the old applet: the radio buttons were labelled 0, 1, 2 with no explanation, so here they keep those digits but say what each one does in their accessible labels.

:::tip
Try pressing 0, 1, 2 in quick succession, or put the dot on a corner and step around with the arrow keys: the dot stays on the same corner in both readings.
:::
