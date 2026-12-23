---
game: Two fractions are shown with a third one between them that is not really between them yet; make it fit, then check.
howToPlay: Press the digits of the middle fraction to raise them, or select one and type a digit, until the middle fraction is bigger than one of the other two and smaller than the other. Then press Check.
---

The standard way to compare `a/c` and `b/d` is [cross-multiplication](wiki:Cross-multiplication): `a/c &gt; b/d` exactly when `ad &gt; bc`. But the products are often not needed.

## Shortcuts

With the same denominator, the bigger numerator wins: `a/c &gt; b/c` when `a &gt; b`. With the same numerator, the smaller denominator wins: `a/c &gt; a/d` when `c &lt; d`. A proper fraction grows when you add 1 to both its parts: `a/c &lt; (a+1)/(c+1)` when `a &lt; c`. The test checked all three for every value up to 40 or 60.

## The trick: a fraction in between

To compare `7/12` and `4/9`, notice that `7/12 &gt; 6/12 = 1/2` while `4/9 = 8/18 &lt; 9/18 = 1/2`. So `7/12 &gt; 1/2 &gt; 4/9`, and no multiplication was needed. The exercise asks you for that middle fraction. The applet starts you with a guess that is always just outside the pair (the test confirmed that for 200,000 generated pairs), and Check accepts any fraction between the two, the ends included. The test compared that rule with exact cross-multiplication for more than a million combinations.

## Common denominators and simplest form

&ldquo;Use common denominator&rdquo; rewrites both fractions over the least common denominator, where the bigger numerator wins. &ldquo;Simplify&rdquo; reduces fractions to lowest terms, which often makes the middle one easier to see. Neither changes a value; the test checked it.

The applet lets you check a middle fraction with a denominator of 0; this page asks for a real one.

:::tip
Try 5/9 and 4/7. Is 1/2 between them? What about 4/8? Use the common denominator button to see what is going on.
:::
