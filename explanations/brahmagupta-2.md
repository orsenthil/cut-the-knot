---
game: Four corners sit on a circle. From the middle of each side a line is drawn at right angles to the opposite side, and the four lines always meet at one point.
howToPlay: Drag A, B, C or D with a mouse or finger, or focus a corner and use the arrow keys. Press the buttons to show the diagonals, the names, a hint or the proof.
---

Move the corners of a [cyclic quadrilateral](wiki:Cyclic_quadrilateral). From the middle of each side, draw a line at right angles to the opposite side. These four lines are called *maltitudes*, and they always pass through the same point: the *anticenter* T. The applet draws all four in blue and marks T in green.

## Middles of the middles

Let P, Q, R, S be the midpoints of AB, BC, CD, DA. The segments PR and QS cross at K, the centre of gravity of the four corners. If O is the centre of the circle, the meeting point T is O reflected in K. Adding the coordinates gives two exact formulas, and the circle's centre drops out of the second one:

> `K = (A + B + C + D) / 4`
> `T = 2K - O = (A + B + C + D) / 2 - O`

So K is exactly halfway between O and T: `OK = KT`, and also `PK = KR`. Press Show hint to see the midlines PR and QS and the line O–T.

## Why one line goes through T

Look at the line from P, the midpoint of AB, at right angles to CD. Since P and R are the midpoints of AB and CD, PR is one of the midlines through K, so `PK = KR`. By construction `OK = KT`. The triangles OKR and TKP therefore match, which gives `PT ∥ OR`. The segment OR joins the circle's centre to the midpoint of the chord CD, so it is [perpendicular](wiki:Perpendicular) to CD. Hence PT is perpendicular to CD too: it is the maltitude through P. The same argument works for the other three sides, so all four lines meet at T. Press Show proof to see the pairs of lines used in this argument.

## How this differs from Brahmagupta's theorem

The earlier [Brahmagupta's theorem](wiki:Brahmagupta%27s_theorem) starts with a cyclic quadrilateral whose diagonals are at right angles. It says that the line through the crossing of the diagonals perpendicular to a side bisects the opposite side. This second theorem drops that condition: *every* cyclic quadrilateral has concurrent maltitudes. When the diagonals do happen to be perpendicular, their crossing is exactly the anticenter T, and the four bisections from the first theorem reappear. This page follows the applet's second construction, not a formula for the diagonals; the logic test checks both cases.

## Two more claims from the article

Extend the sides AD and BC until they meet at U: the line UT is perpendicular to SQ, the line joining the midpoints of BC and DA. And if the circle's centre O is reflected in AB and in CD, T is the midpoint of the two reflected points. Both were checked on 600 random quadrilaterals alongside the concurrence and the formulas above; all of them held. The only numbers that move in the status line are the tiny rounding errors from drawing with doubles.

:::tip
Drag one corner close to another, then press Show proof. The four lines still meet at T, though some of them now cross far outside the four-sided figure.
:::
