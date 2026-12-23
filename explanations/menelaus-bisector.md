---
game: Move the corners of a triangle and watch where its angle bisectors meet or line up.
howToPlay: Drag a corner, or focus it and use the arrow keys. Tick a box to draw one kind of bisector at every corner, and press Reset to start over.
---

At every corner of a triangle there are two ways to cut the angle in half: one line stays inside, the other lies outside. Choose one at each corner. Sometimes the three lines meet at a single point; other times the three places where they cross the opposite sides fall on one straight line. This applet, called a mathematical droodle, lets you see which choice does which. The original page still contains its Java `&lt;applet&gt;` tag, which no current browser runs, so the logic here was checked against the applet's bytecode and the page's written claims.

## One cut, two ratios

Write the side lengths as `a = |BC|`, `b = |CA|` and `c = |AB|`. The inside bisector at A crosses BC and divides it in the ratio `c : b`. The outside bisector at A crosses the same line outside the segment and divides it in the ratio `&minus;c : b`: same lengths, opposite sign. The [angle bisector theorem](wiki:Angle_bisector_theorem) explains the lengths, and a negative signed length records that the crossing is on the extension. The same pattern holds at B and C.

## When do the three lines meet?

Multiply the three signed ratios around the triangle. The lengths cancel, `(c/b)(a/c)(b/a) = 1`, leaving only the sign: `&minus;1` for each outside bisector. So the product is `+1` when none or two of the choices are outside, and `&minus;1` when one or three are. [Ceva's theorem](wiki:Ceva%27s_theorem) says the product is `+1` exactly when the three lines meet at one point: the incenter for 3 in / 0 out, and an excenter for 1 in / 2 out. The violet lines in those two pictures pass through the marked centre. This is different from the Escher Ceva Menelaus applet, where six independent dots are moved and one longer equation decides concurrence; here the bisectors fix the ratios for you.

## When do the three crossings line up?

[Menelaus' theorem](wiki:Menelaus%27_theorem) uses the opposite sign: three points on the three sides (or their extensions) are collinear exactly when the signed product is `&minus;1`. That happens with none or two inside bisectors, i.e. the 0 in / 3 out and 2 in / 1 out boxes. For 0 in / 3 out the green line runs through the three yellow outside crossings. For 2 in / 1 out the red dashed triangle joins all three *inside* crossings, but that triangle is *not* the line the page is talking about: two inside crossings and one outside crossing are the collinear triple. The logic test checks this distinction on hundreds of triangles.

## What the check found, and one exception

Both statements on the page hold: the product is `(&minus;1)<sup>k</sup>` for `k` outside bisectors in all 4,800 choices tested, and the drawn lines and feet agree with an independent [determinant](wiki:Determinant) test for concurrence and collinearity. The page also says that every angle bisector crosses the opposite side or its extension. That is not always true: at the tip of an isosceles triangle the outside bisector is parallel to the base, so there is no crossing at all. The Java applet's intersection routine returns a non-number there; this page leaves that point out of the picture. The logic test pins that exception as well as the two theorems.

:::tip
Tick 2 in / 1 out and look for a straight line through two yellow inside dots and one yellow outside dot; then tick 3 in / 0 out and watch the three violet lines meet at I.
:::
