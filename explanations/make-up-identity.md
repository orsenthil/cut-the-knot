---
game: every row has a target in brackets and a row of digits. Put signs between the digits so the row works out to the target.
howToPlay: press a gap to pick a sign, use Expand and Shrink to add or remove gaps, and Help if you are stuck.
---

Each row gives you a target and a sequence of digits, and asks for the signs that turn the digits into an expression equal to the target. This is the Make An Identity applet from cut-the-knot.org, a family of arithmetic practice pages - one of them is [four 4's](wiki:Four_fours). The applet is embedded in its many variant pages (four 4's, seven digits to 1-30, and so on); the page linked below is the series index.

## Where the target comes from

The target is not chosen first. The applet builds a random expression from the digits, evaluates it, and shows the value as the target - so every row has at least one solution by construction. The evaluator follows the usual [order of operations](wiki:Order_of_operations): `+ -` weakest, then `* /`, then `^` (right to left), with brackets first and a minus sign allowed in front of a number or a bracket. Division is ordinary real division and the final value is cut down to a whole number, so `10/4` counts as `2`. The logic test checks the evaluator against a second parser on every `a op b op c` with digits 1-9.

## The page's claim about spaces

The series page says the evaluator ignores spaces, "in particular this means that multidigit numbers can be used freely". That is only half true. Spaces are skipped, but each run of digits is one number token, so `1 2 3` is three numbers in a row and does not parse, while `123` is the number 123. That is why Shrink matters: it removes all spaces and joins the digits. The test pins both halves: `12 34` fails, `1234` works. The applet's own rows start spaced out, so a row only starts making sense once you have pressed Shrink (or put a sign between every pair of digits).

## How the rows are made

ExpressionCreator is a random-expression machine. It adds chunks of one, two or three digits - `a+b`, `a-b`, `a*b`, a small division, a two-digit number - until the requested number of digits is used, then drops `+ -` (and sometimes `*`) between the chunks. If the target was fixed (the two target boxes hold the same number), it patches the expression with the Augment helpers until the value is exactly the target; otherwise it retries until the value lands in the target range. Ten rows are made and sorted by target. The port keeps the original's odd orderings, and the test compares it with a second transcription of the bytecode over 168 seeded runs.

## The five symbol sets

The applet's `WhichSelection` parameter picks which characters you may insert: only `+ -`, a set with brackets, one without, a long set with `^`, or the decimal set. Expand doubles the gaps (it puts a space on both sides of every character), and Shrink deletes every space, so the two together give you a fresh, roomier row. The solution is seldom unique - many sign choices reach the same target - and Help just shows the one the generator used.

:::tip
Try the page's example: target 10 with the digits 8 5 6 1 4, as `8*5 - 6*(1 + 4)`. Then press Shrink and watch the same expression become readable when the spaces between digits are gone.
:::
