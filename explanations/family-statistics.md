---
game: Make many pretend families and find out who has more sisters, a boy or a girl; there is nothing to win or lose.
howToPlay: Guess first, then press a number to add that many families and watch the last two numbers. Press Reset to start again.
---

Do men have more sisters than women? It is tempting to say yes. With one son and one daughter, the boy has a sister and the girl has none. With a son and two daughters, the boy has two sisters and each girl only one. A girl never counts herself, so surely boys do better. They do not: over all families, a boy and a girl have the same number of sisters on average. The puzzle is taken by the original page from Ruma Falk&rsquo;s book on understanding probability.

## The families the argument forgets

Take every family of three children, listed in birth order, so that there are `8` equally likely ones. One has three boys, three have two boys and a girl, three have a boy and two girls, and one has three girls.

> `boys&rsquo; sisters: 0 + 3&times;2 + 3&times;2 + 0 = 12`
> `girls&rsquo; sisters: 0 + 0 + 3&times;2 + 1&times;6 = 12`

In the mixed families the boys are ahead. The all-girl family gives six sisters to girls and none to boys, and that makes up the difference exactly. There are also `12` boys and `12` girls, so the average is one sister each.

## Every family size

A family with `s` girls and `n &minus; s` boys gives its boys `s(n &minus; s)` sisters and its girls `s(s &minus; 1)`. The number of birth orders with `s` girls is a [binomial coefficient](wiki:Binomial_coefficient), and adding up over all `s` gives the same total, `n(n &minus; 1)2<sup>n&minus;2</sup>`, for boys and for girls. That is `n(n &minus; 1)/4` per family on each side, or `(n &minus; 1)/2` sisters for each boy and each girl.

There is a shorter way to see it. Pick any child. Whether that child is a boy or a girl says nothing about the other `n &minus; 1` children: each of them is a girl with the same chance. This is [independence](wiki:Independence_(probability_theory)), and it works even if girls and boys are not equally likely, as long as every birth has the same chance.

## What the numbers should come to

Here a family has 0 to 5 children, with chances of about 32.5, 33.8, 19.5, 9.1, 3.3 and 1.8 in a hundred, and each child is a girl or a boy on a fair coin. In the long run the [expected](wiki:Expected_value) number of children per family is about `1.222`, half of them boys, and the average number of sisters is `65/94`, about `0.691`, for a boy and for a girl alike. With ten or a hundred families the two averages can be far apart, either way round. Add thousands and they close in, as the [law of large numbers](wiki:Law_of_large_numbers) says they should.

## When it stops being true

The equality needs the sex of one child to tell you nothing about the others. Suppose every couple had children until the first boy and then stopped. The family size would now depend on who was born. A boy would have `1` sister on average and a girl `2`. The same happens if some families are more likely than others to have girls: then a girl is a hint that she has more sisters. The simulation here does neither.

:::tip
Press 10 a few times, pressing Reset in between, and note which average is larger each time. Then do the same with 10000.
:::
