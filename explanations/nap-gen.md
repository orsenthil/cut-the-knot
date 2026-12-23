---
game: "This is a picture, not a game: a triangle ABC has three more triangles standing on its sides, and the three lines from the corners to their tips sometimes meet at one spot."
howToPlay: Drag any of the six dots, or focus one and use the arrow keys. When the lines meet, the green dot and the matching angles appear and the eyes open wide.
---

Three triangles stand on the sides of ABC; call their tips A&#8322;, B&#8322; and C&#8322;. Drag one tip and the other two follow, and the three lines AA&#8322;, BB&#8322;, CC&#8322; swing about. Most of the time they miss each other. The interesting part is when they do not. One note first: the original cut-the-knot page for this applet could not be found, so everything below comes from the applet&rsquo;s own code and from what the logic test checked; nothing here is quoted from that page.

## Kiepert&rsquo;s isosceles

In the first setting the applet builds the other two tips so that the three small triangles A&#8322;BC, B&#8322;CA and C&#8322;AB are [similar](wiki:Similarity_(geometry)) and turned the same way: each has the same angle at its first corner and the same ratio of the two sides next to it. The test confirms this after every drag. Now make the tip you drag [isosceles](wiki:Isosceles_triangle), so it sits on the line that cuts BC in half at a right angle. The other two small triangles turn out isosceles too, and the three lines meet. That is Kiepert&rsquo;s theorem. The test confirmed it on 2000 random triangles with random base angles, on both sides of BC. It also tried many tips that were clearly not isosceles and found none where the lines meet, so in practice you can find the meeting only along that one line.

Choose a base angle of exactly 30 degrees, on the outside of every side or on the inside of every side, and the three tips themselves form an equilateral triangle. That is [Napoleon&rsquo;s theorem](wiki:Napoleon%27s_theorem), which gives the applet its name; the test confirmed it numerically for both sides.

## Isogonal conjugates

The second setting works with angles. A tip is slid along a line until an angle at a corner of ABC matches another. The picture marks the three pairs: at each corner the angle between a side and one tip&rsquo;s line equals the angle between the other side and the other tip&rsquo;s line. Whenever all three pairs are equal, the lines AA&#8322;, BB&#8322; and CC&#8322; are [concurrent](wiki:Concurrent_lines). This is Jacobi&rsquo;s theorem, a generalization of Kiepert&rsquo;s, and the test confirmed it over thousands of random drags. A quirk of the applet: each drag restores only two of the three pairs and leaves the third as it was, so whether the lines meet depends on what you did before. The test found all three pairs equal after about two sequences of drags in three, and the start position is not one of them.

## The third setting

The applet&rsquo;s own code calls the third setting &ldquo;Morley&rdquo;; its button says &ldquo;3rd kind&rdquo;. It slides tips so that three other pairs of angles match, with the two angles of each pair at different corners. The test found that after every drag at least two of the three marked pairs are equal, and that the three lines meet only at special positions, along curves rather than everywhere. It also tried every combination of tips on the 18 trisector lines of a triangle (the trisectors and their turns by 60 and 120 degrees) and none fits these angle pairs. So this setting does not draw Morley&rsquo;s triangle, and this page does not claim it does.

The real [Morley&rsquo;s theorem](wiki:Morley%27s_trisector_theorem) says that the six trisectors of the angles of any triangle meet, next to each side, in three points that form an equilateral triangle. The test checked it on hundreds of random triangles, using its own construction.

## What the picture will not do

If you drag until two lines are almost parallel, the applet&rsquo;s rule for crossing lines gives up (it needs the lines to differ by more than one unit) and the points become undefined for good; this page says so and offers Reset. The &ldquo;lines meet&rdquo; test is the applet&rsquo;s: the three crossings must add up to a triangle of perimeter under 6 pixels.

:::tip
Pick Kiepert&rsquo;s isosceles, drag A&#8322; across the stage and watch the eyes: they open wide only along one line. Then try Isogonal conjugates: after a few drags the eyes often stay open wherever you drag a tip, but a drag of A, B or C can close them again.
:::
