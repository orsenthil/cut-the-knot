---
game: Flip a little arrow around dots and watch where it lands; there is nothing to win or lose.
howToPlay: Drag the arrow ends or the blue dots, or focus one and press the arrow keys. Change the number of flips and tick the boxes to see names and guide lines.
---

The old Java applet flipped a red arrow in a row of points. The surprise is that after an even number of flips the arrow is only slid sideways, while after an odd number it is turned halfway around one particular point.

## One flip about a point

A [reflection in a point](wiki:Point_reflection) sends P to P′ so that O is the midpoint of PP′: `S<sub>O</sub>(P) = 2O − P`. Only O stays fixed, and doing the same flip twice gives `S<sub>O</sub><sup>2</sup> = I`. It is an [isometry](wiki:Isometry): distances and angles do not change, the orientation of a shape does not turn over, parallel lines stay parallel, and every line through O is carried back to itself.

## Flip, flip, flip

Reflecting in O<sub>1</sub>, then O<sub>2</sub>, and so on up to O<sub>n</sub> gives one map: `p ↦ (−1)<sup>n</sup>p + t`, where `t = 2(O<sub>n</sub> − O<sub>n−1</sub> + … ± O<sub>1</sub>)`. For even n the sign is +1, so it is a [translation](wiki:Translation_(geometry)) by t. For odd n the sign is −1, so it is another half turn, this time about the point `c = t/2 = O<sub>n</sub> − O<sub>n−1</sub> + … + O<sub>1</sub>`, which is a [rotation](wiki:Rotation_(mathematics)) through 180°. The logic test compared this with a second transcription of the applet's own `Compute()` on 200 configurations (20 seeds × 10 spinner values) and found no difference.

## What the page gets wrong

The old page says: “For any n, AA<sub>n</sub> = BB<sub>n</sub>, AA<sub>n</sub> || BB<sub>n</sub>.” That is true only for even [n](wiki:Parity_(mathematics)), when AA<sub>n</sub> and BB<sub>n</sub> are both the translation vector t. For odd n, `A<sub>n</sub> = 2c − A` and `B<sub>n</sub> = 2c − B`, so the two segments are chords through c but usually have different lengths and directions. One worked case from the test: A=(230,120), B=(260,160), O<sub>1</sub>=(200,150), O<sub>2</sub>=(280,200), O<sub>3</sub>=(240,140). Then c=(160,90), A<sub>3</sub>=(90,60), B<sub>3</sub>=(60,20): AA<sub>3</sub>=(−140,−60) and BB<sub>3</sub>=(−200,−140) are neither equal nor parallel. The page's next sentence is right: both lines pass through c. Its formula `S<sub>O</sub>S<sub>Q</sub> = −S<sub>Q</sub>S<sub>O</sub>` means the two orders give opposite translations by `2(O−Q)` and `2(Q−O)`; the order matters unless O = Q.

## What the applet offers

The spinner runs from 1 to 10 and starts at 3, not just “three or four” as the written page says; Show names and Show statement start unchecked. Those ranges and the red arrow with blue copies are kept here. Two deliberate presentation changes: the Java applet drops its centers at random, while this page uses a fixed seed (7) so a picture can be reproduced (press New centers for another set), and the handles stop at the board edge. The live cut-the-knot page has replaced the Java applet with a GeoGebra model; a 2010 capture of the same address on the Wayback Machine still shows the original `&lt;applet code="HalfTurn"&gt;`.

:::tip
Try 2 flips and drag one center: the whole final arrow slides by twice the drag. Then try 3 flips and tick Show statement: both long dashed lines meet at the same point.
:::
