---
game: "This is a picture, not a game: a small slanted shape sits in the corner of a bigger one, and sliding it across puts its far corner on a line across the box."
howToPlay: Drag the corner dots sideways, or drag the middle dot along the line, or focus a dot and use the arrow keys. Press “Slide parallelogram” to slide the small shape across, and tick “Names” to label the points.
---

Drag M along the diagonal BD and a small copy of the big slanted box appears in the corner at D. Slide that copy across so its near corner lands on A: its far corner U ends up exactly on the other diagonal, AC. Two enlargements — two homotheties — explain why, one at each end.

## A smaller copy in the corner at D

Let M be a fraction `t` of the way from B to D along the [diagonal](wiki:Diagonal), so `M = B + t(D − B)`. Through M draw a line parallel to AB; it meets AD at N. Through M draw a line parallel to BC; it meets CD at P. In the [parallelogram](wiki:Parallelogram) NMPD in the D corner, the sides DN and DP are the fractions `1 − t` of DA and DC, and DM is the same fraction of DB. So a [homothety](wiki:Homothety) centred at D with factor `1 − t` sends A to N, B to M and C to P:

> `D + (1 − t)(X − D)` sends `A → N`, `B → M`, `C → P`

That makes NMPD [similar](wiki:Similarity_(geometry)) to ABCD, similarly placed, with the same angle at D. This is [Euclid](wiki:Euclid%27s_Elements) VI.24: the parallelograms “about the diameter” — here, about the diagonal BD — are similar both to the whole and to one another.

## Sliding the copy to A

Now translate NMPD by the vector from N to A. The copy lands as ATUS, with N on A, M at T, P at U and D at S: the same size, the same shape, the same way round. But look at it from A instead: the homothety centred at A with the same factor `1 − t` sends B to T, D to S and C to U:

> `A + (1 − t)(X − A)` sends `B → T`, `C → U`, `D → S`

A homothety keeps every point on the line from its centre, so A, U and C are collinear — U sits on the diagonal AC, at the fraction `1 − t` of the way from A to C. Running the homothety backwards with factor `1/(1 − t)` sends U to C, which is the second homothety in the title.

## About the same diameter

Euclid VI.26 says that a parallelogram taken from the corner of a bigger one, similar and similarly situated to the whole and sharing its angle, lies about the same diameter as the whole. NMPD is exactly that at D, and its diagonal MD is part of BD — the diameter it is about. The slide then moves that same-diameter copy to the opposite corner, where the second homothety takes over.

## Where M needs to be

All of this, with N on the side AD, P on the side CD and U on the segment AC, holds when M is between B and D. Inside that range everything is a genuine parallelogram copy. At the ends it degenerates: M at B makes the “small” copy the whole parallelogram with U at C, and M at D shrinks the copy to the single point D with U at A.

Drag M past B or past D along the line BD and the algebra still puts U on the line AC — but now outside the segment, beyond C or beyond A, and N and P fall on the extensions of the sides. That is why, in that position, nothing of the small parallelogram is drawn and the slide button is switched off: drag M back between B and D to bring the picture back.

:::tip
Try this: tick “Names”, drag the corners sideways to squash the big box, then slide M along BD and press “Slide parallelogram” a few times. The yellow dot U always lands on the line from A to C — how far along it moves as M moves towards D?
:::
