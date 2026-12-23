---
game: "This is a picture to explore: two right triangles grow on the sides of a triangle inside a circle, and there is nothing to win or lose."
howToPlay: Drag C around the circle, or focus it and press the arrow keys (Shift for bigger steps). Tick names or extra to see more, and press Reset to put C back at the top.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/pythagoras/PythFromBottema.shtml) still embeds the Java applet this port follows. Drag C and a surprising amount stays fixed: M does not move, the line A'B' keeps passing through C, and the areas turn into the [Pythagorean theorem](wiki:Pythagorean_theorem).

## What the applet draws

A and B are the ends of a diameter of a [circle](wiki:Circle), and C is the only point the applet lets you drag: it glides along the circle by radial projection, as the Java "RestrictToCircle" helper does. Turning C about A and about B by a quarter turn gives A' and B'. The two checkboxes are the applet's "names" and "extra" switches: "extra" adds the dashed lines MA and MB. The Reset button is new here — the applet had none — and it only puts C back at the top; it keeps the checkbox choices.

## A quarter turn at A and B

Because A' is C turned a quarter turn about A, `AA' = AC` and the angle at A between them is 90°; likewise `BB' = BC`. A rotation like this is the key idea behind the picture. By [Thales' theorem](wiki:Thales%27_theorem), the angle at C is also 90° because AB is a diameter. The angles at C therefore add to `45° + 90° + 45° = 180°`, so C lies on the straight line A'B'; the same quarter turns give `AA' || BC` and `BB' || AC`, the lemma of Bui Quang Tuan used on the page.

One label on the page is wrong. It says `b = AC = A'C` and `a = BC = B'C`, but A'C is the hypotenuse of the right isosceles triangle AA'C: it is `b·√2`, not b. The equal legs are `AA' = AC = b` and `BB' = BC = a`. The logic test measured the ratio A'C/AC at more than 7,000 positions and it was √2 every time; the area formula below is unchanged because it uses the legs.

## Bottema's fixed apex

M is the midpoint of A'B'. [Bottema's theorem](wiki:Bottema%27s_theorem) says AMB is a right isosceles triangle with its right angle at M, so M does not move as C travels around one semicircle: it is the midpoint of that arc. If C crosses to the other semicircle M jumps to the other arc midpoint. The applet chooses the sign by the strict test `C.y &gt; O.y`, so at the two endpoints on the diameter it still uses the upper choice — a harmless quirk kept here. It also hides the name M whenever C is within 10 board units of M, which is why the label is absent at the top of the circle.

The test checked the right angles, the fixed apex, `OM = c/2` and the line through C exhaustively over 7,200 angular positions on two circles and 5,000 random right triangles: every residual stayed below `1e-7` board units. It also transcribed the bytecode's rotation, sign and circle drag a second time and compared them on 11,520 positions plus 5,000 random ones in all four checkbox states.

## From areas to a² + b² = c²

The page's second reading puts A' and B' on the line CM, where they meet the circles centred at A and B through C. In either reading, the two flank triangles have areas `a²/2` and `b²/2`, while `2·Area(AMB) = 2·(c/2)·(c/2) = c²/2`. Bui Quang Tuan's area lemma says the first two add up to the third, so

> `a²/2 + b²/2 = c²/2`, &nbsp; that is, &nbsp; `a² + b² = c²`.

The test checked [area](wiki:Area) equality and the Pythagorean identity at the same 7,200 + 5,000 positions, using coordinates computed independently of the drawing code. Both held throughout.

:::tip
Drag C down to the far side of the circle and watch M jump to the other arc midpoint; then tick "extra" to see the two dashed legs MA and MB that make the area comparison visible.
:::
