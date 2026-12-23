---
game: Lines through a point outside a circle make a shape like a butterfly, and the two wing tips land on the straight line.
howToPlay: Tick Show draggable points, then drag M, A, C, O, P or the grey line with a mouse or finger, or focus a point and use the arrow keys. Press Check the claim to see whether both tips are equally far from M.
---

The applet's own page says only that this is a variant of the Butterfly problem. The article it links to states the general claim, and this page tests it on hundreds of drawings. The surprise is that the point in the middle does not have to lie inside the circle.

## A butterfly outside the circle

In the usual [Butterfly theorem](wiki:Butterfly_theorem), M is the midpoint of a chord inside a circle. Here M starts outside: the circle has centre O and radius r, and M is 7r/5 below O. Two lines through M cut the circle at A, B and C, D. The grey line crosses AD at Y and CB at X. Starting with that grey line through M and at right angles to OM, the two tips satisfy `MX = MY`, and also `OX = OY`. The logic test checks this on 400 drawings with M both inside and outside the circle; the largest difference it found was smaller than 0.0000001.

## Why the tips stay level

Each line through M gives a [power of a point](wiki:Power_of_a_point) product: `MA &times; MB = MC &times; MD = OM&sup2; &minus; r&sup2;` (in signed lengths, negative when M is inside). Inscribed angles make the triangles at M similar, so `MX&sup2;/MY&sup2;` equals the ratio of the two products, which is 1. Hence `MX = MY`. The test checks the products and the equal distances on every drawing, not just the sample shown.

## The complete quadrangle

The linked article states a wider form: for a [complete quadrangle](wiki:Complete_quadrangle) on a circle, if a line cuts two opposite sides at equal distances from the centre, it cuts the other pair at equal distances too. When the two secants meet on the grey line, those first two crossings are the same point, so the condition is automatic. The test also builds 200 quadrangles whose secants do *not* meet on the line, some with a tilted line, and checks that equal distances on AB and CD still force equal distances on AD and CB.

## What breaks it

The equality is an [invariant](wiki:Invariant_(mathematics)) only while the grey line is at right angles to OM and passes through M. Drag M sideways or slide the grey line and MX stops matching MY; the test checks that too. The original starts A and C at random angles; this port uses a fixed seed so a screenshot can be reproduced. AWT's XOR paint mode has no SVG equivalent, so the checkbox here imitates it with a difference blend. No page of the applet gives a number to check, so the figures in the first section come from the linked article and this port's own tests.

:::tip
Try this: move M across to the other side of the circle, then slide the grey line back through M. Press Check the claim each time.
:::
