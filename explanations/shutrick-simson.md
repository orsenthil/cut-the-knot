---
game: Five dots sit on one big circle. Drag them and watch two long lines cross, and how four special points always stay on one smaller circle.
howToPlay: Drag a blue dot with a mouse or finger, or focus one and use the arrow keys. Tick the boxes to show the names, the little right-angle feet, and the hint circle; press Reset to start again.
---

Two points on the circle around a triangle each give a straight line, and the two lines cross at M. Hubert Shutrick found that M and three other points always sit on one circle, and that the angle between the lines is tied to the arc between the two points. The logic test checks these ideas on thousands of drawings — and pins down two places where the original article's wording is a little too strong.

## One point, one straight line

Drop perpendiculars from a point P onto the triangle's three sides. When P lies on the [circumcircle](wiki:Circumcircle), the three feet lie on one straight line: the [Simson line](wiki:Simson_line) of P. Do the same for a second point Q to get a second line, and let M be where the two meet. Every one of the five dots A, B, C, P, Q in this port is free to slide round the circle; the picture is redrawn as you drag.

## The angle where the lines cross

The article says the two lines "meet at an angle equal to one of the angles formed by P and Q and one of the vertices". That is a statement about [inscribed angles](wiki:Inscribed_angle), and it needs one extra word: *modulo a straight angle*. In symbols, with s<sub>P</sub>, s<sub>Q</sub> the two Simson lines and v any vertex on the circle,

> `∠(s<sub>P</sub>, s<sub>Q</sub>) ≡ ∠PvQ (mod 180°)`

The unsigned angle between two lines is always acute, but an inscribed angle ∠PvQ can be obtuse. When it is, the honest equality is with its supplement: the acute line angle equals `180° − ∠PvQ`. The test found obtuse inscribed angles on random triangles, so this qualified form is the true one. The special case the article opens with is exact: when P and Q are diametrically opposite, ∠PvQ = 90° for every vertex (Thales), so the two Simson lines are perpendicular — confirmed at 72 places round the circle and on every antipodal grid pair.

## Four points on one circle

Let V be the vertex opposite the arcs holding P and Q (the third vertex when those arcs differ), S = s<sub>P</sub> ∩ VQ and T = s<sub>Q</sub> ∩ VP. Shutrick's theorem is that M, S, V, T are concyclic — a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). The applet's "hint" draws the circle through V, T, S, and M sits on it too. This holds on every well-formed drawing, in both themes, to within a ten-millionth of the circle's radius.

## Two corrections to the article's proof

The proof on the cut-the-knot page is written for just one case ("In this case, V = A") and states its steps as plain equalities:

> `∠PAP<sub>c</sub> = ∠PP<sub>b</sub>P<sub>c</sub>, ∠Q<sub>c</sub>MP<sub>b</sub> = 180° − ∠PAQ, ∠SAT + ∠SMT = 180°`

Both need qualifying. First, they are *directed-angle* equalities: each holds "modulo a straight angle", i.e. the two angles are equal *or* supplementary. Depending on how P, Q and the feet are ordered, the exact `180° − ∠PAQ` form switches to `∠Q<sub>c</sub>MP<sub>b</sub> = ∠PAQ`, and `∠SAT + ∠SMT = 180°` switches to `∠SAT = ∠SMT`. The test counts both orderings on a 36×36 grid. Second, the chase uses vertex A only when V = A; for other V the equalities involve that vertex instead, so they do not hold with A. So the article's exact equations are special cases, while the general cyclicity of M, S, V, T is always true.

The applet's foot routine returns P itself when P comes within `sqrt(0.1)` of a side's endpoint; those few drawings have no true Simson line and are left out of the angle claims. The port keeps the applet's rule, and the test matches the applet's own computation on all 900 random drawings, including the degenerate ones.

:::tip
Tick Hint, then drag P and Q all the way round: watch the crossing point M stay on the dashed circle while the angle at M keeps step with ∠PAQ. Press Reset to return to the starting triangle.
:::
