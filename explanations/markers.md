---
game: Several people want a fair share of a long thing, like a gold chain. Each one marks where it could be cut so that every piece is worth the same to them. Then the leftmost marks decide who gets what.
howToPlay: "Drag the little bars along each person's line, or focus one and use the arrow keys. The top bar shows who gets which piece. The parts with no colour are left over."
---

With N people and a line of goods, each person puts N − 1 markers so that the N pieces between them (the ends of the goods count) all seem equal in value. Every piece is then worth exactly 1/N of the whole to that person, which is the [fair share](wiki:Fair_division) they are entitled to, and they promise to accept any one of their pieces.

## The leftmost marker wins

In round 1 look at everyone's first marker. The person whose marker is furthest left gets the stretch from the left end to that marker, and drops the rest of their markers. In round 2, among the remaining people, the leftmost second marker wins the stretch from that person's first marker to their second. And so on. The last person left gets the stretch from their last marker to the right end. (A tie goes to the lower-numbered player, as in the applet, which compares whole pixel positions.)

## Why everyone is happy

Each winner's stretch lies between two consecutive markers of their own, so it is one of the pieces they said they would accept. The test tried every placement of the markers on a short rail (all of them for 2 and for 3 players) and 2,000 random deals for each number of players from 2 to 10: every person is served once, every piece is one of that person's own N pieces, and no two pieces overlap. The piece of the next winner starts at or beyond the end of the earlier one because the earlier marker was the leftmost, which is why no piece is taken twice.

## The leftovers

The uncoloured parts of the bar (the original shows them in black) are goods that nobody received, since each person took only one piece and the pieces do not have to touch. In the test every random deal left something over, about 48 of 400 units for 3 players. The leftover can then be divided again, and a leftover is the price for needing so few questions (just markers).

:::tip
Make two players' markers the same, then move one a little. Who is served first, and does the leftover grow or shrink?
:::
