---
game: Three triangles share a corner. Drag the four dots and the triangle through three midpoints keeps copying their shape; there is nothing to win or lose.
howToPlay: Drag a round point, or focus it and press the arrow keys. Move the slider to slide the blue triangle from the centre out to the parallelograms, and tick the box to show them.
---

This is the **Asymmetric Propeller**, drawn by Bogomolny's Java applet *Propeller* on the page [Asymmetric Propeller and Napoleon's Theorem](https://www.cut-the-knot.org/Curriculum/Geometry/AsymmetricPropeller0.shtml). The live page still embeds the applet in an old `&lt;APPLET&gt;` tag that no current browser can run, so the page's text is quoted from the live page itself. Drag the points and the picture keeps a hidden shape.

## Three similar triangles at one corner

The centre `O` is fixed; `P0`, `P1`, `P2` and `L` are free. The triangle `O P0 L` is the template. The applet copies it twice about O: `O P1 P1'` is similar to it, and so is `O P2 P2'`. So three [similar](wiki:Similarity_(geometry)) triangles share O, and at O they show the template's three different angles, one each &mdash; that is what the page means by &ldquo;all three non corresponding angles meet&rdquo;. Written with O at the origin, the three angles add to &pi; because the three complex ratios around O multiply to exactly &minus;1. The logic test checks that sum is &pi; on all 23,328 drawable positions of its grid.

## Why the midpoints make a fourth similar triangle

The page's claim: &ldquo;the midpoints of segments that join not paired free vertices of the three triangles form a fourth triangle similar to the given three.&rdquo; Here is the proof for this applet. Put O at 0 and write `p`, `l`, `q1`, `q2` for `P0`, `L`, `P1`, `P2` as [complex numbers](wiki:Complex_number). The two copies are

> `P1' = q1 &middot; p/(p &minus; l),&nbsp;&nbsp; P2' = q2 &middot; (l &minus; p)/l,`

so the midpoints are `M0 = (l + q1)/2`, `M1 = (P1' + q2)/2` and `M2 = (P2' + p)/2`. A short calculation gives

> `M2 &minus; M1 = &minus;(p/l)(M1 &minus; M0),&nbsp;&nbsp; M0 &minus; M2 = ((l &minus; p)/p)(M2 &minus; M1).`

Each side of the midpoint triangle is the one before it multiplied by a fixed complex number, so its shape does not depend on `q1` or `q2` at all; its side ratios are `|l| : |p| : |l &minus; p|`, exactly the template's. The test compares shape signatures on 17,496 non-degenerate positions. The general statement for any three such triangles is older and more famous (Bankoff, Erdős and Klamkin, 1973); the page notes it is equivalent to the Fundamental Theorem of 3-Bar Motion, which this port does not test.

## The slider and the parallelograms

The fourth corner of the [parallelogram](wiki:Parallelogram) on `O`, `A`, `B` is `Q = A + B &minus; O`, the reflection of O in the midpoint of AB. The slider puts the blue point at `O + &lambda;(Q &minus; O)`: at &lambda; = 0 it collapses to O, at &lambda; = 1/2 (the default) it is exactly the midpoint, and at &lambda; = 1 it is the parallelogram corner Q. The blue triangle is therefore always a scaled copy of the midpoint triangle, and sliding never changes its shape. The amber lines are the three parallelograms; the applet's checkbox shows them.

## What the applet does, and what this page changes

The applet's own parameter info suggests a 400 &times; 250 canvas, but its page embeds it at 500 &times; 400, which is the board used here. Its `init` computes both coordinates from `Center.x`, so the picture sits 50 pixels low on that canvas; this port centres it. Its scrollbar has maximum 210 with 10 visible, so the thumb runs 0..200 and &lambda; = value/200 runs 0..1, default 0.5. The applet lets a point be dragged anywhere (its `PointIsEligible` check is never called); this port keeps the handles on the board. Its acos can return NaN for exactly collinear points, which would blank a triangle; the port clamps the cosine instead.

:::tip
Drag P1 until the triangles are almost flat, then sweep the slider from 0 to 1: the blue triangle is squeezed but never changes shape.
:::
