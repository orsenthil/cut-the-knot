---
game: "Move the blue point around its circle and watch the triangle's special centres line up in surprising ways; there is nothing to win or lose."
howToPlay: Drag P, or focus it and press the arrow keys (Shift for bigger steps). Press the three Show buttons to reveal the labels and marks, and Reset to put P back.
---

The original applet is a droodle about a triangle whose angle at P is fixed by a circle. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/PTOHI120.shtml) now shows a still image instead of the Java applet; an archived 2009 copy of that same page does embed `PTOHI120.class` at 500 by 450 pixels. The rules and switches below come from the applet's bytecode, and the explanation from the page's own text.

## One circle, only two angles

The applet fixes `Q` and `R` on a horizontal line, builds the equilateral apex `Pp` above them, and draws the [circumcircle](wiki:Circumcircle) of that equilateral triangle. The only draggable point, `P`, is glued to this circle, so the angle at `P` can only be:

> `120°` when P is on the short arc toward Pp (the starting position),
> `60°` when P is on the long arc on the other side of QR.

Those are the two cases on the page. The *Show premises* button reveals the circle and the equilateral triangle that make them inevitable. *Show names* prints `P Q R H O T I`, using the applet's own letter `T` for the point the page calls `N`.

## Why the right angle appears

Let `H`, `O` and `I` be the [orthocenter](wiki:Orthocenter), [circumcenter](wiki:Circumcenter) and [incenter](wiki:Incenter) of triangle `PQR`. The [Euler line](wiki:Euler_line) `OH` also holds the [nine-point centre](wiki:Nine-point_circle) `N`, halfway between `O` and `H`. The page argues:

> `PO = R` and `PH = 2R·|cos(angle QPR)|`.
> At 60° or 120° this gives `PH = R = PO`.

So triangle `PHO` is isosceles. The foot from its apex `P` to the base `OH` is therefore also the midpoint of `OH`: the applet's `T` is `N`, and `PT ⟂ OH`. The logic test confirmed all three equalities and the midpoint identity on more than 9,000 positions on the circle, with the largest error below `1e-6` board units.

## The incenter's two answers

The lines `PH` and `PO` are mirror images in a pair of angle bisectors at `P`: `PI` bisects one of the angles they form, a property called [isogonal](wiki:Isogonal_conjugate). That leaves two possibilities, and the page's two cases take one each:

> `120°: PI ∥ OH and PI ⟂ PN` — the two lines are distinct.
> `60°: I lies on PN` — the incenter line and the nine-point line coincide.

Both were swept over the whole circle: the sine of the angle between `PI` and `OH` stayed below `1e-6` in the 120° case, and the distance from `I` to `PT` stayed below `1e-6` in the 60° case. The *Show statement* button draws the right-angle corners at `T` and the equal-length ticks on `PO` and `PH` that make the isosceles argument visible.

## What the picture does not say

`PT ⟂ OH` is true by construction here: the applet defines `T` as the foot of the perpendicular from `P` to `OH`, not as the nine-point centre. The surprising part is that this foot *lands on* `N`. Off the circle that fails: for `P = (250, 100)` the two points are about 71 board units apart, even though `PT` is still perpendicular to `OH`. Three spots on the circle also need care: at `P = Q` or `P = R` the triangle collapses; at the equilateral apex `O` and `H` coincide, so there is no Euler line direction; and at the symmetric 120° spot `T` falls on `P`, so the line `PT` has no length.

The applet also keeps two harmless leftovers: a `Show120` flag and a point `Z` that are set but never used, and it builds the orthocenter by averaging three altitude crossings instead of taking just one. This port keeps the averaging. The Java panel has no reset switch; the Reset button here is an addition that restores `P` without changing the three Show choices.

:::tip
Try dragging P slowly from the starting spot down past Q: watch the status change from "PI runs alongside OH" to "I sits on PT" as the angle switches from 120° to 60°.
:::
