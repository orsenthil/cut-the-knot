---
game: Move four blue dots around a circle and watch the four straight sides they make; there is nothing to win or lose.
howToPlay: Drag a blue dot, or focus it and press the arrow keys (Shift for bigger steps). Tick the boxes to show more labels, then press Reset or New picture.
---

A circle and four lines that just touch it hide a simple sum: the two opposite sides of the four-sided figure can add up to the same total. This page follows Alexander Bogomolny's Java applet `Pitot`, whose archived cut-the-knot page of 28 September 2006 embedded `classes/Pitot.zip` at 550 by 450 pixels. The [live cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pitot.shtml) now embeds a GeoGebra material instead of the Java applet, so the rules, labels and drawing here come from the [archived page](https://web.archive.org/web/20060928064009id_/http://www.cut-the-knot.org/Curriculum/Geometry/Pitot.shtml) and the applet's bytecode. The article text itself is unchanged.

## Four equal pairs of lengths

From any corner outside a circle, the two [tangents](wiki:Tangent) to the circle have the same length. The applet prints that length twice: the letter `a` on both pieces meeting at corner `A`, and likewise `b`, `c` and `d` at the other corners. Tick &ldquo;segments&rdquo; to see them. The article's claim (1) is then

> `AB = a + b`
> `BC = b + c`
> `CD = c + d`
> `DA = d + a`

The logic test checked the equal pairs at 3,000 random positions and all four equations in 2,000 convex figures, with error below `1e-6` board units.

## The sum, and when it changes

Adding the first and third equations and comparing with the second and fourth gives the [Pitot theorem](wiki:Pitot_theorem) (2):

> `AB + CD = BC + DA`

The page also states the converse: a convex four-sided figure whose opposite sums match has an [incircle](wiki:Incircle_and_excircles). The test verified it on 1,000 randomly built tangent figures and on 500 broken ones: matching sums and a circle tangent to all four sides arrive together. The page itself notes that its proof of the converse has a flaw; the statement is true, as a different proof shows.

When the circle lies outside the figure, the page's equation (3) takes its place: `AB + BC = CD + DA`. The test checked this on 3,000 outside-circle figures, including the crossed ones. One correction matters: the page's remark that (3) holds &ldquo;for a self-intersecting quadrilateral as well&rdquo; is true for the exscriptible crossings it illustrates, not for every order of the four dots. With the starting angles here, Pitot's (2) holds while `B` travels from just past &pi; radians to `2&pi;`, and (3) holds all the way from `D` (1.2 radians) up to &pi;, including the part past `C` where a corner shoots far off the board. If `B` lies between `A` and `D`, the *other* pair of neighbouring sides matches instead (`AB + DA = BC + CD`), which the page does not mention. The status line names whichever equality the picture shows.

## Urquhart's overlap

Place the outside-circle figures `ABCD` and `AB'CD'` over the same two lines through `A`. The page says the two conditions `AB + BC = CD + DA` and `AB' + B'C = CD' + D'A` imply each other. That is *Urquhart's theorem*, called by its author &ldquo;the most elementary theorem of Euclidean geometry&rdquo; because it uses only straight lines and lengths. The test forced the first equality by bisection in 80 constructed overlays and found the second held every time (and vice versa). Bogomolny credits Pitot with the original statement (1725), Steiner with the converse and the exscriptible case (1846), and Urquhart with this overlap.

## Inside the drawing

The applet computes a circle through its first three blue points and then keeps that circle fixed: every drag glides its dot radially back onto it. At each dot it draws the line at right angles to the radius, then joins the crossings of neighbouring lines to make the figure. Its three checkboxes start with &ldquo;vertices&rdquo; on and the other two off; this port keeps that order. A second transcription of the applet's circumcentre, tangents and four crossings was compared with the core over a 449-step sweep and 3,000 random positions. The only deliberate changes are a fixed opening angle for `B` (the applet picked one at random from 0 to 4.5 radians), a &ldquo;New picture&rdquo; button that restores that random choice, and a Reset button the Java panel did not have.

:::tip
Try ticking &ldquo;segments&rdquo; and dragging a blue dot until a corner runs far off the screen: each pair of equal letters still matches. Then press New picture a few times and see which of the two sums the status line reports.
:::
