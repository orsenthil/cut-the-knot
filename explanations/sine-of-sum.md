---
game: A diamond sits in a box. Move its four corner triangles around, and the space they leave is two smaller boxes with the same area as the diamond.
howToPlay: "Drag the diamond's right or left corner up and down, and compare the two pictures."
---

A [proof without words](wiki:Proof_without_words) by Volker Priebe and Edgar A. Ramos of the sine of a sum, one of the [angle sum identities](wiki:List_of_trigonometric_identities):

> `sin(&alpha; + &beta;) = sin &alpha; cos &beta; + cos &alpha; sin &beta;`

## The rhombus

The [rhombus](wiki:Rhombus) has sides of length 1 and touches each side of the rectangle. It cuts off two pairs of equal right triangles with hypotenuse 1: one pair with acute angle `&alpha;` and legs `cos &alpha;`, `sin &alpha;`, the other with `&beta;` and legs `cos &beta;`, `sin &beta;`. The rhombus's angle at its right and left corners is `&alpha; + &beta;`, and a rhombus of side 1 with angle `&theta;` has area `sin &theta;`. So the rhombus has area `sin(&alpha; + &beta;)`.

## Moving the triangles

The rectangle is `cos &alpha; + cos &beta;` wide and `sin &alpha; + sin &beta;` tall. Put the two `&alpha;` triangles together into a `cos &alpha; &times; sin &alpha;` box in one corner, and the two `&beta;` triangles into a `cos &beta; &times; sin &beta;` box in the opposite corner. What is left is two boxes, `sin &alpha; &times; cos &beta;` and `cos &alpha; &times; sin &beta;`. The same triangles were taken from the same rectangle both times, so the leftover areas are equal: that is the formula.

## What was checked

The logic test built both pictures for all 7,921 pairs of whole-degree angles from 1&deg; to 89&deg;. It checked that the rhombus has four sides of length 1 and angle `&alpha; + &beta;`, that the moved triangles are the same triangles and fill two corners exactly, and that the two areas agree every time. That includes angles with `&alpha; + &beta;` over 90&deg;.

:::tip
Make the rhombus a square (&alpha; + &beta; = 90&deg;). What happens to the two empty boxes?
:::
