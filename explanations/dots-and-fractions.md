---
game: Three rows of dots share the same two ends, but each colour cuts the line into a different number of equal parts.
howToPlay: Use &lt; and &gt; beside a colour, or type a number, to change its parts. Tick Link to set yellow to red plus blue, then untick it to change yellow on its own.
---

Three rows of dots are squeezed between the same two ends. Each row counts a different way, so the interesting question is where two counts land on exactly the same spot.

## Dots are fractions

The two black ends are 0 and 1. A row cut into `n` equal parts has its coloured dots at the [fractions](wiki:Fraction_(mathematics))

> `1/n, 2/n, 3/n, ..., (n-1)/n`

along the way from one end to the other. Some of these fractions reduce: in a row of 6, the middle dot is 3/6, which is the same dot as 1/2. A dot is not really tied to the row that drew it — often the same fraction can be written with many different denominators.

## When two rows meet inside

Take a row of `a` parts and a row of `b` parts. Apart from the shared ends, they have a dot in common exactly when `a` and `b` share a factor bigger than 1. If `g` is their [greatest common divisor](wiki:Greatest_common_divisor), the meetings inside are

> `1/g, 2/g, ..., (g-1)/g`

so there are `g-1` of them. Rows of 4 and 6 meet only at 1/2. Rows of 4 and 5 never meet inside. Rows of 6 and 15 meet at 1/3 and 2/3. The ends 0 and 1 always meet; they are the two black dots every row shares, so they are left out of the count.

## One line, or three?

All three rows sit on a single line exactly when every pair of counts is [coprime](wiki:Coprime_integers). Then no two interior dots land in the same place, so putting the rows together hides nothing. When some pair is not coprime, the rows are drawn apart, and dots at the same fraction line up vertically: that lining-up is the meeting.

Coprime all together is not the same as coprime in pairs. The counts 6, 10 and 15 have greatest common divisor 1 all together, yet each pair shares a factor: 6 and 10 meet at 1/2, 6 and 15 meet at the thirds, and 10 and 15 meet at the fifths. No single dot belongs to all three colours inside, but the rows still belong on separate lines, because each pair still meets.

## Linking yellow to red and blue

With Link on, yellow is `red + blue`. Any common [divisor](wiki:Divisor) of red and red + blue also divides their difference, blue — and any common divisor of red and blue divides their sum. So `gcd(red, yellow)` is exactly `gcd(red, blue)`, and the same holds for blue and yellow. Linked rows therefore come in just two kinds: either every pair is coprime and all three sit on one line, or every pair shares a factor and every pair meets inside. Unticking Link breaks that tie, which is how a mixed picture like 6, 10 and 15 can happen.

:::tip
Try red 4 and blue 6 with Link ticked: yellow is 10, and every colour has a dot at 1/2. Then untick Link and try 6, 10 and 15 — pairs meet, but no dot belongs to all three.
:::
