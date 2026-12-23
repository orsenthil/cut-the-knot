---
game: A curve collects all the fair pairs of coin chances. Drag the two dots on it and see where a click lands between them. There is nothing to win.
howToPlay: Drag A, B or the small circle, or focus one and use the arrow keys. Click the picture to drop a line at a right angle, tick Diagonal or Tangent, and use + and &minus; to change the number.
---

The cut-the-knot page for this applet has lost its text: the live page and a 2019 copy in the web archive both keep only the title, a picture and the applet itself. So this explanation is read from the applet's own bytecode. It draws one curve in a square, two draggable dots A and B, an optional diagonal and tangent, and on a click a perpendicular from the click to the line AB with two numbers beside it.

## The curve of fair coin games

[Parrondo's paradox](wiki:Parrondo%27s_paradox) is the surprise that two losing games can win when mixed. Its engine is game B: keep a capital and look at it modulo a number M. When it is a multiple of M, toss coin 1, which wins with chance p1; otherwise toss coin 2, which wins with chance p2. A full cycle is M turns, one with coin 1 and M&minus;1 with coin 2, and the game is fair exactly when `p1&middot;p2^(M&minus;1) = (1&minus;p1)&middot;(1&minus;p2)^(M&minus;1)`. Solving for p1 gives `p1 = (1&minus;p2)^P / (p2^P + (1&minus;p2)^P)` with `P = M&minus;1`. That is the applet's curve: the horizontal axis is p1 and the vertical axis is p2. Above the curve p1 is bigger than needed, so the game wins; below it, it loses. It is *not* the boundary you get by swapping the coins (coin 2 at the multiples): that would be `x^P&middot;y = (1&minus;x)^P&middot;(1&minus;y)`, a different curve, and the test checks that the two disagree everywhere except the centre.

## What the applet really draws

The exponent is the canvas field `Pow`, which starts at 2, and the counter labelled "Modulus" is a `CTKNumberCanvas` that starts at 3. Those agree at first (3 = 2 + 1), so the opening picture is the modulus-3 curve. But when the counter changes it sends its new value as the event id, and the panel copies that id straight into `Pow`. So after the first click the exponent equals the counter, and the curve drawn is the fair curve for modulus counter + 1, not counter. The counter wraps between 3 and 20. This off-by-one is kept exactly as the applet has it, and the line under the picture always says which modulus the curve belongs to. `DrawGraph` also starts its first segment at the corner (0,1) and then samples y = 1/50, 2/50, &hellip;, 1; the test checks that all 51 vertices land on the exact curve.

## Tangent, diagonal and symmetry

Write `f(y) = (1&minus;y)^P / (y^P + (1&minus;y)^P)`. Then `f(1&minus;y) = 1&minus;f(y)`, so a half turn about (1/2, 1/2) leaves the curve unchanged. It passes through that centre, and the slope there is `dy/dx = &minus;1/P`, because the derivative of f at y = 1/2 is &minus;P. The applet's Tangent draws exactly that [tangent](wiki:Tangent), from (0, (P+1)/(2P)) to (1, (P&minus;1)/(2P)). The Diagonal x + y = 1 is the same family with P = 1, that is, modulus 2. For P &gt; 1 the curve lies above the diagonal on the upper-left half and below it on the lower-right half.

## The two numbers beside the line

Clicking drops a perpendicular from the click point M onto the line AB; call the foot F. The applet then prints `&alpha; = [F,B]/[A,B]` and `&beta; = [A,F]/[A,B]`, where `[X,Y] = X.x&middot;Y.y &minus; X.y&middot;Y.x`. These are the [barycentric coordinates](wiki:Barycentric_coordinate_system) of F in the triangle (origin, A, B): `F = &alpha;A + &beta;B`. Because F lies on AB, `&alpha; + &beta; = 1`, so the pair is really one number: how much of A and how much of B. The origin cancels, but the applet computes them in pixel coordinates, so they also depend on the shape of the canvas; the port keeps the applet's margins (50 on the left, 19 on the top) on a 400&times;300 board so the numbers match. When A and B line up with the top-left corner, the applet's 0.01 guard stops it printing; when A = B it would print NaN. The port says either in words instead.

## Why this is Simpson's paradox

The fairness condition compares weighted [geometric means](wiki:Geometric_mean): `p1^(1/M)&middot;p2^((M&minus;1)/M) = (1&minus;p1)^(1/M)&middot;(1&minus;p2)^((M&minus;1)/M)`. A naive average of the two coins would compare arithmetic means, which is a straight line in the square; the real curve is not that line. The straight line crosses the curve at (1/2, 1/2), so a game that is fair by the average wins on one half of the picture and loses on the other. Two games that are fair can have a mix that wins: the weights the game actually spends in each state are not the 1/M : (M&minus;1)/M you would guess. This reversal of an average is the same trick as [Simpson's paradox](wiki:Simpson%27s_paradox): each part says one thing, the weighted whole says another. On the lower-right half, where the curve bends upward, the chord between two points of the curve lies above it &mdash; a mix of two fair games never loses there, and usually wins.

:::tip
Tick Tangent, then drag A and B around (1/2, 1/2) and watch the tangent stay on the curve there. Then put A and B on the lower-right half and click between them: the two weights add to 1.00, and the mixed point is on the winning side.
:::
