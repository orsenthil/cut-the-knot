---
game: A computer breeds ten guesses at the shortest way to swap the frogs and the toads; press Puzzle to try the row yourself.
howToPlay: Press 1 Step, 100 Steps or 1000 Steps to breed a generation, and pick the puzzle size and the Best or Worst strategy.
---

The computer here is not solving the puzzle directly. It is breeding guesses, the way a farmer breeds better crops: ten guesses are kept at a time, each is scored by how far it gets, and the better-scoring ones are more likely to become parents. A [genetic algorithm](wiki:Genetic_algorithm) is this idea turned into a loop.

## A guess is a string of moves

The puzzle is [Toads and Frogs](wiki:Toads_and_Frogs): N frogs on the left, M toads on the right, one empty square between them. Frogs move right, toads move left, by sliding into the hole next door or jumping over one animal of the other kind. Every solution takes exactly `MN + M + N` moves: `MN` jumps and `M + N` slides.

The applet numbers the squares from 0 and writes a guess as a string of square numbers: *make the move that starts on square i*. The whole string is a chromosome, and each number is a gene. To score a guess, start from the opening row and follow the string: a number naming a legal move is played and scores one point; the rest are skipped. The score is called the guess&rsquo;s [fitness](wiki:Fitness_function).

## Breeding better guesses

Ten chromosomes are kept, sorted with the fittest first. Two parents are picked by a roulette weighted by fitness: each one&rsquo;s slice of the wheel is as big as its score, so a guess that scores 9 is three times as likely to be picked as one that scores 3.

One cut point is chosen and each child takes the front of one parent and the back of the other. Then, with probability one half, a child is changed: either one gene is replaced by a random square number (a mutation), or a stretch of genes is shifted round by one place (a rotation). The applet&rsquo;s two strategies decide who is replaced. **Best** keeps the top chromosome and fills the other nine places with children. **Worst** throws away the two weakest and puts children in their places, and once in ten steps it throws away two chromosomes chosen at random instead.

## The numbers the applet really uses

The original page says the chromosomes are &ldquo;5 genes longer than necessary&rdquo;. The applet&rsquo;s code builds `10&middot;MN + M + N + 5` genes: 101 for the 3+3 puzzle, where a solution needs 15 moves and 20 would be five longer. The page&rsquo;s &ldquo;720 elements&rdquo; for 3+3 is `6!`, the orders of six *labelled* animals; the puzzle has 140 positions, `7!/(3!&middot;3!)`, and the guesses are strings of 101 numbers from 0 to 6.

Some of the page&rsquo;s counts do hold. For 3+3 there are exactly two solutions, each 15 moves long. &ldquo;Usually finds one in less than 1000 iterations&rdquo; held in all 40 seeded replays of the algorithm, with a median of 28; &ldquo;about 20-30 steps&rdquo; for 2+2 did not, since its 49 genes usually score a solution on the very first step. The essay&rsquo;s relatedness arithmetic (1/2 for parent and child, 1/4 for grandparents, 3/4 for sisters among ants and bees) is also correct: each shared ancestor contributes `(1/2)<sup>generations</sup>`.

## Why the search is hard

Fitness rewards a string that moves many pieces, but a long legal run can end in a dead end, and the score cannot see that. So a population can settle on a good-looking guess that leads nowhere: a [local maximum](wiki:Hill_climbing), as the page says. On the 5+5 puzzle a guess has 265 genes, and in 40 replays only 12 found a solution within 1000 steps. Evolution is not a puzzle solver, and it is not in a hurry.

:::tip
Set the size to 1 and 5 and press 1 Step: with one frog the puzzle is so easy that the answer turns up almost at once. Then try 5 and 5 and watch how long the best score sits still.
:::
