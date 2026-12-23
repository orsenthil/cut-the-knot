---
game: "This is a picture, not a game: drag a corner and the shape stays a slanted box with two pairs of matching sides."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Tick “Cut and paste” to see the rectangle made by the two blue pieces.
---

Drag a corner: the slanted box changes shape, but the two blue pieces are always the same size. Move one across and the box turns into an ordinary rectangle, so its space is easy to count.

## The area rule

A rectangle's [area](wiki:Area) is its two sides multiplied. A [parallelogram](wiki:Parallelogram) is a rectangle that has been slid sideways: its area is one side times the distance straight across to the parallel side opposite it. Here the bottom side BC is the base and the dotted line from A down to F is that distance, the `height`. The page states exactly this: `Area = base &times; height`, and the logic test confirms it for more than three thousand shapes.

## Cut and paste

Let F be the foot of the perpendicular from A to the line through BC, and G the foot from D. The two blue right triangles ABF and DCG are [congruent](wiki:Congruence_(geometry)): each has the same height and the same slant, so `Area(ABF) = Area(DCG)`. Cut ABF off the left end and put it on the right end, and the parallelogram becomes the green [rectangle](wiki:Rectangle) AFGD. The page writes this as `Area(ABCD) = Area(ABF) + Area(AFCD) = Area(DCG) + Area(AFCD) = Area(AFGD)`. Since AFGD is `FG &times; height` and FG is the same length as BC, the two areas are equal. Tick the box to see that rectangle.

## When a foot falls outside

Drag the top far to one side and the foot F leaves the bottom segment: the page calls this Figure 2. The blue triangles now overlap, so the simple addition above does not work as written. The page gives three fixes: subtract the small pink triangle (`Area = Area(AKD) + Area(ABF) - Area(CFK)`), count overlapping pieces with a negative sign, or use the [trapezoid](wiki:Trapezoid) under both top corners and remove one blue triangle: `Area = Area(BGDA) - Area(DCG)`. The logic test checks all three equalities, for Figure 1 and Figure 2 alike. (The article's letters put the base on AB; this drawing puts it on BC, with F and G still the two feet, so the same equalities appear with the letters shifted one place.)

## Half the parallelogram

The two diagonals cross at the middle of the box. Each [triangle](wiki:Triangle) cut by a diagonal is exactly half the parallelogram, so the page's corollary follows at once: `Area of triangle = base &times; height / 2`. Watch the status line as you drag: the two halves stay equal.

:::tip
Try this: press New shape several times, then drag the top-left corner past the bottom-right one. The pink overlap appears, yet the number in the status line still matches base times height.
:::
