---
game: Six grey rectangles sit on striped bands; every one is painted exactly the same grey, though some look lighter.
howToPlay: Drag the blue dot to visit a rectangle, or focus it and use the arrow keys. Move the sliders to change the bands and the shades.
---

The surprise is not a trick with paint. All six small rectangles are filled with one colour; the striped background makes your eyes report two different colours.

## One grey, six patches

The applet paints six tall bands, alternating dark and light, and lays six patches on them: three near the top of the dark bands and three near the bottom of the light bands. Every patch gets the very same [luminance](wiki:Luminance). That is the page's claim, "The gray rectangle are of the same shade", and the logic test confirms it for all 6,996 band-width and patch-height settings: the six fills are always identical. What changes is your [simultaneous contrast](wiki:Simultaneous_contrast) with the neighbouring band. The page also says the patches that look lighter are the ones inside the darker bands.

## Six pieces, not three

This is the vertical, V-shaped version of [White's illusion](wiki:White%27s_illusion). In the opening picture each patch is 72 units tall but only 22 wide, so its long vertical sides touch the stripes next door: a patch on a dark band touches a light one, and a patch on a light band touches dark ones. The illusion still appears, which is the page's second claim. Bogomolny explains it by the eye joining the six visible pieces into one bar, as though a longer band hid the middle, and reading its lightness as an average of the pieces and their surroundings. With the opening dark and light at 0 and 100, that average is `(0 + 100) / 2 = 50`, the middle grey `#808080` painted on all six patches; the logic test checks this for every evenly spaced pair of band shades. This is a proposal about seeing, not a calculation the program makes: it always paints one grey.

## Where the numbers come from

The picture is 400 by 400. The bands start 20 units from the top and bottom, so they are 360 units tall. A band is `round((height × 2/3) × (W/100) / 6)` units wide, with W between 40 and 105; the six patches in a row are twice `round((bandHeight/2.5) × (H/100) / 2)` units tall, with H between 0 and 105. The logic test compares every one of those 6,996 pairs with a second transcription of the applet's own draw method, rectangle by rectangle. The three colour sliders run from 0 to 105 just as in the applet and make a grey from three equal channels; above 100 the old Java colour constructor would throw an exception, so this port saturates to white instead of breaking the picture. Adelson's [T-junction](wiki:T-junction) explanation was written for the horizontal version; the page argues it does not apply here, and this port follows that reading.

:::tip
Set the patch shade to 50 and slide the dark and light bands close together, then far apart. Does the grey itself ever change?
:::
