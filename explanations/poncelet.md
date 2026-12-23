---
game: Two polygons share one circle, and matching sides of the two polygons stay parallel as you drag their corners; there is nothing to win or lose.
howToPlay: Drag a dot, or focus it and use the arrow keys. Auto update reshapes the polygon you drag; with it off, one corner of the other polygon follows. Slide N to change the number of sides.
---

Two [polygons](wiki:Polygon) with the same number of corners sit in one [circle](wiki:Circle), and their sides are paired. Drag a corner and the applet keeps the paired sides parallel: with Auto update on it rebuilds the polygon you dragged from the side directions of the other one; with it off it moves one corner of the other polygon. The surprise is that n&minus;1 parallel pairs already decide the last pair. The live cut-the-knot page still embeds this applet (at 640 by 460); browsers no longer run its Java VM, so this port follows the archived bytecode.

## When are two chords parallel?

Put a point on the circle at angle `&alpha;` and another at `&beta;`. The chord between them is perpendicular to the radius through its midpoint, so its direction is `(&alpha; + &beta;)/2 + 90&deg;`. Two [chords](wiki:Chord_(geometry)) are parallel exactly when `&alpha; + &beta; &equiv; &alpha;&prime; + &beta;&prime; (mod 360&deg;)`.

## The offset flips sign

Write `&delta;<sub>i</sub> = &alpha;<sub>i</sub> &minus; &beta;<sub>i</sub>` for how far corner `i` of the first polygon is from corner `i` of the second. Side `i` joins corners `i` and `i+1`, so if it is parallel then `&delta;<sub>i</sub> + &delta;<sub>i+1</sub> &equiv; 0`: the offset changes sign. With `n&minus;1` parallel pairs, `&delta;<sub>i</sub> = (&minus;1)<sup>i</sup>&delta;<sub>0</sub>` all the way round.

## The last pair has no choice

For the remaining pair the two angle sums differ by `(1 + (&minus;1)<sup>n&minus;1</sup>)&delta;<sub>0</sub>`.

> n even: the sums match, so the last sides are parallel.
> n odd: `&delta;<sub>n&minus;1</sub> = &delta;<sub>0</sub>`, so the two arcs &mdash; and therefore the two chords &mdash; have equal length, but the chords are not parallel.

That is exactly the page's claim, and `porting/check-poncelet.mjs` confirms it numerically for every `n` from 3 to 34 and every draggable corner, and again on random polygons built with `n&minus;1` parallel pairs: even `n` always gave a parallel last pair, odd `n` always equal lengths. In Auto update mode the applet's loops leave the pair joining the last corner to the first untouched, so that is the pair the theorem speaks about.

## Why Poncelet's name?

The applet's page calls this the Poncelet Theorem. The deeper result behind the name is [Poncelet's porism](wiki:Poncelet%27s_closure_theorem): if a polygon can be inscribed in one conic and circumscribed about another, then infinitely many can. That is a different statement from this one, about a polygon between two conics; this droodle shows a cousin of it, a closure fact for two polygons in a single circle.

:::tip
Try n = 5: drag one corner and look at the odd pair out &mdash; equal sides, not parallel. Then set n = 6 and drag again: now every pair is parallel.
:::
