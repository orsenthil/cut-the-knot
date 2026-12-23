---
game: Pick a point in the Mandelbrot picture to see the Julia set it names.
howToPlay: Click anywhere on the left picture, then adjust the iteration limit to sharpen both views.
---

Every point of one fractal picture names a different fractal picture. The Mandelbrot set is an index of Julia sets.

## One iteration, two starting points

For `f_c(z) = z² + c`, the Mandelbrot set fixes `z₀ = 0` and varies c. The Julia set fixes c and varies `z₀`. Colour each point by the number of steps before `|z| &gt; 2`; that escape radius is safe because once a point leaves the circle of radius 2 its orbit diverges. The logic test checks known points, the symmetry under conjugation, and that c = 0 gives the unit circle as the Julia set's boundary.

## Reading the colour

Inside the Mandelbrot set the orbit of 0 never escapes; those c values give connected Julia sets. Outside, the Julia set is scattered dust. The page's rectangle for c runs from &minus;2.2 &minus; 1.4i to 0.8 + 1.4i — click inside it to explore.

:::tip
Click near the cardioid's edge, then just outside it. How does the Julia picture change?
:::
