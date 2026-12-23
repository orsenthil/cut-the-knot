---
game: Drag the corners of a triangle and watch two new triangles that are made from it. There is nothing to win or lose.
howToPlay: Drag a corner, or focus it and use the arrow keys. Drag the middle dot to slide the whole triangle. Tick the boxes to show the new triangles, the names and the circles.
---

Take triangle `ABC` and the midpoints `D`, `E`, `F` of `BC`, `CA`, `AB`. They cut it into four triangles, and the three at the corners, `AEF`, `FDB` and `ECD`, look alike. Triangle `S` joins their [incenters](wiki:Incenter), triangle `T` joins their [circumcenters](wiki:Circumscribed_circle). The page claims `S = T`. It is true, but only in the sense that the two triangles are equal copies of each other, not that they are in the same place.

## The corner triangles are slides of each other

The side `EF` is parallel to `BC` and half as long, and the other sides of the corner triangles match in the same way. So `FDB` is `AEF` moved along the vector `AF`: `A` goes to `F`, `E` to `D`, `F` to `B`. In the same way `ECD` is `FDB` moved along `FE` (which equals `BD`). A [translation](wiki:Translation_(geometry)) keeps every shape and direction, so every point of one corner triangle has a partner in the next.

## Every center goes along for the ride

The incenter of `AEF` is carried to the incenter of `FDB`, and then to the incenter of `ECD`. So going from the first incenter to the second is the vector `AF`, and from the second to the third is `FE`: the same two steps for every kind of center. That gives triangle `S` sides that are parallel to the sides of `ABC`, half as long, and pointing the same way, so `S` has a quarter of the area. The same argument works for circumcenters, and also for centroids and orthocenters, so all of those triangles are equal too.

> `S and T are both half-size copies of ABC, and T = S + (O &minus; I)`

Here `I` and `O` are the incenter and circumcenter of `AEF`. The page's `S = T` means equal, parallel and equally turned, not identical: `T` is `S` slid by the vector from `I` to `O`. They lie on top of each other only when `I = O`, and that happens only for an equilateral triangle. The logic test checked all of this on thousands of random triangles, thin ones and obtuse ones included, and on a grid of every triangle with corners 100 apart.

## What the applet draws

With the hint box ticked, it draws the circle behind each center: the [incircle](wiki:Incircle_and_excircles_of_a_triangle) (solid) around each incenter and the circumcircle (dashed) around each circumcenter. The three circles of each kind are copies of one another, and that is the translation again.

:::tip
Make the triangle as close to equilateral as you can and watch `S` and `T` slide on top of each other. Then pull one corner far away and see how far `T` drifts from `S` while the two stay exactly the same shape.
:::
