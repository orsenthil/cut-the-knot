---
game: Thirteen equal bottles are stacked in a rack; watch what happens to the top three when the spacing below changes.
howToPlay: Drag the middle bottle sideways, or drag an outside bottle to change the bottle size. You can also use the slider, the buttons, or the arrow keys when a bottle is focused.
---

The story says that however you space the three bottles on the floor, the top three always end up perfectly level. Try it here and you will find a twist: the applet sometimes disagrees with the story, and the logic test says exactly when.

## Touching bottles build a lattice

All bottles share one radius `r`. Two touching bottles have their centres exactly `2r` apart, so the next bottle's centre is found by drawing [circles](wiki:Circle) of radius `2r` around its two parents and taking the upper crossing. A bottle against a side is found the same way from the wall line and one parent. That is all this page computes; the shapes are only a drawing of those centres.

The rack is `200` units wide between its inner walls. The slider covers 0–105, which makes `r` run from `200/8 + 0.05` to a little past `200/6`. Dragging an outside bottle uses the applet's own rule: the size is accepted only when `6r &lt; 200 &lt; 8r`, so three bottles fit along the floor but a fourth does not. The slider still reaches just past that range.

## Why the top row should be level

Write `y(X)` for the height of a bottle's centre. If both F and H really lean on the walls, the four quadrilaterals around G are rhombi, so BFLH is a rhombus too. Its sides are equal and parallel: `BF = EH = IL`. Thus I is the midpoint of BH, and the [circumcircle](wiki:Circumcircle) of triangle FKL has FL as a diameter. By [Thales' theorem](wiki:Thales%27_theorem) the angle FKL is right; since AK is vertical, KL is horizontal. The same argument on the right gives LM horizontal, so K, L and M share one height.

The logic test checks the construction against a second transcription of the applet's bytecode at every slider value and 21 positions of B, plus 500 random cases. In nearly all of them the three heights agree to within a billionth of a unit.

## Where the claim breaks

The article itself notes the catch: at the smallest sizes H no longer rests against the wall as the proof assumes. The applet's Compute has a repair step — when H would overlap C, it lifts H to sit directly above C. Then the top row tilts. At slider 0 with B pushed against A, the gaps are `|y(K) − y(L)| = 6.64` and `|y(M) − y(L)| = 11.29`: not one of the three pairs is level. Push B against C instead and LM is exactly level while KL is off by `23.84`.

So the old "always perfectly horizontal" claim is false, and the article's gentler claim that at least one of KL or LM is horizontal is false too at the extreme. What the applet does guarantee is weaker: it highlights the nearer pair when the gaps differ by more than one unit (green K–L or L–M line), and the proof hint shows the helper circle for that pair. The repair only moves H, never F, so at the smallest sizes the picture is not even mirror-symmetric.

## The middle bottle stays centred

One thing does survive every change: the centre of G always has `x = 200`, the axis of the rack, even while the rows are sloping. This is the small case of A. Brown's circle-stacking theorem: in a pyramid with any number of bottles at the bottom, the top bottle projects to the midpoint of the base. Drag B far left and far right and watch G stay put; the [symmetry](wiki:Symmetry) of the middle is not the symmetry of the whole stack.

:::tip
Try slider 0, push B all the way left, then all the way right: the highlighted pair switches from K–L to L–M, while G never moves.
:::
