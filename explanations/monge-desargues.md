---
game: Move three circles and watch the three places where their outer tangents meet; there is nothing to win or lose.
howToPlay: Drag a circle, its centre, or one of its dots, or focus a dot and press the arrow keys. Press Names, Line or Hint to show more, and Reset to start over.
---

The page still embeds the Java applet this port follows, so the original claim and the applet can be checked against each other directly. Move the circles and see whether the three yellow spots ever leave their straight line.

## The claim, and the other Monge page

The cut-the-knot page states [Monge's theorem](wiki:Monge%27s_theorem) exactly like this: *"given three circles of distinct radii situated entirely in each other's exterior, then the three points of intersection of the pairs of external common tangents are collinear"*. It adds that the result is valid for intersecting circles and has a sensible reading when radii are equal. The sibling *Monge from Desargues* page proves the same theorem through angle bisectors meeting at a triangle's incenter; this page instead uses pairwise [homotheties](wiki:Homothety) and two triangles. The applet here is that second proof.

## Where X, Y and Z come from

For two circles of radii `r<sub>i</sub>` and `r<sub>j</sub>` with centres `O<sub>i</sub>`, `O<sub>j</sub>`, their two outer [tangents](wiki:Tangent) meet at the external homothety centre

> `X<sub>ij</sub> = (r<sub>i</sub> O<sub>j</sub> − r<sub>j</sub> O<sub>i</sub>) / (r<sub>i</sub> − r<sub>j</sub>)`

That point divides the line of centres in the ratio `r<sub>i</sub> : r<sub>j</sub>`. It is the same point the applet finds by intersecting the two tangents it constructs: the code dilates the larger circle down by `r<sub>i</sub> − r<sub>j</sub>`, draws tangents from the smaller centre, and scales them back up. When the radii are equal, the tangents are parallel and the centre is at infinity; the applet's intersection then reports NaN, and the other two centres lie on a line parallel to the equal pair's line of centres.

## The Desargues picture

Press *Hint* to see triangles `A1 A2 A3` and `B1 B2 B3`. The applet keeps the three `A<sub>i</sub>` points at one angle around their circles and the three `B<sub>i</sub>` points at another, so the joining segments `A<sub>i</sub>B<sub>i</sub>` are always parallel: the triangles are perspective from a point at infinity. Their corresponding sides meet at the homothety centres. By [Desargues' theorem](wiki:Desargues%27_theorem) those three meetings are [collinear](wiki:Collinearity), which is Monge's conclusion. One deliberate difference from the page's written proof: dragging a single boundary point changes that circle's radius, so the two triangles may no longer be congruent; they still have the parallel joining segments that Desargues needs.

## What the checks found

The logic test checked 3,000 random configurations with distinct radii and 600 with an equal pair, including overlapping circles: the maximum distance of the third centre from the line through the other two stayed below `1e-7` board units, so the page's claim holds. It also re-derived the tangents, the selected tangent of each pair, the three centres and every drag fix-up from the bytecode a second time; all agreed. The only exceptional behaviour worth knowing is the equal-radius case above and the degenerate drop of a point onto its own centre, which this port refuses because its angle is undefined in the Java applet too.

:::tip
Press Hint and Line, then drag one circle's rim: the two triangles change size while the green line through X, Y and Z stays straight.
:::
