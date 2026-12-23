---
game: Move a dot around a circle and switch on lines to watch the trig functions appear.
howToPlay: Drag the dot, or focus it and use the arrow keys. Tick the names, press Start or Stop, and choose + or &minus; for the way it turns.
---

Every line on the picture has a length that is one of the [trigonometric functions](wiki:Trigonometric_functions) times the radius. Move the point and the lines change, but their ratios stay tied to the angle.

## A triangle inside a circle

Start with a [right triangle](wiki:Right_triangle) whose hypotenuse `c` is the radius. Its legs are `a` (opposite the angle) and `b` (next to it). Similar triangles have the same shape, so these ratios depend on the angle alone: `a/c = sin &alpha; = cos &beta;`, `b/c = sin &beta; = cos &alpha;`, where `&alpha; + &beta; = 90&deg;`. The ratios are `tan &alpha; = a/b`, `cot &alpha; = b/a`, `sec &alpha; = c/b`, `csc &alpha; = c/a` and `versin &alpha; = (c - b)/c`.

## Tangents make the other lines

Draw a tangent at the point P and at the right-hand end of the horizontal diameter. Where those tangents meet the axes, they cut out lengths `r&thinsp;tan &alpha;`, `r&thinsp;cot &alpha;`, `r&thinsp;sec &alpha;` and `r&thinsp;csc &alpha;`. The short gap from the right-hand point to the foot of P is `r(1 - cos &alpha;)`, the versine. At 0&deg;, 90&deg;, 180&deg; and 270&deg; one of the lines has no end to draw, because that function is undefined there.

## Angles beyond a quarter turn

As the point keeps turning, the definitions have to work past 90&deg;. The rules are: sine and cosine repeat every `2&pi;`, tangent and cotangent every `&pi;`; `sin(&alpha; + &pi;/2) = cos &alpha;`, `cos(&alpha; + &pi;/2) = -sin &alpha;`, `sin(&alpha; + &pi;) = -sin &alpha;` and `cos(&alpha; + &pi;) = -cos &alpha;`. Sine, tangent and cotangent are odd; cosine is even. That last fact is why `versin(-&alpha;) = 1 - cos &alpha;` is true: `cos(-&alpha;) = cos &alpha;`, so the versine is the same for both signs. Secant and cosecant are `1/cos &alpha;` and `1/sin &alpha;`.

## How fast the lines change

These are the [sine](wiki:Sine) and [cosine](wiki:Cosine) derivative rules: `sin' &alpha; = cos &alpha;` and `cos' &alpha; = -sin &alpha;`. Choosing &minus; draws the complementary arc rather than a clockwise turn.

:::tip
Try 30&deg;, 60&deg; and 90&deg; with all seven lines on. Which lengths swap over, and which one disappears at 90&deg;?
:::
