---
game: "This is a picture, not a game: three half-circles make a shoemaker's knife, with one round circle tucked beside the upright line through C."
howToPlay: Drag point C along the bottom line, or focus it and press the arrow keys. Tick the boxes for point names or helping lines, and press Reset to start over.
---

Slide C along AB and the upright line, the tucked-in circle and the sloping segment DE all change. The bottom segment AC changes too — yet DE is always exactly as long as AC. The reason is two short calculations sharing one radius.

## The twin circle beside the upright line

An [arbelos](wiki:Arbelos) is the region inside the big [semicircle](wiki:Semicircle) on AB after the semicircles on AC and BC are cut away, all three on the same side of AB. Let L be the line through C perpendicular to AB. To the right of L sits a lobe bounded by L, the semicircle on BC and part of the big semicircle. The [circle](wiki:Circle) drawn there, call it S, is [tangent](wiki:Tangent_(geometry)) to all three boundaries: it touches L, it touches the BC semicircle from outside, and it touches the big semicircle from inside. Write `a = AC/2`, `b = BC/2` and `R = AB/2`, so `R = a + b`. Let G be the centre of the BC semicircle, H the centre of the big semicircle, F the centre of S and `r` its radius. All of this needs C strictly between A and B, so that `a` and `b` are both positive; at an endpoint one semicircle vanishes and there is no lobe and no twin circle.

## Pythagoras finds the radius

Let M be the foot of the perpendicular from F to AB, and write `y = FM`. Because S touches L, `CM = r`, and so `GM = b - r`. The two tangencies give `GF = b + r` and `FH = R - r = a + b - r`, while `HM = |b - a - r|`. Triangles FGM and FHM are right-angled at M, so the [Pythagorean theorem](wiki:Pythagorean_theorem) gives

> `(b + r)&sup2; = y&sup2; + (b - r)&sup2;` &nbsp; and &nbsp; `(a + b - r)&sup2; = y&sup2; + (b - a - r)&sup2;`.

The first equation simplifies to `y&sup2; = 4br`. Subtracting it from the second leaves `4br = 4a(b - r)`, and solving gives `r = a*b / (a + b)`, with centre height `y = 2*sqrt(b*r)` above AB. No bigger circle fits in the lobe: for any circle of radius `&rho;` fitting there, combining “outside the BC disk” with “inside the big disk” and using that its centre is at least `&rho;` to the right of L forces `&rho;*(a + b) &le; a*b`, with equality only for the circle tangent to all three boundaries.

## Similar triangles make DE match AC

Let D be the point where S touches the BC semicircle, so D lies on GF with `GD = b` and `DF = r`. The diameter of S through D is the line FED, and E is where it meets L. Write `w = DE`. Triangles FGM and ECG are both right-angled and share the angle at G, so they are similar by [similarity](wiki:Similarity_(geometry)). Hence `GF/GM = GE/GC`. Since D sits between G and E, `GE = GD + DE = b + w`, and `GC = b`, so

> `(b + r) / (b - r) = (b + w) / b`, &nbsp; which rearranges to &nbsp; `r = b*w / (2*b + w)`.

Now the two expressions for `r` must agree: `a*b / (a + b) = b*w / (2*b + w)`. Cancelling `b` and cross-multiplying gives `2*a*b = b*w`, so `w = 2*a`. But `2*a = AC`, and therefore `DE = AC`, wherever C sits between A and B.

## The twin on the other side

Swap the sides and the same calculation gives the circle in the left-hand lobe, tangent to L, to the semicircle on AC and to the big semicircle. Its radius is again `a*b / (a + b)` — the same size — but its centre height is `2*sqrt(a*r)` instead of `2*sqrt(b*r)`. So the two lobes hold equal largest circles, Archimedes' twins, sitting at the same height only when `a = b`, that is, when C is the midpoint of AB. The construction with D and E uses the right-hand twin, which is why S is drawn on the BC side.

:::tip
Try C very close to B: AC is nearly the whole of AB, so DE becomes nearly as long, while the twin circle shrinks towards nothing and E climbs high above the big arc. Try C close to A instead and both lengths shrink towards zero together.
:::
