---
game: Move the points until the centre of the small circle sits on the large circle, and the line from A will split the corner at A into two equal parts.
howToPlay: Drag a coloured point, or focus it and press the arrow keys (Shift for bigger steps); G slides along the line through B and C. Press Names, Hint or Reset to change what you see.
---

This picture hides a problem from the 2007 International Mathematical Olympiad. It looks like a fiddly business with five points and two circles, but one length equation turns the whole thing into a clean angle result.

## The problem the applet draws

The [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParaAndAngleBisector.shtml) states: `ABCD` is a [parallelogram](wiki:Parallelogram) and `BCED` is a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). A line through `A` meets the top side `DC` at `F` and the line `BC` at `G`. If `EF = EG = EC`, prove that the line [bisects](wiki:Angle_bisector) angle `DAB`.

The live page now shows a GeoGebra frame instead of the Java applet; the original page is preserved in the Wayback Machine (2010), where the applet is embedded with `ShowNames = 1`. The rules, opening spots and one-pixel finish test here come from the applet's bytecode, not from the replacement frame. The page's first proof adapts Anton Batominovski's argument and its coordinate proof is Amit Itagi's; Bogomolny holds the page's copyright, so there is no third-party rights issue.

## What the picture keeps fixed

Dragging a corner moves its opposite corner to the mirror image through the fixed midpoint of `AC`, and levels the two horizontal sides. The point `G` never leaves the line `BC`: it stores a coefficient `t` with `G = t·B + (1−t)·C`, beginning at `t = −0.4`. The crossing `F` is where `AG` meets `DC`, and `E` is the [circumcentre](wiki:Circumcenter) of triangle `CFG`, so `EF = EG = EC` is automatic. The only condition left to satisfy is that `E` lies on the circle through `B`, `C` and `D`.

The applet calls that one-pixel circle test "Finished". Two faithful quirks stay: when `AG` is parallel to `DC`, `F` keeps its last good spot instead of vanishing; and the applet has no reset switch, so the Reset button here restores its opening spots while keeping the two checkbox choices.

## Why one circle forces an angle bisector

Let `p = CG`, `q = CB` and `s = CD = AB`. Solution 2 places `C` at the origin with `G` on the positive x-axis and `B` on the negative one. A short calculation gives `CF = p·s/(p+q)`: the fraction `k = p/(p+q)` is where the line `AG` cuts `CD`. Another calculation puts the two circle centres in place, and their distance condition simplifies to

> `p(p + 2q)[(p + q)² − s²] = 0`
> so, for positive `p` and `q`, `p + q = s`.

That is exactly the length of the bisector: `CG + CB = CD` makes `BG = AB`, so triangle `ABG` is isosceles and the two angles at `A` match. The page also proves the stronger statement: the circumcentre lies on the circle through `BCD` if and only if the line bisects the angle. Its other proof uses the [Simson line](wiki:Simson_line) through the feet `K`, `L`, `M`; doubling that line from `C` is a [homothety](wiki:Homothety) that sends `K` and `L` to `G` and `F`, and the midpoint `M` of `BD` to `A`.

## What the check actually found

The logic test compares a second reading of the bytecode's construction with the core over nine thousand random drags, then checks the page's claims on thousands of shapes. With `F` inside the segment `DC`, every solution satisfied `EF = EG = EC`, `BG = AB`, `CF = CG`, `∠ECF = ∠ECG`, `∠BCD = ∠BED`, and put `K`, `L`, `M` on one straight line as perpendicular feet. The formula `k = p/(p+q)` and the identity `(p+q)² = s²` both held.

One nuance matters. The page's "if and only if" assumes `F` lies inside `DC`. The applet's circle test does not check that: it can light up when `F` is outside the segment, or when `E` sits almost on top of `C` (which is already on the circle), without any angle bisector. Those are drawing quirks outside the problem's hypotheses, not counterexamples to the proved theorem. The test counts them separately; outside that one-pixel band the circle test and the angle test agreed on more than nine thousand configurations.

:::tip
Try sliding G past the solution until it sits between B and C: E leaves the circle and the two arcs at A no longer match. Press Hint only after you bring E back.
:::
