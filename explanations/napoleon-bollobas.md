---
game: "This is a picture, not a game: the three centre dots always make a triangle with three equal sides."
howToPlay: Drag A, B or C, or focus a corner and press the arrow keys. Tick names for the point labels, or emphasis to highlight the triangle of centre dots.
---

Move a corner and the yellow centre dots follow, yet the triangle they form keeps three equal sides. The old cut-the-knot page still embeds its Java applet; this is the same drawing in SVG, made for Bollobás's third proof of [Napoleon's theorem](wiki:Napoleon%27s_theorem). The brother applets tell the same story differently: one uses trigonometry on outward triangles, one hinges the pieces through 120°, and another repeats the idea on polygons with any number of sides. This one is about the six arrows in the [complex-number](wiki:Complex_number) proof.

## The exact claim on the page

Erect [equilateral triangles](wiki:Equilateral_triangle) A″BC, AB″C and ABC″ on the sides of any triangle ABC, all on the same side. Their [centres](wiki:Centroid) A′, B′, C′ are the yellow dots inside them. The page claims A′B′C′ is equilateral, whether the three new triangles point inward or outward. The Java applet always turns the far end of a side by 60° in the same sense: for one winding of ABC that points the three triangles inward, for the other winding outward. Turning the corners over therefore shows both families; the logic test mirrors every triangle to check the other one too.

## One turn of sixty degrees

Write `j = e^(iπ/3)` for a [rotation](wiki:Rotation_(mathematics)) through 60°. The page notes `j³ = −1` and `j = 1 + j²`. With `a = CA′`, `b = AB′` and `c = BC′`, a turn through 60° carries the radius of an erected triangle onto the next side, so `A′B = ja`, `B′C = jb` and `C′A = jc`. Switching on *emphasis* dims those six arrows and brightens the three sides of A′B′C′, which are the other three vectors in the calculation.

## Why the arrows close up

Walking round the triangle gives `a + ja + b + jb + c + jc = (1 + j)(a + b + c) = 0`. Since `1 + j` is not zero, `a + b + c = 0`. Then `j A′C′ − A′B′ = j(ja + c) + (jb + a) = (j² + 1)a + jb + jc = j(a + b + c) = 0`, so `A′B′ = j A′C′`: two sides of the centre triangle are equal and meet at 60°, which makes it equilateral. The logic test checks every one of these identities over 3,000 triangles, in both windings, and also checks that the three erected triangles are equilateral; all hold to floating-point error.

## One faithful quirk

The Java program skips its recalculation when a corner comes within two pixels of the far tip of the erected triangle on the opposite side (when A nearly lands on A″, for instance). The drawing then holds its old yellow centres while the corners keep moving. This page keeps that early return rather than quietly fixing it, and the test reproduces it against a second transcription of the bytecode. Neither version has a win or a loss: the status simply reports what the picture shows. The Reset button is a modern convenience; the original panel offered only the two checkboxes.

:::tip
Try dragging A onto the tip A″ opposite it: the yellow centres stop moving until you pull A more than two drawing units away again.
:::
