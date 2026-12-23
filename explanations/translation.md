---
game: Slide a shape along an arrow and see copies of it appear, each one moved the same way. There is nothing to win or lose.
howToPlay: Drag a shape, an arrow, or one of their dots (or focus a dot and use the arrow keys). Press Add for a new shape, or change how many arrows there are.
---

A translation slides a whole figure in one direction by one distance. Nothing turns, nothing stretches, and nothing stays where it was. Yet the whole idea fits in one line: every point `P` goes to `P' = P + V`.

## A translation is adding a vector

Given a vector `V`, the [translation](wiki:Translation_(geometry)) `T<sub>V</sub>` sends `P` to the point `P'` with `PP' = V`. To move a polygon it is enough to move its corners, which is exactly what this page does: new corner = old corner + (head &minus; tail). The page's claims all follow, and the logic test confirmed each of them on thousands of random shapes and vectors, and exactly on a grid of whole-number cases:

> `PP' = QQ'` for any two points `P`, `Q` of the shape, so one pair `P/P'` fixes the whole translation.
> `T<sub>V</sub> T<sub>&minus;V</sub> = I`, the identity.
> A nonzero `V` has no fixed point; the zero vector fixes everything.

## What a translation keeps

It is an [isometry](wiki:Isometry): all distances are kept, so all angles are kept too. It keeps the orientation (a polygon traversed clockwise has an image traversed clockwise; the signed area is unchanged). A line and its image are parallel, and a line parallel to `V` is carried onto itself, though each of its points moves along it. The test confirmed all of these.

## Chains of translations

Raise the number of arrows above 1. Like the applet, this page moves the shape along arrow 1, then moves *that copy* along arrow 2, and so on, so the `k`-th copy is the shape plus `V<sub>1</sub> + &hellip; + V<sub>k</sub>` (the dotted lines trace one corner). That is the page's rule `T<sub>V</sub> T<sub>U</sub> = T<sub>V+U</sub>`: a chain of translations is again a translation, by the sum. Because adding vectors does not depend on the order, `T<sub>U</sub> T<sub>V</sub> = T<sub>V</sub> T<sub>U</sub>`: any two translations [commute](wiki:Commutative_property). The test tried every order of up to five vectors and the last copy always landed on the same spot (the copies in between differ).

One small difference from the page&rsquo;s wording: the page says vectors rotate near their endpoints and slide near their middle. Here the dots at the ends are also handles of their own, and turning an arrow near an end keeps its length.

:::tip
Set two arrows and slide arrow 1 by its middle. The arrow moves across the board but the copies do not, because only an arrow&rsquo;s length and direction matter, never where it sits.
:::
