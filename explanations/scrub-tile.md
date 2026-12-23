---
game: "Close the ring: put all ten words in the ten cells so every word touches only words that share a letter with it."
howToPlay: Tap a word, then a cell. Tap a filled cell to take its word back. You can also drag a word, or use Tab and the arrow keys.
---

Tom Rodgers's scrub tiles are word dominoes: two words may sit side by side only when they share a letter. The ten words here hide a small graph, and the ring of ten cells asks for a loop through it. One of the two word sets has such a loop; the other is a famous graph that has none.

## Every letter appears exactly twice

The ten words hold thirty letters, but only fifteen different ones, and each appears exactly twice: D in DIM and RED, I in DIM and WIT, and so on. That means two words share at most one letter, and every word has exactly three partners. Draw a dot for each word and a line between two dots when the words share a letter: this is a [graph](wiki:Graph_(discrete_mathematics)) with ten dots, fifteen lines, and every dot of [degree](wiki:Degree_(graph_theory)) three.

## The ring asks for a Hamiltonian circuit

The cells are not a row but a cycle: cell 10 is next to cell 1. Filling them so that neighbours share a letter is a permutation of the words in which every consecutive pair, the last and the first included, is joined. That is exactly a [Hamiltonian circuit](wiki:Hamiltonian_path): a loop that visits every dot once. The applet checks the closing pair too, so a chain that is merely a path does not count.

## Variant 1 is the Petersen graph

The HUT/SON set gives the [Petersen graph](wiki:Petersen_graph), usually drawn as a pentagon with a five-pointed star inside and a spoke from each star point to the pentagon. It has no Hamiltonian circuit. The usual [pigeonhole](wiki:Pigeonhole_principle) proof counts how often a supposed circuit crosses between pentagon and star: an even number of times. With two crossings the pentagon part and the star part would have the same two ends, but a path through all five points of a pentagon has ends that are neighbours (a step of 1), while in the star the ends are a step of 2 apart. Four crossings need a longer count and fail for the same reason: the two pentagon paths and the two star paths would each have to join pairs of neighbours, and the pairs they need are different. The logic test did not lean on the proof: it tried all 3,628,800 orders of the ten words and found no loop.

## Variant 2 has six loops

With HOT and SUN the graph changes just enough to become Hamiltonian: there are six loops, counting a loop once however it is rotated or reversed. One is DIM&ndash;WIT&ndash;HOT&ndash;MOB&ndash;CUB&ndash;CAR&ndash;SAW&ndash;SUN&ndash;HEN&ndash;RED and back to DIM. The applet's own word list is in exactly that order, so in variant 2 you can simply place the words in the order the tray shows them.

The page says the second variant is solvable, the first is not, and the first is the Petersen graph. The logic test confirmed all three, by searching every arrangement rather than trusting the page.

:::tip
Fill all ten cells in variant 1 and watch the ring refuse to close. Then try variant 2 and look for where the loop has to pass.
:::
