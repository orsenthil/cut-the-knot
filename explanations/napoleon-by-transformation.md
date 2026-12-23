---
game: "This is a picture, not a game: three equal-sided triangles sit on the sides of another triangle, and their centres make a new equal-sided triangle."
howToPlay: Drag A, B, C or the fourth point P, or focus a point and use the arrow keys. Press the centre buttons to turn P, and Pop last to take a turn away.
---

Move a corner of the triangle and the three centre dots still form an equal-sided triangle. This page is a different kind of Napoleon port: instead of measuring the result, it lets you apply the very rotations that prove the theorem, one at a time, and watch a fourth point travel. The original cut-the-knot page still embeds its Java applet; this page redraws it with SVG. Bogomolny credits the proof to Hubert Shutrick, following Problem 22(a) of Yaglom's <cite>Geometric Transformations I</cite>.

## The picture on the page

On each side of `ABC` stand an [equilateral triangle](wiki:Equilateral_triangle): `ABC″` on `AB`, `BCA″` on `BC` and `CAB″` on `CA`. Their [centroids](wiki:Centroid) are `C′`, `A′` and `B′`. The page claims that these three centres always form an equilateral triangle, and the logic test measures the three sides and three angles on more than 180 triangles, including flat and very wide ones: the sides agree to within `10<sup>-8</sup>` of the drawing scale and every angle is 60°. The applet's random starting triangle is replaced by a fixed one here so every visit looks the same; the player can drag all four points anywhere.

The page says the erected triangles lie *outside* `ABC`. That is true for the corner order the applet generates, but dragging a corner past the others can reverse the order and put them inside; the centre triangle is still equilateral. Other Napoleon ports on this site show the same theorem with sliders, hinged pieces or complex numbers; here the point is to compose [Napoleon's theorem](wiki:Napoleon%27s_theorem) out of rotations.

## One turn carries one corner to the next

Press `C′`, `A′` or `B′` and the fourth point `P` makes a 120° [rotation](wiki:Rotation_(mathematics)) about that centre; the blue spokes show where it came from and where it went. The same turn moves `A` to `B` about `C′`, `B` to `C` about `A′`, and `C` to `A` about `B′`. The applet's Java canvas counts `y` downwards, so its `+1` rotation argument looks clockwise on screen; in ordinary mathematical coordinates it is the counterclockwise turn the page describes. The logic test transcribes the applet's `GeoSDoub.Rotate` and `Compute()` a second time and compares every apex, centre and rotated copy of `P` for all 121 sequences of up to four turns on dozens of triangles; they agree to floating-point round-off.

## Why the turns bring P home

The page's sequence is `A′ → B′ → C′`. A 120° turn three times is a full 360° turn, so the product should be the identity: the test moves `P` through all three cyclic orders and finds it exactly back where it started, while the reversed orders are not the identity. Put `P` on `B` and `B` stays put, just as the page says. Press only the first two buttons and their product is a single 240° turn about the remaining centre: `A′ → B′` fixes `C′`, and the test checks both the fixed point and the turn's matrix for all three pairs. Pop last simply removes the newest turn from the applet's stack; the disabled button at an empty stack is reproduced too.

## From a quadrilateral to 60 degrees

Now turn `C′` itself about `A′` into `P′`, then turn `P′` about `B′`: it lands back on `C′`. The two angles at `A′` and `B′` in the quadrilateral `C′A′P′B′` are 120°, and the two triangles are [isosceles](wiki:Isosceles_triangle), so their base angles are 30° each. Hence `∠A′C′B′ = 30° + 30° = 60°`, and the same argument at the other two centres makes `A′B′C′` equilateral. The page adds that the two-turn product can also be found where lines inclined 60° to `A′B′` through its ends meet; the test intersects those lines and checks that the point is `C′` on every triangle tried. Those are claims about the mathematics, not a win condition: this illustration has no winner and no losing move.

:::tip
Drop P on B, press A′, B′, C′ in that order, then press Pop last and watch the 240° turn about C′.
:::
