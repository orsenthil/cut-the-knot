---
game: Move an arrow and a polygon to watch its twin slide along the arrow and flip over; there is nothing to win or lose.
howToPlay: Drag the arrow ends or a polygon corner, or focus one and press the arrow keys. Change the options, press Add polygon, and use the Glide and Polygon buttons to choose what to move.
---

The applet makes a copy of a polygon with one move that has two parts: a slide and a flip. The surprise is that the order of those parts makes no difference, and that the copy is the same size and shape as the original.

## One arrow, one flip

The arrow runs from B (the tail) to A (the head). The slide vector is `v = A − B`; the mirror is the line through A and B. The Java applet's `GetVector()` subtracts End from Start, so the arrow itself points in the direction of the slide. For each corner `p`, the new corner is

> `p′ = reflect in line AB of (p + v)`

The page calls this composite move a [glide reflection](wiki:Glide_reflection). The logic test compared this with the applet's own rotate-by-twice-the-angle [reflection](wiki:Reflection_(mathematics)) on 1,200 random arrows and polygons: the largest disagreement was under `10<sup>−7</sup>` board units.

## Either order works

Because the slide is along the mirror line, reflecting first and then sliding gives the same point: `reflect(p + v) = reflect(p) + v`. The page makes this claim, and the test checked it on all 1,200 configurations; the two answers agreed to about `10<sup>−13</sup>`. Tick *Show intermediate* to see the slide-only copy that the applet draws between the two steps.

## What stays, and what turns over

A glide reflection is an [isometry](wiki:Isometry): every distance and every angle is unchanged, and a pair of parallel segments is sent to another parallel pair. It does change [orientation](wiki:Orientation_(geometry)): a clockwise walk around the polygon becomes counterclockwise. The test checked all four statements on the same 1,200 shapes.

With a nonzero slide no point stays where it was: every point moves by at least the length of `v`. The page adds "save the axis of reflection itself"; more precisely, the axis is carried to itself as a whole but its points slide along it, so it is not fixed point by point. Only when the slide is zero does the move become an ordinary reflection, whose axis is fixed pointwise. The Java routine divides by zero if A and B are dragged exactly together, so this port keeps the two ends at least 12 units apart instead of drawing a broken copy.

## One of four rigid motions

The page lists exactly four distance-preserving motions of the plane: [translation](wiki:Translation_(geometry)), reflection, rotation and glide reflection. Each arrow is one glide reflection; with several arrows the applet applies them in turn, each one acting on the previous copy. Three small presentation changes here: the Java applet opens with one arrow and no polygon (we open with one pentagon so there is something to copy), its random arrow and polygon positions are replaced by a fixed seed so a picture can be reproduced, and its Arrow choice opens on "Line segment" even though the arrows are drawn with the "Full body" kind until something is selected (we open with Full body shown in the menu so the menu matches the picture).

:::tip
Try setting the number of glides to 20 and the sides to 20, then drag one arrow head a long way: watch the chain of copies stretch out. Turn off the drag controls and see that the copies still follow the arrow.
:::
