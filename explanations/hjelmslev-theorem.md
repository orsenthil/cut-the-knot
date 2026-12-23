---
game: Drag the ends of the two black bars and watch the little dots that join matching points along them.
howToPlay: Drag a dot or a whole bar, or focus an end and use the arrow keys. Move the mix slider, try the two switches, then press Check the claim.
---

Move the bars any way you like and the dots keep falling into a neat pattern. The surprise is how little the bars need to have in common for it to happen.

## The picture, then and now

The original applet drew two black segments, a pale line between each pair of matching points, and a yellow dot at one fixed mix of each pair. With the mix at `0.50` those dots are ordinary [midpoints](wiki:Midpoint). The *Keep segments equal* and *Fix lengths* switches reproduce the applet's two checkboxes; this page adds a dashed guide through the dots and a Check button so you can read the result in words.

The live cut-the-knot page now carries a JavaScript illustration and no longer embeds the Java applet. A [30 December 2010 capture](https://web.archive.org/web/20101230171634/http://www.cut-the-knot.org/Curriculum/Geometry/HjelmslevTheorem.shtml) does embed `CODE="HjelmslevTheorem"` twice, once with `ShowNames=0` and once with `ShowNames=1`; the rules and options here come from that archive.

## The exact claim

The page states that if two segments are related by an [isometry](wiki:Isometry), then the midpoints of corresponding points are either all different and [collinear](wiki:Collinearity) or all coincide. It adds that the matching need only be [affine](wiki:Affine_transformation), and that any fixed mix works, not just halfway. That is [Hjelmslev's theorem](wiki:Hjelmslev%27s_theorem) and its generalisation.

> `M_i = r P₁ᵢ + (1 − r) P₂ᵢ`, with `r` fixed and `i = 0…10`.

The logic test measured all eleven dots at every one of the applet's 102 slider notches (0 to 1.01 in steps of 0.01) on forty shapes, plus thousands of other shapes with unequal, unrelated segments. The claim held in every one: the dots were collinear, or all on one spot. Nothing on the page needed correcting.

## Why one straight line is enough

A point at fraction `u = i/10` on a segment `AB` is `A + (B − A)u`. Put the two such points into the mix:

> `M(u) = r[A₁ + (B₁ − A₁)u] + (1 − r)[A₂ + (B₂ − A₂)u]`
> `= A_r + (B_r − A_r)u`

where `A_r = rA₁ + (1 − r)A₂` and `B_r = rB₁ + (1 − r)B₂`. This is the parametric form of the segment from `A_r` to `B_r`, so the dots cannot wander off its line. If `A_r` and `B_r` happen to be the same point, every dot is that point instead. Lengths and angles never enter the calculation, which is why an isometry is more than enough.

## The applet's two switches

*Keep segments equal* copies the applet's CheckAndUpdate: after you drag one end, the other segment's free end moves along its line until both segments have the same length. *Fix lengths* copies FixOnCircle: the end you drag stays on a circle around its partner, so that segment's length cannot change while you drag. In the Java applet that circle was removed when you let go; here the switch keeps the rule for pointer and arrow-key moves alike. The applet's number box allowed `r = 1.01` although the page only discusses `0 ≤ r ≤ 1`; that extra notch is kept and the claim still holds there.

:::tip
Try dragging A₂ onto B₁ and B₂ onto A₁ with the mix at 0.50: the two ends A_r and B_r merge, and all eleven dots collapse onto one spot.
:::
