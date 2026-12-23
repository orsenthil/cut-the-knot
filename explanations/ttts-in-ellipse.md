---
game: "This is a picture to explore: three dots on an oval make three touching lines and a triangle around the oval."
howToPlay: Drag a dot along the oval, or drag a frame corner to change its shape. Focus a dot and use the arrow keys, then press Check the theorem.
---

Drag the touch points almost anywhere and the green crossings still share one straight line. The surprise is not a coincidence of this oval: the same statement works for every non-degenerate conic, and it is Pascal's theorem with its hexagon squeezed until three pairs of vertices meet.

## Touch points make a triangle around the oval

Each T point lies on the [ellipse](wiki:Ellipse). At Ti draw its [tangent](wiki:Tangent) ti, the line that just grazes the oval there. The three tangents meet in pairs to form a [triangle](wiki:Triangle) around the ellipse. In the picture Ai is opposite Ti: A1 is t2∩t3, A2 is t3∩t1 and A3 is t1∩t2. If the ellipse has centre `(cx, cy)` and half-widths `a, b`, its tangent at `(xT, yT)` is given by `(x−cx)(xT−cx)/a² + (y−cy)(yT−cy)/b² = 1`. The picture also draws the cevian AiTi; those three lines concur at the point labelled G. The tangent equation gives the corners A1, A2 and A3.

## The three crossings

The side A2A3 is exactly the tangent t1, A3A1 is t2 and A1A2 is t3. So each green crossing has two descriptions. For example, M1 is where chord T2T3 meets t1; M2 is where T3T1 meets t2; and M3 is where T1T2 meets t3. With all indices distinct, chord TiTj crossed with the remaining tangent tk gives the same three points as the intersections with the opposite side of the tangent triangle. These three crossings are always collinear. Projectively the claim holds for a circle and for an affine-stretched circle as well; in an ordinary finite picture the normalized collinearity error is below `1e−10`.

## Pascal's hexagon, squeezed flat

[Pascal's theorem](wiki:Pascal%27s_theorem) starts with six points on a [conic](wiki:Conic_section) and says that the three intersections of opposite hexagon sides lie on one line. Put two nearly coincident hexagon vertices at each Ti. One side of each pair becomes the tangent at Ti, while the side joining neighbouring pairs becomes a chord. The alternating tangent/chord sides are exactly those needed to produce M1, M2 and M3 in the limit. That is the coalescing-hexagon explanation: shrinking the pairs toward the three touch points gives exactly those crossings.

## When a crossing runs off the page

The word “always” needs one finite-plane qualification. If a chord happens to be parallel to the remaining tangent, their ordinary intersection does not exist; projectively, it is a point at infinity, and collinearity still makes sense. Near-parallel lines can be too ill-conditioned to draw reliably, and coincident touch points can do the same, so the picture hides the cevians, crossing dots and result line in those cases. The geometry has not failed there; there is simply no finite crossing to draw.

:::tip
Try sliding T1 close to T2, then apart again: watch the tangent triangle, cevians and green line disappear, then return with the crossings still on one line.
:::
