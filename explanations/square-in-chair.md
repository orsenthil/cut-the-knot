---
game: "There is nothing to win: slide one drawing onto its twin and see what lines up."
howToPlay: Drag the inside of the left triangle (or the dot in its middle) towards the centre. Drag the corners A, B and C to change its shape.
---

This drawing of a right triangle with a square on each side is often called the Bride's Chair, and it is best known from Euclid's proof of the [Pythagorean theorem](wiki:Pythagorean_theorem). Douglas Rogers noticed something that needs only the two small squares: the lines `AK` and `BF` cut the short sides at two corners of a square that fits snugly inside the triangle.

## Two crossings, one length

Write `a = BC` and `b = AC`. Let `AK` cross `BC` at `S`. The triangles `ACS` and `KBS` are [similar](wiki:Similarity_(geometry)), and `BK = a`, so

> `BS / a = CS / b`, that is `(a &minus; x) / a = x / b` with `x = CS`, giving `x = ab / (a + b)`.

The formula does not change when `a` and `b` change places, so the crossing `R` of `BF` with `AC` is just as far from the right angle: `CR = CS`. Another way to remember it: `1/x = 1/a + 1/b`.

## The fourth corner is on the long side

Complete the square `CRMS`. Why should `M` land on `AB`? Go up from `S`, at right angles to `BC`, until you meet `AB` at a point `M&prime;`. The small triangle `M&prime;SB` is similar to `ACB`, so `M&prime;S = (a &minus; x)&middot;b/a`, which by the line above is exactly `x`. So `M&prime;` is the missing corner. Being equally far from both short sides, it is where the [bisector](wiki:Bisection) of the right angle meets `AB`.

The original page says that `ACS` is similar to both `KBS` and `M&prime;SB`. The first is right, the second is not: `M&prime;SB` is similar to the whole triangle `ACB`. It happens to match `ACS` only when `a / b` is the golden ratio. The page's equations are correct all the same.

## McWorter's shortcut: shrink a trapezoid

Prof. W. McWorter ran the argument backwards. Start with `M` on the bisector and drop perpendiculars to `R` on `AC` and `S` on `BC`. Call the fourth corner of the square on `AC` `X`. A [scaling centred](wiki:Homothetic_transformation) at `B` with factor `a / (a + b)` carries the trapezoid `ABXF` onto `MBCR`. So `F` goes to `R`, and `B`, `R`, `F` are in one line. A scaling centred at `A` does the same on the other side and shows that `S` lies on `AK` (the page says "on `BC`" here, which is a slip: `S` was put on `BC` to begin with).

## The two lines meet under C

The page also recalls that `AK` and `BF` meet on the [altitude](wiki:Altitude_(triangle)) from `C`, even when the angle at `C` is not right. That is true. Extend the altitude beyond `C`, away from `AB`, to a point `H` with `CH = AB`. Then `HC = AB` and `CB = BK`, and triangle `HCB` is just triangle `ABK` given a quarter turn. So `AK` is at right angles to `HB`; in the same way `BF` is at right angles to `HA`. So all three lines are altitudes of triangle `ABH`, and those always [pass through one point](wiki:Concurrent_lines). In a right triangle with height `h` and long side `c`, that point is `hc / (h + c)` below `C`.

About this version: the copy is drawn mirrored in position, as in the applet, and snaps onto your triangle when they are less than 4 units apart. The applet's watching cartoon eyes are replaced by the message under the picture. The Bring together button is new. The triangle's corners `A` and `B`, and its centre, are kept on the board. A flattened triangle is drawn as it is and called flat, where the applet kept showing its last picture; and after `C` is dropped onto `A` or `B` it stays there when you drag the other corners.

:::tip
Bring the drawings together, then slide `C` round close to `A` or `B`, so that one short side is much longer than the other. Which of the two is the little square's side close to? Can it ever be more than half of the longer one?
:::
