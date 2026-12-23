---
game: "This is an illusion to explore, not a game to win: small squares can look whiter or blacker than big squares even though every square is the same colour."
howToPlay: Move the sliders, or drag the dot on the ruler, to change how many squares you see and how much of each little space they fill. Press Switch colors to turn light and dark around; the dot also moves with the arrow keys.
---

At first glance the little squares seem to shine more brightly than the large ones. The picture gives the eye a reason to group them differently, but the colours on the screen never change. Here is exactly what the applet draws and what the page claims about it.

## The claim, word for word

Bogomolny's page says: <q>Small white squares appear whiter than big white quares and small black squares appear blacker than the big black squares. There is of course no diffrence in the colors. Brightness of small squares appears to be enhanced by the background.</q> (The spelling is the original page's.) The test checks the part a computer can check: all `N&sup2;` small squares and all `(N&minus;1)&sup2;` large squares use one foreground colour on a flat background, no shading, at every one of the 9 &times; 101 settings and six canvas sizes. At the opening setting of 75 percent fill, the small squares are strictly larger than the big ones for every grid size. The [illusion](wiki:Optical_illusion) is in the looking, not in the paint.

## How the picture is built

Let `S = min(width, height) &minus; 20` be the side of the drawn [square](wiki:Square_(geometry)), centred on the canvas. With `N` across and `P` percent fill, the applet uses a step `step = S &middot; P / (100 &middot; N)` and rounds it to get the small side `a = round(step)`. Grid points are spread over `S &minus; step`, so the gap between neighbours is `g = round((S &minus; step)/(N &minus; 1) &minus; a) + 1` and the large squares have side `b = 2 &middot; round(g/2) &minus; 1`. The `N &times; N` small squares sit on the grid points; the `(N&minus;1) &times; (N&minus;1)` large ones sit between them. The arithmetic above keeps Java's integer rounding, and the test compares every rectangle with a second transcription of the applet's `Draw()` bytecode.

## When the edges seem to wave

The page adds: <q>When squares of both colors are nearly equal we may observe Kitaoka's illusion or Kitaoka's waves (after Japanese artist Akiyoshi Kitaoka): the edges of the squares do not appear to form straight lines.</q> Since all the squares share one colour, "nearly equal" here means the small and large sides (and so the light and dark patches) are nearly equal. With 8 squares across, `P = 53` gives `a = b = 23` board units and the ink covers about 52 percent of the field. The test searches all 101 fill values for every `N` from 2 to 10 at six canvas sizes: there is always a setting with `|a &minus; b| &le; 1` and about half the field filled. That is the setting to try for wavy edges.

## What is different here

The applet's own defaults are a pale green background (`c0dcc0`) and black squares, but the cut-the-knot page embeds it with `bcolor=ffffff` and `fcolor=000000`. This page follows the page's white and black, expressed in the site's light and dark [colour](wiki:Color) tokens so the illusion still reads at night; Switch colors exchanges the two just as the applet's checkbox does. The ruler under the picture is a modern stand-in for the applet's Fill scrollbar. Unlike Contrast I's uniform bar over a grey gradient, Contrast2 and Contrast4's grey bands (White's illusion) or Contrast3's grey ring (Koffka), Contrast II draws only two flat colours and two interleaved grids. Its `N` scrollbar runs from 2 to 10 (the AWT control's `maximum &minus; visible`), which is why the page offers fewer squares than you might expect from the raw number 12 in the bytecode.

:::tip
Set Squares across to 8, drag the ruler dot near 53 percent, then press Switch colors: watch whether the square edges look straight when the two sizes match.
:::
