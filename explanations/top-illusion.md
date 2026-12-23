---
game: Spin a black-and-white patterned disk and watch faint rings of color appear even though no color is painted on it. There is nothing to win or lose.
howToPlay: Press Start to spin the disk, then switch between Variant 1 and Variant 2, toggle Slow and Fast, or slide the line width and arc angle controls.
---

Spinning a purely black-and-white disk can make your eyes see faint rings of red, green, yellow, and blue. This optical illusion is known as [Benham's top](wiki:Benham%27s_top), after English toymaker Charles Benham, who marketed his &ldquo;Artificial Spectrum Top&rdquo; in 1895. The subjective hues themselves are called [Fechner colors](wiki:Fechner_color), after Gustav Theodor Fechner, who first reported the effect in 1838.

## How the disk is built

The disk of radius `R` is divided radially into 20 equal steps of size `s = R / 20` (in the original applet, `R` is rounded down to a multiple of `4(N + 1) = 20` with `N = 4`). Sixteen concentric arcs sit at radii `s, 2s, &hellip;, 16s`, so the outermost arc lies at `16/20 = 4/5` of the disk's radius and leaves a clean rim. Each arc spans `&theta;` degrees (the **Arc angle**, from `10&deg;` to `90&deg;`), and four angular sectors occupy `[0, &theta;]`, `[&theta;, 2&theta;]`, `[2&theta;, 3&theta;]`, and `[3&theta;, 4&theta;]`. The remaining angle is filled solid:

> `solid sector = 360&deg; &minus; 4&theta;`

At the default `&theta; = 45&deg;`, the four arc sectors fill exactly half the disk (`180&deg;`) and the solid sector fills the other half (`180&deg;`). At `&theta; = 90&deg;`, the arcs cover all `360&deg;` and the solid sector disappears completely; at `&theta; = 10&deg;`, the solid sector covers `320&deg;`.

## Variant 1 vs. Variant 2

Both variants place exactly one arc on each of the 16 rings (`i, j &isin; {0, 1, 2, 3}`), differing only in how the ring index pairs with the angular sector `j`:

> `Variant 1: r = s &middot; (4i + j + 1)` &nbsp; | &nbsp; `Variant 2: r = s &middot; (4j + i + 1)`

**Variant 1** interleaves the four angular sectors radially: sector `j = 0` holds rings `1, 5, 9, 13`, sector `j = 1` holds `2, 6, 10, 14`, and so on, creating a stair-step spiral that repeats four times. **Variant 2** is the classic Benham's disk: it groups four consecutive rings into each angular sector (`1&ndash;4`, `5&ndash;8`, `9&ndash;12`, `13&ndash;16`), so each perceived color forms a wider, easier-to-see band.

## Why timing turns black and white into color

On **Slow**, the applet advances by `&pi;/17` radians every `20 ms` (`34` steps per turn, about `1.47` revolutions per second). On **Fast**, it advances by `&pi;/9` radians every `10 ms` (`18` steps per turn, about `5.56` revolutions per second) &mdash; right in the `5&ndash;10 Hz` range where Fechner colors are strongest. As the disk turns clockwise, a fixed spot on your [retina](wiki:Retina) sees a repeating black-and-white pulse whose phase depends on sector `j`: sector `j = 0` flashes right after the solid black half, while sector `j = 3` flashes just before it. Because the three types of [cone cells](wiki:Cone_cell) in the eye respond and recover at slightly different speeds, different pulse timings create slightly different imbalances among the cones &mdash; and your brain reads those imbalances as distinct rings of color.

:::tip
Try **Variant 2**, press **Start**, switch to **Fast**, and raise **Line width** to `2` or `3` under bright, steady light to see the four colored bands most clearly. Then slide **Arc angle** up to `90&deg;` so the solid half vanishes and notice how the color effect weakens.
:::
