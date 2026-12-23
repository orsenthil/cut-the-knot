---
game: Four circles stand in a ring, each touching its two neighbours, and all four touching points sit on one big circle.
howToPlay: Drag the four blue dots around the circle, or focus one and use the arrow keys. Tick the boxes to show the names, the centres or the tangents, and press Reset to start again.
---

Four points on a circle, the tangents at them, and four circles fitted into the corners: however you drag the points, the small circles stay in a ring and their touching points stay on the big circle. This is the applet the page *Four Touching Circles II* once showed, to illustrate a theorem of Hubert Shutrick's. It is the other Shutrick applet: `shutrick-simson` ports the one about two [Simson lines](wiki:Simson_line) and the circle through M, S, V, T, while this one is about four touching circles. They are separate archives (`Shutrick.zip` holds `ShutrickCanvas`, `ShutrickPanel`; `ShutrickSimson.zip` holds its own three classes) with separate cut-the-knot pages. The live page no longer embeds the Java applet; the picture here follows the 2010 Wayback Machine copy that did.

## Tangents make the circles

Take four points A, B, C, D on a circle. The [tangent](wiki:Tangent_lines_to_circles) at A and the tangent at B meet at a point we call AB, the tangents at B and C meet at BC, and so on. Now draw the circle centred at AB through A and B, the one centred at BC through B and C, and the other two. Because AB lies on the tangent at A, the radius OA is perpendicular to A–AB, so the right triangle O–A–AB gives

> `OAB² = OA² + AAB² = R² + r²`

where R is the big radius and r the small one. That is exactly the condition for the two circles to cross at right angles: every small circle is orthogonal to the big one.

## Four circles that touch

At B the centres AB and BC both lie on the tangent line at B, so the two circles share the point B and their tangents there are the same line: they touch. The same happens at C, D and A, so the four circles form a chain, and the touching points A, B, C, D lie on the big circle. That is the special case of the page's theorem (A) that the applet can draw: four circles each touching its neighbours, with concyclic touching points. The applet always draws this special case, because the four points are fixed to the circle.

## Even or odd touches

Four circles can touch in a ring with each touch being an *outside* touch (neither circle contains the other) or an *inside* touch. The page theorem says the touching points are concyclic, then corrects itself: it holds only when the number of outside touches is even, and fails when it is odd. In the applet's drawings the number of outside touches is always 0, 2 or 4 &mdash; the logic test saw only those on 10,080 drawings &mdash; so the touching points never fail to be concyclic. To see the odd case, the test builds a ring of four circles with three outside touches and one inside touch and solves for the last touch; its four touching points are measurably off any circle. The page's reason is an angle chase: writing the angles of the quadrilateral of touching points as sums and differences of the angles each small circle makes with the common tangents, an even number of outside touches keeps the signs paired, and α<sub>1</sub> + α<sub>3</sub> = α<sub>2</sub> + α<sub>4</sub> follows; one sign flipped breaks it.

## Pitot and the tangential quadrilateral

The quadrilateral AB BC CD DA has each side on a tangent to the big circle, so the big circle is its [incircle](wiki:Tangential_quadrilateral). From each vertex, the two tangent lengths are equal, so when every touch is an outside touch the sums of opposite sides agree: the [Pitot theorem](wiki:Pitot_theorem). The page's elementary proof of the touching-circles theorem uses exactly this: the quadrilateral of centres has equal opposite sums, which is what a quadrilateral with an incircle has. The test confirms the identity on all 2,040 of its drawings with four outside touches, and confirms that the big circle is tangent to all four sides.

:::tip
Tick Centres and drag one point round: watch the dashed radii stay perpendicular to the big circle, and the four touching points stay on it. Tick Tangents to see the common tangent at each touch &mdash; it is the tangent to the big circle there.
:::
