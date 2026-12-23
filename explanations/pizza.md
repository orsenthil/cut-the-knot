---
game: Move the three corners of a triangle to see whether one big pizza or two smaller ones gives you more to eat; there is nothing to win or lose.
howToPlay: Drag A, B or C, or focus a corner and press the arrow keys (Shift for bigger steps). Try the three triangle buttons, then press Reset for a fresh picture.
---

The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/Pizza.shtml) still embeds this Java applet. It cuts the three pizzas in half, uses their diameters as a triangle, and colours the half-circles to answer the pizzeria question. Here is what those colours mean, and where the applet's own rule is a little looser than the page's exact words.

## One area test, three ways to say it

A pizza of radius `r` has area `&pi;r&sup2;`, so a half-circle on a diameter `d` has area `&pi;d&sup2;/8`. The factor `&pi;/8` is common, so comparing one large pizza with a small and a medium one just compares `rL&sup2;` with `rS&sup2; + rM&sup2;`. Take those three diameters as the sides of a triangle: the [law of cosines](wiki:Law_of_cosines) says that the largest side squared is less than, equal to, or greater than the sum of the other two squares exactly when the largest angle is acute, right, or obtuse. So an acute triangle means the two smaller pizzas win, an obtuse one means the large pizza wins, and a [right triangle](wiki:Pythagorean_theorem) means the areas are equal. The logic test checked this on every non-degenerate triangle with whole-number sides up to 32.

## The applet's three-per-cent margin

Java's `CheckColors` sorts the three squared side lengths, adds the two smaller ones, and calls the picture a tie whenever that sum lies within `3%` of the largest square. A slightly acute triangle is therefore painted as a tie even though the page's exact rule says the small and medium pizzas give more. This is a faithful quirk of the applet, not a correction to the page: the test reproduces the colour rule on thousands of positions and also places triangles with squared sides `10&sup2; + 10&sup2;` against `199`, `194` and `193` to show where the band starts. Equal side lengths always share a colour, because the applet gives both the first matching sorted entry's colour. The red, blue and green of the old applet are shown here as a highlighted, a quiet and a green half-circle, so the same information reads in both themes; the words on each slice carry it too.

## Same area, different crust

If the areas really are equal, `rL&sup2; = rS&sup2; + rM&sup2;`. The [triangle inequality](wiki:Triangle_inequality) then gives `rL = &radic;(rS&sup2; + rM&sup2;) &le; rS + rM`, so the circumference `2&pi;rL` of the large pizza is never longer than the two smaller circumferences added together. The page says equality happens only when the small pizza is "really too small"; more precisely it needs one of the two smaller radii to be exactly zero. With two real pizzas the inequality is strict: the large one has less crust for the same area. The test checked both statements on all 1,681 whole-number radius pairs up to 40 and on random radii.

## Best pizza per buck

With several sizes to choose from, compare the ratio of area to price. If `A1/P1 &lt; A2/P2`, then `A1/P1 &lt; (A1 + A2)/(P1 + P2) &lt; A2/P2`: a mixed purchase is a [weighted average](wiki:Weighted_average) and can never beat the better single size. The page's worked example shows why a fixed budget changes the answer: with $20, pizzas of 25 in&sup2; at $4 and 80 in&sup2; at $12, five small pizzas give 125 in&sup2; (6.25 in&sup2; per dollar) while two small and one large give 130 in&sup2; (6.5). Those are the only two ways to spend exactly $20; the better-looking ratio of 80/12 = 6 2/3 is unreachable, since the leftover $8 buys more pizza. The test enumerated every way to spend the $20.

:::tip
Try the Right triangle button: the highlighted slices show equal areas, but one large pizza still has less crust. Then drag B slowly through the right angle and watch which half-circles take the "more" labels.
:::
