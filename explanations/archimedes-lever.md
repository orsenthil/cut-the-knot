---
game: Move two weights and their support and watch when the beam balances.
howToPlay: Drag a coloured weight or the red support, or focus a dot and use the arrow keys. Press + or − to change a weight, tick the box to use the biggest common unit, then press Balance it.
---

A heavy weight close to the support can balance a lighter one further away. The applet shows why: split both weights into equal unit weights, spread them out evenly, and the balancing point becomes the middle of the row.

## The turning effect

A [lever](wiki:Lever) balances when the turning effects on the two sides match. If the left weight is `NP` and the right one is `NQ`, and their distances from the support are `dP` and `dQ`, then balance means `NP &times; dP = NQ &times; dQ`. So the bigger weight must sit closer in: the distances are in the ratio `NQ : NP`. That support is exactly the [centre of gravity](wiki:Center_of_mass) of the two weights.

## Split each weight into unit weights

For weights 3 and 4, put one unit where the 3 was and two more on either side of it, at equal gaps; do the same with four units for the 4. Each little group has its centre of gravity at the old weight, so nothing about the balance changes. Now the seven units sit in one evenly spaced row. The checks try every pair of weights from 1 to 25: the units always stay evenly spaced and their combined turning effect always equals that of the two original weights.

## The middle unit is the support

The middle of a row of evenly spaced, equal weights is the halfway point between the two end weights. Putting the support there balances all seven units, and therefore the original 3 and 4 too. For 3 and 4 the support cuts the gap between the weights in the ratio `4 : 3`, as [Archimedes](wiki:Archimedes) proved in Proposition 6. The page's turning-area claim was checked for all 1,250 diagrams: at the middle unit the two sides' weight-times-distance sums are equal; move the support either way and the side with the bigger sum tips down.

## Which unit should you choose?

For 6 and 8, one unit gives 6 + 8 = 14 equal weights; using the [greatest common divisor](wiki:Greatest_common_divisor) 2 gives 3 + 4 = 7 units of weight two. Both put the support at the same fraction, `8 : 6 = 4 : 3`, of the way from the left weight to the right one. The old applet redraws the whole row to fit when the number of units changes, so the pixel position shifts a little; the point *between the two weights* is the same. Unlike the applet, this page lets you drag the weights and the support, and adds a button to put the support back; the coloured dots are drawn smaller than the applet's circles so the largest weights still fit.

:::tip
Try 3 and 4, drag the red support away, then press Balance it. Now change to 6 and 8 and tick the box: the support still sits at the same fraction of the gap.
:::
