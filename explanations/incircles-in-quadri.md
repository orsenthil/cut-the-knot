---
game: "This is a picture, not a game: a four-sided shape holds four circles, one inside each triangle made by a diagonal."
howToPlay: Drag the corners A, B, C and D, or focus a corner and use the arrow keys. Press AC or BD to swap which two circles you see.
---

Move a corner and the circles grow or shrink. Yet if the two circles on one diagonal meet, the two on the other diagonal meet too. Here is why. The old article still explains this, but its live page shows a GeoGebra picture instead of the Java applet: a [2007 Internet Archive snapshot](https://web.archive.org/web/20070713211504id_/http://www.cut-the-knot.org/Curriculum/Geometry/IncirclesInQuadri.shtml) of the same URL embeds `&lt;APPLET CODE="IncirclesInQuadri"&gt;`, so the article and the applet do belong together.

## Four triangles, four circles

The diagonal AC cuts the quadrilateral into triangles ABC and ADC. The diagonal BD cuts it into BCD and BAD. Each triangle has an [incircle](wiki:Incircle), drawn in the colour of the selected pair. Two circles on the same diagonal can meet only at the diagonal itself: their centres sit on opposite sides of it, on a line through their two tangent feet.

## The gap between the feet

From a corner, the two [tangent](wiki:Tangent) segments to a circle are equal. So in triangle ABC the circle touches AC at a distance `(AB + AC &minus; BC)/2` from A, and in ADC it touches AC at `(AD + AC &minus; CD)/2` from A. Subtracting gives the gap between the two feet on AC:

> `gap = |AB + CD &minus; BC &minus; AD| / 2`

The two feet on BD have exactly the same gap. The logic test checks this formula on thousands of shapes and finds it matches the circle construction to about `1e-9` times the size of the drawing.

## One condition, two pairs

Since both gaps are the same number, the two circles on AC meet exactly when the two on BD meet: their feet must coincide, which means `AB + CD = BC + AD`. That equality is [Pitot's theorem](wiki:Pitot_theorem): it characterises a [quadrilateral that can be drawn around a circle](wiki:Tangential_quadrilateral). The claim on the old page is confirmed. One small quirk is kept from the applet: it reports a touch when the feet are strictly less than 3 drawing units apart, so a shape whose sides almost add up can still light up both pairs.

## A triangle hiding in the shape

Let the incircle of [triangle](wiki:Triangle) ABC touch BC at X. Pull D towards X and the quadrilateral becomes the triangle twice over: the circles of ABX and ACX are the last two from the AC pair. The same gap formula gives zero, so those two circles touch on AX. The logic test checks this on thousands of random triangles and finds it true in every one.

:::tip
Press **Make sides add up** and watch both pairs touch; then drag any corner a little and see both pairs let go together.
:::
