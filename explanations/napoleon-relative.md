---
game: "This is a picture, not a game: three small triangles inside the outer ones, and the little red triangle made from their centres, always come out equal-sided."
howToPlay: Drag A, B or C, or focus a corner and use the arrow keys. Choose a triangle to highlight, tick Show names, or press Reset.
---

Napoleon's theorem builds three equal-sided triangles on the sides of a triangle and joins their centres. This applet goes one step further: it joins the tips of those triangles first, cuts those joins in half, and finds yet another equal-sided triangle hiding inside.

## Midpoints of the outer tips

Put an outward [equilateral triangle](wiki:Equilateral_triangle) on each side of ABC. Call the far tips A″ on BC, B″ on CA and C″ on AB. Now take the midpoints A<sub>m</sub> of B″C″, B<sub>m</sub> of C″A″ and C<sub>m</sub> of A″B″. The three triangles AB<sub>m</sub>C<sub>m</sub>, A<sub>m</sub>BC<sub>m</sub> and A<sub>m</sub>B<sub>m</sub>C are each equilateral. The buttons highlight them one at a time; all three claims were checked on 132 triangles in two orientations.

## Why the midpoint is the right point

Write the corners as complex numbers α, β, γ and let `λ` be a turn by 60°, so `λ³ = −1` and `λ² − λ + 1 = 0`. The tip on BC is `γ + λ(β − γ)`, and similarly for the other sides. Adding two tips and dividing by two gives `β<sub>m</sub> = (α + β)/2 + λ(γ − β)/2`. Then `β<sub>m</sub> + λ(γ<sub>m</sub> − β<sub>m</sub>) = α`, which says exactly that turning one side of AB<sub>m</sub>C<sub>m</sub> by 60° lands back on A: the triangle is equilateral. The logic test checks this identity for every triangle it tries, in both directions of the turn.

## A relative of Napoleon's triangle

Let A*, B*, C* be the centres of those three new equilateral triangles. The red triangle A*B*C* is equilateral too. This is the "relative" of [Napoleon's theorem](wiki:Napoleon%27s_theorem): the classic theorem joins the centres Ac, Bc, Cc of the triangles erected on ABC's sides, while here we join the centres of triangles made from the midpoints of the outer tips. The Java applet still computes Ac, Bc, Cc but never draws them, a leftover from its sibling applets; the page's theorem is about the red triangle.

## The area sentence, corrected

The page ends by saying the two A*B*C* triangles, drawn with opposite [rotations](wiki:Rotation_(mathematics)), have areas adding to a quarter of ABC's area. Checked literally, that is false: their *signed* areas add to exactly one quarter of the *signed* area of ABC, but ordinary positive areas do not. For the applet's own starting triangle the ordinary sum is about 0.41 of ABC, and for a flattened triangle it is more than four times ABC's area. The two triangles wind in opposite directions, so their signed areas partly cancel; the page has left the word "signed" out. The logic test confirms the signed identity and the failure of the ordinary one on hundreds of triangles.

:::tip
Try a very flat triangle, then switch between the three highlighted triangles. Turn Show names on to follow A<sub>m</sub>, B<sub>m</sub> and C<sub>m</sub> as you drag.
:::
