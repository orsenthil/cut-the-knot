---
game: Move the tips of two triangles on a square and try to make the third triangle have three equal sides.
howToPlay: Drag a blue dot, or focus one and use the arrow keys. Stop when all three eyes open.
---

Start with a square and put an equilateral triangle on each of the two sides that meet at A. The two free tips and the far corner C make a third triangle. It looks ordinary until the tips land in just the right places — then that third triangle is equilateral too. This is Victor Thébault's Problem II, from 1937.

## One slider, three dots

The original applet fixes the top tip E at one x position and the right tip F at one y position. Moving E changes F's x by the same amount, and moving F changes E's y, so there is really just one slider. The corner A can slide along the diagonal from C, which makes the [square](wiki:Square_(geometry)) bigger or smaller. The eyes open when the angle at C is within `0.01` radians (about 0.57°) of 60° — the applet's own test, down to the tolerance.

One naming quirk: the page calls the tip on AD "E" and the tip on AB "F", while the applet calls them the other way round. The theorem is symmetric in the two tips, so the picture is the same either way; the test checks the applet's labels.

## Why the third triangle is equilateral

Put both tips outside the square. The two triangles meeting at C are [congruent](wiki:Congruence_(geometry)): they have sides `CD = CB` and `DE = BF`, and the angles at D and B are both 90° + 60° = 150°. Their remaining angles give `DCE + BCF = 30°`, so the angle at C in the third triangle is 90° − 30° = 60°, and `CE = CF`. That makes it an [equilateral triangle](wiki:Equilateral_triangle). The logic test checked every step of this for seven square sizes, outside and inside.

The page works through the outside case only. With both tips inside, the matching angles at D and B are 30°, and the two smaller angles add to 150°, not 30°; the conclusion `ECF = 60°` still holds. The test asserts both versions.

## A 60° turn in disguise

Let `C` be the origin, `B = ir` and `D = r`, and let `a` be the turn through 60°. The two tips are `u + av` and `v + u/a`, so their quotient is `a`: equal lengths and a 60° angle between them. Here the page has a slip. It prints `a = √3/2 + i/2` for a 60° turn, but that is a 30° turn. The right value is `1/2 + i√3/2`, and the test checks that the quotient really is this [rotation](wiki:Rotation_(geometry)); with the printed value the third triangle would not be equilateral.

## Area and a smaller copy

The page also claims that the outward and inward triangles CEF together have twice the [area](wiki:Area) of the two triangles on the square. Their squared sides are `|u + av|² = (2 + √3)r²` and `|u + v/a|² = (2 − √3)r²`, which add to `4r²`; after multiplying by √3/4, that is exactly twice the two small areas. The test confirmed this identity for every square it tried.

There is a third proof on the page: the centre K of the square and the midpoints L, M of `AE` and `AF` form a small equilateral triangle whose sides are parallel to CEF's, twice as small. The test checked the equal sides and the three parallel pairs, inside and outside.

:::tip
Drag E up until the eyes open, then slide A along the diagonal: the square changes size but E and F stay put, so the angle leaves 60°. Reset, and try reaching the eyes again with a different dot.
:::
