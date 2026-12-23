---
game: Paint parts of one, two or three coloured circles, and see how the painted sides combine.
howToPlay: Drag a centre dot to move a circle and a rim dot to resize it, or focus a dot and use the arrow keys. Choose On, Off or neutral for each colour.
---

Three overlapping circles slice the board into regions. At every point, the only questions are: is this point inside the red circle? Inside the green one? Inside the blue one? The colours at that point are decided by the answers, together with what each circle is set to.

## Inside, outside, and not caring

Setting a circle to **On** asks for its interior. Setting it to **Off** asks for its [complement](wiki:Complement_(set_theory)): everything on the board outside the circle. Setting it to neutral asks for neither &mdash; the circle still draws its outline, but it sets no condition and paints nothing itself. Neutral is a third choice beside On and Off, not a weak version of either.

## AND narrows, OR adds up

With **AND**, a point is painted only where every On/Off choice holds at once: inside every On circle and outside every Off circle. That surviving region is the [intersection](wiki:Intersection_(set_theory)) of the chosen interiors and exteriors, and it is painted in each non-neutral colour &mdash; so where red and green are both On, the overlap lens gets both washes and the parts of either disc on their own stay bare. With **OR**, each circle paints its own side independently, in its own colour, and where the painted sides overlap the colours layer on top of each other. The combined painted area then behaves like a [union](wiki:Union_(set_theory)).

So a circle set to On paints its whole interior only when there is one circle, or when circles are combined with OR. In AND mode the interior is cut down by the other choices. The same applies to Off: its whole exterior is painted only in OR mode, while in AND mode the exterior is cut by the other choices too.

## How many regions can the circles make?

Each point has an inside/outside answer for every circle, so with `n` circles there are at most `2<sup>n</sup>` different patterns: at most 2 with one circle, 4 with two, and 8 with three. That maximum is reached only when every pattern actually occurs somewhere on the board, as it does for the usual overlapping arrangement behind a [Venn diagram](wiki:Venn_diagram). Move the circles apart and the inside-both pattern disappears; put one circle inside another and the pattern inside the small one but outside the big one disappears. Dragging a circle can create regions and destroy them, even though the outlines are always there.

## Neutral is not Off

Off is an active demand &mdash; be outside me &mdash; and in OR mode it paints the whole exterior in its colour. Neutral makes no demand at all: in AND mode other colours can paint across its interior or its exterior, because it never narrowed the region, and in OR mode it simply adds no paint of its own. Trying the two settings side by side is the quickest way to feel the difference.

:::tip
Try this: with RG and AND, set both circles On and look at the lens where they overlap. Then switch to OR and watch the rest of both discs fill in. Finally set Green to neutral in AND mode: the red paint now covers its whole disc again.
:::
