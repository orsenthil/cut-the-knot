---
game: "This is a picture, not a game: if the three red circles meet at one spot, the three purple circles meet at another spot too."
howToPlay: Drag the six dots, or focus one and use the arrow keys. Press “Make the circles meet” to see both spots, or “Hide names” to clear the labels.
---

Two sets of three dots make six circles. Usually the circles cross wherever they please. But if you can get one set of three to pass through a single point, something surprising happens to the other three.

## What the old page claims

Take the points A<sub>0</sub>, A<sub>1</sub>, A<sub>2</sub> and B<sub>0</sub>, B<sub>1</sub>, B<sub>2</sub>. Suppose the circles A<sub>0</sub>B<sub>1</sub>B<sub>2</sub>, B<sub>0</sub>A<sub>1</sub>B<sub>2</sub> and B<sub>0</sub>B<sub>1</sub>A<sub>2</sub> (red here) pass through one point V that is none of the six dots. Then the circles B<sub>0</sub>A<sub>1</sub>A<sub>2</sub>, A<sub>0</sub>B<sub>1</sub>A<sub>2</sub> and A<sub>0</sub>A<sub>1</sub>B<sub>2</sub> (purple) pass through one point W. This is a conditional claim: when the red circles do not meet at one point, it says nothing about the purple ones — and usually they do not.

## How this differs from the triangle theorem

The familiar [Miquel theorem](wiki:Miquel%27s_theorem) starts with a triangle and one point on each side: three circles through a corner and its two side points share a point. Here there is no given triangle, and the six dots are free. The circles are made from *two dots of one kind and one of the other*, three of each kind. The triangle appears only after a change of viewpoint.

## Why inversion makes the triangle appear

Imagine a [circle inversion](wiki:Circle_inversion) centred at V. Each red circle passes through V, so it becomes a straight line. The three lines form a triangle with corners B′<sub>0</sub>, B′<sub>1</sub>, B′<sub>2</sub>. Because A′<sub>0</sub> lay on the red circle B′<sub>1</sub>B′<sub>2</sub>, it now lies on the side B′<sub>1</sub>B′<sub>2</sub>; likewise A′<sub>1</sub> and A′<sub>2</sub> lie on the other two sides. That is exactly the triangle Miquel picture, so the three purple circles also share a point W′. Inverting back turns W′ into W. The claim is true.

## What the checks found, and what changed

The logic test builds hundreds of cases in which the red circles really do pass through one point, and in every one of them the purple circles pass through another point to within about a billionth of a board unit. It also reproduces the applet's own arithmetic a second time from its bytecode and compares every circle centre, radius and yellow dot. One old quirk stays: when the two crossings of the first two red circles include the common point, the applet returns the *first* crossing even if the second is the true one, so its yellow dot can sit at the wrong crossing. The theorem is unaffected, and the port keeps the quirk. The live page still embeds the Java applet. Two buttons are new — the original had only dragging and a “Show names” checkbox — and dots are kept just inside the board so they stay easy to press on a phone.

:::tip
Try pressing “Make the circles meet”, then drag one dot a little: watch both yellow dots jump away as the circles stop sharing points.
:::
