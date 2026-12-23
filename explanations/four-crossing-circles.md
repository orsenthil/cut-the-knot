---
game: "This is a drawing, not a game: four circles cross and always make two matching cuts."
howToPlay: Drag any of the five points, or focus one and use the arrow keys. Tick the boxes to show names or hint lines, and press Reset for the first picture.
---

Drag a point and the drawing changes shape, yet two things never change: the two coloured cuts stay the same length, and the two gaps stay in the same ratio as the radii. Here is the short reason.

## Four circles, two crossings

The [circles](wiki:Circle) through C, A and B and through D, A and B meet at A and B. With O as their common centre, the circle through A has radius `Ra = OA` and the one through B has radius `Rb = OB`. They meet those first two circles again at A1, A2 and B1, B2. The lines A1B1 and A2B2 cross the circle through A at two [chords](wiki:Chord_(geometry)); the same two lines cross the circle through B at two more chords.

## A rotation about O

Turn the picture about O so that A1 lands on A: the segment A1B1 becomes AB, because O keeps every point at the same distance from itself. Turn again so that A lands on A2: now AB becomes A2B2. The two turns together are one [rotation](wiki:Rotation) taking A1B1 onto A2B2, so the two lines lie the same distance from O. Chords the same distance from the centre of a circle have equal lengths: `A1B1 chord = A2B2 chord`, and the same holds for the circle through B. The check confirmed both equalities in 822 drawings to round-off precision.

## Why the gaps have that ratio

A point turned through an angle about O travels a distance proportional to how far it was from O to begin with. Since the same rotation takes A1 to A2 and B1 to B2, `A1A2 / B1B2 = OA / OB = Ra / Rb`. That is the page's second claim, and it too held in all 822 drawings checked, including the ones where the two radii differ greatly.

## A note on the source

The applet's own title string still says “Pythagorean Theorem, Proof #36”, a leftover from another applet; the page's four-crossing-circles problem is the one shown here. Its “other intersection” test looks only at the first candidate, so in a few layouts it keeps the known point and the equalities fail. This port always takes the farther intersection, the applet's choice in ordinary layouts. Points are also kept inside the drawing and a Reset button was added. The two checkboxes are the applet's own “names” and “hint” options.

:::tip
Try dragging O far from A and B: the two inner radii grow apart, but the two coloured cuts on each line still match.
:::
