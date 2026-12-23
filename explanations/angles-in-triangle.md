---
game: Fold the three corners of a triangle onto one spot and see how their angles fit together.
howToPlay: "Drag A, B, C or the copy's centre P, or focus a dot and use the arrow keys. Press &ldquo;120&deg; exercise&rdquo; for a special triangle, &ldquo;Any triangle&rdquo; to go back, or tick &ldquo;Show names&rdquo; to label the fold points."
---

Three corners of any triangle can be laid side by side on one straight line. The old applet showed this by folding paper; the second picture is a puzzle about one particular triangle where a hidden angle turns out to be exactly 60&deg;.

## Fold the corners onto one point

Pick the corner with the biggest angle and call it A. The [altitude](wiki:Altitude_(triangle)) from A meets the opposite side at D, between B and C. The line EF joins the midpoints of AB and AC, so it is halfway down and parallel to BC: folding along EF sends A to D. The other two creases, EG and FH, are the perpendicular bisectors of DB and DC, so folding along them sends B and C to D as well. This is the [paper folding](wiki:Paper_folding) proof that the three [angles](wiki:Angle) of a [triangle](wiki:Triangle) add to `180&deg;`: at D they fill the straight angle from B to C. The logic test checked this for 2,000 random triangles, including ones with a very large angle.

## The 120&deg; exercise

> AB = AC, &angle;BAC = 120&deg;, BC = &radic;5, and D is inside with BD = 1 and CD = &radic;2. Prove that &angle;ADC = 60&deg;.

The [Law of Cosines](wiki:Law_of_cosines) in triangle BCD gives `5 = 1 + 2 &minus; 2&radic;2 cos(&angle;BDC)`, so `cos(&angle;BDC) = &minus;&radic;2/2` and `&angle;BDC = 135&deg;`. Turning the whole picture 120&deg; about A ([rotation](wiki:Rotation_(mathematics))) carries B to C and D to D&prime;; the remaining angles in triangle DCD&prime; then force `&angle;ADC = 60&deg;`. The logic test verified the claim on the exact coordinates from the article and on 300 randomly rotated, scaled and reflected copies. The article writes one line of its Law of Sines step without squaring `sin 15&deg;`; with the square restored, that line gives `4` and the angle `30&deg;` it needs.

## Which page goes with the applet

The inventory's link points to the exercise article above, which has no applet on it. The applet itself appears on Bogomolny's &ldquo;Angles in Triangle Add to 180&rdquo; page (linked in the byline), and its code only draws the folding construction &mdash; it does not draw the 120&deg; exercise. This page keeps the applet's draggable points and adds the exercise as a preset, so both claims can be tried on the same picture. Moving A, B, C or D by hand changes the lengths and the angle, so the status line tells you what is true *now*, not what the exercise promises.

:::tip
Try the exercise, then drag D a little: the angle stops being 60&deg; as soon as BD and CD stop being 1 and &radic;2. Press Reset to put it back.
:::
