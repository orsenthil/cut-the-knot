---
game: "This is a picture to explore: drag a point P and the corners of an odd-sided shape, and watch where lines from P cross the opposite sides."
howToPlay: Drag P or a corner with a mouse or finger, or focus one and use the arrow keys. Change the number of sides with the buttons, then press Check the claims.
---

Choose a shape with an odd number of corners and put a point P anywhere. Join P to every corner. Some of those lines cross the side opposite their own corner: the little orange dots. However you drag P or the corners, the number of dots on the sides is odd, and a product made from the pieces of the sides is exactly 1.

## Which side is opposite?

Number the corners A<sub>0</sub>, A<sub>1</sub>, and so on. With n corners, the side opposite A<sub>m</sub> runs from corner A<sub>k</sub> to corner A<sub>k+1</sub>, where `k = m + floor(n/2)`, counted around the shape. Because n is odd, this pairs things up neatly: if A<sub>k</sub>A<sub>k+1</sub> is opposite A<sub>m</sub>, then A<sub>m</sub>A<sub>m+1</sub> is opposite A<sub>k+1</sub>. The logic test checks this for every odd n from 3 to 21. This is the [polygon](wiki:Polygon) version of the idea behind [Ceva's theorem](wiki:Ceva%27s_theorem).

## Why an odd number of dots

Move P slowly. A dot leaves its side only by passing an end of that side; that happens exactly when P crosses the diagonal joining the two corners. At that instant two dots change at once — one leaves a side while another arrives, or both leave together. So the count changes by two, and its [parity](wiki:Parity_(mathematics)) never changes. Far away from the shape there is just one dot, so the count is always odd. The logic test confirms this in thousands of pictures for every odd n from 3 to 21; the count is never even.

The article also says that P outside the shape always gives one dot. That is true when the shape is convex. For a shape with a dent, an outside P can have 3, 5 or more dots — still odd. This page reports that difference plainly instead of hiding it.

## Why the product is 1

For the side A<sub>k</sub>A<sub>k+1</sub> and its dot B, measure the two pieces along the direction of the side: `A<sub>k</sub>B / B A<sub>k+1</sub>`. Count a piece as negative when B is outside the side. Comparing [areas](wiki:Area) of triangles with the same altitude gives

> `A<sub>k</sub>B / B A<sub>k+1</sub> = (PA<sub>k</sub> · sin A<sub>k</sub>PB) / (PA<sub>k+1</sub> · sin B P A<sub>k+1</sub>).`

Multiply all n fractions. Every length and every sine appears once on top and once below, because the opposite-side pairing works both ways. Everything cancels and the product is 1. Negative fractions come in pairs, which is another way to see the odd count. The logic test compares these fractions with the applet's own line intersection and with an independent area formula on thousands of pictures; the product stays 1 to within a billionth.

## When a dot disappears

If P lines up exactly with a corner and the opposite side, the two lines are parallel and have no meeting point. The original applet gets a NaN there; this page simply stops showing that dot and asks you to move a point. The article excludes such positions, and so do the claims above.

:::tip
Try 21 sides, put P near one corner, and then drag it right through the middle: watch two dots appear or disappear at a time.
:::
