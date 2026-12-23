---
game: "This is a picture to explore: six straight lines hop around a circle, and you can see when the last one lands back on your starting point."
howToPlay: Drag the four points, or focus one and use the arrow keys (hold Shift for bigger steps). Tick Show names to label the points, and press Reset to start again.
---

Six hops around one circle might be expected to end anywhere at all. Sometimes the last point lands exactly on the first one, and the reason is a straight line through P, Q and R. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PascalIterations.shtml) still embeds this Java applet (twice, with names on and off); the rules below come from the applet's bytecode and the proof from the page.

## One lap around the circle

Start with `A` on the circle. Draw the line from A to P and take its second meeting with the circle, `B'`. Then take the second meeting of `B'Q`, called `C`, then of `CR` called `A'`, then `A'P` called `B`, `BQ` called `C'`, and finally `C'R` called `X`. In the applet's own words the points are `PP[0]` through `PP[6]`, and step `k` uses `PP[k+2] mod 3` of `[P,Q,R]`.

The bytecode declares `Finished` when `dist(PP[0], PP[6]) &lt; 2` pixels. It also has a one-pixel rule for choosing which of the two crossings of a line with the circle is new. Both thresholds are kept. The logic test compares a second transcription of this construction, written from the chord's midpoint rather than a quadratic formula, with the port over a lattice and 3,000 random positions; all seven points agreed.

## Why a straight line is enough

Look at the six [hexagon](wiki:Hexagon) vertices `A, B', C, A', B, C'` on the circle. The crossing of sides `AB'` and `A'B` is P; the crossing of `B'C` and `BC'` is Q; call the crossing of `CA'` and `C'A` by the name R'. [Pascal's theorem](wiki:Pascal%27s_theorem) says these three crossings lie on one line. So if X equals A, R' lies both on `A'C` and on `AC'`, which forces R' to be R: P, Q and R are [collinear](wiki:Collinearity). That is the page's necessary direction.

The page proves the converse too: if P, Q and R are collinear but X is not A, Pascal applied to the same hexagon puts R' on PQ and on `A'C`; R and R' are therefore the same point. Then `AC'` and `XC'` are one line, so X must be A after all. The logic test checked the Pascal line on up to 1,500 non-degenerate hexagons and checked the converse on thousands of starting A values with P, Q and R on one line.

## Where the pixels blur the claim

Two details of the original matter when you try this yourself. First, P, Q and R do not start on the drawn circle: the applet puts them on a smaller circle centred near (286, 239), while X starts at a random point on the big circle. This port opens with one fixed starting point so the picture is repeatable. Second, the exact statement "X = A if and only if P, Q, R are collinear" is about exact points. The applet accepts a two-pixel miss, so a nearly collinear set of P, Q, R can light up as finished, and a nearly tangent chord can leave X about a pixel short even when P, Q, R are exactly collinear. The test found both kinds of case; the page's claim is true in exact geometry and approximate at the applet's pixel thresholds.

:::tip
Try dragging R until the dashed line through P and Q appears: the last chord should now close the hexagon back at A. Then nudge R just off the line and watch X slip away.
:::
