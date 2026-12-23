---
game: Move the corners of a triangle and switch on its special points, lines, circles and triangles to see how they fit together.
howToPlay: Drag A, B, C or P, or focus a dot and press the arrow keys. Pick a family and tick the elements you want to see.
---

A triangle has far more than three interesting points. Draw its medians and they meet at the centroid; draw the perpendicular bisectors and they meet at the circumcenter; the altitudes meet at the orthocenter, and the angle bisectors at the incenter. Tick them all and you can see these lines concur, however you drag the corners. The explorer goes further: it can measure each element not in `ABC` but in a triangle made out of `ABC`, and the same name then means a different point. That is why the page says some elements play a double role.

## One point, several names

The [medial triangle](wiki:Medial_triangle) joins the midpoints of the sides. Choose it in the family menu and look at the centres:

- its [orthocenter](wiki:Orthocenter) is the [circumcenter](wiki:Circumcenter) of `ABC`;
- its circumcenter is the [nine-point center](wiki:Nine-point_circle) of `ABC`;
- its incenter is the [Spieker center](wiki:Spieker_center);
- its centroid is the same centroid. (A homothety from the centroid does all of this at once.)

The logic test drags hundreds of triangles through the same identities and finds them exact to a millionth of a drawing unit, so these are not coincidences of the starting picture.

## Triangles made from triangles

Three more families are built from `ABC`:

- The [anticomplementary triangle](wiki:Anticomplementary_triangle) is the one whose medial triangle is `ABC`. Its incenter is the [Nagel point](wiki:Nagel_point) of `ABC`, and its orthocenter is the De Longchamps point.
- The [tangential triangle](wiki:Tangential_triangle) is cut by the tangents to the circumcircle at `A`, `B` and `C`. The circumcircle of `ABC` is its incircle, so its incenter is again the circumcenter.
- The [excentral triangle](wiki:Excentral_triangle) joins the three excenters. The incenter of `ABC` is its orthocenter, and `ABC` is its orthic triangle.

The Gergonne point is the meeting point of the lines from each corner to the touch point of the incircle, and the Nagel point the same with the excircles; tick the Gergonne or Nagel lines to watch them concur.

## The pedal family

Drag `P` and drop perpendiculars to the three sides: their feet form the [pedal triangle](wiki:Pedal_triangle) of `P`. Choose Pedal in the family menu and every element is measured in that triangle instead. Three positions are special, and the test checks all three:

- `P` at the circumcenter gives the medial triangle;
- `P` at the orthocenter gives the orthic triangle (the altitude feet);
- `P` at the incenter gives the touch points of the incircle &mdash; the Gergonne triangle.

## Circles that kiss

The nine-point circle passes through the three midpoints, the three altitude feet and the three midpoints of `AH`, `BH`, `CH`; its radius is half the circumradius. It is tangent to the incircle and to all three excircles &mdash; [Feuerbach's theorem](wiki:Feuerbach_point). Tick the Feuerbach point and the 9-point circle, then the incircle: the marked point stays on both circles as you drag. `O`, `G`, `H` and the nine-point center `N` always lie on one line, the [Euler line](wiki:Euler_line), with `HG = 2·GO`.

## About this port

This is the menu-driven explorer from cut-the-knot's Triangle Geometry page, the applet called Tri (its window says "Triangle's Treasures"). It is not any of the other triangle applets that share the Tri name in the archive &mdash; Triangle, Triangles, Triangle Chain, Tricky Quickie and the rest already have their own pages here. The original has 67 switches in four menus; this port keeps 36 of them, the ones whose constructions are fully checked, and the seven family entries of its WRT menu. The applet's Excentral family is filled in but never drawn (a leftover in its code); this port draws it. Everything runs on the same shared SVG geometry helper, with no Java and no plugins.

:::tip
Switch on the circumcircle and the incircle, then choose Tangential: the two circles swap roles. What happens to them when you choose Medial instead?
:::
