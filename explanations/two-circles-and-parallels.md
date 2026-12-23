---
game: "This is a picture, not a game: two circles through points on a triangle's side meet two more straight lines again, and the new points always line up with the top corner."
howToPlay: Drag the points A, B, C, P and Q, or focus one and use the arrow keys. Tick Hint to see the extra circle and the matching angles.
---

This is problem 3 from the 2005 USAMO, presented by Bogomolny as a &ldquo;Mathematical Droodle&rdquo;: a picture that suggests a theorem. Drag P and Q along AB and watch the two dashed facts stay true: the line through A&prime; and B&prime; passes through C, and all of P, Q, A&prime;, B&prime; lie on a single circle.

## The construction, and which intersection is A&prime;

Draw the [circumcircle](wiki:Circumcircle) of APC and the circumcircle of BPC. Through Q draw a line [parallel](wiki:Parallel_(geometry)) to AC; it meets the second circle again at A&prime;. Through Q draw a line parallel to BC; it meets the first circle again at B&prime;. When the parallel meets a circle twice there is a choice to make, and the rule is: if Q is inside the circle, take the meeting point on the same side of AB as C; if Q is outside, take the farther of the two meeting points from Q. That second rule is not decoration &mdash; see the last section.

## Two surprises at once

Quadrilateral PQA&prime;B&prime; is [cyclic](wiki:Cyclic_quadrilateral), and that A&prime;, C and B&prime; are [collinear](wiki:Collinearity): A&prime; is on the B-circle, B&prime; is on the A-circle, and both parallels are exact. Tick &ldquo;Hint&rdquo; to see that fourth circle.

## Why the angles force it

Follow the proof, which works with [inscribed angles](wiki:Inscribed_angle). Let B&Prime;&Prime; be the second meeting of the line CA&prime; with the circumcircle of APC. The angles `&ang;CAP` and `&ang;CB&Prime;&Prime;P` subtend the same chord CP in that circle, so they are equal. Because QA&prime; is parallel to AC, `&ang;CAP` also equals `&ang;A&prime;QB`; hence `&ang;CB&Prime;&Prime;P = &ang;A&prime;QB`, the angles at Q and B&Prime;&Prime; in quadrilateral PQA&prime;B&Prime;&Prime; add to 180&deg;, and that quadrilateral is cyclic. So `(1) &ang;PQB&Prime;&Prime; = &ang;PA&prime;B&Prime;&Prime;`. In the other circle, CPBA&prime;, the angles `&ang;PA&prime;C` and `&ang;PBC` subtend CP, and A&prime;, B&Prime;&Prime;, C are on one line, so `(2) &ang;PA&prime;B&Prime;&Prime; = &ang;PBC = &ang;B`. From (1) and (2), `&ang;PQB&Prime;&Prime; = &ang;B`, which says QB&Prime;&Prime; is parallel to BC. So B&Prime;&Prime; lies where B&prime; was defined to lie: B&Prime;&Prime;&nbsp;=&nbsp;B&prime;, and both conclusions follow at once. The hint&rsquo;s coloured arcs mark the same story in three families: angles equal to `&ang;B`, to `&ang;A`, and to `&ang;C`.

## Two choices that matter

First, &ldquo;on the same side of AB as C&rdquo; does not always pick a unique point. In the opening drawing Q is outside the circle of APC, and *both* intersections of the parallel to BC with that circle lie on C&rsquo;s side of AB &mdash; but only the farther one, B&prime;, makes A&prime;, C, B&prime; collinear. The nearer same-side point breaks the collinearity, while the farther point works. Second, P lies on the side AB and Q on the segment AB, and the proof assumes that order. Off the segment the construction genuinely can fail. So P and Q stay on the segment AB; A and B still carry them at the same fraction of AB.

:::tip
Try this: tick &ldquo;Hint&rdquo;, then drag Q past P so their order swaps, and drag C below AB. The dashed line still threads through C, and the four points still share a circle.
:::
