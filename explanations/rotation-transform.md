---
game: Turn a shape around point P and then around point Q, and see where it ends up; there is nothing to win or lose.
howToPlay: Drag a corner or the whole shape (or use the arrow keys). Pick &ldquo;Change angles&rdquo; to turn it by different amounts, and tick the boxes to see more.
---

Turn a shape about P through the angle &alpha;, then about Q through the angle &beta;. Two turns about two different points sound like a muddle. Yet there is nearly always one single [rotation](wiki:Rotation_(mathematics)) that takes the red shape straight to the blue one. On this board a positive angle turns clockwise.

## The angles add

A turn about any point changes the direction of every line by the same amount. So after both turns every side of the shape has swung through `&alpha; + &beta;`, wherever P and Q are. Both turns also keep all distances, so together they are an [isometry](wiki:Isometry) that does not flip the shape over. If `&alpha; + &beta;` is not a whole number of full turns, such a motion leaves exactly one point O in place, and it is a turn of `&alpha; + &beta;` about O. The opening angles, 45&deg; and 100&deg;, make one turn of 145&deg;.

## Finding the centre

Let P&prime; be where the turn about Q sends P, and let Q&prime; be the point that the turn about P carries onto Q. The two turns together send P to P&prime; and Q&prime; to Q. So O is equally far from P and P&prime;, and from Q&prime; and Q: it is where the [perpendicular bisectors](wiki:Bisection) of PP&prime; and QQ&prime; cross. Those bisectors are two easy lines: the line PQ turned about P by `&minus;&alpha;/2`, and the line QP turned about Q by `+&beta;/2`. &ldquo;Show hint&rdquo; draws O. If one angle is 0&deg; (or 360&deg;), then P&prime; is P or Q&prime; is Q, there is no segment to bisect, and the centre is simply that of the other turn. The two half-angle lines still find it.

The original page says that `&ang;POP&prime; = &ang;Q&prime;OQ = &ang;PQP&prime; + &ang;Q&prime;PQ`. This is right when each angle is measured with its direction and full turns are ignored: all three are `&alpha; + &beta;`. It is not right for ordinary angles between 0&deg; and 180&deg;. With &alpha; = &beta; = 120&deg; the left side is 120&deg; and the right side is 240&deg;. Over all whole angles from 0&deg; to 359&deg; where the construction works, ordinary angles add up only when both turns go the same way round and total at most 180&deg;.

## When there is no centre

The page says the centre of the combined motion exists whenever that motion is not trivial. That is not so. When `&alpha; + &beta;` is a multiple of 360&deg;, no side changes direction, and the result is a [translation](wiki:Translation_(geometry)): every point slides the same way by `2 &middot; PQ &middot; |sin(&alpha;/2)|`. Unless &alpha; is itself a multiple of 360&deg; (or P = Q), the slide moves everything, so it is far from trivial, yet no point stays put. The two half-angle lines are then parallel. As &alpha; + &beta; comes close to 360&deg;, O runs off far away.

## Order matters

Turn about Q first by &beta; and then about P by &alpha;, and the total angle is the same. The centre is not: it is the [mirror image](wiki:Reflection_(mathematics)) of O in the line PQ. So turns about two different points do not [commute](wiki:Commutative_property), unless one of them is a turn through 0&deg; or a whole number of full turns. When the angles add to 360&deg; the two orders give two different slides.

## A flaw in the old hint

The Java applet halved &alpha; using whole numbers, taking 45&deg;/2 as 22&deg;. Its green centre was therefore wrong, or missing, for every odd &alpha; with &beta; not 0, including the opening picture. When the angles added to a full turn it also bent one line by a degree, and drew a centre that does not exist. This page uses the exact half angle and draws an arrow for a slide.

:::tip
Make &alpha; + &beta; equal 360&deg; and watch the blue shape line up with the red one. Then take one degree away, tick &ldquo;Show hint&rdquo; and follow the long lines.
:::
