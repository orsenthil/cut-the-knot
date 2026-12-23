---
game: "This is a picture to explore, with nothing to win: move the three blue dots and watch how the two red lines cross."
howToPlay: "Drag a blue dot, or press Tab to reach it and use the arrow keys (Shift for bigger steps). Tick \"names\" to letter the dots, or \"hint\" for a clue."
---

Take a circle with centre O. One straight line touches it at A; a second line cuts it at B and C. The two lines meet at P. Now draw the tangents at B and C and call their meeting point X. Wherever you put A, B and C, the line AX is at right angles to the line OP. On the board, the green lines are the tangent at A and the line BC, the grey lines are the tangents at B and C, and the red lines are OP and AX.

## A proof with sines

Let `&phi;` be the angle APO, `&alpha;` the angle PCO and `&beta;` the angle CPO. Drop perpendiculars from A and X to the line OP, with feet A&prime; and X&prime;. Because the tangent at A is at right angles to OA, `OA = OP&middot;sin &phi;` and `PA&prime; = OP&middot;cos&sup2; &phi;`. The [law of sines](wiki:Law_of_sines) in triangle OCP gives `OP / sin &alpha; = OC / sin &beta;`, and the right triangle OCX gives `OX = OC / sin &alpha;`. So

> `PX&prime; = OP &minus; OX&middot;sin &beta; = OP &minus; OC&middot;sin &phi; = OP&middot;cos&sup2; &phi;`

The two feet are the same point, so A and X lie on one line at right angles to OP.

The original page prints this proof with two angles named wrongly: it calls `&phi;` the angle AOP and `&beta;` the angle COP. With those names its first two formulas are false in general; with APO and CPO, as above, every step holds. The logic test checked both versions numerically.

## A proof with poles and polars

Every point except the centre has a matching line, its [polar](wiki:Pole_and_polar). The polar of A is the tangent at A, and the polar of X is the line BC. P lies on both, so by La Hire's theorem both A and X lie on the polar of P. A polar is always at right angles to the line from O to its point. That line AX also passes through the other point where a tangent from P touches the circle, and it crosses OP at a point D with `OP&middot;OD = OA&sup2;`.

## When a point runs away

The page states the theorem without exceptions, but it needs three different points A, B, C, and both meeting points. If BC is a diameter, the tangents at B and C are parallel and there is no X. If A sits halfway round an arc from B to C, the tangent at A is parallel to BC and there is no P. The picture then leaves out the lines that depend on the missing point and says why. Close to either case the right angle still holds.

This port keeps the old applet's opening picture, its two tick boxes (both start empty, as in the first picture on its page) and its hint of right-angle marks. It adds a Reset button and a line of text, keeps the three points on the board, and draws nothing where the applet would have had no number to draw.

:::tip
Drag C until the line BC almost passes through O and watch X race away. Which way does AX point then?
:::
