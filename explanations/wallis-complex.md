---
game: "This is a picture, not a game: a line, a point P above it, and a circle around P whose size you set."
howToPlay: "Drag A, P and the unmarked point that sets the circle's size, or focus one and use the arrow keys. Tick the boxes for the names and the right-angle marks."
---

In 1673 John Wallis wanted a picture for the numbers everyone else called impossible. Here is one: a line, a point P above it, and a circle around P. Drag the unmarked point to change the circle's size, and watch what happens when it is too small to reach the line.

## The foot and the radius

C is the foot of the perpendicular from P to the line, so `PC ⟂ AC` wherever you drag A or P. The orange circle has radius `PB`, set by the unmarked point. While it reaches the line it cuts it in two points B and B′, one on each side of C, with `CB = √(PB² − PC²)`. That is just the [Pythagorean theorem](wiki:Pythagorean_theorem) in the right triangle PCB: `PB² = PC² + CB²`. So `AB = AC ± CB = AC ± √(PB² − PC²)`, formula (1) on the old page.

## When the circle misses the line

Shrink the circle until `PB &lt; PC`. Now no point of the line is at distance PB from P. Wallis' move is to draw the circle that has PC as its diameter (the pink one) and look where the two circles meet. B and B′ are off the line, but still at distance PB from P, and the angle at B is right: an angle in a semicircle is right ([Thales' theorem](wiki:Thales%27_theorem)), since B sits on the circle on diameter PC. Now `PC² = PB² + CB²`.

The old page says "the Difference of Squares of PB, PC, is that of CB". True, but the sign changes with the case: `PB² − PC² = CB²` when B is on the line, and `PC² − PB² = CB²` when it is not. The test checks both.

## The quadratic behind it

While B is on the line, write `c = AC`, `d = PC`, `r = PB` and x for the shadow of B on the line. Then `AP² = c² + d²` and `r² = (x − c)² + d²`, so `x² − 2cx + (c² + d² − r²) = 0` and `x = c ± √(r² − d²)`: exactly the two shadows. When `r &lt; d` there is no real root - the [discriminant](wiki:Discriminant) r² − d² is negative - and the roots are a [complex](wiki:Complex_number) conjugate pair `c ± i√(d² − r²)`. No point of the line works, which is why Wallis draws the points off it.

The old page goes further: it sets `AC = PB = b/2` and `PC = √a`, so `c = r` and the equation becomes `x² − bx + a = 0` with roots `b/2 ± √(b²/4 − a) = r ± √(r² − d²)`. That is literally true only while the real roots exist; when `r &lt; d` the roots are `r ± i√(d² − r²)` and the picture shows the case the line cannot. The logic test tries a grid of positions and confirms every formula above, the page's quadratic included, and that its roots are the conjugate pair exactly when the picture leaves the line.

## Wallis' first picture

The old page opens with an older diagram: a circle on diameter AC, a point P on it, and the perpendicular PB dropped to AC. Then B splits AC into AB and BC with `BP² = AB·BC` - BP is the [geometric mean](wiki:Geometric_mean) of the two pieces. The test checks that too.

:::tip
Catch the moment the circle just touches the line: B and B′ merge into C, and the two roots of the quadratic merge into one.
:::
