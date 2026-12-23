---
game: Move three dots along the sides of a triangle until their partner dots line up, or until the lines from the corners meet in one place.
howToPlay: Drag A, B, C, Pa, Pb or Pc with a mouse or finger, or focus a dot and use the arrow keys. Switch the two ways of making partners and tick Hint to see how each one is built.
---

A point on the side line of a [triangle](wiki:Triangle) can be flipped in two different ways. The puzzle is that both flips carry a straight line to a straight line. The original page states this for collinear points; the same reasoning works when the three cevians meet.

## Two ways to flip a point

Each point Pa, Pb, Pc sits on one side line. Its [isotomic partner](wiki:Isotomic_conjugate) Qa is the mirror image of Pa in the midpoint of that side: `Qa = B + C - Pa`. Its [isogonal partner](wiki:Isogonal_conjugate) is found by reflecting the line from the opposite corner through the [angle bisector](wiki:Angle_bisector) and seeing where it crosses the same side line. Tick Hint to see the midpoint or the bisector foot that each flip turns around.

## A line stays a line

Write the position on each side as a signed ratio along that side. Three points on the side lines of a triangle are collinear exactly when their three ratios multiply to `-1` — that is [Menelaus' theorem](wiki:Menelaus%27_theorem):

> `(BPa/PaC)(CPb/PbA)(APc/PcB) = -1`

The midpoint flip replaces each ratio by its reciprocal, so the product is still `-1`: the three isotomic partners are collinear too. This is the page's exact claim, and the logic test checks it on 121 collinear triples built on random triangles.

## Why angles do it too

For the isogonal flip the [sine rule](wiki:Law_of_sines) in the two small triangles at a corner gives `(BPa/PaC)(BQa/QaC) = (AB/AC)&sup2;`. Going round the triangle, the three squared side ratios multiply to `1` because each side appears once above and once below the line. So the isogonal product is also `-1` whenever the original product is `-1`.

When the three ratios multiply to `+1` instead, [Ceva's theorem](wiki:Ceva%27s_theorem) says the cevians meet at one point. The same two products show that the partners' cevians meet too; the test checks this on 600 more configurations.

## What the applet looks for

The original did not measure zero exactly. It called the P points collinear when twice their signed area was less than 300 screen units, and the cevians concurrent when two crossings were less than 2 units apart. Those are the tests this page uses as well, so the coloured line or the six cevians light up at the same moments as in the applet. The bytecode construction of the isogonal partner is transcribed literally, including its rotation of one side end about the opposite corner; the test compares it with a second transcription on 4,800 configurations and finds no disagreement.

:::tip
Try putting Pa, Pb and Pc at the midpoints of the sides: the cevians meet at the centre, and the partners' cevians meet there too.
:::
