---
game: "nothing to win here: a banner repeats *What Is It?* across the line and hides the punch line."
howToPlay: hover over the banner, or press Reveal, to swap in the punch line. Type your own punch line or change the font size and watch how many copies fit.
---

This applet is a droodle caption: it repeats the question *What Is It?* across a banner and shows the answer only while the mouse is over it. The interesting part is not the joke but how the line is built: a [greedy](wiki:Greedy_algorithm) loop measures the text and stops at the last copy that fits.

## How many copies fit

Write `m` for the width of the message and `s` for the width of one space. The applet starts with an empty line and adds `message + " "` while the line plus one more message is still narrower than the banner `W`. So the number of copies `n` is the largest one with `(n - 1)(m + s) + m &lt; W`, that is `n = ceil((W - m) / (m + s))` when `W &gt; m`, and `n = 0` otherwise. The logic test tries every short message and every width up to its limit, with a plain font and a kerned one, and checks the loop against that formula.

## One space too many

Each copy is followed by a space, and the space is added *after* the fit test: the loop checks the line plus the next message, never the space that comes with it. So the finished line can be up to one space wider than the banner, and the centred position `x = (W - line) / 2` can be negative. That is an [off-by-one](wiki:Off-by-one_error) quirk of the original, kept here: the test checks both the bound `line &lt; W + s` and that a negative x uses Java's integer division, which truncates toward zero (`-1 / 2` is `0`, not `-1`).

## The punch line

Hovering swaps both the message and the colours: the background becomes the old text colour and the text the old background. Swapping twice is an [involution](wiki:Involution_(mathematics)): it returns exactly where it started. That is the whole applet - no score, no ending, just a caption that answers the question it asks.

:::tip
Try a long punch line at a big font size: the line grows past the banner on both sides, just as it did in the applet.
:::
