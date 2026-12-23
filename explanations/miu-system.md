---
game: You start with the word MI. Four rules let you make new words from the newest one, and the question is whether you can ever make the word MU.
howToPlay: "Press a rule's button to use it on the top word. When a rule fits in more than one place, click the letter where you want it. Remove last takes back the newest word."
---

The MIU system is a tiny [formal system](wiki:Formal_system) from Douglas Hofstadter's book *Gödel, Escher, Bach*: one axiom (MI), four rules, and words of three letters. A word you can make is a theorem. The puzzle: is MU a theorem?

## The rules

With x and y standing for any strings: (1) `xI → xIU`, (2) `Mx → Mxx`, (3) `xIIIy → xUy`, (4) `xUUy → xy`. The page's text prints rule 1 as "xI → xIM", but the applet's button, like Hofstadter's book, adds a U, and the page follows the applet. The test applies the rules to every word in a search and checks them against a second, independent version.

## An invariant answers the puzzle

Count the I's. The axiom MI has one. Rule 1 adds a U and rule 4 drops two U's, so neither changes the count. Rule 2 doubles it. Rule 3 removes three. Starting from 1 (not a multiple of 3), doubling 1 or 2 gives 2 or 4, and neither is a multiple of 3; subtracting 3 changes nothing mod 3. So the number of I's is never a multiple of 3. MU has no I's, and 0 is a multiple of 3, so MU is <b>not</b> a theorem, however long you try. The test searched all 299,108 theorems of up to 26 letters and found no word with a multiple of 3 I's and never MU.

## What can be made

The test also found that every word that is M followed by up to seven I's and U's, with the number of I's not a multiple of 3, can be made. (Some, such as MUUUUUUI, need words much longer than themselves on the way; the applet allows up to 10,000 letters.) So the invariant does not just forbid words: it describes the theorems, at least among the short words.

:::tip
Make MIIU, then MIIIIU... which rule gets rid of three I's at once? Can you ever reach a word with exactly 3 I's?
:::
