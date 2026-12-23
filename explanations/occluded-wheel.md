---
game: A wheel turns behind a row of upright pickets, and your eyes may see a whole wheel or a spider of loose spokes. There is nothing to win.
howToPlay: Press Start to set both moving, or drag the two dots to slide the fence and turn the wheel. Change the sliders, press Step to look one moment at a time, and press Reset to begin again.
---

One wheel, one fence, and yet two different pictures. What is on the screen is easy to measure; what the eye reports is not.

## The claim, word for word

Bogomolny's page says: <q>The applet shows a wheel that may rotate and a picket fence that may move horizontally. Depending on several parameters, the eye may indeed see the wheel or a spider like design. This is known as Roget's &ldquo;Palisade&rdquo; Illusion. I would think that Poggendorff's illusion lies at the root of the present one. However, the latter does not appear if only the fence or only the fence move. When draw thickly, the spokes seem (to me) to acquire a bluish cue.</q> The repeated &ldquo;fence&rdquo; is in the original; nearby pages make the intended contrast wheel versus fence. <q>Spider</q>, <q>seem</q> and <q>bluish</q> are reports about [seeing](wiki:Visual_perception), so no coordinate test can confirm them. The [Poggendorff illusion](wiki:Poggendorff_illusion) is named as a guess, not proven here.

This is *not* the claim of the sibling applet Occluder Importance. That page says you see either a wobbling regular n-gon or moving, stretching and shrinking line segments, depending on whether occluders hide the corners: the [motion binding](wiki:Binding_problem) effect. Here the object is one wheel and the occluders are pickets that slide across it; the alternatives are a wheel and a spider, in Roget's palisade illusion.

## What the applet actually draws

On the page's 600&times;560 board, [geometry](wiki:Geometry) fixes the first radius: `R = round(min(600, 560)/2 &minus; 50) = 230`. A disc of radius `R` is painted in the foreground colour, then a disc of radius `Ri = R &minus; rim` in the background colour, leaving a ring. `N` lines run from the centre to `Ri` at angles `Angle + i&middot;2&pi;/N`. After that, vertical rectangles are painted over everything: `fillRect(x, Cy &minus; R &minus; 10, Wp, 2(R + 10))`, for `x` from `X0` in steps of `Wp + Gp`, in black with alpha `255 &minus; T`.

The eight sliders keep the applet's own ranges: rim 0&ndash;20, spoke 1&ndash;12, spokes 4&ndash;44, transparency 0&ndash;255, both speeds 0&ndash;50, picket width 1&ndash;50 and gap 1&ndash;50. Only the positions change; the wheel and the pickets keep their shapes.

## The two motions

Every 40 ms the applet adds `&pi;/(70 &minus; WheelSpeed)` to the angle (zero when the speed is zero) and adds `+FenceSpeed` or `&minus;FenceSpeed` to `X0`, depending on the Opposite checkbox. The fence pattern repeats every `P = Wp + Gp` units, so from the same picture it comes back after `P / gcd(FenceSpeed, P)` frames. If the fence speed is a multiple of `P`, nothing appears to move even though `X0` changes. The wheel returns to the same angle after `2(70 &minus; WheelSpeed)` frames.

Turning either speed to zero leaves the other motion untouched. That is the testable half of the page's claim that one motion alone is different: the two fields are independent. Whether that changes what you *see* is for your eyes, not for the code.

## Checked, and what changed

The logic test keeps a second, literal transcription of the applet's constructor, `init()`, `DrawFence()`, `DrawWheel()` and `run()`. It compares every spoke endpoint, every visible picket and every motion step with the core over all values of each option and over 20,000 random configurations. It checks the wheel's and fence's repeat times, the fixed picket band, and the fact that the spoke colour never changes with width: the &ldquo;bluish&rdquo; in the page is a perception, not a different colour in the code.

**Deviations:** the Java thread is now a 40 ms browser animation with a Step button; the fence phase is kept in the repeating interval instead of letting `X0` grow without bound (the visible picture is identical); the two dots stand in for editing `X0` and the angle by hand; and foreground, background and highlight colours come from the site's theme tokens, so the wheel is light on a dark page. The options, their ranges and the motion formulas are unchanged.

:::tip
Try 40 thick spokes with a narrow gap and both speeds high, then set the wheel speed to zero: the spokes stop, but the fence still cuts across them. Which picture do you see now?
:::
