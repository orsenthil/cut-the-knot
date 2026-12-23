---
game: "This is a picture, not a game: move a point inside a triangle and watch the six little pieces keep their areas in step."
howToPlay: Drag A, B, C or R, or focus a point and use the arrow keys (Shift for bigger steps). Tick Names for the letters and choose whether to shade triangles or parallelograms.
---

Put a point R inside a triangle and draw a line through it parallel to each side. Six small triangles appear, and the product of the areas of three of them equals the product of the other three, no matter where you drag R. The live [cut-the-knot page](https://www.cut-the-knot.org/Curriculum/Geometry/ParallelsThroughPoint.shtml) now embeds a GeoGebra model; Internet Archive snapshots from 2011 to 2015 embed the Java applet ParallelsThroughPoint (600 &times; 500) whose picture and controls this port follows.

## The six pieces

Through R draw JQ parallel to BC, KM parallel to AB and NP parallel to CA. Then J and M lie on CA, P and Q on AB, and K and N on BC. The [triangle](wiki:Triangle) ABC is cut into pieces; the page compares the [areas](wiki:Area) of JMR, PQR and KNR with those of JNR, KQR and MPR.

> `(JMR)(PQR)(KNR) = (JNR)(KQR)(MPR)`

The applet always shades the first three blue, and either the other three green (Triangles) or the three corner [parallelograms](wiki:Parallelogram) BKRQ, AMRP, CJRN green (Parallelograms, the applet's starting view).

## Why the products match

Give R [barycentric coordinates](wiki:Barycentric_coordinate_system) `(alpha, beta, gamma)`, with alpha + beta + gamma = 1, and write S for the area of ABC. Similar triangles give each small area as a product of two of those weights times S:

> `JMR = beta&sup2;S`
> `PQR = gamma&sup2;S`
> `KNR = alpha&sup2;S`
> `JNR = alpha&middot;beta&middot;S`
> `KQR = alpha&middot;gamma&middot;S`
> `MPR = beta&middot;gamma&middot;S`

Each side of the page's identity is therefore `(alpha&middot;beta&middot;gamma)²&middot;S³`. The page adds that all these areas are positive; that is true when R is strictly inside ABC, and the test checked all six areas on the lattice. It measured the drawn polygons on a 91-point interior lattice and on thousands of random triangles; the worst relative error in all nine formulas and both products was below `1e-8`. No wrong claim was found in this part of the page.

## The parallelograms and the second proof

In triangle CKM, put `lambda = MR/KM`. Then `KR/KM = 1 - lambda`, and the page's ratios `JMR/CMK = lambda&sup2;`, `KNR/CMK = (1 - lambda)²` and `CJRN/CMK = 2&middot;lambda&middot;(1 - lambda)` all follow from the same weights: `lambda = beta/(alpha + beta)`. The tests checked the two length ratios from the actual drawn points as well as all three area ratios; they hold on every sample. The page's three further identities `MPR&sup2; = (JMR)(PQR)`, `JNR&sup2; = (JMR)(KNR)` and `KQR&sup2; = (PQR)(KNR)` also held, as did the corner-parallelogram version `(AMRP)(BKRQ)(CJRN) = 8(JMR)(PQR)(KNR)`. Its argument about JMPQ, KMJN and KNPQ invokes Bui Quang Tuan's lemma; those three shapes are not the parallelograms the applet fills, and the check verifies the area conclusions rather than that reference.

## Two faithful quirks

The applet stops updating J through P when R comes within one pixel of a corner or a side, so this port hides the construction there instead of inventing crossings. The archived page spells its parameter `Show` with a capital letter while the bytecode asks for lowercase `show`, so names start turned off; tick Names to see the letters. The page's historical dating and its acknowledgement of Vanni Gorni are outside what a drawing test can check.

:::tip
Try this: drag R close to a corner, then back to the middle, and switch between the triangle and parallelogram views. Watch both products stay equal while the individual areas change.
:::
