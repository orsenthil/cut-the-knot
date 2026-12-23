---
game: Look at a lantern made of little triangles wrapped around a can, and find out how much surface it has; there is nothing to win.
howToPlay: Drag the lantern to spin it and change N and M. Right-click a triangle, or tick &ldquo;Tap removes triangles&rdquo;, to open a window in it.
---

It seems safe to say that if flat triangles with their corners on a curved surface get closer and closer to it, their total area gets closer to its [area](wiki:Surface_area). Hermann Schwarz showed around 1880 that it need not. His example is the [Schwarz lantern](wiki:Schwarz_lantern).

## Adding up the triangles

Cut a cylinder of radius `R` and height `H` into `M` rings. Mark `N` evenly spaced points on every rim, turning each rim by half a step, `&pi;/N`, from the one below. Joining them gives `2N` triangles in each ring, `2MN` in all, every one [isosceles](wiki:Isosceles_triangle) and all the same. Half the base is `R sin(&pi;/N)`. The height of a triangle is the longest side of a right triangle with legs `H/M` (up the ring) and `2R sin&sup2;(&pi;/2N)` (how far the middle of the base lies inside the wall). So

> `S = 2MN &middot; R sin(&pi;/N) &middot; &radic;((H/M)&sup2; + 4R&sup2; sin&#8308;(&pi;/2N))`

The picture has `R = &frac12;` and `H = 1`, as the applet did, so its cylinder has side area `&pi;`. Bogomolny&rsquo;s page [The Schwarz Lantern Explained](https://www.cut-the-knot.org/Outline/Calculus/SchwarzLantern.shtml) takes `R = H = 1`, where for large `N` the sum is close to `2&pi; &radic;(&pi;&#8308;M&sup2;/4N&#8308; + 1)`. That shortcut is always too big, by less and less as the lantern gets finer.

## The shape closes in

No point of the lantern is farther from the cylinder than `R(1 &minus; cos(&pi;/N))`, and the middle of each level edge is exactly that far: this is the [Hausdorff distance](wiki:Hausdorff_distance) between them. It does not involve `M` at all, so a growing `N` is enough. The volume inside (with flat lids) ignores `M` too:

> `V = N R&sup2; H sin(&pi;/N) (1 + 2 cos(&pi;/N)) / 3`

and it tends to the cylinder&rsquo;s `&pi;R&sup2;H`.

## The area need not

Area depends on which way the triangles face. Each leans away from the wall by an angle whose tangent is `2R sin&sup2;(&pi;/2N) &middot; M/H`, roughly a fixed multiple of `M/N&sup2;`. Many thin rings fold the surface like an accordion. As `N` and `M` grow:

- if `M/N&sup2; &rarr; 0`, the area tends to the cylinder&rsquo;s;
- if `M = cN&sup2;`, it tends to `2&pi;RH &radic;(1 + (&pi;&sup2;Rc/2H)&sup2;)`, which is bigger, and by choosing `c` you can have any limit above the cylinder&rsquo;s area;
- if `M/N&sup2; &rarr; &infin;`, it grows without end.

The explaining page says that to approximate the *surface* of the cylinder, `M/N&sup2;` must tend to `0`. That is true of its *area* only: the surface itself closes in whatever `M` does. Also, the cylinder&rsquo;s area is the lowest possible limit, not the lowest possible area: `910` of the `2300` lanterns you can build here are smaller than the cylinder (`N = 5, M = 1` has area `2.95`). For a fixed `N`, each extra ring adds area.

## The applet and this version

The ranges of `N` and `M`, the starting spin, throwing the lantern by dragging, zooming (drag with Alt or the middle button), removing a triangle by right-clicking its front, and the three ways of drawing are the applet&rsquo;s. A new `N` or `M` builds a new lantern in the starting view. The applet&rsquo;s code makes a &ldquo;Show area&rdquo; box but never puts it on screen; the areas written under the picture are an addition. So are the buttons, keyboard and tap controls and limits on zooming. Where folds overlap, a click here takes the triangle in front, while the applet&rsquo;s code takes the one farthest back. With reduced motion switched on, the lantern does not keep spinning.

With the keyboard, select the picture: arrows turn it, `+` and `&minus;` zoom, and Enter removes or returns the triangle at the centre.

:::tip
Both `N = 5, M = 25` and `N = 7, M = 49` have `M = N&sup2;`: their areas are `2.42` and `2.54` times the cylinder&rsquo;s, on the way to `2.66`. Then set `M = 50` and compare `N = 5` (`4.56` times) with `N = 50` (`1.00`).
:::
