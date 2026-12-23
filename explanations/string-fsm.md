---
game: Pick a short secret word of digits and cut a triangle into little triangles again and again; every little triangle whose name ends with your word is punched out.
howToPlay: Press the digits to change the word, choose how many cuts, and turn or flip the pieces to see how the picture changes. Drag the dots to reshape the triangle.
---

Cut a triangle into pieces, name the pieces with digits, and cut the pieces again: every little triangle gets an address, a string of digits. Punching out every piece whose address ends with a chosen word shows how much a few digits can say about a picture.

## Holes are the addresses that contain the word

A piece is stopped the first time its address ends with the word, and the pieces below it are never cut. So the holes are exactly the pieces whose address *contains* the word somewhere, and no two holes overlap. The logic test checks this for every word of up to three digits in every kind of cut. With the four-way cut and the word `0` you get the [Sierpinski triangle](wiki:Sierpinski_triangle): after `n` rounds exactly `3^n` little triangles are left (27 after three rounds, as the page says), each with `1/4^n` of the area, so the area left is `(3/4)^n`, which tends to 0.

## Counting what is left

Every cut here makes equal pieces: halves, thirds or quarters. So after `n` rounds each piece has `1/M^n` of the area, and the number left is the number of strings of length `n` that avoid the word. For a one-digit word that is `(M&minus;1)^n`. For the two-way cut a one-digit word leaves a single piece every time, which is the page's trivial case; the words 01 and 10 leave `n+1`; the words 00 and 11 leave a [Fibonacci number](wiki:Fibonacci_sequence). The line under the picture counts them with a small [finite-state machine](wiki:Finite-state_machine) that reads the word one digit at a time, which is where the applet gets its name.

## Turning and flipping the pieces

Each piece also remembers which of its corners is called 0, 1 and 2. The six ways to name the corners are the six [permutations](wiki:Permutation) of three things, the symmetries of a triangle (turns and flips), and the Turn and Flip buttons reach all six. The page says the ordering of the remaining triangles does not matter for the Sierpinski word `0` and does for longer words. Both are true, and tested: for the word `0` all 1,296 ways to choose the four pieces' symmetries leave the same set of triangles (they only rename them), while for the word `10` some choices give a different figure. The reason: a symmetry only changes which corner sub-piece gets which digit, and for the word `0` the middle piece, always the middle one whatever the corners are called, is the only one removed.

## Show longest only

With this box ticked only holes with the longest possible address are shown, and a shorter match is neither shown nor cut further. For the gasket and five rounds that is `81` holes covering `81/1024` of the triangle, instead of the whole `1 &minus; (3/4)^5`, so a filled picture looks bland: nearly all of it stays filled. Draw mode looks like the usual gasket.

:::tip
Try the two-way cut with the word 01 and then 0, then turn and flip one piece at a time. Try the four-way cut with the two-digit word 10 and compare it with 01.
:::
