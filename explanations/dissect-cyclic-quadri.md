---
game: "This is a picture, not a game: four corners on a circle and a point P are joined to four cut points to make four smaller shapes, and we watch which of them sit on their own circles."
howToPlay: "Drag any labelled point, or focus it and use the arrow keys. Press Perpendicular feet to try the article's cut, or tick the boxes to show names, angle marks and hint circles."
---

Move P anywhere and you can still choose four cuts that make every small shape cyclic. The live cut-the-knot page still embeds the original Java applet; the claims below come from that page's article, and the logic test checks them on thousands of random shapes.

## Four shapes from one point

The corners A, B, C, D lie on one [circle](wiki:Circumcircle). Cut points R, M, N, Q lie on the side lines AB, BC, CD, DA. Connecting them to P gives BRPM, CMPN, DNPQ and AQPR. A four-sided shape is [cyclic](wiki:Cyclic_quadrilateral) exactly when its two opposite angles add to 180 degrees; the green outlines in the picture mark the pieces that pass this test.

## Why perpendicular feet always work

The page claims that for *any* P, the feet of the [perpendiculars](wiki:Perpendicular) from P to the four side lines make all four shapes cyclic. Take BRPM: PR is perpendicular to AB and PM is perpendicular to BC, so the angle at P is the supplement of the angle at B. The same happens at the other three corners, so every pair of opposite angles adds to 180 degrees. The logic test confirms all four shapes on over 8,000 random cyclic quadrilaterals and points P, to better than one part in ten million.

## Fixing one cut point fixes the rest

The article gives a second way: fix N on CD. The circle through C, N and P meets BC again at one point M, which makes CNP + CMP = 180 degrees. Then the circle through B, M and P fixes R with BMP + BRP = 180 degrees, and the circle through A, R and P fixes Q. Because BMP is the supplement of CMP, the last shape DNPQ turns out cyclic automatically. The test checks that construction on more than 2,000 cases; the three angle identities hold and DNPQ closes up every time.

## Cut points inside the sides

Points on the extended side lines always exist, but points strictly inside all four sides need more work. With X = AD ∩ BC and Y = AB ∩ CD, the article ends with the condition that P must lie outside the circles through ABX and BXY; earlier in the same text it says BCY, so the two wordings are not identical. This port checks the always-exists claim above, not that locus. Its dragged cut points stay on the sides like the applet's, while Perpendicular feet may place a cut point on an extended line, exactly as the page's construction requires. The applet's panel had only the three Show boxes; the buttons here are additions for exploring the picture.

:::tip
Try Perpendicular feet, then drag P far away: the four pieces stay cyclic. Press Build from N afterwards to see that the same cuts come back from that one side point.
:::
