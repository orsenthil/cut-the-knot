---
game: "A picture to explore: a triangle with three equal sides sits on side CD, so what happens to the triangle on side AB?"
howToPlay: Drag S round the circle, or slide C or D along its line (arrow keys work too). Tick the boxes to see names, marks or a hint.
---

A [quadrilateral](wiki:Quadrilateral) ABCD is called *equilic* when two opposite sides, here AD and BC, are equal and lean at 60&deg; to each other. Draw an [equilateral triangle](wiki:Equilateral_triangle) CDQ on the side CD, away from AB. A statement due to Jack Garfunkel, which the original page takes from Ross Honsberger's *Mathematical Gems III*, says that triangle ABQ is then equilateral too.

## Where S can be

Extend AD and BC until they meet at S. They meet at 60&deg;, and by the [inscribed angle theorem](wiki:Inscribed_angle) the points that see AB at 60&deg; form an arc of two thirds of a circle (240&deg;) above AB. That is why S runs on a circle here. Angles A and B of the shape add up to 120&deg;, so C and D add up to 240&deg;.

## One turn proves it

Make a 60&deg; [rotation](wiki:Rotation_(mathematics)) about Q that carries D onto C. It turns the direction from D to A into the direction from C to B, because those two directions are 60&deg; apart. The lengths DA and CB are equal, so A lands exactly on B. A turn of 60&deg; about Q that takes A to B means `QA = QB` and `&ang;AQB = 60&deg;`: ABQ is equilateral. Tick Hint to see triangle ADQ and its turned copy BCQ.

So Q depends only on A and B. It stays at the middle of the long arc however you move S, C and D.

## A proof that assumed too much

The original page first gives an angle chase: `&ang;ADQ = &ang;D + 60&deg; = 300&deg; &minus; &ang;C = &ang;BCQ`, so the two triangles match. It then points out the flaw. The chase relies on a picture where one of C and D is inside triangle ABQ and the other is outside, and that picture was only certain if Q already lay on the arc, which is what had to be proved. The turn above needs no picture. For an ordinary shape one corner is indeed inside and one outside (with S at Q, both are on the sides). Pull C past S, so that the sides cross, and both can be outside, yet ABQ stays equilateral.

## Below the line AB

The applet lets S go all round the circle, although the statement is about the long arc only. Below AB the two directions from A and B are 120&deg; apart instead of 60&deg;, so the shape is not equilic. The 60&deg; turn no longer takes A to B, and ABQ is usually not equilateral. There are two exceptions: when AD and BC have shrunk to nothing, and when S is at the very bottom of the circle with AD and BC one and a half times its radius, which puts an equilateral ABQ below AB. This port keeps that freedom, and the line under the picture says which case you are in.

:::tip
Move S so that it sits right on top of Q. Then slide C: the whole shape becomes a symmetric trapezium, and C and D run along the sides of the big triangle.
:::
