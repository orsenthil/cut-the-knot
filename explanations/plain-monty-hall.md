---
game: "A car hides behind one of three doors and goats hide behind the other two: try to end up with the car."
howToPlay: "Pick a door. The host opens a goat door, then you pick again: stay with your door or switch to the other one."
---

This is the [Monty Hall problem](wiki:Monty_Hall_problem) played the plain way: you really click twice. Once the host has opened a goat door, two doors are left, and it is tempting to think each has a 50-50 chance. The four bars say otherwise.

## Two bars move every round

Whatever you click the second time, the applet changes two counts. If your first door had the car, staying won and switching lost; if it had a goat, switching won and staying lost. So `switched and lost = stayed and won` and `switched and won = stayed and lost`, always, as the page with the original applet says: what you do only decides which of the two was your own result. The test checked this over 60,000 rounds of random clicking.

## Count the cases

Your first door hides the car in 1 case out of 3. The host never changes that: he can always open a goat door, so opening one tells you nothing about your own door, which keeps its `1/3`. The other `2/3` now sits on the one closed door you did not pick. Counting the 9 equally likely pairs (where the car is, which door you pick), with the host's coin toss when he has two goats to choose from, staying wins 6 of 18 weighted cases and switching 12 of 18. This is [conditional probability](wiki:Conditional_probability); [Bayes' theorem](wiki:Bayes'_theorem) gives the same answer.

## A small change from the applet

The applet let you click the host's open goat door as your second choice, and then counted a "switched and lost" and a "stayed and won" even when staying had lost. Its page asks you to click your first door or the other closed one, so here the open door cannot be chosen. Everything else, the host's random choice between two goats and the four counts, is as in the applet.

:::tip
Play twenty rounds always staying, then press Reset and play twenty always switching. Which bars grow faster? See also [The Monty Hall Problem](../monty-hall/), which plays a round in one click.
:::
