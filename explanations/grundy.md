---
game: you and the computer take turns breaking one bar of chocolate into two pieces of different sizes. Make the last break and you win.
howToPlay: "click between two squares to break the bar there. You go first, and you can't break a bar into two equal halves."
---

Grundy's game is an [impartial game](wiki:Impartial_game): both players have the same moves, and the last one to move wins. Games like that have a hidden arithmetic, and the computer uses it to play perfectly whenever it can.

## A number for every bar

A bar of 1 or 2 squares can't be broken, so it is worth `0`. Every longer bar gets the smallest number that none of its breaks are worth. That rule is called the [mex](wiki:Mex_(mathematics)), the "minimum excluded" value. A bar of 3 can only become 1 + 2, worth `0`, so 3 is worth `1`. Working upwards:

> `size&nbsp; 3 4 5 6 7 8 9 10 11 12 13 14 15`
> `value 1 0 2 1 0 2 1 &nbsp;0 &nbsp;2 &nbsp;1 &nbsp;3 &nbsp;2 &nbsp;1`

## Adding bars with XOR

Two bars side by side are worth their numbers combined with [exclusive or](wiki:Exclusive_or) (XOR): write them in binary and add without carrying. This is the [Sprague&ndash;Grundy theorem](wiki:Sprague–Grundy_theorem), and it says the player to move is lost exactly when the total is `0`. Breaking a bar of 8 into 3 + 5 gives `1 XOR 2 = 3`, not `0`, so it hands the win to your opponent. Checking every position of up to 30 squares by brute force gives the same answer as the XOR every time.

## How the computer plays

On its turn the computer works out the XOR of all the bars. If it isn't `0`, it finds a break that makes it `0`; there always is one. If it is already `0`, it is losing, so it breaks a bar at random and hopes you slip. So the opening bar of 15, worth `1`, is a win for you if you never slip. A single bar of 7, 20, 23 or 26 is worth `0`, and then you can't beat the computer at all.

:::tip
Start with one bar of 15 and look for the break that leaves a total of `0`. Hint: 15 breaks into 7 + 8, and those are worth 0 and 2. Try another break.
:::
