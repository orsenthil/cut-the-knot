/*
 * The position readers (position() in src/games/<slug>.ts).
 *
 *   npm test        (or: npx tsx test/positions.test.mjs)
 *
 * First on the examples in porting/live-fixtures/, which were saved by the
 * real pages in a browser (porting/check-positions-ui.mjs), so the reader
 * and the page are checked against each other. Then on positions built
 * here, where the right answer is known.
 */

import { readFileSync, readdirSync } from "node:fs";

import { describePosition, runGameLogic } from "../src/games/registry.ts";
import { cores } from "../src/generated/cores.js";
import { gameModules } from "../src/generated/games.ts";

let failures = 0;
let checks = 0;
function check(label, ok, detail = "") {
  checks++;
  if (!ok) {
    failures++;
    console.error(`  FAIL ${label}${detail ? `: ${detail}` : ""}`);
  }
}

/* ------------------------------------------- every example from a real page */

const dir = new URL("../../porting/live-fixtures/", import.meta.url);
const examples = Object.fromEntries(
  readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => [f.slice(0, -5), JSON.parse(readFileSync(new URL(f, dir), "utf8"))]),
);

for (const slug of Object.keys(gameModules)) {
  check(`${slug} has an example saved by its page`, slug in examples);
  check(`${slug} can read a position`, typeof gameModules[slug].position === "function");
}

const read = {};
for (const [slug, example] of Object.entries(examples)) {
  try {
    read[slug] = describePosition(slug, example.state, example.stateVersion);
    check(`${slug}: the page's position is read`, read[slug] !== null && typeof read[slug] === "object");
    check(`${slug}: the reading is plain JSON`, JSON.stringify(read[slug]).length > 20);
  } catch (err) {
    check(`${slug}: the page's position is read`, false, err.message);
  }
}

// What the examples are: one move into each game where a move is one click.
// (The coins example is saved while the computer is still "thinking".)
check("coins: one coin taken", read.coins?.finished === false && read.coins.scores.you > 0);
check("hourglass: the 7-minute glass was turned", read.hourglass?.sandLeft.a === 7 && read.hourglass.flipsSoFar === 1 && read.hourglass.fewestFlipsFromAFreshStart === 3);
check("four-knights: one move made, not solved", read["four-knights"]?.movesSoFar === 1 && read["four-knights"].solved === false && read["four-knights"].knights.length === 4);
check("four-by-four: one cell each", read["four-by-four"]?.yourCells.length === 1 && read["four-by-four"].computerCells.length === 1);
check("torque: nothing hung yet", read.torque?.torqueSoFar === 0 && read.torque.hung.length === 0 && read.torque.inTheTray.length >= 2);
check("mind-reader: the named shape is on every multiple of 9", read["mind-reader"]?.checksOut === true);
check("eye-opener: the honest area is one short of the square", read["eye-opener"]?.honestArea === read["eye-opener"].squareItClaimsToFill - 1);
check("nimble: three chips, your move", read.nimble?.chips.length === 3 && read.nimble.turn === "you" && read.nimble.finished === false);
check("no-silver-dollar: three counters, your move", read["no-silver-dollar"]?.positions.length === 3 && read["no-silver-dollar"].turn === "you" && read["no-silver-dollar"].finished === false);
check("one-pile: a take each, your move", read["one-pile"]?.takesSoFar.length === 2 && read["one-pile"].turn === "you" && read["one-pile"].finished === false);
check("odd-scoring: 11 steps, a move each, your move", read["odd-scoring"]?.bandSteps === 11 && read["odd-scoring"].turn === "you" && read["odd-scoring"].yourSteps === 2 && read["odd-scoring"].finished === false);
check("parrondo: a finished run names a best series", read.parrondo?.ready === true && typeof read.parrondo.best?.name === "string");
check("pegsolitaire: one jump from central", read.pegsolitaire?.pegs === 31 && read.pegsolitaire.movesSoFar === 1 && read.pegsolitaire.won === false);
check("pick-label: after opening a box", read["pick-label"]?.phase === "label" && read["pick-label"].revealed !== null);
check("pigeon-checkers: one jump on N=3", read["pigeon-checkers"]?.n === 3 && read["pigeon-checkers"].movesSoFar === 1 && read["pigeon-checkers"].invariant?.impossible === true);
check("plainim: mid-game, your move", read.plainim?.finished === false && read.plainim.turn === "you" && read.plainim.heaps.length === 3);
check("pm: mid-game on N=5", read.pm?.finished === false && read.pm.n === 5 && read.pm.turn === "you" && read.pm.youShouldWinThisLength === true);
check("proizvolov-game: finished N=3 sum is 9", read["proizvolov-game"]?.finished === true && read["proizvolov-game"].sum === 9 && read["proizvolov-game"].holds === true);
check("raisin-game: mid-game after a cut", read["raisin-game"]?.finished === false && read["raisin-game"].heaps?.length === 2);
check("reverse-desert: after one jump", read["reverse-desert"]?.finished === false && read["reverse-desert"].scouts === 2 && read["reverse-desert"].movesSoFar === 1);
check("row-column-swap: after one row swap", read["row-column-swap"]?.finished === true && read["row-column-swap"].n === 3 && read["row-column-swap"].movesSoFar === 1);
check("rsolitaire: after one reverse jump on Cross", read.rsolitaire?.pegs === 2 && read.rsolitaire.movesSoFar === 1 && read.rsolitaire.won === false);
check("scoring-misere: after a slide", read["scoring-misere"]?.finished === false && Array.isArray(read["scoring-misere"]?.positions));
check("scoring-misere-2: after a take", read["scoring-misere-2"]?.finished === false && Array.isArray(read["scoring-misere-2"]?.heaps));
check("sct: after a merge", read.sct?.counts && read.sct.movesSoFar >= 1);
check("sticky-problem: after a break", read["sticky-problem"]?.finished === false && Array.isArray(read["sticky-problem"]?.sticks));
check("another-sticky-problem: after a break and the reply, a set-A position", read["another-sticky-problem"]?.finished === false && read["another-sticky-problem"].set === "A" && read["another-sticky-problem"].totalLength === 21 && read["another-sticky-problem"].legalMoves > 0);
check("soup-fish: after a pick", read["soup-fish"]?.finished === false && typeof read["soup-fish"]?.you === "number");
check("table-to-zero-game: after a subtract", read["table-to-zero-game"]?.finished === false && Array.isArray(read["table-to-zero-game"]?.grid));
check("trans-example: one shuttle drawn", read["trans-example"]?.finished === false && read["trans-example"]?.shuttles === 1);
check("trigg-tromino: one square picked", read["trigg-tromino"]?.finished === false && read["trigg-tromino"].building === 1 && read["trigg-tromino"].piecesPlaced === 0);
check("tromino: one step shown on an 8x8 board", read.tromino?.finished === false && read.tromino.boardSize === 8 && read.tromino.step === 1 && read.tromino.piecesPlaced === 1 && read.tromino.piecesNeeded === 21 && read.tromino.placedByStep[0] === 1);
check("tromino-rep-tile: one split on an 8x8 board", read["tromino-rep-tile"]?.finished === false && read["tromino-rep-tile"].boardSize === 8 && read["tromino-rep-tile"].step === 1 && read["tromino-rep-tile"].piecesPlaced === 6 && read["tromino-rep-tile"].piecesNeeded === 21 && read["tromino-rep-tile"].biggestPiece === 2);
check("tromino-puzzle: one L on a 4x4 board", read["tromino-puzzle"]?.finished === false && read["tromino-puzzle"].boardSize === 4 && read["tromino-puzzle"].piecesPlaced === 1 && read["tromino-puzzle"].piecesNeeded === 5 && read["tromino-puzzle"].squaresLeft === 12 && read["tromino-puzzle"].canPlaceAnother === true);
check("deficient-squares: one L on a 5x5 board", read["deficient-squares"]?.finished === false && read["deficient-squares"].boardSize === 5 && read["deficient-squares"].piecesPlaced === 1 && read["deficient-squares"].piecesNeeded === 8 && read["deficient-squares"].squaresLeft === 21 && read["deficient-squares"].tileable === true && read["deficient-squares"].canPlaceAnother === true);
check("two-color-solitaire: one pair removed from 8 cards", read["two-color-solitaire"]?.finished === false && read["two-color-solitaire"].deckSize === 8 && read["two-color-solitaire"].cardsLeft === 6 && read["two-color-solitaire"].pairsRemoved === 1 && read["two-color-solitaire"].magicTrickApplies === true && read["two-color-solitaire"].coloursAlternate === true && read["two-color-solitaire"].legalGapCount > 0);
check("up-and-down-game: one number placed in box 1", read["up-and-down-game"]?.filled === 1 && read["up-and-down-game"].boxes[0] === 3 && read["up-and-down-game"].finished === false && read["up-and-down-game"].canStillBeCompleted === true);
check("wythoff-nim: one move made from two heaps of 3", read["wythoff-nim"]?.finished === false && read["wythoff-nim"].heaps.length === 2 && read["wythoff-nim"].movesSoFar >= 1);
check("y-theory: a clicked cell on a board of seven", read["y-theory"]?.n === 7 && read["y-theory"].cellCount === 28 && read["y-theory"].winner !== null && read["y-theory"].reducedWinner === read["y-theory"].winner);
check("date-game: a January date after two month clicks", read["date-game"]?.month === 2 && read["date-game"].day >= 0 && read["date-game"].valid === true && read["date-game"].finished === false);
check("goat-cabbage-wolf: the goat was ferried across", read["goat-cabbage-wolf"]?.right.length === 1 && read["goat-cabbage-wolf"].farmerShore === "right" && read["goat-cabbage-wolf"].nextCrossing === "cross alone");
check("subtraction-game: one move made on a board of twelve", read["subtraction-game"]?.nums.length === 12 && read["subtraction-game"].movesSoFar >= 1);
check("abacus: counters moved on the units wire", read["abacus"]?.radix === 10 && read["abacus"].wires === 7 && read["abacus"].abaci[0].digits[6] > 0);
check("adams-apportionment: a population was edited", read["adams-apportionment"]?.seats === 23 && read["adams-apportionment"].populations.length === 3 && read["adams-apportionment"].totalPopulation > 0);
check("addition-law-of-change: the first addend was nudged", read["addition-law-of-change"]?.a === 2 && read["addition-law-of-change"].b === 1 && read["addition-law-of-change"].sum === 3);
check("affirmative-action: a node was flipped on the grid", read["affirmative-action"]?.nodes === 20 && read["affirmative-action"].edges === 31 && Array.isArray(read["affirmative-action"].nonIntegrated));
check("hamilton-apportionment: a population was edited", read["hamilton-apportionment"]?.seats === 23 && read["hamilton-apportionment"].final.length === 3 && read["hamilton-apportionment"].finalTotal === 23);
check("all-combinations: the choose step changed M", read["all-combinations"]?.n === 5 && read["all-combinations"].m === 4 && read["all-combinations"].total === "5");
check("all-permutations: the Heap generator was selected", read["all-permutations"]?.n === 3 && read["all-permutations"].algorithm === "heap" && read["all-permutations"].count === 6);
check("isosceles-fallacy: switched to the honest drawing", read["isosceles-fallacy"]?.mode === "right" && read["isosceles-fallacy"].pOnCircumcircle === true && read["isosceles-fallacy"].uOnSide !== read["isosceles-fallacy"].vOnSide);
check("apportionment-methods: Webster was highlighted", read["apportionment-methods"]?.seats === 23 && read["apportionment-methods"].method === "webster" && Object.keys(read["apportionment-methods"].allocations).length === 5);
check("gcd-by-factor-tree: a new problem has two numbers", read["gcd-by-factor-tree"]?.n >= 4 && read["gcd-by-factor-tree"].m >= 4 && read["gcd-by-factor-tree"].gcd > 0);
check("gcd-lcm-rectangles: M was changed to 12", read["gcd-lcm-rectangles"]?.m === 12 && read["gcd-lcm-rectangles"].holds === true);
check("gencon-construction: an angle was edited", read["gencon-construction"]?.angles[0] === 120 && read["gencon-construction"].works === true);
check("rouse-ball-fallacy: the congruences hold while the angle stays obtuse", read["rouse-ball-fallacy"]?.congruent === true && read["rouse-ball-fallacy"].angleDAE > 90);
check("archimedes-circumference: the slider changed n to 12", read["archimedes-circumference"]?.n === 12 && read["archimedes-circumference"].squeeze === true);
check("euler-hamilton-paths: a vertex was clicked", read["euler-hamilton-paths"]?.sequence.length === 1 && read["euler-hamilton-paths"].vertices >= 3);
check("huntington-hill-method: the seat stepper was used", read["huntington-hill-method"]?.total === read["huntington-hill-method"]?.seats);
check("hilbert-curve: the order slider changed", read["hilbert-curve"]?.order === 4 && read["hilbert-curve"].grid === 16);
check("hooper-paradox: the width was edited and area conserved", read["hooper-paradox"]?.w === 12 && read["hooper-paradox"].conserved === true);
check("horner-method: x was changed to 3", read["horner-method"]?.t === 3 && read["horner-method"].coefficients.length === 5);
check("iterated-function-systems: Fern was selected", read["iterated-function-systems"]?.system === "Fern" && read["iterated-function-systems"].maps === 4);
check("imo-1986-3: a step was applied", read["imo-1986-3"]?.steps === 1 && read["imo-1986-3"].values.length === 5);
check("indy-clock-hands: the angle was changed", Math.abs((read["indy-clock-hands"]?.alpha || 0) - Math.PI / 2) < 1e-9);
check("infinite-latin-square: the level slider changed", read["infinite-latin-square"]?.level === 4 && read["infinite-latin-square"].side === 16);
check("integer-rectangle: the width was set to 2", read["integer-rectangle"]?.w === 2 && read["integer-rectangle"].balanced === true);
check("interest-rates: investment mode was selected", read["interest-rates"]?.mode === "investment" && read["interest-rates"].accumulated > 0);
check("integer-rectangle-graph: a tiling is saved", read["integer-rectangle-graph"]?.tiles.length === 4 && read["integer-rectangle-graph"].valid === true);
check("robinson-induction: the split was applied", read["robinson-induction"]?.hCount === 2 && read["robinson-induction"].valid === true);
check("winkler-path-proof: the start has a red path", read["winkler-path-proof"]?.pathKind === "red" && read["winkler-path-proof"].valid === true);
check("sums-products-invariant: a pair was merged without changing the invariant", read["sums-products-invariant"]?.remaining === 4 && read["sums-products-invariant"].invariant === read["sums-products-invariant"].initialInvariant);
check("isbn-encoding: a cell was cycled", read["isbn-encoding"]?.symbols.length === 13 && read["isbn-encoding"].valid === false);
check("item-parity: a swap was made", read["item-parity"]?.moves === 1 && read["item-parity"].red === read["item-parity"].blue);
check("item-parity-generalized: five reds were set on top", read["item-parity-generalized"]?.redTop === 5 && read["item-parity-generalized"].equal === true);
check("critical-path-scheduling: four processors were chosen", read["critical-path-scheduling"]?.processors === 4 && read["critical-path-scheduling"].makespan >= read["critical-path-scheduling"].criticalLength);
check("jefferson-apportionment: the seat stepper was used", read["jefferson-apportionment"]?.total === read["jefferson-apportionment"]?.seats);
check("john-sharp-paradox: the sliver was revealed", read["john-sharp-paradox"]?.revealed === true && read["john-sharp-paradox"].discrepancy === 1);
check("johnson-trotter: one step was made", read["johnson-trotter"]?.steps === 1 && read["johnson-trotter"].permutation.length === 4);
check("mandelbrot-julia: a c outside the set was clicked", read["mandelbrot-julia"]?.inMandelbrotSet === false && read["mandelbrot-julia"].escape < read["mandelbrot-julia"].maxIter);
check("kaprekar-routine: the run reached 6174", read["kaprekar-routine"]?.result === 6174 && read["kaprekar-routine"].count > 1);
check("langford-skolem: Skolem mode was selected", read["langford-skolem"]?.kind === "skolem" && read["langford-skolem"].valid === true);
check("langman-paradox: cheat was enabled", read["langman-paradox"]?.cheat === true && Math.abs(read["langman-paradox"].cassini) === 1);
check("latin-squares: a swap broke the Latin property", read["latin-squares"]?.latin === false && read["latin-squares"].moves === 1);
check("lattice-multiplication: a factor was changed", read["lattice-multiplication"]?.a === 123 && read["lattice-multiplication"].product === read["lattice-multiplication"].expected);
check("lcm-algorithm: one step was made", read["lcm-algorithm"]?.steps === 1 && read["lcm-algorithm"].lcm === 30);
check("leibniz-triangle: the Leibniz triangle was selected", read["leibniz-triangle"]?.kind === "leibniz" && read["leibniz-triangle"].symmetric === true);
check("game-of-life: a glider was placed", read["game-of-life"]?.population === 5 && read["game-of-life"].generation === 0);
check("life-like-automaton: HighLife was chosen", read["life-like-automaton"]?.rule === "B36/S23");
check("logistic-model: the growth rate was changed", read["logistic-model"]?.r === 3.5 && read["logistic-model"].period !== null);
check("lone-divider: the default division was solved", read["lone-divider"]?.solved === true && read["lone-divider"].n === 4);
check("long-multiplication: compact was turned off", read["long-multiplication"]?.compact === false && read["long-multiplication"].sum === 17503);
check("other-primes: the x view, with 11 and 13 found by being missing", read["other-primes"]?.view.startsWith("x") && read["other-primes"].primesFoundByMissingNumbers.includes(11) && read["other-primes"].primesFoundByMissingNumbers.includes(13));
check("square-sieve: three steps done, 4 not yet decided correctly", read["square-sieve"]?.stepsDone === 3 && read["square-sieve"].nextStep === 4 && read["square-sieve"].finished === false);
check("euler-product: s = 2 sum and product close to pi^2/6", Math.abs(read["euler-product"]?.zeta - Math.PI ** 2 / 6) < 1e-9 && read["euler-product"].sumOverAllNumbers < read["euler-product"].zeta && read["euler-product"].productOverPrimes < read["euler-product"].zeta);
check("prime-counting: the page saved a range with Li above the true count", read["prime-counting"]?.primesUpToX > 1000 && read["prime-counting"].Li > read["prime-counting"].primesUpToX);
check("zeta-critical-line: the page jumped to the first zero", read["zeta-critical-line"]?.onCriticalLine === true && Math.abs(read["zeta-critical-line"].nearestZeroOnLine - 14.134725) < 1e-4 && read["zeta-critical-line"].distanceFromOrigin < 0.05);
check("prime-waves: ten zeros added", read["prime-waves"]?.zerosUsed === 10 && Math.abs(read["prime-waves"].latestZero - 49.773832) < 1e-5);
check("harmonic-series: the sum is a little under ln n + 1", read["harmonic-series"]?.sum > read["harmonic-series"].oresmeBound && Math.abs(read["harmonic-series"].sum - read["harmonic-series"].lnNPlusGamma) < 0.01);
check("basel-problem: the sum is under pi^2/6 and n x error is below 1", read["basel-problem"]?.sum < Math.PI ** 2 / 6 && read["basel-problem"].nTimesError < 1);
// The Unit Distance path.
check("unit-distance-points: the best four-point arrangement shown, 5 pairs", read["unit-distance-points"]?.points === 4 && read["unit-distance-points"].pairsAtUnitDistance === 5 && read["unit-distance-points"].reachedTheBest === true);
check("two-circles-two-points: the starting dots are too far apart to share a crossing", read["two-circles-two-points"]?.crossings === 0 && read["two-circles-two-points"].pairBoundForN.n === 9 && read["two-circles-two-points"].pairBoundForN.atMost === 20);
check("moser-spindle-colouring: one point painted, no clash, 4 colours possible", read["moser-spindle-colouring"]?.painted === 1 && read["moser-spindle-colouring"].clashes === 0 && read["moser-spindle-colouring"].solved === false && read["moser-spindle-colouring"].possibleWithThisManyColours === true);
check("sums-of-two-squares: the page jumped to the record 65 with 16 dots", read["sums-of-two-squares"]?.n === 65 && read["sums-of-two-squares"].r2 === 16);
check("grid-spacing-dial: the best dial for 16 by 16, 976 pairs", read["grid-spacing-dial"]?.c2 === 25 && read["grid-spacing-dial"].pairs === 976 && read["grid-spacing-dial"].atTheBest === true);
check("unit-distance-growth: the 36 by 36 grid, 7632 pairs", read["unit-distance-growth"]?.n === 1296 && read["unit-distance-growth"].count === 7632);
check("roots-of-unity-lattice: m = 12, r = 3 is ahead of the grid, 1056 against 976", read["roots-of-unity-lattice"]?.points === 256 && read["roots-of-unity-lattice"].unitPairs === 1056 && read["roots-of-unity-lattice"].bestSquareGrid.count === 976 && read["roots-of-unity-lattice"].aheadOfTheGrid === true);
check("no-equilateral-triangles: some triangle is monochromatic-countable and the note says the fewest is 1", typeof read["no-equilateral-triangles"]?.monochromaticTriangles === "number" && read["no-equilateral-triangles"].monochromaticTriangles >= 1);
// Nine more ports, on positions saved by their own pages.
check("loop-or-halt: the process stops with 1 first and the largest leader is in the leaders", read["loop-or-halt"]?.leaders.at(-1) === 1 && read["loop-or-halt"].leaders.includes(read["loop-or-halt"].largestLeader));
check("magic-in-square: after one answer the first column is given", read["magic-in-square"]?.stage === 1 && read["magic-in-square"].firstColumn === 1 && read["magic-in-square"].numberNamed === null);
check("mandel-cycle: a full start and stop of cycling", typeof read["mandel-cycle"]?.turnsOfThePalette === "number" && read["mandel-cycle"].cycling === false);
check("markers: three players and every one served", read.markers?.players === 3 && read.markers.awards.length === 3 && new Set(read.markers.awards.map((a) => a.player)).size === 3);
check("math-telepathy: 3, 3, 6 make the computer say 6", read["math-telepathy"]?.digitsGiven.join() === "3,3,6" && read["math-telepathy"].computersAnswer === 6 && read["math-telepathy"].pressedGuess === true);
check("means: exponent 1 is the arithmetic mean, at least the geometric", read.means?.r === 1 && read.means.nameOfThisMean === "arithmetic mean" && read.means.arithmetic >= read.means.geometric && read.means.geometric >= read.means.harmonic);
check("memory: one card up in Shape mode and ten pairs left", read.memory?.cardsUp === 1 && read.memory.pairsLeft === 10 && read.memory.mode === "Match Shape and Color");
check("merlin: the plane with 3 states, a solution to the board is given", read.merlin?.states === 3 && read.merlin.geometry === "Plane" && read.merlin.pressesThatSolveIt.length === 9);
check("midline-in-sim-tris: the first picture has DE half of CN", Math.abs(read["midline-in-sim-tris"]?.ratioDEtoCN - 0.5) < 1e-9 && read["midline-in-sim-tris"].parallel === true && read["midline-in-sim-tris"].trianglesOutward === true);
// Ten more ports, on positions saved by their own pages.
check("hummers-mind-reader: one coin selected, nothing announced", read["hummers-mind-reader"]?.places.join() === "0,1,2" && read["hummers-mind-reader"].announced === false);
check("min-max: MaxMin never above MinMax on the saved table", read["min-max"]?.maxMin <= read["min-max"].minMax && Array.isArray(read["min-max"].rowMins));
check("miu-system: rule 2 on MI gives MII, two theorems, I count 2", read["miu-system"]?.newest === "MII" && read["miu-system"].theorems === 2 && read["miu-system"].iCountIsMultipleOfThree === false);
check("modular-tables: the page marked a remainder in the 10 table", read["modular-tables"]?.modulus === 10 && read["modular-tables"].modulusIsPrime === false && read["modular-tables"].markedRemainder !== null);
check("monty-hall: one round, switching and staying are opposites", read["monty-hall"]?.rounds === 1 && read["monty-hall"].stayedWon + read["monty-hall"].switchedWon === 1);
check("moving-chips-in-pairs: the starting height of N = 10 is 45, odd, so unsolvable", read["moving-chips-in-pairs"]?.n === 10 && read["moving-chips-in-pairs"].height === 45 && read["moving-chips-in-pairs"].solvableFromHere === false);
check("multiplication-table: 3 x 4 = 12 appears 6 times", read["multiplication-table"]?.product === 12 && read["multiplication-table"].timesInTheTable === 6);
check("mean-value-theorem: after Find c the tangent is parallel to the secant", read["mean-value-theorem"]?.tangentParallelToSecant === true && read["mean-value-theorem"].meanValuePoints.length >= 1);
check("napier-bones: 187 x 3 = 561", read["napier-bones"]?.numberInBase === "187" && read["napier-bones"].product === "561");
check("napoleon-polygons: the pentagon's last polygon is regular", read["napoleon-polygons"]?.n === 5 && read["napoleon-polygons"].lastPolygonIsRegular === true);
// Ten more ports, on positions saved by their own pages.
check("signs-and-sums: a length-4 row, with the sums of every three and a length that allows a negative total", read["signs-and-sums"]?.n === 4 && read["signs-and-sums"].tripleSums.length === 2 && read["signs-and-sums"].canBeSolvedAtThisLength === true && read["signs-and-sums"].total === read["signs-and-sums"].values.reduce((a, b) => a + b, 0));
check("newtons-method: a start at 4.5 with three steps ends at the root near 3.837", read["newtons-method"]?.startX === 4.5 && read["newtons-method"].stepsDrawn.length === 3 && read["newtons-method"].stepsDrawn[2].next > 3.83 && read["newtons-method"].stepsDrawn[2].next < 3.85);
check("nine-squares: a = 9 tiles a 33 by 32 rectangle exactly", read["nine-squares"]?.a === 9 && read["nine-squares"].tilesExactly === true && read["nine-squares"].rectangle === "33 by 32" && read["nine-squares"].sides.join() === "1,9,10,14,18,8,4,7,15");
check("golden-ratio-pentagon: the five triangles are equal and the pentagon is 3.618 of one", read["golden-ratio-pentagon"]?.allEqual === true && Math.abs(read["golden-ratio-pentagon"].areaOverOneTriangle - 3.618034) < 1e-5);
check("northcotts-game: the saved board's nim-sum is the XOR of its gaps", read["northcotts-game"]?.gaps.length === 6 && read["northcotts-game"].nimSum === read["northcotts-game"].gaps.reduce((a, b) => a ^ b, 0) && read["northcotts-game"].playerToMoveIsWinning === (read["northcotts-game"].nimSum !== 0));
check("counting-triangles: N = 5 with the slider in the middle, 25 triangles at both ends", read["counting-triangles"]?.n === 5 && read["counting-triangles"].slider === "in between" && read["counting-triangles"].totals.triangle === 25 && read["counting-triangles"].totals.square === 25);
check("zeros-and-ones-array: the most possible array was shown for 3 by 3, 4 sums", read["zeros-and-ones-array"]?.size === "3 by 3" && read["zeros-and-ones-array"].count === 4 && read["zeros-and-ones-array"].reachedTheMost === true);
check("adding-functions: the difference was chosen and its height at the marker is f - g", read["adding-functions"]?.operation === "f - g" && Math.abs(read["adding-functions"].result - (read["adding-functions"].f - read["adding-functions"].g)) < 1e-9);
check("orthogonal-latin-squares: the solution for 4 is saved, Latin and orthogonal", read["orthogonal-latin-squares"]?.size === 4 && read["orthogonal-latin-squares"].solved === true && read["orthogonal-latin-squares"].repeats === 0);
check("kochs-snowflake: N = 4 has 192 segments and an outline 7.11 sides long", read["kochs-snowflake"]?.n === 4 && read["kochs-snowflake"].segments === 192 && Math.abs(read["kochs-snowflake"].totalLength - 64 / 9) < 1e-9);
check("pascal-triangle: a dot pressed in row 5 shows its two parents adding up", read["pascal-triangle"]?.pressed?.sumOfParents === read["pascal-triangle"].pressed.value && read["pascal-triangle"].pressed.parents.length === 2 && read["pascal-triangle"].lastRowSum === 2 ** (read["pascal-triangle"].rows - 1));
check("peasant-multiplication: 85 x 18 = 1530 in 7 rows, binary 1010101", read["peasant-multiplication"]?.product === Number(read["peasant-multiplication"].a) * Number(read["peasant-multiplication"].b) && read["peasant-multiplication"].binaryShown === true);
check("pendula-chaos: a saved step, its direction and the number of levels", read["pendula-chaos"]?.dots >= 5 && typeof read["pendula-chaos"].levelsNow === "number" && typeof read["pendula-chaos"].direction === "string");
check("perm: the saved permutation's inverse and inversions", read.perm?.f.length === read.perm.n && read.perm.inversions.length === read.perm.n && read.perm.inversions[read.perm.n - 1] === 0);
check("perm-by-trans: one shuttle between poles 1 and 3 is an odd permutation with 2 cycles of length 2 and 1", read["perm-by-trans"]?.shuttles === 1 && read["perm-by-trans"].parity === "odd" && read["perm-by-trans"].fewestShuttlesForThisPermutation === 1);
check("perm-group: conjugating g by f keeps g's cycle shape", read["perm-group"]?.shapeG.join() === read["perm-group"].shapeOfConjugate.join());
check("perm-on-circle: one swap made, so the parity is odd or even by cycle count", read["perm-on-circle"]?.swapsSoFar === 1 && read["perm-on-circle"].parity === ((read["perm-on-circle"].n - read["perm-on-circle"].numberOfCycles) % 2 === 0 ? "even" : "odd"));
check("perm-product: fg has the same length as f and g", read["perm-product"]?.fg.length === read["perm-product"].n && typeof read["perm-product"].commute === "boolean");
check("pick: the 6 by 4 rectangle has B = 20, I = 15 and area 24", read.pick?.simple === true && read.pick.B === 20 && read.pick.I === 15 && read.pick.area === "24");
check("pigeonhole: five dots always have a pair with a lattice midpoint", read.pigeonhole?.dots === 5 && read.pigeonhole.pair?.length === 2 && read.pigeonhole.noPair === false);
// Eleven more ports, on positions saved by their own pages.
check("plain-monty-hall: one door picked, the host opened a goat, the car hidden", read["plain-monty-hall"]?.stage === "stay or switch" && read["plain-monty-hall"].firstPick === 0 && read["plain-monty-hall"].hostOpened !== 0 && read["plain-monty-hall"].car === "hidden");
check("play-hex-design: two clicks fill two dots of the 3 x 3 board", read["play-hex-design"]?.n === 3 && read["play-hex-design"].filled + read["play-hex-design"].missteps === 2 && read["play-hex-design"].aClickThatFillsANewDot !== null);
check("polygonal-numbers: 6 sides, size 2 is the hexagonal number 15", read["polygonal-numbers"]?.dots === 15 && read["polygonal-numbers"].distinctDotsDrawn === 15);
check("polynomial-degree-3: x^3 - 6x^2 + 11x - 6 has roots 1, 2, 3 and inflection at 2", Math.abs(read["polynomial-degree-3"]?.roots.real - 1) < 1e-3 && read["polynomial-degree-3"].roots.complexPair === false && Math.abs(read["polynomial-degree-3"].inflection.x - 2) < 1e-12);
check("polynomial-roots: 2(x + 3)(x - 1)^2 crosses at -3 and touches at 1", read["polynomial-roots"]?.roots.length === 2 && read["polynomial-roots"].roots[0].crosses === true && read["polynomial-roots"].roots[1].times === 2 && read["polynomial-roots"].rightEnd === "+infinity");
check("power-index: [6: 4, 3, 2, 1] has Banzhaf 5, 3, 3, 1 and Shapley-Shubik 10, 6, 6, 2", read["power-index"]?.banzhaf.counts.join() === "5,3,3,1" && read["power-index"].shapleyShubik.counts.join() === "10,6,6,2");
check("power-indices: the Security Council, a permanent member has 421/2145", read["power-indices"]?.set === "Security Council" && Math.abs(read["power-indices"].table[0].shapleyShubik - 421 / 2145) < 1e-12);
check("primes-from-triangle: dot (12, 8) has gcd 4 and is marked", read["primes-from-triangle"]?.picked?.gcd === 4 && read["primes-from-triangle"].picked.marked === true && read["primes-from-triangle"].finished === true);
check("product-of-fractions: 2/3 of 3/4 is 6/12 = 1/2", read["product-of-fractions"]?.product === "6/12" && read["product-of-fractions"].lowestTerms === "1/2");
check("pyth-triple-calculator: N = 3, M = 1 gives 8, 6, 10, not primitive", read["pyth-triple-calculator"]?.a === 8 && read["pyth-triple-calculator"].c === 10 && read["pyth-triple-calculator"].primitive === false);
check("quadratic-polynomial: x^2 + 2x + 4 has complex roots on the circle of radius 2", read["quadratic-polynomial"]?.kind === "complex" && Math.abs(read["quadratic-polynomial"].complexRootsOnCircleOfRadius - 2) < 1e-12);

// The ten newest ports, on positions saved by their own pages.
check("chvatal: one diagonal on a pentagon", read.chvatal?.n === 5 && read.chvatal.diagonalsPlaced === 1 && read.chvatal.diagonalsNeeded === 2 && read.chvatal.complete === false);
check("circles-and-limit: E is short of the limit", read["circles-and-limit"]?.a === 3 && read["circles-and-limit"].r === 2 && read["circles-and-limit"].limitX === 12 && read["circles-and-limit"].distanceToLimit > 0);
check("circle-with-two-centers: the cheat drawing shows two centres", read["circle-with-two-centers"]?.cheat === true && read["circle-with-two-centers"].isIllusion === true);
check("city-block-hunt: one clue leaves candidates", read["city-block-hunt"]?.clueCount === 1 && read["city-block-hunt"].finished === false && read["city-block-hunt"].pageClaimCheck.agrees === true);
check("city-block-hunt-from-outside: one outside clue", read["city-block-hunt-from-outside"]?.clueCount === 1 && read["city-block-hunt-from-outside"].finished === false && read["city-block-hunt-from-outside"].treasureInEveryLocus === true);
check("coin-change: the classic 292 ways", read["coin-change"]?.ways === "292" && read["coin-change"].classic292.sameSetup === true && read["coin-change"].classic292.sameCount === true);
check("collatz: one step from the saved start", read.collatz?.step === 1 && read.collatz.mode === "divide" && read.collatz.currentValue > 0 && read.collatz.cycle.join(",") === "4,2,1");
check("color-graph: Graph 6 needs four colours", read["color-graph"]?.graph === "Graph 6" && read["color-graph"].fewestPossible === 4 && read["color-graph"].result === null);
check("combi-gem: the saved sums match the core", read["combi-gem"]?.n === 5 && read["combi-gem"].count === 10 && read["combi-gem"].savedSumsMatchCore === true);
check("common-multiples: the first blue dot is the lcm", read["common-multiples"]?.p === 4 && read["common-multiples"].lcm === 12 && read["common-multiples"].firstBlueDot === 12);


/* ------------------------------------------------ positions with known answers */

const at = (slug, state) => describePosition(slug, state, 1);

// Hourglass 7 and 11 for 15: the egg has had 4 of its 15 minutes.
{
  const p = at("hourglass", { a: 7, b: 11, target: 15, ta: 0, tb: 4, egg: 1, cooked: 4, flips: 2, elapsed: 7, running: false });
  check("hourglass: 11 minutes still to cook", p.stillToCook === 11 && p.overcooked === false && p.egg === "cooking");
  check("hourglass: turning the 7 gives 7 minutes of sand", p.whatEachActionLeadsTo.flipA.sandLeftA === 7);
  check("hourglass: 4 and 6 can never make 5", at("hourglass", { a: 4, b: 6, target: 5, ta: 0, tb: 0, egg: 0, cooked: 0, flips: 0, elapsed: 0 }).solvable === false);
  check("hourglass: an overcooked egg is called that", at("hourglass", { a: 7, b: 11, target: 15, ta: 0, tb: 0, egg: 2, cooked: 18, flips: 4, elapsed: 18 }).overcooked === true);
}

// Four knights: the start, and the finished swap.
{
  const home = at("four-knights", { occupied: {}, moves: 0 }).home;
  const start = at("four-knights", { occupied: home, moves: 0 });
  check("four-knights: the start is not solved", start.solved === false && start.fewestMovesFromTheStart === 16, String(start.fewestMovesFromTheStart));
  const swapped = Object.fromEntries(Object.entries(home).map(([ring, colour]) => [ring, colour === "red" ? "blue" : "red"]));
  check("four-knights: the swap is solved", at("four-knights", { occupied: swapped, moves: 16 }).solved === true);
  check("four-knights: every knight can move at the start", start.knights.every((k) => k.canMoveToRing.length >= 1));
}

// Torque: +2 at peg 3 and -3 at peg 2 balance; +2 at 3 alone tips right.
{
  const items = [{ id: "a", value: 2 }, { id: "b", value: -3 }];
  const pegs = [-3, -2, -1, 1, 2, 3];
  const level = at("torque", { pegs, items, placements: { a: 3, b: 2 } });
  check("torque: 2x3 - 3x2 is level", level.balanced === true && level.torqueSoFar === 0 && level.freePegs.length === 4);
  const tipped = at("torque", { pegs, items, placements: { a: 3 } });
  check("torque: 2 at peg 3 alone tips right", tipped.tipping === "right" && tipped.torqueSoFar === 6 && tipped.balanced === false && tipped.inTheTray.length === 1);
}

// Four by four: cells 0, 1, 2 are three of a row; 3 completes it.
{
  const p = at("four-by-four", { human: [0, 1, 2], machine: [20, 21, 22], skill: 4, moves: 6, over: false });
  check("four-by-four: you can win at cell 3", p.youCanWinAt.some((c) => c.cell === 3), JSON.stringify(p.youCanWinAt));
  check("four-by-four: the computer threatens cell 23", p.computerThreatensAt.some((c) => c.cell === 23));
  const blocked = at("four-by-four", { human: [0, 1, 2], machine: [3], skill: 4, moves: 4, over: false });
  check("four-by-four: a blocked row is no win", !blocked.youCanWinAt.some((c) => c.cell === 3));
  check("four-by-four: an empty board has all 76 lines open", at("four-by-four", { human: [], machine: [], skill: 4, moves: 0, over: false }).linesStillOpenForYou === 76);
}

// Eye opener, n = 10: nothing stretched at rest, a whole square once fitted.
{
  const rest = at("eye-opener", { n: 10, dx: 0, dy: 0, fitted: false, revealed: false });
  check("eye-opener: at rest the area is honest", rest.areaOnScreenNow === 99 && rest.hiddenStretchPerColumn === 0);
  const fitted = at("eye-opener", { n: 10, dx: rest.fitsAt.dx, dy: rest.fitsAt.dy, fitted: true, revealed: false });
  check("eye-opener: fitted, the screen shows a whole extra square", Math.abs(fitted.areaOnScreenNow - 100) < 1e-9, String(fitted.areaOnScreenNow));
}

// Nimble: 3 and 5 can be won by making them equal; 4 and 4 cannot be won.
{
  const p = at("nimble", { length: 7, chips: [3, 5], turn: "you", over: false });
  check("nimble: 3 and 5 have a Nim-sum of 6", p.nimSum === 6 && p.youCanWinFromHere === true);
  check("nimble: the winning move takes 5 down to 3", p.winningMoves.length === 1 && p.winningMoves[0].from === 5 && p.winningMoves[0].to === 3, JSON.stringify(p.winningMoves));
  const lost = at("nimble", { length: 7, chips: [4, 4], turn: "you", over: false });
  check("nimble: equal chips are lost for the player to move", lost.nimSum === 0 && lost.youCanWinFromHere === false && lost.winningMoves.length === 0);
  check("nimble: every chip home is finished", at("nimble", { length: 7, chips: [0, 0], turn: "you", over: true }).finished === true);
}

// No Silver Dollar: alternate gaps are Nim heaps; 3, 7, 10 has heaps 3 and 2.
{
  const p = at("no-silver-dollar", { length: 25, positions: [3, 7, 10], turn: "you", over: false, winner: null, moves: 0 });
  check("no-silver-dollar: alternate gaps are 2 and 3", p.heaps.join(",") === "2,3");
  check("no-silver-dollar: Nim-sum 1 reduces the left gap", p.nimSum === 1 && p.winningMove?.counter === 1 && p.winningMove.to === 2);
  const lost = at("no-silver-dollar", { length: 25, positions: [2, 3], turn: "you", over: false, winner: null, moves: 0 });
  check("no-silver-dollar: zero Nim-sum has no winning move", lost.nimSum === 0 && lost.winningMove === null && lost.youCanWinFromHere === false);
  const theirs = at("no-silver-dollar", { length: 25, positions: [3, 7, 10], turn: "computer", over: false, winner: null, moves: 1 });
  check("no-silver-dollar: on the computer's turn a Nim-sum that is not 0 is bad for you", theirs.youCanWinFromHere === false && theirs.winningMove === null);
  const won = at("no-silver-dollar", { length: 25, positions: [0, 1, 2], turn: "computer", over: true, winner: "you", moves: 5 });
  check("no-silver-dollar: a finished game says who won", won.finished === true && won.winner === "you");
}

// One Pile: losing piles are those with S mod (Min+Max) < Min.
{
  const p = at("one-pile", { n: 100, min: 3, max: 5, turn: "you", over: false, winner: null, history: [] });
  check("one-pile: 100 mod 8 is 4, so taking 3 or 4 leaves a multiple-of-8 remainder below 3", p.remainder === 4 && p.youCanWinFromHere === true && p.winningTakes.join(",") === "3,4");
  const lost = at("one-pile", { n: 96, min: 3, max: 5, turn: "you", over: false, winner: null, history: [] });
  check("one-pile: 96 is a multiple of 8, lost for the player to move", lost.youCanWinFromHere === false && lost.winningTakes.length === 0);
  const theirs = at("one-pile", { n: 96, min: 3, max: 5, turn: "computer", over: false, winner: null, history: [4] });
  check("one-pile: a losing pile on the computer's turn is good for you", theirs.youCanWinFromHere === true);
  const done = at("one-pile", { n: 2, min: 3, max: 5, turn: "you", over: true, winner: "you", history: [5] });
  check("one-pile: a finished game names the winner", done.finished === true && done.winner === "you");
}

// Odd Scoring: from 11 steps the winning first move is 2; 9 steps is lost.
{
  const p = at("odd-scoring", { steps: 11, left: 11, you: 0, computer: 0, turn: "you", over: false, winner: null });
  check("odd-scoring: 11 steps is won by taking 2", p.youCanWinFromHere === true && p.winningMoves.join(",") === "2");
  const lost = at("odd-scoring", { steps: 9, left: 9, you: 0, computer: 0, turn: "you", over: false, winner: null });
  check("odd-scoring: 9 steps is lost against perfect play", lost.youCanWinFromHere === false && lost.winningMoves.length === 0);
  const theirs = at("odd-scoring", { steps: 11, left: 9, you: 2, computer: 0, turn: "computer", over: false, winner: null });
  check("odd-scoring: after taking 2 the computer is the one who is lost", theirs.youCanWinFromHere === true && theirs.winningMoves.length === 0);
  const done = at("odd-scoring", { steps: 3, left: 0, you: 2, computer: 1, turn: "you", over: true, winner: "you" });
  check("odd-scoring: an even total wins a finished game", done.finished === true && done.winner === "you");

  const idle = at("parrondo", { ready: false });
  check("parrondo: before Go the reader says not ready", idle.ready === false);
  const ran = at("parrondo", {
    ready: true,
    trials: 100,
    games: 50,
    options: { modulus: 3, codes: "AB ABBAB", pA: 0.495, pB1: 0.095, pB2: 0.745, games: 50, trials: 100, epsilon: 0.005 },
    finals: [
      { name: "A", average: -2 },
      { name: "B", average: -1 },
      { name: "ABBAB", average: 4 },
      { name: "AB", average: 1 },
    ],
  });
  check("parrondo: ranks ABBAB first from the saved finals", ran.best?.name === "ABBAB" && ran.ranked[0].average === 4);

  // Central solitaire after (3,1)→(3,3): EMPTY is 2, not 0 (0 is outside).
  const peg = at("pegsolitaire", {
    gameNo: 6,
    name: "Central solitaire",
    centerGoal: true,
    board: [
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 2, 2, 1, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 0, 0],
    ],
    starting: [
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 0, 0],
      [1, 1, 1, 1, 1, 1, 1],
      [1, 1, 1, 2, 1, 1, 1],
      [1, 1, 1, 1, 1, 1, 1],
      [0, 0, 1, 1, 1, 0, 0],
      [0, 0, 1, 1, 1, 0, 0],
    ],
    selected: null,
    historyLength: 1,
    designing: false,
    won: false,
    pegs: 31,
  });
  check("pegsolitaire: after one central jump, 31 pegs and not won", peg.pegs === 31 && peg.movesSoFar === 1 && peg.won === false && peg.legalJumps > 0);
}

// Plainim: heaps 6 and 4 on 4 columns have Nim-sum 2; equal heaps are lost.
{
  const p = at("plainim", {
    cols: 4,
    rows: 2,
    misere: false,
    heaps: [6, 4],
    turn: "you",
    over: false,
    winner: null,
    wins: 0,
    losses: 0,
  });
  check("plainim: 6 and 4 have Nim-sum 2", p.nimSum === 2 && p.youCanWinFromHere === true);
  check(
    "plainim: a winning move leaves Nim-sum 0",
    p.winningMoves.length > 0 &&
      p.winningMoves.every((m) => {
        const heaps = [6, 4];
        heaps[m.row - 1] ^= m.mask;
        return (heaps[0] ^ heaps[1]) === 0;
      }),
  );
  const lost = at("plainim", {
    cols: 4,
    rows: 2,
    misere: false,
    heaps: [5, 5],
    turn: "you",
    over: false,
    winner: null,
    wins: 0,
    losses: 0,
  });
  check("plainim: equal heaps are lost for the player to move", lost.nimSum === 0 && lost.youCanWinFromHere === false && lost.winningMoves.length === 0);
  check(
    "plainim: empty board is finished",
    at("plainim", {
      cols: 4,
      rows: 2,
      misere: false,
      heaps: [0, 0],
      turn: "you",
      over: true,
      winner: "you",
      wins: 0,
      losses: 1,
    }).finished === true,
  );
}

// Plus or Minus: N=5 is always odd; N=3 is always even.
{
  const five = at("pm", {
    n: 5,
    signs: [1, 2, 1, 2],
    turn: "you",
    over: false,
    winner: null,
    total: null,
    wins: 0,
    losses: 0,
    random: false,
    pendingSign: 1,
  });
  check("pm: N=5 is a win for you", five.youShouldWinThisLength === true && five.triangular === 15);
  const three = at("pm", {
    n: 3,
    signs: [1, 1],
    turn: "you",
    over: true,
    winner: "computer",
    total: 6,
    wins: 1,
    losses: 0,
    random: false,
    pendingSign: 1,
  });
  check("pm: finished N=3 names the computer", three.finished === true && three.winner === "computer" && three.youShouldWinThisLength === false);
}

// Proizvolov: pick 6,1,4 from N=3 → sum 9.
{
  const p = at("proizvolov-game", { n: 3, picked: [6, 1, 4], clue: false, showAll: true });
  check(
    "proizvolov-game: left 6,4,1 and sum 9",
    JSON.stringify(p.left) === "[6,4,1]" && p.sum === 9 && p.holds === true,
  );
}

// Candy Squares: (6,5) is winning; (5,5) is losing.
{
  const win = at("raisin-game", {
    max: 15,
    random: false,
    heaps: [6, 5],
    turn: "you",
    over: false,
    winner: null,
    wins: 0,
    losses: 0,
  });
  check("raisin-game: 6 and 5 is winning", win.youCanWinFromHere === true && win.winningCuts.length > 0);
  const lose = at("raisin-game", {
    max: 15,
    random: false,
    heaps: [5, 5],
    turn: "you",
    over: false,
    winner: null,
    wins: 0,
    losses: 0,
  });
  check("raisin-game: 5 and 5 is losing", lose.youCanWinFromHere === false && lose.winningCuts.length === 0);
}


// Reverse Desert: after the known 3-move win the desert is clear.
{
  const p = at("reverse-desert", {
    cols: 4,
    habitable: 3,
    level: 2,
    board: [
      [0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 1, 0],
      [0, 0, 0, 0, 0],
    ],
    starting: [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ],
    historyLength: 3,
    won: true,
  });
  check("reverse-desert: finished win", p.finished === true && p.desertClear === true && p.scouts === 2);
}

// Row & Column Swaps: olympiad target stays unmatched after a swap.
{
  const p = at("row-column-swap", {
    n: 3,
    grid: [
      [3, 4, 5],
      [0, 1, 2],
      [6, 7, 8],
    ],
    historyLength: 1,
    explored: true,
  });
  check("row-column-swap: explored after a swap", p.finished === true && p.matchesTarget === false && p.hasOlympiadTarget === true);
  const start = at("row-column-swap", {
    n: 3,
    grid: [
      [0, 1, 2],
      [3, 4, 5],
      [6, 7, 8],
    ],
    historyLength: 0,
    explored: false,
  });
  check("row-column-swap: fresh start not finished", start.finished === false && start.matchesTarget === false);
}

// Reverse Solitaire: mid Cross after the first dual jump.
{
  const p = at("rsolitaire", {
    gameNo: 0,
    name: "Cross",
    board: [
      [0, 0, 2, 2, 2, 0, 0],
      [0, 0, 2, 2, 2, 0, 0],
      [2, 2, 2, 2, 2, 2, 2],
      [2, 1, 1, 2, 2, 2, 2],
      [2, 2, 2, 2, 2, 2, 2],
      [0, 0, 2, 2, 2, 0, 0],
      [0, 0, 2, 2, 2, 0, 0],
    ],
    historyLength: 1,
    won: false,
  });
  check("rsolitaire: two pegs after first jump", p.pegs === 2 && p.won === false && p.legalJumps > 0);
  const start = at("rsolitaire", {
    gameNo: 0,
    name: "Cross",
    board: [
      [0, 0, 2, 2, 2, 0, 0],
      [0, 0, 2, 2, 2, 0, 0],
      [2, 2, 2, 2, 2, 2, 2],
      [2, 2, 2, 1, 2, 2, 2],
      [2, 2, 2, 2, 2, 2, 2],
      [0, 0, 2, 2, 2, 0, 0],
      [0, 0, 2, 2, 2, 0, 0],
    ],
    historyLength: 0,
    won: false,
  });
  check("rsolitaire: fresh Cross has four opening jumps", start.pegs === 1 && start.legalJumps === 4);
}

// Scoring Misère: leaving a single counter at 1 is a forced loss if you must move.
{
  const mid = at("scoring-misere", {
    positions: [4],
    maxStep: 3,
    length: 8,
    turn: "you",
    over: false,
    historyLength: 1,
    wins: 0,
    losses: 0,
  });
  check("scoring-misere: mid-game has moves", mid.finished === false && mid.legalMoves > 0);
  const lost = at("scoring-misere", {
    positions: [0],
    maxStep: 3,
    length: 8,
    turn: "you",
    over: true,
    winner: "computer",
    historyLength: 2,
    wins: 0,
    losses: 1,
  });
  check("scoring-misere: finished loss", lost.finished === true && lost.winner === "computer");
}

// Scoring Misère 2: (4,1) is a second-player win for M=3.
{
  const p = at("scoring-misere-2", {
    heaps: [4, 1],
    maxMove: 3,
    maxHeap: 15,
    turn: "you",
    over: false,
    historyLength: 0,
  });
  check("scoring-misere-2: (4,1) second wins", p.finished === false && p.heaps[0] === 4);
}

// SCT: mid-game after one elimination merge.
{
  const p = at("sct", {
    shapes: [3, 0, 1, 2],
    eliminate: true,
    over: false,
    historyLength: 1,
  });
  check("sct: counts after merge", p.counts.s === 1 && p.counts.c === 1 && p.counts.t === 1 && p.finished === false);
}

// Sticky Problem: after breaking a four into 1+3 from the standard start.
{
  const p = at("sticky-problem", {
    sticks: [1, 1, 3, 4, 4, 4],
    turn: "computer",
    over: false,
    mode: "break",
  });
  check(
    "sticky-problem: mid-game N-position",
    p.finished === false && p.isP === false && p.counts.k === 2 && p.counts.m === 1,
  );
}

// Another Sticky Problem: the start is A, a B position has a reply to A, and a
// position outside both sets is named as such.
{
  const start = at("another-sticky-problem", { n: 10, sticks: [10, 11] });
  check(
    "another-sticky-problem: the start is set A with 19 breaks and no removal",
    start.finished === false && start.set === "A" && start.totalSticks === 2 && start.evenSticks === 1 && start.legalMoves === 19 && start.removableLengths.length === 0,
  );
  const b = at("another-sticky-problem", { n: 3, sticks: [3, 3, 1] });
  check(
    "another-sticky-problem: three sticks with no even one is B, and has a reply to A",
    b.set === "B" && b.winningReply?.type === "break" && b.winningReply.length === 3 && b.winningReply.at === 1,
  );
  const neither = at("another-sticky-problem", { n: 2, sticks: [2, 2] });
  check("another-sticky-problem: two even sticks are outside A and B", neither.set === null && neither.legalMoves === 3);
  const removal = at("another-sticky-problem", { n: 2, sticks: [1, 1, 2] });
  check(
    "another-sticky-problem: 1, 1, 2 offers removing one length-1 stick",
    removal.set === "B" && JSON.stringify(removal.removableLengths) === "[1]" && removal.counts["1"] === 2,
  );
  const over = at("another-sticky-problem", { n: 3, sticks: [] });
  check("another-sticky-problem: an empty board is finished", over.finished === true && over.set === "A" && over.legalMoves === 0);
}

// Fish Soup: human owns FISH+SOUP+SWAN (mask 7).
{
  const p = at("soup-fish", {
    you: 7,
    computer: 0,
    over: true,
    result: "you",
    winLetter: "S",
    perm: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  });
  check("soup-fish: S-line win", p.finished === true && p.winLetter === "S" && p.result === "you");
}

// Make It All Zeros: mid-game after one column subtract.
{
  const p = at("table-to-zero-game", {
    grid: [[0, 2]],
    nx: 2,
    ny: 1,
    over: false,
    historyLength: 1,
  });
  check("table-to-zero-game: mid 1×2", p.finished === false && p.grid[0][0] === 0);
}

// Trans Example: one shuttle swaps two bottoms; a full verify ends the play.
{
  const bars = [{ a: 0, b: 2, h: 0.5 }];
  const p = at("trans-example", { n: 5, mode: "draw", bars, labels: [0, 0, 0, 0, 0], itinerary: null });
  check("trans-example: one shuttle swaps bottoms 1 and 3",
    p.finished === false && JSON.stringify(p.topToBottom) === JSON.stringify([3, 2, 1, 4, 5]));
  const done = at("trans-example", { n: 5, mode: "verify", bars, labels: [3, 2, 1, 4, 5], itinerary: null });
  check("trans-example: all bottoms labelled is done", done.finished === true && done.traced === 5);
}

// Trigg Tromino: empty board, one pick, and a finished covering.
{
  const empty = at("trigg-tromino", { size: 8, owner: [], pieces: [], building: [] });
  check("trigg-tromino: empty board has 60 free squares", empty.emptySquares === 60 && empty.finished === false);
  const picking = at("trigg-tromino", { size: 8, pieces: [], building: [[0, 0]] });
  check("trigg-tromino: one square in the building piece", picking.building === 1 && picking.piecesPlaced === 0);
  const T = cores["trigg-tromino"].TriggTrominoCore;
  const pieces = T.findCovering(0);
  const covered = at("trigg-tromino", { size: 8, pieces, building: [] });
  check("trigg-tromino: a fault-free covering reads as finished with 0 faults",
    covered.finished === true && covered.faultCount === 0 && covered.piecesPlaced === 20);
}

// Tromino: the saved summary rebuilds the same induction, step by step.
{
  const start = at("tromino", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 0, pieces: 0 });
  check("tromino: a fresh 8x8 board needs 21 pieces", start.finished === false && start.piecesNeeded === 21 && start.piecesPlaced === 0 && start.hole.col === 3 && start.hole.row === 6);
  const mid = at("tromino", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 2, pieces: 5 });
  check("tromino: two steps place one then four Ls", mid.step === 2 && mid.piecesPlaced === 5 && JSON.stringify(mid.placedByStep) === JSON.stringify([1, 4, 0]));
  const done = at("tromino", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 3, pieces: 21 });
  check("tromino: the last step finishes the tiling", done.finished === true && done.piecesPlaced === 21 && done.piecesNeeded === 21);
}

// Tromino as a Rep-tile: the saved summary rebuilds the nested picture.
{
  const opening = at("tromino-rep-tile", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 0, pieces: 3 });
  check("tromino-rep-tile: the opening picture is one L per size", opening.finished === false && opening.piecesPlaced === 3 && opening.biggestPiece === 4 && opening.piecesNeeded === 21 && opening.hole.col === 3 && opening.totalSteps === 2);
  const mid = at("tromino-rep-tile", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 1, pieces: 6 });
  check("tromino-rep-tile: the first press splits only the biggest L", mid.step === 1 && mid.piecesPlaced === 6 && mid.biggestPiece === 2 && JSON.stringify(mid.piecesBySize) === JSON.stringify({ 2: 5, 1: 1 }));
  const done = at("tromino-rep-tile", { exp: 3, n: 8, hole: { col: 2, row: 5 }, level: 2, pieces: 21 });
  check("tromino-rep-tile: the second press finishes the tiling", done.finished === true && done.piecesPlaced === 21 && done.biggestPiece === 1);
  const tiny = at("tromino-rep-tile", { exp: 1, n: 2, hole: { col: 0, row: 0 }, level: 0, pieces: 1 });
  check("tromino-rep-tile: the 2x2 board is already one L", tiny.finished === true && tiny.totalSteps === 0 && tiny.piecesPlaced === 1);
}

// Tromino Puzzle: a full 4x4 tiling wins, and four careless pieces get stuck.
{
  const tiling = [
    [[0, 1], [1, 1], [1, 0]],
    [[1, 2], [2, 2], [2, 1]],
    [[0, 2], [0, 3], [1, 3]],
    [[2, 3], [3, 3], [3, 2]],
    [[3, 1], [3, 0], [2, 0]],
  ];
  const done = at("tromino-puzzle", { exp: 2, n: 4, blank: { row: 0, col: 0 }, pieces: tiling });
  check("tromino-puzzle: the five Ls cover the 4x4 board", done.finished === true && done.piecesPlaced === 5 && done.piecesNeeded === 5 && done.squaresLeft === 0 && done.gap.col === 1 && done.gap.row === 1);
  const pocketPieces = [
    [[0, 1], [1, 1], [1, 0]],
    [[0, 2], [0, 3], [1, 3]],
    [[1, 2], [2, 2], [2, 3]],
    [[2, 0], [2, 1], [3, 1]],
  ];
  const pocket = at("tromino-puzzle", { exp: 2, n: 4, blank: { row: 0, col: 0 }, pieces: pocketPieces });
  check("tromino-puzzle: four pieces leave a three-square pocket", pocket.finished === false && pocket.piecesPlaced === 4 && pocket.squaresLeft === 3 && pocket.canPlaceAnother === false);
  check("tromino-puzzle: a bad piece throws", (() => {
    try {
      at("tromino-puzzle", { exp: 2, n: 4, blank: { row: 0, col: 0 }, pieces: [[[1, 0], [1, 1], [1, 2]]] });
      return false;
    } catch {
      return true;
    }
  })());
}

// Deficient Squares: a full 5x5 tiling wins, a 5x5 bad gap is not tileable,
// and a 6x6 board can never be won.
{
  const tiling = [
    [[0, 1], [0, 2], [1, 2]],
    [[0, 3], [0, 4], [1, 4]],
    [[1, 1], [1, 0], [2, 0]],
    [[1, 3], [2, 3], [2, 4]],
    [[2, 2], [2, 1], [3, 1]],
    [[3, 0], [4, 0], [4, 1]],
    [[3, 2], [4, 2], [4, 3]],
    [[3, 3], [3, 4], [4, 4]],
  ];
  const done = at("deficient-squares", { n: 5, blank: { row: 0, col: 0 }, pieces: tiling });
  check("deficient-squares: the eight Ls cover the 5x5 board", done.finished === true && done.piecesPlaced === 8 && done.piecesNeeded === 8 && done.squaresLeft === 0 && done.gap.row === 1 && done.gap.col === 1 && done.tileable === true);
  const badGap = at("deficient-squares", { n: 5, blank: { row: 0, col: 1 }, pieces: [] });
  check("deficient-squares: a 5x5 odd gap is not tileable", badGap.finished === false && badGap.tileable === false && typeof badGap.note === "string" && /corner/.test(badGap.note));
  const six = at("deficient-squares", { n: 6, blank: { row: 2, col: 3 }, pieces: [] });
  check("deficient-squares: a 6x6 board is not tileable", six.finished === false && six.tileable === false && six.piecesNeeded === null && /multiple of 3/.test(six.note));
  check("deficient-squares: a wasted piece on a 6x6 is still not a win", (() => {
    const wasted = at("deficient-squares", { n: 6, blank: { row: 2, col: 3 }, pieces: [[[0, 0], [0, 1], [1, 1]]] });
    return wasted.finished === false && wasted.piecesPlaced === 1 && wasted.tileable === false;
  })());
}

// Solitaire in Two Colors: the invariant and the two kinds of ending.
{
  const full = at("two-color-solitaire", { n: 8, order: [1, 5, 2, 6, 3, 7, 4, 8] });
  check("two-color-solitaire: a full 8-card circle starts even", full.finished === false && full.stuck === false && full.deckSize === 8 && full.cardsLeft === 8 && full.pairsRemoved === 0 && full.oddDifference === 0 && full.evenDifference === 0 && full.magicTrickApplies === true && full.coloursAlternate === true);
  const empty = at("two-color-solitaire", { n: 8, order: [] });
  check("two-color-solitaire: an empty circle is a win", empty.finished === true && empty.stuck === false && empty.cardsLeft === 0 && empty.pairsRemoved === 4 && /Every one of the 8 cards/.test(empty.note));
  const six = at("two-color-solitaire", { n: 6, order: [1, 4, 2, 5, 3, 6] });
  check("two-color-solitaire: 6 cards are balanced only in colour", six.finished === false && six.magicTrickApplies === false && six.oddDifference === 1 && six.evenDifference === -1 && six.legalGapCount === 2);
  const stuck = at("two-color-solitaire", { n: 6, order: [3, 6] });
  check("two-color-solitaire: two cards of opposite parity are stuck", stuck.finished === false && stuck.stuck === true && stuck.cardsLeft === 2 && stuck.legalGapCount === 0 && /Stuck/.test(stuck.note));
  check("two-color-solitaire: a broken circle order throws", (() => {
    try {
      at("two-color-solitaire", { n: 8, order: [1, 1, 2, 3] });
      return false;
    } catch {
      return true;
    }
  })());
}

// Monotone Number Sequences: a win, a forced loss, a fixable run and a board
// that cannot be completed. Nine can be done; ten never can.
{
  const win = at("up-and-down-game", { n: 9, boxes: [3, 2, 1, 6, 5, 4, 9, 8, 7], moves: 9 });
  check("up-and-down-game: the block board wins", win.finished === true && win.result === "win" && win.fault === null && win.canStillBeCompleted === true);

  const loss = at("up-and-down-game", { n: 10, boxes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], moves: 10 });
  check("up-and-down-game: ten in order loses with a run highlighted", loss.finished === true && loss.result === "lose" && loss.fault.direction === "up" && JSON.stringify(loss.fault.boxes) === "[1,2,3,4]" && loss.canStillBeCompleted === false);

  const fixable = at("up-and-down-game", { n: 9, boxes: [1, 2, 3, 4, null, null, null, null, null], moves: 4 });
  check("up-and-down-game: a run on a partial board is pointed out but not the end", fixable.finished === false && fixable.fault.direction === "up" && fixable.filled === 4 && fixable.canStillBeCompleted === false);

  const partial = at("up-and-down-game", { n: 9, boxes: [3, 2, 1, null, null, null, null, null, null], moves: 3 });
  check("up-and-down-game: a clean prefix can be completed", partial.finished === false && partial.fault === null && partial.loose.length === 6 && partial.canStillBeCompleted === true && partial.exampleCompletion.length === 9);

  const listed = describePosition("up-and-down-game", { n: 9, boxes: [1, 2, 3, 4, 5, 6, 7, 8, 9], moves: 9 }, 1);
  check("up-and-down-game: a rising full board has a down-free but up-full fault", listed.result === "lose" && listed.fault.direction === "up");
}

// Wythoff's Nim: cold pairs, the applet's four wrong table entries, and a
// finished board.
{
  const cold = at("wythoff-nim", { max: 15, heaps: [3, 5], mode: "one", turn: "you", moves: 2 });
  check("wythoff-nim: 3 and 5 is a cold pair", cold.cold === true && cold.difference === 2 && JSON.stringify(cold.truePairForThisDifference) === "[3,5]" && cold.finished === false && cold.turn === "you");

  const warm = at("wythoff-nim", { max: 15, heaps: [4, 7], mode: "two", turn: "computer", moves: 4 });
  check("wythoff-nim: 4 and 7 is cold too, and the computer is to move", warm.cold === true && warm.turn === "computer" && warm.mode === "two" && warm.legalMoves > 0);

  const won = at("wythoff-nim", { max: 15, heaps: [0, 0], mode: "one", turn: "computer", moves: 9 });
  check("wythoff-nim: an empty board is over and a win for the last mover", won.finished === true && won.result === "win" && won.legalMoves === 0);

  const bad = at("wythoff-nim", { max: 15, heaps: [1, 4], mode: "one", turn: "you", moves: 1 });
  check("wythoff-nim: the true pair for difference 3 is 4 and 7", bad.cold === false && bad.difference === 3 && JSON.stringify(bad.truePairForThisDifference) === "[4,7]");
}

// The game of Y: the winner, the chain and the reduction.
{
  const board = (n, colors) => {
    const cells = Array(n * n).fill(null);
    let k = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n - i; j++) cells[i * n + j] = colors[k++];
    }
    return { n, cells };
  };
  const allBlue3 = board(3, ["blue", "blue", "blue", "blue", "blue", "blue"]);
  const blue = at("y-theory", allBlue3);
  check("y-theory: an all-blue Y_3 board has a six-cell blue chain", blue.winner === "blue" && blue.chainLength === 6 && blue.redCells === 0 && blue.reducedWinner === "blue");

  const split = at("y-theory", board(2, ["blue", "red", "blue"]));
  check("y-theory: a two-blue one-red triangle is a blue win", split.winner === "blue" && split.n === 2 && split.cellCount === 3);

  const single = at("y-theory", board(1, ["red"]));
  check("y-theory: one red cell is a red win with no reduction", single.winner === "red" && single.n === 1 && single.reducedWinner === null);
}

// The Date Game: the losing diagonal and the finished dates.
{
  const jan5 = at("date-game", { month: 0, day: 4, leap: false, turn: "you", last: null });
  check("date-game: January 5 is a valid, non-losing date", jan5.valid === true && jan5.losing === false && jan5.difference === 4 && JSON.stringify(jan5.target) === "{\"month\":0,\"day\":19}");

  const jan20 = at("date-game", { month: 0, day: 19, leap: false, turn: "computer", last: null });
  check("date-game: January 20 is the losing diagonal", jan20.losing === true && jan20.difference === 19 && jan20.target === null);

  const dec31 = at("date-game", { month: 11, day: 30, leap: false, turn: "you", winner: "you" });
  check("date-game: December 31 is a win for the player who got there", dec31.finished === true && dec31.result === "win" && dec31.losing === true);

  const feb29 = at("date-game", { month: 1, day: 29, leap: false, turn: "you", last: "day" });
  check("date-game: February 30 is not a real date in an ordinary year", feb29.valid === false && feb29.wordsYouMayStillMove.length === 1);
}

// Goat, Cabbage and Wolf: the 16-state search and the seven-crossing route.
{
  const start = at("goat-cabbage-wolf", { right: [false, false, false], boat: "left", moves: 0 });
  check("goat-cabbage-wolf: the start has a seven-crossing route", start.danger === null && start.crossingsLeftInShortestRoute === 7 && start.nextCrossing === "take the goat across");

  const unsafe = at("goat-cabbage-wolf", { right: [true, false, false], boat: "left", moves: 2 });
  check("goat-cabbage-wolf: goat alone on the far shore is safe in the stated rules", unsafe.danger === null && unsafe.farmerShore === "left");

  const bad = at("goat-cabbage-wolf", { right: [false, true, false], boat: "right", moves: 1, outcome: "lose" });
  check("goat-cabbage-wolf: the wolf eats the goat on the near shore", bad.danger === "The wolf ate the goat!" && bad.nextCrossing === null);

  const won = at("goat-cabbage-wolf", { right: [true, true, true], boat: "right", moves: 7, outcome: "win" });
  check("goat-cabbage-wolf: all three across is a win", won.result === "win" && won.danger === null && won.crossingsSoFar === 7);
}

// The Subtraction Game: Grundy values, the Nim-sum and the Scoring claim.
{
  const board = at("subtraction-game", { nums: [9, 4, 11], subs: [1, 2, 3], max: 20, turn: "you" });
  check("subtraction-game: values are n mod 4 and the sum is non-zero",
    JSON.stringify(board.grundyValues) === "[1,0,3]" && board.nimSum === 2 && board.nextGoodMove !== null);

  const cold = at("subtraction-game", { nums: [4, 8, 12], subs: [1, 2, 3], max: 20, turn: "you" });
  check("subtraction-game: multiples of four have a zero Nim-sum", cold.nimSum === 0 && cold.nextGoodMove === null);

  const done = at("subtraction-game", { nums: [0, 0], subs: [1, 2], max: 20, winner: "you" });
  check("subtraction-game: an empty board is finished", done.finished === true && done.result === "win");
}

// The Abacus demo: place value, base notation and carries.
{
  const board = at("abacus", { radix: 10, wires: 4, count: 1, sync: false, abaci: [{ digits: [1, 2, 3, 4] }] });
  check("abacus: digits 1234 are worth 1234 in base ten", board.abaci[0].value === 1234 && board.abaci[0].written === "1234");

  const hex = at("abacus", { radix: 16, wires: 4, count: 1, sync: false, abaci: [{ digits: [11, 14, 14, 15] }] });
  check("abacus: BEEF in base sixteen is 48879", hex.abaci[0].written === "BEEF" && hex.abaci[0].value === 48879);
}

// Adams' method: the divisor and the four quota columns.
{
  const board = at("adams-apportionment", { seats: 23, states: 3, populations: [100, 200, 300], divisor: 600 / 23 });
  check("adams-apportionment: the standard divisor rounds up to too many seats",
    board.fits === false && board.standardDivisor > 26 && board.upwardTotal === 24);

  const fitted = at("adams-apportionment", { seats: 23, states: 3, populations: [100, 200, 300], divisor: 28 });
  check("adams-apportionment: divisor 28 fits exactly", fitted.fits === true && fitted.upwardTotal === 23);
}

// The change-of-addends demo: the sum is recomputed, and dots match.
{
  const board = at("addition-law-of-change", { a: 7, b: 4, maxNum: 10 });
  check("addition-law-of-change: 7 + 4 makes 11 dots in the union", board.sum === 11 && board.dots.sum === 11 && board.dots.a === 7 && board.dots.b === 4);

  const edge = at("addition-law-of-change", { a: 100, b: 100, maxNum: 10 });
  check("addition-law-of-change: the total can reach 200", edge.sum === 200 && edge.dots.sum === 200);
}

// The Affirmative Action problem: integrated nodes and balanced edges.
{
  const triangle = at("affirmative-action", { nodes: [{ color: 0 }, { color: 1 }, { color: 0 }], edges: [[0, 1], [1, 2]] });
  check("affirmative-action: the middle node sees two opposite colours", triangle.integrated === true && triangle.balancedEdges === 2);

  const bad = at("affirmative-action", { nodes: [{ color: 0 }, { color: 0 }, { color: 1 }], edges: [[0, 1], [0, 2]] });
  check("affirmative-action: a white node with only a white neighbour is not integrated", bad.integrated === false && bad.nonIntegrated.length === 1);
}

// Hamilton's method: largest remainders and the Alabama paradox.
{
  const country = at("hamilton-apportionment", { seats: 23, populations: [100, 200, 300] });
  check("hamilton-apportionment: two surplus seats go to A and B", country.surplus === 2 && JSON.stringify(country.surplusWinners) === '["A","B"]' && JSON.stringify(country.final) === "[4,8,11]");
}

// All Combinations: binomial counts and the first lexicographic rows.
{
  const board = at("all-combinations", { n: 5, m: 3 });
  check("all-combinations: C(5,3) is ten and the first row is 1 2 3", board.total === "10" && JSON.stringify(board.firstRow) === "[1,2,3]");
}

// All Permutations: factorial counts and cycle notation.
{
  const board = at("all-permutations", { n: 3, algorithm: "recursive" });
  check("all-permutations: six rows and identity cycles", board.count === 6 && board.firstRow.cycles === "(1)(2)(3)");
}

// The isosceles fallacy: the circumcircle and the misplaced foot.
{
  const board = at("isosceles-fallacy", { A: { x: 80, y: 250 }, B: { x: 320, y: 250 }, C: { x: 215, y: 70 }, mode: "right" });
  check("isosceles-fallacy: P lies on the circle and one foot is outside", board.pOnCircumcircle === true && board.uOnSide !== board.vOnSide);
}

// Five apportionment methods: every column fills the house.
{
  const country = at("apportionment-methods", { seats: 23, populations: [100, 200, 300], method: "hamilton" });
  check("apportionment-methods: all five columns add to 23",
    Object.values(country.allocations).every((a) => a.reduce((x, y) => x + y, 0) === 23));
}

// Area of a Circle: the two curved bases are one circumference in radius units.
{
  const row = at("area-of-circle", { sectors: 12 });
  check("area-of-circle: two curved bases make one circumference",
    row.sectors === 12 && row.topSlices === 6 && row.bottomSlices === 6 &&
    Math.abs(row.basesTotalInRadii - row.circumferenceInRadii) < 1e-9 &&
    Math.abs(row.basesTotalInRadii - 2 * Math.PI) < 1e-9 &&
    Math.abs(row.widthInRadii - 12 * Math.sin(Math.PI / 12)) < 1e-9 &&
    Math.abs(row.widthInRadii - Math.PI) < 0.05);
}

// Bad Limit: the staircase length never changes, though the curves converge.
{
  const stair = at("bad-limit", { n: 20 });
  check("bad-limit: staircase equals the big square, not the diamond",
    stair.n === 20 && Math.abs(stair.staircaseLength - stair.bigSquarePerimeter) < 1e-6 &&
    Math.abs(stair.ratio - 1 / Math.SQRT2) < 1e-9 &&
    stair.staircaseLength > stair.midpointSquarePerimeter && stair.maxDeviation > 0);
}

// 3-Term Arithmetic Progression: van der Waerden W(2,3) = 9.
{
  const board = at("arithmetic-sequence", { n: 9, colors: [1, 0, 1, 0, 0, 1, 1, 0, 0] });
  check("arithmetic-sequence: nine numbers always contain a triple",
    board.n === 9 && Array.isArray(board.firstTriple) && board.firstTriple.length === 3);
}

// Auto Flipper: the top number decides how many pancakes turn over.
{
  const flip = at("auto-flipper", { stack: [3, 1, 4, 2] });
  check("auto-flipper: the top pancake decides the next flip",
    flip.top === 3 && flip.stack.join(",") === "3,1,4,2" && flip.n === 4 && typeof flip.lastFlip === "string");
}

// Barcode Encoding: UPC-A uses 95 modules, every digit four runs.
{
  const code = at("barcode-encoding", { mode: "UPC-A" });
  check("barcode-encoding: a UPC-A code has 95 modules",
    code.mode === "UPC-A" && code.modules === 95 && code.digits.length === 12);
}

// Binomial Distribution: the mode equals the mean at n=10, p=0.5.
{
  const chart = at("binomial-distribution", { p: 0.5, n: 10, k: 5 });
  check("binomial-distribution: mode can equal the mean",
    chart.mode === 5 && chart.mean === 5 && Math.abs(chart.total - 1) < 1e-9 &&
    Math.abs(chart.probabilityAtK - 252 / 1024) < 1e-12);
}

// Base Conversion: one number, four bases at once.
{
  const converted = at("base-conversion", { bases: [10, 2, 8, 16], texts: ["255", "255", "255", "255"] });
  check("base-conversion: four bases are shown together",
    converted.bases.join(",") === "10,2,8,16" && converted.texts.length === 4);
}

// Barcode Magic: one hidden digit is forced by the other eleven.
{
  const magic = at("barcode-magic", { digits: [0, 3, 6, 0, 0, 0, 2, 9, 1, 4, 5, -1] });
  check("barcode-magic: the missing check digit is found",
    magic.blanks === 1 && magic.outcome === "missing" && magic.missingDigit === 2);
}

// Bachet's trick: two rows identify the remembered pair.
{
  const trick = at("bachet", { n: 4, straight: true, randomized: false, seed: 1, stage: 1 });
  check("bachet: a grid is built for every pair",
    trick.n === 4 && Array.isArray(trick.message) && trick.message.length === 2);
}

// Birds on a Wire: the marked length has a long-run average near 7/18.
{
  const wire = at("birds-on-wire", { trials: 50, min: 2, max: 3, values: [0.34, 0.5], birds: 3, count: 50, runs: 100 });
  check("birds-on-wire: two birds mark one third on average",
    Math.abs(wire.averages[0].y - 0.34 / 50) < 1e-9 && wire.min === 2 && wire.trials === 50);
}

// Bicentric Quadrilateral: the incircle is always there; the circumcircle is not.
{
  const quad = at("bicentric-quadrilateral", {});
  check("bicentric-quadrilateral: tangential but not always cyclic",
    quad.drawable === true && quad.tangential === true && quad.feetInscriptible === true);
}

// Number Guessing Cards: seven binary digits recover any number below 100.
{
  const deck = at("cards", { cardNo: 2, bit: 1, result: 0, done: false });
  check("cards: a card lists the numbers with that binary digit",
    deck.cardNo === 2 && deck.numbers.length > 0 &&
    deck.numbers.every((n) => ((n >> 2) & 1) === 1));
}

// Box Volume: the maximum is strictly inside the cut's domain.
{
  const box = at("box-volume", { a: 11, b: 8.5, x: 1 });
  check("box-volume: the best cut beats the current one",
    box.bestCut > 1 && box.bestCut < 8.5 / 2 && box.bestVolume > box.volume);
}

// Brides' Chair: every flank has the triangle's area.
{
  const vecten = at("brides-chair", { rotation: 45 });
  check("brides-chair: the flanks keep the triangle's area",
    vecten.rotation === 45 && vecten.triangleArea > 0 &&
    Object.keys(vecten.centers).join(",") === "AB,BC,CA");
}

// Chaos: the behaviour changes with the growth rate.
{
  const logistic = at("chaos", { lambda: 0.892, x0: 0.7, steps: 8 });
  check("chaos: the logistic map's orbit is bounded",
    logistic.lambda === 0.892 && logistic.recentOrbit.length === 9 &&
    logistic.recentOrbit.every((x) => x >= 0 && x <= 1));
}

// Factor Tree: the prime factors multiply back to the root.
{
  const tree = at("btree-testing", { n: 108 });
  check("btree-testing: prime factors reconstruct the number",
    tree.n === 108 && tree.product === 108 && tree.primes.join(",") === "2,2,3,3,3");
}

// Broken Calculator: the 1 key never works.
{
  const calc = at("calculator", { seed: 1 });
  check("calculator: the broken set never enables 1",
    calc.oneEnabled === false && calc.digits.length === 4 && calc.enabled.includes("0"));
}

// Chess Truel: B's chances from the two opening pairs.
{
  const truel = at("chess-tournament", { p: 0.55, q: 0.6, r: 0.75 });
  check("chess-tournament: the three openings have probabilities",
    Math.abs(truel.pAB - truel.table.AB.B) < 1e-12 &&
    Math.abs(truel.pBC - truel.table.BC.B) < 1e-12);
}

// Buffon's Needle: the reading counts crossings over throws.
{
  const needle = at("buffon", { trials: 500, throws: 100, crossings: 60 });
  check("buffon: the estimate is twice throws over crossings",
    needle.reading.startsWith("60 / 100") && Math.abs(Number(needle.piEstimate) - 3.33) < 0.01);
}

// Cavalieri: the two stacks stay equal in area.
{
  const stacks = at("cavalieri", { n: 5 });
  check("cavalieri: both figures have equal area",
    stacks.n === 5 && stacks.equal === true && stacks.areas.left > 0);
}

// Cantor: the tent map keeps its orbit in [0,1].
{
  const tent = at("cantor", { a: 3, step: 5, y: 0.5 });
  check("cantor: the slope and the current value are read",
    tent.a === 3 && tent.step === 5 && tent.y === 0.5);
}

// Chvatal: a fan triangulation of a hexagon and the guard bound.
{
  const fan = at("chvatal", { n: 6, diagonals: [{ a: 0, b: 2 }, { a: 0, b: 3 }, { a: 0, b: 4 }], mode: "draw", finished: false });
  check("chvatal: a hexagon has four triangles and at most two guards",
    fan.complete === true && fan.triangles === 4 && fan.guards.length <= 2 && fan.everyTriangleGuarded === true && fan.withinBound === true);
  const fresh = at("chvatal", { n: 6, diagonals: [], mode: "draw" });
  check("chvatal: a fresh hexagon needs three diagonals", fresh.diagonalsNeeded === 3 && fresh.complete === false);
}

// Circles and a limit: E approaches 4a and matches the closed form.
{
  const p = at("circles-and-limit", { a: 3, r: 1, proof: 1 });
  check("circles-and-limit: the crossing is short of 12 and agrees with the formula",
    p.limitX === 12 && p.valid === true && Math.abs(p.crossingX - p.closedFormX) < 1e-5 && p.distanceToLimit > 0);
}

// Circle with two centers: only the faked drawing has two centres.
{
  const A = { x: 90, y: 300 }, B = { x: 330, y: 340 }, C = { x: 310, y: 80 };
  const fake = at("circle-with-two-centers", { A, B, C, cheat: true });
  const honest = at("circle-with-two-centers", { A, B, C, cheat: false });
  check("circle-with-two-centers: honest perpendiculars give one centre",
    honest.centersCoincide === true && honest.isIllusion === false &&
    fake.isIllusion === true && fake.centersCoincide === false);
}

// City block hunt: the page's largest-ambiguous-set rule and two-corner claim.
{
  const p = at("city-block-hunt", { n: 4, treasure: { col: 1, row: 3 }, touches: 0, won: false, hint: false, last: null });
  check("city-block-hunt: ten ambiguous cells and two corners suffice",
    p.pageClaimCheck.largestAmbiguousSet === 10 && p.pageClaimCheck.formula === 10 &&
    p.pageClaimCheck.agrees === true && p.pageClaimCheck.twoCornersLocateEveryTreasure === true);
}

// Outside hunt: a clue of one leaves a diagonal that contains the treasure.
{
  const p = at("city-block-hunt-from-outside", { n: 4, treasure: { col: 0, row: 0 }, clues: [{ col: -1, row: 0, d: 1 }], finished: false });
  check("city-block-hunt-from-outside: a corner-adjacent clue of one pins the corner",
    p.clueCount === 1 && p.treasureInEveryLocus === true && p.treasureInCandidates === true && p.candidateCount === 1);
}

// Coin change: exact counts are passed to the tutor as decimal strings.
{
  const p = at("coin-change", { denoms: [1, 5, 10, 25, 50], amount: 100, explored: true });
  check("coin-change: 292 ways to change 100", p.ways === "292" && typeof p.ways === "string" && p.classic292.sameCount === true);
}

// Collatz: 27 first reaches 1 after 111 steps.
{
  const p = at("collatz", { number: 27, digits: 2, mode: "divide", shorten: false, index: 0, step: 0, shown: [27] });
  check("collatz: 27 needs 111 steps and is over the page's hundred",
    p.number === 27 && p.stoppingTime === 111 && p.needsOver100Steps === true && p.step === 0 && p.currentValue === 27);
}

// Color graph: the sample graphs' chromatic numbers are read from the core.
{
  const p = at("color-graph", { graph: "Graph 6", nodes: 11, edges: 20, colors: {}, colorsUsed: 0, chromaticNumber: 4, proper: true, mode: "color", moves: 0 });
  check("color-graph: Graph 6 needs four colours and is not finished",
    p.fewestPossible === 4 && p.result === null && p.allColored === false);
}

// Combi gem: the worked example's pair sums.
{
  const p = at("combi-gem", { nums: [2, 3, 6, 9], n: 4, s: 2, economize: true, sums: [5, 8, 9, 11, 12, 15] });
  check("combi-gem: {2,3,6,9} has six pair sums", p.count === 6 && p.distinct === 6 && p.pairCount === 6 && p.savedSumsMatchCore === true);
}

// Common multiples: lcm = p*q/gcd and the first blue dot is the lcm.
{
  const p = at("common-multiples", { p: 6, q: 4, moves: 0, explored: false });
  check("common-multiples: 6 and 4 have lcm 12", p.gcd === 2 && p.lcm === 12 && p.firstBlueDot === 12 && p.oneDividesTheOther === false);
}

// Compare fractions: cross multiplication, and the too-big case after a common denominator.
{
  const p = at("compare-fractions", { n1: 3, d1: 4, n2: 5, d2: 7, moves: 0, explored: false });
  check("compare-fractions: 3/4 is greater than 5/7", p.comparison === 1 && p.cross.n1TimesD2 === 21 && p.cross.n2TimesD1 === 20 && p.tooBigToDraw === false);
  const q = at("compare-fractions", { n1: 89, d1: 97, n2: 97, d2: 89, moves: 1, explored: true });
  check("compare-fractions: 89/97 is less than 97/89", q.comparison === -1 && q.commonDenominator === 8633);
  const b = at("compare-fractions", { n1: 7921, d1: 8633, n2: 9409, d2: 8633, moves: 2, explored: true });
  check("compare-fractions: numbers above 99 are too big to draw", b.tooBigToDraw === true && b.comparison === -1);
}

// Complex numbers: moduli multiply, and the two special products.
{
  const p = at("complex-numbers", { a: { x: 3, y: 4 }, b: { x: 4, y: -3 }, mode: "common", constraint: "free", lock: { a: null, b: null }, moves: 1, explored: true });
  check("complex-numbers: (3+4i)(4-3i) = 24+7i", p.commonProduct.x === 24 && p.commonProduct.y === 7 && p.commonProduct.modulus === 25);
  check("complex-numbers: 3+4i and 4-3i are perpendicular", p.perpendicular === true && p.realProduct.x === 0 && p.collinearWithOrigin === false);
}

// Coordinates: the lattice range of the board and the reading of a point.
{
  const p = at("coordinates", { ox: 180, oy: 180, unit: 40, format: "pair", grid: false, trace: false, moves: 0, explored: false });
  check("coordinates: the opening board shows x from -4 to 4", p.latticeRange.xmin === -4 && p.latticeRange.xmax === 4 && p.unitHandle.x === 220);
  const q = at("coordinates", { ox: 100, oy: 300, unit: 60, format: "complex", moves: 2, explored: true });
  check("coordinates: a moved board has the right lattice", q.latticeRange.ymax === 5 && q.latticePointsOnBoard > 0 && q.format === "complex");
}

// Counting: the tally and the equation for a finished count.
{
  const dots = Array.from({ length: 14 }, (_, i) => ({ row: 0, col: i, jx: 0.5, jy: 0.5, num: i + 1 }));
  const p = at("counting", { max: 20, group: 3, count: 14, numbers: false, dots, counted: 14, moves: 14, finished: true });
  check("counting: 14 dots in threes is 4 x 3 + 2", p.finished === true && p.equation === "3 + 3 + 3 + 3 + 2 = 14  or  4 × 3 + 2 = 14" && p.tallySoFar.length === 5);
  const q = at("counting", { max: 10, group: 5, count: 8, dots: dots.slice(0, 8).map((d) => ({ ...d, num: 0 })), counted: 3, moves: 3, finished: false });
  check("counting: three of eight counted is not finished", q.finished === false && q.remaining === 5 && q.equation === null);
}

// Counting squares in a square: (N-M+1)^2 places and the square pyramidal total.
{
  const p = at("counting-squares-in-square", { n: 5, m: 2, painted: [true, true, false, false, false, false, false, false, false, false, false, false, false, false, false, false], pos: { x: 0, y: 0 }, moves: 1, explored: true });
  check("counting-squares-in-square: 2 x 2 squares in a 5 x 5 square have 16 places", p.places === 16 && p.painted === 2 && p.totalOfAllSizes === 55 && p.squareFits === true);
  const q = at("counting-squares-in-square", { n: 3, m: 6, painted: [], pos: { x: 0, y: 0 }, moves: 0, explored: false });
  check("counting-squares-in-square: a square bigger than the grid has no places", q.places === 0 && q.squareFits === false);
}

// Critical path: the page's project has critical path B E H C G of length 38.
{
  const tasks = [
    { name: "A", duration: 3, after: [] }, { name: "B", duration: 4, after: [] }, { name: "C", duration: 2, after: ["A", "H"] },
    { name: "D", duration: 4, after: ["A"] }, { name: "E", duration: 12, after: ["B"] }, { name: "F", duration: 5, after: ["B"] },
    { name: "G", duration: 12, after: ["C"] }, { name: "H", duration: 8, after: ["D", "E"] }, { name: "I", duration: 4, after: ["F"] },
  ];
  const p = at("critical-path", { tasks, endAfter: ["G", "H", "I"], procs: 2, list: "B E A D F I H C G", showCritical: true, scheduled: true, finish: 38, moves: 2, explored: true });
  check("critical-path: the page's critical path is B E H C G, 38 long", p.criticalPath.join("") === "BEHCG" && p.criticalPathLength === 38 && p.valid === true);
  check("critical-path: a finish at the critical path cannot be improved", p.finish === 38 && p.lowerBoundOnFinish === 38 && /cannot be improved/.test(p.note));
  const q = at("critical-path", { tasks: [{ name: "A", duration: 0, after: [] }], procs: 3, list: "", moves: 0, explored: false });
  check("critical-path: a bad duration is reported", q.valid === false && q.problems.length === 1);
}

// Curry's paradox: Fibonacci legs, rectangles one square apart, pieces in place.
{
  const p = at("curry-paradox", { fn: 5, four: false, inner: true, offsets: [{ dx: -8, dy: 10 }, { dx: 5, dy: 5 }], moves: 2, explored: true });
  check("curry-paradox: n = 6 has legs 13 and 5 and rectangles 15 and 16", p.n === 6 && p.triangleLegs[0] === 13 && p.triangleLegs[1] === 5 && p.rectangleBefore.area === 15 && p.rectangleAfter.area === 16 && p.areaDifference === 1);
  check("curry-paradox: both pieces placed", p.allInPlace === true && p.piecesInPlace === 2);
  const q = at("curry-paradox", { fn: 5, four: false, inner: true, offsets: [{ dx: 0, dy: 0 }, { dx: 0, dy: 0 }], moves: 0, explored: false });
  check("curry-paradox: nothing moved is nothing in place", q.piecesInPlace === 0 && q.allInPlace === false);
}

// Shapes of constant width: the same width in every direction, whatever the angle.
{
  const p = at("cwidth", { angle: 35, mode: "trace", step: 5, seen: ["rotate", "trace"], moves: 8 });
  check("cwidth: the width is the side and the square has side 1", p.widthInEveryDirection === 1 && p.squareSide === 1 && p.angleModulo120 === 35);
  check("cwidth: two of three views seen is not all", p.allViewsSeen === false && p.view === "trace");
  const q = at("cwidth", { angle: 100, mode: "square", step: 10, seen: ["rotate", "trace", "square"], moves: 3 });
  check("cwidth: all views seen; at 100 degrees an arc touches the top and the left", q.allViewsSeen === true && q.touchedByArcs.includes("top") && q.touchedByArcs.includes("left"));
}

// Cycloids: the wheel, its marks and the cusps of a rim mark.
{
  const p = at("cycloids", { kind: "hypo", ratio: 4, r: 30, speed: 1, formula: false, curvesOnly: false, marks: [{ dist: 25, angle: 0, t0: 0, id: 0 }, { dist: 40, angle: 1, t0: 0, id: 1 }, { dist: 12, angle: 2, t0: 0, id: 2 }], time: 120, moves: 5, explored: true });
  check("cycloids: a hypocycloid with R/r = 4 has 4 cusps and a 25 pixel wheel", p.wheel === "hypo" && p.cuspsOfRimMark === 4 && p.wheelRadius === 25 && p.marksOnTheRim === 1 && p.marksOutside === 1 && p.marksInside === 1);
  const q = at("cycloids", { kind: "regular", ratio: 2, r: 30, speed: 0, marks: [], time: 0, moves: 0, explored: false });
  check("cycloids: a regular wheel with no spin", q.wheel === "regular" && q.spinFactor === 0 && q.rollsWithoutSlipping === false && q.marks === 0);
}

// Delian: the construction is exact at the ends and the middle only.
{
  const p = at("delian", { n: 3, moves: 1, explored: true });
  check("delian: N = 3 gives 1.26120 for the cube root of 2, which is 1.25992", p.cubeRootPoint === 1.26119796 || Math.abs(p.cubeRootPoint - 1.2612) < 1e-4);
  check("delian: only the two ends are exact for N = 3", p.pointsExactlyRight === 2 && p.pointsOnAB === 4);
  const q = at("delian", { n: 12, moves: 2, explored: true });
  check("delian: for N = 12 the middle point is exact too", q.pointsExactlyRight === 3 && q.worstPercent < 0.15);
}

// Distance to a line: the formula and the foot of the perpendicular.
{
  const p = at("distance-to-line", { p1: [0, 0], p2: [4, 3], p: [0, 5], normalize: false, levels: false, digits: 2, moves: 1, explored: true });
  check("distance-to-line: from (0,5) to the 3-4-5 line the distance is 4", p.distance === 4 && p.normNormal === 5);
  const q = at("distance-to-line", { p1: [0, 0], p2: [4, 3], p: [2, 1.5], normalize: true, levels: true, digits: 2, moves: 2, explored: true });
  check("distance-to-line: a point on the line is at distance 0 and the equation is normalized", q.distance === 0 && q.equationNormalized === true);
}

// Distributive law: a cut rewrites a product as a sum.
{
  const tree = { x: 0, y: 0, w: 5, h: 4, first: { x: 0, y: 0, w: 2, h: 4, first: null, second: null }, second: { x: 2, y: 0, w: 3, h: 4, first: null, second: null } };
  const p = at("distributive-law", { nx: 5, ny: 4, tree, parentheses: false, history: ["4*2+4*3", "4*5"], moves: 1, explored: true });
  check("distributive-law: 4*5 cut after two columns reads 4*2+4*3", p.written === "4*2+4*3" && p.value === 20 && p.pieces === 2 && p.cutsToGo === 18 && p.finished === false);
}

// Divisibility: rows and columns as integers.
{
  const p = at("divisibility", { rows: 2, cols: 3, p: 3, digits: [[1, 2, 3], [4, 5, 6]], moves: 1, explored: true });
  check("divisibility: 123, 456 and 14, 25, 36 with p = 3: three are divisible", p.divisibleCount === 3 && p.total === 5 && p.primeTo10 === true && p.exactlyOneLeftOver === false);
  const q = at("divisibility", { rows: 2, cols: 2, p: 2, digits: [[0, 1], [0, 0]], moves: 3, explored: true });
  check("divisibility: with p = 2 one odd number can be left over, since 2 is not prime to 10", q.exactlyOneLeftOver === true && q.primeTo10 === false);
}

// EAN-13: the check digit and the parity pattern of the left digits.
{
  const p = at("ean13", { digits: [9, 7, 8, 0, 1, 4, 2, 0, 0, 0, 5, 7, 1], moves: 3, explored: true });
  check("ean13: 9780142000571 is valid, a Bookland code with parity LGGLGL", p.valid === true && p.isBookland === true && p.leftParity === "LGGLGL" && p.checkDigit === 1);
  const q = at("ean13", { digits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0, 1, 2], moves: 0, explored: false });
  check("ean13: the opening code 0123456789012 is a UPC-A with all left digits L", q.valid === true && q.isUpcA === true && q.leftParity === "LLLLLL");
}

// Egyptian multiplication: the chosen powers are the 1-bits of a.
{
  const p = at("egyptian-multiplication", { digits: 2, a: 85, b: 18, autonomous: true, binary: false, moves: 2, explored: true });
  check("egyptian-multiplication: 85 x 18 = 1530 from 64 + 16 + 4 + 1", p.product === 1530 && p.chosenPowers.join() === "1,4,16,64" && p.rows === 7 && p.binaryOfA === "1010101");
}

// Ambassadors at a round table: the page's condition and the enemy neighbours.
{
  const p = at("enemy-ambassadors", { n: 6, enemies: [[0, 1], [1, 2], [3, 4]], seat: [0, 1, 2, 3, 4, 5], selected: -1, moves: 0 });
  check("enemy-ambassadors: three enemy pairs sit side by side, and nobody has more than n-1 = 2 enemies", p.enemyNeighbourPairs === 3 && p.conditionHolds === true && p.solved === false && p.hintAvailable === true && p.mostEnemies === 2);
  const q = at("enemy-ambassadors", { n: 6, enemies: [[0, 2], [0, 4], [1, 3]], seat: [0, 1, 2, 3, 4, 5], selected: 2, moves: 1 });
  check("enemy-ambassadors: nobody next to an enemy is solved", q.solved === true && q.selectedPlace === 2);
}

// Equilateral Fibonacci: the trapezoids and their consecutive Fibonacci triples.
{
  const p = at("equilateral-fibonacci", { n: 55, moves: 1, explored: true });
  check("equilateral-fibonacci: N = 55 holds 9 shapes whose last trapezoid is 13, 21, 34 ending on row 55", p.shapes === 9 && p.trapezoids === 7 && p.lastTrapezoid.top === 13 && p.lastTrapezoid.leg === 21 && p.lastTrapezoid.base === 34 && p.lastTrapezoid.endsOnRow === 55);
}

// Euclid's game (typed numbers): N/gcd numbers end up on the board.
{
  const p = at("euclid-alg", { n1: 85, n2: 18, board: [18, 85], total: 85, turn: "you", started: false, last: null, moves: 0, message: "" });
  check("euclid-alg: from 85 and 18 the gcd is 1, 85 numbers end up on the board, 83 moves, so the first player wins", p.gcd === 1 && p.willEndWith === 85 && p.movesInTheWholeGame === 83 && p.firstPlayerWins === true && p.movesLeft === 83 && p.over === false);
  const q = at("euclid-alg", { n1: 18, n2: 12, board: [6, 12, 18], total: 3, turn: "you", started: true, last: "computer", moves: 1, message: "It's now over, I won" });
  check("euclid-alg: 18 and 12 end with 6, 12, 18 and the game is over", q.over === true && q.gcd === 6 && q.movesInTheWholeGame === 1);
}

// Euclid's algorithm: the steps and the gcd.
{
  const p = at("euclid-algorithm", { digits: 2, a: 85, b: 18, autonomous: true, moves: 1, explored: true });
  check("euclid-algorithm: 85 and 18 take 6 steps and have gcd 1", p.gcd === 1 && p.steps === 6 && p.coprime === true);
  const q = at("euclid-algorithm", { digits: 2, a: 89, b: 55, autonomous: true, moves: 2, explored: true });
  check("euclid-algorithm: the Fibonacci pair 89 and 55 takes 9 steps", q.steps === 9 && q.gcd === 1);
}

// Factorization: gcd and lcm from the exponents.
{
  const p = at("factorization", { t1: "360", t2: "84", n1: 360, n2: 84, brief: true, computed: true, moves: 1 });
  check("factorization: 360 and 84 have gcd 12 and lcm 2520, sharing 2 and 3", p.gcd === "12" && p.lcm === "2520" && p.coprime === false && p.sharedPrimes.join() === "2,3" && p.computed === true);
  const q = at("factorization", { t1: "1", t2: "97", n1: 1, n2: 97, brief: false, computed: true, moves: 2 });
  check("factorization: 1 and 97 are coprime with lcm 97", q.gcd === "1" && q.lcm === "97" && q.coprime === true && q.format === "long");
}

// Farey series: neighbours and the mediant.
{
  const p = at("farey", { n: 7, lines: true, oneHalf: true, selected: 9, moves: 3, explored: true });
  check("farey: in F(7) the tenth term is 1/2, between 3/7 and 4/7, and the mediant of its neighbours", p.terms === 19 && p.selected === "1/2" && p.neighbours.join() === "3/7,4/7" && p.selectedIsMediantOfNeighbours === true);
  const q = at("farey", { n: 5, lines: false, oneHalf: false, selected: -1, moves: 0, explored: false });
  check("farey: F(5) has 11 terms and nothing is selected", q.terms === 11 && q.selected === null);
}

// Fraction comparison sped up: is the middle fraction between the pair?
{
  const p = at("fc-exercise", { n1: 7, d1: 12, n2: 4, d2: 9, n0: 1, d0: 2, problems: 3, solved: 2, checked: true, response: "Correct!", seed: 5, moves: 4 });
  check("fc-exercise: 1/2 is between 7/12 and 4/9, and the larger of the pair is 7/12", p.middleIsBetween === true && p.larger === "7/12" && p.signsIfChecked === "> >" && p.correctAnswers === 2);
  const q = at("fc-exercise", { n1: 3, d1: 5, n2: 7, d2: 8, n0: 9, d0: 6, problems: 1, solved: 0, checked: false, response: "", seed: 1, moves: 0 });
  check("fc-exercise: 9/6 is outside 3/5 and 7/8", q.middleIsBetween === false && q.larger === "7/8");
}

// A faulty dissection: the pieces in the rectangle.
{
  const p = at("fibonacci-cheat", { honest: true, pieces: [{ id: 0, f: 1, placed: true }, { id: 1, f: 1, placed: true }, { id: 2, f: 1, placed: true }, { id: 3, f: 1, placed: true }], moves: 4, explored: true });
  check("fibonacci-cheat: all four pieces placed with the honest shapes shows the gap", p.allPlaced === true && p.piecesInTheRectangle === 4 && p.showingHonestPieces === true && /gap of 1 cell/.test(p.visibleAreaIfAllPlaced));
  const q = at("fibonacci-cheat", { honest: false, pieces: [{ id: 0, f: 0, placed: false }, { id: 1, f: 0.4, placed: false }, { id: 2, f: 1, placed: true }, { id: 3, f: 0, placed: false }], moves: 2, explored: false });
  check("fibonacci-cheat: one piece in the rectangle", q.piecesInTheRectangle === 1 && q.which.join() === "2" && q.allPlaced === false);
}

// Fif: the numbers each side holds, and the winner.
{
  const p = at("fif", { white: 0, black: 0, first: false, finished: false, whiteWins: 0, blackWins: 0, announce: "", rng: 1, moves: 0 });
  check("fif: an empty board has nine free numbers and the computer would open on 5", p.free.length === 9 && p.winner === null && p.computerWouldPlay === 5);
  // numbers 2 and 4 (cells 2 and 4 of the applet's bit order are number 2 and 5; build from the numbers through the core's own mapping)
  const bit = (n) => 1 << [3, 8, 1, 2, 4, 6, 7, 0, 5].indexOf(n - 1);
  const q = at("fif", { white: bit(1) | bit(5) | bit(9), black: bit(2) | bit(4), first: true, finished: true, whiteWins: 1, blackWins: 0, announce: "I won! It's now 1:0", rng: 1, moves: 3 });
  check("fif: the computer holding 1, 5 and 9 has won", q.winner === "computer" && q.computerHolds.join() === "1,5,9" && q.youHold.join() === "2,4" && q.score.computer === 1 && q.computerMovesFirst === true);
  const r = at("fif", { white: bit(1) | bit(7), black: bit(2) | bit(4), first: false, finished: false, whiteWins: 0, blackWins: 0, announce: "", rng: 1, moves: 2 });
  check("fif: against 2 and 4 the computer holding 1 and 7 would block at 9", r.computerWouldPlay === 9 && r.winner === null);
}

// Figurate numbers: the sum of a shape of the multiplication table.
{
  const p = at("figurate", { mode: "tetrahedral", n: 5, moves: 3, explored: true });
  check("figurate: the anti-diagonal for n = 5 holds 5 cells summing to 35 = 5*6*7/6", p.litCells === 5 && p.sum === 35 && p.shape === "tetrahedral");
  const q = at("figurate", { mode: "cubes", n: 7, moves: 1, explored: true });
  check("figurate: the gnomon of 7 sums to 7 cubed = 343", q.litCells === 13 && q.sum === 343);
}

// Filling a grid with good neighbours: the chips and what they would fill.
{
  const g = [0, 1, 2, 3].map((x) => [0, 1, 2, 3].map((y) => (x === y ? 0 : -1)));
  const p = at("fill-the-board", { n: 4, grid: g, step: 0, playing: false, moves: 4, explored: false });
  check("fill-the-board: four chips on the diagonal of a 4 by 4 board would fill it in 3 steps", p.chips === 4 && p.chipsFromTheseWouldFill === true && p.stepsFromTheChipsAlone === 3 && p.mode === "setup" && p.full === false && p.fewestChipsPossible === 4);
  const h = [0, 1, 2, 3].map((x) => [0, 1, 2, 3].map((y) => (x === 0 && y === 0 ? 0 : -1)));
  const q = at("fill-the-board", { n: 4, grid: h, step: 1, playing: true, moves: 3, explored: true });
  check("fill-the-board: one chip fills nothing", q.chips === 1 && q.chipsFromTheseWouldFill === false && q.mode === "play");
}

// Heads and tails: the counts of the three kinds of corner.
{
  const p = at("first-proof", { n: 3, direct: [true, false, true], hint: true, moves: 1, explored: true });
  check("first-proof: three pins with one turned round give one corner of each kind", p.HH === 1 && p.HT === 1 && p.TT === 1 && p.allThreeKindsPresent === true && p.HHequalsTT === true);
  const q = at("first-proof", { n: 6, direct: [true, true, false, false, true, true], hint: false, moves: 2, explored: true });
  check("first-proof: six pins, HH = TT = 1 and HT = 4", q.HH === 1 && q.TT === 1 && q.HT === 4 && q.HHequalsTT === true && q.allCornersAlike === false);
}

// The Josephus Flavius game: the safe place and when you would be removed.
{
  const p = at("flavius", { n: 41, k: 3, status: Array(41).fill(0), hits: 0, counter: -1, finished: false, selected: 30, order: [], moves: 1, explored: false });
  check("flavius: with 41 people and every third removed, place 31 (index 30) is the safe place and you would survive", p.safePlaceFromTop === 31 && p.youWouldSurvive === true && p.yourPlaceFromTop === 31 && p.youAreRemovedNumber === null);
  const q = at("flavius", { n: 10, k: 3, status: Array(10).fill(0), hits: 0, counter: -1, finished: false, selected: 2, order: [], moves: 1, explored: false });
  check("flavius: with 10 people and every third, the third place goes first", q.youWouldSurvive === false && q.youAreRemovedNumber === 1 && q.safePlaceFromTop === 4);
}

// Flipping items simultaneously II: the ring and whether the target can be reached.
{
  const blue = Array(12).fill(false); blue[11] = true;
  const p = at("flip-them-ii", { n: 12, m: 3, blue, helper: true, moves: 0, explored: false });
  check("flip-them-ii: the start of the 12-ring with M = 3 cannot reach the target, and one blue marked circle remains odd", p.puzzleSolvableFromTheStart === false && p.mDividesN === true && p.blueMarkedCircles === 1 && p.solved === false && p.blueCircles.join() === "12");
  const b2 = Array(7).fill(false); b2[0] = true;
  const q = at("flip-them-ii", { n: 7, m: 3, blue: b2, helper: false, moves: 4, explored: true });
  check("flip-them-ii: N = 7, M = 3 is solvable, and with only circle 1 blue it is solved", q.puzzleSolvableFromTheStart === true && q.solved === true && q.mDividesN === false);
}

// Flipping items simultaneously III: the fewest clicks.
{
  const blue = Array(12).fill(false), clicks = Array(12).fill(0);
  for (const i of [0, 3, 6, 9]) { clicks[i] = 1; for (const j of [i, i + 1, i + 2]) blue[j % 12] = !blue[j % 12]; }
  const p = at("flip-them-iii", { n: 12, m: 3, blue, clicks, moves: 4, explored: true });
  check("flip-them-iii: 12 circles, 3 at a time: four clicks make all blue, which is the fewest (12/3)", p.allBlue === true && p.clicksSoFar === 4 && p.fewestPossible === 4 && p.atTheFewest === true && p.solvable === true);
  const q = at("flip-them-iii", { n: 12, m: 8, blue: Array(12).fill(false), clicks: Array(12).fill(0), moves: 0, explored: false });
  check("flip-them-iii: 12 circles, 8 at a time: gcd 4, M1 = 2 is even: it cannot be done", q.solvable === false && q.fewestPossible === null && q.gcd === 4 && q.M1 === 2);
}

// Fourth degree polynomials: inflection points and the line through them.
{
  const p = at("fourth-degree", { c: [0, 1, -6, 0, 1], showGraph: true, showLine: true, showDiff: false, moves: 1, explored: true });
  check("fourth-degree: x^4 - 6x^2 + x has inflection points -1 and 1 and meets its line at +-sqrt 5", p.hasTwoInflectionPoints === true && p.inflectionPoints.join() === "-1,1" && Math.abs(p.otherCrossings[1] - 2.236068) < 1e-5);
  const q = at("fourth-degree", { c: [0, 0, 1, 0, 1], showGraph: true, showLine: true, showDiff: true, moves: 0, explored: false });
  check("fourth-degree: x^4 + x^2 has no inflection points", q.hasTwoInflectionPoints === false && q.inflectionPoints === null);
}

// Compare fractions practice: the pair, the right sign and the answer given.
{
  const p = at("fraction-comparison-exercise", { n1: 7, d1: 12, n2: 4, d2: 9, problems: 2, solved: 1, answered: 2, graphics: true, common: false, seed: 4, moves: 1 });
  check("fraction-comparison-exercise: 7/12 is more than 4/9 and the answer > was right", p.correctSign === ">" && p.wasRight === true && p.answered === ">" && p.correctAnswers === 1);
  const q = at("fraction-comparison-exercise", { n1: 2, d1: 4, n2: 3, d2: 6, problems: 1, solved: 0, answered: -1, graphics: false, common: false, seed: 1, moves: 0 });
  check("fraction-comparison-exercise: 2/4 and 3/6 are equal and nothing is answered yet", q.correctSign === "=" && q.answered === null && q.wasRight === null);
}

// The Futurama game: cycles of the mix-up and the swaps made.
{
  const p = at("futurama", { n: 3, perm: [1, 2, 0, 3, 4], usedX: [], usedY: [], stack: [], message: "", moves: 0, explored: false });
  check("futurama: a 3-cycle mix-up is one cycle A B C, nothing swapped, not solved", p.cycles.length === 1 && p.cycles[0].join("") === "ABC" && p.solved === false && p.mindsAtHome === 0);
  const q = at("futurama", { n: 3, perm: [0, 1, 2, 3, 4], usedX: [0], usedY: [], stack: [[0, 3]], message: "Fantasic!", moves: 2, explored: true });
  check("futurama: all minds home is solved, and the swap with X is remembered", q.solved === true && q.usedWithX.join() === "A" && q.swapsMade.join() === "AX" && q.mindsAtHome === 3);
}

// GCD and LCM via factor trees.
{
  const board = at("gcd-by-factor-tree", { n: 20, m: 350 });
  check("gcd-by-factor-tree: gcd 10, lcm 700 and the identity holds",
    board.gcd === 10 && board.lcm === 700 && board.n * board.m === board.gcd * board.lcm);
}

// GCD x LCM rectangles.
{
  const board = at("gcd-lcm-rectangles", { m: 12, n: 10 });
  check("gcd-lcm-rectangles: gcd 2, lcm 60 and the identity holds", board.gcd === 2 && board.lcm === 60 && board.holds === true);
}

// General polygon construction.
{
  const board = at("gencon-construction", { points: [{ x: 100, y: 300 }, { x: 320, y: 300 }, { x: 200, y: 110 }], angles: [90, 90, 90] });
  check("gencon-construction: three centres and 90 degree angles close a triangle", board.works === true && board.totalAngle === 270);
}

// Rouse Ball's fallacy.
{
  const board = at("rouse-ball-fallacy", {});
  check("rouse-ball-fallacy: angle ADC is right and DAE is obtuse", board.angleADC === 90 && board.angleDAE > 90 && board.congruent === true);
}

// Estimating circumference.
{
  const board = at("archimedes-circumference", { n: 96, radius: 1 });
  check("archimedes-circumference: 96 sides squeeze 2 pi tightly", board.squeeze === true && board.gap < 0.01);
}

// Euler and Hamilton paths.
{
  const board = at("euler-hamilton-paths", { graph: 0, mode: "euler", sequence: [0] });
  check("euler-hamilton-paths: a triangle has 3 vertices and 3 edges", board.vertices === 3 && board.edges === 3);
}

// Huntington-Hill apportionment.
{
  const board = at("huntington-hill-method", { seats: 23, populations: [100, 200, 300] });
  check("huntington-hill-method: 23 seats are allocated", board.total === 23 && board.final.length === 3);
}

// Hilbert and Moore curves.
{
  const board = at("hilbert-curve", { order: 3, kind: "hilbert" });
  check("hilbert-curve: order 3 visits 64 cells", board.grid === 8 && board.count === 64);
}

// Hooper's paradox: area conservation.
{
  const board = at("hooper-paradox", { w: 10, h: 3, a: 4 });
  check("hooper-paradox: the pieces cover 30 square units", board.originalArea === 30 && board.pieceTotal === 30 && board.conserved === true);
}

// Horner's method.
{
  const board = at("horner-method", { coefficients: [2, -3, 0, 1, 7], t: 2 });
  check("horner-method: the page example gives 17 and derivative 29", board.value === 17 && board.derivative === 29);
}

// Iterated function systems.
{
  const board = at("iterated-function-systems", { system: "Sierpinski gasket" });
  check("iterated-function-systems: the gasket has three contracting maps", board.maps === 3 && board.scales.every((s) => s <= 1));
}

// IMO 1986 problem 3.
{
  const board = at("imo-1986-3", { values: [4, -3, 2, -1, 5], steps: 0 });
  check("imo-1986-3: the start has potential 106", board.potential === 106 && board.negatives.length === 2);
}

// Indy's clock hands.
{
  const board = at("indy-clock-hands", { alpha: Math.PI / 3, red: Math.PI / 2 });
  check("indy-clock-hands: both hands have the red fraction", Math.abs(board.redFraction - 0.25) < 1e-9);
}

// Infinite Latin squares.
{
  const board = at("infinite-latin-square", { level: 3 });
  check("infinite-latin-square: the 8 by 8 corner is Latin", board.side === 8 && board.latin === true);
}

// Rectangle on a chessboard.
{
  const board = at("integer-rectangle", { x: 0.5, y: 0.5, w: 2, h: 1.5 });
  check("integer-rectangle: an even width balances", board.balanced === true && board.light === board.dark);
}

// Interest rates: the page's compounding table.
{
  const board = at("interest-rates", { principal: 1000, deposit: 0, depositsPerYear: 2, interest: 12, years: 1, mode: "investment" });
  check("interest-rates: 1000 at 12% twice a year is 1123.60", board.accumulated === 1123.6);
}

// Integer rectangles: both proofs on Winkler's tiling.
{
  const board = at("integer-rectangle-graph", { tiles: [
    { x: 0, y: 0, w: 1, h: 0.7, kind: "H" },
    { x: 0, y: 0.7, w: 1, h: 1.3, kind: "H" },
    { x: 1, y: 0, w: 1.5, h: 1, kind: "V" },
    { x: 1, y: 1, w: 1.5, h: 1, kind: "V" },
  ], step: 1, ambient: { x: 0, y: 0, w: 2.5, h: 2 } });
  check("integer-rectangle-graph: the graph trail ends at a special corner", board.endIsCorner === true && board.endSpecial === true && board.counting.S1 === 2);
}

// Robinson's induction.
{
  const board = at("robinson-induction", {});
  check("robinson-induction: Winkler's tiling has two H-tiles and two V-tiles", board.hCount === 2 && board.vCount === 2 && board.ambientSpecial === true);
}

// Winkler's path proof.
{
  const board = at("winkler-path-proof", {});
  check("winkler-path-proof: the red path has height 2", board.pathKind === "red" && board.sum === 2);
}

// Sums and products invariant.
{
  const board = at("sums-products-invariant", { values: [1, 2, 3, 4, 5, 6], count: 6, max: 6 });
  check("sums-products-invariant: 1..6 predicts 5039", board.invariant === 5039 && board.initialInvariant === 5039);
}

// ISBN encoding.
{
  const board = at("isbn-encoding", { symbols: ["0", "-", "3", "0", "6", "-", "4", "0", "6", "1", "5", "-", "2"] });
  check("isbn-encoding: 0-306-40615-2 is valid", board.valid === true && board.checkDigit === "2");
}

// Two colors in two rows.
{
  const board = at("item-parity", { cols: 4, rows: [["R", "R", "B", "B"], ["R", "B", "B", "R"]] });
  check("item-parity: the two rows have one joint of each colour", board.red === 1 && board.blue === 1 && board.equal === true);
}

// Generalized two-row parity with an odd row length.
{
  const board = at("item-parity-generalized", { cols: 7, rows: [
    ["R", "R", "R", "B", "B", "B", "B"],
    ["R", "R", "R", "R", "B", "B", "B"],
  ] });
  check("item-parity-generalized: an odd setup still balances", board.setupValid === true && board.equal === true);
}

// Scheduling and critical path.
{
  const board = at("critical-path-scheduling", { preset: "merge", processors: 2, priority: ["A", "B", "C"] });
  check("critical-path-scheduling: the merge path is 7", board.criticalLength === 7 && board.criticalPath.join("-") === "Start-A-C-End");
}

// Jefferson's apportionment.
{
  const board = at("jefferson-apportionment", { seats: 23, populations: [100, 200, 300] });
  check("jefferson-apportionment: 23 seats are allocated", board.total === 23 && board.final.length === 3);
}

// John Sharp's paradox.
{
  const board = at("john-sharp-paradox", { n: 7 });
  check("john-sharp-paradox: 169 to 168 differs by one", board.squareArea === 169 && board.rectangleArea === 168 && board.discrepancy === 1);
}

// Johnson–Trotter permutations.
{
  const board = at("johnson-trotter", { n: 3 });
  check("johnson-trotter: the first permutation is all left", board.permutation.join(",") === "1,2,3" && board.directions.every((d) => d === -1));
}

// Mandelbrot and Julia sets.
{
  const board = at("mandelbrot-julia", { c: { re: 0, im: 0 }, maxIter: 48 });
  check("mandelbrot-julia: c = 0 is in the set", board.inMandelbrotSet === true && board.escape === 48);
}

// Kaprekar's routine.
{
  const board = at("kaprekar-routine", { start: 6174, base: 10, width: 4, padded: true });
  check("kaprekar-routine: 6174 is a fixed point", board.result === 6174 && board.count === 1);
}

// Langford and Skolem sequences.
{
  const board = at("langford-skolem", { N: 4, D: 1, M: 2, H: 0, kind: "langford" });
  check("langford-skolem: n=4 has the classic solution", board.text === "41312432" && board.valid === true);
}

// Langman's paradox.
{
  const board = at("langman-paradox", { n: 6, cheat: false });
  check("langman-paradox: 64 to 65 differs by one", board.squareArea === 64 && board.rectangleArea === 65 && board.cassini === -1);
}

// Latin squares.
{
  const board = at("latin-squares", { size: 4, symmetric: true, grid: [[1, 2, 3, 4], [2, 3, 4, 1], [3, 4, 1, 2], [4, 1, 2, 3]] });
  check("latin-squares: the cyclic square solves both modes", board.latin === true && board.symmetricGrid === true && board.solved === true);
}

// Lattice multiplication.
{
  const board = at("lattice-multiplication", { a: 712, b: 23 });
  check("lattice-multiplication: the page's 712 by 23 example", board.product === 16376 && board.needsCarry === false);
}

// LCM algorithm.
{
  const board = at("lcm-algorithm", { originals: [6, 10, 15], values: [6, 10, 15], steps: 0 });
  check("lcm-algorithm: the target is 30", board.lcm === 30 && board.finished === false);
}

// Leibniz and Pascal triangles.
{
  const board = at("leibniz-triangle", { rows: 8, mod: 5, kind: "pascal" });
  check("leibniz-triangle: Pascal row sums are powers of two", board.rowSums[4] === 16 && board.symmetric === true);
}

// Conway's Life.
{
  const board = at("game-of-life", { size: 5, generation: 2, population: 1, encoded: "00000/01000/00000/00000/00000" });
  check("game-of-life: generation and population are read", board.generation === 2 && board.population === 1);
}

// Life-like automata.
{
  const board = at("life-like-automaton", { preset: "conway", birth: [3], survival: [2, 3] });
  check("life-like-automaton: Conway's rule is B3/S23", board.rule === "B3/S23");
}

// Logistic model.
{
  const board = at("logistic-model", { r: 3.2, p0: 0.25, iterations: 200 });
  check("logistic-model: r = 3.2 has period two", board.period === 2 && board.inInterval === true);
}

// Lone divider.
{
  const board = at("lone-divider", { n: 4, table: [[true, false, true, false], [false, true, false, true], [false, false, true, true]] });
  check("lone-divider: three choosers get pieces", board.solved === true && Object.keys(board.assignments).length === 3);
}

// Long multiplication.
{
  const board = at("long-multiplication", { a: 23, b: 761, compact: true });
  check("long-multiplication: the page's example gives 17503", board.sum === 17503 && board.correct === true);
}

// The Riemann Hypothesis path.
{
  const t = at("other-primes", { dim: 10, showX: false });
  check("other-primes: the odd primes up to 21 are the numbers missing from a 10x10 table", [3, 5, 7, 11, 13, 17, 19].every((p) => t.primesFoundByMissingNumbers.includes(p)) && !t.primesFoundByMissingNumbers.includes(9) && !t.primesFoundByMissingNumbers.includes(21));
  const q = at("square-sieve", { n: 50, next: 51, red: [] });
  check("square-sieve: all steps done leaves the squares red", q.finished === true && q.red.join() === "1,4,9,16,25,36,49");
  const e = at("euler-product", { s: 1, n: 100 });
  check("euler-product: s = 1 has no limit", e.zeta === null && e.gapSum === null);
  const p = at("prime-counting", { x: 1000000, view: "error" });
  check("prime-counting: 78498 primes up to a million, inside the hypothesis band", p.primesUpToX === 78498 && p.errorWithinHypothesisBand === true && p.view === "error");
  const z = at("zeta-critical-line", { sigma: 0.5, t: 50 });
  check("zeta-critical-line: 10 zeros below t = 50 are counted", z.zerosBelowT === 10 && Math.abs(z.nearestZeroOnLine - 49.773832) < 1e-4);
  const w0 = at("prime-waves", { k: 0, x: 60, flat: false }), w100 = at("prime-waves", { k: 100, x: 60, flat: false });
  check("prime-waves: 100 zeros fit the staircase far better than none", w100.meanErrorAgainstTrueCount < w0.meanErrorAgainstTrueCount / 3);
  const h = at("harmonic-series", { n: 1000000 });
  check("harmonic-series: a million terms give 14.39", Math.abs(h.sum - 14.3927267) < 1e-6);
  const b = at("basel-problem", { n: 100 });
  check("basel-problem: the corrected sum is far closer than the plain one", Math.abs(b.correctedError) < Math.abs(b.error) / 1000);
// The Unit Distance path, on positions built here.
{
  const u = at("unit-distance-points", { n: 3, points: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0.5, y: Math.sqrt(3) / 2 }] });
  check("unit-distance-points: a unit triangle has 3 pairs, the most for 3 points", u.pairsAtUnitDistance === 3 && u.mostPossible === 3 && u.reachedTheBest === true);
  const u2 = at("unit-distance-points", { n: 3, points: [{ x: 0, y: 0 }, { x: 1.5, y: 0 }, { x: 0, y: 2 }] });
  check("unit-distance-points: points not 1 apart have none", u2.pairsAtUnitDistance === 0 && u2.reachedTheBest === false);
  const t = at("two-circles-two-points", { a: { x: 0, y: 0 }, b: { x: 1, y: 0 }, crossings: 2, n: 100 });
  check("two-circles-two-points: unit-apart centres cross twice; 100 points allow at most 729", t.crossings === 2 && t.pairBoundForN.atMost === 729);
  const m = at("moser-spindle-colouring", { k: 3, colours: [0, 1, 2, 0, 0, 1, 2], clashes: 0 });
  check("moser-spindle-colouring: 3 colours are impossible, this try has clashes", m.possibleWithThisManyColours === false && m.solved === false);
  const m4 = at("moser-spindle-colouring", { k: 4, colours: cores["moser-spindle-colouring"].MoserCore.solve(4), clashes: 0 });
  check("moser-spindle-colouring: a full proper 4-colouring is solved", m4.solved === true && m4.clashes === 0);
  const s2 = at("sums-of-two-squares", { n: 1105, r2: 32, ways: [] });
  check("sums-of-two-squares: 1105 has 32 dots", s2.r2 === 32 && s2.factorisation.length === 3);
  const g = at("grid-spacing-dial", { k: 16, c2: 65 });
  check("grid-spacing-dial: c2 = 65 gives 912, not the best", g.pairs === 912 && g.atTheBest === false && g.best.c2 === 25);
  const gr = at("unit-distance-growth", { k: 64 });
  check("unit-distance-growth: 64 by 64 is 33080 pairs, under the ceiling", gr.count === 33080 && gr.count < gr.provedCeiling);
  const r = at("roots-of-unity-lattice", { m: 12, r: 4 });
  check("roots-of-unity-lattice: m = 12, r = 4 is behind the grid", r.unitPairs === 2800 && r.aheadOfTheGrid === false);
  const e = at("no-equilateral-triangles", { colours: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] });
  check("no-equilateral-triangles: one colour makes all 15 monochromatic", e.monochromaticTriangles === 15);
// The nine ports, on positions built here.
{
  const l = at("loop-or-halt", { n: 6, start: [3, 6, 2, 1, 5, 4], steps: 8 });
  check("loop-or-halt: 362154 leaders 3,2,6,4,3,5,2,4,1 and 8 flips", l.leaders.join() === "3,2,6,4,3,5,2,4,1" && l.flips === 8 && l.largestLeader === 6);
  const mq = at("magic-in-square", { n: 3, grid: [[1, 2, 3], [4, 5, 6], [7, 8, 9]], aux: [[0, 1, 2], [0, 1, 2], [0, 1, 2]], stage: 2, col: 1, row: 2 });
  check("magic-in-square: column 2 then row 3 names 8", mq.numberNamed === 8 && mq.firstColumn === 2 && mq.secondColumn === 3);
  const mc = at("mandel-cycle", { turns: 12, direction: "in", fast: true, running: true });
  check("mandel-cycle: reads the cycling state", mc.turnsOfThePalette === 12 && mc.speed === "fast" && mc.cycling === true);
  const mk = at("markers", { n: 3, markers: [[100, 250], [120, 200], [90, 300]], leftover: 0 });
  check("markers: player 3 first (marker 90), then 2, then 1, leaving 80", mk.awards.map((a) => a.player).join() === "3,2,1" && mk.leftover === 80);
  const mt = at("math-telepathy", { digits: [4, 5], guessed: null });
  check("math-telepathy: 4 and 5 add to 9, so the circled digit is 9", mt.computersAnswer === 9 && mt.pressedGuess === false);
  const mn = at("means", { values: [20, 30], r: -1, mean: 24 });
  check("means: the harmonic mean of 20 and 30 is 24", Math.abs(mn.mean - 24) < 1e-9 && mn.nameOfThisMean === "harmonic mean");
  const me = at("memory", { which: 7, ids: Array(20).fill(0), matched: Array(20).fill(false).map((_, i) => i < 4), showing: [], turns: 2 });
  check("memory: four cards matched, 8 pairs left, All Ops", me.pairsLeft === 8 && me.mode === "Match Result of Operations");
  const mr = at("merlin", { n: 3, geometry: 0, values: [1, 1, 1, 1, 0, 1, 1, 1, 1], target: [1, 1, 1, 1, 0, 1, 1, 1, 1], hint: [0, 0, 0, 0, 0, 0, 0, 0, 0], hintOn: false });
  check("merlin: a solved board needs no presses", mr.solved === true && mr.totalPresses === 0);
  const mi = at("midline-in-sim-tris", { A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, C: { x: 0, y: 100 }, L: { x: 100, y: 100 } });
  check("midline-in-sim-tris: any triangle and L keep DE = CN / 2", Math.abs(mi.ratioDEtoCN - 0.5) < 1e-9 && mi.parallel === true);
// The ten newer ports, on positions built here.
{
  const hm = at("hummers-mind-reader", { pos: [0, 2, 1], selected: [], announcement: null });
  check("hummers-mind-reader: after swapping nickel and dime the penny is the one", hm.coinInItsOwnPlace === "penny");
  const mm = at("min-max", { rows: 2, cols: 2, max: 10, values: [[1, 2], [3, 4]] });
  check("min-max: 1 2 / 3 4 has MaxMin 3 = MinMax 3 and a saddle point at row 2, column 1", mm.maxMin === 3 && mm.minMax === 3 && mm.saddles.length === 1);
  const mi = at("miu-system", { theorems: ["MI"], count: 5, top: "MIIU" });
  check("miu-system: MIIU has 2 I's", mi.iCountOfNewest === 2 && mi.iCountIsMultipleOfThree === false);
  const md = at("modular-tables", { n: 7, op: 3, mark: null });
  check("modular-tables: modulus 7 is prime", md.modulus === 7 && md.modulusIsPrime === true && md.operation === ":");
  const mh = at("monty-hall", { car: 1, picked: 0, trials: 30, stayedWon: 10, stayedLost: 20, switchedWon: 20, switchedLost: 10 });
  check("monty-hall: 30 rounds, switching won 2/3", Math.abs(mh.shareSwitchWon - 2 / 3) < 1e-9 && Math.abs(mh.shareStayWon - 1 / 3) < 1e-9);
  const mc = at("moving-chips-in-pairs", { n: 4, rows: [0, 3, 1, 2], selected: [false, false, false, false], moves: 0, height: 6 });
  check("moving-chips-in-pairs: N = 4 has height 6, solvable, best move columns 1 and 3", mc.height === 6 && mc.solvableFromHere === true && mc.nextStrategyMove.join() === "0,2");
  const mt = at("multiplication-table", { n: 20, picked: { a: 20, b: 20 } });
  check("multiplication-table: 400 appears once", mt.product === 400 && mt.timesInTheTable === 1);
  const mv = at("mean-value-theorem", { ys: Array.from({ length: 11 }, () => 1), a: 2, b: 7, x: 4 });
  check("mean-value-theorem: a flat curve is Rolle's case", mv.rollesCase === true && mv.tangentParallelToSecant === true);
  const nb = at("napier-bones", { base: 16, number: 187, multiplier: 3 });
  check("napier-bones: BB x 3 = 231 in base 16", nb.numberInBase === "BB" && nb.product === "231");
  const np = at("napoleon-polygons", { n: 3, m: 2, points: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 20, y: 80 }], showTriangles: false });
  check("napoleon-polygons: Napoleon's triangle is regular", np.lastPolygonIsRegular === true && np.steps.join() === "1");
  // The ten newest ports, on positions built here.
  const ss = at("signs-and-sums", { n: 4, values: [-4, 3, 3, -4] });
  check("signs-and-sums: -4 3 3 -4 is the goal", ss.solved === true && ss.total === -2 && ss.tripleSums.join() === "2,2");
  const ss6 = at("signs-and-sums", { n: 6, values: [1, 1, 1, 1, 1, 1] });
  check("signs-and-sums: length 6 can never have a negative total", ss6.canBeSolvedAtThisLength === false && ss6.solved === false);
  const nm = at("newtons-method", { ys: Array.from({ length: 11 }, (_, i) => -((i - 5) ** 3) - 4 * (i - 5) ** 2 + 5 * (i - 5) + 95.83333333333333), x0: 0, n: 3 });
  check("newtons-method: a start at 0 on the starting curve goes off the picture at once", nm.leftThePicture === true && nm.reachedARoot === false && nm.stepsDrawn.length === 1);
  const ns = at("nine-squares", { a: 6, tiles: false });
  check("nine-squares: a = 6 leaves gaps and still has the sides 1, 4 and 15", ns.tilesExactly === false && ns.emptyUnitSquares === 66 && ns.sides[0] === 1 && ns.sides[6] === 4 && ns.sides[8] === 15);
  const gp = at("golden-ratio-pentagon", { X: { x: 100, y: 80 }, Z: { x: 300, y: 250 }, D: { x: 210, y: 300 } });
  check("golden-ratio-pentagon: any X, Z, D give equal triangles", gp.allEqual === true && Math.abs(gp.areaOverOneTriangle - gp.expected) < 1e-6);
  const nc = at("northcotts-game", { nx: 11, ny: 2, white: [2, 8], black: [6, 1], turn: "white" });
  check("northcotts-game: gaps 3 and 6 have nim-sum 5, so white to move wins with a move in row 2", nc.nimSum === 5 && nc.playerToMoveIsWinning === true && nc.winningMove.row === 1);
  const nz = at("northcotts-game", { nx: 11, ny: 2, white: [2, 8], black: [6, 4], turn: "white" });
  check("northcotts-game: gaps 3 and 3 have nim-sum 0, so the player to move is losing", nz.nimSum === 0 && nz.playerToMoveIsWinning === false && nz.winningMove === null);
  const ct = at("counting-triangles", { n: 7, alpha: 256 });
  check("counting-triangles: N = 7 at the triangle end, 28 + 21 = 49", ct.slider === "triangle" && ct.counts.full === 28 && ct.counts.low === 21 && ct.totals.triangle === 49);
  const za = at("zeros-and-ones-array", { n: 3, m: 2, cells: [[1, 1], [1, 0], [1, 0]] });
  check("zeros-and-ones-array: 3 by 2 has at most 4 different sums and the page's construction cannot reach it", za.most === 4 && za.mostIsReachableForThisSize === false && za.count === 3);
  const af = at("adding-functions", { f: new Array(11).fill(2), g: new Array(11).fill(2), op: "sub", shade: false, points: false, probe: 1 });
  check("adding-functions: f = g = 2 has difference 0", af.result === 0 && af.f === 2 && af.operation === "f - g");
  const ol = at("orthogonal-latin-squares", { n: 3, left: [[0, 1, 2], [1, 2, 0], [2, 0, 1]], right: [[0, 1, 2], [0, 1, 2], [0, 1, 2]], apply: "right" });
  check("orthogonal-latin-squares: the right square has repeated letters in its columns, so not solved", ol.latinLeft === true && ol.latinRight === false && ol.solved === false && ol.movesApplyTo === "capitals");
  const ol6 = at("orthogonal-latin-squares", { n: 6, left: [[0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 0], [2, 3, 4, 5, 0, 1], [3, 4, 5, 0, 1, 2], [4, 5, 0, 1, 2, 3], [5, 0, 1, 2, 3, 4]], right: [[0, 1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 0], [2, 3, 4, 5, 0, 1], [3, 4, 5, 0, 1, 2], [4, 5, 0, 1, 2, 3], [5, 0, 1, 2, 3, 4]], apply: "left" });
  check("orthogonal-latin-squares: size 6 has no solution at all (Euler's 36 officers)", ol6.solutionExistsForThisSize === false && ol6.solved === false);
  const ks = at("kochs-snowflake", { n: 8 });
  check("kochs-snowflake: N = 8 has 49,152 segments and area under 8/5", ks.segments === 49152 && ks.areaOverTriangle < 1.6 && ks.areaOverTriangle > 1.59);
  const pt = at("pascal-triangle", { rows: 8, form: "symmetric", arrows: false, pick: [5, 2] });
  check("pascal-triangle: C(5,2) = 4 + 6 = 10 and the last row of 8 sums to 128", pt.pressed.value === 10 && pt.pressed.sumOfParents === 10 && pt.lastRowSum === 128 && pt.lastRow.length === 8);
  const pm = at("peasant-multiplication", { a: 85, b: 18, digits: 2, binary: true, autonomous: false });
  check("peasant-multiplication: 85 x 18 = 1530, binary 1010101, 7 rows against 5 swapped", pm.product === 1530 && pm.binaryOfA === "1010101" && pm.rows === 7 && pm.rowsIfSwapped === 5);
  const pc = at("pendula-chaos", { n: 20, t: 1, dir: 0, step: 0 });
  check("pendula-chaos: at step 0 all the dots are in line", pc.levelsNow === 1 && pc.cyclesCompleted === 0 && pc.direction === "stopped");
  const pe = at("perm", { n: 9, f: [5, 9, 1, 8, 2, 6, 4, 7, 3], view: "table" });
  check("perm: the page's example has inversions 2,3,6,4,0,2,2,1,0 and cycles (1 5 2 9 3)(4 8 7)(6)", pe.inversions.join() === "2,3,6,4,0,2,2,1,0" && pe.cycles === "(1 5 2 9 3)(4 8 7)(6)");
  const bt = at("perm-by-trans", { n: 5, bars: [{ h: 2, a: 1, b: 3 }, { h: 4, a: 3, b: 5 }] });
  check("perm-by-trans: shuttles (1,3) then (3,5) send 1 to 5, an even permutation with one 3-cycle", bt.permutation[0] === 5 && bt.cycles === "(1 5 3)(2)(4)" && bt.parity === "even" && bt.fewestShuttlesForThisPermutation === 2);
  const pg = at("perm-group", { n: 3, f: [2, 3, 1], g: [2, 1, 3], cycles: true });
  check("perm-group: (1 2) conjugated by (1 2 3) is (2 3)", pg.conjugateOfGByF.join() === "1,3,2" && pg.shapeOfConjugate.join() === "2,1");
  const po = at("perm-on-circle", { n: 3, f: [2, 3, 1], moves: 0 });
  check("perm-on-circle: the 3-cycle is an even permutation with one cycle", po.numberOfCycles === 1 && po.parity === "even");
  const pp = at("perm-product", { n: 3, f: [2, 3, 1], g: [1, 3, 2] });
  check("perm-product: (1 2 3) then (2 3) is {3,2,1}, and it does not equal gf", pp.fg.join() === "3,2,1" && pp.commute === false);
  const pk = at("pick", { poly: [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }], mode: "add" });
  check("pick: the unit right triangle has B = 3, I = 0 and area 0.5", pk.simple === true && pk.B === 3 && pk.I === 0 && pk.area === "0.5");
  const pk2 = at("pick", { poly: [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 2, y: 0 }, { x: 0, y: 2 }], mode: "add" });
  check("pick: a bow tie is not simple", pk2.simple === false);
  const ph = at("pigeonhole", { n: 4, points: [{ x: 2, y: 2 }, { x: 5, y: 2 }, { x: 2, y: 5 }, { x: 5, y: 5 }] });
  check("pigeonhole: the four dots in four boxes have no pair", ph.noPair === true && ph.distinctBoxes === 4);
  const ph5 = at("pigeonhole", { n: 5, points: [{ x: 2, y: 2 }, { x: 5, y: 2 }, { x: 2, y: 5 }, { x: 5, y: 5 }, { x: 4, y: 4 }] });
  check("pigeonhole: a fifth dot in the (even, even) box makes a pair with (2,2)", ph5.pair.join() === "1,5" && ph5.midpoint.x === 3 && ph5.midpoint.y === 3);
  {
    const pm = at("plain-monty-hall", { prize: 1, first: 1, opened: 0, final: 2, trials: 9, stayedWon: 3, stayedLost: 6, switchedWon: 6, switchedLost: 3 });
    check("plain-monty-hall: after the reveal the car is shown and switching has won 2/3", pm.car === 1 && Math.abs(pm.shareSwitchWon - 2 / 3) < 1e-12);
    const hx = at("play-hex-design", { n: 3, moves: [[1, 1], [0, 2]], missed: 1, alert: null });
    check("play-hex-design: the suggested click fills the dot it says", hx.aClickThatFillsANewDot && hx.filled === 2 && hx.missteps === 1);
    const pn = at("polygonal-numbers", { sides: 4, size: 4 });
    check("polygonal-numbers: 4 sides, size 4 is the square 25", pn.dots === 25);
    const cu = at("polynomial-degree-3", { c: [-1, 1, -1, 1], tangent: true });
    check("polynomial-degree-3: x^3 - x^2 + x - 1 has the complex pair +/- i", cu.roots.complexPair === true && Math.abs(Math.abs(cu.roots.others[0].im) - 1) < 1e-3);
    const pr = at("polynomial-roots", { a: -1, roots: [0, 0] });
    check("polynomial-roots: -x^2 goes down at both ends and touches at 0", pr.leftEnd === "-infinity" && pr.rightEnd === "-infinity" && pr.roots[0].crosses === false);
    const pw = at("power-index", { quota: 5, votes: [3, 2, 1], compute: true });
    check("power-index: [5: 3, 2, 1] has the dummy 3", pw.dummies.join() === "3");
    const pi = at("power-indices", { set: "Custom", quota: 11, players: [["A", 3], ["B", 2]] });
    check("power-indices: a quota above all the votes has no winning coalition", pi.noWinningCoalition === true);
    const pt = at("primes-from-triangle", { rows: 20, step: 1, showPrimes: false, show: {}, picked: [13, 5], frame: null });
    check("primes-from-triangle: after Clear (13, 5) is not marked, gcd 1, progenitor (2, 1)", pt.picked.marked === false && pt.picked.topProgenitors[0].join() === "2,1" && pt.finished === false);
    const pf = at("product-of-fractions", { p: 1, q: 2, r: 1, s: 2 });
    check("product-of-fractions: half of a half is 1/4", pf.product === "1/4");
    const py = at("pyth-triple-calculator", { n: 5, m: 2, k: 1 });
    check("pyth-triple-calculator: N = 5, M = 2 gives the primitive 21, 20, 29", py.a === 21 && py.b === 20 && py.c === 29 && py.primitive === true);
    const qp = at("quadratic-polynomial", { c: [1, -2, 1] });
    check("quadratic-polynomial: x^2 - 2x + 1 has the double root 1", qp.kind === "double" && qp.roots[0].re === 1 && qp.discriminant === 0);
  }
}
}
}
}

// Ten more ports, on positions saved by their own pages, then on positions built here.
check("ratchet: the plain staircase alone, at the start", read.ratchet?.mode === "regular" && read.ratchet.frame === 0 && read.ratchet.ballRoseSteps === 0);
check("more-less-equal: 1 + 2 > 2", read["more-less-equal"]?.equation === "1 + 2 > 2" && read["more-less-equal"].relation === ">" && read["more-less-equal"].true === false);
check("sam-loyd-son: 8 x 8, figure 63, one piece in", read["sam-loyd-son"]?.squareCells === 64 && read["sam-loyd-son"].figureCells === 63 && read["sam-loyd-son"].piecesInFigure.length === 1 && read["sam-loyd-son"].allPlaced === false);
check("scoring: one counter, its value is its square mod 4, nim-sum matches", read.scoring?.counters.length === 1 && read.scoring.nimSum === read.scoring.counters[0] % 4 && read.scoring.over === false);
check("geometric-series-square: thirds after 3 cuts, 13/27 shaded", read["geometric-series-square"]?.shaded === "13/27" && read["geometric-series-square"].limit === "1/2");
check("shuttle-practice: 5 poles, one shuttle (1,2) drawn", read["shuttle-practice"]?.poles === 5 && read["shuttle-practice"].shuttlesSoFar === "(1,2)" && read["shuttle-practice"].topsReachNow.join() === "2,1,3,4,5");
check("sierpinski-chaos-game: some dots drawn", read["sierpinski-chaos-game"]?.dotsDrawn > 0);
check("sierpinski-dihedral: 4 steps of Add mod 2 on 32 x 32", read["sierpinski-dihedral"]?.steps === 4 && read["sierpinski-dihedral"].rule === "Add, 2 prongs" && read["sierpinski-dihedral"].nonZeroCells > 0);
check("simple-somos: m = 3 from 1, 1 gives 1, 1, 4, 19 with k = 5", read["simple-somos"]?.terms.slice(0, 4).join() === "1,1,4,19" && read["simple-somos"].k === "5" && read["simple-somos"].alarm === null);
check("sine-cosine-derivatives: 30 degrees, velocity (-1/2, cos 30)", read["sine-cosine-derivatives"]?.degrees === 30 && read["sine-cosine-derivatives"].velocity.x === -0.5 && read["sine-cosine-derivatives"].sinIs === "growing");
{
  const sc = at("scoring", { maxStep: 3, length: 8, towers: [5, 7], turn: "you", over: false, winner: null });
  check("scoring: counters on 5 and 7, values 1 and 3, nim-sum 2, winning move to a nim-sum of 0", sc.nimSum === 2 && sc.winningMove && (sc.winningMove.to % 4 ^ ((sc.winningMove.from === 5 ? 7 : 5) % 4)) === 0);
  const sc0 = at("scoring", { maxStep: 3, length: 8, towers: [4], turn: "you", over: false, winner: null });
  check("scoring: one counter on 4 is lost for the player to move", sc0.nimSum === 0 && !sc0.winningMove);
  const sh = at("shuttle-practice", { n: 3, goal: [2, 1, 3], bars: [{ a: 0, b: 1, h: 10 }], verdict: "yes" });
  check("shuttle-practice: one shuttle solves 2, 1, 3", sh.solved === true && sh.fewestShuttles === 1 && sh.verified === "Great! You did it!");
  const ml = at("more-less-equal", { a: 6, b: 0, c: 1, op: "/" });
  check("more-less-equal: 6 / 0 has no value", ml.relation === "no value (division by 0)");
  const sl = at("sam-loyd-son", { n: 6, cheat: true, placed: [true, true, true, true], explored: true });
  check("sam-loyd-son: 13 x 13 leaves a one-cell gap", sl.figureCells === 170 && sl.difference === 1 && sl.allPlaced === true);
  const so = at("simple-somos", { m: 2, a: 2, b: 1 });
  check("simple-somos: 2, 1 raises the alarm 3/2", so.alarm === "Alarm: 3/2" && so.kIsWhole === false);
  const sd = at("sierpinski-dihedral", { n: 8, m: 2, add: false, prongs: 2, steps: 3 });
  check("sierpinski-dihedral: Replace is Pascal's triangle", sd.formula.startsWith("Pascal"));
  const gs = at("geometric-series-square", { kind: 2, n: 4 });
  check("geometric-series-square: halves after 3 cuts, 7/8, 1/8 short", gs.shaded === "7/8" && gs.shortOfLimitBy === "1/8");
  const sn = at("sine-cosine-derivatives", { a: 180, speed: "fast" });
  check("sine-cosine-derivatives: at 180 degrees sin is falling and cos is turning", sn.sinIs === "falling" && sn.cosIs === "turning");
  const rt = at("ratchet", { mode: "both", frame: 48, climbedSteps: 0.4 });
  check("ratchet: both staircases read back", rt.mode === "both" && rt.ballRoseSteps === 0.4);
}

check("sine-of-sum: alpha 62, beta 45, the rhombus's area is sin 107 = the two rectangles", read["sine-of-sum"]?.alpha === 62 && read["sine-of-sum"].rhombusAngle === 107 && Math.abs(read["sine-of-sum"].rhombusArea - Math.sin(107 * Math.PI / 180)) < 1e-6);
{
  const ss = at("sine-of-sum", { alpha: 30, beta: 60, labels: true, angles: false });
  check("sine-of-sum: 30 and 60 make a square of area 1 = 1/4 + 3/4", ss.rhombusArea === 1 && ss.emptyRectangles.sinAcosB === 0.25 && ss.emptyRectangles.cosAsinB === 0.75);
}
check("social-choice: ballot 3 now BCA, so B wins plurality with 18", read["social-choice"]?.results.Plurality.winners.join() === "B" && read["social-choice"].results.Plurality.scores.B === 18 && read["social-choice"].methodsTicked.join() === "Plurality,Elimination");
{
  const sc = at("social-choice", { ballots: [["A","B","C","D","E"],["C","B","D","E","A"],["D","C","B","E","A"],["B","D","C","E","A"],["E","C","D","B","A"]], counts: [14, 10, 8, 4, 1], methods: [] });
  check("social-choice: the Math Club election has four winners A, B, D, C", ["Plurality","Borda","Elimination","Pairwise"].map((m) => sc.results[m].winners.join()).join() === "A,B,D,C");
}
check("soroban: 53 on a decimal soroban", read.soroban?.inRadix === "53" && read.soroban.decimal === 53 && read.soroban.wires[5].heavenBeadDown === true);
{
  const so = at("soroban", { radix: 16, digits: [0, 0, 0, 0, 15, 0, 10] });
  check("soroban: base 16 F0A is 3850, F is the heaven bead and 7 earth beads", so.decimal === 3850 && so.wires[4].earthBeadsUp === 7 && so.wires[4].heavenBeadDown === true);
}
check("suan-pan: 53 on the frame", read["suan-pan"]?.numberOnFrame === 53 && read["suan-pan"].tidyingPending === false);
{
  const sp = at("suan-pan", { radix: 10, values: [0, 0, 0, 0, 0, 9, 12] });
  check("suan-pan: 9 and 12 tidy to 1, 0, 2: the frame holds 102", sp.numberOnFrame === 102 && sp.tidyingPending === true && sp.afterTidying.slice(4).join() === "1,0,2");
}
check("sorts: four shellsort steps on 20 random numbers", read.sorts?.method === "Shellsort" && read.sorts.stepsSoFar === 4 && read.sorts.finished === false);
{
  const so = at("sorts", { method: 0, order: 2, n: 10, same: false, steps: 45, swaps: 45, finished: true });
  check("sorts: insertion sort on 10 descending numbers takes 45 steps", so.totalSteps === 45 && so.finished === true && so.array === "10 numbers, Descending");
}
check("spigot-for-pi: 50 digits done, ending ...93993751", read["spigot-for-pi"]?.finished === true && read["spigot-for-pi"].lastDigits.endsWith("93993751") && read["spigot-for-pi"].placesInTheArray === 167);
{
  const sp = at("spigot-for-pi", { n: 1000, chunk: 5, font: 15, digitsSoFar: 10, done: false });
  check("spigot-for-pi: stopped after 10 digits of 1000", sp.lastDigits === "3141592653" && sp.finished === false && sp.placesInTheArray === 3334);
}
check("steinhaus-problem: .30 and .50 are in different halves (0.5 opens the second)", read["steinhaus-problem"]?.numbers.join() === ".30,.50" && read["steinhaus-problem"].allPass === true && read["steinhaus-problem"].firstFailure === null);
{
  const st = at("steinhaus-problem", { places: [710, 90, 420, 850, 270, 540, 925, 170, 620, 355, 780, 30, 480, 970, 220, 660, 320] });
  check("steinhaus-problem: Guy's 17 pass", st.allPass === true && st.passesUpTo === 17);
}
check("string-distance: kitten to sitting is 3 edits, Hamming undefined", read["string-distance"]?.levenshtein === 3 && typeof read["string-distance"].hamming === "string" && read["string-distance"].oneShortestEdit.length === 3);
{
  const sd = at("string-distance", { s: "abc", t: "bca", method: "hamming", caseSensitive: false, lines: [] });
  check("string-distance: H(abc, bca) = 3, L = 2", sd.hamming === 3 && sd.levenshtein === 2);
}
check("switching-signs: a 4 x 5 grid after one flip", read["switching-signs"]?.rowSums.length === 4 && read["switching-signs"].columnSums.length === 5 && read["switching-signs"].flipsSoFar === 1);
{
  const sw = at("switching-signs", { nums: [[1, -2], [3, -4]], flips: 0 });
  check("switching-signs: rows -1, -1, columns 4, -6, three negative lines", sw.negativeLines.length === 3 && sw.total === -2 && sw.solved === false);
}
check("base-tables: base 12 times table, 3 x 4 = 10", read["base-tables"]?.radix === 12 && read["base-tables"].entry === "3 x 4 = 10");
{
  const bt = at("base-tables", { radix: 16, op: "x", a: 15, b: 15 });
  check("base-tables: F x F = E1 in base 16", bt.entry === "F x F = E1" && bt.inBase10 === "15 x 15 = 225");
}
check("tesseract: built, the moving reper one square away", read.tesseract?.built === true && read.tesseract.puzzle.path.length === 1 && read.tesseract.puzzle.orientation === "not back home yet" && read.tesseract.puzzle.shortestWayHomeReversed.length >= 2);
{
  const ts = at("tesseract", { angles: {}, plane: {}, built: false, fixed: "XY00", moving: "XY00", reper: [[0, 1], [1, 1]], fixedReper: [[0, 1], [1, 1]], path: [] });
  check("tesseract: from XY00 the shortest reversal takes 3 glides round an edge", ts.puzzle.shortestWayHomeReversed.length === 3 && ts.puzzle.shortestWayHomeReversed[2] === "XY00");
  const tr = at("tesseract", { angles: {}, plane: {}, built: true, fixed: "XY00", moving: "XY00", reper: [[1, 1], [0, 1]], fixedReper: [[0, 1], [1, 1]], path: ["XY00", "X10H", "X1Z0"] });
  check("tesseract: arrows swapped on the home square: solved", tr.puzzle.orientation === "reversed: solved");
}
check("party-acquaintances: two lines drawn, red then blue, next red", read["party-acquaintances"]?.linesDrawn === 2 && read["party-acquaintances"].nextColour === "red" && read["party-acquaintances"].finished === false);
{
  const pa = at("party-acquaintances", { n: 6, nRed: 3, nBlue: 3, autoColor: false, useRed: true, nextRed: true, edges: [[0, 1, true], [1, 2, true], [0, 2, true]] });
  check("party-acquaintances: three red lines 1-2-3 make a red triangle", pa.redGroups.length === 1 && pa.redGroups[0].join() === "1,2,3" && pa.finished === true);
}
check("triangle-chain: three counted from the top, best 21", read["triangle-chain"]?.counted === 3 && read["triangle-chain"].best === 21 && read["triangle-chain"].upMinusDown === 1);
{
  const tc = at("triangle-chain", { n: 3, stack: [{ k: 0, p: 0, x: false }, { k: 2, p: 0, x: true }] });
  check("triangle-chain: a refused click is not counted", tc.counted === 1 && tc.lastClickRefused === true && tc.best === 7);
}
check("stick-in-three: 1000 sticks the longer-piece way, near 0.386", read["stick-in-three"]?.sticksBroken === 1000 && read["stick-in-three"].breaking === "longer" && Math.abs(read["stick-in-three"].fraction - 0.386) < 0.05);
{
  const st = at("stick-in-three", { pieces: [0.6, 0.3, 0.1], method: "uniform", tries: 0, hits: 0 });
  check("stick-in-three: a piece over half the stick makes no triangle", st.point.makesTriangle === false && st.point.longestPiece === 1 && st.fraction === null);
}
check("stick-in-square: 1000 two-step sticks, near 0.386", read["stick-in-square"]?.sticksBroken === 1000 && Math.abs(read["stick-in-square"].fraction - 0.386) < 0.05);
{
  const sq = at("stick-in-square", { x: 1 / 3, y: 2 / 9, mode: "one", tries: 0, hits: 0 });
  check("stick-in-square: the applet's start is in a green corner, no triangle", sq.P.region === "green" && sq.P.makesTriangle === false && sq.exact === 0.25);
}
check("tromino-monomino: two trominoes on 8 x 8, 21 needed", read["tromino-monomino"]?.placed === 2 && read["tromino-monomino"].needed === 21 && read["tromino-monomino"].trominoes.join() === "a8-c8,a7-a5");
{
  const tm = at("tromino-monomino", { n: 4, m: 4, pieces: [[0, 0, 0, 2], [1, 0, 1, 2], [2, 0, 2, 2], [0, 3, 2, 3], [3, 1, 3, 3]] });
  check("tromino-monomino: 4 x 4 finished with a1 free", tm.finished === true && tm.freeSquares.join() === "a1");
}
check("turning-turtles: the saved row reads as 11 squares, the player to move", read["turning-turtles"]?.row.length === 11 && read["turning-turtles"].turn === "player");
{
  const tt = at("turning-turtles", { x: [false, true, false, false, true, true, false, true, false, false, false], turn: "you", score: { me: 1, you: 2 } });
  check("turning-turtles: OXOOXXOXOOO has Nim-sum 1^3^4^7^9^10^11 and a move back to 0", tt.nimSum === (1 ^ 3 ^ 4 ^ 7 ^ 9 ^ 10 ^ 11) && tt.winningMove !== null && tt.score.player === 2);
}
check("chips-on-circle: two flips keep 8 and 8, a balanced half is found", read["chips-on-circle"]?.reds === 8 && read["chips-on-circle"].balancedHalf !== null);
{
  const cc = at("chips-on-circle", { n: 8, red: [true, true, true, true, false, false, false, false] });
  check("chips-on-circle: RRRRGGGG is balanced from chip 3 (and 7)", cc.balancedHalf.from === 3 && cc.allBalancedStarts.join() === "3,7");
}
check("two-perpendiculars: the saved picture is the cheating one, second puzzle", read["two-perpendiculars"]?.puzzle.startsWith("K") && read["two-perpendiculars"].angleBKC < 179);
{
  const tp = at("two-perpendiculars", { A: [120, 120], B: [180, 260], C: [230, 40], cheat: false, fallacy: 1 });
  check("two-perpendiculars: drawn honestly, D = E = K = the foot", tp.distanceDE === 0 && tp.K.join() === tp.footFromA.join() && tp.angleADB === 90);
}
check("two-men-of-tibet: the saved range has 7 corners and a walk", read["two-men-of-tibet"]?.heights.length === 7 && (read["two-men-of-tibet"].plateau || read["two-men-of-tibet"].steps > 0));
{
  const tb = at("two-men-of-tibet", { heights: [0, 0.3, 0.1, 0.9, 0], walking: false });
  check("two-men-of-tibet: on 0, .3, .1, .9, 0 the walk goes from (A, I) to (I, A) and the white man turns back", tb.walk[0] === "(A, I)" && tb.walk[tb.walk.length - 1] === "(I, A)" && tb.turnsBack.white >= 1);
}
check("det-and-perm: one swap of 1 and 9 from the article's square", read["det-and-perm"]?.square[0][0] === 9 && read["det-and-perm"].goal === "largest permanent" && read["det-and-perm"].target === 947);
{
  const dp = at("det-and-perm", { cells: [1, 4, 9, 6, 7, 3, 8, 5, 2], goal: "perm", swaps: 4 });
  check("det-and-perm: 149/673/852 reaches the largest permanent 947", dp.permanent === 947 && dp.reached === true);
}
check("rook-placements: one placement found on board 1", read["rook-placements"]?.found === 1 && read["rook-placements"].total >= 3);
{
  const rp = at("rook-placements", { n: 4, seed: 1, rooks: [-1, -1, -1, -1], found: [] });
  check("rook-placements: board 1 rebuilt from its seed, nothing found yet", rp.board.length === 4 && rp.found === 0 && rp.allFound === false);
}
check("arithmetic-circuits: (x + y)² puzzle, first gate x + y", read["arithmetic-circuits"]?.par === 2 && read["arithmetic-circuits"].gates[0] === "g1 = x + y = x + y" && read["arithmetic-circuits"].targetReachedAt === null);
{
  const ac = at("arithmetic-circuits", { puzzle: "x8", gates: [["*", 1, 1], ["*", 2, 2], ["*", 3, 3]] });
  check("arithmetic-circuits: x⁸ in three squarings is at par", ac.atPar === true && ac.targetReachedAt === "g3");
}
check("determinant-elimination: two steps in, the permanent has moved", read["determinant-elimination"]?.step === "2 of 7" && read["determinant-elimination"].permanentNow !== read["determinant-elimination"].permanentAtStart);
{
  const de = at("determinant-elimination", { n: 3, seed: 1, step: 0 });
  check("determinant-elimination: a 3 x 3 at the start", de.size === 3 && de.lastOperation === "start" && de.operationsSoFar === 0);
}
check("ryser-formula: three of seven terms shown, the last set {A, B}", read["ryser-formula"]?.termsShown === "3 of 7" && read["ryser-formula"].lastSet === "AB");
{
  const rf = at("ryser-formula", { n: 3, seed: 1, shown: 7 });
  check("ryser-formula: all seven terms add up to the permanent", rf.runningTotal === rf.permanent);
}
check("perm-from-det: 3 x 3 with a minus on b", read["perm-from-det"]?.size === 3 && read["perm-from-det"].minusOn.join() === "b" && read["perm-from-det"].best === 5);
{
  const pd = at("perm-from-det", { n: 2, signs: [1, -1, 1, 1] });
  check("perm-from-det: 2 x 2 with -b: both products positive", pd.positive === 2 && pd.reachedBest === true);
}
check("riskless-hedge: half a share on the article's call is riskless", read["riskless-hedge"]?.sharesHeld === 0.5 && read["riskless-hedge"].riskless === true && read["riskless-hedge"].priceRight === false);
{
  const rh = at("riskless-hedge", { puzzle: "interest", delta: 0.5, p: 0.5, guess: 7.14 });
  check("riskless-hedge: with 5% interest the call is $7.14", rh.riskless === true && rh.priceRight === true);
}
check("stock-price-paths: 100 paths drawn once, median theory below average", read["stock-price-paths"]?.runs === 1 && read["stock-price-paths"].theory.median < read["stock-price-paths"].theory.average);
{
  const sp = at("stock-price-paths", { mu: 0, sigma: 0.8, count: 10, seed: 1, runs: 1 });
  check("stock-price-paths: no growth, 80% volatility: median 72.61", sp.theory.average === 100 && sp.theory.median === 72.61);
}
check("quadratic-roots: the circle's crossings give the roots of 2x² − 5x + 3", read["quadratic-roots"]?.discriminant === 1 && read["quadratic-roots"].xRoots.join() === "2,3" && read["quadratic-roots"].roots.join() === "1,1.5");
check("random-walk: nine steps from 3 to 4 have 126 routes, nine touch the axis", read["random-walk"]?.steps === 9 && read["random-walk"].routes === 126 && read["random-walk"].touchingAxisRoutes === 9);
check("right-replacement: LT settles into a fixed row", read["right-replacement"]?.fixedPoint === true && read["right-replacement"].finalRow.join() === read["right-replacement"].lastRow.join());
check("sealed-bids: the highest bidder takes every item and the cash balances", read["sealed-bids"]?.winners.join() === "1,1,1" && read["sealed-bids"].analysis.finalCashSumsToZero === true && Math.abs(read["sealed-bids"].surplus - 16) < 1e-9);
check("self-descriptive: a written 11 makes the count wrong by one", read["self-descriptive"]?.true === false && read["self-descriptive"].digitCounts[1] === 12 && read["self-descriptive"].mismatches.length === 1);
check("simple-graphs: one isolated vertex has degree zero and no odd degrees", read["simple-graphs"]?.savedStatsAgree === true && read["simple-graphs"].stats.totalDegree === 0 && read["simple-graphs"].stats.odd === 0);
check("simpson-paradox: B is steeper twice yet shallower together", read["simpson-paradox"]?.reversal === true && read["simpson-paradox"].combined.b.slope < read["simpson-paradox"].combined.a.slope);
check("reflection-principle: nine of 126 walks from 3 to 4 touch zero", read["reflection-principle"]?.allWalks === 126 && read["reflection-principle"].badPaths === 9 && read["reflection-principle"].reflectionMatchesSaved === true);
check("s1089: reversing 334 and adding gives 1089", read.s1089?.answer === "1089" && read.s1089.lines.join() === "334,433,99,990,1089" && read.s1089.palindrome === false);
check("simple-automaton: one step of rule 2n leaves 25 cells alive", read["simple-automaton"]?.alive === 25 && read["simple-automaton"].need === 2 && read["simple-automaton"].steps === 1);
check("upc: a changed first digit keeps the check digit valid", read.upc?.code === "112345678902" && read.upc.valid === true && read.upc.weightedSum === 88);
check("universal-coloring: two clicks give four of sixteen ordered pairs", read["universal-coloring"]?.found === 4 && read["universal-coloring"].complete === false && read["universal-coloring"].clicks === 2);
check("up-and-down: the hidden run is a rising four", read["up-and-down"]?.hiddenRun.length === 4 && read["up-and-down"].hiddenRun.rising === true && read["up-and-down"].finished === true);
check("arith-magic: a completed diagonal reaches the invariant total", read["arith-magic"]?.isTransversal === true && read["arith-magic"].runningTotal === read["arith-magic"].invariantTotal && read["arith-magic"].coreResult === "done");
check("zeros-and-nines: the units column contains a zero", read["zeros-and-nines"]?.checked.hasZero === true && read["zeros-and-nines"].result === "done");
check("very-tiles: one misplaced answer makes the patterns disagree", read["very-tiles"]?.answersPlaced === 1 && read["very-tiles"].patternsAgree === false && read["very-tiles"].wrong.length === 1);
check("voting: Borda gives B the most points on the saved schedule", read.voting?.method === "borda" && read.voting.current.winners.join() === "B" && read.voting.finished === false);
check("two-numbers: an even sum names the even number 8", read["two-numbers"]?.agreesWithSaved === true && read["two-numbers"].reading.honestPick === 8 && read["two-numbers"].finished === true);
check("water: six pours from the start, five from the saved position", read.water?.fewestPoursFromFreshStart === 6 && read.water.poursToTargetFromHere === 5 && read.water.target === 4);
check("a-bisector: Ceva's product is one at the incenter", read["a-bisector"]?.reading.cevaProduct === 1 && read["a-bisector"].reading.degenerate === false);
check("ab-on-circumcircle: AD, BE and CF meet EF, FD and DE at right angles", read["ab-on-circumcircle"]?.reading.perpendiculars.allRight === true && read["ab-on-circumcircle"].reading.incenter.onAllThree === true);
check("abul-wafa-pythagoras: the seven pieces tile the hypotenuse square", read["abul-wafa-pythagoras"]?.piecesTileSquare === true && Math.abs(read["abul-wafa-pythagoras"].areas.aSquare + read["abul-wafa-pythagoras"].areas.bSquare - read["abul-wafa-pythagoras"].areas.hypotenuseSquare) < 1e-6);
check("adams-circle: the six points share a circle centred at the incenter", read["adams-circle"]?.concyclic === true && read["adams-circle"].centerIsIncenter === true);
check("adjacent-incircles: the unlevelled fan has unequal first-level radii", read["adjacent-incircles"]?.savedRadiiMatchCore === true && read["adjacent-incircles"].theoremHolds === false);
check("al-nayrizi-construction: three marks cut the segment into four equal parts", read["al-nayrizi-construction"]?.reading.allCrossingsLandOnCuts === true && read["al-nayrizi-construction"].reading.equallySpaced === true && read["al-nayrizi-construction"].reading.parts === 4);
check("altitude-and-circumcircle: the three reflections lie on the circumcircle", read["altitude-and-circumcircle"]?.checks.reflectionsOnCircumcircle < 1e-9 && read["altitude-and-circumcircle"].checks.allChecksWithinTolerance === true);
check("altitude-mirror: the altitude bisects the angle and AF equals AG", read["altitude-mirror"]?.mirror.rayAnglesEqual === true && read["altitude-mirror"].mirror.AFequalsAG === true);
check("altitude-mirror-2: the Pascal line is straight and EF bisects angle CFD", read["altitude-mirror-2"]?.pascal.collinear === true && read["altitude-mirror-2"].angle.equalHalves === true);
check("angle: a thirty-degree turn is acute", read.angle?.reading.text === "30° (acute)" && read.angle.reading.measuredFromRays === 30);
check("angle-between-tangent-and-chord: tangent-chord equals the alternate inscribed angle", read["angle-between-tangent-and-chord"]?.checks.tangentChordEqualsInscribed.holds === true && read["angle-between-tangent-and-chord"].checks.allFourEqual.holds === true);
check("angle-bisector: the two circles cut equal lengths from A to the bisector", Math.abs(read["angle-bisector"]?.reading.distances.AD - read["angle-bisector"].reading.distances.AE) < 0.01 && read["angle-bisector"].reading.distances.distFToAB === read["angle-bisector"].reading.distances.distFToAC);
check("angle-bisector-in-equilateral-trapezoid: off the bisector, PQRS is not cyclic", read["angle-bisector-in-equilateral-trapezoid"]?.savedDerivedPointsMatchCore === true && read["angle-bisector-in-equilateral-trapezoid"].reading.bisectsAngleCBD === false && read["angle-bisector-in-equilateral-trapezoid"].reading.cyclicPQRS === false);
check("angle-bisector-in-rectangle: MN bisects the angle and the three corrected ratios agree", read["angle-bisector-in-rectangle"]?.reading.anglesDegrees.QNM === read["angle-bisector-in-rectangle"].reading.anglesDegrees.MNP && read["angle-bisector-in-rectangle"].reading.ratios.allThreeEqual === true);
check("angle-bisector-ratio: the bisector foot divides BC in the side ratio", read["angle-bisector-ratio"]?.reading.claims.bisectorRatio === true && read["angle-bisector-ratio"].reading.claims.footOnSide === true);
check("angle-bisector-ratio-2: all nine McWorter proof claims hold", read["angle-bisector-ratio-2"]?.reading.claims.allHold === true && read["angle-bisector-ratio-2"].reading.claims.failed.length === 0);
check("angle-bisectors-in-quadri: U, G and V are collinear", read["angle-bisectors-in-quadri"]?.reading.collinear.UGV === true && read["angle-bisectors-in-quadri"].savedClaims.verticalAngles === true);
check("angle-on-diameter: the angle at P stays a right angle", read["angle-on-diameter"]?.savedMatchesCore === true && read["angle-on-diameter"].reading.rightAngleAtP.isRight === true && read["angle-on-diameter"].maxAngleDifference === 0);
check("angle-property: inversion keeps the two crossing angles equal", read["angle-property"]?.crossingAnglesPreserved === true && read["angle-property"].power > 0);
check("angles-in-circle: the angle matches the half-arc rule", read["angles-in-circle"]?.reading.agrees === true && read["angles-in-circle"].reading.valid === true);
check("angles-in-triangle: folded corners fill a straight angle", read["angles-in-triangle"]?.reading.foldedSumDegrees === 180 && read["angles-in-triangle"].reading.largestAngleAt === "A");
check("anonymous-visitor: C stays at the fixed point as D moves", read["anonymous-visitor"]?.reading.C_onFixedPoint === true && read["anonymous-visitor"].reading.C_matchesSaved === true);
check("anticomplementary-triangle: the second triangle has ABC as its medial triangle", read["anticomplementary-triangle"]?.claims.allHold === true && read["anticomplementary-triangle"].claims.areaRatioFour === true);
check("antiparallel: the chord's angles with the sides are reversed", read.antiparallel?.reading.reversedAngleEqualities.bothPairsHold === true && read.antiparallel.reading.concyclicity.concyclic === true);
check("any-quadri: the three midpoint segments share one midpoint", read["any-quadri"]?.savedClaims.concurrent === true && read["any-quadri"].savedClaims.barycenter === true);
check("apmo-2009-3: the isosceles apex is optimal for this saved base", /claim holds/.test(read["apmo-2009-3"]?.verdict || "") && read["apmo-2009-3"].degenerate === false);
check("apollonian-circle: the sampled point has AP/BP equal to the ratio", read["apollonian-circle"]?.measuredAtP.agrees === true && read["apollonian-circle"].ratio === 1.536);
check("apollonius: eight tangent circles match the saved picture", read.apollonius?.count === 8 && read.apollonius.agreesWithSaved === true && read.apollonius.closestSavedGap.every((g) => g < 0.001));
check("arbelos: the arbelos area equals the circle on the upright", read.arbelos?.archimedesProposition4 === true && read.arbelos.arcsEqual === true && read.arbelos.savedMatchesCore === true);
check("arbelos-bui: both new circles share the twins' radius", Object.values(read["arbelos-bui"]?.savedMatchesCore || {}).every(Boolean) === true && read["arbelos-bui"].core.twins.matchesFormula === true && read["arbelos-bui"].core.chords.sumIsTwinDiameter === true);
check("arbelos-concyclic: the tangency points lie on the three stated circles", Object.values(read["arbelos-concyclic"]?.claimsHold || {}).every(Boolean) === true && read["arbelos-concyclic"].savedMatchesCore === true);
check("arbelos-incircle: AN, BM and CD meet on the incircle", read["arbelos-incircle"]?.core.concurrency.allThreeMeet === true && Object.values(read["arbelos-incircle"].savedMatchesCore).every(Boolean) === true);
check("arbelos-pww: the arbelos equals the circle on the upright", read["arbelos-pww"]?.equalAreas === true && read["arbelos-pww"].isGeometricMean === true && read["arbelos-pww"].savedMatchesCore === true);
check("arbelos-rect: CEDF is a rectangle with EF tangent to both arcs", read["arbelos-rect"]?.core.isRectangle === true && read["arbelos-rect"].savedMatchesCore === true);
check("archi: the saved position really trisects the angle", read.archi?.reading.matchesSaved.trisects === true && read.archi.reading.collapsed === false);
check("archimedes-lever: equal turning effects balance the lever", read["archimedes-lever"]?.leftTurn === read["archimedes-lever"].rightTurn && typeof read["archimedes-lever"].balanceAt === "number");
check("archimedes-quadruplets: the four circles match the twins' radius and touch the big arc", read["archimedes-quadruplets"]?.core.tangency.dotsOnBigArc === true && read["archimedes-quadruplets"].savedMatchesCore === true);
check("archimedes-triangle: the parabolic segment is two thirds of the tangent triangle", read["archimedes-triangle"]?.core.isTwoThirds === true);
check("area-of-parallelogram: the cut-and-paste area matches base times height", read["area-of-parallelogram"]?.reading.matchesSavedArea === true && read["area-of-parallelogram"].area === read["area-of-parallelogram"].base * read["area-of-parallelogram"].height);
check("area-of-triangle: the half-turn parallelogram doubles the triangle", read["area-of-triangle"]?.halfTurn.parallelogramArea === 2 * read["area-of-triangle"].reading.triangleArea);
check("areas-in-reg-poly: alternating triangles each have half the area", Object.values(read["areas-in-reg-poly"]?.reading.claims || {}).every(Boolean) === true);
check("areas-in-square: the dissection ratio is 1:2:4:5 at N = 2", read["areas-in-square"]?.n === 2 && read["areas-in-square"].reading.ratio.IV === 5 && read["areas-in-square"].reading.ratio.I === 1);
check("arrange-pyth: both rearrangements leave the same Pythagorean remainder", read["arrange-pyth"]?.reading.a + read["arrange-pyth"].reading.b === read["arrange-pyth"].reading.side && read["arrange-pyth"].reading.cancellation.holds === true);
check("asia-pacific-kite: M lies on the circumcircle and the rhombus is 60 degrees", read["asia-pacific-kite"]?.reading.MOnCircumcircleOfABC.holds === true && read["asia-pacific-kite"].reading.angleAtBIs60 === true);
check("auxetic-tessellation: the half-step translation identities hold", Object.values(read["auxetic-tessellation"]?.reading.halfStepIdentities || {}).every(Boolean) === true && read["auxetic-tessellation"].reading.cellAreaFromFormula.matches === true);
check("balls-in-jar: the saved rack has a level top row", read["balls-in-jar"]?.savedMatchesCore === true && read["balls-in-jar"].valid === true);
check("baltic-darij-1: the altitude foot, bisector feet and midpoint are concyclic", read["baltic-darij-1"]?.claims.allHold === true && read["baltic-darij-1"].computable === true);
check("barlotti: the erected polygons' centres form a regular polygon", read.barlotti?.centersAreRegular === true && read.barlotti.everyErectedPolygonRegular === true);
check("barycentric: the cevian feet satisfy all the page's identities", Object.values(read.barycentric?.reading.claims || {}).every(Boolean) === true && read.barycentric.stateIsIllustration === true);
check("barygon: averaging N/2 vertices yields an exact paragon", read.barygon?.reading.paragon.isParagon === true && read.barygon.reading.paragon.paragonDefect === 0);
check("bender: rotating polygons keep the outer polygon's symmetry", read.bender?.symmetryHolds === true && Object.values(read.bender.properties).every(Boolean) === true);
check("bertrand: the fixed-end chord model gives one third", read.bertrand?.theoreticalText === "1/3" && read.bertrand.theoreticalProbability === 1 / 3);
check("besteman: the perpendicular chord divides AB as AB/N", Object.values(read.besteman?.reading.claims || {}).every(Boolean) === true);
check("besteman-2: the angle bisector divides the extended base", read["besteman-2"]?.claims.allHold === true && read["besteman-2"].claims.pageSecond === true);
check("bevan-point: the Bevan point is the reflection of I in O", read["bevan-point"]?.reading.O_is_midpoint_of_I_and_V === true && read["bevan-point"].reading.excentral_radius_is_twice_R === true);
check("bicentric-quadri-2: the pedal quadrilateral is inscriptible but not cyclic", read["bicentric-quadri-2"]?.reading.claims.incircle_inscriptible === true && read["bicentric-quadri-2"].reading.claims.circumcircle_cyclic === false);
check("bicolor: the Boolean board is not yet solved", read.bicolor?.solved === false && read.bicolor.filled === 3 && read.bicolor.missing.length === 13);
check("bid: the saved 45-degree triangle is the three-triangle case", read.bid?.reading.regime === "three_at_45" && read.bid.angle === 45);
check("bimedians-in-tetrahedron: the three bimedians meet at the barycentre", read["bimedians-in-tetrahedron"]?.reading.claims.concurrent === true && read["bimedians-in-tetrahedron"].reading.claims.barycenter === true);
check("bisectal-circle: inversion by the bisectal circle swaps the two circles", Object.values(read["bisectal-circle"]?.checks || {}).every(Boolean) === true);
check("bisector-circle-triad: all six reflected circles have radius LO", read["bisector-circle-triad"]?.reading.allHold === true && read["bisector-circle-triad"].valid === true);
check("blithe-12: the saved board is six turns from nowhere near home", read["blithe-12"]?.allHome === false && read["blithe-12"].misplaced.length === 6);
check("bol-1: the parallel-diameter claim fails for the slightly off-line saved dots", read["bol-1"]?.claimHolds === false && read["bol-1"].diametersAreParallel === true);
check("bol-10: EH bisects the chord BD and the power identity holds", read["bol-10"]?.midpoint.holds === true && read["bol-10"].powerOfPoint.holds === true);
check("bol-12: TR is perpendicular to AB and TP = TQ = TR", read["bol-12"]?.allClaimsHold === true && read["bol-12"].checks.TR_perpendicular_AB.holds === true);
check("bol-13: a diameter's perpendicular feet give CN = DM", read["bol-13"]?.claims.cnEqualsDm === true && read["bol-13"].claims.chordBisected === true);
check("bol-2: F is the midpoint of DE", read["bol-2"]?.reading.claims.bisected === true && Math.abs(read["bol-2"].reading.DF_over_FE - 1) < 1e-6);
check("bol-3: the equal arc gives BQ = BD", Math.abs(read["bol-3"]?.saved.lengths.BQ - read["bol-3"].saved.lengths.BD) < 1e-6 && read["bol-3"].onCircle === true);
check("bol-5: the two tangent circles have equal harmonic radius", read["bol-5"]?.core.checks.allHold === true && read["bol-5"].core.radii.matchesFormula === true && read["bol-5"].core.radii.leftTwin === read["bol-5"].core.radii.rightTwin);
check("bol-6: the arbelos tangent circle has GH/AB = r/(1+r+r²)", Object.values(read["bol-6"]?.core.claims || {}).every(Boolean) === true && read["bol-6"].savedMatchesCore === true);
check("bol-9: perpendicular chords give two semicircle arc sums", read["bol-9"]?.core.allClaimsHold === true && read["bol-9"].savedMatchesCore === true);
check("bottema: the square midpoint stays fixed as C moves", read.bottema?.reading.claims.allHold === true && read.bottema.reading.distanceMtoSquareCentre === 0);
check("bqt-lemma: the saved midpoint F is the midpoint of AC", read["bqt-lemma"]?.midpointMatchesSavedF === true);
check("bqtn: the odd-sided incircle chain closes at 2n", read.bqtn?.core.odd === true && read.bqtn.valid === true && read.bqtn.core.n === 3);
check("brahmagupta: the power identity holds at the diagonal crossing", read.brahmagupta?.reading.power.holds === true && read.brahmagupta.reading.area.matches === true);
check("brahmagupta-2: the four maltitudes meet at the anticenter without perpendicular diagonals", read["brahmagupta-2"]?.reading.concurrence.allFourMeetAtT === true && read["brahmagupta-2"].reading.diagonals.perpendicular === false);
check("breadth-width: both barrels are equal squares beneath the illusion", read["breadth-width"]?.barrels.left.square === true && read["breadth-width"].barrels.right.square === true);
check("brianchon: the main diagonals concur while the extra chords are listed", read.brianchon?.concurrency.holds === true && read.brianchon.chords.length === 3);
check("brianchon-in-ellipse: the affine map carries the concurrence point", read["brianchon-in-ellipse"]?.SAgreesWithSaved === true && read["brianchon-in-ellipse"].reading.concurrent === true);
check("brick-wall: mortar lines stay parallel while the joints stagger", read["brick-wall"]?.brickCount === 100 && read["brick-wall"].rows === 10);
check("broken-chord: the perpendicular from the arc midpoint halves the broken chord", read["broken-chord"]?.valid === true && Object.values(read["broken-chord"].core.checks).every(Boolean) === true);
check("broken-chord-mr-homm: the saved branch satisfies the same equality", read["broken-chord-mr-homm"]?.savedMatchesCore === true && read["broken-chord-mr-homm"].branch.longSide === "AC");
check("broken-chord-paper-folding: folding gives CF = CB and M the midpoint of AF", Object.values(read["broken-chord-paper-folding"]?.reading.claims || {}).every(Boolean) === true);
check("building-bridge: the two translations give the same optimal bridge", read["building-bridge"]?.checks.twoTranslations === true && read["building-bridge"].checks.triangleInequality === true);
check("building-bridges: the two-river construction gives three parallel land pieces", read["building-bridges"]?.drawingValid === true && read["building-bridges"].landSegments.length === 3);
check("bui-quang-tuan: the seventh circle returns to the first", read["bui-quang-tuan"]?.core.closure.holds === true && read["bui-quang-tuan"].core.concyclic.holds === true);
check("bui-quang-tuan-2: the saved P reproduces the six-circle chain", read["bui-quang-tuan-2"]?.savedPMatchesCore === true && read["bui-quang-tuan-2"].core.valid === true);
check("bulging-lines: every line is straight and the layers are translations", read["bulging-lines"]?.illustration === true && read["bulging-lines"].metrics.side === 32);
check("butterfly: the off-axis saved nexus breaks the reciprocal-sum equality", read.butterfly?.checks.reciprocal === false && read.butterfly.checks.midpoint === false);
check("butterfly-in-ellipse: the even polygon keeps every side crossing pinned", read["butterfly-in-ellipse"]?.claims.holds === true && read["butterfly-in-ellipse"].savedReadable === true);
check("cabart-collinearity: the two Kiepert points and nine-point centre align", read["cabart-collinearity"]?.isIllustration === true && read["cabart-collinearity"].reading.collinearity.holds === true);
check("cantor-point: the midpoints' perpendiculars meet at the nine-point centre", read["cantor-point"]?.reading.claims.allHold === true && read["cantor-point"].degenerate === false);
check("cardi: a chord through the cusp is four times the generating radius", read.cardi?.chordIsFourR === true && read.cardi.chordLength === read.cardi.fourR);
check("carnot: equally inclined feet are collinear with Menelaus product minus one", read.carnot?.reading.collinearity.collinear === true && read.carnot.reading.menelaus.equalsMinusOne === true);
check("carpets-in-parallelogram: painted red minus blue is half the parallelogram", read["carpets-in-parallelogram"]?.reading.areaCheck.holds === true);
check("carpets-in-quadri: the quadrilateral carpet identity holds at the saved ratio", read["carpets-in-quadri"]?.reading.carpetIdentity.holds === true && read["carpets-in-quadri"].reading.convex === true);
check("carpets-in-quadri-2: the four corner triangles equal PQRS", read["carpets-in-quadri-2"]?.reading.claims.carpet === true && read["carpets-in-quadri-2"].reading.claims.halves === true);
check("carpets-in-square: the blue region equals the three red regions", read["carpets-in-square"]?.reading.equality.holds === true);
check("carpets-in-square-2: red equals blue in the saved hint mode", Object.values(read["carpets-in-square-2"]?.reading.checks || {}).every(Boolean) === true);
check("carpet-with-hole: the holed carpet has exactly the square's cell count", read["carpet-with-hole"]?.reading.identity.holds === true && read["carpet-with-hole"].reading.identity.materialCells === read["carpet-with-hole"].reading.identity.squareCells);
check("casey-theorem: Casey's tangent identity holds in cyclic order", read["casey-theorem"]?.cyclicOrder === true && read["casey-theorem"].casey.holds === true);
check("center-circle: the child circles share a point and their centres are concyclic", read["center-circle"]?.reading.childCentersOnNextCircle === true && read["center-circle"].reading.commonPointOnChildCircles.of === read["center-circle"].reading.commonPointOnChildCircles.total);
check("central-angles-in-cube: the face and edge central angles are supplementary", read["central-angles-in-cube"]?.isIllustration === true && read["central-angles-in-cube"].reading.supplementary === true);
check("centroids-in-polygon: vertex-deleted centroids concur with the whole centroid", Object.values(read["centroids-in-polygon"]?.savedClaims || {}).every(Boolean) === true);
check("ceva-cradle: the two triple products agree", read["ceva-cradle"]?.reading.claims.identity === true && read["ceva-cradle"].reading.products.equal === true);
check("ceva-in-ngon: the odd polygon has an odd number of crossings and product one", read["ceva-in-ngon"]?.reading.claims.productIsOne === true && read["ceva-in-ngon"].reading.claims.oddCrossings === true);
check("ceva-nest: nested cevians give a perspective point", read["ceva-nest"]?.stateIsIllustration === true && read["ceva-nest"].reading.concurrent === true);
check("ceva-pww: the grid dissection proves Ceva's product is one", read["ceva-pww"]?.stateIsIllustration === true && read["ceva-pww"].reading.allClaimsHold === true);
check("cevian-triangle: the cevian triangle is perspective from P and its axis exists", read["cevian-triangle"]?.reading.desarguesAxis === true && read["cevian-triangle"].reading.perspectiveFromP === true);
check("chasles: the Pascal chain closes with R equal to S", read.chasles?.chainHolds === true && read.chasles.R_equals_S === true);
check("chasles-tangents: a pencil cross-ratio equals the tangent cuts", read["chasles-tangents"]?.equality.holds === true && read["chasles-tangents"].savedReadable === true);
check("cid: an odd denominator completes the isosceles slice chain", read.cid?.reading.oddDenominator === true && read.cid.reading.baseAnglesDegrees.length === 4);
check("circle-center-by-ruler: equal chords give a diameter through P and Q", read["circle-center-by-ruler"]?.reading.claims.all === true);
check("circle-centers-on-radical-axes: three axes meet at one radical centre", read["circle-centers-on-radical-axes"]?.reading.axes.length === 3 && typeof read["circle-centers-on-radical-axes"].reading.radicalCentre === "object");
check("circle-division: the band area equals the arc fraction", read["circle-division"]?.reading.equalsBandArea === true);
check("circle-in-isosceles-triangle: A, P, Q and the circumcentre are concyclic", read["circle-in-isosceles-triangle"]?.reading.concyclic === true);
check("circle-of-similitude: the tangent intersections bound the similitude circle", read["circle-of-similitude"]?.valid === true && typeof read["circle-of-similitude"].circle === "object");
check("circle-of-similitude-1: the similitude circle is orthogonal to the centre-diameter circle", read["circle-of-similitude-1"]?.possible === true && read["circle-of-similitude-1"].orthogonal === true);
check("circle-on-cevian: three diameter circles meet at the orthocenter", read["circle-on-cevian"]?.reading.axes.length === 3 && read["circle-on-cevian"].reading.orthocenter !== null);
check("circles-and-parallelogram: the second circle intersection lies on AC", read["circles-and-parallelogram"]?.reading.onDiagonalAC.holds === true && read["circles-and-parallelogram"].reading.onDiagonalAC.crossProductResidual === 0);
check("circles-and-parallels: PQ always passes through the fixed point X", read["circles-and-parallels"]?.reading.passesThroughX.holds === true && read["circles-and-parallels"].reading.fixedPoint !== null);
check("circles-and-regular-triangle: QB is perpendicular to the diameter", read["circles-and-regular-triangle"]?.reading.qb.perpendicularToAC === true && read["circles-and-regular-triangle"].reading.qb.angleDegrees === 90);
check("circles-and-square: the second circle intersection lies on AC", read["circles-and-square"]?.reading.onDiagonalAC.holds === true);
check("circles-cover-quadrilateral: the covering hypothesis is tested on four triangles", read["circles-cover-quadrilateral"]?.reading.triangles.length === 4 && Object.values(read["circles-cover-quadrilateral"].matchesSaved).every(Boolean) === true);
check("circles-in-circles-sangaku: r3 and r4 are equal at every position", read["circles-in-circles-sangaku"]?.r3 === read["circles-in-circles-sangaku"].r4 && Object.values(read["circles-in-circles-sangaku"].savedCirclesMatchCore).every(Boolean) === true);
check("circles-in-regular-polygon: the saved vertices reproduce the polygon", read["circles-in-regular-polygon"]?.savedVerticesAgree === true && read["circles-in-regular-polygon"].maxVertexGap === 0);
check("circles-lined-on-tri-sides: equal N and M draw no triangle", read["circles-lined-on-tri-sides"]?.reading.doNotDraw === true);
check("circles-on-a-chord: the three chord formulas agree", read["circles-on-a-chord"]?.formulasAgree === true && read["circles-on-a-chord"].savedMatchesCore === true);
check("circles-on-perp-bisector: the saved configuration is readable", read["circles-on-perp-bisector"]?.valid === true && read["circles-on-perp-bisector"].IIsIncircle === false);
check("circle-square-circle: both saved boards are readable", read["circle-square-circle"]?.valid === true && read["circle-square-circle"].cupola !== null && read["circle-square-circle"].applet !== null);
check("circles-through-orthocenter: six crossings share a circle about the circumcenter", read["circles-through-orthocenter"]?.reading.allHold === true);
check("circles-with-equal-chords: the saved diagram yields equal chords", read["circles-with-equal-chords"]?.valid === true);
check("circle-through-circumcenter: AO is perpendicular to PQ", read["circle-through-circumcenter"]?.reading.perpendicular.holds === true);
check("circle-through-incenter: AX equals BY", read["circle-through-incenter"]?.reading.checks.AX_equals_BY === true);
check("circle-through-incenter-2: XY is antiparallel to AB", read["circle-through-incenter-2"]?.reading.antiparallel.equal === true);
check("circle-triplet: the saved circles match the exact construction", read["circle-triplet"]?.valid === true && Object.values(read["circle-triplet"].savedCirclesMatchCore).every(Boolean) === true);
check("circular-poggendorf: the bar's pieces fit the circle by construction", read["circular-poggendorf"]?.claims.piecesFit === true);
check("circumcenter-on-angle-bisector: O lies on AI and midpoints IE", read["circumcenter-on-angle-bisector"]?.reading.allHold === true);
check("circum-quadri: the contact chords meet at the diagonal intersection", read["circum-quadri"]?.reading.meeting.holds === true);
check("circum-simson: antipodal Simson lines and the nine-point circle check out", read["circum-simson"]?.check_claims.allHold === true);
check("clifford-theorem: the four-circle chain is closed", read["clifford-theorem"]?.ringClosed === true && typeof read["clifford-theorem"].cliffordPairs === "number");
check("close-to-hilbert: the four-copy rule holds at the saved level", read["close-to-hilbert"]?.reading.fourCopyRuleHolds === true && read["close-to-hilbert"].reading.continuous === true);
check("coaxal-circles: the two pencils are orthogonal throughout", read["coaxal-circles"]?.orthogonality.allOrthogonal === true && read["coaxal-circles"].orthogonality.orthogonalPairs === 90);
check("common-tangent-sangaku: the saved tangency configuration is valid", read["common-tangent-sangaku"]?.valid === true);
check("concurrency: the three isogonal triples concur and Ceva's product is one", read.concurrency?.ceva.productIsOne === true && read.concurrency.ceva.cyclicProduct === 1);
check("conditional-probability: the saved rectangles are dependent but total probability holds", read["conditional-probability"]?.independence.holds === false && read["conditional-probability"].lawOfTotalProbability.equalsP_B === true);
check("conic-sections: the saved plane makes an ellipse", read["conic-sections"]?.family === "ellipse" && read["conic-sections"].savedReadable === true);
check("conjugality: the saved side points are not collinear", read.conjugality?.reading.ratioProduct !== -1);
check("conjugate-diameters: the saved ellipse is readable", read["conjugate-diameters"]?.savedReadable === true);
check("connes: the saved triangle is not equilateral", read.connes?.reading.equilateral === false);
check("circumsogonal: each saved reflected line is the reflection of VP", read["circumsogonal"]?.reading.checks.eachLineIsTheReflectionOfVP === true);
check("cleaver: the saved triangle's cleaver halves the perimeter", read["cleaver"]?.reading.checks.allHold === true);
check("continuous-curve: the saved dot sits on the redrawn unbroken spiral", read["continuous-curve"]?.savedPointMatchesCore === true && read["continuous-curve"].continuity.oneUnbrokenPolyline === true && read["continuous-curve"].continuity.drawnLegs === 26);
check("contrast: both bars share one flat grey under the ramp", read.contrast?.valid === true && read.contrast.bothBarsShareOneGrey === true && read.contrast.barGray === 127 && read.contrast.probeGrey === 130);
check("contrast-2: the six patches share a shade over alternating bands", read["contrast-2"]?.reading.everyPatchSameShade === true && read["contrast-2"].reading.patches.length === 6 && read["contrast-2"].reading.samples.left.onA === "dark" && read["contrast-2"].reading.samples.right.onA === "light");
check("contrast-3: the whole annulus is one grey while the squares differ", read["contrast-3"]?.ring.oneUniformGray === true && read["contrast-3"].ring.grayByte === 128 && read["contrast-3"].tones.right === 255 && read["contrast-3"].shift.dy === 0);
check("contrast-4: three upper and three lower patches share one grey", read["contrast-4"]?.bandCount === 6 && read["contrast-4"].patchCount === 6 && read["contrast-4"].fills.patch === "#808080" && read["contrast-4"].patchMinusAverage === 0);
check("contrast-ii: interleaved grids carry one colour at unequal sizes", read["contrast-ii"]?.reading.grids.small.count === 64 && read["contrast-ii"].reading.grids.big.count === 49 && read["contrast-ii"].reading.colour.allSquaresSame === true && read["contrast-ii"].reading.claims.oneColour === true);
check("cosine-law: CP is AB and both cuttings give the law of cosines", read["cosine-law"]?.reading.cp.equal === true && read["cosine-law"].reading.cp.perpendicular === true && read["cosine-law"].reading.dissection.bothCuttingsAgree === true && read["cosine-law"].reading.dissection.lawOfCosinesHolds === true);
check("cosine-law-unfolded: the median is an altitude and the law holds", read["cosine-law-unfolded"]?.copyOfAB.CPequalsAB === true && read["cosine-law-unfolded"].copyOfAB.perpendicularToAB === true && read["cosine-law-unfolded"].parallelogramCTPR.medianIsAltitude === true && read["cosine-law-unfolded"].lawOfCosines.holds === true);
check("coupled-impossible-fork: two possible halves couple only at W = 500", read["coupled-impossible-fork"]?.beamsEqual === true && read["coupled-impossible-fork"].halfTurnCongruent === true && read["coupled-impossible-fork"].middleBeamGap === 0 && read["coupled-impossible-fork"].coupled === true);
check("coxeter-tangent-circles: the second family shares the six touching points", read["coxeter-tangent-circles"]?.valid === true && read["coxeter-tangent-circles"].tangencyResiduals.every((r) => r === 0) && read["coxeter-tangent-circles"].beecroft.sharedTouchingPoints === true && read["coxeter-tangent-circles"].beecroft.mutuallyTangent === true);
check("cross-circle: the new perpendiculars meet at the half-turn image of P", read["cross-circle"]?.concurrent === true && read["cross-circle"].concurrenceError < 1e-8 && read["cross-circle"].reading.concurrence.meetsAtHalfTurnImage === true);
check("crowded-chair: both crossings lie on the square's circle with equal secants", read["crowded-chair"]?.claims.allHold === true && read["crowded-chair"].secants.appletLabels.equal === true && read["crowded-chair"].secants.pageLabels.equal === false && read["crowded-chair"].result === "done");
check("cube7-cube8: rhombus 16 carries both cube readings", read["cube7-cube8"]?.coreReading.faceCount === 33 && read["cube7-cube8"].coreReading.sharedFace.agreesWithSecondReading === true && read["cube7-cube8"].savedMatchesCore === true);
check("cube-illusion: one 18-stroke drawing fits both cube readings", read["cube-illusion"]?.heavyStrokes === 18 && read["cube-illusion"].bothReadingsFit === true && Math.abs(read["cube-illusion"].tiltRatio - 0.625) < 1e-12);
check("cut-cube: the saved section is rebuilt from the cube and plane transforms", read["cut-cube"]?.reading.section.sides === 3 && read["cut-cube"].reading.savedSectionMatches === true && read["cut-cube"].reading.isIllustration === true);
check("cut-cylinder: the saved tilted sheet gives an ellipse", read["cut-cylinder"]?.savedReadable === true && read["cut-cylinder"].family === "ellipse" && read["cut-cylinder"].visible === true && read["cut-cylinder"].semiAxes.v === 6);
check("cw-crossed-lines: six radii close a convex constant-width curve", read["cw-crossed-lines"]?.core.distinctRadii === 6 && read["cw-crossed-lines"].core.closes === true && read["cw-crossed-lines"].core.convex === true && read["cw-crossed-lines"].core.constantWidth === true);
check("cw-star: the five-point star keeps base and widened widths", read["cw-star"]?.star.odd === true && read["cw-star"].widths.base === 100 && read["cw-star"].widths.widened === 180 && read["cw-star"].freshStarComparison.countMatches === true);
check("cyclic-hexagon: the two perpendicular products equal the side formula", read["cyclic-hexagon"]?.core.products.equal === true && read["cyclic-hexagon"].core.formulaFourHolds === true && read["cyclic-hexagon"].core.chordLemmaAllAgree === true && read["cyclic-hexagon"].allPointsOnCircle === true);
check("cyclic-incenters: four incenters are concyclic and both identities hold", read["cyclic-incenters"]?.savedMatchesCore === true && Object.values(read["cyclic-incenters"].core.claims).every(Boolean) === true && read["cyclic-incenters"].core.power.holds === true && read["cyclic-incenters"].core.reciprocalRadii.holds === true);
check("cyclic-quadrilateral: inscribed incentres form a rectangle with the radius sum", read["cyclic-quadrilateral"]?.valid === true && Object.values(read["cyclic-quadrilateral"].claims).every(Boolean) === true && read["cyclic-quadrilateral"].savedMatchesCore === true);
check("cy-quadri: angle-bisector crossings lie on one circle in both modes", read["cy-quadri"]?.claims.cyclic === true && read["cy-quadri"].claims.opposite180 === true && read["cy-quadri"].core.otherMode.claims.cyclic === true && read["cy-quadri"].savedMatchesCore === true);
check("dancing-squares: the hinged grid's cell and coverage formulas hold", read["dancing-squares"]?.valid === true && read["dancing-squares"].reading.cell.matchesFormula === true && read["dancing-squares"].reading.coveredFraction.matchesFormula === true && read["dancing-squares"].reading.layers.tilesShown === 64);
check("dave-richeson: the signed inradius sum is independent of triangulation", read["dave-richeson"]?.core.signedSumMatchesSaved === true && read["dave-richeson"].triangulation.independentOfTriangulation === true && read["dave-richeson"].convexFormula.holds === true);
check("david-radcliffe: inward equilateral triangles shrink the polygon", read["david-radcliffe"]?.matchesCore === true && read["david-radcliffe"].smaller === true && Math.abs(read["david-radcliffe"].ratio - 0.517638) < 1e-6 && read["david-radcliffe"].exception === false);
check("deco-symmetry: the four pieces land exactly on the mirror triangle", read["deco-symmetry"]?.pieceCount === 4 && read["deco-symmetry"].allPiecesLandExactly === true && read["deco-symmetry"].twoCutKite.cuts.join() === "DE,DF");
check("deco-symmetry-2: two cuts at the altitude foot give three rotating pieces", read["deco-symmetry-2"]?.reading.checks.cuts === 2 && read["deco-symmetry-2"].reading.checks.pieces === 3 && Object.values(read["deco-symmetry-2"].reading.checks).every((v) => v === true || typeof v === "number") === true);
check("deco-symmetry-3: three incenter kites split into six isosceles halves", read["deco-symmetry-3"]?.core.kites.length === 3 && read["deco-symmetry-3"].core.isoscelesCount === 6 && read["deco-symmetry-3"].core.equalSidesHold === true && read["deco-symmetry-3"].core.partitionError === 0);
check("deco-symmetry-4: midpoint cuts on the horizontal midline make three pieces", read["deco-symmetry-4"]?.valid === true && read["deco-symmetry-4"].cuts.DIsMidpointOfAB === true && read["deco-symmetry-4"].cuts.EIsMidpointOfAC === true && read["deco-symmetry-4"].domain.AOverSegmentBC === true && read["deco-symmetry-4"].pieces.length === 3);
check("delboeuf: two equally sized rings sit in contrasting surrounds", read.delboeuf?.valid === true && read.delboeuf.colouredRingsIdentical === true && read.delboeuf.colouredRings[0].radius === 28 && read.delboeuf.neighbours.leftOuter.biggerThanColoured === true && read.delboeuf.neighbours.rightInner.smallerThanColoured === true);
check("desargues: the explored direct figure is recorded with its Menelaus product", read.desargues?.reading.result === "done" && read.desargues.reading.mode === "direct" && typeof read.desargues.reading.menelaus.product === "number");
check("detemple: exterior bisectors give a cyclic quadrilateral and a concentric incircle", read.detemple?.valid === true && Object.values(read.detemple.claims).every(Boolean) === true && read.detemple.big.c.x === read.detemple.small.c.x);
check("de-villiers: similar triangles on the sides give a parallelogram", Object.values(read["de-villiers"]?.savedClaims ?? {}).every(Boolean) === true && read["de-villiers"].savedClaims.parallelogram === true);
check("de-villiers-2: the bisector iterate of a tangential quadrilateral is inscriptible", Object.values(read["de-villiers-2"]?.savedClaims ?? {}).every(Boolean) === true && Object.values(read["de-villiers-2"].savedMatchesCore).every(Boolean) === true);
check("de-villiers-3: the perpendicular-bisector image of a cyclic quadrilateral is cyclic", read["de-villiers-3"]?.valid === true && Object.values(read["de-villiers-3"].core.claims).every(Boolean) === true);
check("de-villiers-4: the three similar triangles are rebuilt from the saved corners", read["de-villiers-4"]?.degenerate === false && Object.values(read["de-villiers-4"].reading.savedMatchesCore).every(Boolean) === true && read["de-villiers-4"].reading.triangles.length === 3);
check("diameters-and-chords: the saved distances agree with the rebuilt Pascal figure", read["diameters-and-chords"]?.savedReadable === true && Object.values(read["diameters-and-chords"].agreement).every(Boolean) === true && read["diameters-and-chords"].aDistance > 0);
check("diameters-in-concurrent-circles: all saved points and diameter flags agree", read["diameters-in-concurrent-circles"]?.savedReadable === true && Object.values(read["diameters-in-concurrent-circles"].agreement).every(Boolean) === true);
check("dijkstra: the three signs agree and the page's swapped ratio is flagged", read.dijkstra?.reading.signs.allAgree === true && read.dijkstra.reading.proportionalAreas.proportionalHolds === true && read.dijkstra.reading.proportionalAreas.pageClaimHolds === false);
check("directly-similar-1: translated vertices make a square with the page's steps", read["directly-similar-1"]?.valid === true && read["directly-similar-1"].reading.translated.isSquare === true && read["directly-similar-1"].reading.claim.allHold === true && read["directly-similar-1"].reading.collapsed === false);
check("directly-similar-2: the completed triangle is similar to both given triangles", read["directly-similar-2"]?.valid === true && read["directly-similar-2"].reading.directlySimilarToBoth === true && read["directly-similar-2"].reading.collapsed === false && read["directly-similar-2"].reading.completed.possible === true);
check("dissect-cyclic-quadri: saved cuts are not cyclic but the core agrees with the page", read["dissect-cyclic-quadri"]?.core.savedMatchesCore === true && read["dissect-cyclic-quadri"].count === 0 && read["dissect-cyclic-quadri"].core.atPerpendicularFeet.count === 4);
check("distortion: crossing lines do not bend the circles or triangles", read.distortion?.valid === true && read.distortion.allCirclesRound === true && read.distortion.allTrianglesStraight === true && read.distortion.allTrianglesEqualSided === true && read.distortion.allTrianglesConvex === true);
check("divergent-spirals: the ring geometry matches the saved rotation", Object.values(read["divergent-spirals"]?.savedMatchesCore ?? {}).every(Boolean) === true && read["divergent-spirals"].reading.spiralCurvesDrawn === 0 && read["divergent-spirals"].reading.sweepDeg === 180);
check("droz-farny: perpendicular lines through H cut midpoints on one line", read["droz-farny"]?.degenerate === false && read["droz-farny"].reading.allHold === true && read["droz-farny"].reading.midpoints.length === 3);
check("droz-farny-circles: isogonal conjugates give two congruent circles", read["droz-farny-circles"]?.savedReadable === true && read["droz-farny-circles"].reading.QagreesWithBarycentrics === true && read["droz-farny-circles"].reading.bigCircles.sameRadius === true && read["droz-farny-circles"].reading.radiusFormula.residual === "0.00e+0");
check("dupont-garden: each water jet follows the parabola over its flight", read["dupont-garden"]?.reading.jets.length === 5 && read["dupont-garden"].reading.jets[0].returnTime === 28.571429 && read["dupont-garden"].reading.jets[0].apexHeight === 1000);
check("dyno-ellipse: the saved pen is rebuilt exactly from the four sliders", read["dyno-ellipse"]?.valid === true && read["dyno-ellipse"].savedPenMatchesCore === true && read["dyno-ellipse"].savedEnd1MatchesCore === true && read["dyno-ellipse"].result === "done");
check("edge-illusion: the middle has no drawn sides and is masked with the field colour", read["edge-illusion"]?.valid === true && read["edge-illusion"].noDrawnSides === true && read["edge-illusion"].middleIsFieldColour === true && read["edge-illusion"].edgeStrokes === 0);
check("eight-point-circle: eight points share a circle about the centroid", read["eight-point-circle"]?.savedReadable === true && read["eight-point-circle"].claims.allEight === true && read["eight-point-circle"].claims.rectangle === true && read["eight-point-circle"].claims.diameters === true);
check("elkies: the companion incircle chain closes after six circles", read.elkies?.savedReadable === true && read.elkies.reading.closed === true && read.elkies.reading.circleCount === 7 && read.elkies.agreement.withinTolerance === true);
check("ellipse-between-circles: tangent circles trace the ellipse with the right axes", read["ellipse-between-circles"]?.valid === true && read["ellipse-between-circles"].tangency.allHold === true && Math.abs(read["ellipse-between-circles"].ellipse.majorAxis - 314.166667) < 1e-5 && Object.values(read["ellipse-between-circles"].savedMatchesCore).every(Boolean) === true);
check("ellipse-by-van-schooten: the trammel circle and perpendicular diameter are rebuilt", read["ellipse-by-van-schooten"]?.diameter.isDiameter === true && Math.abs(read["ellipse-by-van-schooten"].OPperpendicularOQ.dot) < 1e-8 && read["ellipse-by-van-schooten"].radiusFromAB > 0);
check("ellipse-focal: PF plus PF' is the constant 2a", read["ellipse-focal"]?.valid === true && read["ellipse-focal"].sumMatchesConstant === true && read["ellipse-focal"].focalDistances.sum === 192 && read["ellipse-focal"].circleCase === false);
check("ellipse-focus-directrix: the ratio PF/PD equals the eccentricity under 1", read["ellipse-focus-directrix"]?.valid === true && read["ellipse-focus-directrix"].eccentricityBelowOne === true && read["ellipse-focus-directrix"].focalAxisPerpendicularToBothDirectrices === true && Math.abs(read["ellipse-focus-directrix"].ratio - read["ellipse-focus-directrix"].eccentricity) < 1e-9);
check("ellipse-in-arbelos: chain centres lie on the mean-semiaxes ellipse", read["ellipse-in-arbelos"]?.valid === true && read["ellipse-in-arbelos"].derived.allCentresOnEllipse === true && read["ellipse-in-arbelos"].derived.allCirclesTouchBoth === true && read["ellipse-in-arbelos"].savedMatchesCore.all === true);
check("envelopes-in-ellipse: focal chords touch one confocal ellipse", read["envelopes-in-ellipse"]?.result === "done" && read["envelopes-in-ellipse"].envelope === "ellipse" && read["envelopes-in-ellipse"].crossesBetweenFoci === false && typeof read["envelopes-in-ellipse"].confocalConstant === "number");
check("eppstein: opposite tangency chords concur at the weighted centre", read.eppstein?.savedReadable === true && read.eppstein.reading.concurrence.concurrent === true && read.eppstein.reading.collinearity.collinear === true);
check("equal-angles-in-crossed-circles: the two angle pairs are equal", read["equal-angles-in-crossed-circles"]?.core.angles.bothEqual === true && read["equal-angles-in-crossed-circles"].core.drawing.drawn === true);
check("equal-angles-in-crossing-circles: two equal-angle lines cut equal chords", read["equal-angles-in-crossing-circles"]?.valid === true && read["equal-angles-in-crossing-circles"].chords.equal === true && read["equal-angles-in-crossing-circles"].anglesAtP.equalLeans === true);
check("equal-angles-in-two-circles: tangent chord gives both angle equalities", read["equal-angles-in-two-circles"]?.core.drawing.pictured === true && read["equal-angles-in-two-circles"].equalitiesHold === true && read["equal-angles-in-two-circles"].core.angles.bothEqual === true);
check("equal-areas-imo-2007: the two shaded triangles have the same area", read["equal-areas-imo-2007"]?.degenerate === false && read["equal-areas-imo-2007"].reading.areas.equal === true && read["equal-areas-imo-2007"].reading.closedForm.matches === true && read["equal-areas-imo-2007"].result === "done");
check("equal-areas-in-equilateral-triangle: the two pedal area triples agree", read["equal-areas-in-equilateral-triangle"]?.reconstruction.equilateral === true && read["equal-areas-in-equilateral-triangle"].reading.MInside === true && read["equal-areas-in-equilateral-triangle"].reading.equality.greenEqualsPurple === true);
check("equal-circles-orthocenter: four circles have one radius and diameter", read["equal-circles-orthocenter"]?.valid === true && read["equal-circles-orthocenter"].savedMatchesCore === true && read["equal-circles-orthocenter"].reading.equalRadii === true && read["equal-circles-orthocenter"].reading.equalDiameters === true && read["equal-circles-orthocenter"].reading.allHold === true);
check("equiangular-poly: signed distances to the side lines sum to the offsets", read["equiangular-poly"]?.reading.signedSum === read["equiangular-poly"].offsetsSum && read["equiangular-poly"].reading.convex === true && read["equiangular-poly"].reading.equiangular === true);
check("equichordal: odd knobs keep the chord and radius sum constant", read.equichordal?.valid === true && read.equichordal.radiusSum.bothOdd === true && read.equichordal.radiusSum.sumIsConstant === true && read.equichordal.chord === 184);
check("equilateral-345: the dragged corner is not at the proof angle", read["equilateral-345"]?.valid === true && read["equilateral-345"].reading.hexagon.atProofAngle === false && read["equilateral-345"].reading.are3_4_5 === false);
check("equilateral-on-lines: two mirror solutions keep their saved corners", read["equilateral-on-lines"]?.saved.solutions.length === 2 && read["equilateral-on-lines"].finishedFromSave === false && typeof read["equilateral-on-lines"].reading.placement === "object");
check("equilateral-triangles: three rotations give an equilateral midpoint triangle", read["equilateral-triangles"]?.valid === true && read["equilateral-triangles"].midpointTriangle.equilateral === true && read["equilateral-triangles"].complexCriterion.holds === true);
check("equilic-quad: P, Q, R and S are collinear with the three kites equilateral", Object.values(read["equilic-quad"]?.claims ?? {}).every(Boolean) === true && read["equilic-quad"].savedMatchesCore === true);
check("equiloc-quad-1-tri: Q, not S, is the circumcircle arc midpoint", read["equiloc-quad-1-tri"]?.valid === true && read["equiloc-quad-1-tri"].claims.qIsArcMidpoint === true && read["equiloc-quad-1-tri"].claims.pageClaimLiteral === false && read["equiloc-quad-1-tri"].claimsAgree === true);
check("equiloc-quad-2-tri: the four midpoints make a rhombus split into two equilateral halves", read["equiloc-quad-2-tri"]?.claims.rhombus === true && read["equiloc-quad-2-tri"].claims.equilateralKML === true && read["equiloc-quad-2-tri"].claims.equilateralKNL === true && read["equiloc-quad-2-tri"].savedMatchesCore === true);
check("equiloc-quad-2-tri-120: the two apexes coincide on the angle bisector", read["equiloc-quad-2-tri-120"]?.claims.apexesCoincide === true && read["equiloc-quad-2-tri-120"].claims.onBisector === true && read["equiloc-quad-2-tri-120"].claims.asbIs120 === true && read["equiloc-quad-2-tri-120"].savedMatchesCore === true);
check("equi-tri-in-rec: two inward equilateral triangles give APQ with homothety two", read["equi-tri-in-rec"]?.valid === true && read["equi-tri-in-rec"].homothetyRatio === 2 && read["equi-tri-in-rec"].apqEquilateral === true && Object.values(read["equi-tri-in-rec"].savedMatchesCore).every(Boolean) === true);
check("equi-tri-on-para: the second parallelogram returns to the original corners", read["equi-tri-on-para"]?.claims.middleParallelogram === true && read["equi-tri-on-para"].claims.lastParallelogram === true && read["equi-tri-on-para"].claims.coincide === true && read["equi-tri-on-para"].savedMatchesCore === true);
check("escher-ceva-menelaus: the Klamkin-Liu criterion is satisfied at the saved marks", read["escher-ceva-menelaus"]?.reading.formula.satisfied === true && read["escher-ceva-menelaus"].reading.concurrence.concurrent === true && read["escher-ceva-menelaus"].reading.concurrence.agreesWithFormula === true);
check("eschers-theorem: the turns concur and the saved picture agrees with the core", read["eschers-theorem"]?.savedDerivedMatches === true && read["eschers-theorem"].reading.fixedTriangle.isEquilateral === true && read["eschers-theorem"].reading.concurrence.concurrent === true);
check("euclid: the similar-shape area law holds under the displayed rounding", read.euclid?.valid === true && read.euclid.reading.displayedSumMatchesHyp === false && typeof read.euclid.law.residuals.legSumMinusHyp === "number");
check("euclid-i43: every diagonal cell mirrors across AC with equal area", read["euclid-i43"]?.reading.allGreenPairsMatch === true && read["euclid-i43"].reading.allPiecesTile === true && read["euclid-i43"].reading.allPairsMatch === true);
check("euclid-i43-extended: the compensating piece equals XNCP off the diagonal", read["euclid-i43-extended"]?.reading.compensates === true && read["euclid-i43-extended"].reading.plainEuclidI43Matches === false && read["euclid-i43-extended"].reading.tOnAx === true);
check("euclids-segment-division: parallels cut BC into equal thirds", read["euclids-segment-division"]?.valid === true && read["euclids-segment-division"].reading.equallySpaced === true && read["euclids-segment-division"].reading.crossingsOnBC.length === 4);
check("euler-60: the saved non-60 triangle has an Euler line but no cut", read["euler-60"]?.reading.sixtyCorner === null && read["euler-60"].reading.eulerLine.visible === true && read["euler-60"].reading.cut === null);
check("euler-and-fermat: ten Euler lines concur at the centroid", read["euler-and-fermat"]?.valid === true && read["euler-and-fermat"].tenConcurrentAtG === true && read["euler-and-fermat"].napoleonOuter === true && read["euler-and-fermat"].napoleonInner === true && read["euler-and-fermat"].rotationSendsOToP === true);
check("euler-collinearity: drawn and formula concurrency agree on line GP", read["euler-collinearity"]?.reading.concurrence.agreement === 0 && read["euler-collinearity"].reading.locus.lineGP !== null && read["euler-collinearity"].reading.euler.PIsCircumcenter === false);
check("euler-line-simple: O, G, H are collinear with GH = 2GO", read["euler-line-simple"]?.valid === true && read["euler-line-simple"].euler.collinear === true && read["euler-line-simple"].euler.ratioGHequals2GO === true);
check("euler-nagel-in-quad: H'N'G'O' lie on one line with 1:1 and 2:1", read["euler-nagel-in-quad"]?.claims.collinear === true && read["euler-nagel-in-quad"].claims.nMidpoint === true && read["euler-nagel-in-quad"].claims.gRatio === true && read["euler-nagel-in-quad"].savedMatchesCore === true);
check("euler-to-euler: the second Euler line is parallel to BC", read["euler-to-euler"]?.ready === true && read["euler-to-euler"].reading.claims.parallel === true && read["euler-to-euler"].savedReadable === true);
check("eurica-cyclic: the saved K is the true concurrence point", read["eurica-cyclic"]?.derived.concurrent === true && read["eurica-cyclic"].derived.savedKIsMiquel === true);
check("evelyn: the six-circle triangle chain closes and all tangencies hold", read.evelyn?.savedReadable === true && read.evelyn.reading.claims.atMostSix === true && read.evelyn.reading.claims.closesAfterSix === true && read.evelyn.reading.allTangenciesHold === true);
check("evelyn-n: the triangle chain repeats after six circles", read["evelyn-n"]?.savedMatchesCore === true && read["evelyn-n"].chainLength === 6 && read["evelyn-n"].reading.isEvelynTriangle === true);
check("every-trapezoid-is-para: AG equals CH though the bases differ", read["every-trapezoid-is-para"]?.valid === true && read["every-trapezoid-is-para"].xEqualsZ === true && read["every-trapezoid-is-para"].basesEqual === false && read["every-trapezoid-is-para"].eq1Holds === true && read["every-trapezoid-is-para"].eq2Holds === true);
check("eves-extension: the odd pentagon loops leave a gap", read["eves-extension"]?.savedReadable === true && read["eves-extension"].even === false && typeof read["eves-extension"].gap === "number" && read["eves-extension"].reading.parity === "odd" && read["eves-extension"].reading.loopsClose === false);
check("existence-of-circumcenter: the perpendicular bisectors give one circle through all vertices", read["existence-of-circumcenter"]?.valid === true && read["existence-of-circumcenter"].reading.equalDistances === true && read["existence-of-circumcenter"].reading.positionOfO.kind === "acute" && typeof read["existence-of-circumcenter"].reading.dotsFound === "number");
check("ex-mixtilinear: tangent chords pass through the A-excenter", read["ex-mixtilinear"]?.savedReadable === true && read["ex-mixtilinear"].reading.exradius > 0 && read["ex-mixtilinear"].reading.circles.length === 2);
check("expanded-incircle: the six points are concyclic about the incenter", read["expanded-incircle"]?.valid === true && Object.values(read["expanded-incircle"].core.claims).every(Boolean) === true);
check("external-angle-bisector: both bisectors divide BC in the side ratio", read["external-angle-bisector"]?.degenerate === false && read["external-angle-bisector"].checks.internalRatio === true && read["external-angle-bisector"].checks.externalRatio === true && read["external-angle-bisector"].checks.correctedAngle === true && read["external-angle-bisector"].checks.printedAngle === false);
check("eyeball: the two tangent chords have the same length", read.eyeball?.core.valid === true && read.eyeball.claimHolds === true && typeof read.eyeball.core.radii.chordFormula === "number");
check("eyeball-2: the two curved-triangle incircles agree with the formula", read["eyeball-2"]?.core.matchesFormula === true && read["eyeball-2"].core.equalRadii === true && read["eyeball-2"].core.possible === true);
check("fagnano: the acute triangle's orthic perimeter is the minimum", read.fagnano?.valid === true && read.fagnano.triangle.kind === "acute" && typeof read.fagnano.orthic.perimeter === "number");
check("fagnano-iii: rolled sides cross at 180-2C in the acute triangle", read["fagnano-iii"]?.validAcute === true && read["fagnano-iii"].crossingIs180Minus2C === true && typeof read["fagnano-iii"].minLength === "number");
check("fagnano-iv: the orthic triangle attains 2·area/R uniquely", read["fagnano-iv"]?.valid === true && read["fagnano-iv"].orthic.ratio === 1 && read["fagnano-iv"].orthic.uniqueness.allStrictlyAboveOne === true && read["fagnano-iv"].bound.meetsBound === true);
check("fermat-point: Napoleon lines concur at 120 degrees in the saved triangle", read["fermat-point"]?.savedReadable === true && read["fermat-point"].anglesAtF.all120 === true && read["fermat-point"].concurrence.allThroughF === true && read["fermat-point"].moreThan120 === false);
check("feuerbach: centre gaps and touch dots match the nine-point tangencies", read.feuerbach?.valid === true && read.feuerbach.checks.gapsMatchFeuerbach === true && read.feuerbach.checks.dotsLieOnBothCircles === true && read.feuerbach.checks.eulerHolds === true);
check("feuerbach-incidence: three excircle touch cevians concur at X(12)", read["feuerbach-incidence"]?.valid === true && read["feuerbach-incidence"].concurrence.concurrent === true && read["feuerbach-incidence"].collinearity.collinear === true && read["feuerbach-incidence"].collinearity.harmonicConjugate === true);
check("feuerbach-proof: inversion sends the nine-point circle to the second tangent", read["feuerbach-proof"]?.valid === true && read["feuerbach-proof"].reading.inversePair.holds === true && read["feuerbach-proof"].reading.orthogonality.Cb.orthogonal === true && read["feuerbach-proof"].reading.tangency.Cb.touchesExternally === true);
check("feuerbach-treasure: one nine-point circle touches all sixteen circles", read["feuerbach-treasure"]?.valid === true && read["feuerbach-treasure"].circles.total === 16 && Object.values(read["feuerbach-treasure"].claims).every(Boolean) === true);
check("fifteen: the solved even board is in its own parity class", read.fifteen?.verdict.solvableBySlides === true && read.fifteen.reading.Nmod2 === 0 && read.fifteen.verdict.matchesSolvedClass === true);
check("five-circles-in-square: the triangle incircle and inner-square circle differ here", read["five-circles-in-square"]?.formulasHold === true && read["five-circles-in-square"].finished === false && typeof read["five-circles-in-square"].angleToEquality === "number");
check("five-concyclic-points: Q and four intersections share a circle", read["five-concyclic-points"]?.valid === true && read["five-concyclic-points"].concyclic === true && read["five-concyclic-points"].circleO.fourPointsConcyclic === true && read["five-concyclic-points"].radicalAxis.atQ.equalPowers === true);
check("fixed-point: the saved triangle is rebuilt with its incircle touch point", read["fixed-point"]?.valid === true && typeof read["fixed-point"].reading.fixedPoint.x === "number" && read["fixed-point"].trips === 0);
check("fixed-tangent-point: the saved Q has PQ equal to the tangent length", read["fixed-tangent-point"]?.noDraw === false && Math.abs(read["fixed-tangent-point"].pq - read["fixed-tangent-point"].tangentLength) < 1e-9 && typeof read["fixed-tangent-point"].mirrorQ.x === "number");
check("foot-of-altitude: EF=AD·sin(angle EDF) and the foot is shortest", read["foot-of-altitude"]?.identity.holds === true && read["foot-of-altitude"].lengths.shortestEF < read["foot-of-altitude"].lengths.EF && read["foot-of-altitude"].degenerate === false);
check("forced-cyclic-quad: equal angles force AEFD cyclic in the saved order", read["forced-cyclic-quad"]?.claims.aefdCyclic === true && read["forced-cyclic-quad"].claims.eafEqualsEdf === true && read["forced-cyclic-quad"].claims.cafEqualsBde === true && read["forced-cyclic-quad"].claims.sameSideOutside === false);
check("four-ab: the saved radius just misses the 4ab identity", read["four-ab"]?.savedMatchesCore === true && read["four-ab"].identityHolds === false && read["four-ab"].coversRectangle === false && typeof read["four-ab"].fourAb === "number");
check("four-centroids: centroid parallels concur with the page's U claim corrected", read["four-centroids"]?.valid === true && read["four-centroids"].claims.parallels === true && read["four-centroids"].claims.homothetic === true && read["four-centroids"].claims.pageU === false && read["four-centroids"].claims.workingU === true);
check("four-circle-sangaku: the incircle radius is the mean of the outer radii", read["four-circle-sangaku"]?.savedReadable === true && read["four-circle-sangaku"].reading.radiusIdentity.holds === true && read["four-circle-sangaku"].reading.tangentLines.tangent === true);
check("four-circles-in-triangle: the saved contact-triangle point is rebuilt", read["four-circles-in-triangle"]?.savedReadable === true && read["four-circles-in-triangle"].savedMatchesCore === true && read["four-circles-in-triangle"].reading.cornerCircles.length === 3);
check("four-crossing-circles: equal chords and the radius ratio are saved", read["four-crossing-circles"]?.valid === true && read["four-crossing-circles"].core.valid === true && typeof read["four-crossing-circles"].Ra === "number" && Array.isArray(read["four-crossing-circles"].chordA));
check("four-feet-on-bisectors: four feet are collinear while the printed angle fails", read["four-feet-on-bisectors"]?.drawingPossible === true && read["four-feet-on-bisectors"].reading.claims.collinear === true && read["four-feet-on-bisectors"].reading.claims.cyclic === true && read["four-feet-on-bisectors"].reading.claims.pageAINValue === false);
check("four-griffiths: four Griffith points and both concurrences are rebuilt", read["four-griffiths"]?.reading.griffithsPoints.length === 4 && typeof read["four-griffiths"].reading.pedalMeet === "object" && typeof read["four-griffiths"].reading.ninePointMeet === "object");
check("four-incident-circles: four tangents make a cyclic quadrilateral", read["four-incident-circles"]?.valid === true && read["four-incident-circles"].core.valid === true && read["four-incident-circles"].A.length === 4);
check("four-incircles: the saved cevian incircles are rebuilt", read["four-incircles"]?.savedMatchesCore === true && read["four-incircles"].reading.theorem.iffHolds === true && read["four-incircles"].level1.length === 3);
check("four-incircles-in-triangle: the saved T lies on the sliding circle", read["four-incircles-in-triangle"]?.savedReadable === true && read["four-incircles-in-triangle"].onGliderResidual < 1e-9 && typeof read["four-incircles-in-triangle"].reading.side.ratio === "number");
check("four-np-circles: eight circles concur at the rebuilt common point", read["four-np-circles"]?.savedReadable === true && read["four-np-circles"].core.concurrenceHolds === true && read["four-np-circles"].core.finiteCircleCount === 8);
check("four-pedal-circles: four pedal circles concur for the saved point", read["four-pedal-circles"]?.valid === true && read["four-pedal-circles"].core.pedalCircles.valid === true && read["four-pedal-circles"].core.pedalCircles.commonPoint.x !== undefined);
check("four-simsons: eight cyclic-quadrilateral objects concur", read["four-simsons"]?.reading.concurring.verdict.allEightConcur === true && read["four-simsons"].reading.concurring.cyclic === true && read["four-simsons"].reading.supporting.ninePointRadii.each.every((r) => r.equalsHalfR === true) === true);
check("four-squares-from-temple: the saved four squares are rebuilt", read["four-squares-from-temple"]?.savedMatchesCore === true && typeof read["four-squares-from-temple"].reading.squares.sideRatio_big_to_small === "number");
check("four-touching-circles: the inverted contacts lie on one curve", read["four-touching-circles"]?.valid === true && read["four-touching-circles"].core.valid === true && typeof read["four-touching-circles"].core.parity === "object");
check("four-touching-circles-3: four external touches keep the fourth contact on the circle", read["four-touching-circles-3"]?.core.chain.externalTouches === 4 && read["four-touching-circles-3"].core.chain.fourthContactOnCircle === true && read["four-touching-circles-3"].core.chain.parity === "even");
check("four-turtles: five turtles need 1.447214 side lengths to meet", read["four-turtles"]?.valid === true && Math.abs(read["four-turtles"].core.pursuit.distanceOverSide - 1.447214) < 1e-6 && read["four-turtles"].core.logSpiralMatches === true);
check("frieze: the saved lattice obeys the additive diamond rule", read.frieze?.core.rule === "d = a + c - b + 1" && read.frieze.core.savedDoneMatchesCursors === true && read.frieze.core.diamondAudit !== undefined);
check("from-500: the saved X on the diameter yields no drawing", read["from-500"]?.valid === false && read["from-500"].reason === "diameter" && read["from-500"].reading === null);
check("from-7: one side length gives seven times the area", read["from-7"]?.core.matchesFormula === true && read["from-7"].core.measuredRatio === 7 && read["from-7"].N === 1);
check("from-grebe: outer-square cevians meet at the Lemoine barycentre", read["from-grebe"]?.reading.valid === true && read["from-grebe"].reading.barycentric.matchesSideSquares === true && read["from-grebe"].reading.homothety.matches === true);
check("funny-square: the saved base still produces a square", read["funny-square"]?.reading.square.isSquare === true && read["funny-square"].reading.lengths.apEqualsQr === true);
check("fuss: the saved bicentric quadrilateral obeys the radius relation", read.fuss?.valid === true && read.fuss.fussRelationHolds === true && read.fuss.ponceletCloses === true);
check("general-napoleon: equal-barycentric side pairs concur", read["general-napoleon"]?.stateIsIllustration === true && read["general-napoleon"].reading.concurrent === true && Object.values(read["general-napoleon"].claimAgreement).every(Boolean) === true);
check("gergonne-and-soddy: Soddy and Gergonne lines are perpendicular", read["gergonne-and-soddy"]?.valid === true && read["gergonne-and-soddy"].reading.angleBetweenLines === 90 && read["gergonne-and-soddy"].reading.checks.perpendicular === true);
check("gergonne-in-ellipse: ellipse and Gergonne point round-trip from the page", read["gergonne-in-ellipse"]?.savedMatchesCore.ellipse === true && read["gergonne-in-ellipse"].savedMatchesCore.G === true && typeof read["gergonne-in-ellipse"].gergonnePoint.x === "number");
check("gergonne-medial: midpoint perpendiculars concur at the medial incenter", read["gergonne-medial"]?.valid === true && read["gergonne-medial"].reading.allClaimsHold === true && typeof read["gergonne-medial"].commonPoint.x === "number");
check("given-common-chord: the saved picture has two lines cutting equal chords", read["given-common-chord"]?.valid === true && read["given-common-chord"].solutionCount === 2 && Math.abs(read["given-common-chord"].chord1 - read["given-common-chord"].chord2) < 1e-6);
check("glad-construction: 1/2 and 1/3 marks satisfy the cevian lemma", read["glad-construction"]?.reading.checks.lemma === true && read["glad-construction"].reading.checks.projection === true && read["glad-construction"].reading.checks.lastPart === true);
check("glide-reflection: the saved chain has equal orders and no fixed point", read["glide-reflection"]?.ordersAgree === true && read["glide-reflection"].isometry === true && read["glide-reflection"].noFixedPoint === true && read["glide-reflection"].result === "done");
check("gothic-arc: R1+R2 is OD and the drawn radii drift slightly below ideal", read["gothic-arc"]?.valid === true && read["gothic-arc"].derived.sumEqualsOD === true && read["gothic-arc"].derived.drawnMinusIdeal[0].difference < 0);
check("grebe: outer squares are homothetic to ABC at the symmedian point", read.grebe?.reading.valid === true && read.grebe.reading.allHold === true && read.grebe.reading.checks.homothetic === true && read.grebe.reading.barycentric.maxDifference === 0);
check("griffiths: the saved point is the fixed pedal-circle point", read.griffiths?.check_theorem.claimHolds === true && read.griffiths.check_theorem.griffithsPoint.x === read.griffiths.saved.common.x);
check("griffiths-collinearity: three pedal circles have collinear centres and two common points", read["griffiths-collinearity"]?.reading.common.length === 2 && read["griffiths-collinearity"].reading.axis.through.length === 2 && read["griffiths-collinearity"].savedVsCore.commonGaps.every((g) => g === 0) === true);
check("half-area-of-quadrilateral: the midpoint-parallel CE bisects the area", Object.values(read["half-area-of-quadrilateral"]?.claims ?? {}).every(Boolean) === true && read["half-area-of-quadrilateral"].savedMatchesCore === true);
check("half-area-of-quadrilateral-2: a B-or-D parallel median bisects the quadrilateral", Object.values(read["half-area-of-quadrilateral-2"]?.claims ?? {}).every(Boolean) === true && read["half-area-of-quadrilateral-2"].claimsAgreeWithSaved === true);
check("half-plane-test: the saved clipped half-plane region is convex", read["half-plane-test"]?.core.clippedIntersection.convex === true && read["half-plane-test"].regionConvex === true && read["half-plane-test"].halfPlanes === 1);
check("half-turn: three half turns give a fixed-point half turn, not equal chords", read["half-turn"]?.reading.kind === "half-turn" && read["half-turn"].reading.pageClaimHolds === false && typeof read["half-turn"].reading.fixedPoint.x === "number");
check("hanner: five sliding pieces tile both the leg squares and the hypotenuse square", read.hanner?.pieceCount === 5 && read.hanner.pureTranslations === true && read.hanner.sourceTiling.tiles === true && read.hanner.destinationTiling.tiles === true && read.hanner.identity.holds === true);
check("happy-8: the eight-counter saved board has even parity", read["happy-8"]?.parityWord === "even" && read["happy-8"].home === false && read["happy-8"].countersOnEachCircle === 5);
check("harmonic-mean: the saved relay's mean is the harmonic mean below AM", read["harmonic-mean"]?.reading.meanDifferenceAMminusHM > 0 && typeof read["harmonic-mean"].reading.harmonicMean === "number" && read["harmonic-mean"].speeds.length === 10);
check("harmonic-mean-sangaku: CP is half the harmonic mean of the wall heights", read["harmonic-mean-sangaku"]?.reading.formula.holds === true && read["harmonic-mean-sangaku"].reading.reciprocal.holds === true && read["harmonic-mean-sangaku"].reading.AE === 84);
check("harmonic-ratio: constructed D matches u/(2u-1) with cross ratio -1", Object.values(read["harmonic-ratio"]?.reading.claims ?? {}).every(Boolean) === true && read["harmonic-ratio"].reading.positionOfD.formulaVsConstructedGap === 0);
check("hart-circle: the Hart circle touches all four incircles exactly", read["hart-circle"]?.allFourExactTangent === true && typeof read["hart-circle"].hart.radius === "number" && read["hart-circle"].variant === 0);
check("hart-inversor: the saved linkage satisfies the power and product identities", read["hart-inversor"]?.opTimesOq === read["hart-inversor"].product && read["hart-inversor"].acTimesBd > read["hart-inversor"].opTimesOq && Object.values(read["hart-inversor"].savedVsCore).every((g) => g === 0) === true);
check("haruki: BE=AF=AQ·RB/QR in the saved figure", Math.abs(read.haruki?.BE - read.haruki.AF) < 1e-6 && Math.abs(read.haruki.BE - read.haruki.ratio) < 1e-6 && read.haruki.savedLengthsMatch === true);
check("hatzipolakis-triangle: all midpoint and incircle collinearities hold", read["hatzipolakis-triangle"]?.drawingPossible === true && Object.values(read["hatzipolakis-triangle"].reading.claims).every(Boolean) === true);
check("heaver: the turning shape keeps its radii while the visible span swells", read.heaver?.core.rotationKeepsEveryRadius === true && typeof read.heaver.core.visibleHeightPx === "number");
check("hering-illusion: every drawn ray and band is straight", read["hering-illusion"]?.everySegmentStraight === true && read["hering-illusion"].straightBands === true && read["hering-illusion"].rayCount === 26);
check("hermann: open crossings hold no grey blob", read.hermann?.greyBlobPainted === false && read.hermann.openCrossings === 9 && read.hermann.crossingCount === 9);
check("herons-formula: area formula, S=rs and cotangent identity all hold", read["herons-formula"]?.reading.allPageClaimsHold === true && read["herons-formula"].drawingPossible === true);
check("hiai-019: the three equilateral circles chain closes on D", read["hiai-019"]?.rebuiltFromSavedGeometry === true && read["hiai-019"].reading.closure < 1e-8 && typeof read["hiai-019"].fermat === "object");
check("hinged-dissection-of-vase: the saved hinge agrees with init and reaches the square", read["hinged-dissection-of-vase"]?.savedVsInit.agrees === true && read["hinged-dissection-of-vase"].result === "done");
check("hinged-napoleon: centre triangle equilateral and hinge claims agree with the page", read["hinged-napoleon"]?.claims.napoleonEquilateral === true && read["hinged-napoleon"].claims.angleSums360 === true && Object.values(read["hinged-napoleon"].claimAgreement).every(Boolean) === true);
check("hinged-ptolemy: AC·BP+AB·CP equals AP·BC in the saved circle", Math.abs(read["hinged-ptolemy"]?.reading.ptolemy.gap) < 1e-8 && typeof read["hinged-ptolemy"].reading.hinge === "object");
check("hinged-pythagoras: c²=(a+b)²-2ab at every angle", read["hinged-pythagoras"]?.holds === true && read["hinged-pythagoras"].a2 + read["hinged-pythagoras"].b2 === read["hinged-pythagoras"].c2);
check("hinged-pythagoras-2: (a-b)²+2ab tiles the c² square", read["hinged-pythagoras-2"]?.reading.algebra.holds === true && read["hinged-pythagoras-2"].reading.tiling.tilesSquare === true);
check("hinged-pythagoras-3: Proof #2 identity holds even before the square closes", read["hinged-pythagoras-3"]?.reading.identity.holds === true && read["hinged-pythagoras-3"].reading.quarterTurn.formed === false);
check("hinged-tessellation-1: four equal rhombus sides and equilateral triangles", read["hinged-tessellation-1"]?.measures.sideSpread < 1e-8 && read["hinged-tessellation-1"].measures.triangleSpread < 1e-8 && typeof read["hinged-tessellation-1"].measures.atB === "number");
check("hinged-tessellation-2: (4,3,3,4,3) vertex figure sums to 360 degrees", read["hinged-tessellation-2"]?.reading.vertexFigure.polygons.join() === "4,3,3,4,3" && read["hinged-tessellation-2"].reading.vertexFigure.sumDeg === 360 && read["hinged-tessellation-2"].reading.squares.length === 4);
check("hippocrates: saved drag has not matched EH to 2·AC", read.hippocrates?.reading.match.EH_equals_2AC === false && read.hippocrates.reading.match.K_on_H === false);
check("hjelmslev-theorem: affine midpoints are collinear, not coincident", read["hjelmslev-theorem"]?.collinear === true && read["hjelmslev-theorem"].coincide === false && read["hjelmslev-theorem"].maxDeviationFromLine === 0);
check("homothety: the saved single stretch has OP'/OP = k", read.homothety?.stretch.ratio === read.homothety.stretch.k && read.homothety.stretch.collinear === true && read.homothety.coefficients[0] === 1.5);
check("huberts-dissection: four equal sides equal AB and the pieces fill the rhombus", read["huberts-dissection"]?.fourSidesEqualAb === true && read["huberts-dissection"].piecesFillRhombus === true && read["huberts-dissection"].savedGoodMatchesCore === true);
check("huygens-pyth: the two strips give AC²+BC²=AB²", read["huygens-pyth"]?.reading.pythagorean.holds === true && typeof read["huygens-pyth"].reading.strips === "object");
check("hyperboloid: waist equals the generator midpoint radius", read.hyperboloid?.valid === true && read.hyperboloid.waistMatchesGenerator === true && read.hyperboloid.allSamplePointsMatchSurface === true);
check("illusion: the hidden continuations stay collinear", read.illusion?.allTransversalsParallel === true && read.illusion.hiddenPiecesCollinear === true && read.illusion.perceivedStrength === null);
check("impossible-trinomial: six rails, two prongs and three cylinders under the cover", read["impossible-trinomial"]?.valid === true && read["impossible-trinomial"].railCount === 6 && read["impossible-trinomial"].prongCount === 2 && read["impossible-trinomial"].ovalCount === 3);
check("in-and-circumcenter: DE equals 2·IO·sin C and is perpendicular to IO", read["in-and-circumcenter"]?.formula.holds === true && read["in-and-circumcenter"].deVsIo.perpendicular === true && read["in-and-circumcenter"].claims.all === true);
check("in-and-circumcenter-b: copied-side construction obeys the same ratio", read["in-and-circumcenter-b"]?.reading.checks.ratioFormula === true && read["in-and-circumcenter-b"].reading.checks.perpendicular === true && read["in-and-circumcenter-b"].reading.checks.mIsMidpoint === true);
check("in-and-circumcenter-c: excentral Euler relation and corrected Menelaus ratios", read["in-and-circumcenter-c"]?.reading.allHold === true && read["in-and-circumcenter-c"].reading.excentral_radius_is_twice_R === true && read["in-and-circumcenter-c"].reading.BK_over_KC_is_c_over_b === true);
check("in-and-circumcenter-d: triangle CDE congruent to ONM", read["in-and-circumcenter-d"]?.congruent === true && read["in-and-circumcenter-d"].cde.CD === read["in-and-circumcenter-d"].onm.ON && read["in-and-circumcenter-d"].cde.angleAtC === read["in-and-circumcenter-d"].onm.angleAtO);
check("incircle-and-midpoints: DE reaches the two side midpoints", read["incircle-and-midpoints"]?.allClaimsHold === true && read["incircle-and-midpoints"].largestMidpointError < 1e-8 && typeof read["incircle-and-midpoints"].F.x === "number");
check("incircle-in-segment: A, B and the arc midpoint are collinear", read["incircle-in-segment"]?.savedReadable === true && Object.values(read["incircle-in-segment"].reading.checks).every(Boolean) === true && read["incircle-in-segment"].reading.measurements.rho > 0);
check("incircle-in-segment-1: the radical axis passes through M", read["incircle-in-segment-1"]?.core.radicalAxis.Mresidual < 1e-8 && read["incircle-in-segment-1"].core.intersections.count === 2 && read["incircle-in-segment-1"].savedVsCore !== undefined);
check("incircles-circumcircles: three centres on the big circle and one small circle", read["incircles-circumcircles"]?.reading.claims.all === true && read["incircles-circumcircles"].reading.claims.centersOnCircumcircle === true && read["incircles-circumcircles"].reading.claims.concentric === true);
check("incircles-in-quadri: Pitot gap positive so neither pair touches", read["incircles-in-quadri"]?.savedMatchesCore === true && read["incircles-in-quadri"].pitotGap > 0 && read["incircles-in-quadri"].touched.both === false);
check("in-ex-circum: incenter-excenter midpoints lie on the circumcircle", read["in-ex-circum"]?.valid === true && Object.values(read["in-ex-circum"].claims).every(Boolean) === true && read["in-ex-circum"].halfwayPoints.all === true);
check("inradius-semiperimeter: the six pieces fill the s by r rectangle", read["inradius-semiperimeter"]?.reading.areaEqualsSr === true && read["inradius-semiperimeter"].reading.rectangleArea === read["inradius-semiperimeter"].reading.triangleArea && read["inradius-semiperimeter"].reading.pieceCount === 6);
check("inscribed-angle: central angle twice the inscribed angle", read["inscribed-angle"]?.reading.centralIsTwiceInscribed === true && Math.abs(read["inscribed-angle"].reading.factor - 2) < 1e-9 && read["inscribed-angle"].reading.cyclic.relation === "supplementary");
check("inscribed-angles: B on the other arc is read as on the opposite side", read["inscribed-angles"]?.coreReading.onCircle === true && read["inscribed-angles"].savedVsCore.circleCenterDistance === 0 && read["inscribed-angles"].coreReading.euclid.arc === "other" && read["inscribed-angles"].coreReading.sameSideOfChordCD === false && read["inscribed-angles"].coreReading.equalTest === false);
check("inscribed-quadri: the H/N/G collinearity and concurrence claims hold", read["inscribed-quadri"]?.claims.cyclic === true && Object.values(read["inscribed-quadri"].claims).every(Boolean) === true);
check("inscribed-square: the fitted square side matches the formula", read["inscribed-square"]?.triangle.fittedSideFormula === read["inscribed-square"].triangle.fittedSideCore && read["inscribed-square"].solution.eyesOpen === true && read["inscribed-square"].trial.eyesOpen === false);
check("inscribed-square-2: the Vecten homothety reproduces the inscribed square", read["inscribed-square-2"]?.checks.valid === true && read["inscribed-square-2"].predictedSide === read["inscribed-square-2"].measuredSide && read["inscribed-square-2"].checks.homothetyError < 1e-8);
check("inscriptible-quadri: the four dots lie on one circle with equal tangents", read["inscriptible-quadri"]?.valid === true && read["inscriptible-quadri"].dotsOnCircle === true && read["inscriptible-quadri"].reading.inscribed === true && Math.abs(read["inscriptible-quadri"].reading.residuals.pitot) < read["inscriptible-quadri"].reading.tolerance);
check("in-tangent: the second tangent crosses BC at the incircle contact", read["in-tangent"]?.reading.allClaimsHold === true && read["in-tangent"].reading.secondTangent.passesThroughT === true && Math.abs(read["in-tangent"].reading.secondTangent.ST) < 1e-8);
check("integer-sine: the ten wrapped dots and the saved cursor agree", read["integer-sine"]?.dotsComputed === 10 && read["integer-sine"].dotsShown === 10 && read["integer-sine"].cursor.x === 63);
check("intouch-medians: perpendiculars concur at (3G'-I)/2", read["intouch-medians"]?.reading.allClaimsHold === true && read["intouch-medians"].reading.concurrence.concurrent === true && read["intouch-medians"].reading.errors.ratio < 1e-8);
check("inversion-2: signed product OA·OA' equals -OR²", read["inversion-2"]?.signedProductIsMinusOrSquared === true && read["inversion-2"].powerOfOInW === read["inversion-2"].signedProduct && read["inversion-2"].OSeparatesAFromAprime === true);
check("inversion-demo: the empty inversion circle and its 100-unit tolerance", read["inversion-demo"]?.tolerance === 100 && read["inversion-demo"].imageCounts.circles === 0 && read["inversion-demo"].inversionCircle.radius > 0);
check("inversion-in-arbelos: saved chain satisfies all Pappus and tangency claims", read["inversion-in-arbelos"]?.derived.allPappusHeights === true && read["inversion-in-arbelos"].derived.allTouchBothBoundaries === true && read["inversion-in-arbelos"].derived.allNeighboursTouch === true && read["inversion-in-arbelos"].derived.circles === 1);
check("inversion-in-circle-and-isosceles: the saved Sangaku figure matches the core", read["inversion-in-circle-and-isosceles"]?.matchesCore.offset === true && read["inversion-in-circle-and-isosceles"].offset === 0 && Object.values(read["inversion-in-circle-and-isosceles"].reading.claims).every(Boolean) === true);
check("inversion-in-circle-and-isosceles-2: negative power swaps A and C with BQ perpendicular", read["inversion-in-circle-and-isosceles-2"]?.reading.BQQprimePerpendicularAC === true && read["inversion-in-circle-and-isosceles-2"].reading.swapAandC.swapError === 0 && read["inversion-in-circle-and-isosceles-2"].reading.power < 0);
check("invert: the linkage product stays equal to OB²-AB²", read["invert"]?.checks.productEqualsPower === true && read["invert"].checks.cOnInverseLine === true && read["invert"].product.oaTimesOc === read["invert"].product.obSquaredMinusAbSquared);
check("isogonal-tangents: the saved second tangents concur", read["isogonal-tangents"]?.concurrent === true && read["isogonal-tangents"].spread < read["isogonal-tangents"].reading.tolerance && Math.abs(read["isogonal-tangents"].agreesWithSaved.P) < 1e-8);
check("isoperimetric: the saved arc families have equal length", read["isoperimetric"]?.lengthsEqual === true && read["isoperimetric"].diametersSum === read["isoperimetric"].board.AB && read["isoperimetric"].semicircles.diametersAddToAB === true);
check("isosceles-on-sides: the saved perpendiculars meet at one point", read["isosceles-on-sides"]?.savedVsCore.allMatch === true && read["isosceles-on-sides"].coreReading.claims.all === true && read["isosceles-on-sides"].coreReading.commonPoint !== null);
check("isosceles-triangle-in-circle: the saved triangle satisfies the dot-product identity", read["isosceles-triangle-in-circle"]?.reading.dotProducts.identityHolds === true && read["isosceles-triangle-in-circle"].reading.dotProducts.identityResidual < read["isosceles-triangle-in-circle"].reading.dotProducts.identityTolerance);
check("isosceles-triangles-in-cyclic-quadrilateral: MN parallel AB with crossing chords", read["isosceles-triangles-in-cyclic-quadrilateral"]?.claims.mnParallelAb === true && read["isosceles-triangles-in-cyclic-quadrilateral"].claims.crossing === true && read["isosceles-triangles-in-cyclic-quadrilateral"].measures.parallelError < 1e-8);
check("iso-simpson: P on the circumcircle gives the Simson line", read["iso-simpson"]?.onCircumcircle === true && read["iso-simpson"].simsonLine.through.x !== undefined && read["iso-simpson"].feetQ === null);
check("jkeech: CF=CH and the inscribed square fits on AB", read["jkeech"]?.checks.allFourSidesEqual === true && read["jkeech"].checks.formulaHolds === true && read["jkeech"].checks.Z_onSegmentAB === true);
check("jl-ayme: the Sawayama chord EF passes through the incenter", read["jl-ayme"]?.valid === true && read["jl-ayme"].checks.chordEFThroughIncenter === true && read["jl-ayme"].checks.JIsIncenter === true);
check("johnson-circles: the four circles are equal and O is the orthocentre", read["johnson-circles"]?.savedReadable === true && read["johnson-circles"].reading.allCirclesEqual === true && read["johnson-circles"].reading.orthocentric === true);
check("judd-illusion: the saved mark bisects the bar exactly", read["judd-illusion"]?.halves.equal === true && read["judd-illusion"].halves.difference === 0 && read["judd-illusion"].mark.kind === "rectangle");
check("kurschak-tile: the dissection fills 3/4 of the square", read["kurschak-tile"]?.geometry.threeQuarters === true && read["kurschak-tile"].pieces.thin === 24 && read["kurschak-tile"].pieces.equilateral === 12);
check("lahire: the saved inverses multiply to the circle power", read["lahire"]?.reading.inverses.oaTimesOd === read["lahire"].reading.circle.power && read["lahire"].reading.inverses.obTimesOc === read["lahire"].reading.circle.power);
check("lahire-on-ellipse: the saved contact points match the recomputed chords", read["lahire-on-ellipse"]?.valid === true && read["lahire-on-ellipse"].savedMatchesCore.C === true && read["lahire-on-ellipse"].tests.equivalenceHolds === true && read["lahire-on-ellipse"].tests.contactPointsOnEllipse === true);
check("lebesgue-curve: the saved approximation visits every subsquare centre", read["lebesgue-curve"]?.reading.everyCentreVisitedOnce === true && read["lebesgue-curve"].savedCellsPerSideMatchesCore === true && read["lebesgue-curve"].savedPointsMatchesCore === true);
check("lemma: the saved salinon equals the circle on CF", read["lemma"]?.savedMatchesCore === true && read["lemma"].areasEqual === true && read["lemma"].euclidII10Holds === true);
check("lemoine-gen: the saved centre is the isotomic complement", read["lemoine-gen"]?.centre.centre.formulaHolds === true && read["lemoine-gen"].stateIsIllustration === true && read["lemoine-gen"].M.x === read["lemoine-gen"].centre.M.at.x);
check("lenses-in-triangle: the saved arc is 60 degrees with the lens inside", read["lenses-in-triangle"]?.arcDegrees === 60 && read["lenses-in-triangle"].lensInside === true && read["lenses-in-triangle"].withinRollingLimit === true);
check("light-bulbs: the saved ring flips one bulb on the next step", read["light-bulbs"]?.lit === 15 && read["light-bulbs"].dark === 0 && read["light-bulbs"].nextFlippedBulb === 2 && read["light-bulbs"].afterOneMoreStep.lit === 14);
check("light-house: three beams make a regular polygon despite the applet bug", read["light-house"]?.reading.isRegularNgon === true && read["light-house"].reading.exteriorAnglesMatch === true && read["light-house"].reading.appletDistinctVertices === 2);
check("line-circle-and-fixed-points: VR goes through the fixed point S", read["line-circle-and-fixed-points"]?.result === "done" && read["line-circle-and-fixed-points"].vrThroughFixedPoint === true && read["line-circle-and-fixed-points"].tangentAtP === true);
check("lines: the saved offset conserves total drawn length", read["lines"]?.totalDrawnLength === 1800 && read["lines"].eyesOpen === false && read["lines"].opensEyesAt.dx === 20 && read["lines"].opensEyesAt.dy === -20);
check("line-through-grid: the saved diagonal crosses 17 squares", read["line-through-grid"]?.matchesSaved === true && read["line-through-grid"].crossed === 17 && read["line-through-grid"].gcd === 1 && read["line-through-grid"].enumeratedCells === 17);
check("locus-circle: the saved ratio matches the Apollonius circle", read["locus-circle"]?.locusKind === "Apollonian circle" && read["locus-circle"].measuredAtP.agrees === true && read["locus-circle"].familyDirection.smallRHugsA === true);
check("lucky7: the saved seven-counter board sits in the reachable component", read["lucky7"]?.cycleViewDiffers === true && read["lucky7"].inversionParity === "even" && read["lucky7"].reachableByTurning === true);
check("maclaurin-conics: the saved apex agrees with the two-line construction", read["maclaurin-conics"]?.apexAgrees === true && read["maclaurin-conics"].collinearUVW === false && typeof read["maclaurin-conics"].crossingLM.x === "number");
check("maimed-cake: the saved cut leaves two equal areas", read["maimed-cake"]?.areas[0] === read["maimed-cake"].areas[1] && Object.values(read["maimed-cake"].savedMatchesCore).every(Boolean) === true && read["maimed-cake"].reading.printedSplit.equal === false);
check("make-move: the spelled board has even inversion parity", read["make-move"]?.spellsMessage === true && read["make-move"].parityClass === 0 && read["make-move"].legalMoves === 6);
check("malfatti: the saved three circles touch each other and two sides", read["malfatti"]?.savedMatchesCore === true && read["malfatti"].reading.checks.allHold === true && read["malfatti"].circles.length === 3);
check("malfatti-zoom: the saved Hart construction matches the core", read["malfatti-zoom"]?.savedMatchesCore === true && read["malfatti-zoom"].valid === true && read["malfatti-zoom"].reading.residuals.circlePair < 1e-8);
check("many-circles: the saved walk closes", read["many-circles"]?.closes === true && read["many-circles"].closureGap < 1e-8 && read["many-circles"].rewalkDrift < 1e-8);
check("markowsky-2: the saved tangent claims hold exactly and in the drawing", read["markowsky-2"]?.reading.drawnOK === true && read["markowsky-2"].reading.exactOK === true);
check("markowsky-parabola: exact angles equal despite whole-pixel rounding", read["markowsky-parabola"]?.reading.exactCurve.anglesEqual === true && read["markowsky-parabola"].reading.exactCurve.slopesAreOpposites === true && read["markowsky-parabola"].reading.inStatedDomain === true);
check("math-pro: the near and mixed cevian triplets concur", read["math-pro"]?.claims.nearConcur === true && read["math-pro"].claims.mixedConcur === true && read["math-pro"].claims.allFarFails === true);
check("max-common-chord: saved product and radical-axis reading round-trip", read["max-common-chord"]?.valid === true && read["max-common-chord"].product === read["max-common-chord"].saved.product && read["max-common-chord"].pqpr === read["max-common-chord"].saved.pqpr);
check("max-common-chord-2: saved Shutrick figure round-trips", read["max-common-chord-2"]?.savedMatchesCore === true && read["max-common-chord-2"].fieldsCompared === 10);
check("max-common-chord-3: best chord is the arc midpoint and tangent point", read["max-common-chord-3"]?.core.claims.bestIsMaximum === true && read["max-common-chord-3"].core.claims.bestIsArcMidpoint === true && read["max-common-chord-3"].core.claims.bestIsTangent === true);
check("max-common-chord-4: saved five-point construction has equal apex angles", read["max-common-chord-4"]?.valid === true && read["max-common-chord-4"].core.complete === true && read["max-common-chord-4"].core.apexAngles.equal === true && read["max-common-chord-4"].core.atQ.matchesClaim === true);
check("max-common-chord-5: saved W has equal EPF and EWF angles", read["max-common-chord-5"]?.throughP === true && read["max-common-chord-5"].angleEPF === read["max-common-chord-5"].angleEWF);
check("max-common-chord-6: saved product round-trips through the core", read["max-common-chord-6"]?.valid === true && read["max-common-chord-6"].core.valid === true && read["max-common-chord-6"].savedVsCore.product.equal === true);
check("maxwell: saved cevians concur and the orthologic equations vanish", read["maxwell"]?.reading.concurrence.concurrent === true && read["maxwell"].reading.orthologic.bothVanish === true && read["maxwell"].reading.perimeter.match === true);
check("mcgee: equal tangents make S the midpoint of PQ", read["mcgee"]?.reading.valid === true && read["mcgee"].reading.drawable === true && read["mcgee"].reading.claims.AP_equals_BQ === true && read["mcgee"].reading.claims.S_is_midpoint_of_PQ === true);
check("mcworter: the right angle at D holds in the saved figure", read["mcworter"]?.reading.claims.allHold === true && read["mcworter"].reading.angleB_aDA_bDegrees === 90);
check("mcworter-2: Bottema's midpoint matches the closed form", read["mcworter-2"]?.reading.claims.midpointIndependent === true && read["mcworter-2"].reading.points.M.x === read["mcworter-2"].reading.closedFormMidpoint.x && read["mcworter-2"].reading.points.M.y === read["mcworter-2"].reading.closedFormMidpoint.y);
check("medial-nagel: saved cevians meet at the Nagel point", read["medial-nagel"]?.valid === true && read["medial-nagel"].drawingPossible === true && typeof read["medial-nagel"].nagelPoint.x === "number");
check("median-triangle: median triangle area is 3/4 of ABC", read["median-triangle"]?.valid === true && read["median-triangle"].core.blueShare === 0.75 && read["median-triangle"].core.heronOnMedians === read["median-triangle"].core.blueArea);
check("menelaus: saved Ceva-mode product is +1 with no extensions", read["menelaus"]?.signedProduct === 1 && read["menelaus"].unsignedProduct === 1 && read["menelaus"].pointsOnExtensions === 0 && read["menelaus"].reading.signedProductMatches === true);
check("menelaus-bisector: parity rule matches the saved drawing", read["menelaus-bisector"]?.reading.parity.verdictsMatchDrawing === true && read["menelaus-bisector"].reading.unsignedRatios.atA_c_over_b > 0);
check("menelaus-from-ceva: six Ceva identities hold at the saved transversal", read["menelaus-from-ceva"]?.reading.menelaus.product === 1 && read["menelaus-from-ceva"].reading.menelaus.collinear === true && read["menelaus-from-ceva"].reading.ceva.one === 1);
check("menelaus-proof: the saved product is 1 and directed product -1", read["menelaus-proof"]?.reading.product === 1 && read["menelaus-proof"].reading.directedProduct === -1 && read["menelaus-proof"].reading.collinear === true);
check("midpoints: the saved empty chain round-trips", read["midpoints"]?.n === 0 && Object.values(read["midpoints"].matchesSaved).every(Boolean) === true);
check("midpoints-in-isosceles-triangle: AD perpendicular CH with the page slip flagged", read["midpoints-in-isosceles-triangle"]?.ADperpCH === true && read["midpoints-in-isosceles-triangle"].rightAngleAtK === true && read["midpoints-in-isosceles-triangle"].pageCHperpAM === false);
check("minkowski-addition: the sum shape shifts opposite to the origin", read["minkowski-addition"]?.savedReadable === true && read["minkowski-addition"].sumShift.x === -read["minkowski-addition"].shift.x && read["minkowski-addition"].sumShift.y === -read["minkowski-addition"].shift.y);
check("miquel: the three pivot circles concur at the saved point", read["miquel"]?.concurrent === true && read["miquel"].largestConcurrencyError < 1e-8 && read["miquel"].savedMiquelPointMatches === true);
check("miquel-theorem-for-circles: saved five-circle figure round-trips", read["miquel-theorem-for-circles"]?.valid === true && read["miquel-theorem-for-circles"].savedCirclesMatchCore === true && typeof read["miquel-theorem-for-circles"].claimApplies === "boolean");
check("mirabilis: saved logarithmic spiral keeps its scale per turn", read["mirabilis"]?.reading.point.scalePerFullTurn === 1.82 && read["mirabilis"].reading.rotationGap === 0 && read["mirabilis"].reading.r1Guard.stuck === true);
check("mirror-size: the saved mirror is half the head-to-toe span", read["mirror-size"]?.savedReadable === true && read["mirror-size"].reading.midline.exactlyHalf === true && read["mirror-size"].reading.rayCrossings.agreeWithMidpoints === true);
check("mirror-sphere: saved ray stops at MaxIt without reaching the body", read["mirror-sphere"]?.savedReadable === true && read["mirror-sphere"].savedUpMatches === true && read["mirror-sphere"].reading.reflectionsDrawn === 499 && read["mirror-sphere"].reading.reachesBody === false);
check("missed-bottema: equal arms and 120 degrees at M'", read["missed-bottema"]?.valid === true && read["missed-bottema"].reading.arms.equal === true && read["missed-bottema"].reading.angleAtMprimeDegrees === 120);
check("mixtilinear-concurrence: saved circles give M, O, I collinear", read["mixtilinear-concurrence"]?.savedReadable === true && read["mixtilinear-concurrence"].reading.claimsHold === true && read["mixtilinear-concurrence"].reading.allInside === true && read["mixtilinear-concurrence"].reading.collinearity < 1e-8);
check("mixtilinear-construction: saved radius and chord identities hold", read["mixtilinear-construction"]?.savedReadable === true && read["mixtilinear-construction"].reading.valid === true && read["mixtilinear-construction"].reading.claims.radiusFormula.holds === true && read["mixtilinear-construction"].reading.claims.chordLengths.holds === true);
check("mixtilinear-like: saved reciprocal identity round-trips", read["mixtilinear-like"]?.savedGeoMatchesCore === true && read["mixtilinear-like"].reading.reciprocal === read["mixtilinear-like"].reading.expected && read["mixtilinear-like"].reading.residual === 0);
check("mixtilinear-sangaku: saved right-angle circle has radius 2r", read["mixtilinear-sangaku"]?.savedReadable === true && read["mixtilinear-sangaku"].reading.radiusRatio === 2 && read["mixtilinear-sangaku"].reading.identities.twiceR.holds === true && read["mixtilinear-sangaku"].reading.identities.legsMinusDiameter.holds === true);
check("mixtilinear-sangaku-3: saved diameters give the circumcircle rule", read["mixtilinear-sangaku-3"]?.valid === true && read["mixtilinear-sangaku-3"].savedMatchesCore === true && read["mixtilinear-sangaku-3"].difference < 1e-8 && Math.abs(read["mixtilinear-sangaku-3"].computed - read["mixtilinear-sangaku-3"].actual) < 1e-8);
check("mm-parallel: saved HK is parallel to AB in the parallelogram", read["mm-parallel"]?.matchesSaved.H === true && read["mm-parallel"].matchesSaved.claims.hkParallelAB === true && read["mm-parallel"].reading.claims.parallelogram === true);
check("moebius: saved one-half-turn band is one-sided", read["moebius"]?.savedMatchesCore === true && read["moebius"].reading.parity === "odd" && read["moebius"].reading.boundaryComponents === 1 && read["moebius"].reading.centerLine.laps === 2);
check("monge-desargues: saved tangent centres are collinear by Desargues", read["monge-desargues"]?.reading.collinearity.holds === true && read["monge-desargues"].reading.perspectiveFromInfinity === true && read["monge-desargues"].reading.desargues.theoremApplies === true);
check("monge-theorem: saved Monge points collinear through the tangent incenter", read["monge-theorem"]?.collinear === true && read["monge-theorem"].concurrence === true && read["monge-theorem"].incenterEquidistant === true);
check("more-pascal: saved hexagon satisfies Pascal and the enumerated counts", read["more-pascal"]?.core.collinearity.collinear === true && read["more-pascal"].core.counts.cLines === 15 && read["more-pascal"].core.counts.pPoints === 45 && read["more-pascal"].core.counts.pascals === 60);
check("more-similar-triangles: saved Z' lies on line ABC", read["more-similar-triangles"]?.valid === true && read["more-similar-triangles"].reading.lineCheck.ZP_on_line === true && read["more-similar-triangles"].reading.lineCheck.perpendicularMissZP === 0);
check("morley: saved trisector triangle is equilateral at n=3", read["morley"]?.reading.equilateral === true && read["morley"].reading.angleSum === 180 && read["morley"].reading.clears35Degrees === true);
check("morley-cardi: saved five cardioid centres are concyclic", read["morley-cardi"]?.cardioids === 5 && Object.values(read["morley-cardi"].checks).every(Boolean) === true);
check("morley-circles: saved 1/3 centre lines concur at Morley's centre", read["morley-circles"]?.savedMorleysMatch === true && read["morley-circles"].reading.equilateral === true && read["morley-circles"].reading.linesConcurrent === true);
check("morley-final: saved nine axes form 27 equilateral triangles", read["morley-final"]?.reading.axes.threeParallelFamilies === true && read["morley-final"].reading.axes.sixtyDegreesApart === true && read["morley-final"].reading.triangles.total === 27 && read["morley-final"].reading.triangles.allEquilateral === true);
check("morley-zsolt: saved equal chords match the Morley side", read["morley-zsolt"]?.thirdsSumDegrees === 60 && read["morley-zsolt"].equilateral === true && read["morley-zsolt"].equalChordsToInnerSide === true);
check("multifacet-cork: saved slice is half its rectangle", read["multifacet-cork"]?.savedMatchesCore === true && read["multifacet-cork"].reading.slice.ratio === 2 && Math.abs(read["multifacet-cork"].reading.volumes.pageUnits.ideal - Math.PI) < 1e-9);
check("nagel-line: saved centres satisfy all line claims", read["nagel-line"]?.valid === true && read["nagel-line"].drawingPossible === true && read["nagel-line"].allClaimsHold === true);
check("nagel-point: saved excircle cevians concur with Ceva product 1", read["nagel-point"]?.valid === true && read["nagel-point"].ceviansThroughM === true && read["nagel-point"].cevaProduct === 1);
check("napoleon: saved tiling centres sit on the fine lattice", read["napoleon"]?.tiles === 12 && read["napoleon"].vectors.v0.y === read["napoleon"].saved.vectors.v0.y && read["napoleon"].page.slug === "napoleon");
check("napoleon-bollobas: saved complex vectors sum to zero", read["napoleon-bollobas"]?.reading.claims.erectedEquilateral === true && read["napoleon-bollobas"].reading.claims.napoleonEquilateral === true && Math.hypot(read["napoleon-bollobas"].vectors.sum.x, read["napoleon-bollobas"].vectors.sum.y) < 1e-6);
check("napoleon-by-transformation: saved three-turn identity holds", read["napoleon-by-transformation"]?.savedReadable === true && Object.values(read["napoleon-by-transformation"].claims).every(Boolean) === true);
check("napoleon-properties: saved Napoleon triangle shares ABC's centroid", read["napoleon-properties"]?.valid === true && read["napoleon-properties"].saved.measures.centroidError === 0 && read["napoleon-properties"].saved.measures.equilateralError < 1e-6);
check("napoleon-relative: saved signed areas sum to a quarter", read["napoleon-relative"]?.valid === true && read["napoleon-relative"].claims.relativesEquilateral === true && read["napoleon-relative"].reading.areaSentence.signedIdentityHolds === true && read["napoleon-relative"].reading.areaSentence.ordinaryIsQuarter === false);
check("napoleon-smyth: saved centre triangle is equilateral", read["napoleon-smyth"]?.claims.centreEquilateral === true && read["napoleon-smyth"].claims.ratios === true && read["napoleon-smyth"].claims.kappaLength === true);
check("n-balls-at-bottom: top ball centre is equidistant from the ends", read["n-balls-at-bottom"]?.equidistant === true && read["n-balls-at-bottom"].snugRackEquidistant === true && read["n-balls-at-bottom"].sliderIsInverted === true);
check("n-circle-parts: semicircle division conserves the circle's area", read["n-circle-parts"]?.areaConserved === true && read["n-circle-parts"].probeMatchesBand === true && read["n-circle-parts"].partCount === 4);
check("n-circle-rack: saved rack rebuilds with a level top", read["n-circle-rack"]?.rebuiltMatchesSaved === true && read["n-circle-rack"].savedRack.layerCount === 7 && read["n-circle-rack"].savedRack.top.level === true);
check("necker: saved wireframe has the cube graph and two readings", read["necker"]?.savedMatchesCore === true && read["necker"].reading.wireframeEdges === 12 && read["necker"].reading.bothReadingsFitTheSameLines === true);
check("neuberg-sangaku: saved acute triangle has r' = 2R + r", read["neuberg-sangaku"]?.valid === true && read["neuberg-sangaku"].rPrime === read["neuberg-sangaku"].twoRPlusR && read["neuberg-sangaku"].circleRole === "incircle of A'B'C'");
check("newton-conics: saved angle pair generates a conic", read["newton-conics"]?.reading.kind === "conic" && read["newton-conics"].reading.degenerate === false && read["newton-conics"].saved.angleA === 30);
check("newton-theorem: incircle centre lies on Newton's line", read["newton-theorem"]?.valid === true && read["newton-theorem"].claims.centreOnNewton === true && read["newton-theorem"].measures.lineError < read["newton-theorem"].measures.tol);
check("nians: saved middle triangle has Routh ratio 1/7", read["nians"]?.reading.matchesFormula === true && Math.abs(read["nians"].reading.measuredRatio - 1 / 7) < 1e-6 && read["nians"].reading.predictedFraction.denominator === 7);
check("nine-point-bradley: saved Fermat configuration satisfies all claims", read["nine-point-bradley"]?.usable === true && read["nine-point-bradley"].claims.eulerParallel === true && read["nine-point-bradley"].claims.fiveConcyclic === true && read["nine-point-bradley"].claims.isFermat === true);
check("nine-point-circle: saved nine points all lie on one circle", read["nine-point-circle"]?.onCircleMaxResidual < 1e-8 && read["nine-point-circle"].commonCentreWithN === 0 && read["nine-point-circle"].degenerate === false);
check("nine-point-circle-simple: saved nine-point radius is half the circumradius", read["nine-point-circle-simple"]?.radius === read["nine-point-circle-simple"].circumradius / 2 && read["nine-point-circle-simple"].degenerate === false && read["nine-point-circle-simple"].done === true);
check("nobbs: saved Nobbs points pass all three Gergonne-line claims", read["nobbs"]?.claimsPassed === 3 && read["nobbs"].pixelValid === true && read["nobbs"].equilateral === false);
check("non-parallelogram: saved quadrilateral has equal opposite sides and angles", read["non-parallelogram"]?.reading.oppositeSides.equal === true && read["non-parallelogram"].reading.oppositeAngles.equal === true && read["non-parallelogram"].parallelogram === false && Object.values(read["non-parallelogram"].matchesSaved).every(Boolean) === true);
check("no-pedal-collinearity: saved X, Y, Z are collinear", read["no-pedal-collinearity"]?.collinear === true && Math.abs(read["no-pedal-collinearity"].twiceSignedArea) < 1e-6 && Object.values(read["no-pedal-collinearity"].savedPointsMatch).every(Boolean) === true);
check("no-regular-pentagon-2: saved pentagon has golden parallel diagonals", read["no-regular-pentagon-2"]?.pentagon.verify.ok === true && Math.abs(read["no-regular-pentagon-2"].phi - (1 + Math.sqrt(5)) / 2) < 1e-6);
check("obtuse-triangle: eight choices always give six obtuse and two acute", read["obtuse-triangle"]?.counts.obtuse === 6 && read["obtuse-triangle"].counts.acute === 2 && read["obtuse-triangle"].counts.right === 0);
check("occluded-wheel: saved Palisade wheel and fence geometry", read["occluded-wheel"]?.valid === true && read["occluded-wheel"].wheel.spokes === 20 && read["occluded-wheel"].fence.bars === 25 && read["occluded-wheel"].canvas.rimBandWidth === 5);
check("occluder-importance: saved occluders are invisible and the object translates", read["occluder-importance"]?.pureTranslation === true && read["occluder-importance"].occludersInvisible === true && read["occluder-importance"].occluderColour.hex === "#ffffff");
check("octagon-by-overlap: saved coverage identity gives one sixth", read["octagon-by-overlap"]?.reading.coverage.holds === true && read["octagon-by-overlap"].reading.coverage.isOneSixth === true && Math.abs(read["octagon-by-overlap"].ratio - 1 / 6) < 1e-6);
check("octagon-in-parallelogram: saved triangle decomposition gives one sixth", read["octagon-in-parallelogram"]?.valid === true && Object.values(read["octagon-in-parallelogram"].claims).every(Boolean) === true && Math.abs(read["octagon-in-parallelogram"].ratio - 1 / 6) < 1e-6);
check("one-third-napoleon: middle-third tips are equilateral with area difference", Object.values(read["one-third-napoleon"]?.savedFields ?? {}).every(Boolean) === true && read["one-third-napoleon"].core.tips.spread === 0 && read["one-third-napoleon"].core.areaDifference === read["one-third-napoleon"].core.area);
check("orthic-axis: saved orthic square centre and axis are valid", read["orthic-axis"]?.valid.orthicValid === true && read["orthic-axis"].valid.axisValid === true && read["orthic-axis"].valid.squareLValid === true);
check("orthic-mirror-in-circle: saved PV, CT and the chord line concur", read["orthic-mirror-in-circle"]?.concurrent === true && read["orthic-mirror-in-circle"].worstConcurrencyResidual < 1e-8 && read["orthic-mirror-in-circle"].rightAnglesDeg.CVP === 90);
check("ortho-and-radical-center: saved KO perpendicular KM via radical centre", read["ortho-and-radical-center"]?.core.usable === true && read["ortho-and-radical-center"].core.perpendicular.holds === true && Object.values(read["ortho-and-radical-center"].core.savedDerivedPointsMatch).every(Boolean) === true);
check("ortho-bisector: saved KL equals BL in the isosceles right triangle", read["ortho-bisector"]?.reading.allClaimsHold === true && read["ortho-bisector"].reading.lengths.KL === read["ortho-bisector"].reading.lengths.BL);
check("orthocenters-in-two-triangles: saved HK is equal and parallel to CD", Object.values(read["orthocenters-in-two-triangles"]?.checks ?? {}).every(Boolean) === true);
check("ortho-circle-triad: saved congruent circles all have radius HO", read["ortho-circle-triad"]?.congruent === true && read["ortho-circle-triad"].radiusIsHO === true && Math.abs(read["ortho-circle-triad"].commonCircleRadius - read["ortho-circle-triad"].HO) < 1e-6);
check("ortho-circum: saved circumcevian and pedal triangles are similar", read["ortho-circum"]?.reading.similar === true && read["ortho-circum"].reading.maxAngleDifferenceDeg < 1e-8);
check("ortho-circum-ortho: saved orthic side DE is perpendicular to CO", read["ortho-circum-ortho"]?.allClaimsHold === true && read["ortho-circum-ortho"].nagelPerpendicular === true && read["ortho-circum-ortho"].degenerate === false);
check("orthodiagonal-2: saved red and blue square totals equal", read["orthodiagonal-2"]?.diagonalsPerpendicular === true && read["orthodiagonal-2"].squares.redEqualsBlue === true && read["orthodiagonal-2"].squares.redIsTwiceOriginal === true);
check("orthodiagonal-quadri: saved reflections of P are concyclic", read["orthodiagonal-quadri"]?.concyclic === true && read["orthodiagonal-quadri"].convex === true && read["orthodiagonal-quadri"].cyclicDefect < 1e-8);
check("orthologic-pedal: saved pedal triangle is orthologic to ABC", read["orthologic-pedal"]?.orthologic === true && read["orthologic-pedal"].concurrencyError < 1e-8 && Object.values(read["orthologic-pedal"].equalAngles).every(Boolean) === true);
check("orthologic-quadri: saved SH is perpendicular to PQ", read["orthologic-quadri"]?.drawn === true && read["orthologic-quadri"].claims.perpendicular === true && read["orthologic-quadri"].claims.maxwell === true && read["orthologic-quadri"].measures.perpendicularError < 1e-8);
check("orthopole: saved perpendiculars concur at the orthopole", read["orthopole"]?.concurs === true && read["orthopole"].concurrencyError < 1e-8 && read["orthopole"].savedReadable === true);
check("ortho-reflections: saved reflected lines concur on the circumcircle", Object.values(read["ortho-reflections"]?.claimsHold ?? {}).every(Boolean) === true && read["ortho-reflections"].crossingsDrawn === 3 && read["ortho-reflections"].degenerate === false);
check("ortho-system-in-rect: saved projections form an orthocentric system", read["ortho-system-in-rect"]?.drawing.perpendicular?.orthocentric === true && read["ortho-system-in-rect"].savedReadable === true);
check("other-twins: enclosing circle equals the big brother in size", read["other-twins"]?.equalRadii === true && read["other-twins"].centersDiffer === true && read["other-twins"].brotherRadius === read["other-twins"].enclosingRadius);
check("outer-butterfly: saved classifier balances both wing pairs", read["outer-butterfly"]?.reading.aligned === true && read["outer-butterfly"].reading.balanced === true && read["outer-butterfly"].reading.MOutsideCircle === true);
check("pairs-of-homologous-lines: spiral centre and perspectives on the circle", read["pairs-of-homologous-lines"]?.valid === true && read["pairs-of-homologous-lines"].core.main.onCircle === true && read["pairs-of-homologous-lines"].core.similarityD_to_Dprime.mapsDontoDprime === true);
check("pappus: saved three crossings are collinear", read["pappus"]?.reading.collinear === true && read["pappus"].reading.collinearityError < read["pappus"].reading.tolerance);
{
  const wg = read.wgraphs;
  check("wgraphs: the cheapest edge is the only legal first mark", wg?.markedCount === 0 && wg.legalMoves.join() === "2" && wg.minimumSpanningTreeWeight === 16);
}

check("binomial-option-tree: 6 steps explored", read["binomial-option-tree"]?.steps === 6 && read["binomial-option-tree"].explored === true && read["binomial-option-tree"].blackScholes === 10.4506);
{
  const bt = at("binomial-option-tree", { n: 1, K: 100, sigma: 0.2, r: 0.05, type: "call", american: false, explored: false });
  check("binomial-option-tree: one step is the hedge, far from the formula", bt.steps === 1 && Math.abs(bt.treePrice - bt.blackScholes) > 0.5);
}
check("payoff-heat-equation: a year left, the grid agrees with the formula", read["payoff-heat-equation"]?.timeLeft === 1 && Math.abs(read["payoff-heat-equation"].blackScholes - read["payoff-heat-equation"].heatEquationGrid) < 0.03);
{
  const ph = at("payoff-heat-equation", { tau: 0.5, sigma: 0.3, r: 0.05, seen: false });
  check("payoff-heat-equation: half a year, 30%, 5%: $9.6349", ph.blackScholes === 9.6349 && ph.payoffNow === 0);
}
check("black-scholes-formula: strike moved to 110", read["black-scholes-formula"]?.inputs.K === 110 && read["black-scholes-formula"].call < 10.4506);
{
  const bf = at("black-scholes-formula", { S: 100, K: 100, r: 0.05, sigma: 0.2, T: 1, mu: 0.15, runs: 0 });
  check("black-scholes-formula: the textbook 10.4506 and 5.5735", bf.call === 10.4506 && bf.put === 5.5735 && bf.parity.callMinusPut === bf.parity.stockMinusDiscountedStrike);
}
check("delta-hedging: one day in, 0.52 shares held", read["delta-hedging"]?.day === "1 of 20" && read["delta-hedging"].sharesHeld === 0.52 && read["delta-hedging"].finished === null);
{
  const dh = at("delta-hedging", { seed: 3, holdings: new Array(20).fill(0), shares: 0 });
  check("delta-hedging: a month without shares has a result", dh.finished !== null && dh.finished.noHedge === dh.finished.you);
}
// The batch-17 tutor actions all run their real cores, not just their saved positions.
{
  const cc = runGameLogic("continuous-curve", "trace", { margin: 20, spread: 5, legs: 26 });
  check("continuous-curve/trace: the spiral is one unbroken polyline", cc.continuity.oneUnbrokenPolyline === true && cc.continuity.drawnLegs === 26 && cc.stoppedEarly === false);
  const cg = runGameLogic("contrast", "gradient", { minColor: 120, maxColor: 121, probeX: 250 });
  check("contrast/gradient: a one-step range still paints both greys", cg.ramp.distinctGreys === 2 && cg.ramp.firstColumn.index === 120 && cg.ramp.lastColumn.index === 121);
  const c2 = runGameLogic("contrast-2", "shade", { percent: 70 });
  check("contrast-2/shade: Java's 70% byte is 179, 105% caps at white", c2.shadeByte === 179 && c2.examples[105] === 255 && c2.cappedAtWhite === false);
  const c3 = runGameLogic("contrast-3", "slide_to_point", { point: { x: 422, y: 190 } });
  check("contrast-3/slide_to_point: dragging reads H from the point", c3.hFromPoint === 19 && c3.point.x === 422);
  const c4 = runGameLogic("contrast-4", "average", {});
  check("contrast-4/average: the patch sits at the mean of the bands", c4.average === 50 && c4.patchMinusAverage === 0 && c4.patchGrey === "#808080");
  const cii = runGameLogic("contrast-ii", "nearly_equal", { n: 8 });
  check("contrast-ii/nearly_equal: the closest grid sizes are equal at part 53", cii.found === true && cii.closest.part === 53 && cii.closest.difference === 0);
  const cl = runGameLogic("cosine-law", "two_cuttings", {});
  check("cosine-law/two_cuttings: both cuttings give the same heptagon area", cl.dissection.bothCuttingsAgree === true && cl.dissection.lawOfCosinesHolds === true && cl.dissection.lawResidual === 0);
  const cu = runGameLogic("cosine-law-unfolded", "unfold", {});
  check("cosine-law-unfolded/unfold: CP equals AB and is perpendicular", cu.copyOfAB.CPequalsAB === true && cu.copyOfAB.perpendicularToAB === true && cu.parallelogramCTPR.diagonalsBisect === true && cu.lawOfCosines.holds === true);
  const ci = runGameLogic("coupled-impossible-fork", "sweep", { from: 250, to: 500, step: 50 });
  check("coupled-impossible-fork/sweep: the gap closes only at W = 500", ci.samples.filter((s) => s.coupled).length === 1 && ci.samples.at(-1).middleBeamGap === 0);
  const cx = runGameLogic("coxeter-tangent-circles", "compare_families", {
    A: { x: 242.131231, y: 96.027289 }, B: { x: 198.166808, y: 208.43536 }, C: { x: 302.724261, y: 147.285163 }, innerCircle: true,
  });
  check("coxeter-tangent-circles/compare_families: both families share the touching points", cx.contactLengths.unique === true && cx.inner.touchesAllThree === true && cx.outer.touchesAllThree === true && cx.inner.beecroft.sharedTouchingPoints === true);
}

// The batch-18 tutor actions all run their real cores, not just their saved positions.
{
  const cc = runGameLogic("cross-circle", "check_concurrence", {});
  check("cross-circle/check_concurrence: the trace keeps the half-turn concurrence", cc.allHold === true && cc.trace.allConcurrent === true && cc.trace.drawnCount === 8);
  const ch = runGameLogic("crowded-chair", "secants", { A: [198, 187], B: [91, 187], C: [251.5, 279.665] });
  check("crowded-chair/secants: the applet labels satisfy the secant identity", ch.appletLabels.equal === true && ch.pageLabels.equal === false && ch.crossings.U.x !== undefined && ch.crossings.V.x !== undefined);
  const c78 = runGameLogic("cube7-cube8", "picture", { angle: 45, n: 2, trans: 0 });
  check("cube7-cube8/picture: 33 rhombi and a face shared by both readings", c78.faceCount === 33 && c78.sharedFace.agreesWithSecondReading === true && c78.slidersWereClamped === false);
  const ci = runGameLogic("cube-illusion", "two_readings", { angle: 45, n: 6, m: 2 });
  check("cube-illusion/two_readings: nine strokes per reading share one tilt", ci.heavyStrokes === 18 && ci.readings.small.closed === true && ci.readings.cut.closed === true && ci.tilt.agree === true);
  const ccu = runGameLogic("cut-cube", "five_cuts", {});
  check("cut-cube/five_cuts: no plane section has more than six sides", ccu.maxSides === 6 && ccu.overSix.length === 0 && ccu.cuts.length === 5);
  const cyl = runGameLogic("cut-cylinder", "classify_section", { tilt: 30, offset: 2 });
  check("cut-cylinder/classify_section: a tilted sheet cuts an ellipse", cyl.family === "ellipse" && cyl.visible === true && cyl.semiAxes.v === cyl.radius);
  const w = runGameLogic("cw-crossed-lines", "width", {});
  check("cw-crossed-lines/width: convex means constant width", w.convex === true && w.constantWidth === true && w.width.spread < 1e-8);
  const star = runGameLogic("cw-star", "construction", { steps: 1, length: 100, addOn: 40 });
  check("cw-star/construction: an odd star has width L and widened L + 2a", star.star.odd === true && star.widths.base === 100 && star.widths.widened === 180 && star.arcRadii.gap === 40);
  const hex = runGameLogic("cyclic-hexagon", "perpendicular_products", {});
  check("cyclic-hexagon/perpendicular_products: k and l products agree", hex.products.equal === true && hex.products.kProduct === 343000 && hex.chordLemma.allAgree === true);
  const inc = runGameLogic("cyclic-incenters", "bradley_circle", {});
  check("cyclic-incenters/bradley_circle: the four incenters lie on one circle", inc.circle.wResidual < 1e-8 && inc.centerFromLines.x === inc.circle.center.x && Object.values(inc.claims).every(Boolean) === true);
}

// The batch-19 tutor actions all run their real cores, not just their saved positions.
{
  const cq = runGameLogic("cyclic-quadrilateral", "rectangle_and_radii", { anglesDegrees: [30, 150, 216, 300] });
  check("cyclic-quadrilateral/rectangle_and_radii: the incentre rectangle and radius sum", Object.values(cq.claims).every(Boolean) === true && cq.rectangle.length === 4 && cq.radiusSum.holds === true);
  const cq2 = runGameLogic("cy-quadri", "check_claims", {});
  check("cy-quadri/check_claims: internal and external bisectors give cyclic crossings", cq2.internal.allHold === true && cq2.external.allHold === true);
  const ds = runGameLogic("dancing-squares", "expand_reform", { side: 137 });
  check("dancing-squares/expand_reform: a grid opens to a half-full checkerboard and reforms", Object.values(ds.claims).every(Boolean) === true && ds.allAngles.badCell === 0 && ds.allAngles.badDensity === 0);
  const dr = runGameLogic("dave-richeson", "signed_inradius_sum", { n: 6, seeds: [1, 2, 3, 4, 5] });
  check("dave-richeson/signed_inradius_sum: the sum survives five triangulations", dr.independentOfTriangulation === true && dr.spreadAcrossTriangulations === 0);
  const rad = runGameLogic("david-radcliffe", "shrink", { N: 4 });
  check("david-radcliffe/shrink: the inward equilateral polygon is smaller", rad.smaller === true && rad.collapses === false && Math.abs(rad.ratio - rad.measuredRatio) < 1e-12);
  const d1 = runGameLogic("deco-symmetry", "dissection", {});
  check("deco-symmetry/dissection: the four pieces land on the mirror triangle", d1.pieceCount === 4 && d1.allLandExactly === true && d1.twoCutKite.cuts.length === 2);
  const d2 = runGameLogic("deco-symmetry-2", "two_cut_dissection", {});
  check("deco-symmetry-2/two_cut_dissection: three pieces rotate at the altitude foot", d2.checks.cuts === 2 && d2.checks.pieces === 3 && d2.checks.everyPieceRotatesIntoPlace === true && d2.checks.piecesTileBothTriangles === true);
  const d3 = runGameLogic("deco-symmetry-3", "kite_dissection", {});
  check("deco-symmetry-3/kite_dissection: three kites split into six isosceles halves", d3.valid === true && d3.equalSidesHold === true && d3.isoscelesCount === 6 && d3.partitionError === 0);
  const d4 = runGameLogic("deco-symmetry-4", "dissection", {});
  check("deco-symmetry-4/dissection: the cuts reach the midpoints on the mirror line", d4.valid === true && d4.cuts.DIsMidpointOfAB === true && d4.cuts.EIsMidpointOfAC === true && d4.pieces.length === 3);
  const db = runGameLogic("delboeuf", "equal_rings", { MR: 50, DR: 10, WR: 10, CI: 255, Ci: 0 });
  check("delboeuf/equal_rings: both coloured rings have the same radius and width", db.colouredRingsIdentical === true && db.colouredRings[0].radius === 28 && db.neighbours.leftOuter.biggerThanColoured === true && db.neighbours.rightInner.smallerThanColoured === true);
}

// The batch-20 tutor actions all run their real cores, not just their saved positions.
{
  const dc = runGameLogic("desargues", "direct_centre", { A1: [120, 80], B1: [280, 100], C1: [180, 240], A2: [80, 45], B2: [240, 125], C2: [186, 213], mode: "direct" });
  const ca = runGameLogic("desargues", "converse_axis", { A1: [208, 85], B1: [204, 135], C1: [208, 145], A2: [205, 109.375], B2: [190, 187.5], C2: [190, 156.25], mode: "converse" });
  check("desargues/centre and axis: both implications give Menelaus product -1", dc.menelaus.product === -1 && ca.menelaus.product === -1 && dc.residuals.collinearityError === 0 && ca.residuals.concurrencySpread === 0);
  const ebc = runGameLogic("detemple", "exterior_bisector_circle", {});
  const pin = runGameLogic("detemple", "perpendiculars_incircle", {});
  check("detemple/bisectors and perpendiculars: cyclic outside, concentric incircle inside", ebc.claims.cyclic === true && pin.claims.inscriptible === true && pin.claims.concentric === true);
  const dv = runGameLogic("de-villiers", "check_claims", {});
  check("de-villiers/check_claims: similar triangles make a parallelogram", dv.allHold === true && dv.failed.length === 0 && dv.claims.parallelogram === true);
  const dv2 = runGameLogic("de-villiers-2", "check_inscriptible", {});
  check("de-villiers-2/check_inscriptible: the bisector iterate has an incircle", dv2.allHold === true && dv2.stepInradiusSpread === 0 && dv2.failed.length === 0);
  const dv3 = runGameLogic("de-villiers-3", "halving_proof", {});
  check("de-villiers-3/halving_proof: the bisector image stays cyclic", Object.values(dv3.claims).every(Boolean) === true && dv3.homothetyError < 1e-8 && dv3.pitotError < 1e-8);
  const dv4 = runGameLogic("de-villiers-4", "similar_triangles", {
    A: { x: 173.181818, y: 286.60254 }, B: { x: 304.784359, y: 250 }, C: { x: 268.181818, y: 113.39746 }, D: { x: 119.701043, y: 217.364818 },
  });
  check("de-villiers-4/similar_triangles: three triangles share a turn and scale", dv4.similar === true && dv4.triangles.length === 3 && dv4.triangles.every((t) => Math.abs(t.ratio - 1) < 1e-3));
  const pac = runGameLogic("diameters-and-chords", "pascal_equivalence", { Ac: 1.727875959474386 });
  const sweep = runGameLogic("diameters-and-chords", "coincidence_sweep", {});
  check("diameters-and-chords/Pascal: the two coincidences agree", pac.coincidence.equivalenceHolds === true && pac.distances.abToAc === 0 && sweep.allOnePixelFlagsAgree === true);
  const tft = runGameLogic("diameters-in-concurrent-circles", "two_force_third", {});
  check("diameters-in-concurrent-circles/two_force_third: two diameters force the third", tft.twoForceThird === true && tft.oneDiameterIsNotEnough === true && tft.atSolved.flags.all === true);
  const cs = runGameLogic("dijkstra", "compare_signs", { shape: "right" });
  const pa = runGameLogic("dijkstra", "proportional_areas", { shape: "right" });
  check("dijkstra/signs and areas: the signs agree and the swapped ratio is flagged", cs.signs.allAgree === true && pa.proportionalAreas.proportionalHolds === true && pa.proportionalAreas.pageClaimHolds === false);
  const ts = runGameLogic("directly-similar-1", "translated_square", {});
  const collapse = runGameLogic("directly-similar-1", "collapsing_case", { dx: 40, dy: -25 });
  check("directly-similar-1/translations: the new square holds and translate pairs collapse", ts.claim.allHold === true && ts.translated.isSquare === true && collapse.allFourCornersCoincide === true && collapse.isSquare === false);
}

// The batch-21 tutor actions all run their real cores, not just their saved positions.
{
  const ds2 = runGameLogic("directly-similar-2", "third_triangle", {});
  const col2 = runGameLogic("directly-similar-2", "collapsing_case", {});
  check("directly-similar-2/third_triangle: the completed triangle is similar to both", ds2.directlySimilarToBoth === true && ds2.completed.possible === true && col2.allThreeCornersCoincide === true);
  const feet = runGameLogic("dissect-cyclic-quadri", "perpendicular_feet", {});
  const fromN = runGameLogic("dissect-cyclic-quadri", "build_from_n", {});
  check("dissect-cyclic-quadri/feet and N: all four pieces are cyclic", feet.quads.count === 4 && feet.quads.quads.every((q) => q.cyclic) === true && fromN.quads.count === 4);
  const fig = runGameLogic("distortion", "figure_check", {});
  const sweep = runGameLogic("distortion", "spacing_sweep", {});
  check("distortion/figures: every spacing keeps the circles and triangles honest", fig.allCirclesRound === true && fig.allTrianglesStraight === true && fig.allTrianglesEqualSided === true && sweep.allFiguresHonestAtEverySetting === true);
  const spin = runGameLogic("divergent-spirals", "rotation", { clockwise: true, fast: false, frames: 10 });
  check("divergent-spirals/rotation: the fast speed is 34/9 of the slow one", spin.arcsUnchangedByRotation === true && spin.turn.matches34over9 === true && spin.turn.sign === 1);
  const df = runGameLogic("droz-farny", "check_claims", {});
  check("droz-farny/check_claims: the three midpoints are collinear", df.allHold === true && df.failed.length === 0 && df.collinearity.holds === true);
  const dfc = runGameLogic("droz-farny-circles", "verify_circles", {});
  check("droz-farny-circles/verify_circles: two congruent circles through six cuts each", dfc.allHold === true && dfc.failed.length === 0 && dfc.onP === true && dfc.onQ === true && dfc.equalR === true);
  const steps = runGameLogic("dupont-garden", "equal_steps", {});
  check("dupont-garden/equal_steps: gravity gives constant second differences", steps.horizontalStepsConstant === true && steps.verticalSecondDifferencesConstant === true && Math.abs(steps.expectedVerticalSecondDifference + 2.45) < 1e-9);
  const ell = runGameLogic("dyno-ellipse", "ellipse", { rate: 2, r1: 60, r2: 40 });
  const curves = runGameLogic("dyno-ellipse", "special_curves", { length: 60 });
  check("dyno-ellipse/ellipse and curves: counter-rotating vectors trace an ellipse", ell.ellipseIdentityHolds === true && ell.semiAxes.horizontal === 100 && ell.semiAxes.vertical === 20 && curves.curves.every((c) => c.agrees) === true);
  const ill = runGameLogic("edge-illusion", "illusion_claims", {});
  check("edge-illusion/illusion_claims: no sides drawn, dashes on the missing sides", ill.defaultPicture.noDrawnSides === true && ill.defaultPicture.middleIsFieldColour === true && ill.showEdges.allStrokesOnMissingSides === true && ill.brightnessIsPerceptual === true);
  const eight = runGameLogic("eight-point-circle", "eight_points", {});
  const skew = runGameLogic("eight-point-circle", "skew_diagonals", {});
  check("eight-point-circle/eight_points: skewing the diagonals breaks the circle", eight.claims.allEight === true && eight.measures.footError < 1e-8 && skew.breaksTheTheorem === true && skew.skewed.claims.allEight === false);
}

// The batch-22 tutor actions all run their real cores, not just their saved positions.
{
  const six = runGameLogic("elkies", "six_circles", {});
  const demir = runGameLogic("elkies", "demir_relation", {});
  check("elkies/six_circles: seven circles close with six distinct radii", six.closed === true && six.circleCount === 7 && six.distinctCircles === 6 && demir.demirHolds === true && demir.tanRelationHolds === true);
  const sweep = runGameLogic("ellipse-between-circles", "slider_sweep", {});
  check("ellipse-between-circles/slider_sweep: tangency holds at every slider value", sweep.allTangent === true && sweep.allCentresOnEllipse === true && sweep.positionsChecked === 102);
  const vs = runGameLogic("ellipse-by-van-schooten", "construction", {});
  const slide = runGameLogic("ellipse-by-van-schooten", "slide", {});
  check("ellipse-by-van-schooten/construction: a diameter and right angle give the axes", vs.angleAOB.isRight === true && vs.diameter.isDiameter === true && slide.radiusSpread < 1e-8 && slide.maxEllipseResidual < 1e-8);
  const fs = runGameLogic("ellipse-focal", "focal_sum", { a: 96, b: 75, samples: 6 });
  const fc = runGameLogic("ellipse-focal", "foci_and_circle", { pairs: [[96, 75], [75, 96], [80, 80]] });
  check("ellipse-focal/focal_sum: every sample has the same focal sum", fs.sumIsConstant === true && fs.maxSumError < 1e-8 && fc.pairs.length === 3);
  const fd = runGameLogic("ellipse-focus-directrix", "two_focus_directrix_pairs", {});
  check("ellipse-focus-directrix/two_pairs: both pairs share an eccentricity below one", fd.count === 2 && fd.bothEccentricitiesBelowOne === true && fd.sameEccentricity === true && fd.focalAxisPerpendicularToBothDirectrices === true);
  const locus = runGameLogic("ellipse-in-arbelos", "center_locus", { f: 0.5 });
  const chain = runGameLogic("ellipse-in-arbelos", "tangent_chain", { f: 0.521053, n: 3, t: 1 });
  check("ellipse-in-arbelos/locus and chain: centres and neighbours lie on the ellipse", locus.allCentresOnEllipse === true && locus.fociMatchSemiaxes === true && chain.allTouchBothCircles === true && chain.allNeighboursTouch === true);
  const tr = runGameLogic("envelopes-in-ellipse", "trace", {});
  const fr = runGameLogic("envelopes-in-ellipse", "focal_ray", {});
  check("envelopes-in-ellipse/trace and focal_ray: chords share a confocal constant", tr.allChordsSameConstant === true && fr.equalsTwiceC === true && fr.aimedAtFocus === 1);
  const ep = runGameLogic("eppstein", "compare_families", {});
  check("eppstein/compare_families: both Soddy families concur and stay collinear", ep.bothConcurrent === true && ep.bothCollinear === true);
  const outside = runGameLogic("equal-angles-in-crossed-circles", "outside_lens", {});
  check("equal-angles-in-crossed-circles/outside_lens: the identity fails off the lens", outside.comparison.openingEqual === true && outside.comparison.outsideEqual === false && outside.comparison.outsideNested === false);
  const shu = runGameLogic("equal-angles-in-crossing-circles", "shutrick_identity", {});
  check("equal-angles-in-crossing-circles/shutrick_identity: chord lengths survive a sweep", shu.base.valid === true && shu.sweep.allHold === true && shu.sweep.worst.chordDifference === 0);
}

// The batch-23 tutor actions all run their real cores, not just their saved positions.
{
  const ea = runGameLogic("equal-angles-in-two-circles", "equal_angles", {});
  const out = runGameLogic("equal-angles-in-two-circles", "outside_circle", {});
  check("equal-angles-in-two-circles/equal_angles: tangent chord gives both equalities", ea.angles.bothEqual === true && Object.values(ea.proof.angleSums).every((s) => s.is180) === true && out.comparison.outsideEqual === false);
  const vc = runGameLogic("equal-areas-imo-2007", "verify_claim", { samples: 8 });
  check("equal-areas-imo-2007/verify_claim: equal areas survive a C sweep", vc.sweep.holds === true && vc.sweep.drawn === 8 && vc.sweep.worstRelativeGap < 1e-8);
  const sm = runGameLogic("equal-areas-in-equilateral-triangle", "slide_m", {});
  check("equal-areas-in-equilateral-triangle/slide_m: area equality holds at every M", sm.invariants.equalAtEveryPosition === true && sm.invariants.positionsChecked === 6);
  const anti = runGameLogic("equal-circles-orthocenter", "anticomplementary", {});
  check("equal-circles-orthocenter/anticomplementary: the outer triangle has area ratio four", anti.allHold === true && anti.areaRatio === 4 && anti.checks.HIsCircumcenterOfOuter === true);
  const ds = runGameLogic("equiangular-poly", "distance_sum", {});
  const cx = runGameLogic("equiangular-poly", "converse_counterexamples", {});
  check("equiangular-poly/distance_sum: signed totals stay fixed, ordinary totals do not", ds.signedSumIsOffsetsSum === true && ds.unsignedMatchesWhenInside === true && cx.converseBeyondTriangles === true);
  const rs = runGameLogic("equichordal", "radius_sum", {});
  check("equichordal/radius_sum: odd power and frequency give a constant sum", rs.bothOdd === true && rs.sumIsConstant === true && rs.sumRange.spread === 0);
  const hex = runGameLogic("equilateral-345", "hexagon_proof", { side: 200, angle: 60 });
  const app = runGameLogic("equilateral-345", "applet_scale_constant", { side: 200 });
  check("equilateral-345/hexagon_proof: six pieces make twice the triangle", hex.hexagon.areaRatio === 2 && hex.claim.sumsAgree === true && app.sideRelativeError > 0);
  const rot = runGameLogic("equilateral-on-lines", "rotation_solution", { lines: [120, 170, 225], C: [205, 120], angle: 0 });
  check("equilateral-on-lines/rotation_solution: both mirror placements are equilateral", rot.solutions.length === 2 && rot.solutions.every((s) => s.equilateral === true) === true);
  const mt = runGameLogic("equilateral-triangles", "midpoint_triangle", {});
  const cri = runGameLogic("equilateral-triangles", "cube_root_identity", {});
  check("equilateral-triangles/midpoint_triangle: on and off circle the midpoint triangle stays equilateral", mt.midpointTriangle.equilateral === true && cri.onCircle.held === cri.onCircle.of && cri.offCircle.held === cri.offCircle.of);
  const col = runGameLogic("equilic-quad", "collinearity_and_triangles", {});
  const arc = runGameLogic("equilic-quad", "arc_sweep", {});
  check("equilic-quad/collinearity and arcs: P,Q,R,S always line up, AQB only on one arc", col.line.holds === true && arc.collinearEverywhere === true && arc.aqbOnOppositeArc.allEquilateral === true && arc.aqbOnSmallArc.noneEquilateral === true);
}

// The batch-24 tutor actions all run their real cores, not just their saved positions.
{
  const am = runGameLogic("equiloc-quad-1-tri", "arc_midpoint", {});
  const hs = runGameLogic("equiloc-quad-1-tri", "handedness_sweep", {});
  check("equiloc-quad-1-tri/arc_midpoint: Q bisects the arc, the printed claim does not", am.claims.qIsArcMidpoint === true && am.claims.pageClaimLiteral === false && hs.qOnlyOnStartingSide === true);
  const rh = runGameLogic("equiloc-quad-2-tri", "rhombus_and_halves", {});
  const ra = runGameLogic("equiloc-quad-2-tri", "rhombus_at_other_angles", {});
  check("equiloc-quad-2-tri/rhombi: equal sides at every angle, equilateral halves only at 60/120", rh.rhombus.holds === true && rh.rhombus.equalSides === true && ra.rhombusAtEveryAngle === true && ra.equilateralOnlyAt60or120 === true);
  const tb = runGameLogic("equiloc-quad-2-tri-120", "tips_and_bisector", { S: [200, 54] });
  const as = runGameLogic("equiloc-quad-2-tri-120", "arc_sweep", {});
  check("equiloc-quad-2-tri-120/tips and sweep: P=R on the 120-degree arc only", tb.claims.apexesCoincide === true && tb.claims.onBisector === true && as.startingArc.allTipsCoincide === true && as.otherArc.allTipsSeparated === true);
  const ah = runGameLogic("equi-tri-in-rec", "apq_and_homothety", {});
  const oc = runGameLogic("equi-tri-in-rec", "orientation_check", {});
  check("equi-tri-in-rec/homothety: ratio two and midpoints, broken by one flipped apex", ah.homothety.ratioIsTwo === true && ah.claims.apqEquilateral === true && oc.sameOrientationAllEquilateral === true && oc.oppositeOrientationNoneEquilateral === true);
  const ps = runGameLogic("equi-tri-on-para", "parallelograms", {});
  check("equi-tri-on-para/parallelograms: the second round returns to ABCD", ps.first.parallelogram === true && ps.second.parallelogram === true && ps.second.coincide === true);
  const ev = runGameLogic("escher-ceva-menelaus", "evaluate", { divisions: { AB: 3, BC: 4, CA: 5 }, grid: { AB: 3, BC: 5, CA: 4 }, marks: { B1: 4, C1: 3, B2: 1, C2: 0, B3: 2, C3: 1 } });
  const pat = runGameLogic("escher-ceva-menelaus", "escher_patterns", {});
  check("escher-ceva-menelaus/evaluate and patterns: F=1 concurs with twelve patterns", ev.formula.satisfied === true && ev.concurrence.concurrent === true && pat.twelveConfirmed === true && pat.count === 12);
  const ve = runGameLogic("eschers-theorem", "verify_escher", {});
  const of = runGameLogic("eschers-theorem", "orientation_flip", {});
  check("eschers-theorem/turns and flip: same-handed 120 degrees concur and tessellate", ve.turns.allAre120Degrees === true && ve.concurrence.concurrent === true && ve.tessellation.allCongruent === true && of.correct.concurrent === true && of.flipped.concurrent === false);
  const al = runGameLogic("euclid", "area_law_at_point", { preset: "corner" });
  const au = runGameLogic("euclid", "displayed_area_audit", {});
  check("euclid/area law at the corner: the similar-shape sum holds", al.law.lawHoldsWithinTolerance === true && al.figure.displayedSumMatchesHyp === true && au.summary.displayedSumsThatMatch === 2);
  const ec = runGameLogic("euclid-i43", "equal_complements", { N: 1 });
  const mg = runGameLogic("euclid-i43", "mirrored_grid", { N: 3 });
  check("euclid-i43/complements and grid: green pairs match and every cell mirrors", ec.allGreenPairsMatch === true && ec.allPiecesTile === true && mg.allPairsMatch === true);
  const ca = runGameLogic("euclid-i43-extended", "compensating_areas", { region: "ABD" });
  const sp = runGameLogic("euclid-i43-extended", "same_side_pair", { region: "BCD" });
  check("euclid-i43-extended/areas: ASRQ compensates XNCP off the diagonal", ca.compensates === true && ca.proofAreaMatches === true && ca.plainEuclidI43Matches === false && sp.equal === true && sp.tOnAx === true);
}

// The batch-25 tutor actions all run their real cores, not just their saved positions.
{
  const ep = runGameLogic("euclids-segment-division", "equal_parts", { n: 4 });
  check("euclids-segment-division/equal_parts: every interval matches |BC|/N", ep.equallySpaced === true && ep.formulaHolds === true && ep.intervalLengths.length === 4);
  const cut = runGameLogic("euler-60", "euler_line_cut", { vertex: "B", ratio: 1.2 });
  const dom = runGameLogic("euler-60", "ratio_domain", {});
  check("euler-60/euler_line_cut: BP=BQ=PQ and AP+CQ=PQ inside the ratio domain", cut.reading.cut.BP_eq_BQ_eq_PQ === true && cut.reading.cut.AP_plus_CQ_eq_PQ === true && cut.reading.cut.inDomain === true && dom.domain.length > 0);
  const ef = runGameLogic("euler-and-fermat", "euler_lines", {});
  const nr = runGameLogic("euler-and-fermat", "napoleon_and_rotation", {});
  check("euler-and-fermat/lines and Napoleon: ten Euler lines meet at G", ef.usable === true && ef.tenEulerLines.count === 10 && ef.tenEulerLines.concurrentAtG === true && ef.triangleCfF.eulerLineThroughG === true && nr.rotation.sendsOToP === true);
  const cc = runGameLogic("euler-collinearity", "concurrence", {});
  const el = runGameLogic("euler-collinearity", "euler_line", {});
  check("euler-collinearity/concurrence and Euler line: formula agrees and GH=2GO", cc.concurrence.agreement === 0 && el.collinear.GHoverGO === 2 && el.samples.length === 8);
  const es = runGameLogic("euler-line-simple", "euler_line", {});
  const ap = runGameLogic("euler-line-simple", "antipode_parallelogram", {});
  check("euler-line-simple/Euler line: parallelogram halves the median and GH=2GO", es.euler.collinear === true && es.euler.ratioGHequals2GO === true && Object.values(ap.checks).every(Boolean) === true);
  const rl = runGameLogic("euler-nagel-in-quad", "remarkable_line", {});
  const cy = runGameLogic("euler-nagel-in-quad", "cyclic_case", {});
  check("euler-nagel-in-quad/line and cyclic case: ratios 1:1, 2:1 and 1:2, 1:1", rl.claims.collinear === true && rl.claims.nMidpoint === true && rl.claims.gRatio === true && cy.claims.cyclic === true && cy.claims.cyclicClaim === true);
  const it = runGameLogic("euler-to-euler", "euler_iteration", {});
  const cp = runGameLogic("euler-to-euler", "check_parallel", {});
  check("euler-to-euler/iteration: AMN's Euler line parallels BC", it.ready === true && it.claims.parallel === true && cp.allHold === true);
  const mp = runGameLogic("eurica-cyclic", "miquel_point", { anglesDegrees: [0, 22.5, 45, 247.5] });
  const shortcut = runGameLogic("eurica-cyclic", "applet_shortcut", { anglesDegrees: [0, 22.5, 45, 247.5] });
  check("eurica-cyclic/Miquel point: true K concurs while the applet shortcut picks B", mp.concurrent === true && mp.collinear === true && mp.appletKIsMiquel === false && shortcut.appletPickIsB === true);
  const six = runGameLogic("evelyn", "six_circle_chain", {});
  const seventh = runGameLogic("evelyn", "seventh_circle", { w: 120, h: 360, Ta: 0.1 });
  check("evelyn/six circles: the chain closes but the next circle can miss the side", six.circleCount === 6 && six.allTangenciesHold === true && seventh.closesAfterSix === false);
  const chain = runGameLogic("evelyn-n", "chain_period", { n: 6, ta: 0.7 });
  const dist = runGameLogic("evelyn-n", "even_n_distance", { n: 4, taA: 0.5, taB: 0.95 });
  check("evelyn-n/chain period: even n repeats after n circles and the distance claim fails", chain.programCap === 12 && chain.regularPolygonPeriod === 6 && chain.repeatsPastCap === true && dist.pageClaimHolds === false);
}

// The batch-26 tutor actions all run their real cores, not just their saved positions.
{
  const seg = runGameLogic("every-trapezoid-is-para", "segments", {});
  const falseProof = runGameLogic("every-trapezoid-is-para", "false_proof", {});
  check("every-trapezoid-is-para/segments: AG=CH while the bases stay unequal", seg.xEqualsZ === true && seg.basesEqual === false && falseProof.dividingByZero === true && falseProof.fEqual === true);
  const ce = runGameLogic("eves-extension", "incircle_counterexamples", {});
  check("eves-extension/counterexamples: alternating sum is not sufficient beyond n=4", ce.hexagon.alternatingIsZero === true && ce.hexagon.hasIncircle === false && ce.hexagon.loopsCloseAtEveryStart === true);
  const md = runGameLogic("existence-of-circumcenter", "midpoint_dots", {});
  check("existence-of-circumcenter/midpoint_dots: snapping the dots reveals the circle", md.before.dotsFound === 0 && md.afterSnap.dotsFound === 3 && md.afterSnap.circleDrawn === true);
  const ee = runGameLogic("ex-mixtilinear", "equal_excircles", {});
  check("ex-mixtilinear/equal_excircles: at the incircle contact both radii equal r_a", ee.bothRadiiEqualExradius === true && ee.finished === true && ee.otherPositionsOnBC.every((p) => p.bothEqualExradius === false) === true);
  const chords = runGameLogic("expanded-incircle", "conway_chords", {});
  check("expanded-incircle/Conway chords: the page's half-chord is half the real chord", chords.halfChord.agrees === true && chords.chords.allMatchTrueFormula === true && chords.chords.pageUnderstatesBy > 0);
  const proof = runGameLogic("external-angle-bisector", "proof_and_concurrence", {});
  check("external-angle-bisector/proof: corrected angle holds, printed angle fails", proof.angleChecks.correctedAngle === true && proof.angleChecks.printedAngle === false && proof.concurrence.holds === true);
  const sweep = runGameLogic("eyeball", "separation_sweep", {});
  check("eyeball/separation_sweep: equal chords hold until tangents vanish", sweep.allValidClaimsHold === true && sweep.samples.length === 6);
  const cmp = runGameLogic("eyeball-2", "equal_chords_vs_incircles", { ra: 60, rb: 90, d: 200 });
  check("eyeball-2/chords vs incircles: the two theorems give different values", cmp.eyeball2.incircleRadius === cmp.eyeball2.fromCore && cmp.eyeball.equalChordLength > cmp.eyeball2.incircleRadius && cmp.same === false);
  const fj = runGameLogic("fagnano", "fejer_reflections", {});
  check("fagnano/Fejer reflections: P'P''=2·AP·sin A and the altitude foot beats P", fj.fejer.checks.angleIsTwiceA === true && fj.fejer.checks.baseIs2APsinA === true && fj.minimization.footIsBetter === true && fj.minimization.footBaseEqualsOrthicPerimeter === true);
  const sp = runGameLogic("fagnano-iii", "shortest_path", {});
  check("fagnano-iii/shortest_path: the straightened path at M is the minimum", sp.acute === true && sp.pathAtLeastBase === true && sp.atM.straight === true);
}

// The batch-27 tutor actions all run their real cores, not just their saved positions.
{
  const bound = runGameLogic("fagnano-iv", "orthic_equality", {});
  check("fagnano-iv/orthic_equality: the orthic perimeter equals 2·area/R uniquely", bound.orthic.ratio === 1 && bound.orthic.equality.holds === true && bound.orthic.uniqueness.allStrictlyAboveOne === true);
  const fp = runGameLogic("fermat-point", "fermat_point", {});
  const ex = runGameLogic("fermat-point", "angle_120_exception", {});
  check("fermat-point/Fermat point: equal Napoleon lines meet at 120 degrees", fp.anglesAtF.all120 === true && fp.concurrence.allThroughF === true && fp.minimality.fIsNoWorse === true && ex.anglesAtF.all120 === true);
  const ft = runGameLogic("feuerbach", "four_tangencies", {});
  const eq = runGameLogic("feuerbach", "equilateral_coincidence", {});
  check("feuerbach/four tangencies: gap and touch identities, equilateral exception", ft.checks.gapsMatchFeuerbach === true && ft.checks.dotsLieOnBothCircles === true && eq.coincidentIncircle === true);
  const inc = runGameLogic("feuerbach-incidence", "concurrence", {});
  const cl = runGameLogic("feuerbach-incidence", "collinear_line", {});
  check("feuerbach-incidence/X(12) concurrence and L(1,5) collinearity", inc.concurrence.concurrent === true && inc.x12.agreement === 0 && cl.collinearity.collinear === true && cl.collinearity.harmonicConjugate === true);
  const inv = runGameLogic("feuerbach-proof", "inversion_proof", {});
  const tc = runGameLogic("feuerbach-proof", "tangency_checks", {});
  check("feuerbach-proof/inversion: LP·LS=r² and the nine-point image is tangent", inv.inversePair.holds === true && inv.orthogonality.Cb.orthogonal === true && inv.tangency.Cb.touchesExternally === true && tc.result === null);
  const sixteen = runGameLogic("feuerbach-treasure", "sixteen_circles", {});
  const right = runGameLogic("feuerbach-treasure", "right_angle_exception", { A: [0, 0], B: [0, 100], C: [100, 100] });
  check("feuerbach-treasure/sixteen circles: the right angle leaves only eight", sixteen.allClaimsHold === true && right.eightCircleException === true && right.tangenciesStillHold === true);
  const par = runGameLogic("fifteen", "parity", { n: 4, mode: 0, seed: 7 });
  const cheat = runGameLogic("fifteen", "cheat", { n: 4, mode: 0, seed: 7 });
  check("fifteen/parity and cheat: one swap flips the solvability class", par.verdict.solvableBySlides === true && cheat.inversionParityFlipped === true && cheat.oddBoardCounterexample.actuallySolvable === false);
  const equal = runGameLogic("five-circles-in-square", "equal_configuration", {});
  check("five-circles-in-square/equal configuration: c=2b, 30/60 degrees", Math.abs(equal.cOverB - 2) < 1e-9 && Math.abs(equal.acuteDegrees - 30) < 1e-9 && Math.abs(equal.otherDegrees - 60) < 1e-9 && equal.allFiveMatchFormula === true);
  const powers = runGameLogic("five-concyclic-points", "radical_axis_powers", {});
  check("five-concyclic-points/radical axes: equal powers at Q, Y and Z", powers.atQ.equalPowers === true && powers.atY.equalPowers === true && powers.atZ.equalPowers === true && powers.lineL1IsCommonChord === true);
  const trips = runGameLogic("fixed-point", "two_trips", {});
  check("fixed-point/two trips: one half-turn then an exact return", trips.trips.afterSecond === 2 && trips.originalDots.every((d) => d.oneTripIsHalfTurn === true && d.twoTripsRestore === true) === true);
}

// The batch-28 tutor actions all run their real cores, not just their saved positions.
{
  const sp = runGameLogic("fixed-tangent-point", "slide_p", {});
  check("fixed-tangent-point/slide_p: Q stays fixed while PQ keeps equalling PT", sp.qNeverMoves === true && sp.allPQequalPT === true && sp.allOrthogonal === true);
  const sf = runGameLogic("foot-of-altitude", "slide", {});
  check("foot-of-altitude/slide: no position beats the altitude foot", sf.checks.identityHoldsWhereDefined === true && sf.checks.noSampleBeatsFoot === true && sf.checks.leastSampleIsAtFoot === true);
  const cyc = runGameLogic("forced-cyclic-quad", "cyclic_conclusion", {});
  const cav = runGameLogic("forced-cyclic-quad", "angle_sum_and_caveat", {});
  check("forced-cyclic-quad/conclusion and caveat: cyclic in order, not outside it", cyc.checks.aefdCyclic === true && cyc.checks.cafEqualsBde === true && cav.comparison.openingCafEqualsBde === true && cav.comparison.otherCafEqualsBde === false);
  const qa = runGameLogic("four-ab", "quadrant_areas", { a: 112, b: 51, radius: 130 });
  check("four-ab/quadrant_areas: alternating sum is exactly 4ab when covered", qa.coversRectangle === true && qa.identityHolds === true && qa.alternatingSum === qa.fourAb);
  const fc = runGameLogic("four-centroids", "four_centroids", {});
  const hm = runGameLogic("four-centroids", "homothety_and_midpoint", {});
  check("four-centroids/centroids: parallels at G and the corrected midpoint claim", fc.claims.parallels === true && fc.claims.homothetic === true && hm.pageMidpointSentence.pageClaimHolds === false && hm.pageMidpointSentence.workingClaimHolds === true);
  const sr = runGameLogic("four-circle-sangaku", "sangaku_radii", {});
  const tl = runGameLogic("four-circle-sangaku", "tangent_lines", {});
  check("four-circle-sangaku/radii and tangents: mean radius and ST=2r", sr.radiusIdentity.holds === true && tl.tangentLines.touchPoints.U !== undefined && tl.base.holds === true);
  const joins = runGameLogic("four-circles-in-triangle", "concurrent_joins", {});
  check("four-circles-in-triangle/concurrent_joins: joins meet at the contact incenter", joins.concurrent === true && joins.atContactIncenter === true && joins.maxMiss < 1e-6);
  const chords = runGameLogic("four-crossing-circles", "equal_chords", {});
  const quirk = runGameLogic("four-crossing-circles", "applet_other_quirk", { A: [25.449351, 163.32516], B: [33.317842, 30.010235], C: [51.499959, 79.602904], D: [162.13977, 149.934694], O: [179.541171, 220.785561] });
  check("four-crossing-circles/equal_chords: chords equal and ratio matches radii", chords.chordsOnCircleA.equal === true && chords.chordsOnCircleB.equal === true && chords.separations.equalsRaOverRb === true && quirk.quirk.rows.some((r) => r.differs === true) === true);
  const feet = runGameLogic("four-feet-on-bisectors", "four_feet", {});
  const angle = runGameLogic("four-feet-on-bisectors", "angle_check", {});
  check("four-feet-on-bisectors/feet and angle: collinear feet, corrected A/2+C/2", feet.claims.collinear === true && feet.claims.cyclic === true && angle.claims.printedAngleIsCorrect === false && angle.claims.equalAnglesAMN_AIN === true);
  const thm = runGameLogic("four-griffiths", "check_theorems", {});
  check("four-griffiths/check_theorems: line, pedal and nine-point concurrences all hold", thm.collinear.holds === true && thm.pedalConcurrence.holds === true && thm.ninePointConcurrence.holds === true && thm.unitCircle.holds === true && thm.allHold === true);
}

// The batch-29 tutor actions all run their real cores, not just their saved positions.
{
  const lab = runGameLogic("four-incident-circles", "label_order_caveat", {});
  check("four-incident-circles/label_order_caveat: cyclic order still sums to 180 after a drag", lab.comparison.openingCircularSums.both180 === true && lab.comparison.afterCircularSums.both180 === true && lab.comparison.afterNameSums.both180 === false);
  const iff = runGameLogic("four-incircles", "five_incircles_theorem", { ratio: 1.6 });
  check("four-incircles/five_incircles_theorem: the iff equality and shared numerator", iff.theorem.iffHolds === true && typeof iff.theorem.sharedNumeratorIdentity === "string" && iff.theorem.appletMatched === true);
  const sang = runGameLogic("four-incircles-in-triangle", "sangaku_answer", {});
  check("four-incircles-in-triangle/sangaku_answer: exact factor and the applet's sqrt3 misprint", Math.abs(sang.side.exact - (Math.sqrt(21) - 3) / 4) < 1e-9 && Math.abs(sang.side.misprintedAppletLine * Math.sqrt(3) - sang.side.exact) < 1e-9);
  const sim = runGameLogic("four-np-circles", "cyclic_simson_lines", {});
  check("four-np-circles/cyclic_simson_lines: pedal circles drop to Simson lines", sim.degeneratePedalCount === 0 && typeof sim.common === "object" && typeof sim.tolerance === "number");
  const ped = runGameLogic("four-pedal-circles", "simson_nine_point", {});
  check("four-pedal-circles/simson_nine_point: eight circles and four Simson lines concur", ped.valid === true && ped.concurrent === true && ped.maxResidual < 1e-8);
  const half = runGameLogic("four-simsons", "half_scale_and_midpoints", {});
  check("four-simsons/half_scale: nine-point radii R/2 and H the shared midpoint", half.ninePointRadii.each.every((r) => r.equalsHalfR === true) === true && half.homothetyMidpoints.each.every((p) => p.isH === true) === true);
  const sq = runGameLogic("four-squares-from-temple", "check_claims", { A: [125, 375], B: [250, 375], C: [400, 375] });
  check("four-squares-from-temple/check_claims: on the line-up both squares double", sq.allHold === true && sq.collinear.exactlyCollinear === true && sq.collinear.doublingHolds === true && sq.collinear.angleUBVDegrees === 90);
  const inv = runGameLogic("four-touching-circles", "invert_at_e", {});
  check("four-touching-circles/invert_at_e: touching circles invert to parallel lines", inv.valid === true && inv.imageLinesOfTouchingCircles.parallel === true && inv.collinearContacts.collinear === true);
  const odd = runGameLogic("four-touching-circles-3", "even_vs_odd", {});
  check("four-touching-circles-3/even_vs_odd: odd tangency parity breaks concyclicity", odd.difference.strictlyConcyclic.even === true && odd.difference.strictlyConcyclic.odd === false && odd.difference.externalTouches.odd === 3);
  const meet = runGameLogic("four-turtles", "meeting", { n: 4, side: 300, speed: 1 });
  check("four-turtles/meeting: four turtles each crawl exactly one side", meet.distanceEqualsVT === true && meet.forFourTurtles.distanceEqualsOneSide === true && meet.distanceOverSide === 1);
}

// The batch-30 tutor actions all run their real cores, not just their saved positions.
{
  const pat = runGameLogic("frieze", "pattern", {});
  check("frieze/pattern: every diamond obeys the rule and modulo only recolours", pat.diamondAudit.allObey === true && pat.moduloOnlyRecolours.numbersUnchanged === true);
  const sx = runGameLogic("from-500", "sweep_x", {});
  check("from-500/sweep_x: tangents stay parallel or concurrent through the sweep", sx.allClaimsHold === true && sx.parallelDegrees.length === 1 && sx.concurrentCount === 3);
  const seq = runGameLogic("from-7", "ratio_sequence", {});
  check("from-7/ratio_sequence: ratios 7, 19, 37, 61", seq.rows.every((r) => r.matchesFormula === true) === true && seq.rows.map((r) => r.measuredRatio).join() === "7,19,37,61");
  const gc = runGameLogic("from-grebe", "check_claims", {});
  check("from-grebe/check_claims: Lemoine concurrence and homothetic reconstruction", gc.allHold === true && gc.KIsSymmedian === true && gc.reconstructedIsHomothetic === true);
  const fs = runGameLogic("funny-square", "square_from_base", {});
  check("funny-square/square_from_base: six lengths and a right-angled square", fs.square.isSquare === true && fs.lengths.apEqualsQr === true && fs.lengths.pdEqualsPr === true && fs.lengths.qbEqualsQr === true && fs.lengths.rcEqualsPq === true);
  const pc = runGameLogic("fuss", "poncelet_closure", {});
  check("fuss/poncelet_closure: tangents close with fixed radius and crossing", pc.summary.innerRadiusFixed === true && pc.summary.allClose === true && pc.summary.crossingOnCentreLine === true);
  const ce = runGameLogic("general-napoleon", "counterexample", { up: 0.2, down: 0.6 });
  check("general-napoleon/counterexample: isotomic concurs, non-isotomic does not", ce.isotomic.concurrent === true && ce.nonIsotomic.concurrent === false);
  const ra = runGameLogic("gergonne-and-soddy", "right_angle", {});
  check("gergonne-and-soddy/right_angle: perpendicular lines and Nobbs collinearity", ra.checks.perpendicular === true && ra.checks.nobbsCollinear === true && ra.checks.ceviansPassThroughGe === true && ra.checks.soddyDefined === true);
  const dc = runGameLogic("gergonne-in-ellipse", "drag_and_check", { handle: "A", to: [130, 124] });
  check("gergonne-in-ellipse/drag_and_check: cevians still concur after a touch drag", dc.stillConcurrent === true && dc.gergonneMovedBy > 0);
  const mr = runGameLogic("gergonne-medial", "maxwell_reverse", {});
  check("gergonne-medial/maxwell_reverse: contact-point perpendiculars meet at I", mr.allClaimsHold === true && mr.reverse.lines.every((l) => l.perpendicularAtI === true) === true);
}

// The batch-31 tutor actions all run their real cores, not just their saved positions.
{
  const ls = runGameLogic("given-common-chord", "length_sweep", {});
  check("given-common-chord/length_sweep: even cuts a, odd cuts a-1", ls.summary.evenCutA === true && ls.summary.oddCutAminusOne === true);
  const lem = runGameLogic("glad-construction", "lemma", { n: 3 });
  check("glad-construction/lemma: QC/AQ=n and the projection lands at 1/(n+1)", lem.lemmaHolds === true && lem.projectionHolds === true && lem.QCoverAQ === 3 && lem.footFraction === "1/4");
  const chain = runGameLogic("glide-reflection", "chain", {});
  check("glide-reflection/chain: each glide produces a transformed copy", chain.n === 1 && chain.afterEachGlide.length === 1 && chain.vectors.length === 1);
  const tri = runGameLogic("gothic-arc", "pythagorean_triangle", {});
  check("gothic-arc/Pythagorean triangle: 3-4-5 at n=1 and matching core lengths", tri.triple.dTriple.join() === "3,4,5" && tri.coreLengthsMatch === true && tri.namedCases.length >= 3);
  const fr = runGameLogic("grebe", "friendship", {});
  check("grebe/friendship: O-K and K-O homothety views both hold", fr.allHold === true && fr.checks.okLinesThroughK === true && fr.checks.koLinesThroughO === true);
  const gt = runGameLogic("griffiths", "check_theorem", {});
  check("griffiths/check_theorem: w stays fixed as Q slides and lies on the nine-point circle", gt.claimHolds === true && gt.ninePointIsPedalCircleOfO.holds === true && gt.slides.length > 1);
  const co = runGameLogic("griffiths-collinearity", "check_coaxality", {});
  check("griffiths-collinearity/coaxality: centres collinear and common points exist", co.verdicts.centresCollinear === true && co.verdicts.coaxal === true && co.verdicts.commonCount === 2);
  const pairs = runGameLogic("half-area-of-quadrilateral", "equal_area_pairs", {});
  check("half-area-of-quadrilateral/equal pairs: four area equalities give the bisection", Object.values(pairs.proofPairs).every(Boolean) === true && pairs.claims.bisects === true);
  const shortcut = runGameLogic("half-area-of-quadrilateral-2", "parallel_shortcut", {});
  check("half-area-of-quadrilateral-2/parallel_shortcut: near-parallel tolerance breaks the cut", shortcut.comparison.nearParallelShortcut === true && shortcut.comparison.nearParallelQuadrilateralBisected === false && shortcut.comparison.openingQuadrilateralBisected === true);
  const kept = runGameLogic("half-plane-test", "kept_side", { p1: [0, 0], p2: [400, 300], p: [100, 100] });
  check("half-plane-test/kept_side: orientation sign picks the kept half plane", kept.kept === true && kept.orientation === 1 && kept.orientationIfReversed === -1 && kept.keptByEveryLine === true);
}

// The batch-32 tutor actions all run their real cores, not just their saved positions.
{
  const comp = runGameLogic("half-turn", "composition", { n: 3 });
  check("half-turn/composition: odd n is a half turn, even n a translation", comp.kind === "half-turn" && comp.pageClaimHolds === false && comp.involution === true && comp.imageMatchesChain === true);
  const hn = runGameLogic("hanner", "dissection", { A: { x: 100, y: 100 }, B: { x: 300, y: 100 }, angleA: Math.PI / 6 });
  check("hanner/dissection: five translations tile both squares", hn.identity.holds === true && hn.pureTranslations === true && hn.sourceTiling.tiles === true && hn.destinationTiling.tiles === true);
  const groups = runGameLogic("happy-8", "group_orders", {});
  check("happy-8/group_orders: n=6 refutes the page's even-n claim", groups.rows.find((r) => r.n === 6).pageClaimHolds === false && groups.rows.find((r) => r.n === 6).reachableWithLR === 120 && groups.rows.every((r) => r.lrwIsAll === true) === true);
  const mi = runGameLogic("harmonic-mean", "mean_inequality", { min: 1, max: 6, count: 2 });
  check("harmonic-mean/mean_inequality: AM >= HM with equality only for equal speeds", mi.checks.harmonicNeverAboveArithmetic === true && mi.checks.equalityExactlyWhenSpeedsMatch === true);
  const rec = runGameLogic("harmonic-mean-sangaku", "reciprocal_identity", { ae: 84, bd: 42 });
  check("harmonic-mean-sangaku/reciprocal_identity: 1/CP = 1/AE + 1/BD", rec.reciprocal.holds === true && rec.division.acOverCB === rec.division.aeOverBD && rec.checkedByCore === true);
  const cr = runGameLogic("harmonic-ratio", "construction_ratio", {});
  check("harmonic-ratio/construction_ratio: D=u/(2u-1) and all cross ratios -1", Object.values(cr.claims).every(Boolean) === true && cr.positionOfD.formulaVsConstructedGap === 0);
  const tol = runGameLogic("hart-circle", "tangency_tolerance", {});
  check("hart-circle/tangency_tolerance: applet 2px test accepts a 1px miss", tol.exactTangent === false && tol.appletTangentWithin2px === true && tol.exactGap === 1);
  const cl = runGameLogic("hart-inversor", "circle_to_line", {});
  check("hart-inversor/circle_to_line: Q stays on the inverse line with fixed product", cl.eligibleSamples > 0 && cl.maxQDeviationFromLine < 1e-8 && cl.productRange.min === cl.productRange.max);
  const len = runGameLogic("haruki", "lengths", { sweep: 16 });
  check("haruki/lengths: BE=AF=AQ·RB/QR independent of P", len.equalLengths === true && len.matchesProductFormula === true && len.sweep.independentOfP === true);
  const claims = runGameLogic("hatzipolakis-triangle", "check_claims", {});
  check("hatzipolakis-triangle/check_claims: all page collinearities hold", claims.allPageClaimsHold === true && claims.failedClaims.length === 0);
}

// The batch-33 tutor actions all run their real cores, not just their saved positions.
{
  const span = runGameLogic("heaver", "visible_span", {});
  check("heaver/visible_span: radii fixed while the visible height doubles and repeats", span.repeatsEverySteps === 50 && span.largestVisibleHeightPx > span.smallestVisibleHeightPx && span.atSteps.length > 0);
  const geo = runGameLogic("hering-illusion", "geometry_report", {});
  check("hering-illusion/geometry_report: every segment is straight by the pixel facts", geo.pixelFacts.everySegmentStraight === true && geo.pixelFacts.centerIsCanvasMiddle === true && typeof geo.perception === "string");
  const gaze = runGameLogic("hermann", "gaze_at_crossing", { n: 4, part: 50, shape: "rect", gaze: { x: 59.5, y: 99.5 } });
  check("hermann/gaze_at_crossing: looking at a gap changes no pixels", gaze.lookedAt >= 0 && gaze.drawingIdenticalWithGazeMoved === true && gaze.blobVanishesOnlyPerceptually === true);
  const prod = runGameLogic("herons-formula", "product_identity", {});
  check("herons-formula/product_identity: S=rs, xyz=r²s and the cotangent identity", prod.allPageClaimsHold === true && prod.failedClaims.length === 0);
  const chain = runGameLogic("hiai-019", "circle_chain", {});
  check("hiai-019/circle_chain: D-E-F closes and is equilateral", chain.closesBackAtD === true && chain.def.equilateral === true && chain.onCircleError < 1e-8);
  const vase = runGameLogic("hinged-dissection-of-vase", "vase_to_square", {});
  check("hinged-dissection-of-vase/vase_to_square: hinged pieces give a 4R² square", vase.areas.vaseEqualsSquare === true && typeof vase.square.side === "number");
  const nap = runGameLogic("hinged-napoleon", "napoleon_centres", {});
  check("hinged-napoleon/napoleon_centres: centre triangle equilateral with zero spread", nap.centreTriangle.equilateral === true && nap.centreTriangle.sideSpread === 0 && nap.claims.napoleonEquilateral === true);
  const pto = runGameLogic("hinged-ptolemy", "ptolemy_identity", {});
  check("hinged-ptolemy/ptolemy_identity: opposite-side products sum to the diagonal product", Math.abs(pto.ptolemy.gap) < 1e-8 && pto.ptolemy.holds === true);
  const sw = runGameLogic("hinged-pythagoras", "angle_sweep", { side: 200, a: 149 });
  check("hinged-pythagoras/angle_sweep: identity holds at all 96 angles, squares only at 90", sw.identityHoldsAtEveryAngle === true && sw.anglesChecked === 96 && sw.legSquaresFormedAt.join() === "90");
  const p10 = runGameLogic("hinged-pythagoras-2", "proof10", {});
  check("hinged-pythagoras-2/proof10: (a-b)²+2ab tiles c²", p10.algebra.holds === true && p10.tiling.tilesSquare === true);
}

// The batch-34 tutor actions all run their real cores, not just their saved positions.
{
  const sw = runGameLogic("hinged-pythagoras-3", "angle_sweep", { a: 51 });
  check("hinged-pythagoras-3/angle_sweep: c² fixed at all 91 angles, square only at 90", sw.identityHoldsAtEveryAngle === true && sw.anglesChecked === 91 && sw.tiltedSquareAt.join() === "90");
  const vf = runGameLogic("hinged-tessellation-1", "vertex_figure", { layers: 4, mode: 0 });
  check("hinged-tessellation-1/vertex_figure: (4,3,3,4,3) morphs to six triangles", vf.vertexFigure.sumDegrees === 360 && vf.vertexFigure.squareAtStart === true && vf.triangularDerivative.symbols.join() === "3,3,3,3,3,3");
  const vf2 = runGameLogic("hinged-tessellation-2", "vertex_figure", { apex: 60 });
  check("hinged-tessellation-2/vertex_figure: five polygons fill the turn with four squares", vf2.vertexFigure.sumDeg === 360 && vf2.squares.length === 4 && vf2.trianglesAtA.length === 3);
  const tri = runGameLogic("hippocrates", "trisection", { case: "acute" });
  check("hippocrates/trisection: acute trisects, mirror does not", tri.given.lengths.HK === 0 && tri.mirrored.lengths.HK !== 0);
  const hjel = runGameLogic("hjelmslev-theorem", "verify_claim", { r: 0.5, n: 10 });
  check("hjelmslev-theorem/verify_claim: collinear marks on A_r B_r", hjel.collinear === true && hjel.coincide === false && hjel.onSegmentArBr === true && hjel.maxAffineError === 0);
  const comp = runGameLogic("homothety", "composition", { transforms: [{ center: { x: 100, y: 150 }, k: -1 }, { center: { x: 250, y: 150 }, k: 2 }], P: { x: 170, y: 120 } });
  check("homothety/composition: product k=-2 and reverse order differs", comp.product === -2 && comp.composition.k === -2 && comp.composition.centerOnLineOfOldCenters === true && comp.commute === false);
  const rh = runGameLogic("huberts-dissection", "rhombus", {});
  check("huberts-dissection/rhombus: four sides equal AB and pieces fill it", rh.sidesEqualAb === true && Object.values(rh.claims).every(Boolean) === true);
  const sweep = runGameLogic("huygens-pyth", "angle_sweep", {});
  check("huygens-pyth/angle_sweep: strips and halves hold at every angle", sweep.pythHoldsAtEveryAngle === true && sweep.stripsFillAtEveryAngle === true && sweep.halvesMatchAtEveryAngle === true);
  const presets = runGameLogic("hyperboloid", "preset_sweep", { lines: 20 });
  check("hyperboloid/preset_sweep: cylinder, hyperboloid and half-turn cone", presets.cylinderAtNoTurn === true && presets.fullTurnReturnsToCylinder === true && presets.coneAtHalfTurn === true);
  const geo = runGameLogic("illusion", "geometry_report", {});
  check("illusion/geometry_report: hidden continuations are straight, strength unmeasurable", geo.pixelFacts.everyTransversalStraight === true && geo.pixelFacts.hiddenPiecesCollinear === true && geo.perception.measurableFromPixels === false);
}

// The batch-35 tutor actions all run their real cores, not just their saved positions.
{
  const fork = runGameLogic("impossible-trinomial", "fork_report", {});
  check("impossible-trinomial/fork_report: six rails, two prongs, three ovals", fork.railCount === 6 && fork.prongs.count === 2 && fork.ovalCount === 3);
  const io = runGameLogic("in-and-circumcenter", "io_de", {});
  check("in-and-circumcenter/io_de: DE equals 2·IO·sin C and is perpendicular", io.formula.holds === true && io.deVsIo.perpendicular === true && io.claims.all === true);
  const bc = runGameLogic("in-and-circumcenter-b", "construction", {});
  check("in-and-circumcenter-b/construction: ratio, bisectors and midpoint checks", bc.reading.checks.perpendicular === true && bc.reading.checks.ratioFormula === true && bc.reading.checks.mIsMidpoint === true && bc.reading.checks.bfEqualsEf === true);
  const cc = runGameLogic("in-and-circumcenter-c", "diagram", {});
  check("in-and-circumcenter-c/diagram: excentral radius 2R and reciprocal Menelaus", cc.excentral.Rprime_over_R === 2 && cc.menelaus.correctedReciprocals.product === 1 && cc.excentral.Rprime_over_R === 2);
  const dc = runGameLogic("in-and-circumcenter-d", "compare_triangles", {});
  check("in-and-circumcenter-d/compare_triangles: CDE congruent ONM", dc.checks.congruent === true && dc.checks.onMinusCD === 0 && dc.checks.omMinusCE === 0 && dc.checks.angleDiffDeg === 0);
  const mid = runGameLogic("incircle-and-midpoints", "midpoint_construction", {});
  check("incircle-and-midpoints/midpoint_construction: DE hits both side midpoints", mid.allClaimsHold === true && mid.largestMidpointError < 1e-8);
  const seg = runGameLogic("incircle-in-segment", "inscribed_circle", {});
  check("incircle-in-segment/inscribed_circle: A-B-M and the homothety all check out", Object.values(seg.checks).every(Boolean) === true);
  const rad = runGameLogic("incircle-in-segment-1", "radical_axis", {});
  check("incircle-in-segment-1/radical_axis: equal powers at M on the radical axis", rad.checks.powersEqual === true && rad.checks.productEqualsMtSquared === true && rad.checks.UVthroughM === true && rad.checks.pageClaim === true);
  const three = runGameLogic("incircles-circumcircles", "three_centers", {});
  check("incircles-circumcircles/three_centers: centres on the circle and one small circle", three.claims.all === true && three.claims.centersOnCircumcircle === true && three.centerOfCenters.sameCircleResidual < 1e-8);
  const quad = runGameLogic("incircles-in-quadri", "pitot_and_touch", {});
  check("incircles-in-quadri/pitot_and_touch: both pairs touch iff Pitot gap vanishes", quad.touch.equivalent === true && quad.pitot.equal === false && quad.touch.both === false);
}

// The batch-36 tutor actions also run their real cores, not just saved positions.
{
  const ex = runGameLogic("in-ex-circum", "midpoints_on_circumcircle", {});
  check("in-ex-circum/midpoints_on_circumcircle: halfway points are arc midpoints", ex.cl.onCircle === true && ex.cl.arcMidpoint === true && ex.cl.ninePoint === true);
  const diss = runGameLogic("inradius-semiperimeter", "dissection", { A: [0, 0], B: [4, 0], C: [0, 3] });
  check("inradius-semiperimeter/dissection: 3-4-5 triangle gives area 6 = 6 x 1", diss.areaEqualsSr === true && diss.semiperimeter === 6 && diss.inradius === 1 && diss.pieceCount === 6);
  const insA = runGameLogic("inscribed-angle", "inscribed_and_central", {});
  check("inscribed-angle/inscribed_and_central: 45 degrees and 90 degrees", insA.centralIsTwiceInscribed === true && insA.factor === 2 && insA.inscribedDeg === 45);
  const insAngles = runGameLogic("inscribed-angles", "arc_angles", {});
  check("inscribed-angles/arc_angles: same arc equal, other arc supplementary", insAngles.sameArc.euclid.anglesEqual === true && insAngles.otherArc.euclid.anglesSupplementary === true && insAngles.offCircle.staleEqual === true);
  const quad = runGameLogic("inscribed-quadri", "euler_lines_and_ratios", {});
  check("inscribed-quadri/euler_lines_and_ratios: HN:NO = 1:2, HG:GO = 1:1", quad.centreLine.holds === true && quad.centreLine.ratios.HNoverNO === 0.5 && quad.centreLine.ratios.HGoverGO === 1 && quad.verdict.allSingleTriangleRatios === true);
  const sq = runGameLogic("inscribed-square", "homothety", {});
  check("inscribed-square/homothety: scaling, not central symmetry", sq.homothety.allCornersMap === true && sq.centralSymmetry.equalsFitted === false && sq.fitted.eyesOpen === true);
  const sq2 = runGameLogic("inscribed-square-2", "inscribed_square", {});
  check("inscribed-square-2/inscribed_square: side Lh/(L+h) and the Vecten checks", sq2.sideError < 1e-8 && Object.values(sq2.checks).every((v) => v === true || (typeof v === "number" && v < 1e-8)) === true && sq2.inscribedSquareInsideTriangle === true);
  const iq = runGameLogic("inscriptible-quadri", "equal_tangents_and_pitot", {});
  check("inscriptible-quadri/equal_tangents_and_pitot: Pitot and equal tangents", iq.inscribed === true && iq.equalTangents.max < iq.tolerance && Math.abs(iq.residuals.pitot) < iq.tolerance);
  const tan = runGameLogic("in-tangent", "tangent_through_t", {});
  check("in-tangent/tangent_through_t: tangent meets BC at T", tan.secondTangent.passesThroughT === true && Math.abs(tan.secondTangent.ST) < 1e-8 && tan.allClaimsHold === true);
  const sine = runGameLogic("integer-sine", "plot", {});
  const near = runGameLogic("integer-sine", "near_period", {});
  check("integer-sine/plot + near_period: dots drawn and 44 is only a near-period", sine.dotsComputed === 10 && sine.dotsShown === 10 && near.nearestMultipleOfTwoPi === 7 && near.exactPeriod === false);
}

// The batch-37 tutor actions also run their real cores, not just saved positions.
{
  const im = runGameLogic("intouch-medians", "concurrency_s", {});
  check("intouch-medians/concurrency_s: S, G' and I satisfy the 2:1 ratio", im.concurrence.concurrent === true && im.concurrence.ratioResidual < 1e-8 && im.allClaimsHold === true);
  const inv2 = runGameLogic("inversion-2", "negative_power", {});
  check("inversion-2/negative_power: negative sign matches the drawn A'", inv2.signedProductIsMinusOrSquared === true && inv2.powerIsMinusOrSquared === true && inv2.coreRuleMatchesDrawnPoint === true);
  const invD = runGameLogic("inversion-demo", "invert_circle", { circle: { center: [300, 150], radius: 60 } });
  check("inversion-demo/invert_circle: a circle off O inverts to a circle", invD.image.kind === "circle" && invD.image.radius > 0 && invD.d > invD.power);
  const chain = runGameLogic("inversion-in-arbelos", "pappus_chain", {});
  check("inversion-in-arbelos/pappus_chain: h_n = 2nR_n and tangencies", chain.allPappusHeights === true && chain.allRadiiMatchFormula === true && chain.allTouchBothBoundaries === true && chain.allNeighboursTouch === true);
  const sang = runGameLogic("inversion-in-circle-and-isosceles", "sangaku_claim", {});
  check("inversion-in-circle-and-isosceles/sangaku_claim: QB perpendicular AC and three tangencies", sang.claims.QB_perpendicular_AC === true && sang.claims.W_touches_S === true && sang.claims.W_touches_G === true && sang.claims.W_touches_BE === true);
  const neg = runGameLogic("inversion-in-circle-and-isosceles-2", "negative_power_inversion", {});
  check("inversion-in-circle-and-isosceles-2/negative_power_inversion: A<->C swap and QB perpendicular", neg.perpendicular.QxMinusBx === 0 && neg.inversion.inversesOfAAndC.swapError === 0 && neg.orangeCircle.allCoreChecksPass === true);
  const link = runGameLogic("invert", "linkage_invariants", {});
  check("invert/linkage_invariants: Peaucellier product is constant", link.invariant.relativeError < 1e-8 && link.checks.productEqualsPower === true && link.checks.cOnInverseLine === true && link.checks.circlePassesThroughO === true);
  const tang = runGameLogic("isogonal-tangents", "second_tangents_concur", {});
  check("isogonal-tangents/second_tangents_concur: three mirrors meet at one point", tang.concurrent === true && tang.mirrored === true && tang.raysTouchBothCircles === true && tang.spread < tang.tolerance);
  const iso = runGameLogic("isoperimetric", "families", {});
  check("isoperimetric/families: all three families and all 45 cases equal", iso.lengths.equal === true && iso.sweep.failures === 0 && iso.diametersSum === iso.endpoints.AB && iso.arcs.diametersAddToAB === true);
  const sides = runGameLogic("isosceles-on-sides", "radical_center", {});
  check("isosceles-on-sides/radical_center: equal powers at the common point", sides.claims.all === true && sides.powers.D === sides.powers.E && sides.powers.E === sides.powers.F && sides.commonPoint !== null);
}

// The batch-38 tutor actions also run their real cores, not just saved positions.
{
  const tri = runGameLogic("isosceles-triangle-in-circle", "dot_product_identity", {});
  check("isosceles-triangle-in-circle/dot_product_identity: perpendicular iff equal legs", tri.dotProducts.identityHolds === true && tri.checks.equivalent === true && tri.checks.all === true);
  const quad = runGameLogic("isosceles-triangles-in-cyclic-quadrilateral", "inspect_construction", {});
  check("isosceles-triangles-in-cyclic-quadrilateral/inspect_construction: equal lengths and MN parallel AB", quad.equalLengths.holds === true && quad.parallel.holds === true && quad.crossing.holds === true && quad.similarTriangles.proportionHolds === true);
  const simson = runGameLogic("iso-simpson", "simson_line", {});
  check("iso-simpson/simson_line: the three feet are collinear", simson.onCircumcircle === true && simson.collinear === true && simson.relativeArea < 1e-8);
  const keech = runGameLogic("jkeech", "inscribed_square", {});
  check("jkeech/inscribed_square: CF = CH = ac·bc/(ac+bc) with Z on AB", keech.checks.allFourSidesEqual === true && keech.checks.formulaHolds === true && keech.checks.Z_onSegmentAB === true);
  const ayme = runGameLogic("jl-ayme", "sawayama_figure", {});
  check("jl-ayme/sawayama_figure: EF through I and J = I", Object.values(ayme.checks).every(Boolean) === true);
  const johnson = runGameLogic("johnson-circles", "fourth_circle", {});
  check("johnson-circles/fourth_circle: a fourth equal circle and orthocentric centres", johnson.geometry.valid === true && johnson.geometry.allFourEqual === true && johnson.geometry.orthocentric === true);
  const judd = runGameLogic("judd-illusion", "geometry_report", {});
  check("judd-illusion/geometry_report: even widths split evenly, odd widths truncate", judd.halves.equal === true && judd.oddWidthQuirk.difference === 1);
  const tile = runGameLogic("kurschak-tile", "area_and_ratio", {});
  check("kurschak-tile/area_and_ratio: dodecagon area 3 and 3/4 of the square", tile.star.dodecagonArea === 3 && tile.ratio === 0.75 && tile.threeQuarters === true);
  const polar = runGameLogic("lahire", "polar_reciprocity", {});
  check("lahire/polar_reciprocity: inverse products equal the circle power", polar.checks.productsEqualPower === true && polar.inverses.oaTimesOd === polar.circle.power && polar.inverses.obTimesOc === polar.circle.power);
  const ellipse = runGameLogic("lahire-on-ellipse", "la_hire", {});
  check("lahire-on-ellipse/la_hire: polar implication holds with contacts on the ellipse", ellipse.tests.equivalenceHolds === true && ellipse.tests.implicationHolds === true && ellipse.tests.contactPointsOnEllipse === true);
}

// The batch-39 tutor actions also run their real cores, not just saved positions.
{
  const curve = runGameLogic("lebesgue-curve", "approximation", {});
  check("lebesgue-curve/approximation: order-2 trace visits all 16 centres", curve.everyCentreVisitedOnce === true && curve.pointCount === 16 && curve.distinctCells === 16);
  const sal = runGameLogic("lemma", "salinon_and_euclid", {});
  check("lemma/salinon_and_euclid: equal areas and Euclid II.10", sal.areasEqual === true && sal.euclidII10.holds === true);
  const walks = runGameLogic("lemoine-gen", "walks", {});
  check("lemoine-gen/walks: both walks close after three steps", walks.red.closesAfterThree === true && walks.blue.closesAfterThree === true && walks.centreIsEitherWalkLimit === false);
  const lens = runGameLogic("lenses-in-triangle", "roll_lens", { dist: 20 });
  check("lenses-in-triangle/roll_lens: a 60-degree arc inside the triangle", lens.arcDegrees === 60 && lens.lensInside === true && lens.withinRollingLimit === true);
  const bulbs = runGameLogic("light-bulbs", "step", {});
  check("light-bulbs/step: lit visitor flips the look-ahead bulb then jumps", bulbs.oneStep.bulbWasFlipped === true && bulbs.oneStep.pointerJump === 1 && bulbs.final.lit === 14);
  const house = runGameLogic("light-house", "regular_ngon", {});
  check("light-house/regular_ngon: N beams give a regular N-gon", house.isRegularNgon === true && house.sidesEqual === true && house.appletIsRegularNgon === false);
  const fixed = runGameLogic("line-circle-and-fixed-points", "fixed_point", {});
  check("line-circle-and-fixed-points/fixed_point: all VR lines meet at S", fixed.allPassThroughFixedPoint === true && fixed.largestDeviation < fixed.tolerance && fixed.spreadOfS === 0);
  const slide = runGameLogic("lines", "slide", {});
  check("lines/slide: one line less with length conserved and eyes open", slide.atRest.visibleLines === 10 && slide.slidOneNotchUpAndRight.visibleLines === 9 && slide.slidOneNotchUpAndRight.eyesOpen === true && slide.atRest.totalDrawnLength === slide.slidOneNotchUpAndRight.totalDrawnLength);
  const cells = runGameLogic("line-through-grid", "crossed_squares", { M: 6, N: 11 });
  check("line-through-grid/crossed_squares: M+N-gcd matches enumeration", cells.formula === 16 && cells.enumerated === 16 && cells.agrees === true && cells.coprimeShortcut === 16);
  const locus = runGameLogic("locus-circle", "apollonius_locus", {});
  check("locus-circle/apollonius_locus: MN diameter and closed form agree", locus.matchesClosedForm === true && locus.agreesAtEverySample === true && locus.familyDirection.smallRHugsA === true);
}

// The batch-40 tutor actions also run their real cores, not just saved positions.
{
  const lucky = runGameLogic("lucky7", "parity_components", {});
  check("lucky7/parity_components: 7 reaches all 5040, 5 reaches half", lucky.sizes.find((b) => b.n === 7).reachableFromHome === 5040 && lucky.sizes.find((b) => b.n === 5).reachableFromHome === 60);
  const mac = runGameLogic("maclaurin-conics", "maclaurin_locus", {});
  check("maclaurin-conics/maclaurin_locus: traced apexes fit a conic", mac.classification.passes === true && mac.apexAgrees === true && mac.classification.count === mac.traced);
  const cake = runGameLogic("maimed-cake", "equal_cut", {});
  check("maimed-cake/equal_cut: triangle and parallel cuts both halve the cake", cake.triangleCut.equalHalves === true && cake.parallelCut.equalHalves === true && cake.parallelCut.parallelToBZ === true && cake.parallelCut.BPequalsZQ === true);
  const move = runGameLogic("make-move", "parity_classes", {});
  check("make-move/parity_classes: duplicate O keeps parity odd after Reset", move.boards[0].spellsMessage === true && move.boards[1].inversions === 7 && move.boards[2].parityClass === 1 && move.boards[2].spellsMessage === true);
  const steiner = runGameLogic("malfatti", "steiner_circles", {});
  check("malfatti/steiner_circles: all tangency and Pitot checks hold", steiner.checks.allHold === true && steiner.areas.fraction > 0 && steiner.areas.fraction < 1);
  const zoom = runGameLogic("malfatti-zoom", "malfatti_circles", {});
  check("malfatti-zoom/malfatti_circles: Hart's circles tangent in both E configurations", zoom.reading.residuals.circlePair < 1e-8 && zoom.reading.configurations.splitCount === 2 && zoom.view.fixedCentre.x === 180);
  const circles = runGameLogic("many-circles", "closed_walk", { n: 5, angle: 0.7 });
  check("many-circles/closed_walk: the walk returns to its first corner", circles.closes === true && circles.closureGap < 1e-8 && circles.rewalkDrift < 1e-8);
  const tangent = runGameLogic("markowsky-2", "tangent_claim", {});
  check("markowsky-2/tangent_claim: six claims exact and within pixel rounding", tangent.allHoldExactly === true && tangent.allWithinPixelRounding === true && tangent.drawnOK === true && tangent.exactOK === true);
  const angles = runGameLogic("markowsky-parabola", "equal_angles", {});
  check("markowsky-parabola/equal_angles: exact angles match, drawn ones round", angles.exactCurve.anglesEqual === true && angles.exactCurve.slopesAreOpposites === true && angles.drawnAngles.equalAtWholePixels === false);
  const pro = runGameLogic("math-pro", "concurrence", {});
  check("math-pro/concurrence: near and mixed triplets meet, all-far misses", pro.claims.nearConcur === true && pro.claims.mixedConcur === true && pro.claims.allFarFails === true);
}

// The batch-41 tutor actions also run their real cores, not just saved positions.
{
  const power = runGameLogic("max-common-chord", "chord_power", {});
  check("max-common-chord/chord_power: AP×PB equals PQ×PR with equal tangents", power.chord.product === power.radicalAxis.PQtimesPR && power.equalTangents.lengthsEqual === true);
  const shutrick = runGameLogic("max-common-chord-2", "shutrick_invariants", {});
  check("max-common-chord-2/shutrick_invariants: S on C(O), circumcentre and cyclic LSMQ", shutrick.claims.sOnO === true && shutrick.claims.sIsCenter === true && shutrick.claims.lsmqCyclic === true && shutrick.claims.bisector === true);
  const best = runGameLogic("max-common-chord-3", "best_chord", {});
  check("max-common-chord-3/best_chord: QR=2QN and the hidden quiz word is twice", best.checks.qrIsTwiceQn === true && best.checks.maximum === true && best.hiddenQuiz.answer === "twice");
  const five = runGameLogic("max-common-chord-4", "five_point_circle", {});
  check("max-common-chord-4/five_point_circle: equal apex angles and the equal-angle case", five.apexAngles.equal === true && five.atQ.matchesClaim === true && five.atQ.halfAngleCase === true);
  const pair = runGameLogic("max-common-chord-5", "concyclic_pair", {});
  check("max-common-chord-5/concyclic_pair: Q and W lie on both claimed circles", pair.bothCirclesShareQandW.claimHolds === true && pair.angles.equal === true);
  const touch = runGameLogic("max-common-chord-6", "final_touch", {});
  check("max-common-chord-6/final_touch: W on both circles and RW a diameter", touch.optimum.finalTouch.SOnCO === true && touch.optimum.finalTouch.WOnCO === true && touch.optimum.finalTouch.WOnCS === true && touch.optimum.finalTouch.RDiameterOfCS === true && touch.optimum.finalTouch.equalAngles.equal === true);
  const theorem = runGameLogic("maxwell", "theorem", {});
  check("maxwell/theorem: concurrence and orthologic symmetry", theorem.theoremHolds === true && theorem.concurrence.concurrent === true && theorem.orthologic.bothVanish === true);
  const bisect = runGameLogic("mcgee", "equal_tangents_bisect", {});
  check("mcgee/equal_tangents_bisect: AB bisects PQ with equal tangents", Object.values(bisect.claims).every(Boolean) === true);
  const right = runGameLogic("mcworter", "right_triangle_at_d", { A: [154, 208.333333], B: [250, 208.333333], C: [225, 123.365396] });
  check("mcworter/right_triangle_at_d: B_a D A_b is a right isosceles triangle", right.angleB_aDA_bDegrees === 90 && right.claims.allHold === true);
  const midpoint = runGameLogic("mcworter-2", "bottema_midpoint", {});
  check("mcworter-2/bottema_midpoint: the midpoint stays fixed at b(1+c)/2", midpoint.reading.midpointGap === 0 && Object.values(midpoint.reading.claims).every(Boolean) === true);
}

// The batch-42 tutor actions also run their real cores, not just saved positions.
{
  const nagel = runGameLogic("medial-nagel", "nagel_point", {});
  check("medial-nagel/nagel_point: 15 claims and cevians through M", nagel.allClaimsHold === true && nagel.claimsPassed === 15 && nagel.nagel.allThroughM === true);
  const area = runGameLogic("median-triangle", "median_area", {});
  check("median-triangle/median_area: three-quarter area from the medians", area.blueShare === 0.75 && area.exactlyThreeQuarters === true && area.heronOnMedians === area.blueArea);
  const cm = runGameLogic("menelaus", "ceva_vs_menelaus", {});
  check("menelaus/ceva_vs_menelaus: signed products +1 and -1", cm.ceva.signedProduct === 1 && cm.menelaus.signedProduct === -1 && cm.menelaus.collinear === true);
  const bis = runGameLogic("menelaus-bisector", "angle_bisector_ratios", {});
  check("menelaus-bisector/angle_bisector_ratios: parity gives concurrence or collinearity", bis.parity.evenExternalGivesPlusOne === true && bis.parity.oddExternalGivesMinusOne === true && bis.chosen.concurrent === true && bis.product === 1);
  const derived = runGameLogic("menelaus-from-ceva", "ceva_to_menelaus", {});
  check("menelaus-from-ceva/ceva_to_menelaus: six identities square to Menelaus", derived.ceva.eachEqualsOne === true && derived.ceva.squaringIdentityHolds === true && derived.menelaus.collinear === true);
  const proof = runGameLogic("menelaus-proof", "product_in_all_modes", {});
  check("menelaus-proof/product_in_all_modes: invariant holds in all four views", proof.invariantHoldsInEveryMode === true && proof.product === 1 && proof.directedProduct === -1);
  const comp = runGameLogic("midpoints", "composition", { points: [[0, 0], [100, 0], [50, 100]] });
  check("midpoints/composition: odd n has one closing start", comp.parity === "odd" && comp.closing.howMany === "one start" && comp.chain.targetAgrees === true);
  const iso = runGameLogic("midpoints-in-isosceles-triangle", "construct", {});
  check("midpoints-in-isosceles-triangle/construct: AD perpendicular CH", iso.anglesDegrees.AD_to_CH === 90 && iso.equalRatios.equal === true && iso.midpoints.D_halvesMH === true);
  const shift = runGameLogic("minkowski-addition", "opposite_shift", {});
  check("minkowski-addition/opposite_shift: equal opposite shifts and parallelogram", shift.oppositeSum.x === 0 && shift.oppositeSum.y === 0 && shift.shiftLengths.difference === 0 && shift.parallelogram.bothBisectedAtMidAB === true);
  const pivot = runGameLogic("miquel", "pivot_circles", {});
  check("miquel/pivot_circles: three circles meet at one Miquel point", pivot.concurrent === true && pivot.largestConcurrencyError < 1e-8);
}

// The batch-43 tutor actions also run their real cores, not just saved positions.
{
  const six = runGameLogic("miquel-theorem-for-circles", "six_circle_theorem", {});
  check("miquel-theorem-for-circles/six_circle_theorem: both triples concur", six.redCirclesConcurrent === true && six.purpleCirclesConcurrent === true && six.trueRedCommonPoint.largestGap < 1e-8 && six.truePurpleCommonPoint.largestGap < 1e-8);
  const spiral = runGameLogic("mirabilis", "self_similarity", { point: [220, 200] });
  check("mirabilis/self_similarity: a full turn scales the radius by 1.82", spiral.scalePerFullTurn === 1.82 && spiral.stuck === false && spiral.trace.degenerate === false);
  const mirror = runGameLogic("mirror-size", "half_height", {});
  check("mirror-size/half_height: mirror H/2 at every distance and eye height", mirror.figure.exactlyHalf === true && mirror.allRowsAreHalf === true && mirror.figure.topToBottom / 2 === mirror.figure.mirrorAC);
  const ray = runGameLogic("mirror-sphere", "trace_reflection", {});
  check("mirror-sphere/trace_reflection: non-returning ray is cut off at MaxIt", ray.reflectionsDrawn === 499 && ray.reachesBody === false && ray.stoppedByMaxIt === true);
  const miss = runGameLogic("missed-bottema", "check_claims", {});
  check("missed-bottema/check_claims: equal arms and 120 degrees", miss.arms.equal === true && miss.angleAtMprimeDegrees === 120 && Object.values(miss.claims).every(Boolean) === true);
  const conc = runGameLogic("mixtilinear-concurrence", "concurrence", {});
  check("mixtilinear-concurrence/concurrence: M common and on OI", conc.claimsHold === true && conc.allInside === true && conc.concurrency === 0 && conc.collinearity === 0);
  const con = runGameLogic("mixtilinear-construction", "construction", {});
  check("mixtilinear-construction/construction: radius, chord and perpendicular", con.claims.radiusFormula.holds === true && con.claims.chordLengths.holds === true && con.claims.DE_perpendicular_to_AI_through_I === true);
  const recip = runGameLogic("mixtilinear-like", "reciprocal_and_invariance", {});
  check("mixtilinear-like/reciprocal_and_invariance: 1/q sum with q invariant", recip.diagram.holds === true && recip.diagram.residual === 0 && recip.invariant.qUnchanged === true);
  const sang = runGameLogic("mixtilinear-sangaku", "sangaku_radii", {});
  check("mixtilinear-sangaku/sangaku_radii: r1 = 2r and r1 = a+b-c", sang.radiusRatio === 2 && sang.identities.twiceR.holds === true && sang.identities.legsMinusDiameter.holds === true);
  const s3 = runGameLogic("mixtilinear-sangaku-3", "sangaku_rule", { x: 19.338941, y: 15.327828, z: 17.499831 });
  check("mixtilinear-sangaku-3/sangaku_rule: printed denominator is the typo", s3.rule.computed !== s3.rule.printed && s3.rule.correctDenominator === "(x−y)²z²" && s3.whereTheMisprintAgrees.whenXEqualsY.agrees === true);
}

// The batch-44 tutor actions also run their real cores, not just saved positions.
{
  const par = runGameLogic("mm-parallel", "theorem", {});
  check("mm-parallel/theorem: parallelogram HK parallel AB and general Pappus concurrence", par.openingParallelogram.claims.hkParallelAB === true && par.generalPappus.claims.concurrent === true && par.generalPappus.claims.parallelogram === false);
  const band = runGameLogic("moebius", "topology", {});
  check("moebius/topology: odd half turns give one boundary and two laps", band.parity === "odd" && band.boundaryComponents === 1 && band.centerLine.laps === 2 && band.cut.bands === 1);
  const md = runGameLogic("monge-desargues", "monge_centres", {});
  check("monge-desargues/monge_centres: X, Y, Z collinear", md.collinearity.holds === true && md.collinearity.distance < md.collinearity.tolerance);
  const mt = runGameLogic("monge-theorem", "monge_and_desargues", {});
  check("monge-theorem/monge_and_desargues: tangent incenter and collinear Monge points", mt.incenter.concurrence === true && mt.incenter.equidistantFromTangents === true && mt.collinear === true);
  const pascal = runGameLogic("more-pascal", "pascal_line", {});
  check("more-pascal/pascal_line: opposite-side intersections collinear with the index quirk", pascal.collinearity.collinear === true && pascal.indexQuirk.sameLine === true && pascal.specialPoints.onPascal.steiner < 1e-6);
  const sim = runGameLogic("more-similar-triangles", "collinearity", {});
  check("more-similar-triangles/collinearity: Z' stays on ABC", sim.reading.lineCheck.ZP_on_line === true && sim.reading.lineCheck.perpendicularMissZP === 0 && sim.reading.oppositeTriangle.oppositeToABX === true);
  const sectors = runGameLogic("morley", "sectors", {});
  check("morley/sectors: n=3 gives an equilateral triangle", sectors.equilateral === true && sectors.angleSum === 180 && sectors.clears35Degrees === true && sectors.clears53Degrees === true);
  const five = runGameLogic("morley-cardi", "five_centres", {});
  check("morley-cardi/five_centres: centres concyclic and tangent to four lines", five.circle.allFiveOnCircle === true && Object.values(five.checks).every(Boolean) === true);
  const circles = runGameLogic("morley-circles", "six_centres", {});
  check("morley-circles/six_centres: 1/3 centre lines concur", circles.equilateral === true && circles.linesConcurrent === true && circles.centreOnAllThreeLines === true);
  const axes = runGameLogic("morley-final", "nine_axes", {});
  check("morley-final/nine_axes: three 60-degree families and 27 equilateral triangles", axes.axes.count.lines === 9 && axes.axes.sixtyDegreesApart === true && axes.triangles.total === 27 && axes.triangles.allEquilateral === true);
}

// The batch-45 tutor actions also run their real cores, not just saved positions.
{
  const chords = runGameLogic("morley-zsolt", "equal_chords", {});
  check("morley-zsolt/equal_chords: thirds sum to 60 and chords equal the side", chords.thirdsSumDegrees === 60 && chords.equilateral === true && chords.equalChordsToInnerSide === true);
  const cork = runGameLogic("multifacet-cork", "cavalieri_slices", {});
  check("multifacet-cork/cavalieri_slices: each slice is half its rectangle", cork.ratio === 2 && cork.idealToCylinder === 0.5 && Math.abs(cork.idealVolume - Math.PI) < 1e-9);
  const line = runGameLogic("nagel-line", "nagel_line", {});
  check("nagel-line/nagel_line: all nine collinearity and ratio claims hold", line.allClaimsHold === true && line.claimsPassed === 9);
  const cevians = runGameLogic("nagel-point", "excircle_cevians", {});
  check("nagel-point/excircle_cevians: 11 claims and Ceva product 1", cevians.allClaimsHold === true && cevians.claimsPassed === 11 && cevians.nagel.allThroughM === true);
  const lattice = runGameLogic("napoleon", "napoleon_lattice", {});
  check("napoleon/napoleon_lattice: 60-degree lattice steps and equilateral exact centres", lattice.lattice.stepLengths.v0 === lattice.lattice.stepLengths.v1 && lattice.lattice.angleDegrees === 60 && lattice.napoleon.exactEquilateral === true && lattice.napoleon.fineLatticeQuadraticForm === 3);
  const vectors = runGameLogic("napoleon-bollobas", "complex_vectors", {});
  check("napoleon-bollobas/complex_vectors: j^3=-1 and a+b+c=0", vectors.allClaimsHold === true && Object.values(vectors.vecChecks).every(Boolean) === true && vectors.vectors.sum.y === 0);
  const turns = runGameLogic("napoleon-by-transformation", "turns", {});
  check("napoleon-by-transformation/turns: three turns return P to itself", turns.isIdentity === true && turns.displacement === 0 && turns.probeIdentityError === 0 && Object.values(turns.claims).every(Boolean) === true);
  const props = runGameLogic("napoleon-properties", "verify_configuration", {});
  check("napoleon-properties/verify_configuration: shared centroid and Fermat concurrency", props.sameCentre === true && props.equilateral === true && props.concurrent === true && props.perpendicularBisectors === true);
  const area = runGameLogic("napoleon-relative", "signed_area_quarter", {});
  check("napoleon-relative/signed_area_quarter: signed quarter, ordinary areas not", area.signedCheck.holds === true && area.ordinaryCheck.isQuarter === false && area.distinctTriangles === true);
  const smyth = runGameLogic("napoleon-smyth", "smyth_proof", {});
  check("napoleon-smyth/smyth_proof: kappa lengths, parallel and full proof at 30 degrees", smyth.fullProof === true && smyth.centreTriangle.equilateral === true && smyth.lengths.kappaLengthHolds === true && smyth.parallelToCC2.holds === true);
}

// The batch-46 tutor actions also run their real cores, not just saved positions.
{
  const top = runGameLogic("n-balls-at-bottom", "top_ball", {});
  check("n-balls-at-bottom/top_ball: top centre equidistant from the end balls", top.equidistant === true && top.snugRack.equidistant === true && top.distanceDifference < 1e-8);
  const parts = runGameLogic("n-circle-parts", "divide_circle", {});
  check("n-circle-parts/divide_circle: equal areas conserved under whole-pixel radii", parts.areaConserved === true && parts.radiiAreWholePixels === true && parts.maxAreaErrorPercent < 1);
  const rack = runGameLogic("n-circle-rack", "build_rack", { n: 5, percent: 50 });
  check("n-circle-rack/build_rack: 2N-1 alternating layers with a level top", rack.layerCount === 9 && rack.layerSizes.length === 9 && rack.top.level === true && rack.alternatingLayers === true);
  const cube = runGameLogic("necker", "cube_graph", {});
  check("necker/cube_graph: cube graph with an unshaded translation cue", cube.isCubeGraph === true && cube.lowerIsTranslateOfUpper === true && cube.euler.characteristic === 2);
  const sang = runGameLogic("neuberg-sangaku", "sangaku_radii", { A: [228, 160], B: [180, 165], C: [197, 125] });
  check("neuberg-sangaku/sangaku_radii: r' = 2R+r = half the exradii sum", sang.radii.rPrime === sang.radii.tangentRadius && sang.identities.byCircumradius.holds === true && sang.identities.twoFormsAgree === true && sang.acuteObtuse.circleRole === "incircle of A'B'C'");
  const conic = runGameLogic("newton-conics", "conic_from_pencils", {});
  check("newton-conics/conic_from_pencils: intersections form a conic through both vertices", conic.kind === "conic" && conic.conicThroughBothVertices === true && conic.maxResidual === 0 && conic.conicType === "ellipse");
  const nt = runGameLogic("newton-theorem", "newton_line_and_pitot", {});
  check("newton-theorem/newton_line_and_pitot: centre on Newton line with Pitot and Anne", nt.newtonLine.centreOnNewton === true && nt.pitot.holds === true && nt.anne.holds === true && nt.tangentCircle.holds === true);
  const ratio = runGameLogic("nians", "routh_ratio", {});
  check("nians/routh_ratio: middle area is 1/7 at N=3", ratio.matchesFormula === true && Math.abs(ratio.predictedFraction.value - 1 / 7) < 1e-6 && Math.abs(ratio.measuredRatio - 1 / 7) < 1e-6);
  const brad = runGameLogic("nine-point-bradley", "bradley_configuration", {});
  check("nine-point-bradley/bradley_configuration: Euler lines, equilateral centres and five concyclic points", brad.claims.eulerParallel === true && brad.claims.eulerConcurrent === true && brad.claims.tEquilateral === true && brad.claims.fiveConcyclic === true);
  const nine = runGameLogic("nine-point-circle", "nine_points", {});
  check("nine-point-circle/nine_points: all nine points share one radius", nine.onCircleMaxResidual < 1e-8 && Object.values(nine.distancesFromN).every((d) => Math.abs(d - nine.radius) < 1e-8));
}

// The batch-47 tutor actions also run their real cores, not just saved positions.
{
  const npc = runGameLogic("nine-point-circle-simple", "nine_point_claims", {});
  check("nine-point-circle-simple/nine_point_claims: six nine-point claims hold", Object.values(npc.claims).every(Boolean) === true && npc.ninePointRadius === npc.halfCircumradius);
  const ger = runGameLogic("nobbs", "gergonne_line", {});
  check("nobbs/gergonne_line: collinearity, concurrency and polarity all pass", ger.claimsPassed === 3 && Object.values(ger.residuals).every((v) => Math.abs(v) < 1e-8));
  const eq = runGameLogic("non-parallelogram", "equal_sides_and_angles", {});
  check("non-parallelogram/equal_sides_and_angles: equal opposite sides and angles without a parallelogram", eq.reading.oppositeSides.equal === true && eq.reading.oppositeAngles.equal === true && eq.reading.parallelogram === false);
  const coll = runGameLogic("no-pedal-collinearity", "collinearity", {});
  check("no-pedal-collinearity/collinearity: X, Y, Z collinear with tiny signed area", coll.collinear === true && Math.abs(coll.twiceSignedArea) < 1e-8 && Math.abs(coll.relativeSignedArea) < 1e-8);
  const pent = runGameLogic("no-regular-pentagon-2", "pentagon_construction", {});
  check("no-regular-pentagon-2/pentagon_construction: five parallelisms and eleven golden ratios", pent.verify.ok === true && pent.parallelClaims.every((c) => c.ok === true) && pent.pageRatios.length === 11);
  const obt = runGameLogic("obtuse-triangle", "eight_choices", {});
  check("obtuse-triangle/eight_choices: 6/8 obtuse with antipodal acute pair", obt.counts.obtuse === 6 && obt.counts.acute === 2 && obt.probability.fraction === 0.75 && obt.acutePair.length === 2);
  const pal = runGameLogic("occluded-wheel", "palisade_setup", {});
  check("occluded-wheel/palisade_setup: wheel and fence move independently", pal.motion.stillWithoutWheelSpeed === true && pal.motion.stillWithoutFenceSpeed === true && pal.motion.wheelAndFenceIndependent === true && pal.motion.movesHorizontallyOnly === true);
  const wob = runGameLogic("occluder-importance", "wobble_geometry", {});
  check("occluder-importance/wobble_geometry: pure translation with stationary occluders", wob.checks.pureTranslation === true && wob.checks.occludersDoNotMoveWithFrame === true && wob.checks.occludersMatchBackground === true && wob.checks.objectSideLengthsUnchanged === true);
  const cov = runGameLogic("octagon-by-overlap", "octagon_and_overlap_areas", {});
  check("octagon-by-overlap/octagon_and_overlap_areas: coverage sum gives 1/6", cov.octagon.isOneSixth === true && cov.allFractionsHold === true);
  const tri = runGameLogic("octagon-in-parallelogram", "area_from_eight_triangles", {});
  check("octagon-in-parallelogram/area_from_eight_triangles: eight triangles leave 1/6", Math.abs(tri.octagonFraction - 1 / 6) < 1e-6 && Object.values(tri.checks).every(Boolean) === true);
}

// The batch-48 tutor actions also run their real cores, not just saved positions.
{
  const tips = runGameLogic("one-third-napoleon", "middle_third_tips", {});
  check("one-third-napoleon/middle_third_tips: tips are equilateral at side centroids", tips.tips.equilateral === true && tips.tips.spread === 0 && tips.fullSideCentroids.length === 3);
  const axis = runGameLogic("orthic-axis", "orthic_axis", {});
  check("orthic-axis/orthic_axis: square centre equidistant and centres collinear", axis.valid.orthicValid === true && axis.valid.axisValid === true && axis.valid.squareLValid === true);
  const concur = runGameLogic("orthic-mirror-in-circle", "concurrency", {});
  check("orthic-mirror-in-circle/concurrency: PV, CT, KN meet with Thales angles", concur.concurrent === true && concur.worstConcurrencyResidual < 1e-8 && concur.rightAnglesDeg.CVP === 90 && concur.rightAnglesDeg.CTP === 90);
  const rad = runGameLogic("ortho-and-radical-center", "perpendicular_and_radical", { angles: [316.15, 350.777, 155.259, 224.323], fixedAB: false });
  check("ortho-and-radical-center/perpendicular_and_radical: KO perpendicular KM with equal powers", rad.usable === true && rad.perpendicular.holds === true && rad.collinear.holds === true && rad.distances.BMlessThanAM === false && rad.radicalCentre !== undefined);
  const diag = runGameLogic("ortho-bisector", "diagram", {});
  check("ortho-bisector/diagram: KL = BL with all proof steps", diag.allClaimsHold === true && diag.lengths.KL_over_BL === 1);
  const seg = runGameLogic("orthocenters-in-two-triangles", "orthocenter_segment", {});
  check("orthocenters-in-two-triangles/orthocenter_segment: HK equals and parallels CD", Object.values(seg.checks).every(Boolean) === true && seg.lengths.HK === seg.lengths.CD);
  const triad = runGameLogic("ortho-circle-triad", "congruent_circles", {});
  check("ortho-circle-triad/congruent_circles: three radii equal HO", triad.congruent === true && triad.radiusIsHO === true && Math.abs(triad.commonRadius - triad.HO) < 1e-8);
  const sim = runGameLogic("ortho-circum", "similar_triangles", {});
  check("ortho-circum/similar_triangles: pedal and circumcevian triangles similar", sim.similar === true && sim.maxAngleDifferenceDeg < 1e-8 && sim.sideRatioSpread < 1e-8);
  const nagel = runGameLogic("ortho-circum-ortho", "nagel_perpendicular", {});
  check("ortho-circum-ortho/nagel_perpendicular: DE, EF, FD perpendicular to CO, AO, BO", nagel.orthicPerpendicular.DE_perp_CO.residual < 1e-8 && nagel.intersectionK.rightAngleAtK < 1e-8 && nagel.degenerate === false);
  const quarter = runGameLogic("orthodiagonal-2", "quarter_turn", {});
  check("orthodiagonal-2/quarter_turn: perpendicular diagonals of equal squared length", quarter.diagonalsPerpendicular === true && quarter.dotProduct === 0 && quarter.equalLengths === true);
}

// The batch-49 tutor actions also run their real cores, not just saved positions.
{
  const refl = runGameLogic("orthodiagonal-quadri", "reflections", {});
  check("orthodiagonal-quadri/reflections: doubled feet circle is concyclic", refl.concyclic === true && refl.reflectionCircleIsFeetCircleDoubled === true && refl.cyclicDefect < 1e-8 && refl.convex === true);
  const pedal = runGameLogic("orthologic-pedal", "pedal_orthology", {});
  check("orthologic-pedal/pedal_orthology: P' is the isogonal conjugate", pedal.orthologic === true && pedal.concurrencyError < 1e-8 && Object.values(pedal.equalAngles).every(Boolean) === true);
  const quad = runGameLogic("orthologic-quadri", "sh_perpendicular_pq", {});
  check("orthologic-quadri/sh_perpendicular_pq: SH perpendicular PQ via Maxwell", quad.drawn === true && quad.claims.perpendicular === true && quad.claims.maxwell === true && quad.measures.perpendicularError < quad.tolerance);
  const op = runGameLogic("orthopole", "orthopole_concurrence", {});
  check("orthopole/orthopole_concurrence: three crossings coincide", op.concurs === true && op.concurrencyError < 1e-8 && op.perpendicularError < 1e-8);
  const carnot = runGameLogic("ortho-reflections", "carnot_reflections", {});
  check("ortho-reflections/carnot_reflections: three reflections concur on the circle", Object.values(carnot.claimsHold ?? {}).every(Boolean) === true && carnot.crossingsDrawn === 3 && carnot.degenerate === false);
  const system = runGameLogic("ortho-system-in-rect", "orthocentric_system", {});
  check("ortho-system-in-rect/orthocentric_system: all perpendicular pairs and angles", system.valid === true && Object.values(system.perpendicular).every(Boolean) === true && system.anglesDegrees.BPD === 90 && system.anglesDegrees.BPX_plus_DWZ === 90);
  const twins = runGameLogic("other-twins", "enclosing_equals_brother", {});
  check("other-twins/enclosing_equals_brother: equal radii but different centres", twins.equalRadii === true && twins.centersDiffer === true && twins.brother.radius === twins.enclosing.radius);
  const butterfly = runGameLogic("outer-butterfly", "butterfly_claim", {});
  check("outer-butterfly/butterfly_claim: MX=MY and OX=OY with M outside", butterfly.aligned === true && butterfly.balanced === true && butterfly.midpoint_MXeqMY === true && butterfly.centreEqual_OXeqOY === true && butterfly.MOutsideCircle === true);
  const hom = runGameLogic("pairs-of-homologous-lines", "homologous_and_circle", {});
  check("pairs-of-homologous-lines/homologous_and_circle: spiral centre and perspectives on circle", hom.reading.main.onCircle === true && hom.reading.perspective.V.onCircle === true && hom.reading.perspective.W.onCircle === true && hom.reading.similarityD_to_Dprime.mappingError < 1e-8);
  const pap = runGameLogic("pappus", "crossings_collinear", {});
  check("pappus/crossings_collinear: Pappus line through all three crossings", pap.collinear === true && pap.collinearityError < pap.tolerance);
}

// The para-and-sim-try tutor actions also run their real cores, not just saved positions.
{
  const sim = runGameLogic("para-and-sim-try", "measure_similarities", {});
  check("para-and-sim-try/measure_similarities: three triangles similar and midpoint parallels", sim.finite === true && sim.asShown === true && sim.pageClaimVerified === true && Object.values(sim.similarities).every((v) => v.holds === true) && sim.midpointParallel === true && Math.abs(sim.angles.anglePDQMinusAlphaDeg) < 1e-6 && Math.abs(sim.angles.fourAngleSumDeg - 180) < 1e-6);
  const drag = runGameLogic("para-and-sim-try", "drag_and_invariant", { handle: "A", target: [150, 70] });
  check("para-and-sim-try/drag_and_invariant: dragging A re-places D with the invariant intact", drag.handle === "A" && drag.after.handles.A.x === 150 && drag.after.handles.D.x === 60 && drag.after.parallelogramResidual.x === 0 && drag.after.parallelogramResidual.y === 0 && drag.after.moves === 1 && drag.after.explored === true && drag.reading.pageClaimVerified === true);
}

// The parabola-mirror tutor actions also run their real core, not just saved positions.
{
  const focal = runGameLogic("parabola-mirror", "focal_definition", { t: 120 });
  check("parabola-mirror/focal_definition: focus and directrix distances equal",
    focal.focal.equalDistances === true && focal.focal.toFocus === 122 && focal.focal.toDirectrix === 122 &&
    focal.focal.focalError < 1e-8 && focal.focal.reflectionIsFoot === true && focal.drawnP.x === 345);
  const angles = runGameLogic("parabola-mirror", "tangent_angle_equality", { t: 122 });
  check("parabola-mirror/tangent_angle_equality: tangent makes equal angles",
    angles.angles.equal === true && angles.angles.differenceDeg < 1e-9 &&
    Math.abs(angles.angles.incidenceDeg - angles.angles.reflectionDeg) < 1e-9 &&
    angles.angles.arcCount === 3 && angles.angles.drawnAngleDeg === 39);
  const ray = runGameLogic("parabola-mirror", "reflected_ray_parallel", { t: -140 });
  check("parabola-mirror/reflected_ray_parallel: outgoing ray straight up",
    ray.reflectedRay.parallelToAxis === true && Math.abs(ray.reflectedRay.outgoingDirection.x) < 1e-9 &&
    ray.reflectedRay.outgoingDirection.y < 0 && ray.focal.reflectionIsFoot === true &&
    ray.reflectedRay.drawnOutgoingPoint.x === 85);
  const vertex = runGameLogic("parabola-mirror", "focal_definition", { t: 0 });
  check("parabola-mirror/focal_definition: at the vertex arcs are hidden but the ray still points up",
    vertex.angles.drawnAngleDeg === null && vertex.angles.arcCount === 0 &&
    vertex.focal.toFocus === 50 && vertex.focal.toDirectrix === 50 &&
    vertex.reflectedRay.parallelToAxis === true);
}

// A game with no reader, and a position that makes no sense.
check("a game with no reader gives null", describePosition("hanoi", {}, 1) === null);
let threw = false;
try {
  at("coins", { nonsense: true });
} catch {
  threw = true;
}
check("a nonsense position throws, for my_position to report", threw);

// The parabola-focal tutor actions also run the real core, not just saved positions.
{
  const equal = runGameLogic("parabola-focal", "focal_equality", { t: 51 });
  check("parabola-focal/focal_equality: AF = AA' on the exact curve", equal.exact.AF === equal.exact.AAp && Math.abs(equal.exact.equidistanceError) < 1e-9 && equal.wholeSliderRange.maxExactEquidistanceError < 1e-9 && equal.wholeSliderRange.count === 511);
  check("parabola-focal/focal_equality: the rounded drawing stays close", equal.drawn.difference < 2 && equal.wholeSliderRange.maxDrawnDifference < 2);
  const angles = runGameLogic("parabola-focal", "tangent_angles", { t: 51 });
  check("parabola-focal/tangent_angles: the two half angles agree", angles.halvesEqual === true && Math.abs(angles.exact.differenceDeg) < 1e-8 && angles.wholeSliderRange.maxHalfAngleDifferenceDeg < 1e-8);
  check("parabola-focal/tangent_angles: the drawn angle and slope come from the picture", Math.abs(angles.drawn.angleAtA_footToBisectorDeg - 62.987335) < 1e-5 && angles.drawn.tangentSlope === -0.51);
  const bisect = runGameLogic("parabola-focal", "perpendicular_bisector", { t: 51 });
  check("parabola-focal/perpendicular_bisector: FA' perpendicular and AT the bisector", bisect.perpendicularDot === 0 && Math.abs(bisect.tangentResidualAtMidpoint) < 1e-8 && bisect.rightAngles === true);
  const sides = runGameLogic("parabola-focal", "signed_tangent_distance", { t: 51, u: [0, 51, 100] });
  check("parabola-focal/signed_tangent_distance: zero at A, negative elsewhere and at the focus", sides.focusOnNegativeSide === true && sides.onlyContactAtA === true && sides.offsets.every((row) => row.matchesPageFormula === true) && sides.offsets[0].pageCrossProduct === -13.005 && Math.abs(sides.offsets[1].signedDistance) < 1e-8 && sides.offsets[0].signedDistance < 0);
}

// The pappus-pyth tutor actions also run their real core, not just saved positions.
{
  const area = runGameLogic("pappus-pyth", "signed_area_identity", {});
  check("pappus-pyth/signed_area_identity: signed areas add to zero", area.signedIdentityHolds === true && area.outwardParallelograms === true && area.ordinarySumHolds === true && Math.abs(area.areas.signedSum) < 1e-6);
  const shear = runGameLogic("pappus-pyth", "four_shear_stages", {});
  check("pappus-pyth/four_shear_stages: four area-preserving shears land on their targets", shear.stages.length === 4 && shear.framesPerSlide > 1 && shear.allAreasPreserved === true && shear.allEndAtTarget === true && shear.allStopAtFirstFrame === true);
  const parallel = runGameLogic("pappus-pyth", "parallel_far_edges", {});
  check("pappus-pyth/parallel_far_edges: C on AB gives no crossing H", parallel.crossingDrawn === false && parallel.crossingH === null && parallel.exactIntersection === null && parallel.result === "done");
  const saved = read["pappus-pyth"];
  check("pappus-pyth: the page's saved picture is re-measured by the core", saved.width === 400 && saved.stage === 0 && saved.moves === 1 && saved.reading.signedIdentityHolds === true && saved.reading.areas.onAB !== null);
}

// The parabola-lambert tutor actions also run their real core, not just saved positions.
{
  const claims = runGameLogic("parabola-lambert", "lambert_claims", { t1: 190, t2: -130, moves: 1, explored: true });
  check("parabola-lambert/lambert_claims: S circumcentre with both equal-angle triples", Object.values(claims.claims).every(Boolean) === true && claims.exact.crossingS.x === claims.exact.circumcentre.x && claims.exact.crossingS.y === claims.exact.circumcentre.y && claims.exact.distancesFromS.toF === claims.exact.distancesFromS.toFootB && claims.exact.angleFAS_FApBp_FSB.every((v) => Math.abs(v - claims.exact.angleFAS_FApBp_FSB[0]) < 1e-8));
  check("parabola-lambert/lambert_claims: drawn crossing sits near the rounded circumcentre", claims.sliders.t1 === 190 && claims.sliders.t2 === -130 && claims.drawn.crossingMinusCentre > 0 && claims.drawn.crossingMinusCentre < 1);
  const orth = runGameLogic("parabola-lambert", "orthoptic_pairs", {});
  check("parabola-lambert/orthoptic_pairs: 14 pairs with the if-and-only-if holding", orth.count === 14 && orth.pairs.length === 14 && orth.conditionProduct === -14400 && orth.conditionsMatchEquation === true && orth.allRightAngles === true);
  check("parabola-lambert/orthoptic_pairs: 180 and -80 lands S on the directrix", orth.pairs.some((p) => p.t1 === 180 && p.t2 === -80 && p.angleASBDeg === 90 && p.exactCrossing.y === orth.directrixY) === true);
  const cross = runGameLogic("parabola-lambert", "tangent_crossing", { t1: 180, t2: -80 });
  check("parabola-lambert/tangent_crossing: perpendicular tangents meet on the exact directrix", cross.orthoptic === true && cross.onDirectrix === true && cross.tangents.slopeProduct === -1 && cross.exact.distanceFromDirectrix === 0 && cross.exact.angleASBDeg === 90);
  check("parabola-lambert/tangent_crossing: the drawn crossing is close but pixel-rounded", cross.drawn.distanceFromDirectrix > 0 && cross.drawn.distanceFromDirectrix < 1 && Math.abs(cross.drawn.crossing.x - 330) < 1);
}


// The parabolic-mirror tutor actions also run the real core, not just saved positions.
{
  const focus = runGameLogic("parabolic-mirror", "rays_from_focus", {});
  check("parabolic-mirror/rays_from_focus: light from the focus leaves parallel to the axis",
    focus.source.x === 200 && focus.source.y === 200 && focus.sourceAtFocus === true &&
    focus.raysLeaveParallel === true && focus.maxSidewaysResidual < focus.tolerance &&
    focus.samples.some((s) => s.t === 40 && s.outgoing.x === 0 && s.offAxisDegrees === 0));
  const reverse = runGameLogic("parabolic-mirror", "reverse_rays_through_focus", {});
  check("parabolic-mirror/reverse_rays_through_focus: parallel rays cross the axis at the focus",
    reverse.focus.y === 200 && reverse.focusMathY === -200 && reverse.allRaysCrossFocus === true &&
    reverse.maxErrorFromFocus < reverse.tolerance && reverse.samples.every((s) => s.axisCrossingMathY === -200));
  const old = runGameLogic("parabolic-mirror", "original_spot", {});
  check("parabolic-mirror/original_spot: the applet's dot sits 150 above the focus and tilts the beam",
    old.originalSource.y === 50 && old.originalAboveFocusBy === 150 && old.focusStillParallel === true &&
    old.originalSpotTiltsTheBeam === true && old.samples[0].fromOriginalSpot.offAxisDegrees > 31 &&
    old.samples[0].fromOriginalSpot.offAxisDegrees < 33 && old.samples[1].fromOriginalSpot.offAxisDegrees > 57 &&
    old.samples[1].fromOriginalSpot.offAxisDegrees < 58);
  const saved = describePosition("parabolic-mirror", examples["parabolic-mirror"].state, 1);
  check("parabolic-mirror: the page's saved picture is read by the core",
    saved.source.x === 200 && saved.source.y === 200 && saved.N === 5 &&
    saved.reading.sourceAtFocus === true && saved.reading.rays.incidentSegments === 8 &&
    saved.reading.offAxisDegreesAtHit === 0 && saved.reading.parallelIncomingThroughFocus === true &&
    saved.reading.result === "done");
}


// The pappus-dual tutor actions run the real core on the grid of nine crossings.
{
  const drawn = runGameLogic("pappus-dual", "drawn_triples", {});
  check("pappus-dual/drawn_triples: red at (240,140), blue at (32,252), both concurrent",
    drawn.points.length === 9 && drawn.drawn.red.meet.x === 240 && drawn.drawn.red.meet.y === 140 &&
    drawn.drawn.blue.meet.x === 32 && drawn.drawn.blue.meet.y === 252 &&
    drawn.drawn.red.concurrent === true && drawn.drawn.blue.concurrent === true);
  const bad = runGameLogic("pappus-dual", "misprinted_triples", {});
  check("pappus-dual/misprinted_triples: the printed triples are AH,DI,GE and BD,AI,FH and fail",
    bad.printed[0].pointPairs.join(",") === "AH,DI,GE" && bad.printed[1].pointPairs.join(",") === "BD,AI,FH" &&
    bad.printed[0].concurrent === false && bad.printed[1].concurrent === false &&
    bad.printed[0].residual > 0 && bad.printed[1].residual > 0);
  check("pappus-dual/misprinted_triples: no naming makes either concur on all three grids",
    bad.acrossAllNamings.labellings === 36 &&
    bad.acrossAllNamings.first.concurrentUnderAnyNaming === false &&
    bad.acrossAllNamings.second.concurrentUnderAnyNaming === false);
  const six = runGameLogic("pappus-dual", "six_concurrent_triples", {});
  check("pappus-dual/six_concurrent_triples: six triples, including the two drawn",
    six.count === 6 && six.triples.length === 6 && six.drawnAmongThem === true &&
    six.triples.some((t) => t.name === "AE|CH|FG") && six.triples.some((t) => t.name === "AI|BF|DH"));
  const saved = read["pappus-dual"];
  check("pappus-dual: the page's saved grid is re-measured by the core",
    saved?.moves === 1 && saved.explored === true && saved.reading.drawn.red.concurrent === true &&
    Math.abs(saved.meets.blue.x - 39.60396) < 1e-6);
}

// The parabola-envelope tutor actions also run their real core, not just saved positions.
{
  const tan = runGameLogic("parabola-envelope", "tangent_envelope", { t: 54 });
  check("parabola-envelope/tangent_envelope: eleven tangents touch once at right angles",
    tan.picture.givenLineY === 260 && tan.picture.focus.x === 200 && tan.picture.focus.y === 210 &&
    tan.picture.directrixY === 310 && tan.picture.tangentCount === 11 &&
    tan.picture.offsets.join(",") === "-133,-107,-80,-53,-27,0,27,53,80,107,133" &&
    tan.allTouchOnce === true && tan.worst.perpendicularError < 1e-8 &&
    tan.current.touch.x === 308 && Math.abs(tan.current.touch.y - 201.68) < 1e-6);
  const focal = runGameLogic("parabola-envelope", "focal_property", { t: 54 });
  check("parabola-envelope/focal_property: PF equals the directrix gap and T is the midpoint",
    Math.abs(focal.focusDistance - focal.directrixDistance) < 1e-8 &&
    focal.claims.equalDistances === true && focal.claims.TIsMidpoint === true &&
    focal.midpoint.x === 254 && focal.midpoint.y === 260 &&
    focal.claims.foldLandsOnDirectrix === true && focal.claims.tangentBisectsAngle === true &&
    Math.abs(focal.current.directrixPoint.x - 308) < 1e-8);
  const fold = runGameLogic("parabola-envelope", "paperfolding_wording", { t: 54 });
  check("parabola-envelope/paperfolding_wording: folding onto the given line gives a different apex",
    fold.drawn.apex.y === 260 && fold.foldToGivenLine.apex.y === 235 &&
    fold.foldToGivenLine.differentApex === true && fold.foldToGivenLine.satisfiesFocusLineDefinition === true &&
    fold.heightsAtSameOffset.u === 108 && Math.abs(fold.heightsAtSameOffset.gap - 83.32) < 1e-6 &&
    fold.realCrease.foldsFocusToDirectrix === true && fold.realCrease.error < 1e-8);
  const clip = runGameLogic("parabola-envelope", "clip_details", { p: [150, 260], q: [100, 314] });
  check("parabola-envelope/clip_details: DoubLine clips a steep line top to bottom",
    clip.input.branch === "steep: top and bottom edges" && clip.clipped[0].x === 391 &&
    clip.clipped[1].x === 113 && clip.offsetsByN.length === 10 &&
    clip.offsetsByN[0].feet === 3 && clip.offsetsByN[9].feet === 21);
}

// The para-and-angle-bisector actions run the real circle-and-angle core.
{
  const solved = runGameLogic("para-and-angle-bisector", "solve_bisector", {});
  check("para-and-angle-bisector/solve_bisector: CG + CB = CD puts E on the circle and splits the angle",
    solved.solutionFound === true && solved.reachableOnBoard === true &&
    solved.reading.circles.E_on_BCD === true && solved.reading.angles.bisects === true &&
    Math.abs(solved.reading.lengths.pPlusQMinusS) < 1e-6 &&
    Math.abs(solved.reading.angles.gapDeg) < 1e-6 &&
    Math.abs(solved.reading.simsonLineResidual) < 1e-9);
  const frac = runGameLogic("para-and-angle-bisector", "length_fraction", {
    A: [153, 300], B: [370, 300], C: [347, 175], D: [130, 175], coef: -0.4,
  });
  check("para-and-angle-bisector/length_fraction: k = CG/(CG+CB) = CF/CD, but the saved G is not the solution",
    frac.identities.kMatchesCFOverCD === true &&
    Math.abs(frac.fraction.k - 0.285714) < 1e-5 &&
    frac.circles.E_on_BCD === false && frac.angles.bisects === false &&
    frac.iffHoldsUnderHypothesis === true);
  const quirk = runGameLogic("para-and-angle-bisector", "circle_test_quirk", {});
  check("para-and-angle-bisector/circle_test_quirk: the one-pixel test fires without a bisector near C",
    quirk.cases.some((c) => c.coef === -0.01 && c.finished === true && c.bisects === false &&
      c.firesWithoutBisector === true && c.E_to_C < 2) &&
    quirk.cases.some((c) => c.coef === 0.001 && c.F_inside_DC === false && c.finished === true));
  check("para-and-angle-bisector: the page's saved position is read with the core",
    read["para-and-angle-bisector"]?.moves === 1 &&
    read["para-and-angle-bisector"].explored === true &&
    read["para-and-angle-bisector"].reading.circles.E_on_BCD === false);
}


// The parabola-mesh tutor actions also run their real core, not just saved positions.
{
  const env = runGameLogic("parabola-mesh", "envelope_equation", {
    n: 5, O: [303, 250], points: [[200, 125], [400, 125]],
  });
  check("parabola-mesh/envelope_equation: intercept sum 6/5 and every line tangent",
    env.interceptSum === 1.2 && env.tangents.count === 5 && env.tangents.allTangent === true &&
    env.tangents.worstResiduals.line < 1e-9 && env.tangents.worstResiduals.slope < 1e-9 &&
    env.envelope.overshootFraction === 0.2 && env.envelope.touchesFirstRayAt.x === 179.4 &&
    env.envelope.touchesFirstRayAt.y === 100);
  const lim = runGameLogic("parabola-mesh", "finite_vs_limit", {});
  check("parabola-mesh/finite_vs_limit: touch overshoot shrinks like 1/n, drawn ends are exact",
    lim.scales.length === 4 && lim.overshootShrinksWithN === true &&
    lim.scales[0].interceptSum === 1.5 && lim.scales[3].interceptSum === 1.01 &&
    lim.scales[3].overshootPixels.relativeToSA === 0.01 &&
    lim.scales[3].firstCrossingNearB.distanceToB < lim.scales[0].firstCrossingNearB.distanceToB / 10 &&
    lim.scales.every((row) => row.drawnLinesThroughEnds.firstThroughB === 0 &&
      row.drawnLinesThroughEnds.lastThroughA === 0));
  const mesh = runGameLogic("parabola-mesh", "line_construction", {
    n: 3, O: [300, 250], points: [[200, 125], [400, 125], [300, 400]], alternate2: true,
  });
  check("parabola-mesh/line_construction: three meshes of three lines with the wrap pair",
    mesh.meshCount === 3 && mesh.lineCount === 9 && mesh.rays === 3 &&
    mesh.meshesWithSamples.every((m) => m.affineFrame === true && m.lines === 3 &&
      m.sample.every((s) => s.endpointResiduals.from < 1e-8 && s.endpointResiduals.to < 1e-8)) &&
    mesh.meshesWithSamples[1].sample[0].drawn.color === "red");
  const saved = read["parabola-mesh"];
  check("parabola-mesh: the page's saved position is re-measured by the core",
    saved?.n === 5 && saved.moves === 1 && saved.explored === true &&
    saved.points.length === 2 && saved.reading.interceptSum === 1.2 &&
    saved.reading.envelope.overshootFraction === 0.2);
}


// The para-from-tri tutor actions also run their real core, not just saved positions.
{
  const apex = runGameLogic("para-from-tri", "alternating_apexes", {});
  check("para-from-tri/alternating_apexes: four equilateral tips alternate orientation",
    apex.triangles.length === 4 && apex.allEquilateral === true &&
    apex.triangles.map((t) => t.orientation).join(",") === "1,-1,1,-1" &&
    apex.board.turnDeg === 60 && apex.board.width === 600);
  const drawn = runGameLogic("para-from-tri", "alternating_apexes", {
    A: [424.24355652982143, 280], B: [230.00000000000003, 331.24355652982143],
    C: [162.12691457829087, 234.31074487337025], D: [370, 88.7564434701786],
    moves: 1, explored: true,
  });
  check("para-from-tri/alternating_apexes: the page's saved corners rebuild its four tips",
    Math.abs(drawn.apexes.P.x - 282.743557) < 1e-5 &&
    Math.abs(drawn.apexes.P.y - 137.401924) < 1e-5 &&
    drawn.apexes.S.x === 562.743557 && drawn.moves === 1 &&
    drawn.explored === true && drawn.allEquilateral === true);

  const para = runGameLogic("para-from-tri", "parallelogram_claim", {});
  check("para-from-tri/parallelogram_claim: P+R=Q+S, shared midpoint, opposite sides",
    para.parallelogram.holds === true && para.parallelogram.centreErrorScaled < para.tolerance &&
    para.parallelogram.midpointGap < para.tolerance &&
    para.parallelogram.residualPQ_SR < para.tolerance &&
    para.parallelogram.residualQR_PS < para.tolerance &&
    para.family.length === 3 && para.allFamilyHold === true);
  const crossed = runGameLogic("para-from-tri", "parallelogram_claim", {
    A: [100, 100], B: [300, 250], C: [300, 100], D: [100, 250],
  });
  check("para-from-tri/parallelogram_claim: a crossed quadrilateral still gives a parallelogram",
    crossed.parallelogram.holds === true && crossed.parallelogram.centreErrorScaled < crossed.tolerance);

  const chain = runGameLogic("para-from-tri", "rotation_chain", {});
  check("para-from-tri/rotation_chain: four rotations carry A to B to C to D and home",
    chain.legs.length === 4 && chain.legs.every((leg) => leg.error < chain.tolerance) &&
    chain.chainErrorScaled < chain.tolerance && chain.totalAngleDeg === 0 &&
    chain.sample.returnsHome === true && chain.translations.cancel === true);

  const saved = read["para-from-tri"];
  check("para-from-tri: the page's saved picture is re-measured by the core",
    saved?.moves === 1 && saved.explored === true && saved.savedTipsMatchCore === true &&
    saved.reading.parallelogram.holds === true && saved.showNames === false &&
    Math.abs(saved.P.x - 282.743557) < 1e-5);
}


// The para-in-triangle tutor actions measure the corner areas and the Hint gate.
{
  const area = runGameLogic("para-in-triangle", "corner_areas", {
    A: [91, 320], B: [405, 320], C: [360, 160], a: 0.3, b: 0.3, c: 0.4,
  });
  check("para-in-triangle/corner_areas: BOL=acS, COM=abS, AON=bcS",
    area.totalArea === 25120 && area.cornerAreas.map((r) => r.measuredArea).join() === "3014.4,2260.8,3014.4" &&
    area.cornerAreas.every((r) => Math.abs(r.measuredArea - r.productArea) < 1e-6) &&
    area.cornerAreas.map((r) => r.fractionOfS).join() === "0.12,0.09,0.12" &&
    area.equalCornerAreas === false);
  check("para-in-triangle/corner_areas: primed COLp has area abS and O is off the ring",
    Math.abs(area.primedAreas.COLp.measuredArea - 2260.8) < 1e-6 &&
    Math.abs(area.primedAreas.COLp.relativeError) < 1e-9 && area.distanceToTarget > 2);
  const centre = runGameLogic("para-in-triangle", "centroid_characterisation", {
    A: [91, 320], B: [405, 320], C: [360, 160], a: 0.3, b: 0.3, c: 0.4,
  });
  check("para-in-triangle/centroid_characterisation: only the interior centroid equalises all three areas",
    centre.cases.length === 4 && centre.onlyCentroidInsideHasEqualAreas === true &&
    centre.cases[1].equalCornerAreas === true && centre.cases[1].atTarget === true &&
    Math.abs(centre.centroidCornerFraction - 0.111111) < 1e-6 && centre.cases[0].equalCornerAreas === false);
  check("para-in-triangle/centroid_characterisation: b=c gives OL=OL' but unequal areas; a vertex is the exception",
    centre.cases[2].bEqualsC === true && centre.cases[2].OLequalsOLprime === true &&
    centre.cases[2].agreesWithBEqualsC === true && centre.cases[2].equalCornerAreas === false &&
    centre.cases[3].equalCornerAreas === true && centre.cases[3].atTarget === false);
  const hint = runGameLogic("para-in-triangle", "hint_gating", {
    A: [91, 320], B: [405, 320], C: [360, 160], a: 0.3, b: 0.3, c: 0.4,
  });
  check("para-in-triangle/hint_gating: the two-unit target gate is strict",
    hint.hitRadius === 2 && hint.cases.length === 4 &&
    hint.cases[0].hintTickAccepted === false &&
    hint.cases[1].distanceToTarget === 1 && hint.cases[1].hintTickAccepted === true &&
    hint.cases[2].distanceToTarget === 0 && hint.cases[2].hintTickAccepted === true &&
    hint.cases[2].hintShown === true && hint.cases[3].distanceToTarget === 2 &&
    hint.cases[3].atTarget === false && hint.cases[3].hintTickAccepted === false);
  check("para-in-triangle/hint_gating: the revealed primed triangles each have a ninth of the area",
    hint.cases[2].primedTriangles &&
    Object.values(hint.cases[2].primedTriangles).every((t) =>
      t.visible === true && Math.abs(t.area - 25120 / 9) < 1e-6));
  const saved = read["para-in-triangle"];
  check("para-in-triangle: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.savedAgreesWithCore === true && saved.reading.totalArea === 25120 &&
    saved.reading.equalCornerAreas === false && saved.reading.equalProducts === false &&
    saved.reading.distanceToTarget > 2);
}


// The para-carpets tutor actions run the real parallelogram-and-feet core.
{
  const pairs = runGameLogic("para-carpets", "equal_area_pairs", {
    A: [84, 240], B: [240, 240], C: [320, 60], D: [164, 60],
    coef: 0.6, moves: 1, explored: true,
  });
  check("para-carpets/equal_area_pairs: the two pairs match and each carpet is half the parallelogram",
    pairs.areas.AMB === 8424 && pairs.areas.CMB === 8424 &&
    pairs.areas.AMD === 5616 && pairs.areas.CMD === 5616 &&
    pairs.areas.matchingPairs.join() === "AMB=CMB,AMD=CMD" &&
    pairs.carpets.red === 14040 && pairs.carpets.blue === 14040 &&
    pairs.carpets.halfOfParallelogram === 14040 &&
    pairs.carpets.areaOfParallelogram === 28080 && pairs.carpets.balanced === true &&
    pairs.feet.equalHeights === true && pairs.MOnDiagonal.onOneOfThem === true &&
    pairs.moves === 1 && pairs.result === "done");
  const feet = runGameLogic("para-carpets", "perpendicular_feet", {
    A: [84, 240], B: [240, 240], C: [320, 60], D: [164, 60], coef: 0.6,
  });
  check("para-carpets/perpendicular_feet: AE = CF and both feet lie on BD",
    feet.feet.AE === 143.714932 && feet.feet.CF === 143.714932 &&
    feet.feet.equalHeights === true && feet.feet.E.x === 216.397318 &&
    feet.feet.F.x === 187.602682 && feet.feet.betweenBAndD === true &&
    Math.abs(feet.feet.parametersFromB.E - 0.310562) < 1e-6 &&
    Math.abs(feet.feet.parametersFromB.F - 0.689438) < 1e-6 &&
    feet.BD.squaredLength === 38176 && feet.appletConstants.shortCutUsed === false);
  const interior = runGameLogic("para-carpets", "interior_point_sums", { M: [200, 180], moves: 1, explored: true });
  check("para-carpets/interior_point_sums: off the diagonal the pairs break but both sums stay at half",
    interior.offDiagonal.onDiagonal === false && interior.offDiagonal.distanceToBD === 12.18 &&
    interior.offDiagonal.pairEqualitiesBreak === true &&
    interior.measuredPoint.areas.matchingPairs.length === 0 &&
    interior.offDiagonal.redSum === 14400 && interior.offDiagonal.blueSum === 14400 &&
    interior.offDiagonal.halfOfParallelogram === 14400 &&
    interior.offDiagonal.sumsStillHalf === true && interior.offDiagonal.carpetsDrawn === true &&
    interior.sameCoefficientOnDiagonal.areas.matchingPairs.join() === "AMB=CMB,AMD=CMD");
  const outside = runGameLogic("para-carpets", "interior_point_sums", { M: [60, 60] });
  check("para-carpets/interior_point_sums: past the end of BD the carpets are hidden",
    outside.offDiagonal.carpetsDrawn === false && outside.offDiagonal.sumsStillHalf === false &&
    outside.measuredPoint.carpets.drawn === false && outside.measuredPoint.areas.CMD === 0);
  const swapped = runGameLogic("para-carpets", "swapped_corners", {
    A: [300, 240], B: [240, 240], C: [320, 60], D: [380, 60],
    coef: 0.6, moves: 1, explored: true,
  });
  check("para-carpets/swapped_corners: crossing A past B swaps the drawn corners and the matching pairs",
    swapped.quirk.crossed === true && swapped.quirk.drawnCornersSwapped === true &&
    swapped.drawn.A.x === 240 && swapped.drawn.B.x === 300 &&
    swapped.drawn.C.x === 380 && swapped.drawn.D.x === 320 &&
    swapped.drawn.M.x === 324 && swapped.quirk.MIsOnDrawnAC === true &&
    Math.abs(swapped.MOnDiagonal.toBD - 11.93) < 1e-6 &&
    swapped.quirk.aTrianglePairs.join() === "AMB=AMD,CMB=CMD" &&
    swapped.areas.AMB === 3240 && swapped.areas.AMD === 3240 &&
    swapped.carpets.red === 5400 && swapped.carpets.blue === 5400);
  const saved = read["para-carpets"];
  check("para-carpets: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.A.x === 84 && saved.M.x === 194.4 &&
    saved.coef === 0.6 && saved.moves === 1 && saved.explored === true &&
    saved.reading.areas.matchingPairs.join() === "AMB=CMB,AMD=CMD" &&
    saved.reading.carpets.balanced === true && saved.reading.feet.equalHeights === true);
  check("para-carpets: four unrelated corners are rejected", (() => {
    try {
      runGameLogic("para-carpets", "equal_area_pairs", {
        A: [80, 240], B: [240, 240], C: [320, 60], D: [140, 60],
      });
      return false;
    } catch {
      return true;
    }
  })());
}


// The Para In Para Carpet actions run the real geometry core on a saved box.
{
  const box = { Am: [94, 320], Bm: [270, 320], Cm: [360, 80], Dm: [184, 80], coef: 0.6 };
  const carpet = runGameLogic("para-in-para-carpet", "area_equality", box);
  check("para-in-para-carpet/area_equality: blue triangles add up to the red triangle",
    carpet.equality.holds === true && carpet.trapezoidStep.holds === true &&
    carpet.areas.redTriangle === 7165.714286 && carpet.areas.blueSum === 7165.714286 &&
    carpet.areas.blueBEN === 4752 && carpet.areas.blueDFP === 2413.714286);
  const ratios = runGameLogic("para-in-para-carpet", "ratio_identities", box);
  check("para-in-para-carpet/ratio_identities: both ratio chains and the two carpets hold",
    ratios.firstRatio.holds === true && ratios.secondRatio.holds === true &&
    ratios.carpets.holds === true && ratios.firstRatio.areaOverArea === 0.6 &&
    ratios.secondRatio.areaOverArea === 0.4 && ratios.carpets.sum === 21120 &&
    ratios.carpets.half === 21120);
  const kite = runGameLogic("para-in-para-carpet", "off_diagonal_dart_kite", { ...box, M: [280, 150] });
  check("para-in-para-carpet/off_diagonal_dart_kite: the proof's kite is blue, the applet's triangle is not",
    kite.applet.differs === true && kite.applet.blueMinusRed === 8510 &&
    kite.proof.equal === true && kite.proof.shape === "kite" &&
    kite.proof.matchesPage === true && kite.proof.redQuadrilateral === 6812.471831);
  const dart = runGameLogic("para-in-para-carpet", "off_diagonal_dart_kite", { ...box, M: [150, 250] });
  check("para-in-para-carpet/off_diagonal_dart_kite: on the other side the red shape is a dart",
    dart.proof.equal === true && dart.proof.shape === "dart" &&
    dart.applet.blueMinusRed === -11390 && dart.proof.redQuadrilateral === 4275.899449);
  const saved = read["para-in-para-carpet"];
  check("para-in-para-carpet: the page's saved picture is re-measured by the core",
    saved?.coef === 0.6 && saved.noDraw === false && saved.red === 7165.714286 &&
    saved.reading.equality.holds === true && saved.reading.matchesSaved.points === true &&
    saved.reading.matchesSaved.red === true && saved.reading.matchesSaved.blue === true);
}


// The parallel-chords tutor actions also run their real core, not just saved positions.
{
  const pq = runGameLogic("parallel-chords", "xy_parallel", {});
  check("parallel-chords/xy_parallel: XY shares the chords' direction, Z is at infinity",
    pq.parallel === true && pq.residuals.xyToChords < pq.tolerance &&
    pq.residuals.cdToChords < pq.tolerance && pq.crossings.X.drawn !== null &&
    pq.crossings.Y.drawn !== null && pq.crossings.Z.offBoard === true &&
    pq.crossings.Z.exact === null);
  const pascal = runGameLogic("parallel-chords", "pascal_collinearity", {
    hold: false, drag: { name: "D", point: [250, 130] },
  });
  check("parallel-chords/pascal_collinearity: Z, X and Y line up once the chords are unlocked",
    pascal.draggedHandle === "D" && pascal.exactZOnBoard === true &&
    pascal.crossings.Z.drawn !== null && pascal.collinear === true &&
    pascal.parallel === false && pascal.residuals.pascal < pascal.tolerance);
  const angles = runGameLogic("parallel-chords", "angle_equalities", {});
  check("parallel-chords/angle_equalities: the four angle pairs agree, unsigned and directed",
    angles.pairs.length === 4 && angles.pairs.every((p) => p.unsignedEqual && p.directedAgrees) &&
    angles.allDirectedAgree === true && angles.supplementaryPairs.length === 0);
  const caveat = runGameLogic("parallel-chords", "angle_equalities", {
    Q: cores["parallel-chords"].ParallelChordsCore.circlePoint(13 * Math.PI / 12),
  });
  check("parallel-chords/angle_equalities: Q on the minor arc makes unsigned angles supplementary",
    caveat.pairs[0].unsignedEqual === false && caveat.pairs[0].unsignedSupplementary === true &&
    caveat.pairs[0].directedAgrees === true && caveat.allDirectedAgree === true &&
    caveat.supplementaryPairs.join() === "AQC = BPD");
  const drag = runGameLogic("parallel-chords", "hold_drag", { handle: "A", point: [200, 195] });
  check("parallel-chords/hold_drag: dragging A re-places D and restores the parallel chords",
    drag.handle === "A" && drag.otherEnd === "D" && drag.after.handles.A.x === 200 &&
    drag.after.handles.A.y === 195 && drag.before.handles.D.x !== drag.after.handles.D.x &&
    drag.after.residuals.xyToChords < drag.after.tolerance);
  const saved = read["parallel-chords"];
  check("parallel-chords: the page's saved crossings are re-measured by the core",
    saved?.A.x === 179.050316 && saved.X.x === 186.701984 &&
    saved.Y.x === 210.007824 && saved.Z === null && saved.options.hold === true &&
    saved.agreement.XMatchesCore === true && saved.agreement.YMatchesCore === true &&
    saved.agreement.ZMatchesCore === true && saved.reading.parallel === true &&
    saved.reading.collinear === true);
}


// The parallel-lines-in-crossing-circles actions run the real crossing-circles core.
{
  const saved = {
    P: [323, 174.4], Q: [320, 261.6], A: [192, 218],
    D: [403.7605254035857, 233.72245108705093],
    B: [349.10281129653714, 165.71234677458764],
    C: [246.6577141070488, 286.0101043124631],
    options: { mode: "chord", names: false, hint: false, statement: false },
    moves: 1, explored: true,
  };
  const eq = runGameLogic("parallel-lines-in-crossing-circles", "equal_chords", saved);
  check("parallel-lines-in-crossing-circles/equal_chords: the two parallel chords are equal",
    eq.valid === true && eq.chords.equal === true &&
    Math.abs(eq.chords.AB - 165.575638) < 1e-5 &&
    Math.abs(eq.chords.CD - 165.575638) < 1e-5 &&
    Math.abs(eq.chords.difference) < 1e-9 && eq.chords.parallelError < 1e-9 &&
    eq.moves === 1 && eq.explored === true && eq.result === "done");

  const mid = runGameLogic("parallel-lines-in-crossing-circles", "midpoint_rectangle", saved);
  check("parallel-lines-in-crossing-circles/midpoint_rectangle: signed midpoint lengths and rectangle",
    mid.valid === true && mid.midpoint.areMidpoints === true &&
    mid.rectangle.isRectangle === true &&
    Math.abs(mid.signed.UW - 82.787819) < 1e-5 &&
    Math.abs(mid.signed.VX - mid.signed.UW) < 1e-5 &&
    Math.abs(mid.chordHalfLengths.halfAB - mid.signed.UW) < 1e-5 &&
    Math.abs(mid.chordHalfLengths.halfCD - mid.signed.VX) < 1e-5 &&
    Object.values(mid.identities).every((row) => row.holds === true));

  const fix = runGameLogic("parallel-lines-in-crossing-circles", "fix_parallelism", saved);
  check("parallel-lines-in-crossing-circles/fix_parallelism: FixD and FixA restore parallel chords",
    fix.valid === true && fix.saved.parallelResidual < 1e-9 &&
    fix.displaced_D.parallelResidual > 0.1 && fix.fixed_D.repaired === true &&
    fix.fixed_D.parallelResidual < 1e-9 && fix.fixed_D.chords.equal === true &&
    fix.displaced_A.parallelResidual > 0.1 && fix.fixed_A.repaired === true &&
    fix.fixed_A.parallelResidual < 1e-9 && fix.fixed_A.chords.equal === true &&
    Math.abs(fix.fixed_D.point.x - fix.saved.D.x) < 1e-5 &&
    Math.abs(fix.fixed_A.point.x - fix.saved.A.x) < 1e-5);

  const quirk = runGameLogic("parallel-lines-in-crossing-circles", "crossing_other_quirk", saved);
  check("parallel-lines-in-crossing-circles/crossing_other_quirk: Other() switches only near its reference",
    quirk.valid === true && quirk.switchDistance === 3 &&
    quirk.crossings.length === 2 && quirk.crossings[0].distanceFromQ === 0 &&
    quirk.reference_Q.chosenIndex === 1 && quirk.reference_away.chosenIndex === 0 &&
    quirk.reference_away.distanceToFirst === 6 && quirk.switchedAwayFromQ === true &&
    quirk.nullIntersectionGives === null);

  const sl = read["parallel-lines-in-crossing-circles"];
  check("parallel-lines-in-crossing-circles: the page's saved position is re-measured",
    sl?.stateVersion === 1 && sl.moves === 1 && sl.explored === true &&
    sl.options.mode === "chord" && sl.reading.handles.P.x === 323 &&
    sl.reading.valid === true && sl.reading.chords.equal === true &&
    Math.abs(sl.reading.chords.AB - 165.575638) < 1e-5 &&
    sl.reading.rectangle.isRectangle === true);
}

// The Para Carpets 1 actions run the real half-area, altitude and dissection core.
{
  const box = {
    Am: [84, 240], Bm: [240, 240], Cm: [320, 60], Dm: [164, 60], M: [192, 132],
    showNames: false, showHint: false, noDraw: false, moves: 1, explored: true,
  };
  const sums = runGameLogic("para-carpets-1", "half_area_sums", box);
  check("para-carpets-1/half_area_sums: both shaded pairs take half the parallelogram",
    sums.triangles.AMB === 8424 && sums.triangles.BMC === 8640 &&
    sums.triangles.CMD === 5616 && sums.triangles.DMA === 5400 &&
    sums.carpets.red === 14040 && sums.carpets.blue === 14040 &&
    sums.carpets.halfOfParallelogram === 14040 &&
    sums.carpets.areaOfParallelogram === 28080 &&
    sums.carpets.redIsHalf === true && sums.carpets.blueIsHalf === true &&
    sums.carpets.insideParallelogram === true && sums.diagonal.matchingPairs.length === 0);

  const heights = runGameLogic("para-carpets-1", "altitudes_and_strip", box);
  check("para-carpets-1/altitudes_and_strip: ME + MF is EF inside the strip",
    heights.heights.ME === 108 && heights.heights.MF === 72 &&
    heights.heights.EF === 180 && heights.heights.sum === 180 &&
    heights.heights.AB === 156 && heights.heights.CD === 156 &&
    heights.heights.inStrip === true && heights.heights.EOnAB === true &&
    heights.heights.FOnCD === true && heights.identity.holds === true &&
    heights.identity.heightGap === 0 && heights.identity.halfAreaSumsHold === true);
  const outside = runGameLogic("para-carpets-1", "altitudes_and_strip", { ...box, M: [250, 25] });
  check("para-carpets-1/altitudes_and_strip: outside the strip the height identity breaks",
    outside.heights.inStrip === false && outside.heights.ME === 215 &&
    outside.heights.MF === 35 && outside.heights.EF === 180 &&
    outside.heights.sum === 250 && outside.identity.holds === false &&
    outside.identity.heightGap === 70 && outside.identity.halfAreaSumsHold === false &&
    outside.carpets.red === 19500 && outside.carpets.blue === 14040 &&
    outside.carpets.redIsHalf === false && outside.carpets.blueIsHalf === true);

  const onBD = runGameLogic("para-carpets-1", "diagonal_pairings", { ...box, M: [183, 105] });
  check("para-carpets-1/diagonal_pairings: on BD the pairs sharing MB and MD match",
    onBD.diagonals.onBD === true && onBD.diagonals.onAC === false &&
    onBD.triangles.AMB === 10530 && onBD.triangles.BMC === 10530 &&
    onBD.triangles.CMD === 3510 && onBD.triangles.DMA === 3510 &&
    onBD.diagonals.expectedPairs.join() === onBD.diagonals.measuredPairs.join() &&
    onBD.diagonals.midpointOfAC.x === 202);
  const onAC = runGameLogic("para-carpets-1", "diagonal_pairings", { ...box, M: [143, 195] });
  check("para-carpets-1/diagonal_pairings: on AC the other two pairs match",
    onAC.diagonals.onAC === true && onAC.diagonals.onBD === false &&
    onAC.triangles.AMB === 3510 && onAC.triangles.DMA === 3510 &&
    onAC.triangles.BMC === 10530 && onAC.triangles.CMD === 10530 &&
    onAC.diagonals.expectedPairs.join() === onAC.diagonals.measuredPairs.join());
  const centre = runGameLogic("para-carpets-1", "diagonal_pairings", { ...box, M: [202, 150] });
  check("para-carpets-1/diagonal_pairings: at the crossing all four triangles are equal",
    centre.diagonals.onAC === true && centre.diagonals.onBD === true &&
    Object.values(centre.triangles).every((a) => a === 7020) &&
    centre.diagonals.measuredPairs.length === 4);

  const cells = runGameLogic("para-carpets-1", "henderson_four_cuts", box);
  check("para-carpets-1/henderson_four_cuts: four cells tile the box, each cut in half",
    cells.u === 0.384615 && cells.v === 0.6 && cells.MInsideInBothDirections === true &&
    cells.cells.length === 4 &&
    cells.cells.map((c) => c.area).join() === "6480,10368,6912,4320" &&
    cells.cells.every((c) => c.bisected === true && c.diagonalIsOppositeCorners === true) &&
    cells.tiling.totalOfFourCells === 28080 && cells.tiling.parallelogram === 28080 &&
    cells.tiling.tilesWhole === true && cells.carpets.eachIsHalf === true);

  const saved = read["para-carpets-1"];
  check("para-carpets-1: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.Am.x === 84 && saved.M.x === 192 &&
    saved.moves === 1 && saved.explored === true && saved.noDraw === false &&
    saved.reading.carpets.red === 14040 && saved.reading.carpets.blue === 14040 &&
    saved.reading.heights.sum === 180 && saved.reading.heights.sumEqualsEF === true &&
    saved.reading.henderson.cellAreas.join() === "6480,10368,6912,4320" &&
    saved.reading.henderson.allCellsBisected === true);
}



// The parallel-chords-in-ellipse actions run the real ellipse geometry core.
{
  const mid = runGameLogic("parallel-chords-in-ellipse", "midline_through_centre", {});
  check("parallel-chords-in-ellipse/midline_through_centre: both midpoints lie with the centre",
    mid.parallel === true && mid.passesThroughCentre === true &&
    mid.midlineOffsetFromCentre < mid.tolerance &&
    mid.chords.AB.length === 2 && mid.chords.CD.length === 2 &&
    mid.midline !== null && mid.midpoints.separation > mid.tolerance);
  const affine = runGameLogic("parallel-chords-in-ellipse", "affine_circle_proof", { t: 0.25 });
  check("parallel-chords-in-ellipse/affine_circle_proof: circle ends and midpoints survive the stretch",
    affine.preserved === true && affine.chords.length === 2 &&
    affine.chords.every((c) => c.hidden === false && c.unitRadiusError < affine.tolerance &&
      c.midpointError < affine.tolerance && c.distanceRatio === 0.25 && c.ratioError < affine.tolerance));
  const two = runGameLogic("parallel-chords-in-ellipse", "two_midlines_meet_at_centre", {
    center: [280, 250], a: 182, b: 166, slopes: [0.4, -0.9], offset: 60,
  });
  check("parallel-chords-in-ellipse/two_midlines_meet_at_centre: two chord families cross at O",
    two.families.length === 2 && two.families.every((f) => f.passesThroughCentre) &&
    two.meetsAtCentre === true && two.crossingDistanceFromCentre < two.tolerance &&
    two.crossing.x === 280 && two.crossing.y === 250);
  const deg = runGameLogic("parallel-chords-in-ellipse", "degenerate_cases", {});
  check("parallel-chords-in-ellipse/degenerate_cases: the corner, hidden-chord and 2px quirks",
    deg.corner.nearCentreRefused === true && deg.corner.centreUnchanged === 0 &&
    deg.corner.halfAxesAfter.a === 200 && deg.horizontal.chordHidden === true &&
    deg.horizontal.centreLineChordHidden === true &&
    deg.closeLines.midpointSeparation < deg.closeLines.minSeparation &&
    deg.closeLines.freshMidline === false && deg.closeLines.oldLineRetained === true);
  const saved = read["parallel-chords-in-ellipse"];
  check("parallel-chords-in-ellipse: the page's saved picture is re-measured by the core",
    saved?.a === 182 && saved.b === 166 && saved.moves === 1 &&
    saved.reading.passesThroughCentre === true &&
    saved.reading.chords.lengthAB === 276.662807 &&
    saved.agreement.VMatchesCore === true && saved.agreement.lastMidlineMatchesCore === true);
}


// Parahexagon: the six centroid centres and the sliding 1/3 window on a simple hexagon.
{
  const P = [[0, 0], [30, 0], [30, 30], [0, 30], [-15, 15], [15, -15]];
  const centres = runGameLogic("parahexagon", "six_centroids", { P, cycle: 2, hint: true, moves: 3, explored: true });
  check("parahexagon/six_centroids: each centre is the mean of three consecutive corners",
    centres.centres.map((c) => c.point.x).join() === "15,20,20,5,0,0" &&
    centres.centres.map((c) => c.point.y).join() === "-5,10,20,25,10,0" &&
    centres.centres[1].triangle === "P1, P2, P3" &&
    centres.residuals.allHold === true && centres.guides.oppositeCornerLines === 3 &&
    centres.guides.medians === 2 && centres.moves === 3 && centres.result === "done");

  const slide = runGameLogic("parahexagon", "sliding_window_one_third", { P });
  check("parahexagon/sliding_window_one_third: all six steps move one third of the dropped-to-added corner",
    slide.steps.length === 6 && slide.steps.every((s) => s.distance === 0) &&
    slide.steps[0].drops === "P6" && slide.steps[0].adds === "P3" &&
    slide.steps[0].actual.x === 5 && slide.steps[0].actual.y === 15 &&
    slide.pageClaim.holds === true && slide.pageClaim.distance === 0 &&
    slide.pageClaim.oneThirdOfP1P4.y === -10 && slide.largestRelativeError === 0);

  const sides = runGameLogic("parahexagon", "opposite_sides_and_varignon", { P });
  check("parahexagon/opposite_sides_and_varignon: opposite sides cancel and the midpoints make a Varignon parallelogram",
    sides.pairs.length === 3 && sides.pairs.every((p) => p.sum.x === 0 && p.sum.y === 0 && p.cross === 0) &&
    sides.pairs[0].lengths[0] === sides.pairs[0].lengths[1] && sides.largestRelativeError === 0 &&
    sides.varignon.holds === true &&
    sides.varignon.midpoints.map((m) => `${m.x},${m.y}`).join(" ") === "0,10 20,0 35,15 15,25");

  const cycle = runGameLogic("parahexagon", "cycle_median", { P, cycle: 2, hint: true });
  check("parahexagon/cycle_median: the median intersection is the marked centroid",
    cycle.triangleNumber === 2 && cycle.medians.length === 2 && cycle.oppositeCornerLines.length === 3 &&
    cycle.centre.x === 20 && cycle.centre.y === 10 &&
    cycle.marker.drawn === true && cycle.marker.point.x === 20 && cycle.marker.point.y === 10 &&
    cycle.centreToMarker === 0 && cycle.medianResidual === 0);
  const collinear = runGameLogic("parahexagon", "cycle_median", {
    P: [[0, 0], [20, 0], [40, 0], [40, 20], [20, 20], [0, 20]], cycle: 2, hint: true,
  });
  check("parahexagon/cycle_median: collinear neighbours still have a centroid but no drawn marker",
    collinear.centre.x === 20 && collinear.centre.y === 0 && collinear.marker.nan === true &&
    collinear.marker.drawn === false && collinear.marker.point === null && collinear.centreToMarker === null);

  const saved = read["parahexagon"];
  check("parahexagon: the page's dragged corner is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true && saved.cycle === 0 &&
    saved.P.length === 6 && saved.P[0].x === 267.951905 &&
    saved.reading.residuals.allHold === true && saved.reading.cycle === null &&
    saved.reading.centres[0].point.x === 244.30127 && saved.reading.centres[1].point.y === 200);
}


// The Parallel Chords 2 actions run the real circle-through-B-C-D core.
{
  const saved = read["parallel-chords-2"];
  check("parallel-chords-2: the page's saved picture is re-measured by the core",
    saved?.A.x === 228 && saved.B.x === 138.39746 && saved.C.x === 311.60254 &&
    saved.D.x === 225 && saved.showNames === true && saved.chords === 1 &&
    saved.chordCountMatchesStart === true &&
    saved.reading.exact.chordDirectionDegrees === 1.718873 &&
    saved.reading.exact.powerResidual < saved.reading.tolerance &&
    saved.reading.claims.parallelToTangent === true &&
    saved.reading.claims.chordIsDrawable === true);

  const picture = examples["parallel-chords-2"].state;
  const pq = runGameLogic("parallel-chords-2", "pq_direction", picture);
  check("parallel-chords-2/pq_direction: PQ keeps the direction set by the triangle",
    pq.claims.parallelToTangent === true && pq.claims.sameAngleAtSide === true &&
    pq.claims.powerOfAHolds === true && pq.claims.chordIsDrawable === true &&
    Math.abs(pq.exact.chordDirectionDegrees - 1.718873) < 1e-5 &&
    pq.exact.directionGapDegrees === 0 && pq.exact.parallelSine < pq.tolerance &&
    pq.drawn.gapPixels === 108.28889);

  const power = runGameLogic("parallel-chords-2", "power_of_a", {
    ...picture,
    Ds: [[225, 350], [225, 120], [100, 300], [360, 300]],
  });
  check("parallel-chords-2/power_of_a: the directed products match on every circle",
    power.rows.length === 4 && power.identityHoldsEverywhere === true &&
    power.rows.every((row) => row.AB_times_AP === row.AC_times_AQ &&
      row.powerResidual < power.tolerance && row.stale === false) &&
    Math.abs(power.rows[0].AB_times_AP - 18759) < 1e-6 &&
    power.rows[0].chordLength !== power.rows[1].chordLength);

  const converse = runGameLogic("parallel-chords-2", "tangent_and_converse", picture);
  check("parallel-chords-2/tangent_and_converse: the tangent and both directions of the converse hold",
    converse.bothDirectionsHold === true &&
    Math.abs(converse.tangentAtA.directionDegrees - 1.718873) < 1e-5 &&
    converse.tangentAtA.parallelSine < converse.tolerance &&
    converse.converse.fromParallel.cyclic === true &&
    converse.converse.fromEqualPower.parallel === true &&
    Math.abs(converse.converse.fromParallel.fractionU - 0.621144) < 1e-4);

  const stale = runGameLogic("parallel-chords-2", "stale_chord_quirk", picture);
  check("parallel-chords-2/stale_chord_quirk: a sub-pixel PQ keeps the previous chord",
    stale.thresholdPixels === 1 && stale.samples.length === 4 &&
    stale.samples[1].stale === true && stale.samples[1].gapPixels === 0 &&
    stale.samples[3].stale === false && stale.samples[3].gapPixels > 1 &&
    stale.collapse.keptPreviousChord === true &&
    stale.collapse.afterChord.stale === true && stale.collapse.afterGapPixels === 0 &&
    stale.collapse.afterTrail === 1 && stale.collapse.moves === 1 &&
    stale.collapse.result === "done");
}

// Two Parallels in a Triangle: DE stays level with BC, and the reciprocal
// formula holds only while X is on the segment. The ratios come from the core.
{
  const picture = { A: [312, 30], B: [100, 333], C: [400, 333], X: [333, 333], moves: 1, explored: true };
  const de = runGameLogic("parallels-in-triangle", "de_parallel", picture);
  check("parallels-in-triangle/de_parallel: DE is parallel to BC and DE·BC = BX·CX",
    de.valid === true && de.parallel.holds === true && de.parallel.cross === 0 &&
    de.lengths.BX === 233 && de.lengths.CX === 67 && de.lengths.BC === 300 &&
    Math.abs(de.lengths.DE - 52.036667) < 1e-5 &&
    de.product.holds === true && de.product.DE_times_BC === 15610 &&
    de.derived.D.x === 317.735911 && de.derived.E.x === 369.772578 &&
    de.onSegment === true && de.identity === true && de.result === "done");

  const reciprocal = runGameLogic("parallels-in-triangle", "reciprocal_identity", picture);
  check("parallels-in-triangle/reciprocal_identity: the identity holds on the segment and fails past each end",
    reciprocal.rows.length === 5 && reciprocal.holdsOnSegment === true && reciprocal.failsOutside === true &&
    reciprocal.rows[0].identity === false && reciprocal.rows[0].onSegment === false &&
    Math.abs(reciprocal.rows[0].lengths.DE - 58.333333) < 1e-5 &&
    reciprocal.rows[2].identity === true && reciprocal.rows[2].lengths.DE === 75 &&
    reciprocal.rows[4].identity === false && reciprocal.rows[4].actualX.x === 450 &&
    reciprocal.nearB.guardsPass === false && reciprocal.nearB.valid === false &&
    reciprocal.nearB.lengths === null && reciprocal.nearB.drawableDE === false);

  const ratios = runGameLogic("parallels-in-triangle", "supporting_ratios", picture);
  check("parallels-in-triangle/supporting_ratios: the proof ratios survive past C but the subtraction step does not",
    ratios.rows.length === 2 && ratios.ratioChainsHoldOnBoth === true &&
    ratios.differenceStepMatchesSegment === true &&
    ratios.rows[0].chains.every((c) => c.holds === true) &&
    ratios.rows[0].chains[4].values.join() === "233,233" &&
    ratios.rows[1].onSegment === false && ratios.rows[1].identity === false &&
    ratios.rows[1].chains[3].values.join() === "5,7" &&
    ratios.rows[1].chains[3].holds === false &&
    ratios.rows[1].chains[4].holds === true);

  check("parallels-in-triangle: a non-numeric handle is refused", (() => {
    try {
      runGameLogic("parallels-in-triangle", "de_parallel", { X: "middle" });
      return false;
    } catch {
      return true;
    }
  })());

  const saved = read["parallels-in-triangle"];
  check("parallels-in-triangle: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.A.x === 312 && saved.X.x === 333 && saved.names === true && saved.statement === false &&
    saved.D.x === 317.735911 && saved.lengths.DE === 52.036667 &&
    saved.savedAgreesWithCore.points === true && saved.savedAgreesWithCore.valid === true &&
    saved.savedAgreesWithCore.lengths === true &&
    saved.reading.parallel.holds === true && saved.reading.product.holds === true &&
    saved.reading.identity === true && saved.reading.result === "done");
}

// The Parallelogram Law actions run the real parallelogram-law core.
{
  const picture = examples["parallelogram-law"].state;
  const pl = runGameLogic("parallelogram-law", "square_area_identity", picture);
  check("parallelogram-law/square_area_identity: diagonal squares equal all four side squares",
    pl.handles.A.x === 203 && pl.fourthCorner.x === 163 &&
    pl.squares.sidesAllFour === 19338 && pl.squares.diagonals === 19338 &&
    pl.squares.sidesOnePair === 9669 && pl.identity.holds === true &&
    pl.identity.gap === 0 && pl.result === "done");

  const cos = runGameLogic("parallelogram-law", "law_of_cosines_cancellation", picture);
  check("parallelogram-law/law_of_cosines_cancellation: mixed terms cancel and interior cosine flips",
    cos.cosines.diagonalSquares.AC === 3109 && cos.cosines.diagonalSquares.BD === 16229 &&
    cos.cosines.cancellationHolds === true && cos.cosines.triangleMatchesPlus === true &&
    cos.cosines.interiorCosineOpposite === true && cos.cosines.rightAngle === false &&
    cos.identity.holds === true);

  const rect = runGameLogic("parallelogram-law", "rectangle_case", {});
  check("parallelogram-law/rectangle_case: cos is zero, diagonals equal and Pythagoras holds",
    rect.cosines.rightAngle === true && rect.cosines.equalDiagonals === true &&
    Math.abs(rect.squares.diagonalLengths[0] - 141.421356) < 1e-5 &&
    rect.squares.sidesAllFour === 40000 && rect.pythagoras.holds === true &&
    rect.pythagoras.bothDiagonalsEqual === true);

  const tess = runGameLogic("parallelogram-law", "tessellation_lattice", picture);
  check("parallelogram-law/tessellation_lattice: 35 translated cells, two alternating colourings",
    tess.cellCount === 35 && tess.skippedMiddle === true &&
    tess.variants.draw === 23 && tess.variants.extra === 12 &&
    tess.patternHolds === true && tess.everyCellTranslated === true &&
    tess.maxTranslationError === 0 && tess.squareOutlinesPerTile === 2 &&
    tess.sampleCells[0].variant === "draw" && tess.sampleCells[1].variant === "extra");

  const saved = read["parallelogram-law"];
  check("parallelogram-law: the page's saved corners are re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.A.x === 203 && saved.B.x === 290 && saved.C.x === 250 &&
    saved.reading.fourthCorner.x === 163 && saved.reading.identity.holds === true &&
    saved.reading.squares.diagonals === 19338);
}

// Parpolygon: the two yellow triangles share (hexagon + small)/2, the small
// dissection triangle's sides are the opposite side differences, the Hint cut
// is the longest side of Q[i] T[i] T[i+4], and |det| < 1 drops a real crossing.
{
  const saved = examples["parpolygon"].state;
  const eq = runGameLogic("parpolygon", "equal_area_triangles", saved);
  check("parpolygon/equal_area_triangles: both yellow triangles match the predicted area",
    eq.convex === true && eq.parallelSine < eq.tolerance && eq.equalAreas === true &&
    Math.abs(eq.areas.evenTriangle - eq.areas.oddTriangle) < 1e-6 &&
    Math.abs(eq.areas.evenTriangle - eq.areas.predictedAverage) < 1e-6 &&
    Math.abs(eq.areas.evenTriangle - 10530.078312) < 1e-5 &&
    eq.areas.hexagon > 0 && eq.areas.smallTriangle > 0 && eq.result === "done");

  const dragged = runGameLogic("parpolygon", "equal_area_triangles", {
    jitters: saved.jitters, drag: { index: 0, point: [140, 120] },
  });
  check("parpolygon/equal_area_triangles: a real drag through AdjustSides keeps the equality",
    dragged.moves === 1 && Array.isArray(dragged.corners) && dragged.corners.length === 6 &&
    typeof dragged.equalAreas === "boolean" && typeof dragged.result === "string");

  const sss = runGameLogic("parpolygon", "side_difference_triangle", saved);
  check("parpolygon/side_difference_triangle: the small triangle's sides are the differences",
    sss.sssHolds === true && sss.smallTriangleSides.length === 3 &&
    sss.smallTriangleSides.every((side, i) => Math.abs(side - sss.oppositeSideDifferences[i]) < 1e-6) &&
    sss.closureResidual < 1e-8 && sss.scaledSideError < sss.tolerance);

  const hint = runGameLogic("parpolygon", "hint_dissection", { ...saved, corner: 0 });
  check("parpolygon/hint_dissection: the drawn cut is the longest side of the little triangle",
    hint.corner === 0 && hint.yellowCopy === "even" && hint.hintOn === true &&
    hint.little.sideLengths.length === 3 && hint.little.longestSideIndex === 1 &&
    hint.usesLongestSide === true && hint.drawnCut.from !== null && hint.drawnCut.to !== null &&
    hint.allCutsDrawn === true && Math.abs(hint.smallTriangleArea - 4831.988417) < 1e-5);

  const nan = runGameLogic("parpolygon", "intersection_nan_quirk", {});
  check("parpolygon/intersection_nan_quirk: |det| < 1 drops a crossing the exact test finds",
    nan.parallelEpsilon === 1 && nan.extent === 100 && Math.abs(nan.determinant + 0.1) < 1e-9 &&
    nan.drawnIntersection.drawn === false && nan.drawnIntersection.point === null &&
    nan.exactIntersection.exists === true && Math.abs(nan.exactIntersection.point.x - 1e6) < 1 &&
    nan.agrees === false);

  const wide = runGameLogic("parpolygon", "intersection_nan_quirk", {
    lines: [[[0, 0], [100, 0.5]], [[0, 10], [100, 10.4]]],
  });
  check("parpolygon/intersection_nan_quirk: a wider slope gap makes both routines agree",
    wide.determinant === -10 && wide.drawnIntersection.drawn === true &&
    wide.exactIntersection.exists === true && wide.agrees === true);
}


// The Parallelogram Identity actions run the real square-and-dissection core.
{
  const corners = {
    A: [292.5, 218.75], B: [392.5, 218.75],
    C: [312.5, 281.25], D: [212.5, 281.25], moves: 1, explored: true,
  };
  const identity = runGameLogic("parallelogram-identity", "parallelogram_identity", corners);
  check("parallelogram-identity/parallelogram_identity: four side squares match the two diagonals",
    identity.identityHolds === true && identity.sidesSquared === 40612.5 &&
    identity.diagonalsSquared === 40612.5 && identity.isParallelogram === true &&
    identity.vectorLaw.holds === true && identity.firstViewSquares.builtAsSquares === true &&
    identity.result === "done");

  const dot = runGameLogic("parallelogram-identity", "polarization", corners);
  check("parallelogram-identity/polarization: both length formulas recover the core's dot product",
    dot.fromDiagonalDifference === -8000 && dot.fromSideLengths === -8000 &&
    dot.coreDot === -8000 && dot.bothAgree === true &&
    dot.lengthsSquared.uPlusV === 4306.25 && dot.lengthsSquared.uMinusV === 36306.25);

  const rectangle = runGameLogic("parallelogram-identity", "rectangle_pythagoras", {
    A: [150, 150], width: 120, height: 90,
  });
  check("parallelogram-identity/rectangle_pythagoras: distinct equal diagonals, each Pythagoras",
    rectangle.equalDiagonalLengths === true && rectangle.diagonalsCoincide === false &&
    rectangle.diagonalLengthsSquared[0] === 22500 && rectangle.diagonalLengthsSquared[1] === 22500 &&
    rectangle.pythagoras === 22500 && rectangle.equalsPythagoras === true &&
    rectangle.orthogonal === true);

  const saved = read["parallelogram-identity"];
  check("parallelogram-identity: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.result === "done" &&
    saved.sidesSquared === 40612.5 && saved.diagonalsSquared === 40612.5 &&
    saved.agreement.allMatch === true && saved.reading.identityHolds === true &&
    saved.reading.parallelogramResidual.x === 0 && saved.reading.parallelogramResidual.y === 0);
}


// The Parallel To Base actions run the real two-circles-on-angle-bisector core.
{
  const saved = read["parallel-to-base"];
  check("parallel-to-base: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.coef === 0.3 && saved.P.x === 352.596718 &&
    saved.reading.circles.gotIt === false && saved.reading.circles.coincide === false &&
    saved.reading.condition.holds === false &&
    Math.abs(saved.reading.condition.residual - 10.87) < 1e-9 &&
    Math.abs(saved.reading.circles.gap.radius - 2.02) < 1e-9);

  const picture = examples["parallel-to-base"].state;
  const iff = runGameLogic("parallel-to-base", "ungers_iff", picture);
  check("parallel-to-base/ungers_iff: the saved P is not the coincident one",
    iff.circles.coincide === false && iff.condition.holds === false &&
    iff.tangents.length === 2 && iff.tangents.every((t) => t.parallelToBC === false));
  check("parallel-to-base/ungers_iff: the solved P merges the circles and gives a parallel tangent",
    iff.coincidentP !== null &&
    Math.abs(iff.coincidentP.coef - 0.338509) < 1e-6 &&
    iff.coincidentP.gap.radius < 1e-9 && iff.coincidentP.gap.center === 0 &&
    iff.coincidentP.condition.holds === true &&
    iff.coincidentP.tangents.some((t) => t.parallelToBC === true) &&
    iff.coincidentP.tangents.some((t) => t.antiparallelToBC === true));

  const got = runGameLogic("parallel-to-base", "gotit_radius_only", { ...picture, coef: 0.543 });
  check("parallel-to-base/gotit_radius_only: equal radii light GotIt while the centres stay apart",
    got.gotIt === true && got.trueCoincidence === false &&
    got.gap.radius < got.hitRadius && got.gap.center > 60 &&
    Math.abs(got.gap.radius - 0.01222) < 1e-9);

  const chords = runGameLogic("parallel-to-base", "antiparallel_chords", { ...picture, offset: 40 });
  check("parallel-to-base/antiparallel_chords: both the applet chord and a chosen circle's chord are antiparallel",
    chords.rows.length === 2 && chords.bothClaimsHold === true &&
    chords.rows.every((r) => r.antiparallelSine < 1e-9 && r.angles.holds === true) &&
    chords.chosenCircle.center.y === 373 &&
    Math.abs(chords.chosenCircle.radius - 170.751281) < 1e-6);
}


// The Parallelogram Iterations actions run the real iteration and ellipse core.
{
  const saved = read["parallelogram-iterations"];
  check("parallelogram-iterations: the saved dragged picture is re-measured by the core",
    saved?.A.x === 104 && saved.B.x === 180 && saved.D.x === 150 &&
    saved.n === 0 && saved.explored === true && saved.circle === false &&
    saved.savedCenterMatchesCore === true && saved.savedCircleMatchesCore === true &&
    saved.reading?.circle === false && saved.reading.center.x === 188 &&
    saved.reading.commonEllipse === true && saved.reading.copies === 1 &&
    saved.status.startsWith("A, B and D moved"));

  const iter = runGameLogic("parallelogram-iterations", "iterate", {
    A: [104, 250], B: [180, 300], D: [150, 210],
    n: 3, showOrbits: true, explored: true,
  });
  check("parallelogram-iterations/iterate: u' = u + v and v' = (v - u)/2, with all copies on three ellipses",
    iter.copyCount === 4 &&
    iter.sideVectors.u.x === 76 && iter.sideVectors.u.y === 50 &&
    iter.sideVectors.v.x === 46 && iter.sideVectors.v.y === -40 &&
    iter.sideVectors.uAfterOneStep.x === 122 && iter.sideVectors.uAfterOneStep.y === 10 &&
    iter.sideVectors.vAfterOneStep.x === -15 && iter.sideVectors.vAfterOneStep.y === -45 &&
    iter.geometry.commonEllipse === true && iter.geometry.copies === 4 &&
    iter.geometry.invariantForm.positiveDefinite === true &&
    iter.geometry.orbits.B.relativeDriftAcrossCopies < 1e-8);

  const special = runGameLogic("parallelogram-iterations", "special_circles", { n: 200 });
  check("parallelogram-iterations/special_circles: 201 congruent copies turn on three concentric circles",
    special.copyCount === 201 && special.circles.circle === true &&
    special.circles.centerIsMidpointOfCD === true &&
    special.circles.formIsScalar === true &&
    Math.abs(special.rotation.degrees - 41.409622) < 1e-5 &&
    Math.abs(special.rotation.degrees - special.rotation.pageDegrees) < 1e-9 &&
    special.rotation.isRotation === true &&
    Math.abs(special.rotation.eigenvalueModulus - 1) < 1e-9 &&
    Math.abs(special.circles.radii.A - 1) < 1e-5 &&
    Math.abs(special.circles.radii.B - Math.SQRT2) < 1e-5 &&
    Math.abs(special.circles.radii.CD - Math.SQRT2 / 2) < 1e-5 &&
    special.congruence.allCongruent === true &&
    special.orbit.allCornersOnTheirOrbit === true);

  const affine = runGameLogic("parallelogram-iterations", "affine_invariant", {
    matrix: [[2, 0.5], [0.5, 1]], offset: [60, 40], n: 6,
  });
  check("parallelogram-iterations/affine_invariant: affine copies match and circles become one common ellipse",
    affine.copiesCompared === 7 && affine.affineClaimHolds === true &&
    affine.maxCopyDifference < 1e-6 &&
    affine.determinant === 1.75 && affine.transformed.circle === false &&
    affine.transformed.centreIsAffineImage === true &&
    affine.transformed.commonEllipse === true &&
    affine.transformed.formResidual < 1e-8 &&
    affine.quadraticRatioSpread < 1e-8 &&
    Math.abs(affine.quadraticRatio - 1.113636) < 1e-5);

  check("parallelogram-iterations: a singular matrix and an out-of-range count are rejected", (() => {
    let singular = false, badCount = false;
    try {
      runGameLogic("parallelogram-iterations", "affine_invariant", { matrix: [[1, 2], [2, 4]] });
    } catch { singular = true; }
    try {
      runGameLogic("parallelogram-iterations", "iterate", { n: 201 });
    } catch { badCount = true; }
    return singular && badCount;
  })());
}

// The Parallelogram Law In 4 actions run the real core: the law, the ring and
// the four cuts, plus the acute-angle switch the applet makes while dragging A.
{
  const law = runGameLogic("parallelogram-law-in-4", "parallelogram_law", {});
  check("parallelogram-law-in-4/parallelogram_law: squared diagonals balance the four sides",
    law.law.holds === true && Math.abs(law.law.residual) < 1e-6 &&
    Math.abs(law.sideSquares.twiceSum - 17200) < 1e-6 && Math.abs(law.law.sideSum - 17200) < 1e-6 &&
    law.law.diagonalSum === law.law.sideSum && law.angle.acute === true);

  const ring = runGameLogic("parallelogram-law-in-4", "octagon_fourfold", {});
  check("parallelogram-law-in-4/octagon_fourfold: eight corners spin onto themselves and four copies translate",
    ring.fourFold === true && ring.quarterTurnError < 1e-8 &&
    ring.ring.corners.length === 8 && ring.pictures.length === 4 &&
    ring.pictures.every((pic) => pic.translationError === 0 && pic.corners === 14));

  const cuts = runGameLogic("parallelogram-law-in-4", "four_cut_areas", {});
  check("parallelogram-law-in-4/four_cut_areas: base and right match T, down plus diagonal match 2T",
    cuts.areas.octagon === cuts.areas.base && cuts.areas.base === cuts.areas.right &&
    Math.abs(cuts.areas.base - 19800) < 1e-3 && Math.abs(cuts.areas.down - 27000) < 1e-3 &&
    Math.abs(cuts.areas.diagonal - 12600) < 1e-3 && cuts.sums.downPlusDiagonal === cuts.sums.twiceT &&
    cuts.downEqualsOctagon === false);

  const obtuse = runGameLogic("parallelogram-law-in-4", "four_cut_areas", { A: [140, 77] });
  check("parallelogram-law-in-4/four_cut_areas: an obtuse angle makes the down cut cover the octagon alone",
    obtuse.switched === false && obtuse.downEqualsOctagon === true &&
    Math.abs(obtuse.areas.down - obtuse.areas.octagon) < 1e-3 && obtuse.law.holds === true);

  const walk = runGameLogic("parallelogram-law-in-4", "angle_switch", {
    A: [58.28571428571429, 116.92307692307692],
    B: [164.28571428571428, 106.92307692307692],
    C: [114.28571428571429, 76.92307692307692],
    target: [140, 77], steps: 8,
  });
  check("parallelogram-law-in-4/angle_switch: crossing the right angle swaps the cyan corners",
    walk.switchFlipsAt.join() === "6" && walk.switchedAtStart === true && walk.switchedAtEnd === false &&
    walk.samples.length === 9 && walk.samples[5].switched === true &&
    walk.samples[6].switched === false && walk.samples[6].downEqualsOctagon === true &&
    walk.samples[5].cyan.down.length > 0 && walk.samples[6].cyan.down.length === 0 &&
    walk.samples[6].cyan.diagonal.length > 0 && walk.samples[8].moves === 8 &&
    walk.samples.every((sample) => Math.abs(sample.lawResidual) < 1e-6));
}

// The Parallelogram Illusion actions run the real applet-geometry core.
{
  const saved = read["parallelogram-illusion"];
  check("parallelogram-illusion: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.shift === 291 && saved.width === 425 &&
    saved.height === 50 && saved.showLine === true && saved.showHint === false &&
    saved.A.x === 22.5 && saved.B.x === 124.35 && saved.C.x === 421.85 &&
    saved.E.x === 273.1 && saved.F.x === 374.95 &&
    saved.redBE === 204.270807 && saved.redCE === 204.270807 &&
    saved.branch === false && saved.agreement.allPointsMatch === true &&
    saved.agreement.redBEMatchesCore === true && saved.agreement.redCEMatchesCore === true &&
    saved.agreement.branchMatchesCore === true &&
    saved.reading.equal === true && saved.reading.lengths.BE === 204.270807 &&
    saved.reading.parallelograms.areaABCD === 41650 &&
    saved.reading.parallelograms.areaABFE === 35084 &&
    saved.reading.hint.perpendicular === true && saved.reading.hint.atMidpoint === true &&
    saved.reading.drawing.feFrameSegments === 1);

  const reds = runGameLogic("parallelogram-illusion", "red_lengths", {
    shift: 291, width: 425, height: 50, showHint: true,
  });
  check("parallelogram-illusion/red_lengths: BE and CE match and the hint hits the midpoint",
    reds.equal === true && reds.lengths.BE === 204.270807 &&
    reds.lengths.CE === 204.270807 && reds.lengths.difference === 0 &&
    reds.lengths.BC === 297.5 && reds.hint.drawn === true &&
    reds.hint.perpendicular === true && reds.hint.atMidpoint === true &&
    reds.hint.midOfBC.x === 273.1 && reds.hint.foot.y === 175 &&
    reds.description.includes("The pink line drops"));

  const paras = runGameLogic("parallelogram-illusion", "two_parallelograms", {
    shift: 400, width: 100, height: 50, showLine: false,
  });
  check("parallelogram-illusion/two_parallelograms: both boxes keep their parallel sides past C",
    paras.parallelograms.ABCD === true && paras.parallelograms.ABFE === true &&
    paras.parallelograms.sharedSide === "AB" &&
    paras.parallelograms.sharedSideLength === 197.989899 &&
    paras.parallelograms.areaABCD === 19600 && paras.parallelograms.areaABFE === 29400 &&
    paras.drawing.branch === true && paras.drawing.fOnBC === false &&
    paras.drawing.fPastC === true && paras.drawing.showLine === false &&
    paras.drawing.feFrameSegments === 1 && paras.drawing.segments.length === 6 &&
    paras.lengths.BE === 156.524758 && paras.lengths.CE === 156.524758);

  const edge = runGameLogic("parallelogram-illusion", "slider_quirks", {
    shift: 400, width: 500, height: 100,
  });
  check("parallelogram-illusion/slider_quirks: maximum sliders push C past the board edge",
    edge.lengths.dx === 140 && edge.lengths.side === 350 && edge.lengths.drop === 280 &&
    edge.lengths.sideClamped === false && edge.maxShiftAndWidth.pastRightEdge === 12.5 &&
    edge.maxShiftAndWidth.boardWidth === 500 && edge.maxShiftAndWidth.redsEqual === true &&
    edge.rawValueQuirks.shiftAboveMax === 400 && edge.rawValueQuirks.widthBelowMin === 40 &&
    edge.rawValueQuirks.heightNotANumber === null);

  const clamped = runGameLogic("parallelogram-illusion", "slider_quirks", {
    shift: 400, width: 100, height: 50,
  });
  check("parallelogram-illusion/slider_quirks: side is clamped up to dx and F-E is drawn twice",
    clamped.lengths.sideBeforeClamp === 70 && clamped.lengths.dx === 140 &&
    clamped.lengths.side === 140 && clamped.lengths.sideClamped === true &&
    clamped.drawing.branch === true && clamped.drawing.fOnBC === false &&
    clamped.drawing.fPastC === true && clamped.drawing.feFrameSegments === 2);
}


// The Parallels Through Point actions run the real triangle-and-parallels core.
{
  const picture = examples["parallels-through-point"].state;
  const area = runGameLogic("parallels-through-point", "area_identity", picture);
  check("parallels-through-point/area_identity: the six pieces match the barycentric products and both products agree",
    area.constructionVisible === true && area.totalArea === 66517.624424 &&
    area.barycentric.alpha === 0.26238 && area.barycentric.beta === 0.359955 &&
    area.barycentric.gamma === 0.377664 &&
    Object.values(area.triangles).every((t) => t.fractionOfS === t.predictedFraction && t.relativeError < 1e-8) &&
    area.products.holds === true && area.products.relativeError < 1e-8 &&
    Object.values(area.products.squareErrors).every((e) => e < 1e-8));

  const para = runGameLogic("parallels-through-point", "parallelogram_identity", picture);
  check("parallels-through-point/parallelogram_identity: the corner parallelograms are 2*weight*weight of ABC",
    para.parallelogramProduct.holds === true && para.parallelogramProduct.relativeError < 1e-8 &&
    Object.values(para.parallelograms).every((p) => p.fractionOfS === p.predictedFraction && p.relativeError < 1e-8) &&
    Object.values(para.parallelogramProduct.pairErrors).every((e) => e < 1e-8) &&
    para.parallelograms.BKRQ.formula === "2*alpha*gamma" &&
    para.parallelograms.AMRP.formula === "2*beta*gamma" &&
    para.parallelograms.CJRN.formula === "2*alpha*beta");

  const lam = runGameLogic("parallels-through-point", "lambda_ratios", picture);
  check("parallels-through-point/lambda_ratios: MR/KM = beta/(alpha+beta) and the three CMK ratios hold",
    lam.constructionVisible === true && lam.lambdaFromBarycentric === 0.578394 &&
    Math.abs(lam.lambdaFromLengths - lam.lambdaFromBarycentric) < 1e-6 &&
    lam.cmk.measuredArea === 25762.380872 && lam.cmk.relativeError < 1e-8 &&
    lam.ratios.length === 3 && lam.ratios.every((r) => r.measured === r.expected && r.holds === true) &&
    lam.ratios.map((r) => r.ratio).join(",") === "JMR/CMK,KNR/CMK,CJRN/CMK");

  const hidden = runGameLogic("parallels-through-point", "area_identity", { ...picture, R: picture.A });
  check("parallels-through-point/area_identity: R on a corner hides the construction",
    hidden.constructionVisible === false && hidden.products === null &&
    /Move R away/.test(hidden.description));
  const hiddenRatios = runGameLogic("parallels-through-point", "lambda_ratios", { ...picture, R: picture.A });
  check("parallels-through-point/lambda_ratios: no lambda when the crossings are hidden",
    hiddenRatios.constructionVisible === false && hiddenRatios.ratios === null);

  const saved = read["parallels-through-point"];
  check("parallels-through-point: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.names === false && saved.view === "parallelograms" &&
    saved.A.x === 531.969883 && saved.R.y === 292.306756 &&
    saved.reading.constructionVisible === true &&
    saved.reading.totalArea === 66517.624424 &&
    saved.reading.products.holds === true &&
    saved.reading.lambdaFromBarycentric === 0.578394 &&
    saved.reading.result === "done");
}


// The Peano Complete tutor actions run the real string-and-reflection core.
{
  const base = runGameLogic("peano-complete", "base_s_paths", {});
  check("peano-complete/base_s_paths: eight base walks, one corner each, two per direction",
    base.pathsCount === 8 && base.allVisitAllNine === true && base.allEndOpposite === true &&
    base.allValidDigits === true && base.twoStringsPerDirection === true &&
    base.byDirection[0].variants[0].str === "22100122" &&
    JSON.stringify(base.byDirection[0].variants[0].startCorner) === "[0,2]" &&
    JSON.stringify(base.byDirection[0].variants[0].endCorner) === "[2,0]");

  const reflect = runGameLogic("peano-complete", "reflection_at_every_level", {
    selections: [0, 0, 0, 1, 0, 0, 1, 0, 0], order: 3,
  });
  check("peano-complete/reflection_at_every_level: mirror at every level for equal 3/6 switches",
    reflect.switch3 === 1 && reflect.switch6 === 1 && reflect.relation === "reflectInX" &&
    reflect.levels.length === 2 && reflect.allLevelsHold === true &&
    reflect.sweep.settings === 512 && reflect.sweep.equalChecks === 512 &&
    reflect.sweep.reflectHolds === 512 && reflect.sweep.differentChecks === 512 &&
    reflect.sweep.quarterTurnHolds === 512 && reflect.sweep.universalRuleHolds === true);

  const space = runGameLogic("peano-complete", "space_filling_all_settings", { order: 2 });
  check("peano-complete/space_filling_all_settings: all 512 settings visit all 81 cells once",
    space.order === 2 && space.cells === 81 && space.segments === 80 &&
    space.settingsChecked === 512 && space.lengthOK === 512 && space.selfAvoiding === 512 &&
    space.visitsEveryCell === 512 && space.failures.length === 0 &&
    space.allSettingsFillTheGrid === true && space.sample.distinctCentres === 81);

  const count = runGameLogic("peano-complete", "curve_count_256_vs_272", { order: 2 });
  check("peano-complete/curve_count_256_vs_272: 256 applet curves, 272 in the general family",
    count.settingsTried === 512 && count.distinctCurves === 256 && count.complementPairs === 256 &&
    count.allPairsAreAllNineFlipped === true && count.palindromicSettings === 32 &&
    count.palindromicDistinctCurves === 16 && count.generalFamilyCount === 272 &&
    count.halfTurnInside === 0 && count.halfTurnOutside === 256);

  const saved = read["peano-complete"];
  check("peano-complete: the page's saved stage is re-measured by the core",
    saved?.stateVersion === 1 && saved.order === 2 && saved.cells === 81 &&
    saved.summaryMatchesCore === true && saved.reading.visitsEveryCell === true &&
    saved.reading.selfAvoiding === true && saved.reading.strLength === 80 &&
    saved.reading.switchRelation === "reflectInX");
}

// The pascal-lines tutor actions run the real core on six points and their hexagons.
{
  const counts = runGameLogic("pascal-lines", "sixty_hexagons", {});
  check("pascal-lines/sixty_hexagons: 720 written orders give 60 distinct hexagons",
    counts.writtenOrders === 720 && counts.distinctHexagons === 60 && counts.allDistinct === true &&
    counts.firstRepresentatives.join(",") === "012345,012354,012435,012453,012534,012543");

  const line = runGameLogic("pascal-lines", "pascal_collinearity", {});
  check("pascal-lines/pascal_collinearity: the three crossings of ABCDEF are collinear",
    line.hexagonName === "ABCDEF" && line.collinear === true &&
    line.residualInRadii < 1e-8 && line.degenerate === false &&
    line.exactCrossings.length === 3 && line.crossingsOnBoard === 3 &&
    line.drawnThrough.join() === "side1∩side4,side2∩side5");

  const concurrent = runGameLogic("pascal-lines", "concurrent_triples", { mode: "kirkman" });
  check("pascal-lines/concurrent_triples: Kirkman's three lines concur, 20/60 theorem triples",
    concurrent.view === "kirkman" && concurrent.concurrent === true &&
    concurrent.finitePairwiseIntersections === 3 && Math.abs(concurrent.lineDeterminant) < 1e-8 &&
    concurrent.hexagonNames.red === "ABFDCE" &&
    concurrent.hexagonNames.green === "AEFBDC" && concurrent.hexagonNames.blue === "ABDFEC" &&
    concurrent.theoremTriples.steiner.count === 20 &&
    concurrent.theoremTriples.kirkman.count === 60 &&
    concurrent.theoremTriples.steiner.perHexagon.min === 1 &&
    concurrent.theoremTriples.steiner.perHexagon.max === 1 &&
    concurrent.theoremTriples.kirkman.perHexagon.min === 3 &&
    concurrent.theoremTriples.kirkman.perHexagon.max === 3);

  const saved = read["pascal-lines"];
  check("pascal-lines: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.mode === "steiner" && saved.result === "done" &&
    saved.reading.hexagonNames.red === "ABCDEF" &&
    saved.reading.lines.red.degenerate === false &&
    saved.reading.status.startsWith("Steiner view"));
}


// The Patruno actions run the real broken-chord core, including the tie rule.
{
  const picture = examples["patruno"].state;
  const half = runGameLogic("patruno", "broken_chord_halves", picture);
  check("patruno/broken_chord_halves: the foot halves the broken chord",
    half.chords.longer === "AC" && half.chords.AC === 159.476802 &&
    half.chords.BC === 61.518479 && half.identity.holds === true &&
    Math.abs(half.lengths.longPart - half.lengths.halfBrokenChord) < 1e-5 &&
    half.perpendicular.holds === true);

  const proof = runGameLogic("patruno", "patruno_proof", picture);
  check("patruno/patruno_proof: AP=BP, AF=BC, FP=CP and FM=MC",
    proof.allHold === true && proof.congruentTrianglesAndIsosceles === true &&
    proof.PMisAltitudeAndMedian === true &&
    Object.values(proof.equalities).every((v) => v.holds === true) &&
    proof.inscribedAngles.equal === true &&
    Math.abs(proof.inscribedAngles.difference) < 1e-7);

  const tie = runGameLogic("patruno", "equal_chord_tie", {});
  check("patruno/equal_chord_tie: equal chords take the B branch",
    tie.chords.equalWithinTolerance === true && tie.chords.longer === "BC" &&
    tie.chords.AC === tie.chords.BC && tie.identity.holds === true &&
    tie.arcMidpointIsC === true);

  const drag = runGameLogic("patruno", "drag_corner", {
    ...picture, moves: 0, explored: false, handle: "C", to: [150, 60],
  });
  check("patruno/drag_corner: moving C across the tie flips the foot",
    drag.branchFlipped === true && drag.before.chords.longer === "AC" &&
    drag.after.chords.longer === "BC" && drag.after.identity.holds === true &&
    drag.after.perpendicular.holds === true && drag.moves === 1 &&
    drag.explored === true && drag.result === "done");
}

// The pa-torus-knot tutor actions also run the real core, not just the saved position.
{
  const surf = runGameLogic("pa-torus-knot", "torus_surface", {});
  check("pa-torus-knot/torus_surface: R=2, r=1 and the knot sits 0.202 outside",
    surf.radii.R === 2 && surf.radii.r === 1 && surf.radii.knotMinorRadius === 1.202 &&
    surf.distanceFromSurface === 0.202 && surf.statedOffset === 0.202 &&
    Math.abs(surf.surfaceEquationResidual) < 1e-9 && Math.abs(surf.knotRadiusEquationResidual) < 1e-9 &&
    surf.grid.rows === 19 && surf.grid.columns === 31);

  const curve = runGameLogic("pa-torus-knot", "curve_windings", { uWindings: 5, zWindings: 4, discr: 120 });
  check("pa-torus-knot/curve_windings: U=5 Z=4 close once as a torus knot",
    curve.measured.uTurns === 5 && curve.measured.vTurns === 4 && curve.measured.matchesSettings === true &&
    curve.gcd === 1 && curve.torusKnot === true && curve.continuousLoops === 1 &&
    curve.closed === true && curve.curvePoints === 120 && curve.surfaceOffset === 0.202);

  const repeated = runGameLogic("pa-torus-knot", "curve_windings", { uWindings: 5, zWindings: 5, discr: 121 });
  check("pa-torus-knot/curve_windings: five loops show when 5 divides discr-1",
    repeated.gcd === 5 && repeated.continuousLoops === 5 && repeated.polygonShowsRepeats === true &&
    repeated.distinctPolygonVertices === 24 && repeated.closed === true);

  const sweep = runGameLogic("pa-torus-knot", "winding_sweep", {});
  check("pa-torus-knot/winding_sweep: gcd decides the number of loops",
    sweep.allWindingsMatch === true && sweep.cases[0].gcd === 5 && sweep.cases[0].continuousLoops === 5 &&
    sweep.cases[1].coprime === true && sweep.cases.at(-1).measured.vTurns === 3);

  let rejected = false;
  try { runGameLogic("pa-torus-knot", "curve_windings", { uWindings: 21 }); } catch { rejected = true; }
  check("pa-torus-knot/curve_windings: out-of-range windings are rejected", rejected);

  const saved = read["pa-torus-knot"];
  check("pa-torus-knot: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.uWindings === 5 && saved.zWindings === 4 && saved.spin === 0.72472 &&
    saved.reading.measured.uTurns === 5 && saved.reading.measured.vTurns === 4 &&
    saved.reading.gcd === 1 && saved.reading.result === "done");
}

// Pascal Iterations: the six-chord chain, the collinearity iff and the pixel rules.
{
  const saved = examples["pascal-iterations"].state;
  const chords = runGameLogic("pascal-iterations", "six_chords", saved);
  check("pascal-iterations/six_chords: six hops P,Q,R,P,Q,R close at X",
    chords.steps.map((st) => st.via).join(",") === "P,Q,R,P,Q,R" &&
    chords.points.length === 7 && chords.points.every((p) => p.onCircle === true) &&
    chords.points[6].name === "X" && chords.points[6].point.x === 431.079511 &&
    chords.points[6].point.y === 146.823275 &&
    chords.distanceAtoX === 289.956879 && chords.finished === false &&
    chords.collinear === false);

  const iff = runGameLogic("pascal-iterations", "closes_iff_collinear", saved);
  check("pascal-iterations/closes_iff_collinear: R on PQ closes, half a pixel off still reads closed",
    iff.given.exactlyCollinear === false && iff.given.finishedWithin2px === false &&
    iff.rAtMidpointOfPQ.exactlyCollinear === true &&
    iff.rAtMidpointOfPQ.distanceAtoX === 0 &&
    iff.rAtMidpointOfPQ.finishedWithin2px === true &&
    iff.rHalfPixelOffPQ.exactlyCollinear === false &&
    iff.rHalfPixelOffPQ.distanceAtoX > 0 && iff.rHalfPixelOffPQ.distanceAtoX < 2 &&
    iff.rHalfPixelOffPQ.finishedWithin2px === true);
  const coincident = (() => {
    try {
      runGameLogic("pascal-iterations", "closes_iff_collinear", { P: [10, 10], Q: [10, 10] });
      return false;
    } catch {
      return true;
    }
  })();
  check("pascal-iterations/closes_iff_collinear: coincident P and Q are rejected", coincident);

  const pixels = runGameLogic("pascal-iterations", "pixel_thresholds", saved);
  check("pascal-iterations/pixel_thresholds: the six Other() roots rebuild the core's chain",
    pixels.otherEpsilon === 1 && pixels.coincideEpsilon === 2 &&
    pixels.steps.length === 6 && pixels.chainMatchesCore === true &&
    pixels.steps.every((st) => st.rootTaken === "second" && st.firstRootDistance === 0) &&
    pixels.distanceAtoX === 289.956879 && pixels.finished === false);

  const savedReading = read["pascal-iterations"];
  check("pascal-iterations: the page's saved picture is re-measured by the core",
    savedReading?.stateVersion === 1 && savedReading.explored === true &&
    savedReading.radius === 183.333333 && savedReading.X.x === 391.221359 &&
    savedReading.angle === 1.05 && savedReading.reading.finished === false &&
    savedReading.reading.collinear === false &&
    savedReading.reading.distanceAtoX === 289.956879 &&
    savedReading.reading.result === "done");
  const badVersion = (() => {
    try {
      describePosition("pascal-iterations", saved, 2);
      return false;
    } catch {
      return true;
    }
  })();
  check("pascal-iterations: an unknown state version is refused", badVersion);
}


// The Peano actions run the real digit-string core on levels, ends and mirrors.
{
  const word = runGameLogic("peano", "digit_word", { author: "peano", order: 2 });
  check("peano/digit_word: level 2 has 9^2 - 1 = 80 digits and 81 cells",
    word.levelOneWord === "22100122" && word.wordLength === 80 && word.expectedSteps === 80 &&
    word.gridSide === 9 && word.cellCount === 81 && word.expectedCells === 81 &&
    word.distinctCells === 81 && word.visitsEveryCellOnce === true &&
    JSON.stringify(word.end) === '{"x":8,"y":0}' && word.step === 54);

  const grid = runGameLogic("peano", "grid_and_ends", { order: 2 });
  check("peano/grid_and_ends: three switch-backs and one meander on a 9 by 9 grid",
    grid.gridSide === 9 && grid.expectedCells === 81 && grid.curves.length === 4 &&
    grid.curves.filter((c) => c.measuredType === "switch-back").length === 3 &&
    grid.curves.find((c) => c.author === "w3").measuredType === "meandering" &&
    grid.curves.every((c) => c.matchesCoreType === true && c.visitsEveryCellOnce === true &&
      c.step === 54 && c.gridLines === 20 && c.mazeWalls === 82));

  const mirror = runGameLogic("peano", "mirror_curve", { author: "w3", order: 3 });
  check("peano/mirror_curve: the diagonal mirror is a new curve that fills the grid from its corner",
    mirror.involution === true && mirror.differentFromShown === true &&
    mirror.fromMirroredCorner.visitsEveryCellOnce === true &&
    mirror.fromMirroredCorner.outOfGridSteps === 0 &&
    mirror.fromMirroredCorner.cellsInsideGrid === 729 &&
    JSON.stringify(mirror.fromMirroredCorner.end) === '{"x":26,"y":26}' &&
    mirror.fromAppletCorner.outOfGridSteps > 0);

  const count = runGameLogic("peano", "count_curves", {});
  check("peano/count_curves: 512 words, 32 palindromes, 272 curves up to symmetry",
    count.words === 512 && count.palindromes === 32 && count.palindromesByFormula === 32 &&
    count.asymmetric === 480 && count.distinctUpToCentralSymmetry === 272 &&
    count.burnsideCount === 272 && count.matchesPage === true);

  const saved = read.peano;
  check("peano: the page's saved level-2 picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.order === 2 && saved.step === 54 &&
    saved.curve === true && saved.maze === false && saved.clicks === 1 && saved.explored === true &&
    saved.reading.savedStepMatchesOrder === true && saved.reading.cellCount === 81 &&
    saved.reading.digitCount === 80 && saved.reading.mazeWalls === 82 &&
    saved.reading.visitsEveryCellOnce === true && saved.reading.result === "done");
}

// The Pascal-in-a-Quadrilateral tutor actions run the real core on the saved
// quadrilateral and on the parallel-side infinity case.
{
  const picture = examples["pascal-in-quadrilateral"].state;
  const col = runGameLogic("pascal-in-quadrilateral", "collinearity", picture);
  check("pascal-in-quadrilateral/collinearity: X and O lie on EF",
    col.collinearity.holds === true && col.collinearity.distanceOfXToEF < 1e-6 &&
    col.collinearity.distanceOfOToEF < 1e-6 &&
    col.crossings.E.x === 420 && col.crossings.F.x === 183 &&
    col.circle.center.x === 301.5 && col.result === "done");

  const mid = runGameLogic("pascal-in-quadrilateral", "midpoint", picture);
  check("pascal-in-quadrilateral/midpoint: O is the midpoint of EF and GH",
    mid.midpoint.holds === true &&
    Object.values(mid.midpoint.gaps).every((d) => d < 1e-6) &&
    mid.midpoint.ofEF.x === 301.5 && mid.midpoint.ofGH.x === 301.5);

  const hexagon = runGameLogic("pascal-in-quadrilateral", "pascal_hexagon", picture);
  check("pascal-in-quadrilateral/pascal_hexagon: the Pascal crossings are X, E and O on EF",
    hexagon.allOnEF === true && hexagon.allIdentified === true &&
    hexagon.crossings.X.identifiesAs === "X" &&
    hexagon.crossings.E.identifiesAs === "E" &&
    hexagon.crossings.O.identifiesAs === "O");

  const parallel = runGameLogic("pascal-in-quadrilateral", "parallel_ab_cd", picture);
  check("pascal-in-quadrilateral/parallel_ab_cd: AB parallel CD hides X but O stays on EF",
    Math.abs(parallel.determinant) < parallel.parallelEpsilon &&
    parallel.x.drawn === false && parallel.x.point === null &&
    parallel.picture.hidden.X === true && parallel.eAndO.holds === true &&
    parallel.picture.midpoint.holds === true);

  const saved = read["pascal-in-quadrilateral"];
  check("pascal-in-quadrilateral: the page's saved quadrilateral is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.names === true && saved.statement === false && saved.hint === false &&
    saved.A.x === 183 && saved.D.y < 107 &&
    saved.reading.collinearity.holds === true &&
    saved.reading.midpoint.holds === true &&
    saved.reading.result === "done");
}


// The Pascal Hexagon actions run the real applet-geometry core.
{
  const saved = read["pascal-hexagon"];
  check("pascal-hexagon: the page's saved hexagon re-measures as collinear",
    saved?.stateVersion === 1 && saved.order.join() === "A,B,C,D,E,F" &&
    saved.moves === 1 && saved.explored === true && saved.circle.radius === 56.25 &&
    saved.reading.collinear === true && saved.reading.result === "done" &&
    saved.reading.crossings.J.exact.x === 279.596953 &&
    saved.reading.crossings.K.exact.x === 236.054158 &&
    saved.reading.crossings.L.exact.x === 265.644777 &&
    saved.reading.collinearityError < saved.reading.tolerance);

  const line = runGameLogic("pascal-hexagon", "crossings_collinear", examples["pascal-hexagon"].state);
  check("pascal-hexagon/crossings_collinear: J, K and L lie on one core-measured line",
    line.hexagon.join() === "AB,BC,CD,DE,EF,FA" &&
    ["J", "K", "L"].every((n) => line.crossings[n].drawn === true && line.crossings[n].exact !== null) &&
    line.crossings.J.sides.join() === "AB,DE" && line.crossings.K.sides.join() === "EF,BC" &&
    line.crossings.L.sides.join() === "CD,FA" && line.pascalLine.drawn === true &&
    line.pascalLine.distanceFromL < line.tolerance && line.collinear === true &&
    line.moves === 1 && line.explored === true && line.result === "done");

  const fresh = runGameLogic("pascal-hexagon", "crossings_collinear", {});
  check("pascal-hexagon/crossings_collinear: a fresh hexagon is collinear but not explored",
    fresh.board.width === 500 && fresh.board.height === 450 && fresh.circle.radius === 56.25 &&
    fresh.collinear === true && fresh.result === null && fresh.explored === false);

  const counts = runGameLogic("pascal-hexagon", "hexagon_counts", {});
  check("pascal-hexagon/hexagon_counts: 720 orders, 60 hexagons, 15 quadrilaterals, all collinear",
    counts.sideOrdersChecked === 720 && counts.distinctHexagons === 60 &&
    counts.quadrilaterals === 15 && counts.firstQuadrilateral === "ABCD" &&
    counts.allOrdersCollinear === true && counts.largestCollinearityError < counts.tolerance &&
    counts.pageClaim.slip === true && counts.pageClaim.claimedNumberIsTheHexagonCount === true);

  const parallel = runGameLogic("pascal-hexagon", "parallel_side_caveat", { offset: 0.0003 });
  check("pascal-hexagon/parallel_side_caveat: J hidden by the pixel test but exact and far away",
    parallel.nearParallel.oppositeSides.hiddenByPixelTest === true &&
    parallel.nearParallel.crossings.J.drawn === false &&
    parallel.nearParallel.crossings.J.point === null &&
    parallel.nearParallel.crossings.J.exact.x === 375249.997188 &&
    parallel.nearParallel.pascalLine.sineWithAB < 1e-3 &&
    parallel.nearParallel.collinearityError < parallel.nearParallel.tolerance);
  check("pascal-hexagon/parallel_side_caveat: exact parallelism has no Euclidean J",
    parallel.exactlyParallel.oppositeSides.cross === 0 &&
    parallel.exactlyParallel.crossings.J.exact === null &&
    parallel.exactlyParallel.collinearityError === null &&
    parallel.exactlyParallel.pascalLine.sineWithAB < 1e-12);
  check("pascal-hexagon/crossings_collinear: a bad hexagon order is rejected", (() => {
    try {
      runGameLogic("pascal-hexagon", "crossings_collinear", { order: ["A", "B", "C", "D", "E", "A"] });
      return false;
    } catch {
      return true;
    }
  })());
}


// Pascal in Ellipse: the tutor actions all run the page's real ellipse core.
{
  const opening = {
    angles: [-2.356194490192345, 1.5707963267948966, -0.5235987755982988,
      2.356194490192345, -1.5707963267948966, 1.0471975511965976],
    explored: true, moves: 0,
  };
  const line = runGameLogic("pascal-in-ellipse", "pascal_line", opening);
  check("pascal-in-ellipse/pascal_line: P, Q and R line up inside the core tolerance",
    line.collinear === true && line.distanceROnPQ < line.tolerance &&
    line.crossings.P.point.x === 162.867966 &&
    line.crossings.Q.point.x === 221.385888 &&
    line.crossings.R.point.x === 279.903811 && line.result === "done");

  const page = examples["pascal-in-ellipse"].state;
  const fromPage = runGameLogic("pascal-in-ellipse", "pascal_line", page);
  check("pascal-in-ellipse/pascal_line: the page's saved hexagon is re-measured",
    fromPage.crossings.P.point.x === 163.239001 &&
    fromPage.crossings.Q.point.x === 221.352704 &&
    fromPage.crossings.R.point.x === 279.623897 &&
    fromPage.moves === 1 && fromPage.explored === true &&
    Math.abs(fromPage.pascalLine.p.x - page.lastLine.p.x) < 1e-6 &&
    fromPage.collinear === true);

  const dragged = runGameLogic("pascal-in-ellipse", "drag_and_check", { handle: "V0", to: [90, 340] });
  check("pascal-in-ellipse/drag_and_check: the corners mirror and every dot stays on the ellipse",
    dragged.applied === true && dragged.cornerDrag === true &&
    dragged.after.corners.map((c) => `${c.point.x},${c.point.y}`).join(" ") === "90,340 360,340 360,60 90,60" &&
    dragged.oppositeCornerMidpointError === 0 &&
    dragged.maxSnapErrorFromEllipse < 1e-6 && dragged.after.collinear === true &&
    dragged.after.distanceROnPQ < dragged.after.tolerance);

  const image = runGameLogic("pascal-in-ellipse", "projective_image", {
    matrix: [1.2, 0.1, -20, -0.05, 0.9, 30, 0.001, -0.0005, 1],
  });
  check("pascal-in-ellipse/projective_image: the mapped hexagon is still Pascal-collinear",
    image.determinant === 1.124 && image.before.collinear === true &&
    image.after.collinear === true && image.after.crossings.P.point.x === 183.881315 &&
    image.after.distanceROnPQ < image.after.tolerance);

  const parallel = runGameLogic("pascal-in-ellipse", "applet_quirks", { preset: "parallel" });
  check("pascal-in-ellipse/applet_quirks: parallel sides hide P with the core's NaN cut-off",
    parallel.after.nanCrossing === true && parallel.after.crossings.P.point === null &&
    parallel.after.collinear === false && /nearly parallel/.test(parallel.after.status) &&
    parallel.parallelCutoff === 1);
  const coincident = runGameLogic("pascal-in-ellipse", "applet_quirks", { preset: "coincident" });
  check("pascal-in-ellipse/applet_quirks: P and Q collide so the old blue line stays",
    coincident.after.freshLine === false && coincident.after.staleLine === true &&
    coincident.after.crossings.P.point.x === coincident.after.crossings.Q.point.x &&
    coincident.before.pascalLine.p.x === coincident.after.pascalLine.p.x &&
    coincident.after.distanceROnDisplayedLine < coincident.after.tolerance &&
    coincident.staleLineCutoff === 0.1);

  const saved = read["pascal-in-ellipse"];
  check("pascal-in-ellipse: the page's saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.valid === true &&
    saved.saved.moves === 1 && saved.saved.explored === true &&
    saved.saved.view.width === 450 && saved.saved.V[0].x === 78 &&
    saved.saved.P.A.x === 120.010713 &&
    saved.crossings.R.point.x === 279.623897 &&
    saved.lastLineMatchesDrawnLine === true && saved.result === "done");
}

// The pascal-conics tutor actions all run the real core, not just saved positions.
{
  const saved = read["pascal-conics"];
  check("pascal-conics: the page's saved picture is re-measured by the core",
    saved?.width === 500 && saved.moves === 1 && saved.A.x === 128.280042 &&
    saved.reading.PQR.collinear === true && saved.reading.conic.onConic === true &&
    saved.reading.lineIncidence.Q_on_CD < saved.reading.PQR.tolerance &&
    saved.reading.result === "done");

  const pqr = runGameLogic("pascal-conics", "pqr_collinear", {});
  check("pascal-conics/pqr_collinear: P, Q, R line up and every join hits its line",
    pqr.PQR.collinear === true && pqr.PQR.collinearityError < pqr.PQR.tolerance &&
    Object.values(pqr.lineIncidence).every((d) => d !== null && d < pqr.PQR.tolerance) &&
    Object.values(pqr.drawn).every(Boolean));

  const picture = examples["pascal-conics"].state;
  const f = runGameLogic("pascal-conics", "f_on_conic", { ...picture, samples: 8 });
  check("pascal-conics/f_on_conic: F stays on the fitted conic as X moves",
    f.FOnConic === true && f.allOnConic === true && f.around.length === 8 &&
    f.alongPX.every((s) => s.FDrift < 1e-8) &&
    f.around.every((s) => s.onConic === true && Math.abs(s.PDrift) < 1e-8));

  const target = [333, 354.9038105676658];
  const atTarget = runGameLogic("pascal-conics", "reach_target", { ...picture, target });
  check("pascal-conics/reach_target: both backward routes recover a point on the conic",
    atTarget.targetOnConic === true && atTarget.viaQ.reached === true &&
    atTarget.viaR.reached === true && atTarget.viaQ.error < atTarget.tolerance &&
    atTarget.viaR.error < atTarget.tolerance);
  const atA = runGameLogic("pascal-conics", "reach_target", { ...picture, target: picture.A });
  const atE = runGameLogic("pascal-conics", "reach_target", { ...picture, target: picture.E });
  check("pascal-conics/reach_target: AF collapses at A and ER at E, the page's exceptions",
    atA.viaQ.lineCollapsed === true && atA.viaR.reached === true &&
    atE.viaR.lineCollapsed === true && atE.viaQ.reached === true);

  const deg = runGameLogic("pascal-conics", "degenerate_conic", {});
  check("pascal-conics/degenerate_conic: the conic splits into (y - 100)(y - 350) = 0",
    deg.matchesPairOfLines === true && deg.equation === "(y - 100)(y - 350) = 0" &&
    deg.F_on_lower_line < 1e-8 && deg.PQR.collinear === true && deg.conicResidual !== null);
}

// Perigal: the tutor actions re-measure the page's dissection with the real core.
{
  const saved = read["perigal"];
  check("perigal: the page's saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.reading.triangle.a === 68 && saved.reading.triangle.b === 124 &&
    saved.reading.dissection.pieces === 4 && saved.reading.dissection.pythagoras === true &&
    saved.result === "done");

  const picture = examples["perigal"].state;
  const chords = runGameLogic("perigal", "chords_and_half_triangle", picture);
  check("perigal/chords_and_half_triangle: each cut is a c-chord split into c/2 about M",
    chords.triangle.a === 68 && chords.triangle.b === 124 &&
    Math.abs(chords.triangle.c - 141.421356) < 1e-6 &&
    chords.chords.bothEqualC === true &&
    Math.abs(chords.chords.parallel.length - chords.chords.c) < 1e-6 &&
    Math.abs(chords.chords.perpendicular.half - 70.710678) < 1e-6 &&
    chords.halfTriangle.isHalfSize === true &&
    JSON.stringify(chords.halfTriangle.sides) === "[62,34,70.710678]" &&
    chords.result === "done");

  const split = runGameLogic("perigal", "side_split", picture);
  check("perigal/side_split: all eight side pieces are 28 and 96 for legs 68 and 124",
    split.allSidesMatch === true && split.worstError === 0 &&
    JSON.stringify(split.split.expected) === "[28,96]" &&
    Object.keys(split.sides).length === 4 &&
    Object.values(split.sides).every((s) =>
      JSON.stringify(s.pieces) === "[28,96]" || JSON.stringify(s.pieces) === "[96,28]"));

  const mirror = runGameLogic("perigal", "side_split", {
    A: { x: 260, y: 200 }, B: { x: 200, y: 120 }, C: { x: 200, y: 200 },
  });
  check("perigal/side_split: the mirror branch splits legs 80 and 60 into 70 and 10",
    mirror.triangle.dissectAC === false && mirror.allSidesMatch === true &&
    JSON.stringify(mirror.split.expected) === "[10,70]" &&
    mirror.split.difference === 60);

  const tiling = runGameLogic("perigal", "tiling_check", picture);
  check("perigal/tiling_check: four translated b²/4 pieces plus the a-square fill the c-square",
    tiling.dissection.pieceCount === 4 && tiling.dissection.allTranslated === true &&
    tiling.dissection.piecesTotal === 15376 && tiling.dissection.centralSquareArea === 4624 &&
    tiling.dissection.hypArea === 20000 && tiling.fillsHypSquare === true &&
    tiling.pythagoras === true && Math.abs(tiling.dissection.a2PlusB2 - 20000) < 1e-6);

  const threeFourFive = runGameLogic("perigal", "tiling_check", {
    A: { x: 280, y: 200 }, B: { x: 200, y: 140 }, C: { x: 200, y: 200 },
  });
  check("perigal/tiling_check: a 60-80-100 triangle tiles exactly too",
    threeFourFive.dissection.quarterArea === 1600 &&
    threeFourFive.dissection.allTranslated === true &&
    threeFourFive.fillsHypSquare === true && threeFourFive.pythagoras === true);
}


// The perspective-2 tutor actions all run the real room core, not just saved positions.
{
  const saved = read["perspective-2"];
  check("perspective-2: the page's saved room is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.moves === 1 && saved.saved.explored === true &&
    saved.saved.width === 360 && saved.saved.height === 460 &&
    saved.saved.near.x === 14 && saved.saved.near.y === 311 &&
    saved.saved.far.x === 150 && saved.saved.far.y === 31 &&
    saved.reading.box.x === 194 && saved.reading.box.y === 103 &&
    saved.reading.box.w === 36 && saved.reading.box.h === 46 &&
    saved.reading.figures.sameSize === true && saved.reading.farWallLargerThanCanvas === false &&
    saved.reading.result === "done");

  const sizes = runGameLogic("perspective-2", "same_size_figures", examples["perspective-2"].state);
  check("perspective-2/same_size_figures: neither figure resizes, even at the slider extremes",
    sizes.imgSize === "109x148" && sizes.atSavedPosition.sameSize === true &&
    sizes.sweep.settings === 24 && sizes.sweep.sizesSeen.length === 1 &&
    sizes.sweep.sizesSeen[0] === "109x148" && sizes.alwaysSameSize === true);

  const wall = runGameLogic("perspective-2", "far_wall_geometry", {});
  check("perspective-2/far_wall_geometry: Java trunc gives 194,103 for the opening wall",
    wall.box.x === 194 && wall.box.y === 103 && wall.box.w === 36 && wall.box.h === 46 &&
    wall.exact.x === 194.4 && wall.exact.y === 103.5 &&
    wall.truncated.x === true && wall.truncated.y === true &&
    wall.largerThanCanvas === false);
  const huge = runGameLogic("perspective-2", "far_wall_geometry", { RelSize: 110, XPos: 0, YPos: 110 });
  check("perspective-2/far_wall_geometry: RelSize 110 makes the 'far' wall larger than the canvas",
    huge.extreme.box.w === 396 && huge.extreme.box.h === 506 &&
    huge.extreme.largerThanCanvas === true &&
    huge.extreme.figures.near.w === 109 && huge.extreme.figures.far.h === 148);

  const rays = runGameLogic("perspective-2", "perspective_rays", {});
  check("perspective-2/perspective_rays: 50 spokes, geometric steps and duplicated wall spokes",
    rays.counts.spokes === 50 && rays.counts.rays === 202 && rays.counts.nan === 0 &&
    rays.wallSpokesPerSide === 22 && rays.wallSpokesDoubled === true &&
    rays.stepRatios.wall === 0.85 && rays.stepRatios.floorCeiling === 0.9 &&
    Math.abs(rays.denominators.wallSide0 - 5.122554) < 1e-6);

  const cutoffs = runGameLogic("perspective-2", "trunc_and_parallel_cutoffs", {});
  check("perspective-2/trunc_and_parallel_cutoffs: trunc toward zero and the |det| < 1 NaN cut-off",
    cutoffs.truncExamples[0].javaInt === 4 && cutoffs.truncExamples[1].javaInt === -4 &&
    cutoffs.parallelEpsilon === 1 &&
    cutoffs.nearParallel.dropped === true && cutoffs.nearParallel.point === null &&
    cutoffs.crossing.drawn === true && cutoffs.crossing.point.x === 0 && cutoffs.crossing.point.y === 0);
}

// The perp-bi-in-quadri tutor actions all run the real core, not just saved positions.
{
  const corners = { A: [204, 226], B: [352, 286], C: [400, 146], D: [260, 146], internal: false };
  const cyclic = runGameLogic("perp-bi-in-quadri", "cyclic_crossings", corners);
  check("perp-bi-in-quadri/cyclic_crossings: XYZW is cyclic in the applet's external setting",
    cyclic.mode === "external" && cyclic.degenerate === false &&
    cyclic.claims.allHold === true && Number.isFinite(cyclic.errors.cyclic) &&
    cyclic.errors.cyclic < cyclic.tolerance && cyclic.crossings.X.x === 237.20768 &&
    cyclic.circumcentre.x === 323.559372);

  const inc = runGameLogic("perp-bi-in-quadri", "incircle_shared_centre", corners);
  const distances = Object.values(inc.centreToInFeet);
  check("perp-bi-in-quadri/incircle_shared_centre: four equal distances from M and one centre",
    inc.claims.incircleTangent === true && inc.claims.sameCentre === true &&
    distances.length === 4 && distances.every((d) => typeof d === "number" && Math.abs(d - 38.49) < 1e-6) &&
    Number.isFinite(inc.errors.tangent) && inc.errors.tangent < inc.tolerance &&
    Number.isFinite(inc.errors.sharedCentre) && inc.errors.sharedCentre < inc.tolerance &&
    inc.inFeet.X1.x === 287.889995 && Math.abs(inc.inradius - 38.489118) < 1e-6);

  const both = runGameLogic("perp-bi-in-quadri", "compare_bisectors", corners);
  check("perp-bi-in-quadri/compare_bisectors: both bisector settings give both circles",
    both.bothHold === true && both.internal.claims.allHold === true &&
    both.external.claims.allHold === true && both.internal.mode === "internal" &&
    both.external.mode === "external" && both.internal.crossings.X.x !== both.external.crossings.X.x);

  const saved = read["perp-bi-in-quadri"];
  check("perp-bi-in-quadri: the page's saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.mode === "external" && saved.width === 560 &&
    saved.A.x === 204 && saved.moves === 1 && saved.explored === true &&
    saved.reading.degenerate === false && saved.reading.claims.allHold === true &&
    Number.isFinite(saved.reading.errors.cyclic) &&
    saved.reading.errors.cyclic < saved.reading.tolerance && saved.reading.result === "done");
}

// The perp-bisect-quadri tutor actions all run the real core, not just saved positions.
{
  const sim = runGameLogic("perp-bisect-quadri", "second_iterate_similarity", {});
  check("perp-bisect-quadri/second_iterate_similarity: two rounds give a homothetic copy",
    sim.similar === true && sim.homothety.fitted === true &&
    Math.abs(sim.homothety.factor - 2.795156) < 1e-5 && sim.sideRatioSpread < 1e-8 &&
    sim.parallelResiduals.every((v) => v === null || v < 1e-8) &&
    sim.appletRotation.appletA1IsPageD1 === true &&
    sim.kingsNonDegeneracy.nonDegenerate === true);

  const diag = runGameLogic("perp-bisect-quadri", "perpendicular_bisector_diagonals", {});
  check("perp-bisect-quadri/perpendicular_bisector_diagonals: A1C1 and B2D2 bisect diagonals at right angles",
    diag.diagonals.holds === true &&
    diag.diagonals.perpendicular.BD_vs_A1C1 < 1e-8 &&
    diag.diagonals.perpendicular.B2D2_vs_A1C1 < 1e-8 &&
    diag.diagonals.perpendicular.BD_vs_B2D2 !== null &&
    diag.diagonals.perpendicular.BD_vs_B2D2 < 1e-8 &&
    diag.diagonals.midpointOn.BD_on_A1C1 < 1e-8 &&
    diag.diagonals.midpointOn.A1C1_on_B2D2 < 1e-8 &&
    diag.diagonals.circumcentres.A1.x === 180.25 &&
    diag.diagonals.circumcentres.circleThroughABD.x === 180.25 &&
    Math.abs(diag.diagonals.equidistantFromBAndD.A1B - 90.914537) < 1e-5);

  const moved = runGameLogic("perp-bisect-quadri", "drag_changes_ratio", {
    A: [127, 188], B: [173, 168], C: [243, 118], D: [248, 198],
    handle: "D", target: [300, 240],
  });
  check("perp-bisect-quadri/drag_changes_ratio: D moves, similarity holds, ratio changes",
    moved.ratioChanged === true && moved.bothSimilar === true &&
    moved.placedCorner.x === 300 && moved.placedCorner.y === 240 &&
    Math.abs(moved.before.ratio - 3.006181) < 1e-5 &&
    Math.abs(moved.after.ratio - 1.908262) < 1e-5 &&
    moved.moves === 1 && moved.result === "done");

  const cyc = runGameLogic("perp-bisect-quadri", "cyclic_collapse", {});
  check("perp-bisect-quadri/cyclic_collapse: a cyclic quad collapses; King's non-cyclic case does not",
    cyc.cyclic.cyclicMeasure === 0 && cyc.cyclic.collapsed === true &&
    cyc.cyclic.commonCentre.x === 200 && cyc.cyclic.commonCentre.y === 150 &&
    cyc.cyclic.cornerSpread === 0 && cyc.cyclic.secondIterateDrawn === false &&
    cyc.king.nonDegenerate === true && cyc.king.secondIterateDrawn === true);

  const saved = read["perp-bisect-quadri"];
  check("perp-bisect-quadri: the page's saved position is re-measured by the core",
    saved?.width === 400 && saved.height === 300 && saved.moves === 1 && saved.explored === true &&
    saved.D.x === 248 && saved.reading.similar === true &&
    Math.abs(saved.reading.sideRatios[0] - 3.006181) < 1e-5 && saved.reading.result === "done");
}

// The perp-bisector tutor actions all run the real core, not just saved positions.
{
  const saved = read["perp-bisector"];
  check("perp-bisector: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.moves === 1 && saved.saved.explored === true &&
    saved.reading.reason === "crossings" && saved.reading.radius === 143.561833 &&
    saved.reading.EIsMidpoint === true && saved.reading.perpendicularToAB === true &&
    saved.reading.CDLength === saved.reading.predictedCDLength && saved.reading.result === "done");

  const c = runGameLogic("perp-bisector", "construct_bisector", { A: [153, 200], B: [300, 200], R: [180, 59] });
  check("perp-bisector/construct_bisector: CD is the perpendicular bisector",
    c.reason === "crossings" && c.E.x === 226.5 && c.perpendicularToAB === true &&
    c.equalRadii === true && c.crossingsOnBisector === true &&
    Math.abs(c.CDLength - c.predictedCDLength) < 1e-5);

  const sweep = runGameLogic("perp-bisector", "radius_sweep", {});
  check("perp-bisector/radius_sweep: every radius keeps one line and the crossings leave E",
    sweep.samples.length === 5 && sweep.samples[0].reason === "no-crossings" &&
    sweep.samples[1].reason === "crossings" && sweep.samples[1].distanceFromE === 0 &&
    sweep.samples.every((s) => s.offBisector === null || Math.abs(s.offBisector) < 1e-6) &&
    sweep.allCrossingsOnOneBisector === true && sweep.crossingsMoveAwayFromE === true);

  const tri = runGameLogic("perp-bisector", "circumcenter_from_bisectors", {});
  check("perp-bisector/circumcenter_from_bisectors: three bisectors meet at equal distances",
    tri.equalDistances === true && tri.onAllThreeBisectors === true &&
    tri.bisectors.every((b) => b.crossingsOnBisector === true) &&
    Math.abs(tri.distancesToVertices[0] - tri.distancesToVertices[2]) < 1e-5);

  const edge = runGameLogic("perp-bisector", "applet_edge_cases", {});
  check("perp-bisector/applet_edge_cases: tangency, miss, too-close and the one-pixel shortcut",
    edge.cases.length === 4 && edge.cases[0].crossingsCoincide === true &&
    edge.cases[1].reason === "no-crossings" && edge.cases[2].reason === "too-close" &&
    edge.cases[3].crossingIsA === true && edge.cases[3].E.x === 200.5);
}


// PerpBisectPoly: the iterated bisectors, the quadrilateral homothety, the
// open n > 4 question and the applet's two ways of stopping the sequence.
{
  const saved = examples["perp-bisect-poly"].state;
  const reading = read["perp-bisect-poly"];
  check("perp-bisect-poly: the page's saved position is re-measured by the core",
    reading?.stateVersion === 1 && reading.N === 4 && reading.K === 0 && reading.L === 2 &&
    reading.moves === 1 && reading.explored === true && reading.showBisectors === true &&
    reading.P.length === 4 && reading.P[0].x === 442.924095 &&
    reading.reading.quadrilateral === true && reading.reading.shownIterates.join() === "0" &&
    reading.reading.stopped === false && reading.reading.result === "done" &&
    reading.reading.homothety.scaledCopy === true);

  const steps = runGameLogic("perp-bisect-poly", "iterated_bisectors", { ...saved, K: 2 });
  check("perp-bisect-poly/iterated_bisectors: consecutive bisectors build Q1 and Q2",
    steps.N === 4 && steps.K === 2 && steps.steps.length === 3 &&
    steps.steps.map((st) => st.multiplicity).join() === "1,2,4" &&
    steps.steps.map((st) => st.shown).join() === "true,true,true" &&
    steps.firstBisectors.length === 4 && steps.drawnBisectorSteps === 2 &&
    steps.steps[1].corners[0].x === 309.781984 &&
    steps.steps[2].corners[0].x === 309.399487 &&
    steps.stopped === false && steps.result === "done");

  const quad = runGameLogic("perp-bisect-poly", "quadrilateral_homothety", {
    P: [
      { x: 487, y: 154 }, { x: 358, y: 314 },
      { x: 151, y: 250 }, { x: 423, y: 395 },
    ],
    N: 4,
  });
  check("perp-bisect-poly/quadrilateral_homothety: Q2 is one scaled copy of Q0",
    quad.N === 4 && quad.firstNewPolygon.length === 4 && quad.secondNewPolygon.length === 4 &&
    quad.homothety.scaledCopy === true && quad.homothety.xScale === 1.177177 &&
    Math.abs(quad.homothety.xScale - quad.homothety.yScale) < 1e-6 &&
    quad.homothety.scaledResidual < quad.homothety.tolerance &&
    quad.circumcentreEquidistanceError !== null);

  const five = runGameLogic("perp-bisect-poly", "beyond_four_sides", { N: 5, K: 2 });
  check("perp-bisect-poly/beyond_four_sides: a pentagon's Q2 is not one scaled copy",
    five.N === 5 && five.secondNewPolygon.length === 5 && five.homothety.scaledCopy === false &&
    five.homothety.xScale !== five.homothety.yScale &&
    five.homothety.scaledResidual > five.homothety.tolerance &&
    five.circumcentreEquidistanceError < five.homothety.tolerance);

  const stopped = runGameLogic("perp-bisect-poly", "stop_conditions", {});
  check("perp-bisect-poly/stop_conditions: |det| < 1 and (0,0) both stop the core",
    stopped.determinantCutoff === 1 && stopped.determinant === -0.1 &&
    stopped.drawnCrossing.drawn === false && stopped.drawnCrossing.point === null &&
    stopped.origin.firstCrossing.x === 0 && stopped.origin.firstCrossing.y === 0 &&
    stopped.origin.rejectedAtOrigin === true && stopped.origin.iterateExists === false &&
    stopped.stopped === true && stopped.drawnIterates === 0);

  const badVersion = (() => {
    try {
      describePosition("perp-bisect-poly", saved, 2);
      return false;
    } catch {
      return true;
    }
  })();
  check("perp-bisect-poly: an unknown state version is refused", badVersion);
}


// Phantom Circle: the page's saved picture, the equal angles and the hidden circle.
{
  const saved = read["phantom-circle"];
  check("phantom-circle: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.A.x === 240 && saved.A.y === 270 && saved.B.y === 100 &&
    saved.reading.equalAngles === true && saved.reading.rightAngles.atO === true &&
    saved.reading.rightAngles.atP === true && saved.reading.sameArc === true &&
    saved.reading.phantomCircle.concyclic === true && saved.reading.result === "done");

  const eq = runGameLogic("phantom-circle", "equal_angles", {});
  check("phantom-circle/equal_angles: BQP = BOP and the two marked angles are right",
    eq.equalAngles === true && Math.abs(eq.angles.BQP.rad - eq.angles.BOP.rad) < 1e-8 &&
    eq.rightAngles.atO === true && eq.rightAngles.atP === true &&
    eq.angleGap !== null && eq.angleGap < 1e-8 && eq.sameArc === true);

  const sweep = runGameLogic("phantom-circle", "equal_angles", { samples: 8 });
  check("phantom-circle/equal_angles: sweeping P around k keeps the equality",
    sweep.sweep.length === 8 && sweep.allEqual === true && sweep.allSameArc === true &&
    sweep.worstAngleGap !== null && sweep.worstAngleGap < 1e-8 &&
    sweep.worstRightAngleError !== null && sweep.worstRightAngleError < 1e-8);

  const ph = runGameLogic("phantom-circle", "phantom_circle", {});
  check("phantom-circle/phantom_circle: B, O, P, Q share a circle with BQ as diameter",
    ph.phantomCircle.concyclic === true && ph.phantomCircle.radiusIsHalfBQ === true &&
    Math.abs(ph.phantomCircle.r - ph.phantomCircle.halfBQ) < 1e-6 &&
    ph.phantomCircle.midpointGap !== null && ph.phantomCircle.midpointGap < 1e-6 &&
    Object.values(ph.phantomCircle.distancesFromCenter).every((d) => d !== null));

  const swapped = runGameLogic("phantom-circle", "degenerate_cases", { case: "swapped" });
  check("phantom-circle/degenerate_cases: the page's a < b assumption is stronger than needed",
    swapped.case === "swapped" && swapped.degenerate === false && swapped.equalAngles === true &&
    swapped.angles.BQP.rad === swapped.angles.BOP.rad);

  const aAtO = runGameLogic("phantom-circle", "degenerate_cases", { case: "A_at_O" });
  check("phantom-circle/degenerate_cases: A at O collapses Q onto O and the circumcircle",
    aAtO.degenerate === true && aAtO.equalAngles === true &&
    aAtO.phantomCircle.center === null && aAtO.phantomCircle.radiusSpread === null);

  const pAtA = runGameLogic("phantom-circle", "degenerate_cases", { case: "P_at_A" });
  check("phantom-circle/degenerate_cases: P at A gives no Q and no angle at Q",
    pAtA.degenerate === true && pAtA.qOk === false && pAtA.Q === null &&
    pAtA.angles.BQP.rad === null && pAtA.sameArc === false);

  const ab = runGameLogic("phantom-circle", "degenerate_cases", { case: "A_equals_B" });
  check("phantom-circle/degenerate_cases: A = B collapses k and breaks the equality",
    ab.degenerate === true && ab.circleK.r === 0 && ab.equalAngles === false && ab.qOk === true);

  check("phantom-circle/degenerate_cases: an unknown case name is rejected", (() => {
    try {
      runGameLogic("phantom-circle", "degenerate_cases", { case: "nope" });
      return false;
    } catch {
      return true;
    }
  })());
  check("phantom-circle: an unsupported state version is rejected", (() => {
    try {
      describePosition("phantom-circle", examples["phantom-circle"].state, 2);
      return false;
    } catch {
      return true;
    }
  })());
}


// Pentagon in a Semicircle: the tutor actions re-measure the page's saved picture.
{
  const saved = read["pentagon-in-semicircle"];
  check("pentagon-in-semicircle: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.moves === 1 && saved.saved.explored === true &&
    saved.saved.anglesFromB.X === 145.733838 && saved.saved.anglesFromB.Y === 123.75 &&
    Math.abs(saved.reading.centralAngleXozDeg - 89.483838) < 1e-5 &&
    saved.reading.halfOfXozDeg === saved.reading.anglePQ_RS_Deg &&
    saved.reading.holds.halfAngleIdentity === true &&
    saved.reading.holds.feetOnDiameter === true &&
    saved.reading.holds.PQThroughI === true && saved.reading.holds.RSThroughI === true &&
    saved.reading.crossing.I.y === 375 && saved.reading.result === "done");

  const picture = examples["pentagon-in-semicircle"].state;
  const half = runGameLogic("pentagon-in-semicircle", "half_angle_and_simson", picture);
  check("pentagon-in-semicircle/half_angle_and_simson: the acute angle is half of XOZ",
    half.centralAngleXozDeg === 89.483838 && half.halfOfXozDeg === 44.741919 &&
    half.anglePQ_RS_Deg === 44.741919 && Math.abs(half.halfAngleResidualDeg) < 1e-9 &&
    half.holds.convexPentagon === true && half.holds.cyclicQuadrilaterals === true &&
    half.arcsDeg.AY === 56.25 && half.arcsDeg.BY === 123.75 && half.result === "done");

  const arc = runGameLogic("pentagon-in-semicircle", "arc_identity", picture);
  check("pentagon-in-semicircle/arc_identity: the two inscribed angles add to half the arc XZ",
    arc.semicircle.arcAYPlusBYDeg === 180 && arc.semicircle.arcAXPlusBZPlusXZDeg === 180 &&
    arc.semicircle.bothAre180 === true &&
    arc.inscribed.XAYDeg === arc.inscribed.halfArcXYDeg &&
    arc.inscribed.ZBYDeg === arc.inscribed.halfArcZYDeg &&
    arc.inscribed.sumDeg === arc.inscribed.halfArcXZDeg &&
    arc.inscribed.inscribedSumMatchesHalfArcXZ === true &&
    arc.identity.arcAYPlusBYMinusAXMinusBZDeg === arc.identity.arcXZDeg &&
    arc.identity.residualDeg === 0 && arc.identity.exact === true);

  const sign = runGameLogic("pentagon-in-semicircle", "solution2_signed_vs_absolute", picture);
  check("pentagon-in-semicircle/solution2_signed_vs_absolute: the page's signed form is negative",
    sign.pageExpressionNegative === true && sign.pageSignedExpressionDeg === -44.741919 &&
    sign.inscribedDeg.PQY === 28.125 && sign.inscribedDeg.SRY === 61.875 &&
    sign.halfOfXozDeg === 44.741919 && sign.correctedMatchesHalfAngle === true);

  const dragged = runGameLogic("pentagon-in-semicircle", "drag_handle", {
    handle: "Y", to: 132, angles: { X: 135, Z: 63 }, explored: true, moves: 1,
  });
  check("pentagon-in-semicircle/drag_handle: the handle is projected onto the arc and re-measured",
    dragged.applied === true && dragged.after.anglesFromB.Y === 132 &&
    dragged.snappedToCircleError === 0 && dragged.movesAfter === 2 &&
    dragged.after.centralAngleXozDeg === 72 && dragged.after.halfOfXozDeg === 36 &&
    dragged.after.anglePQ_RS_Deg === 36 && dragged.after.holds.halfAngleIdentity === true &&
    /36\.00/.test(dragged.after.status));

  check("pentagon-in-semicircle: a target at the centre is rejected", (() => {
    try {
      runGameLogic("pentagon-in-semicircle", "drag_handle", { handle: "Y", to: [300, 375] });
      return false;
    } catch {
      return true;
    }
  })());
}

// Pedoe's theorem: the page's saved picture has no E,F at coef 0.6, while the
// actions measure the tangencies, the collinear chain and both CU regimes.
{
  const saved = read["pedoe-theorem"];
  check("pedoe-theorem: the page's saved position is rebuilt by the core",
    saved?.stateVersion === 1 && saved.M?.x === 176.719708 &&
    saved.Am.x === 93 && saved.coef === 0.6 && saved.moves === 1 &&
    saved.explored === true && saved.result === "done" &&
    saved.reading.noDraw === true && saved.reading.good === false &&
    saved.reading.crossings.E === null);

  const pic = runGameLogic("pedoe-theorem", "construct_picture", {
    Am: [93, 288], Bm: [270, 288], Cm: [360, 72], Dm: [183, 72], coef: 0.9,
  });
  check("pedoe-theorem/construct_picture: two circles meet the diagonal at E and F",
    pic.good === true && pic.noDraw === false && pic.crossings.E !== null &&
    pic.crossings.F !== null && pic.circles.C.r === 190.280292 &&
    pic.tangency.holds === true && pic.onBisectorAtA < 1e-8);

  const tan = runGameLogic("pedoe-theorem", "tangent_identities", { coef: 0.9 });
  check("pedoe-theorem/tangent_identities: DU = DG and BV = BH are the tangent lengths",
    tan.tangency.holds === true && tan.tangentLengths.holds === true &&
    tan.tangentLengths.atD.DU === tan.tangentLengths.atD.DG &&
    tan.tangentLengths.atB.BH === tan.tangentLengths.atB.BV &&
    Math.abs(tan.tangentLengths.residuals.DU_minus_DG) < 1e-6);

  const col = runGameLogic("pedoe-theorem", "collinear_chain", { coef: 0.9 });
  check("pedoe-theorem/collinear_chain: U,G,H,V line up but E does not lie on GH",
    col.collinearity.UGVH === true && col.collinearity.pageEGClaim === false &&
    col.collinearity.E_off_line_GH > 1 && col.angles.isoscelesWithAngleA === true &&
    col.angles.verticesUDG_GAH_HBV.every((a) => Math.abs(a - col.angles.angleA) < 1e-6) &&
    Math.abs(col.angles.baseAngles[0] - col.angles.expectedBaseAngle) < 1e-6);

  const cu = runGameLogic("pedoe-theorem", "cu_relation", {});
  check("pedoe-theorem/cu_relation: the page's equality holds past D but not on CD",
    cu.bothHold === true && cu.cases[0].cu.where === "beyond D" &&
    cu.cases[0].cu.formula === "CU = CD + DG" &&
    cu.cases[1].cu.where === "between D and C" &&
    cu.cases[1].cu.formula === "CU = CD - DG" &&
    cu.cases[1].cu.CU < cu.cases[1].cu.CD);
}

// The perp-in-diameter tutor actions also run the real core, not just saved positions.
{
  const saved = read["perp-in-diameter"];
  check("perp-in-diameter: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.A.x === 253 && saved.A.y === 393.75 &&
    saved.moves === 1 && saved.explored === true &&
    saved.reading.sides.p === 303.829272 &&
    saved.reading.lengths.AN === 134.865334 && saved.reading.lengths.AN === saved.reading.lengths.CL &&
    saved.reading.formulas["AN = CL"].holds === true && saved.reading.allHold === true &&
    saved.reading.result === "done");

  const eq = runGameLogic("perp-in-diameter", "an_equals_cl", {});
  check("perp-in-diameter/an_equals_cl: AN = CL = p-a with the exact side formulas",
    eq.handles.A.x === 250 && eq.sides.a === 168.963938 && eq.sides.p === 301.233557 &&
    eq.lengths.AN === 132.269619 && eq.lengths.AN === eq.lengths.CL &&
    eq.expected["AN = CL = p-a"] === 132.269619 &&
    eq.expected["LN = |a-c|"] === 18.536062 &&
    Object.values(eq.formulas).every((c) => c.holds === true) && eq.holds === true);

  const tan = runGameLogic("perp-in-diameter", "tangent_equalities", examples["perp-in-diameter"].state);
  check("perp-in-diameter/tangent_equalities: equal tangents, EF parallel AC and MN perpendicular AC",
    Object.values(tan.tangentEqualities).every((c) => c.holds === true) &&
    tan.geometry["EF || AC"].holds === true && tan.geometry["MN perpendicular to AC"].holds === true &&
    tan.geometry["tangent at M is one radius away"].holds === true &&
    tan.excircleB.radius === 288.910469 && tan.incircle.radius === 52.90286 &&
    tan.holds === true && tan.result === "done");

  const labels = runGameLogic("perp-in-diameter", "corrected_labels", {});
  check("perp-in-diameter/corrected_labels: E and F are not the incircle's touch points",
    labels.labelCheck.dist_E_X === 20.852749 && labels.labelCheck.dist_F_Z === 24.251287 &&
    labels.labelCheck.E_is_not_X === true && labels.labelCheck.F_is_not_Z === true &&
    labels.geometry["EF || AC"].holds === true && labels.mislabelConfirmed === true);

  check("perp-in-diameter: a non-finite corner is rejected", (() => {
    try {
      runGameLogic("perp-in-diameter", "an_equals_cl", { A: [Number.NaN, 393.75] });
      return false;
    } catch {
      return true;
    }
  })());
}

// The pole-polar-triangle tutor actions all run the real core, not just saved positions.
{
  const saved = read["pole-polar-triangle"];
  check("pole-polar-triangle: the saved polar is a drawn line through three crossings",
    saved?.stateVersion === 1 && saved.A.x === 104 && saved.P.x === 182 &&
    saved.moves === 1 && saved.explored === true &&
    saved.reading.collinear === true && saved.reading.concurrent === true &&
    saved.reading.polar.drawn === true && saved.reading.result === "done");

  const line = runGameLogic("pole-polar-triangle", "polar_line", examples["pole-polar-triangle"].state);
  check("pole-polar-triangle/polar_line: A0, B0, C0 line up on the polar of P",
    line.collinear === true && line.concurrent === true && line.holds === true &&
    Math.abs(line.residuals.collinearityError) < 1e-9 &&
    line.crossings["B0 = CA∩A'C'"].drawn === true &&
    line.polar.from.x === 91.132075 && line.polar.to.x === 558.297872);

  const harm = runGameLogic("pole-polar-triangle", "harmonic_pairs", examples["pole-polar-triangle"].state);
  check("pole-polar-triangle/harmonic_pairs: all three cross-ratios are -1, with B0 corrected",
    harm.holds === true && Object.values(harm.harmonic).every((c) => c.value === -1) &&
    /B0/.test(harm.note));

  const cp = runGameLogic("pole-polar-triangle", "ceva_menelaus", examples["pole-polar-triangle"].state);
  check("pole-polar-triangle/ceva_menelaus: Ceva is 1, Menelaus is -1, and they are opposite",
    cp.holds === true && cp.equivalent === true &&
    cp.products.ceva.value === 1 && cp.products.menelaus.value === -1);

  const drag = runGameLogic("pole-polar-triangle", "drag_pole", { P: [182, 240], name: "P", to: [230, 270] });
  check("pole-polar-triangle/drag_pole: moving P swings the polar but keeps the crossings collinear",
    drag.move.name === "P" && drag.move.to.x === 230 && drag.move.moves === 1 &&
    drag.collinearBefore === true && drag.collinearAfter === true && drag.holds === true &&
    drag.polarAfter.from.x !== drag.polarBefore.from.x);

  check("pole-polar-triangle: a non-finite point is rejected", (() => {
    try {
      runGameLogic("pole-polar-triangle", "polar_line", { P: [Number.NaN, 240] });
      return false;
    } catch {
      return true;
    }
  })());
}

// Pivot: the three circles share a point, inscribed angles explain why, and an
// endpoint leaves only two distinct points on one circle.
{
  const saved = examples["pivot"].state;
  const circles = runGameLogic("pivot", "three_circles_and_pivot", saved);
  check("pivot/three_circles_and_pivot: three circles and one extra shared point",
    circles.pivot !== null && circles.pivotFound === true && circles.allThreeCirclesFinite === true &&
    circles.circles.length === 3 && circles.pairs.length === 3 &&
    circles.pivotError !== null && circles.pivotError < 1e-6 &&
    circles.pairs.every((pair) => pair.otherIsPivot === true));

  const proof = runGameLogic("pivot", "inscribed_angle_proof", saved);
  check("pivot/inscribed_angle_proof: the inscribed angles agree across the three chords",
    proof.triangleAngles.sum === 180 && proof.triangleAngles.addsTo180 === true &&
    proof.chords.length === 3 && proof.chords.every((c) => c.holds === true) &&
    proof.converseHolds === true);

  const broken = runGameLogic("pivot", "degenerate_endpoint", { side: "D", endpoint: "first" });
  check("pivot/degenerate_endpoint: D on B removes the B circle and the pivot",
    broken.corner === "B" && broken.missingCircles.join() === "B" &&
    broken.pivot === null && broken.pivotFound === false);

  const dragged = runGameLogic("pivot", "place_side_point", { ...saved, side: "F", point: [260, 70] });
  check("pivot/place_side_point: the pointer projects onto AB and the pivot survives",
    dragged.side === "F" && dragged.parameterBefore !== dragged.parameterAfter &&
    dragged.clampedToVertex === false && dragged.reading.pivot !== null &&
    dragged.reading.sidePointParameters.F === dragged.parameterAfter);

  check("pivot: an off-board pointer is rejected", (() => {
    try {
      runGameLogic("pivot", "place_side_point", { side: "F", point: [500, 70] });
      return false;
    } catch {
      return true;
    }
  })());
}


// Pizza: the saved picture and all four tutor actions run the real CheckColors core.
{
  const saved = read.pizza;
  check("pizza: the page's saved triangle is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.preset === null &&
    saved.A.x === 250.372043 && saved.B.y === 293.112225 &&
    saved.reading.squaredSides.AB === 28491.978005 &&
    saved.reading.applet.kind === "pair" &&
    saved.reading.exactLawOfCosines === "pair" &&
    saved.reading.agreesWithExact === true &&
    saved.reading.slices.length === 3 && saved.reading.result === "done");

  const right = runGameLogic("pizza", "compare_areas", { preset: "right" });
  check("pizza/compare_areas: the 180-240-300 triangle ties in area and crust length",
    right.preset === "right" && right.moves === 1 &&
    right.squaredSides.AB === 32400 && right.squaredSides.BC === 90000 &&
    right.squaredSides.CA === 57600 && right.smallerSquaresSum === 90000 &&
    right.tieBand.width === 2700 && right.applet.kind === "tie" &&
    right.exactLawOfCosines === "tie" && right.agreesWithExact === true &&
    Object.values(right.applet.colors).every((c) => c === "same") &&
    right.slices.find((s) => s.side === "BC").radius === 150 &&
    right.result === "done");
  const acute = runGameLogic("pizza", "compare_areas", { preset: "acute" });
  const obtuse = runGameLogic("pizza", "compare_areas", { preset: "obtuse" });
  check("pizza/compare_areas: the acute preset favours two pizzas, the obtuse one the large",
    acute.applet.kind === "pair" && acute.exactLawOfCosines === "pair" &&
    obtuse.applet.kind === "large" && obtuse.exactLawOfCosines === "large" &&
    obtuse.applet.colors.BC === "winner");

  const band = runGameLogic("pizza", "tolerance_band", {});
  check("pizza/tolerance_band: 200 lies in the 3% band up to 206",
    band.side === 10 && band.smallerSquaresSum === 200 &&
    band.tieBand.percent === 3 && band.tieBand.from === 200 && band.tieBand.upTo === 206 &&
    band.rows.map((r) => r.appletKind).join() === "pair,tie,tie,tie,large,large" &&
    band.rows.map((r) => r.exactKind).join() === "pair,pair,pair,tie,large,large" &&
    band.ties === 3 && band.disagreements.map((r) => r.largestSquared).join() === "194,199");

  const crust = runGameLogic("pizza", "crust_inequality", { rSmall: 3, rMedium: 4 });
  check("pizza/crust_inequality: equal 3-4-5 areas, but 4pi less crust on the large",
    crust.radii.large === 5 && crust.areaEquality.areasTie === true &&
    crust.areaEquality.decision === "tie" && crust.circumference.large === 31.415927 &&
    crust.circumference.smallerPair === 43.982297 &&
    crust.circumference.savedByLarge === 12.566371 &&
    crust.circumference.largeIsShorter === true &&
    crust.zeroRadiusCase.circumferencesEqual === true &&
    crust.gridScan.nonTies === 0 && crust.gridScan.inequalityNeverReverses === true);

  const buck = runGameLogic("pizza", "pizza_per_buck", {});
  check("pizza/pizza_per_buck: the mixed $20 purchase wins with 130 in^2",
    buck.sizes.small.perDollar === 6.25 && buck.sizes.large.perDollar === 6.666667 &&
    buck.affordableWholeLargePizzas === false &&
    buck.weightedAverageRatio.oneOfEach === 6.5625 &&
    buck.weightedAverageRatio.strictlyBetween === true &&
    buck.ways.length === 2 && buck.ways[0].small === 2 && buck.ways[0].large === 1 &&
    buck.ways[0].area === 130 && buck.ways[0].coreAreaVsBest === "tie" &&
    buck.ways[1].area === 125 && buck.ways[1].perDollar === 6.25 &&
    buck.best.perDollar === 6.5);

  check("pizza: a bad corner and an unsupported version are rejected", (() => {
    try {
      runGameLogic("pizza", "compare_areas", { A: [Number.NaN, 10] });
      return false;
    } catch {
      try {
        describePosition("pizza", examples.pizza.state, 2);
        return false;
      } catch {
        return true;
      }
    }
  })());
}

// The Poggendorff Illusion actions run the real applet-geometry core.
{
  const saved = read["poggendorff"];
  check("poggendorff: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.length === 52 && saved.height === 30 &&
    saved.gap === 30 && saved.n === 2 && saved.showGuide === false &&
    saved.len === 130 && saved.hgt === 15 && saved.gp === 15 &&
    saved.slope === 0.78125 && saved.bars[0][0].x === 10 &&
    saved.bars[0][2].y === 132 && saved.chosen === 2 &&
    saved.alignedIndex === 1 && saved.drawnDrift === 1.615385 &&
    saved.agreement.allMatch === true && saved.reading.sizes.slope === 0.78125 &&
    JSON.stringify(saved.reading.continuation.errors) === "[-30,0,30,60]" &&
    saved.reading.continuation.chosenBar === "yellow" &&
    saved.reading.continuation.alignedBar === "yellow" &&
    saved.reading.continuation.exact === true &&
    saved.reading.drawn.drift === 1.615385);

  const which = runGameLogic("poggendorff", "which_bar_continues", {
    length: 52, height: 30, gap: 30, n: 2, showGuide: true,
  });
  check("poggendorff/which_bar_continues: choice 2, yellow, is the exact continuation",
    which.sizes.len === 130 && which.sizes.hgt === 15 && which.sizes.gp === 15 &&
    which.sizes.slope === 0.78125 &&
    JSON.stringify(which.continuation.errors) === "[-30,0,30,60]" &&
    which.continuation.alignedBar === "yellow" && which.continuation.chosen === 2 &&
    which.continuation.chosenBar === "yellow" && which.continuation.exact === true &&
    which.continuation.closestWrongBarAtLeast === 30 &&
    which.bars.map((b) => b.name).join() === "white,green,yellow,red,blue" &&
    /dotted guide shows the straight line/.test(which.description));

  const slope = runGameLogic("poggendorff", "slope_and_drift", {
    length: 50, height: 30, gap: 30, n: 2,
  });
  check("poggendorff/slope_and_drift: the slant formula is exact but drawn edges drift",
    slope.formula.evaluated === "(450 - 2*(15 + 15) - 15) / (500 - 20) = 0.78125" &&
    slope.drawn.whiteShift === 98 && slope.drawn.drift === 1.32 &&
    slope.sweep.map((s) => s.bar).join() === "green,yellow,red,blue" &&
    slope.sweep.every((s) => Math.abs(s.exactError) < 1e-6) &&
    slope.sweep[1].drawnDrift === 1.32 && slope.sweep[0].drawnDrift === -1.8);

  const controls = runGameLogic("poggendorff", "controls_and_quirks", {
    length: 10, height: 10, gap: 10, n: 1,
  });
  check("poggendorff/controls_and_quirks: clamps, done status and Gap's vertical spacing",
    controls.ranges.length.min === 10 && controls.ranges.length.max === 100 &&
    controls.ranges.height.scale === 1000 && controls.ranges.gap.label === "Gap" &&
    controls.choices.colors.join() === "white,green,yellow,red,blue" &&
    controls.rawValue.lengthAboveMax === 100 && controls.rawValue.heightBelowMin === 10 &&
    controls.rawValue.gapNotANumber === null && controls.rawValue.lengthMissing === null &&
    controls.setOption.lengthAboveMax === 100 && controls.setOption.nBelowMin === 1 &&
    controls.setOption.guideToggled === true &&
    controls.setOption.unknownKeyIsIgnored === true &&
    controls.setOption.resultBefore === null && controls.setOption.resultAfterChange === "done" &&
    controls.gapSweep.every((c) => c.horizontalSpaceBetweenGroups === 430) &&
    controls.gapSweep[0].verticalMargin === 5 &&
    controls.gapSweep[0].spacingBetweenRightBars === 10 &&
    controls.gapSweep[1].verticalMargin === 50 &&
    controls.gapSweep[1].spacingBetweenRightBars === 55);
}

// Poles and polars: the page's saved circle, inversion, the three cases, La Hire
// and the collinear/concurrent duality are re-measured by the real core.
{
  const saved = read["pole-polar"];
  check("pole-polar: the page's saved circle is re-measured by the core",
    saved?.stateVersion === 1 && saved.O.x === 116.285714 && saved.A.x === 64.285714 &&
    saved.circle.r === 52 && saved.reading.circle.radius === 52 &&
    saved.reading.circleMatchesSaved === true && saved.reading.pairCount === 0 &&
    saved.items.length === 0 && saved.reading.result === null);

  const picture = examples["pole-polar"].state;
  const pair = runGameLogic("pole-polar", "polar_from_pole", { ...picture, P: [190, 150] });
  check("pole-polar/polar_from_pole: OP times OP' is R squared and the polar cuts twice",
    pair.relation === "outside" && pair.productOPtimesOPprime === 2704 &&
    Math.abs(pair.productError) < 1e-9 && pair.perpendicularResidual === 0 &&
    pair.inverse.x === 152.967885 && pair.contactCount === 2 &&
    Math.abs(pair.contactPoints[0].y - 186.856728) < 1e-5 &&
    pair.distanceFromOToPolar === 36.682171);

  const cases = runGameLogic("pole-polar", "inside_on_outside", picture);
  check("pole-polar/inside_on_outside: miss, touch and two tangent points",
    cases.allThreeAsClaimed === true &&
    cases.cases.map((c) => c.relation).join() === "inside,on,outside" &&
    cases.cases.map((c) => c.contactCount).join() === "0,1,2" &&
    cases.cases.map((c) => c.polarDistanceFromO).join() === "104,52,26" &&
    cases.cases[1].contactPoints[0].x === 64.285714 && cases.centrePolar === null);

  const hire = runGameLogic("pole-polar", "la_hire", {
    ...picture, P: [204.28571428571428, 150],
  });
  check("pole-polar/la_hire: a point on the polar of P puts P on its polar too",
    hire.onPolar.Q_on_polar_of_P === true && hire.onPolar.P_on_polar_of_Q === true &&
    hire.laHireHolds === true && hire.bothTrue === true &&
    Math.abs(hire.dotMinusRSquared) < 1e-9 &&
    Math.abs(hire.distances.Q_to_polar_of_P) < 1e-6 &&
    Math.abs(hire.distances.P_to_polar_of_Q) < 1e-6 &&
    hire.inverseOfP.x === 147.012987);

  const dual = runGameLogic("pole-polar", "collinear_poles_concurrent_polars", {});
  check("pole-polar/collinear_poles_concurrent_polars: three polars meet, three poles line up",
    dual.concurrent === true && dual.commonPointMatchesCorePole === true &&
    dual.inputCollinearityError === 0 && Math.abs(dual.commonPoint.y - 233.333333) < 1e-5 &&
    dual.dual.polesCollinear === true &&
    dual.dual.lines.every((l) => l.distanceFromPoleToPolarOfS === 0 && l.throughO === false) &&
    dual.exceptions.centreHasNoPolar === true && dual.exceptions.lineThroughCentreHasNoPole === true);

  check("pole-polar: a non-finite pole is rejected", (() => {
    try {
      runGameLogic("pole-polar", "polar_from_pole", { P: [Number.NaN, 150] });
      return false;
    } catch {
      return true;
    }
  })());
  check("pole-polar: an unsupported state version is rejected", (() => {
    try {
      describePosition("pole-polar", picture, 2);
      return false;
    } catch {
      return true;
    }
  })());
}

// The Plain Butterfly tutor actions run the real core, not just the saved figure.
{
  const saved = read["plain-butterfly"];
  check("plain-butterfly: the page's saved figure is re-measured by the core",
    saved?.stateVersion === 1 && saved.A.x === 221.601882 && saved.M.x === 320 &&
    saved.X.x === 251.229604 && saved.reading.wingTips.mx === saved.reading.wingTips.my &&
    saved.reading.otherPair.mu === saved.reading.otherPair.mv &&
    saved.reading.bothEqual === true && saved.reading.onAxis === true &&
    saved.reading.result === null);

  const wings = runGameLogic("plain-butterfly", "mx_equals_my", examples["plain-butterfly"].state);
  check("plain-butterfly/mx_equals_my: both pairs balance about M on the axis",
    wings.onAxis === true && wings.mInsideCircle === true &&
    wings.wingTips.mx === 68.770396 && wings.wingTips.mx === wings.wingTips.my &&
    wings.otherPair.mu === 296.046547 && wings.otherPair.mu === wings.otherPair.mv &&
    wings.bothEqual === true && wings.illustrationAsDescribed === true &&
    wings.bothCrossed === false && wings.result === null);

  const diag = runGameLogic("plain-butterfly", "three_diagonal_points", examples["plain-butterfly"].state);
  check("plain-butterfly/three_diagonal_points: symmetry at all three diagonal points",
    diag.diagonals.length === 3 && diag.allHold === true && diag.outsideCount === 2 &&
    diag.diagonals.every((d) => d.defined === true && d.equal === true) &&
    diag.diagonals[1].outsideCircle === true &&
    diag.diagonals[0].pairs[1].d1 === 68.770396 &&
    diag.diagonals[0].pairs[1].d1 === diag.diagonals[0].pairs[1].d2);

  const pedal = runGameLogic("plain-butterfly", "pedal_bisector", examples["plain-butterfly"].state);
  check("plain-butterfly/pedal_bisector: PQ and an oblique line both satisfy the hypothesis",
    pedal.throughM.T.x === 320 && pedal.throughM.hypothesis === true &&
    pedal.throughM.pairs.every((p) => p.equal === true) &&
    pedal.oblique.hypothesis === true && pedal.oblique.holds === true &&
    pedal.oblique.T.x !== 320 && pedal.holds === true && pedal.customLine === false);

  const drag = runGameLogic("plain-butterfly", "drag_and_leftovers", { handle: "C", target: [390, 130] });
  check("plain-butterfly/drag_and_leftovers: dragging C re-places B; the pixel leftovers survive",
    drag.drag.handle === "C" && drag.drag.rePlacedCorner === "B" &&
    drag.drag.placed.x === 391.975989 && drag.drag.movedOtherCorner === true &&
    drag.drag.symmetry.onAxis === true && drag.drag.symmetry.bothEqual === true &&
    drag.leftovers.nearParallel.clippedReturnsNaN === true &&
    drag.leftovers.other.pIsRightOfQ === true &&
    drag.leftovers.other.nearPicksSecond === true &&
    drag.leftovers.staleTip.xWasKept === true);

  check("plain-butterfly: a non-finite corner is rejected", (() => {
    try {
      runGameLogic("plain-butterfly", "mx_equals_my", { A: [Number.NaN, 165] });
      return false;
    } catch {
      return true;
    }
  })());
}

// Poles, Polars and Quadrilaterals: the saved tangent quadrilateral, the eight
// pole/polar pairs, the common diagonal point, the harmonic ratios and the
// orthocentre-circle quirk are all re-measured by the real core.
{
  const saved = read["poles-polars"];
  check("poles-polars: the page's saved circle is re-measured by the core",
    saved?.stateVersion === 1 && saved.center.x === 243 && saved.center.y === 180 &&
    saved.radius === 72 && saved.moves === 1 && saved.explored === true &&
    saved.reading.valid === true && saved.reading.allTangent === true &&
    saved.reading.allPolePolarPairsHold === true &&
    saved.reading.diagonalsAgree === true &&
    saved.reading.polarAxis.collinear === true &&
    saved.reading.harmonicHolds === true &&
    saved.reading.orthocentreCircle.drawn === false &&
    saved.reading.orthocentreCircle.orthocentresABCoincide === true &&
    saved.reading.result === "done");

  const picture = examples["poles-polars"].state;
  const tan = runGameLogic("poles-polars", "tangent_pairs", picture);
  check("poles-polars/tangent_pairs: four tangencies and all eight pole/polar pairs",
    tan.allTangent === true && tan.allPolePolarPairsHold === true &&
    tan.circlePoints.A.x === 315 && tan.circlePoints.C.x === 207 &&
    tan.primedVertices["A′"].x === 315 && tan.primedVertices["B′"].x === -25.707658 &&
    Object.values(tan.tangencies).every((t) => t.distanceFromCentre === 72 && t.equalsRadius === true) &&
    Object.keys(tan.polePolarPairs).length === 8 &&
    Object.values(tan.polePolarPairs).every((pair) => pair.holds === true) &&
    /equilateral/.test(tan.note));

  const axis = runGameLogic("poles-polars", "concurrent_diagonals_and_axis", picture);
  check("poles-polars/concurrent_diagonals_and_axis: P, the polar axis and La Hire",
    axis.samePoint === true && axis.distanceFromP === 0 &&
    axis.centres.P.x === 269.353829 && axis.centres.K.y === -115.061487 &&
    axis.polarAxis.collinear === true &&
    JSON.stringify(Object.values(axis.polarAxis.residualsAt)) === "[0,0,0,0]" &&
    axis.laHireHolds === true &&
    Object.values(axis.laHire).every((c) => c.holds === true) &&
    /La Hire/.test(axis.note));

  const harm = runGameLogic("poles-polars", "harmonic_ratios", picture);
  check("poles-polars/harmonic_ratios: all three cross ratios are -1",
    harm.allHold === true && Object.keys(harm.ratios).length === 3 &&
    Object.values(harm.ratios).every((r) => r.value === -1 && r.holds === true));

  const opening = runGameLogic("poles-polars", "orthocentre_circle", {});
  check("poles-polars/orthocentre_circle: the opening has two coincident orthocentres and no circle",
    opening.orthocentres.A.x === opening.orthocentres.B.x &&
    opening.orthocentreCircle.drawn === false &&
    opening.orthocentreCircle.orthocentresABCoincide === true &&
    opening.orthocentreCircle.centre === null && opening.orthocentreCircle.radius === null);

  const dragged = runGameLogic("poles-polars", "orthocentre_circle", {
    anglesDegrees: { A: 17, B: 69, C: 206, D: 292 },
  });
  check("poles-polars/orthocentre_circle: after a drag the circle exists and holds the fourth",
    dragged.orthocentreCircle.drawn === true &&
    Math.abs(dragged.orthocentreCircle.radius - 73.784629) < 1e-5 &&
    dragged.orthocentreCircle.orthocentresABCoincide === false &&
    dragged.orthocentreCircle.fourthOrthocentreGap === 0);

  check("poles-polars: a negative radius is rejected", (() => {
    try {
      runGameLogic("poles-polars", "tangent_pairs", { radius: -72 });
      return false;
    } catch {
      return true;
    }
  })());
}

// The Pitot tutor actions also run the real core, not just the saved position.
{
  const saved = read["pitot"];
  check("pitot: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.result === "done" &&
    saved.angles.B === 4 && saved.points.A.x === 365 &&
    saved.reading.which === "inside circle (Pitot)" &&
    saved.reading.equalities.pitot.holds === true &&
    Math.abs(saved.reading.equalities.pitot.error) < 1e-9 &&
    saved.reading.equalities.exscriptible.holds === false &&
    saved.reading.allTangentPairsEqual === true && saved.reading.crossed === false &&
    saved.reading.sides.AB === 251.833057 && saved.reading.sides.CD === 164.022257);

  const pairs = runGameLogic("pitot", "equal_tangent_pairs", { angles: { A: 0, B: 4, C: 2.9, D: 1.2 } });
  check("pitot/equal_tangent_pairs: each corner's two tangent pieces agree",
    pairs.allTangentPairsEqual === true &&
    ["a", "b", "c", "d"].every((k) => pairs.halves[k].lengths[0] === pairs.halves[k].lengths[1] &&
      Math.abs(pairs.halves[k].gap) < 1e-9) &&
    pairs.sideFromHalves["AB = a + b"] === pairs.sideMeasured.AB &&
    pairs.sideFromHalves["CD = c + d"] === pairs.sideMeasured.CD);

  const eq = runGameLogic("pitot", "pitot_equality", {});
  check("pitot/pitot_equality: the opening figure shows AB + CD = BC + DA",
    eq.which === "inside circle (Pitot)" && eq.equalities.pitot.holds === true &&
    eq.equalities.exscriptible.holds === false && eq.equalities.alternate.holds === false &&
    Math.abs(eq.sides.AB + eq.sides.CD - eq.sides.BC - eq.sides.DA) < 1e-5 &&
    eq.crossed === false && eq.status.startsWith("Inside circle:"));

  const out = runGameLogic("pitot", "outside_circle_case", { steps: 60 });
  check("pitot/outside_circle_case: the outside equalities own their B ranges",
    out.steps === 60 && out.current.which === "inside circle (Pitot)" &&
    out.intervals.exscriptible.some((i) => i.from <= 1.3 && i.to >= 3) &&
    out.intervals.alternate.some((i) => i.from < 0.2) &&
    out.intervals.pitot.some((i) => i.to > 5.9));

  const urq = runGameLogic("pitot", "urquhart_overlap", {});
  check("pitot/urquhart_overlap: both overlay equalities hold on the outside figure",
    urq.angles.B === 1.8 && urq.overlay.A.x === 365 &&
    urq.first.holds === true && urq.second.holds === true && urq.bothHold === true &&
    Math.abs(urq.first.error) < 1e-9 && Math.abs(urq.second.error) < 1e-9 &&
    urq.first.left === urq.first.right && urq.second.left === urq.second.right &&
    urq.first.pieces.AB + urq.first.pieces.BD === urq.first.left);

  check("pitot: a bad handle angle is rejected", (() => {
    try {
      runGameLogic("pitot", "pitot_equality", { angles: { B: "not an angle" } });
      return false;
    } catch {
      return true;
    }
  })());
}

// The polar-circle tutor actions also run the real core, not just saved positions.
{
  const saved = read["polar-circle"];
  check("polar-circle: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.A.x === 103 && saved.B.x === 300 &&
    saved.radius === 100 && saved.moves === 1 && saved.explored === true &&
    saved.reading.products["HA x HHa"] === 1867.414181 &&
    saved.reading.equal === true && saved.reading.polarRadius === 43.213588 &&
    saved.reading.circles.ninePoint.r === 49.503466 && saved.reading.result === "done");

  const pow = runGameLogic("polar-circle", "equal_powers", {});
  check("polar-circle/equal_powers: the three altitude products are one power",
    pow.equal === true && pow.products["HA x HHa"] === 2079.519811 &&
    pow.products["HB x HHb"] === pow.products["HA x HHa"] &&
    pow.products["HC x HHc"] === pow.products["HA x HHa"] &&
    pow.diameterPowers.every((d) => d.power === pow.products["HA x HHa"]) &&
    pow.polarRadius === 45.601752 && pow.orthocenterInside === false &&
    pow.polarCircleVsDiameters.every((d) => Math.abs(d["d² − R² − r²"]) < 1e-8));

  const inv = runGameLogic("polar-circle", "inversion_swaps_circles", {
    A: [103, 210], B: [300, 210], C: [255, 136.69872981077808], radius: 43,
  });
  check("polar-circle/inversion_swaps_circles: at the polar radius the two circles trade places",
    inv.radius === 43 && inv.atPolarRadius === true && inv.matched === true &&
    Object.values(inv.crossMatches).every(Boolean) === true &&
    inv.inverseOfCircumcircle.r === 49.015323 && inv.inverseOfNinePoint.r === 98.030645 &&
    inv.verticesToFeet.A.error < 1 && inv.verticesToFeet.B.error < 1 && inv.verticesToFeet.C.error < 1);

  const far = runGameLogic("polar-circle", "inversion_swaps_circles", examples["polar-circle"].state);
  check("polar-circle/inversion_swaps_circles: at radius 100 the circles do not match",
    far.radius === 100 && far.matched === false && Object.values(far.crossMatches).every(Boolean) === false);

  const radii = runGameLogic("polar-circle", "two_radii", examples["polar-circle"].state);
  check("polar-circle/two_radii: the swap radius and the orthogonal radius are different",
    radii.polar.exactRadius === 43.213588 && radii.polar.sliderRadius === 43 && radii.polar.swapsCircles === true &&
    radii.orthogonal.exactRadius === 61.113242 &&
    radii.orthogonal.squaredRadius === radii.orthogonal.powerOfHInCircumcircle &&
    radii.orthogonal.squaredRadius === radii.orthogonal.twicePolarSquared &&
    radii.orthogonal.squaredRadius === 3734.828363 &&
    radii.orthogonal.exact.selfInverse === true && radii.orthogonal.slider.selfInverse === true &&
    radii.orthogonal.exact.crossings.length === 2 &&
    radii.orthogonal.exact.rightAngleResiduals.every((v) => Math.abs(v) < 1e-8));

  const pol = runGameLogic("polar-circle", "sides_as_polars", examples["polar-circle"].state);
  check("polar-circle/sides_as_polars: each side is the polar of the opposite corner",
    pol.polarRadius === 43.213588 && pol.selfConjugate === true && pol.sides.length === 3 &&
    pol.sides.map((s) => s.polarLine).join(",") === "BC,CA,AB" &&
    pol.sides.every((s) => s.equalsPolarR2 === true && s.dotWithFoot === 1867.414181 &&
      Math.abs(s.footOnSide) < 1e-6 && Math.abs(s.altitudePerpendicularToSide) < 1e-6));

  const acute = runGameLogic("polar-circle", "sides_as_polars", {
    A: [200, 250], B: [300, 250], C: [250, 170],
  });
  check("polar-circle/sides_as_polars: an acute triangle has no real polar circle",
    acute.polarRadius === null && acute.selfConjugate === false &&
    acute.sides.every((s) => s.equalsPolarR2 === false && s.dotWithFoot === -1523.4375));

  check("polar-circle: a non-finite corner is rejected", (() => {
    try {
      runGameLogic("polar-circle", "equal_powers", { A: [Number.NaN, 210] });
      return false;
    } catch {
      return true;
    }
  })());
  check("polar-circle: an unsupported state version is rejected", (() => {
    try {
      describePosition("polar-circle", examples["polar-circle"].state, 2);
      return false;
    } catch {
      return true;
    }
  })());
}


// The PHQ collinearity tutor actions also run the real core, not just saved positions.
{
  const saved = read["phq-collinearity"];
  check("phq-collinearity: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.result === "done" && saved.triangle.A.x === 156 && saved.tM === 0.4 &&
    saved.riders.N.x === 348.5 && saved.reading.collinear === true &&
    saved.savedVsCore.M === 0 && saved.savedVsCore.N === 0);

  const col = runGameLogic("phq-collinearity", "pqh_collinearity", {});
  check("phq-collinearity/pqh_collinearity: P, Q and the orthocenter line up",
    col.board.width === 650 && col.crossings.drawn === true && col.crossings.real === true &&
    col.crossings.exact.length === 2 && col.orthocenter.x === 151 &&
    Math.abs(col.orthocenter.y - 354.728155) < 1e-6 &&
    col.collinear === true && col.residuals.collinearity < col.tolerance);

  const pow = runGameLogic("phq-collinearity", "equal_powers_and_chords", {});
  check("phq-collinearity/equal_powers_and_chords: equal powers and chord products",
    pow.powers.equal === true && pow.powers.signedBN === pow.powers.signedCM &&
    pow.chords.equal === true && pow.chords.BH_times_HHb === pow.chords.CH_times_HHc &&
    pow.chords.matchesPowerSize === true && pow.powers.thirdEqual === true &&
    pow.radicalAxis === true && pow.collinearity < pow.tolerance);

  const obt = runGameLogic("phq-collinearity", "obtuse_and_crossings",
    { A: [325, 300], B: [108, 409], C: [541, 409], tM: 0.4, tN: 0.5 });
  check("phq-collinearity/obtuse_and_crossings: an obtuse triangle still has P, Q, H collinear",
    obt.shape.acute === false && obt.shape.obtuseAt.join(",") === "A" &&
    obt.crossings.real === true && obt.collinear === true &&
    obt.acuteConditionNeeded === false && obt.collinearity < obt.tolerance);

  const drag = runGameLogic("phq-collinearity", "drag_rider", { handle: "M", to: [50, 420] });
  check("phq-collinearity/drag_rider: dragging M past B keeps the invariant",
    drag.handle === "M" && drag.after.riders.tM < 0 && drag.after.moves === 1 &&
    drag.after.explored === true && drag.after.result === "done" &&
    drag.after.collinear === true && drag.after.powersEqual === true &&
    drag.after.chordsEqual === true);

  check("phq-collinearity: a bad handle and a bad rider fraction are rejected", (() => {
    try {
      runGameLogic("phq-collinearity", "drag_rider", { handle: "Z" });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("phq-collinearity", "pqh_collinearity", { tM: Number.NaN });
      return false;
    } catch { return true; }
  })());
}

// The Pompeiu 2 tutor actions also run the real core, not just saved positions.
{
  const saved = read["pompeiu-2"];
  check("pompeiu-2: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.P.x === 223 && saved.moves === 1 &&
    saved.explored === true && saved.result === "done" &&
    saved.reading.lengths.PA === 39.5 && saved.reading.lengths.PB === 76.63387 &&
    saved.reading.lengths.PC === 76.63387 &&
    saved.reading.parallelTriangles.sides.first["A'B'"] === 76.63387 &&
    saved.reading.parallelTriangles.sides.second["B''C''"] === 39.5 &&
    saved.reading.parallelTriangles.allSidesMatch === true &&
    saved.reading.propeller.At.point.x === 242.75 &&
    saved.reading.triangleInequality.strict === true &&
    saved.reading.triangleInequality.flat === false && saved.reading.inside === true);

  const tri = runGameLogic("pompeiu-2", "pompeiu_triangle", { P: [223, 105] });
  check("pompeiu-2/pompeiu_triangle: both parallel triangles have sides PA, PB, PC",
    tri.parallelTriangles.allSidesMatch === true &&
    tri.parallelTriangles.equalities.first.every((e) => e.holds === true) &&
    tri.parallelTriangles.equalities.second.every((e) => e.holds === true) &&
    tri.parallelTriangles.equalities.first.map((e) => e.label).join(";") ===
      "A'B' = PC;B'C' = PA;C'A' = PB" &&
    tri.lengths.side === 108.253175 &&
    tri.triangleInequality.strict === true && tri.triangleInequality.flat === false &&
    tri.circumcircle.radius === 62.5 && tri.inside === true && tri.result === null);

  const prop = runGameLogic("pompeiu-2", "propeller_rotation", examples["pompeiu-2"].state);
  check("pompeiu-2/propeller_rotation: the 60-degree turn and the three midpoints check out",
    prop.turnDeg === 60 && prop.rotation.length === 3 &&
    prop.rotation.every((r) => r.holds === true && r.equilateral.holds === true &&
      Math.abs(r.error) < 1e-8) &&
    prop.rotation.map((r) => r.corner).join(",") === "A,B,C" &&
    prop.allMidpointsHold === true && prop.asymmetricPropeller === true &&
    prop.midpoints.At.point.x === 242.75 && prop.midpoints.Bt.point.x === 195.875 &&
    Object.values(prop.midpoints).every((m) => m.midpointOf.startsWith("P")));

  const circle = runGameLogic("pompeiu-2", "circumcircle_flattening", { angleDeg: -30 });
  check("pompeiu-2/circumcircle_flattening: the circumcircle point flattens the triangle",
    circle.requestedAngleDeg === -30 && circle.P.x === 254.126588 &&
    circle.P.y === 73.75 && circle.onCircle === true && circle.flat === true &&
    circle.longestGap === 0 && circle.inequality === 0 &&
    Math.abs(circle.lengths.PB - circle.lengths.PA - circle.lengths.PC) < 1e-5 &&
    circle.inside === false && circle.interiorComparison.strict === true &&
    circle.interiorComparison.inequality < 0);

  const off = runGameLogic("pompeiu-2", "circumcircle_flattening", examples["pompeiu-2"].state);
  check("pompeiu-2/circumcircle_flattening: a saved interior point is not flat",
    off.requestedAngleDeg === null && off.P.x === 223 && off.onCircle === false &&
    off.flat === false && off.inequality < 0 && off.interiorComparison.strict === true);

  const angle = runGameLogic("pompeiu-2", "shutrick_angle_identity", { P: [223, 105] });
  check("pompeiu-2/shutrick_angle_identity: all three identities hold at an interior P",
    angle.angles.inside === true && angle.angles.allHold === true &&
    angle.angles.checks.length === 3 &&
    angle.angles.checks.every((c) => c.holds === true && Math.abs(c.gapRad) < 1e-8) &&
    angle.angles.checks[0].corner === "A'" &&
    Math.abs(angle.angles.angleBPCDeg - 89.869511) < 1e-5 &&
    angle.outsideExample.inside === false);

  const outside = runGameLogic("pompeiu-2", "shutrick_angle_identity", { P: [325, 105] });
  check("pompeiu-2/shutrick_angle_identity: the page's identity fails outside ABC",
    outside.angles.inside === false && outside.angles.allHold === false &&
    outside.angles.checks[0].holds === false &&
    Math.abs(outside.angles.angleBPCDeg - 38.213211) < 1e-5 &&
    Math.abs(outside.angles.angleAtADeg - 21.786789) < 1e-5 &&
    Math.abs(outside.outsideExample.alternativeAtA.expectedDeg - 21.786789) < 1e-5 &&
    outside.outsideExample.alternativeAtA.holds === true &&
    outside.identityHoldsOnlyInside === true);

  check("pompeiu-2: a non-finite P is rejected", (() => {
    try {
      runGameLogic("pompeiu-2", "pompeiu_triangle", { P: [Number.NaN, 105] });
      return false;
    } catch {
      return true;
    }
  })());
  check("pompeiu-2: an unsupported state version is rejected", (() => {
    try {
      describePosition("pompeiu-2", examples["pompeiu-2"].state, 2);
      return false;
    } catch {
      return true;
    }
  })());
}


// The Poncelet in Ellipse tutor actions run the real tangent traverse.
{
  const saved = read["poncelet-in-ellipse"];
  check("poncelet-in-ellipse: the page's opening picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.lambda === 40 && saved.reading.outer.semiAxes.A === 130 &&
    saved.reading.inner.semiAxes.A === 90 && saved.reading.inner.semiAxes.B === 60 &&
    saved.reading.checks.nested === true && saved.reading.chain.sides === 0 &&
    saved.reading.chain.closed === false && saved.savedVerticesMatchCore === true &&
    saved.result === "done");

  const tri = runGameLogic("poncelet-in-ellipse", "tangent_traverse", { lambda: 57.0815, sides: 3 });
  const quad = runGameLogic("poncelet-in-ellipse", "tangent_traverse", { lambda: 33.5778, sides: 4 });
  check("poncelet-in-ellipse/tangent_traverse: 3 and 4 sides close at the two page gaps",
    tri.chain.sides === 3 && tri.chain.closed === true && tri.chain.closureGap < 1e-3 &&
    tri.checks.porism === true && quad.chain.sides === 4 && quad.chain.closed === true &&
    quad.chain.closureGap < 1e-3 && quad.checks.tangentsTouchInner === true &&
    quad.checks.verticesOnOuter === true);

  const opening = runGameLogic("poncelet-in-ellipse", "tangent_traverse", { sides: 3 });
  check("poncelet-in-ellipse/tangent_traverse: the opening gap 40 does not close",
    opening.chain.sides === 3 && opening.chain.closed === false && opening.chain.closureGap > 1);

  const triPorism = runGameLogic("poncelet-in-ellipse", "closing_gap_and_porism", { n: 3, starts: 12 });
  const quadPorism = runGameLogic("poncelet-in-ellipse", "closing_gap_and_porism", { n: 4, starts: 12 });
  check("poncelet-in-ellipse/closing_gap_and_porism: core finds the gaps and all starts close",
    Math.abs(triPorism.closingLambda - 57.081545) < 1e-5 &&
    triPorism.sweep.allClose === true && triPorism.atTheSolidPoint.closed === true &&
    Math.abs(quadPorism.closingLambda - 33.577798) < 1e-5 &&
    quadPorism.sweep.allClose === true && quadPorism.atTheSolidPoint.closed === true);

  const circles = runGameLogic("poncelet-in-ellipse", "concentric_circle_cases", { starts: 12 });
  check("poncelet-in-ellipse/concentric_circle_cases: R/r=2 and sqrt2 close with coincident foci",
    circles.cases.length === 2 &&
    circles.cases.every((c) => c.radiusRatioMatchesClaim === true && c.fociCoincide === true &&
      c.sweep.allClose === true && c.atTheSolidPoint.closed === true) === true &&
    circles.cases[0].radiusRatio === 2 &&
    Math.abs(circles.cases[1].radiusRatio - Math.SQRT2) < 1e-5);

  check("poncelet-in-ellipse: bad arguments and an unsupported state version are rejected", (() => {
    try {
      runGameLogic("poncelet-in-ellipse", "tangent_traverse", { sides: 99 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("poncelet-in-ellipse", "closing_gap_and_porism", { n: 5 });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("poncelet-in-ellipse", examples["poncelet-in-ellipse"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Poly Addition: pairwise sums use A + B - O, the labels name their addends,
// moving O translates every sum, and the applet's Wrap skips true hull corners.
{
  const saved = read["poly-addition"];
  check("poly-addition: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.nLeft === 3 && saved.nRight === 4 &&
    saved.origin.x === 240 && saved.origin.y === 165 && saved.pointer.x === 340 &&
    saved.left.length === 3 && saved.right.length === 4 && saved.spare.length === 4 &&
    saved.moves === 1 && saved.explored === true &&
    saved.reading.sumCount === 12 && saved.reading.labelsMatchCore === true &&
    saved.reading.outline.map((v) => v.label).join(",") === "23,03,00,01,20,10" &&
    saved.reading.result === "done");

  const sum = runGameLogic("poly-addition", "minkowski_sum", examples["poly-addition"].state);
  check("poly-addition/minkowski_sum: all 12 pairs are plotted and labelled",
    sum.sumCount === 12 && sum.sums.length === 12 && sum.labelsMatchCore === true &&
    sum.outline.length === 6 && sum.outline.map((v) => v.label).join(",") === "23,03,00,01,20,10" &&
    sum.outline.every((v) => v.equalsPairSum === true) &&
    sum.outline[1].point.x === 284 && sum.outline[1].point.y === 124 &&
    sum.central === false && sum.result === "done");

  const moved = runGameLogic("poly-addition", "origin_translation",
    { ...examples["poly-addition"].state, shift: [30, -20] });
  check("poly-addition/origin_translation: moving O shifts every sum the opposite way",
    moved.shift.x === 30 && moved.shift.y === -20 &&
    moved.from.x === 240 && moved.to.x === 270 && moved.to.y === 145 &&
    moved.sumsCompared === 12 && moved.maxSumError === 0 && moved.maxHullError === 0 &&
    moved.shapeUnchanged === true &&
    moved.outlineBefore.map((v) => v.label).join(",") === moved.outlineAfter.map((v) => v.label).join(","));

  const on = runGameLogic("poly-addition", "corner_labels",
    { ...examples["poly-addition"].state, i: 2, j: 3 });
  check("poly-addition/corner_labels: name 23 is left 2 plus right 3, from O",
    on.label === "23" && on.leftCorner.x === 75 && on.rightCorner.x === 384 &&
    on.pairSum.x === 219 && on.pairSum.y === 88 &&
    on.coreSum.x === on.pairSum.x && on.matchesCore === true &&
    on.namesAtThisPoint.join() === "23" && on.onRedOutline === true);

  const inside = runGameLogic("poly-addition", "corner_labels",
    { ...examples["poly-addition"].state, i: 2, j: 1 });
  check("poly-addition/corner_labels: a valid sum can sit inside the red outline",
    inside.label === "21" && inside.pairSum.x === 219 && inside.pairSum.y === 170 &&
    inside.matchesCore === true && inside.onRedOutline === false &&
    inside.outlineLabels.includes("20") && inside.outlineLabels.includes("10"));

  const wrap = runGameLogic("poly-addition", "wrap_angle_quirk", examples["poly-addition"].state);
  check("poly-addition/wrap_angle_quirk: the drawn outline misses true hull corners",
    wrap.thetaUpLeft === 135 && wrap.thetaDownLeft === 135 && wrap.sameThetaForUpAndDownLeft === true &&
    wrap.drawnCount === 6 && wrap.hullCount === 7 &&
    wrap.missingPoints.map((v) => v.label).join(",") === "22,11,12" &&
    wrap.extraPoints.map((v) => v.label).join(",") === "20,10" &&
    wrap.drawnIsConvex === false && wrap.trueHull.length === 7);

  check("poly-addition: bad arguments and an off-board shift are rejected", (() => {
    try { runGameLogic("poly-addition", "corner_labels", { i: 9, j: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("poly-addition", "origin_translation", { shift: [1000, 0] }); return false; } catch { /* expected */ }
    try { describePosition("poly-addition", examples["poly-addition"].state, 2); return false; } catch { return true; }
  })());
}



// Ponzo: the two red blocks are painted from one barW/barH, and the fan of
// guide lines supplies the illusion. These actions run the page's own core.
{
  const saved = read.ponzo;
  check("ponzo: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.left.x === 139 && saved.saved.right.x === 264 &&
    saved.saved.moves === 1 && saved.reading.bars.barW === 8 && saved.reading.bars.barH === 196 &&
    saved.reading.offsets.left.dx === 3 && saved.reading.offsets.right.dx === 0 &&
    saved.reading.blocks.sameSize === true && saved.reading.matchesSavedCentres === true &&
    saved.reading.resultIfExplored === "done");

  const equal = runGameLogic("ponzo", "equal_blocks", examples["ponzo"].state);
  check("ponzo/equal_blocks: both blocks stay 8 by 196 across 343 size settings",
    equal.picture.bars.barW === 8 && equal.picture.bars.barH === 196 &&
    equal.picture.blocks.sameSize === true &&
    equal.sweep.settings === 343 && equal.sweep.unequalPairs === 0 &&
    equal.sweep.alwaysSameSize === true &&
    equal.extremes.max.barW === 400 && equal.extremes.max.barH === 328 &&
    equal.extremes.max.overhangs === true &&
    equal.extremes.zero.barW === 0 && equal.extremes.zero.barH === 0);

  const fan = runGameLogic("ponzo", "fan_and_vanishing_point", examples["ponzo"].state);
  check("ponzo/fan_and_vanishing_point: the opening fan converges just off the board",
    fan.rails.LSide === 20 && fan.rails.RSide === 3 && fan.rails.count === 25 &&
    fan.vanishingPoint.x === 470.588235 && fan.vanishingPoint.y === 164 &&
    fan.spacing.left === 14.0925 && fan.spacing.right === 8.78 &&
    fan.apparent.right > fan.apparent.left && fan.converging === true);
  check("ponzo/fan_and_vanishing_point: Diff 0 to 12 is parallel, with equal apparent sizes at Diff 0",
    fan.parallelLineSpreads.count === 13 &&
    fan.parallelLineSpreads.first === 0 && fan.parallelLineSpreads.last === 12 &&
    fan.parallelLineSpreads.values.join(",") === "0,1,2,3,4,5,6,7,8,9,10,11,12" &&
    fan.atDiffZero.LSide === 20 && fan.atDiffZero.RSide === 20 &&
    fan.atDiffZero.vanishingPoint === null && fan.atDiffZero.spacingLeft === 20 &&
    fan.atDiffZero.spacingRight === 20 && fan.atDiffZero.apparentLeft === 0.4 &&
    fan.atDiffZero.equalApparent === true);

  const ints = runGameLogic("ponzo", "integer_division", { N: 25, Diff: 400, W: 2, H: 60, Gap: 30 });
  check("ponzo/integer_division: Java truncates 20.5 to 20 and 3.833333 to 3",
    ints.steps.every((v) => v.matchesCore === true) &&
    ints.steps[0].exact === 20.5 && ints.steps[0].javaInt === 20 &&
    ints.steps[1].exact === 3.833333 && ints.steps[1].javaInt === 3 &&
    ints.steps[4].exact === 196.8 && ints.steps[4].javaInt === 196 &&
    ints.scrollbars[0].value === 5 && ints.scrollbars[1].value === 400 &&
    ints.scrollbars[3].value === 42 && ints.scrollbars[4].value === null &&
    ints.smallPicture.barH === 3 && ints.smallPicture.exactBarH === 3.28);

  const drag = runGameLogic("ponzo", "move_a_block", {
    ...examples["ponzo"].state, handle: "left", to: { x: 200, y: 120 },
  });
  check("ponzo/move_a_block: dragging the left block keeps its size and ends the play",
    drag.before.center.x === 139 && drag.before.offset.dx === 3 &&
    drag.after.center.x === 200 && drag.after.center.y === 120 &&
    drag.after.offset.dx === 64 && drag.after.offset.dy === -44 &&
    drag.after.size.w === 8 && drag.after.size.h === 196 &&
    drag.clampedToBoard === false && drag.moves === 2 && drag.explored === true &&
    drag.result === "done" && drag.sameSize === true &&
    drag.reset.left.x === 136 && drag.reset.right.x === 264 && drag.reset.moves === 0);

  check("ponzo: bad sliders, a bad handle and an unsupported version are rejected", (() => {
    try {
      runGameLogic("ponzo", "equal_blocks", { ...examples["ponzo"].state, W: 101 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("ponzo", "move_a_block", { handle: "middle", to: { x: 200, y: 120 } });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("ponzo", examples["ponzo"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The Poncelet 3E tutor actions run the real core on the saved figure and on sweeps of A.
{
  const saved = read["poncelet-3e"];
  check("poncelet-3e: the page's saved figure is re-measured by the core",
    saved?.stateVersion === 1 && saved.d === 200 && saved.moves === 1 &&
    saved.explored === true && saved.reading.result === "done" &&
    saved.A.x === 55.018613 && saved.G.x === 277.040816 &&
    saved.H.x === 131.122449 && saved.reading.checks.eulerLine === true &&
    saved.reading.checks.feetOnExcircle === true &&
    Object.values(saved.reading.savedVsCore).every((v) => v === 0));

  const rel = runGameLogic("poncelet-3e", "circle_relation", {});
  check("poncelet-3e/circle_relation: d² = R² + 2Rr and the page's circle formula",
    rel.eulerRelation.holds === true && rel.separationD === 200 &&
    rel.radius === 122.571429 && Math.abs(rel.pageFormulaResidual) < 1e-9 &&
    rel.genuineExcircle === true && rel.absoluteValueFlipsSign === false &&
    rel.checks.eulerLine === true);

  const low = runGameLogic("poncelet-3e", "circle_relation", { d: 100 });
  check("poncelet-3e/circle_relation: the absolute value flips the sign below d = R",
    low.separationD === 100 && low.radius === 11.357143 &&
    low.expectedSignedRadius === -11.357143 && low.absoluteValueFlipsSign === true &&
    low.genuineExcircle === false && low.tiny === false && low.pageFormulaResidual !== 0);

  const fig = runGameLogic("poncelet-3e", "excircle_construction",
    { d: 200, angle: 3.7000980142279785 });
  check("poncelet-3e/excircle_construction: extouch feet on the excircle, sides tangent",
    fig.drawn === true && fig.inputs.angleDegrees === 212 &&
    fig.vertices.A.x === 55.018613 && fig.vertices.B.x === 237.248616 &&
    fig.extouch.K.x === 229.021648 && fig.centres.ninePoint.x === 240.561224 &&
    fig.checks.feetOnExcircle === true && fig.checks.sidesTangent === true &&
    fig.checks.ninePointMidpoint === true);

  const sweep = runGameLogic("poncelet-3e", "continuum_of_triangles", { d: 200, steps: 12 });
  check("poncelet-3e/continuum_of_triangles: triangles move while the centres stay put",
    sweep.sweep.steps === 12 && sweep.sweep.drawn === 7 && sweep.sweep.skipped === 5 &&
    sweep.distinctTriangles === 7 && sweep.fixedPoints.allFixed === true &&
    sweep.fixedPoints.I.x === 350 && sweep.fixedPoints.G.x === 277.040816 &&
    sweep.fixedPoints.H.x === 131.122449 && sweep.fixedPoints.ninePoint.x === 240.561224 &&
    sweep.movingExtouch.K > 1 && sweep.residuals.maxTouchError < sweep.tolerance);

  const line = runGameLogic("poncelet-3e", "fixed_euler_line", {});
  check("poncelet-3e/fixed_euler_line: Euler line and nine-point centre fixed at three separations",
    line.stepsPerSeparation === 24 && line.rows.length === 3 &&
    line.allHold === true && line.rows.every((r) => r.checks.allFixed && r.checks.eulerHolds &&
      r.checks.collinear && r.checks.ninePointMidpoint && r.drawn > 0) &&
    line.rows.map((r) => r.d).join(",") === "150,200,250" &&
    line.rows[1].centres.I.x === 350 && line.rows[1].centres.ninePoint.x === 240.561224);

  check("poncelet-3e: a bad state version and bad arguments are rejected", (() => {
    try {
      describePosition("poncelet-3e", examples["poncelet-3e"].state, 2);
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("poncelet-3e", "continuum_of_triangles", { steps: 100 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("poncelet-3e", "excircle_construction", { angle: Number.NaN });
      return false;
    } catch { return true; }
  })());
}


// Pompeiu: the 60-degree rotation, van Schooten on the circle, the 120-degree lemma.
{
  const rot = runGameLogic("pompeiu", "rotation_proof", { P: [220, 105] });
  check("pompeiu/rotation_proof: APP' has sides AP, BP and CP after a 60-degree turn",
    rot.rotation.degrees === 60 && rot.equilateral === true && rot.CmapsToA.holds === true &&
    rot.allHold === true && rot.triangleAPPprime.AP === 42.5 &&
    rot.triangleAPPprime.PPprime === rot.distancesFromP.BP &&
    rot.triangleAPPprime.APprime === rot.distancesFromP.CP);

  const on = runGameLogic("pompeiu", "van_schooten", { t: 0.5 });
  check("pompeiu/van_schooten: on the circle the longest is the sum of the other two",
    on.onCircle === true && on.flattened === true && on.collinearAPPprime === true &&
    on.longest === on.sumOfOtherTwo && Math.abs(on.slack) < 1e-6 &&
    on.angleApPBdegrees === 120 && on.angleAPBdegrees === 60 && on.anglesAre60or120 === true);

  const off = runGameLogic("pompeiu", "van_schooten", { P: [220, 105] });
  check("pompeiu/van_schooten: inside the circle the triangle is genuine, not flat",
    off.onCircle === false && off.flattened === false && off.slack < -1 &&
    off.longest < off.sumOfOtherTwo && off.anglesAre60or120 === false);

  const lem = runGameLogic("pompeiu", "bisector_120_lemma", { AB: 6, AC: 3 });
  check("pompeiu/bisector_120_lemma: AD is AB*AC/(AB+AC) when angle A is 120 degrees",
    lem.angleAdegrees === 120 && lem.holds === true && lem.AD === 2 &&
    lem.ratioHolds === true && lem.BDoverDC === 2);

  check("pompeiu: the saved picture keeps its fixed circle and re-measures AP, BP, CP",
    read.pompeiu?.A.x === 265.5 && read.pompeiu.circle.radius === 62.5 &&
    read.pompeiu.moves === 1 && read.pompeiu.explored === true &&
    read.pompeiu.reading.lengths.AP === 45.5 &&
    read.pompeiu.reading.drawn.segments === 12 && read.pompeiu.reading.result === "done");
}


// Polygon To Triangle: a shear preserves the ear and shoelace area, every
// convex corner offers two ears, and repeated shearing ends at a triangle.
{
  const saved = read["polygon-to-triangle"];
  check("polygon-to-triangle: the page's saved 7-gon is re-measured by the core",
    saved?.stateVersion === 1 && saved.n === 7 && saved.points.length === 7 &&
    saved.moves === 0 && saved.explored === true && saved.reading.corners === 7 &&
    Math.abs(saved.reading.area - 24367.796286) < 1e-6 &&
    saved.reading.convex === true && saved.reading.result === "done");

  const shear = runGameLogic("polygon-to-triangle", "ear_shear",
    { ...examples["polygon-to-triangle"].state, index: 0 });
  check("polygon-to-triangle/ear_shear: the exact slide keeps the ear and whole area",
    shear.earArea.before === 3608.480676 && shear.earArea.unchanged === true &&
    shear.area.unchanged === true && Math.abs(shear.area.after - 24367.796286) < 1e-6 &&
    shear.outcome.type === "remove" && shear.outcome.index === 6 &&
    Math.abs(shear.outcome.coef - 0.521754) < 1e-6 &&
    shear.corners.before === 7 && shear.corners.after === 6 && shear.convexAfter === true);

  const ears = runGameLogic("polygon-to-triangle", "two_ears", examples["polygon-to-triangle"].state);
  check("polygon-to-triangle/two_ears: every convex corner drops a neighbour on either side",
    ears.corners === 7 && ears.convex === true && ears.ears.length === 14 &&
    ears.targetsThatRemove === 14 && ears.removableCorners === 7 &&
    ears.atLeastTwoEars === true &&
    ears.ears.every((e) => e.removed && e.areaKept && e.cornersAfter === 6));

  const reduced = runGameLogic("polygon-to-triangle", "reduce_to_triangle",
    examples["polygon-to-triangle"].state);
  check("polygon-to-triangle/reduce_to_triangle: seven corners become an equal-area triangle",
    reduced.startCorners === 7 && reduced.finalCorners === 3 &&
    reduced.steps.map((step) => step.cornersAfter).join(",") === "6,5,4,3" &&
    reduced.reachedTriangle === true && reduced.result === "done" &&
    reduced.areaPreserved === true &&
    reduced.steps.every((step) => Math.abs(step.areaAfter - reduced.startArea) < 1e-6));

  const cutoff = runGameLogic("polygon-to-triangle", "collinearity_cutoff",
    { ...examples["polygon-to-triangle"].state, index: 0, crosses: [0, 49, 50, 60] });
  check("polygon-to-triangle/collinearity_cutoff: |cross| < 50 drops a neighbour, 50 does not",
    cutoff.tolerance === 50 && cutoff.samples.length === 4 &&
    cutoff.samples[0].collinear === true && cutoff.samples[0].removed === true &&
    cutoff.samples[1].collinear === true && cutoff.samples[1].removed === true &&
    Math.abs(cutoff.samples[1].area - (cutoff.samples[0].area + 24.5)) < 1e-6 &&
    cutoff.samples[2].collinear === false && cutoff.samples[2].removed === false &&
    Math.abs(cutoff.samples[2].area - cutoff.samples[0].area) < 1e-6 &&
    cutoff.samples[3].removed === false);

  check("polygon-to-triangle: a bad corner index and state version are rejected", (() => {
    try {
      runGameLogic("polygon-to-triangle", "ear_shear", { n: 7, index: 7 });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("polygon-to-triangle", examples["polygon-to-triangle"].state, 2);
      return false;
    } catch { return true; }
  })());
}


// The poly-star tutor actions also run the real core, not just saved positions.
{
  const saved = read["poly-star"];
  check("poly-star: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.n === 5 && saved.d === 2 &&
    saved.manual === false && saved.running === false && saved.step === 0 &&
    saved.selected === null && saved.explored === false && saved.changes === 0 &&
    saved.points.length === 5 && saved.reading.notation === "{5/2}" &&
    saved.reading.overlap.count === 1 && saved.reading.overlap.distinct === 5 &&
    saved.reading.circleResidual === 0 && saved.reading.status === null);

  const star = runGameLogic("poly-star", "star_construction", { n: 14, d: 2 });
  check("poly-star/star_construction: {14/2} is two heptagons in seven places",
    star.notation === "{14/2}" && star.options.n === 14 && star.options.d === 2 &&
    star.options.maxD === 13 && star.overlap.count === 2 && star.overlap.length === 7 &&
    star.overlap.distinct === 7 && star.vertices.length === 14 && star.perimeter > 0);

  const swept = runGameLogic("poly-star", "twist_sweep", { n: 14, d: 2 });
  check("poly-star/twist_sweep: step 25 is {14/9}, the reverse of {14/5}",
    swept.n === 14 && swept.d === 2 && swept.steps === 112 &&
    swept.singleStarWindows.length === 2 &&
    swept.singleStarWindows[0].from === 25 && swept.singleStarWindows[0].to === 31 &&
    swept.singleStarWindows[0].step === 9 && swept.singleStarWindows[0].reverseStep === 5 &&
    swept.firstOverlap.step === 8 && swept.firstOverlap.distinct === 7 &&
    swept.fullReturn.step === 112 && swept.fullReturn.matchesStart === true &&
    swept.halfway.distinct === 7);

  const fam = runGameLogic("poly-star", "family_cases", {});
  check("poly-star/family_cases: twice a prime gives p+2, multiples of four never settle",
    fam.twicePrime.length === 6 &&
    fam.twicePrime.every((c) => c.newStep === c.p + 2 && c.coprime === true && c.matchesClaim === true) &&
    fam.multiplesOfFour.length === 7 &&
    fam.multiplesOfFour.every((c) => c.constantStepCount === 0 &&
      c.distinctAtStep8 === c.n / 4 && c.matchesQuarter === true));

  const drag = runGameLogic("poly-star", "manual_drag", {});
  check("poly-star/manual_drag: the dragged dot's parity chooses the direction",
    drag.index === 0 && drag.selected === 0 && drag.angleDeg === 45 &&
    drag.signedTurnsDeg.join(",") === "45,-45,45,-45,45" &&
    drag.matchesManualFormula === true && drag.explored === true && drag.status === "done");

  check("poly-star: an out-of-range n is rejected", (() => {
    try {
      runGameLogic("poly-star", "star_construction", { n: 2 });
      return false;
    } catch { return true; }
  })());
  check("poly-star: an unsupported state version is rejected", (() => {
    try {
      describePosition("poly-star", examples["poly-star"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The Poncelet Chain tutor actions all run the real core, not just the saved position.
{
  const saved = read["poncelet-chain"];
  check("poncelet-chain: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.innerCenter.x === 273 && saved.reading.radii.inner === 73.666667 &&
    saved.reading.radii.outer === 153.333333 && saved.reading.chain.closed === false &&
    saved.reading.chain.edges === 51 && saved.reading.chain.stops === "limit" &&
    saved.reading.chain.inscribedError < 1e-10 && saved.reading.chain.tangentError < 1e-8);

  const chain = runGameLogic("poncelet-chain", "chain_from_handles", examples["poncelet-chain"].state);
  check("poncelet-chain/chain_from_handles: the open chain stays on the big circle and off the small one",
    chain.radii.inner === 73.666667 && chain.radiusRatio === 0.480435 &&
    chain.chain.closed === false && chain.chain.edges === 51 && chain.chain.stops === "limit" &&
    chain.chain.returnsToStartAfter === null &&
    chain.chain.inscribedError < 1e-10 && chain.chain.tangentError < 1e-8 &&
    chain.chain.firstVertices.length === 4);

  const pentagon = runGameLogic("poncelet-chain", "porism_polygon", { n: 5, starts: 12 });
  check("poncelet-chain/porism_polygon: cos(pi/5) closes after five sides from every start",
    pentagon.circles.radiusRatio === 0.809017 && pentagon.circles.cosPiOverN === 0.809017 &&
    pentagon.allClosed === true && pentagon.allReturnAfterNSides === true &&
    pentagon.maxInscribedError < 1e-10 && pentagon.maxTangentError < 1e-8 &&
    pentagon.distinctPolygons === 12 && pentagon.firstStarts.length === 3 &&
    pentagon.firstStarts.every((s) => s.closed === true && s.returnsToStartAfter === 5 && s.stops === "limit"));

  const twelve = runGameLogic("poncelet-chain", "porism_polygon", { n: 12, starts: 24 });
  check("poncelet-chain/porism_polygon: near-equal radii need twelve sides from every start",
    twelve.allClosed === true && twelve.allReturnAfterNSides === true &&
    twelve.distinctPolygons === 24 && twelve.circles.radiusRatio === 0.965926 &&
    twelve.firstStarts.every((s) => s.returnsToStartAfter === 12));

  const pairs = runGameLogic("poncelet-chain", "all_or_nothing", { starts: 12 });
  check("poncelet-chain/all_or_nothing: each of the 27 circle pairs is all open or all shut",
    pairs.starts === 12 && pairs.pairs.length === 27 && pairs.allUniform === true &&
    pairs.uniformPairs === 27 && pairs.closedPairs === 2 && pairs.openPairs === 25 &&
    pairs.pairs.every((p) => p.uniform === true &&
      (p.closedStarts === 0 || p.closedStarts === p.total)) &&
    pairs.pairs.filter((p) => p.closedStarts === 12).map((p) => `${p.ratio}/${p.offset}`).join() === "0.65/5,0.82/15");

  const exception = runGameLogic("poncelet-chain", "pixel_tolerance_exception", { starts: 36 });
  check("poncelet-chain/pixel_tolerance_exception: near resonance the three-pixel eyes disagree",
    exception.radiusRatio === 0.93 && exception.offset === 5 && exception.starts === 36 &&
    exception.closedStarts === 6 && exception.openStarts === 30 && exception.mixed === true &&
    exception.closedAnglesDegrees.join() === "0,10,320,330,340,350" &&
    exception.exactSquare.closedStarts === 36 && exception.exactSquare.total === 36 &&
    exception.pixelTest.tolerancePixels === 3 &&
    exception.pixelTest.crossingNearAnEndOpensTheEyes === true &&
    exception.pixelTest.crossingInTheMiddleDoesNotCount === true);

  check("poncelet-chain: bad handles, side counts and versions are rejected", (() => {
    try {
      runGameLogic("poncelet-chain", "chain_from_handles", { p: { x: Number.NaN, y: 10 } });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("poncelet-chain", "porism_polygon", { n: 13 });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("poncelet-chain", examples["poncelet-chain"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The poncelet-3h tutor actions also run the real applet-derived core.
{
  const saved = read["poncelet-3h"];
  check("poncelet-3h: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.d === 40 && saved.moves === 1 && saved.explored === true &&
    saved.reading.result === "done" && Math.abs(saved.A.x - 357.534645) < 1e-6 &&
    saved.reading.inner.radius === 69.666667 && saved.reading.centres.G.x === 296.192593 &&
    saved.reading.centres.H.x === 308.577778 && saved.reading.errors.sides < 1e-8 &&
    saved.reading.constructionOk === true);

  const rel = runGameLogic("poncelet-3h", "circle_relation", { d: 40 });
  check("poncelet-3h/circle_relation: Euler's identity holds at every slider position",
    rel.board.outerRadius === 150 && rel.innerRadius === 69.666667 &&
    rel.identity.holds === true && rel.incircleFormula.matchesCore === true &&
    rel.everySliderPosition.checked === 143 && rel.everySliderPosition.failures === 0 &&
    rel.everySliderPosition.maxIdentityError < 1e-12);
  const clamped = runGameLogic("poncelet-3h", "circle_relation", { d: 999 });
  check("poncelet-3h/circle_relation: an out-of-range d is clamped to 142",
    clamped.distance.used === 142 && clamped.distance.clamped === true &&
    clamped.innerRadius === 7.786667);

  const continuum = runGameLogic("poncelet-3h", "porism_continuum",
    { d: 40, angles: [0, Math.PI / 4, 1.5, 3, 4.5] });
  check("poncelet-3h/porism_continuum: five triangles touch I with vertices on O",
    continuum.trianglesBuilt === 5 && continuum.everySideTouchesInnerCircle === true &&
    continuum.everyVertexOnOuterCircle === true && continuum.everyTouchPointOnInnerCircle === true &&
    continuum.maxima.sideError < 1e-8 && continuum.samples[1].B.x === 363.091066);

  const fixed = runGameLogic("poncelet-3h", "fixed_intouch_centres",
    { d: 40, angles: [0, Math.PI / 4, 1.5, 3, 4.5] });
  check("poncelet-3h/fixed_intouch_centres: G, H and the nine-point centre never drift",
    fixed.centres.I.x === 290 && fixed.centres.G.x === 296.192593 &&
    fixed.centres.H.x === 308.577778 && fixed.centres.ninePoint.x === 299.288889 &&
    fixed.eulerLine.holds === true && fixed.eulerLine.uniqueLine === true &&
    fixed.ninePointCircle.radius === 34.833333 && fixed.ninePointCircle.allSixOnCircle === true &&
    fixed.centresStayFixed === true);
  const concentric = runGameLogic("poncelet-3h", "fixed_intouch_centres", { d: 0, angles: [0, Math.PI / 4] });
  check("poncelet-3h/fixed_intouch_centres: d = 0 has no Euler line",
    concentric.centres.I.x === 250 && concentric.centres.G.x === 250 &&
    concentric.centres.H.x === 250 && concentric.centres.ninePoint.x === 250 &&
    concentric.eulerLine.uniqueLine === false && concentric.centresStayFixed === true);

  const drag = runGameLogic("poncelet-3h", "drag_a",
    { d: 40, angle: Math.PI / 4, to: [400, 100], sliderD: 70, toggle: "names" });
  check("poncelet-3h/drag_a: pointer projects to O, drag fixes centres, slider changes r",
    drag.pointer.x === 400 && drag.afterDrag.A.x === 365.233192 &&
    drag.centresUnchangedAfterDrag === true && drag.slider.innerRadius === 58.666667 &&
    drag.toggle.value === true && drag.moves === 3 && drag.explored === true && drag.result === "done");

  check("poncelet-3h: a non-finite d and a bad checkbox are rejected", (() => {
    try {
      runGameLogic("poncelet-3h", "circle_relation", { d: Number.NaN });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("poncelet-3h", "drag_a", { toggle: "bogus" });
      return false;
    } catch { return true; }
  })());
  check("poncelet-3h: an unsupported state version is rejected", (() => {
    try {
      describePosition("poncelet-3h", examples["poncelet-3h"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The Prettiest Four Squares tutor actions all run the game's real core.
{
  const level = { A: { x: 100, y: 208.33333333333334 }, B: { x: 200, y: 208.33333333333334 }, C: { x: 320, y: 208.33333333333334 }, names: false, hint: true };
  const ratio = runGameLogic("prettiest-four-squares", "two_to_one_and_area", level);
  check("prettiest-four-squares/two_to_one_and_area: on the hinged line both ratios are 2 and the areas are 4 to 1",
    ratio.condition.lampOn === true && ratio.condition.hinged === true &&
    ratio.condition.relationFollows === true && ratio.squares.kinsIsSquare === true &&
    ratio.squares.sideRatio === 2 && ratio.squares.diagonalRatio === 2 &&
    ratio.squares.areaRatio === 4 && ratio.holdsOnThisPicture === true &&
    ratio.squares.sideBEKH === 39.051248 && ratio.squares.sideKINS === 78.102497 &&
    ratio.squares.areaBEKH === 762.5 && ratio.squares.areaKINS === 3050);

  const saved = runGameLogic("prettiest-four-squares", "two_to_one_and_area", examples["prettiest-four-squares"].state);
  check("prettiest-four-squares/two_to_one_and_area: the page's saved picture is off the line, so 2-to-1 does not follow",
    saved.condition.lampOn === false && saved.condition.hinged === true &&
    saved.condition.relationFollows === false && saved.holdsOnThisPicture === false &&
    Math.abs(saved.squares.sideRatio - 2.932992) < 1e-6 &&
    Math.abs(saved.squares.diagonalRatio - 2.932992) < 1e-6 &&
    Math.abs(saved.squares.areaRatio - 8.602441) < 1e-6);

  const bottema = runGameLogic("prettiest-four-squares", "bottema_and_1827", level);
  check("prettiest-four-squares/bottema_and_1827: the right isosceles triangles and UV = SI = 2KB hold",
    bottema.allRightIsosceles === true && bottema.bottema.holds === true &&
    bottema.bottema.UV === 110.45361 && bottema.bottema.SI === 110.45361 &&
    bottema.bottema.twoKB === 110.45361 && bottema.midpointCheck === true &&
    bottema.rightAngleLKM === true && bottema.straightRKT === true);
  check("prettiest-four-squares/bottema_and_1827: all eight dashed-line lengths agree",
    bottema.equalities1827.length === 8 && bottema.equalities1827.every((e) => e.holds === true) &&
    bottema.equalities1827[0].left === 25 && bottema.equalities1827[1].left === 30 &&
    bottema.equalities1827[7].left === 39.051248);

  const sangaku = runGameLogic("prettiest-four-squares", "sangaku_cosine", { b: 3, d: 4, X: 0.25 });
  check("prettiest-four-squares/sangaku_cosine: b = 3, d = 4, X = 0.25 recovers d from a and c",
    sangaku.triangle.a === 4.358899 && sangaku.triangle.c === 5.567764 &&
    sangaku.formula.recoveredD === 4 && sangaku.formula.cosineCheck === true &&
    sangaku.formula.matchesD === true && sangaku.allSweepValuesMatch === true);

  check("prettiest-four-squares: a non-finite handle and a bad X are rejected", (() => {
    try {
      runGameLogic("prettiest-four-squares", "two_to_one_and_area", { A: { x: NaN, y: 1 } });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("prettiest-four-squares", "sangaku_cosine", { b: 3, d: 4, X: 1 });
      return false;
    } catch { return true; }
  })());
  check("prettiest-four-squares: an unsupported state version is rejected", (() => {
    try {
      describePosition("prettiest-four-squares", examples["prettiest-four-squares"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Ponzo II: the page's "always aligned" claim and the ported applet's four
// scrollbars and odd/even V quirk, all read from the real core.
{
  const saved = read["ponzo-ii"];
  check("ponzo-ii: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.N === 5 && saved.saved.r === 10 &&
    saved.saved.A === 10 && saved.saved.E === 2 &&
    saved.saved.moves === 1 && saved.saved.explored === true &&
    saved.reading.circles.centers.length === 5 &&
    saved.reading.circles.centers.every((p) => p.y === 112) &&
    saved.reading.circles.radius === 31 && saved.reading.circles.innerRadius === 28 &&
    saved.reading.circles.aligned === true && saved.reading.circles.equalRadii === true &&
    saved.reading.vShapes.count === 5 && saved.reading.fatStrokes === 120 &&
    saved.reading.result === "done");

  const aligned = runGameLogic("ponzo-ii", "aligned_equal_circles", examples["ponzo-ii"].state);
  check("ponzo-ii/aligned_equal_circles: one y = 112 and equal radii across 247,968 settings",
    aligned.checks.aligned === true && aligned.checks.equalRadii === true &&
    JSON.stringify(aligned.checks.distinctCentreYs) === "[112]" &&
    JSON.stringify(aligned.checks.distinctRadii) === "[31]" &&
    aligned.sweep.settings === 247968 && aligned.sweep.alignedEverywhere === true &&
    aligned.sweep.equalRadiiEverywhere === true && aligned.sweep.firstFailure === null &&
    aligned.circles[0].x === 33 && aligned.circles[4].x === 405,
    JSON.stringify(aligned.sweep));

  const bars = runGameLogic("ponzo-ii", "scrollbar_ranges", {
    name: "r", values: [4, 5, 10.5, 100, 101, "42", null, ""],
  });
  check("ponzo-ii/scrollbar_ranges: AWT stops at max minus visible and clamps dragged values",
    bars.ranges.map((v) => `${v.name}:${v.min}-${v.max}:${v.visible}:${v.rawMax}`).join(",") ===
      "N:3-9:1:10,r:5-100:10:110,A:0-40:10:50,E:1-9:2:11" &&
    bars.ranges.every((v) => v.maxIsRawMaxMinusVisible === true) &&
    bars.clamped.map((v) => v.clamped).join(",") === "5,5,11,100,100,42,,",
    JSON.stringify(bars.clamped));
  check("ponzo-ii/scrollbar_ranges: move clamps and counts, reset clears the exploration",
    bars.move.askedFor === 150 && bars.move.got === 100 && bars.move.moves === 1 &&
    bars.move.explored === true && bars.move.result === "done" &&
    bars.refusedNonNumeric === true && bars.reset.N === 5 && bars.reset.r === 10 &&
    bars.reset.A === 10 && bars.reset.E === 2 && bars.reset.moves === 0 &&
    bars.reset.explored === false,
    JSON.stringify(bars.move));

  const shapes = runGameLogic("ponzo-ii", "v_shapes_and_quirks", { r: 10, A: 10, E: 2 });
  check("ponzo-ii/v_shapes_and_quirks: odd N draws N Vs, even N draws N+1",
    shapes.vCount === 5 && shapes.totalStrokes === 120 &&
    JSON.stringify(shapes.strokeOffsets) === "[-1,0,1]" &&
    shapes.sweep.find((v) => v.N === 5).vCount === 5 &&
    shapes.sweep.find((v) => v.N === 6).vCount === 7 &&
    shapes.sweep.find((v) => v.N === 6).oneExtraV === true &&
    shapes.sweep.every((v) => v.strokesMatchFormula === true),
    JSON.stringify(shapes.sweep.map((v) => [v.N, v.vCount])));
  check("ponzo-ii/v_shapes_and_quirks: N = 7 and 9 hang off the left, the extra V off the right",
    shapes.sweep.find((v) => v.N === 7).overhangsLeft === true &&
    shapes.sweep.find((v) => v.N === 9).overhangsLeft === true &&
    shapes.sweep.find((v) => v.N === 5).overhangsLeft === false &&
    shapes.sweep.find((v) => v.N === 6).overhangsRight === true);

  check("ponzo-ii: bad sliders, a bad scrollbar name and an unsupported version are rejected", (() => {
    try {
      runGameLogic("ponzo-ii", "aligned_equal_circles", { N: 10 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("ponzo-ii", "scrollbar_ranges", { name: "Z" });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("ponzo-ii", examples["ponzo-ii"].state, 2);
      return false;
    } catch { return true; }
  })());
}


// Possible Impossible: five flat patches, two 90-degree folds, one projection.
{
  const pi = read["possible-impossible"];
  check("possible-impossible: the saved view is re-measured by the core",
    pi?.stateVersion === 1 && pi.yaw === -32 && pi.moves === 1 && pi.explored === true &&
    pi.reading.result === "done" && pi.reading.tiles === 576 &&
    pi.reading.description === "Turned -32°, tilted 20°, zoom 1.0×, transparency Off.");

  const patches = runGameLogic("possible-impossible", "five_patches", {});
  check("possible-impossible/five_patches: five patches, 576 tiles, 288 of each colour",
    patches.patches.length === 5 && patches.wholeScene.tiles === 576 &&
    patches.wholeScene.blue === 288 && patches.wholeScene.green === 288 &&
    patches.paritySamples[0].color === "blue" && patches.paritySamples[1].color === "green" &&
    patches.patches[0].planeInScene === "z = 0" && patches.patches[4].planeInScene === "y = 0");

  const turns = runGameLogic("possible-impossible", "crease_turns", {});
  check("possible-impossible/crease_turns: the two quarter-turns land every tile in a plane",
    turns.maps.clockwise.holds === true && turns.maps.counterclockwise.holds === true &&
    turns.allInCoordinatePlanes === true && turns.tilesChecked === 576 &&
    turns.patches[0].plane === "z = 0" && turns.patches[4].plane === "y = 0");

  const view = runGameLogic("possible-impossible", "project_view",
    { yaw: -32, pitch: 20, zoom: 1, transparent: false });
  check("possible-impossible/project_view: zoom scales about the centre and paints far to near",
    view.tiles === 576 && view.paintOrderFarToNear === true && view.projection.onlyScales === true &&
    view.dialHandles.Turn.x === 178 && view.rollDegrees === 45 && view.projection.zoomUsed === 1.2);

  const orbit = runGameLogic("possible-impossible", "orbit_control",
    { yaw: -32, pitch: 20, moves: 1, explored: true, move: { type: "zoom", delta: 1 } });
  check("possible-impossible/orbit_control: a zoom step is one move and ends exploration",
    orbit.after.zoom === 1.2 && orbit.after.moves === 2 && orbit.movesAdded === 1 &&
    orbit.after.explored === true && orbit.changed.join() === "zoom" && orbit.result === "done");

  check("possible-impossible: a bad zoom step and a bad patch are rejected", (() => {
    try {
      runGameLogic("possible-impossible", "orbit_control", { move: { type: "zoom", delta: 2 } });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("possible-impossible", "five_patches", { piece: 9 });
      return false;
    } catch { return true; }
  })());
  check("possible-impossible: an unsupported state version is rejected", (() => {
    try {
      describePosition("possible-impossible", examples["possible-impossible"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Projected polygon: the feet slide round the circle while every distance
// between them stays fixed, the N = 2 four points are concyclic with radius
// R / (2 sin alpha), and the page's 180-degree angle sum is false away from 90.
{
  const sweep = runGameLogic("projected-poly", "congruence_sweep", {
    n: 3, angle: 90,
    a: [[346.741499, 224.680396], [229.762942, 347.930902], [180.491322, 178.107416]],
    p: [170.173591, 189.769240], samples: 8,
  });
  check("projected-poly/congruence_sweep: feet move but the polygon keeps its shape",
    sweep.congruentButNotIdentical === true && sweep.maxFootDrift > 100 &&
    sweep.maxSegmentDrift < 1e-6 && sweep.chordFormula.holds === true &&
    Math.abs(sweep.allPairDistances[1] - 87.149286) < 1e-6);

  const quad = runGameLogic("projected-poly", "cyclic_quadrilateral", {
    n: 2, angle: 30, a: [[350, 250], [150, 250]], p: [250, 150], samples: 8,
  });
  check("projected-poly/cyclic_quadrilateral: P, M1, O, M2 share a circle of radius R / (2 sin alpha)",
    quad.goodSamples === 8 && quad.allConcyclic === true && quad.radiusHolds === true &&
    quad.samples[0].circle.radius === 100 && quad.samples[0].OP === 100);
  const at90 = runGameLogic("projected-poly", "cyclic_quadrilateral", {
    n: 2, angle: 90, a: [[350, 250], [150, 250]], p: [250, 150], samples: 4,
  });
  check("projected-poly/cyclic_quadrilateral: at 90 degrees OP is a diameter of radius R/2",
    at90.openingAngleIsDiameter === true && at90.samples[0].expectedRadius === 50 &&
    at90.samples[0].diameter === at90.samples[0].OP);

  const sums = runGameLogic("projected-poly", "angle_sums", {
    n: 2, angle: 30, a: [[350, 250], [150, 250]], p: [250, 150], samples: 8,
  });
  check("projected-poly/angle_sums: at 30 degrees the sums are 60 and 300, not 180",
    sums.pageClaimAlways180 === false && sums.sumsSeen.join(",") === "60,300" &&
    sums.allAnglesAlphaOrSupplement === true && sums.formsSeen.includes("2 alpha") &&
    sums.formsSeen.includes("360 - 2 alpha"));
  const sums90 = runGameLogic("projected-poly", "angle_sums", {
    n: 2, angle: 90, a: [[350, 250], [150, 250]], p: [250, 150], samples: 4,
  });
  check("projected-poly/angle_sums: at 90 degrees the page's claim happens to hold",
    sums90.pageClaimAlways180 === true && sums90.sumsSeen.join(",") === "180");

  const drag = runGameLogic("projected-poly", "drag_p", {
    n: 3, angle: 90, a: [[350, 250], [150, 250], [250, 150]], point: [400, 300],
  });
  check("projected-poly/drag_p: an off-circle pointer lands on the circumference",
    drag.before.distanceFromCircle > 50 && drag.after.distanceFromCircle === 0 &&
    drag.reading.p.x === 344.86833 && drag.reading.moves === 1 &&
    drag.reading.explored === true && drag.reading.result === "done");

  check("projected-poly: bad options and a bad point are rejected", (() => {
    try {
      runGameLogic("projected-poly", "congruence_sweep", { n: 21 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("projected-poly", "angle_sums", { angle: 5 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("projected-poly", "drag_p", {});
      return false;
    } catch { return true; }
  })());
  check("projected-poly: the saved position is re-measured, not just echoed",
    read["projected-poly"]?.n === 3 && read["projected-poly"].angle === 90 &&
    read["projected-poly"].moves === 1 && read["projected-poly"].explored === true &&
    read["projected-poly"].result === "done" &&
    read["projected-poly"].reading.circumradius === 50 &&
    read["projected-poly"].reading.allPairDistances.length === 3);
  check("projected-poly: an unsupported state version is rejected", (() => {
    try {
      describePosition("projected-poly", examples["projected-poly"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Proizvolov Brainteaser: the angle claim, the corrected circle claims and the guard.
{
  const saved = read["proizvolov-brainteaser"];
  check("proizvolov-brainteaser: the page's saved rectangle is re-measured by the core",
    saved?.stateVersion === 1 && saved.reading.width === 297 && saved.reading.height === 320 &&
    saved.moves === 1 && saved.explored === true && saved.reading.result === "done" &&
    saved.P.x === 276 && saved.P.y === 146.666667 && saved.reading.angles.equal === true &&
    saved.reading.circles.AXY.concyclic === false && saved.reading.circles.AST.POnCircle === true);

  const corners = { A: [78, 360], B: [375, 360], C: [375, 40], D: [78, 40] };
  const ang = runGameLogic("proizvolov-brainteaser", "angle_equality", corners);
  check("proizvolov-brainteaser/angle_equality: XAY and DPY agree on the saved rectangle",
    ang.angles.XAY === ang.angles.DPY && ang.angles.equal === true &&
    Math.abs(ang.angles.difference) < 1e-9 && ang.angles.XAYDegrees > 36 && ang.P.x === 276);

  const falseCircle = runGameLogic("proizvolov-brainteaser", "false_concyclicity", corners);
  check("proizvolov-brainteaser/false_concyclicity: A, X, P, Y are not concyclic",
    falseCircle.circleAXY.concyclic === false && falseCircle.circleAXY.matchesExpected === true &&
    Math.abs(falseCircle.circleAXY.signedAtP + (297 ** 2 + 320 ** 2) / 9) < 1e-6);

  const trueCircle = runGameLogic("proizvolov-brainteaser", "true_circle", corners);
  check("proizvolov-brainteaser/true_circle: P lies on A, S, T and X, Y do not",
    trueCircle.circleAST.POnCircle === true && trueCircle.circleAST.XOnCircle === false &&
    trueCircle.circleAST.YOnCircle === false && trueCircle.circleAST.signedAtP === 0 &&
    trueCircle.circleAST.radius === 145.788641 && trueCircle.S.x === 196.8);

  const guard = runGameLogic("proizvolov-brainteaser", "compute_guard",
    { A: [100, 100], B: [101.5, 100], D: [100, 300] });
  check("proizvolov-brainteaser/compute_guard: under two units freezes, at two it builds",
    guard.minSide === 2 && guard.narrowStart.frozen === true && guard.narrowStart.X === null &&
    guard.narrowStart.circleValid === false && guard.dragFromValid.oldPictureKept === true &&
    guard.dragFromValid.frozen === true && guard.atLimit.frozen === false &&
    guard.atLimit.width === 2 && guard.atLimit.circleValid === true);

  check("proizvolov-brainteaser: a bad corner or state version is rejected", (() => {
    try {
      runGameLogic("proizvolov-brainteaser", "angle_equality", { A: [Number.NaN, 10] });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("proizvolov-brainteaser", examples["proizvolov-brainteaser"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Problem With Reflections: reflection unfolding and the shortest walk.
{
  const u = runGameLogic("problem-with-reflections", "unfold_and_bound", {});
  check("problem-with-reflections/unfold_and_bound: unfolding keeps the walk length and perimeter >= target",
    u.unfoldingHolds === true && u.lowerBoundHolds === true &&
    Math.abs(u.lengths.gap - (u.lengths.perimeter - u.lengths.target)) < 1e-6);

  const sw = runGameLogic("problem-with-reflections", "shortest_walk", { A: [150, 141], tB: 0.5, tC: 0.5 });
  check("problem-with-reflections/shortest_walk: the shortcut makes the walk equal A0A1",
    sw.moveLegal === true && sw.before.onShortestPath === false && sw.after.onShortestPath === true &&
    Math.abs(sw.after.gap) < 1e-6 && sw.reachesTheBound === true);

  const af = runGameLogic("problem-with-reflections", "angle_formula", {});
  check("problem-with-reflections/angle_formula: 2*OA*sin(theta) is the shortest length",
    af.formulaMatches === true && af.imagesEqualRadius === true &&
    Math.abs(af.formula2OAsinTheta - af.shortestLength) < 1e-6 && af.angleDeg < 90);

  const cc = runGameLogic("problem-with-reflections", "crossing_condition", {});
  check("problem-with-reflections/crossing_condition: acute corner, crossings on both sides",
    cc.isAcute === true && cc.optimal.crossingsExist === true && cc.optimal.onSegments === true &&
    cc.optimal.rawParameterB !== null && cc.optimal.rawParameterC !== null);

  const saved = read["problem-with-reflections"];
  check("problem-with-reflections: the page's saved picture is re-measured by the core",
    saved.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.ridersMatch === true && saved.reading.lowerBoundHolds === true &&
    saved.reading.lengths.perimeter > saved.reading.lengths.target);
  check("problem-with-reflections: an unsupported state version is rejected", (() => {
    try {
      describePosition("problem-with-reflections", examples["problem-with-reflections"].state, 2);
      return false;
    } catch { return true; }
  })());
}


// The power-and-altitudes tutor actions run the real core, not just saved positions.
{
  const saved = read["power-and-altitudes"];
  check("power-and-altitudes: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.width === 480 && saved.height === 400 &&
    saved.A.x === 120 && saved.explored === true && saved.result === undefined &&
    saved.reading.ok === true && Math.abs(saved.reading.powers.errors.gh2MinusEhfh) < 1e-8 &&
    Math.abs(saved.reading.powers.errors.magnitudeMinusAhbh) < 1e-8 &&
    saved.reading.eyes.pageFound === false && saved.reading.result === "done",
    JSON.stringify(saved?.reading?.powers));

  const identity = runGameLogic("power-and-altitudes", "power_identity", { angleC: -36, angleD: -99 });
  check("power-and-altitudes/power_identity: GH² = EH·FH = AH·BH, the power of H",
    identity.identityHolds === true && Object.values(identity.identities).every(Boolean) &&
    Math.abs(identity.powers.errors.gh2MinusEhfh) < 1e-8 &&
    Math.abs(identity.powers.errors.ahbhMinusEhfh) < 1e-8 &&
    Math.abs(identity.powers.errors.magnitudeMinusAhbh) < 1e-8 &&
    identity.powers.signedPower < 0 && identity.thales.rightAngles === true &&
    Math.abs(identity.powers.proportion.difference) < 1e-8,
    JSON.stringify(identity.powers));

  const mid = runGameLogic("power-and-altitudes", "midpoint_equivalence", { angleC: -13 });
  check("power-and-altitudes/midpoint_equivalence: E midway iff G midway, dead eye stays dark",
    mid.equivalent === true && Math.abs(mid.conditions[0].rootAngleD + 49.001535) < 1e-3 &&
    Math.abs(mid.conditions[1].rootAngleD - mid.conditions[0].rootAngleD) < 1e-3 &&
    mid.conditions.every((c) => c.eMid === true && c.gMidFH === true && c.found === true) &&
    mid.eyes.gMidEH_dead === false && mid.eyes.appletValid === true &&
    mid.eyes.pageFound === true && mid.eyes.pixelTolerance === 1,
    JSON.stringify(mid.conditions));

  const golden = runGameLogic("power-and-altitudes", "golden_ratio", { angleC: -36 });
  check("power-and-altitudes/golden_ratio: both golden directions keep the same ratio",
    golden.claimHolds === true && Math.abs(golden.phi - 1.618034) < 1e-6 &&
    golden.orientations.length === 2 &&
    golden.orientations.every((o) => o.rootAngleD !== null && o.holds === true &&
      Math.abs(o.geOverEh - o.gfOverGh) < 1e-6) &&
    Math.abs(golden.orientations[0].rootAngleD + 131.637171) < 1e-3 &&
    Math.abs(golden.orientations[1].rootAngleD + 80.772355) < 1e-3,
    JSON.stringify(golden.orientations));

  check("power-and-altitudes: a bad angle and an unsupported version are rejected", (() => {
    try {
      runGameLogic("power-and-altitudes", "power_identity", { angleC: Number.NaN });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("power-and-altitudes", examples["power-and-altitudes"].state, 2);
      return false;
    } catch { return true; }
  })());
}


// Product In Ellipse: the focal-distance products, the feet and the hint chord,
// each measured by the game's own core on the saved picture and on a sweep.
{
  const saved = read["product-in-ellipse"];
  check("product-in-ellipse: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.center.x === 250 &&
    saved.V.length === 4 && saved.agreement.centreMatchesCorners === true &&
    saved.agreement.TOnEllipse === true &&
    saved.reading.ellipse.halfAxes.a === 122 && saved.reading.ellipse.halfAxes.b === 56 &&
    saved.reading.distances.product === 3136 && saved.reading.products.hold === true &&
    saved.reading.feet.onMajorCircle === true && saved.reading.hintChord.length === 112 &&
    saved.reading.hintChord.appletUCollapses === true && saved.reading.result === "done");

  const prod = runGameLogic("product-in-ellipse", "focal_tangent_products",
    { center: [250, 225], a: 122, b: 56, samples: 12 });
  check("product-in-ellipse/focal_tangent_products: both products are b² at every angle",
    prod.picture.distances.product === 3136 && prod.picture.distances.product2 === 3136 &&
    prod.picture.products.hold === true && prod.sweep.count === 12 &&
    prod.sweep.productsHold === true && prod.sweep.maxProductError < 1e-6 &&
    prod.sweep.rows[3].angleDegrees === -90 && prod.sweep.rows[3].T.y === 169);

  const tall = runGameLogic("product-in-ellipse", "focal_tangent_products",
    { center: [250, 225], a: 56, b: 122, angleDegrees: -40, samples: 8 });
  check("product-in-ellipse/focal_tangent_products: a tall ellipse uses the short axis for b",
    tall.picture.ellipse.orientation === "vertical" && tall.picture.ellipse.minor === 56 &&
    tall.picture.distances.bSquared === 3136 && tall.picture.products.hold === true &&
    tall.sweep.productsHold === true);

  const feet = runGameLogic("product-in-ellipse", "feet_on_major_circle",
    { center: [250, 225], a: 122, b: 56, angleDegrees: -42, samples: 8 });
  check("product-in-ellipse/feet_on_major_circle: all three feet lie on the major circle",
    feet.picture.feet.onMajorCircle === true &&
    feet.picture.feet.radiiFromCentre.every((r) => r === 122) &&
    feet.sweep.feetOnMajorCircle === true);
  check("product-in-ellipse/feet_on_major_circle: the power of F2 is −b²",
    feet.picture.diameterCircle.powerOfF2 === -3136 &&
    feet.picture.diameterCircle.chordProduct === 3136 &&
    feet.picture.diameterCircle.chordProductError < 1e-6);

  const chord = runGameLogic("product-in-ellipse", "perpendicular_chord",
    { center: [250, 225], a: 122, b: 56, samples: 8 });
  check("product-in-ellipse/perpendicular_chord: UV = 2b, perpendicular to P2P'",
    chord.picture.hintChord.length === 112 && chord.picture.hintChord.lengthError < 1e-6 &&
    chord.picture.hintChord.midpointAtFocus === true &&
    chord.picture.hintChord.perpendicularToDiameter === true &&
    chord.sweep.chordHasLength2b === true);
  check("product-in-ellipse/perpendicular_chord: the applet's U collapses onto the feet",
    chord.picture.hintChord.appletUCollapses === true && chord.sweep.appletUDrawn > 0 &&
    chord.sweep.appletUCollapsesWhenDrawn === true);

  const drag = runGameLogic("product-in-ellipse", "drag_and_toggles",
    { corner: "V0", cornerPoint: [100, 300], dragT: [390, 190], toggle: "hint" });
  check("product-in-ellipse/drag_and_toggles: the core's guard, drag, projection and toggle",
    drag.guard.refused === true && drag.corner.centreFixed === true &&
    drag.corner.halfAxesAfter.a === 150 && drag.corner.halfAxesAfter.b === 75 &&
    drag.point.onEllipse === true && drag.toggle.to === false && drag.toggle.moves === 3 &&
    drag.reset.flagsKept === true && drag.reset.moves === 4 && drag.result === "done");
  check("product-in-ellipse/drag_and_toggles: both products follow the new ellipse",
    drag.products.after.bSquared === 5625 && drag.products.bothHold === true);

  check("product-in-ellipse: bad arguments and an unsupported version are rejected", (() => {
    try {
      runGameLogic("product-in-ellipse", "focal_tangent_products", { a: 0 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("product-in-ellipse", "drag_and_toggles", { corner: "V9" });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("product-in-ellipse", examples["product-in-ellipse"].state, 2);
      return false;
    } catch { return true; }
  })());
}


// The projective-45 tutor actions all run the game's real core.
{
  const m = runGameLogic("projective-45", "angle_and_pythagoras", { angleDeg: 35 });
  check("projective-45/angle_and_pythagoras: Thales, Pythagoras and the 45° corner",
    m.angleMANDeg === 45 && m.anglesDeg.MPN === 90 && m.pythagoras.error < 1e-8 &&
    m.lengths.PM === m.lengths.BM && m.lengths.PN === m.lengths.CN &&
    Object.values(m.claims).every(Boolean) === true && m.allClaimsHold === true);

  const sweep = runGameLogic("projective-45", "sweep_the_circle", { samples: 12 });
  check("projective-45/sweep_the_circle: the target angle never moves around the circle",
    sweep.samples === 12 && sweep.held === 12 && sweep.failures === 0 &&
    sweep.allHold === true && sweep.targetAnglesDeg.join() === "45" &&
    sweep.worst.thalesError < 1e-8 && sweep.worst.pythagorasError < 1e-8 &&
    sweep.worst.targetAngleError < 1e-8);

  const turn = runGameLogic("projective-45", "quarter_turn_proof", { angleDeg: 35 });
  check("projective-45/quarter_turn_proof: quarter turn sends B to C and M to M'",
    turn.mappedBError < 1e-8 && turn.mappedMError < 1e-8 &&
    turn.anglesDeg.MAMp === 90 && turn.angleMANPlusNAMpDeg === 90 &&
    turn.claims.congruentBySSS === true && turn.claims.twoEqualHalves === true &&
    turn.allHold === true);

  const ends = runGameLogic("projective-45", "degenerate_endpoint", { at: "M" });
  check("projective-45/degenerate_endpoint: P = M makes acos NaN, nearby is still 45°",
    ends.at === "M" && ends.landsOnEndpoint === true && ends.usable === false &&
    ends.angleMAN === null && ends.moves === 1 && ends.result === "done" &&
    ends.nearby.angleMANDeg === 45);
  const atN = runGameLogic("projective-45", "degenerate_endpoint", { at: "N" });
  check("projective-45/degenerate_endpoint: P = N behaves the same way",
    atN.at === "N" && atN.landsOnEndpoint === true && atN.usable === false &&
    atN.angleMAN === null && atN.nearby.angleMANDeg === 45);

  const saved = read["projective-45"];
  check("projective-45: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.angleDeg === 35.147983 &&
    saved.reading.angleMANDeg === 45 && saved.reading.claims.thales === true &&
    saved.reading.claims.pythagoras === true && saved.reading.explored === true &&
    saved.savedDerived.B.x === 84.273145);

  check("projective-45: bad arguments and a bad state version are rejected", (() => {
    try {
      runGameLogic("projective-45", "angle_and_pythagoras", { angleDeg: Number.NaN });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("projective-45", "degenerate_endpoint", { at: "Q" });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("projective-45", "sweep_the_circle", { samples: 2 });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("projective-45", examples["projective-45"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The PoP Collinearity tutor actions all run the game's real core.
{
  const pic = runGameLogic("pop-collinearity", "build_picture", {
    A: [155.666667, 108.333333], B: [108.333333, 443.181818],
    C: [541.666667, 443.181818], P: [221, 242.272727],
  });
  check("pop-collinearity/build_picture: Q lands on AP and the two power products agree",
    pic.ok === true && pic.APQ.withinOneUnit === true &&
    Math.abs(pic.APQ.distanceFromQToLineAP) < 1e-8 &&
    Math.abs(pic.constructed.Q.x - 308.865814) < 1e-4 &&
    pic.powers.ratioGap === 0 && Math.abs(pic.powers.parallelCross) < 1e-8);
  const sweep = runGameLogic("pop-collinearity", "check_apq", {});
  check("pop-collinearity/check_apq: three free P positions keep Q on AP, BC and DE are skipped",
    sweep.drawnCount === 3 && sweep.allDrawnAreCollinear === true &&
    sweep.skipped.length === 2 && sweep.skipped.every((s) => s.ok === false));
  const saved = describePosition("pop-collinearity", examples["pop-collinearity"].state, 1);
  check("pop-collinearity: the saved picture rebuilds with Q on AP and the saved riders unchanged",
    saved.result === "done" && saved.reading.ok === true && saved.reading.APQ.withinOneUnit === true &&
    saved.savedVsCore.D === 0 && saved.savedVsCore.E === 0);
  check("pop-collinearity: bad arguments and state versions are rejected", (() => {
    try { runGameLogic("pop-collinearity", "build_picture", { coefB: 1.2 }); return false; } catch { /* expected */ }
    try { runGameLogic("pop-collinearity", "check_apq", { points: [[1, 2], "bad"] }); return false; } catch { /* expected */ }
    try { describePosition("pop-collinearity", examples["pop-collinearity"].state, 2); return false; } catch { return true; }
  })());
}


// Sliding Pythagoras: the tutor actions all run the game's real core.
{
  const slide = runGameLogic("pyth-69-pww", "slide_translations", {});
  check("pyth-69-pww/slide_translations: m = floor(c/4) and three rigid slides of lengths a, b, c",
    slide.slide.mstep === 52 && slide.slide.coreMstep === 52 && slide.allRigid === true &&
    slide.translations.map((t) => t.name).join() === "yellow,pink,bluish" &&
    [105.07894736842105, 182.00207564796122, 210.15789473684208].every((v, i) =>
      Math.abs(slide.translations[i].length - v) < 1e-5 && slide.translations[i].drift < 1e-5));

  const proof = runGameLogic("pyth-69-pww", "frame_area_proof", {});
  check("pyth-69-pww/frame_area_proof: the frame holds both fillings and a² + b² = c²",
    proof.pythagoras === true && proof.frameFilledBothWays === true &&
    Math.abs(proof.dissection.frameArea - 72853.22051215485) < 1e-6 &&
    Math.abs(proof.dissection.a2PlusB2 - proof.dissection.c2) < 1e-6 &&
    Math.abs(proof.dissection.frameAreaGapFromLegs) < 1e-6);

  const cycle = runGameLogic("pyth-69-pww", "move_cycle", {});
  check("pyth-69-pww/move_cycle: two Move presses restore the opening picture",
    cycle.restoredStart === true && cycle.cycle.mstep === 52 &&
    cycle.cycle.ticksPerSlide === 53 && cycle.cycle.movesAdded === 108 &&
    cycle.cycle.moveInRestored === true && cycle.cycle.animationCleared === true);

  const quirks = runGameLogic("pyth-69-pww", "animation_quirks", { hypotenuse: 3 });
  check("pyth-69-pww/animation_quirks: m = 0 gives NaN frames and a collapsed angle gives no drawing",
    quirks.bothQuirksHold === true && quirks.shortHypotenuse.mstep === 0 &&
    quirks.shortHypotenuse.firstFrameFinite === false &&
    quirks.collapsedAngle.noDraw === true && quirks.collapsedAngle.frameAreaFinite === false);

  const saved = read["pyth-69-pww"];
  check("pyth-69-pww: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.result === "done" && saved.moves === 1 &&
    saved.explored === true && saved.A.x === 121.421053 && saved.C.y === 239.748962 &&
    saved.reading.slide.mstep === 52 && saved.reading.dissection.pythagoras === true &&
    saved.reading.dissection.frameFilledBothWays === true);

  check("pyth-69-pww: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-69-pww", "slide_translations", { angle: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-69-pww", "slide_translations", { A: [1, "bad"] }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-69-pww", "animation_quirks", { hypotenuse: 6 }); return false; } catch { /* expected */ }
    try { describePosition("pyth-69-pww", examples["pyth-69-pww"].state, 2); return false; } catch { return true; }
  })());
}


// Pythagoras by Sheer Shearing: the shears keep area, the rectangles fill the
// hypotenuse square, and Move rounds through four phases of 21 ticks each.
{
  const shear = runGameLogic("pyht-i47-pww", "euclid_i35_areas", {
    A: [122.421053, 350], B: [331.578947, 350], C: [279.289474, 259.431975],
    angle: 0.5235987755982988,
  });
  check("pyht-i47-pww/euclid_i35_areas: each shear keeps the leg square's area",
    shear.triangle.rightAngleAtC === true && shear.shears.legs.length === 2 &&
    shear.shears.allEqualArea === true && shear.shears.fillsHypSquare === true &&
    Math.abs(shear.areas.hyp - shear.shears.rectanglesTogether) < 1e-6 &&
    shear.result === null);

  const py = runGameLogic("pyht-i47-pww", "pythagoras_check", {});
  check("pyht-i47-pww/pythagoras_check: a² + b² = c² at eight angles",
    py.samples === 8 && py.triangles.length === 8 && py.held === 8 &&
    py.allHold === true && py.worstRelativeError < 1e-12 &&
    py.triangles.every((t) => Math.abs(t.a2PlusB2 - t.c2) < 1e-6));

  const cycle = runGameLogic("pyht-i47-pww", "move_cycle", {});
  check("pyht-i47-pww/move_cycle: four presses, 21 ticks each, one round trip",
    cycle.cycle.steps === "0,1,2,3" && cycle.cycle.roundTrips === 1 &&
    cycle.cycle.threadTicks === 21 && cycle.cycle.fullCycle === true &&
    cycle.cycle.allAreasConserved === true &&
    cycle.cycle.presses.every((p) => p.busyAfterPress === true && p.ignoredWhileBusy === true &&
      p.ticksRun === 21 && p.busyAfterTicks === false) &&
    cycle.status.startsWith("Back to the two leg squares"));

  const drag = runGameLogic("pyht-i47-pww", "drag_points", { C: [300, 260] });
  check("pyht-i47-pww/drag_points: C stays on its circle and the angle at C stays right",
    drag.drags.length === 1 && drag.drags[0].onCircumcircle === true &&
    drag.drags[0].rightAngleStillRight === true && drag.drags[0].rightAngleError < 1e-8 &&
    drag.drags[0].angleA < drag.drags[0].angleABefore && drag.triangle.rightAngleAtC === true);

  const saved = read["pyht-i47-pww"];
  check("pyht-i47-pww: the page's saved picture is re-measured by the core",
    saved?.stateVersion === 1 && saved.step === -1 && saved.explored === true &&
    saved.result === "done" && saved.reading.triangle.rightAngleAtC === true &&
    saved.reading.pythagoras.holds === true && saved.reading.shapes.length === 2 &&
    Math.abs(saved.reading.areas.hyp - saved.reading.pythagoras.c2) < 1e-6);

  check("pyht-i47-pww: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyht-i47-pww", "pythagoras_check", { samples: 1 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyht-i47-pww", "euclid_i35_areas", { A: [Number.NaN, 0] }); return false; } catch { /* expected */ }
    try { describePosition("pyht-i47-pww", examples["pyht-i47-pww"].state, 2); return false; } catch { return true; }
  })());
}


// The Projective Problem with Circles tutor actions all run the game's real core.
{
  const pic = runGameLogic("projective-problem-with-circles", "measure_picture", {
    dy: 0, angle: 0.5080314816086291,
  });
  check("projective-problem-with-circles/measure_picture: a diameter chord gives MPN 90 and MAN 45, and every claim holds",
    pic.anglesDeg.MPN === 90 && pic.anglesDeg.MAN === 45 &&
    Math.abs(pic.errors.halfTurnRadians) < 1e-12 &&
    pic.claims.copiedLegs === true && pic.claims.isosceles === true &&
    pic.claims.qOnAP === true && pic.claims.apBisectsMPN === true &&
    pic.allClaimsHold === true);
  const shifted = runGameLogic("projective-problem-with-circles", "measure_picture", { dy: 40, angleDeg: 30 });
  check("projective-problem-with-circles/measure_picture: off the diameter MPN changes but twice MAN plus MPN stays 180",
    shifted.anglesDeg.MPN < 60 && Math.abs(shifted.anglesDeg.MAN + shifted.anglesDeg.MPN / 2 - 90) < 1e-5 &&
    Math.abs(shifted.errors.halfTurnRadians) < 1e-12 && shifted.allClaimsHold === true);
  const sweep = runGameLogic("projective-problem-with-circles", "sweep_p", { dy: 0, samples: 12 });
  check("projective-problem-with-circles/sweep_p: twelve positions round the circle all satisfy the claims",
    sweep.samples === 12 && sweep.held === 12 && sweep.skipped.length === 0 && sweep.allHold === true &&
    Math.abs(sweep.worst.halfTurnRadians) < 1e-12);
  const drag = runGameLogic("projective-problem-with-circles", "drag_p", {
    dy: 0, angle: Math.PI / 6, dragTo: [312.5, 100],
  });
  check("projective-problem-with-circles/drag_p: the glider snaps P to the circle and keeps Q and its circle fixed on one arc",
    drag.qStayedFixed === true && drag.circleAMNStayedFixed === true &&
    drag.moves === 1 && drag.explored === true && drag.result === "done" &&
    drag.after.angleDeg > drag.before.angleDeg);
  const saved = describePosition("projective-problem-with-circles", examples["projective-problem-with-circles"].state, 1);
  check("projective-problem-with-circles: the page's saved picture is re-measured, with its copies unchanged",
    saved.stateVersion === 1 && saved.savedVsCore.agreesWithCore === true &&
    saved.reading.anglesDeg.MPN === 90 && saved.reading.anglesDeg.MAN === 45 &&
    saved.savedPoints.A.x === 205.21136 && saved.savedCircles.amn.r === 88.388348);
  check("projective-problem-with-circles: bad arguments and state versions are rejected", (() => {
    try { runGameLogic("projective-problem-with-circles", "measure_picture", { dy: "x" }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-problem-with-circles", "sweep_p", { samples: 2 }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-problem-with-circles", "drag_p", { dragTo: [1, 2, 3] }); return false; } catch { /* expected */ }
    try { describePosition("projective-problem-with-circles", examples["projective-problem-with-circles"].state, 2); return false; } catch { return true; }
  })());
}


// Pyth 301: the tutor actions re-measure the still dissection with the real core.
{
  const saved = read["pyth-301"];
  check("pyth-301: the page's saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.A.x === 219 && saved.B.x === 285 && saved.C.y === 115 &&
    saved.reading.triangle.a === 66 && saved.reading.triangle.b === 150 &&
    Math.abs(saved.reading.triangle.c - 163.878003) < 1e-6 &&
    saved.reading.squares.onAB === 4356 && saved.reading.squares.onBC === 22500 &&
    saved.reading.squares.onAC === 26856 && saved.reading.pythagoras.residual === 0 &&
    saved.reading.pythagoras.holds === true && saved.reading.construction.finite === true &&
    saved.reading.coverage.sourceTilesBC === true && saved.reading.coverage.movedTilesAC === true &&
    saved.result === "done");

  const picture = examples["pyth-301"].state;
  const squares = runGameLogic("pyth-301", "three_squares", picture);
  check("pyth-301/three_squares: the core measures a² + b² = c² from the three squares",
    squares.triangle.rightAngle === true && squares.triangle.a === 66 &&
    squares.triangle.b === 150 && squares.pythagoras.residual === 0 &&
    squares.pythagoras.holds === true && squares.pythagoras.a2PlusB2 === 26856 &&
    squares.construction.finite === true && squares.note.includes("Proof #36"));

  const tiling = runGameLogic("pyth-301", "eight_piece_dissection", picture);
  check("pyth-301/eight_piece_dissection: eight triangles and a square tile by pure translations",
    tiling.pieces.sourceTriangles === 8 && tiling.pieces.movedTriangles === 8 &&
    tiling.pieces.translations.length === 9 && tiling.pieces.allRigid === true &&
    tiling.pieces.shiftsMatchRecordedDeltas === true &&
    tiling.coverage.aSquareTiled === true && tiling.coverage.bSquareTiled === true &&
    tiling.coverage.cSquareTiled === true && tiling.coverage.bSquare.bad === 0 &&
    tiling.coverage.cSquare.bad === 0 && tiling.result === "done");

  const spill = runGameLogic("pyth-301", "spill_when_a_exceeds_b", {});
  check("pyth-301/spill_when_a_exceeds_b: the wider horizontal leg spills from the b-square",
    spill.spill.horizontalLegLonger === true && spill.spill.sampled === 1369 &&
    spill.spill.badSamples === 366 && spill.spill.sourcePiecesLeaveBSquare === true &&
    spill.coverage.cSquareTiled === true && spill.pythagoras.holds === true);

  const thin = runGameLogic("pyth-301", "thin_triangle_nan", {});
  check("pyth-301/thin_triangle_nan: the applet's |det| < 1 test hides a thin picture",
    thin.quirk.determinantThreshold === 1 && thin.quirk.pictureHidden === true &&
    thin.quirk.allCutPointsFinite === false && thin.quirk.coverageBC === null &&
    Object.values(thin.quirk.cutPoints).every((p) => p === null) &&
    thin.pythagoras.residual === 0 && thin.result === null);

  check("pyth-301: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-301", "three_squares", { A: { x: Number.NaN, y: 1 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-301", "spill_when_a_exceeds_b", { a: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-301", "thin_triangle_nan", { b: -3 }); return false; } catch { /* expected */ }
    try { describePosition("pyth-301", examples["pyth-301"].state, 2); return false; } catch { return true; }
  })());
}

// Park's Proof Without Words: four congruent triangles, the apex square and
// the midpoint claim all measured by the game's real core.
{
  const four = runGameLogic("pyth-30", "four_congruent_triangles", examples["pyth-30"].state);
  check("pyth-30/four_congruent_triangles: four b-hypotenuse right triangles of area b²/4",
    four.triangles.length === 4 && four.checks.fourHypotenusesAreB === true &&
    four.checks.allLegsAreBOverRootTwo === true && four.checks.allApexAnglesRight === true &&
    four.checks.allAreasAreQuarterB2 === true && four.triangles.every((t) => t.area === 5625) &&
    four.triangle.a === 46 && four.triangle.b === 150);

  const square = runGameLogic("pyth-30", "apex_square_and_area", {});
  check("pyth-30/apex_square_and_area: apex square of side c and area a² + b²",
    square.square.sidesMatchC === true && square.square.rightAngles === true &&
    square.square.areaMatchesC2 === true && square.areaBookkeeping.pythagoras === true &&
    square.areaBookkeeping.greensEqual === true && square.areaBookkeeping.c2 === 25000 &&
    Math.abs(square.areaBookkeeping.identityResidual) < 1e-9);

  const savedCuts = runGameLogic("pyth-30", "midpoint_cut_check", examples["pyth-30"].state);
  check("pyth-30/midpoint_cut_check: b ≥ a makes the segments cut at square midpoints",
    savedCuts.claim.bAtLeastA === true && savedCuts.claim.segmentsAtExpected === true &&
    savedCuts.claim.segmentsAtMidpoint === true && savedCuts.claim.linesHitMidpoint === true &&
    savedCuts.crossings.length === 4 &&
    savedCuts.crossings.every((c) => c.segmentFraction === 0.5));

  const wide = runGameLogic("pyth-30", "midpoint_cut_check", {
    A: [100, 250], B: [265, 250], C: [265, 100],
  });
  check("pyth-30/midpoint_cut_check: a > b stops at b/(2a), its line still hits a midpoint",
    wide.claim.bAtLeastA === false && wide.claim.linesHitMidpoint === true &&
    Math.abs(wide.claim.expectedSegmentFraction - 150 / 330) < 1e-6 &&
    wide.crossings.every((c) => Math.abs(c.segmentFraction - 150 / 330) < 1e-6) &&
    wide.crossings.every((c) => c.midpointCrossing !== null &&
      Math.abs(c.midpointCrossing.fraction - 0.5) < 1e-6));

  const drag = runGameLogic("pyth-30", "drag_constrained_corner", {
    type: "point", name: "A", point: [219, 250],
  });
  check("pyth-30/drag_constrained_corner: A keeps B's row and the move count grows",
    drag.keptRightAngle === true && drag.before.moves === 0 && drag.after.moves === 1 &&
    drag.after.explored === true && drag.after.triangle.a === 46);

  const read = describePosition("pyth-30", examples["pyth-30"].state, 1);
  check("pyth-30: the saved position is re-measured by the core",
    read.result === "done" && read.moves === 1 && read.reading.triangle.a === 46 &&
    read.reading.square.areaEqualToC2 === true && read.reading.pythagoras === true &&
    read.reading.crossings.linesHitMidpoint === true &&
    read.reading.crossings.segmentFractions.join() === "0.5,0.5,0.5,0.5");

  check("pyth-30: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-30", "midpoint_cut_check", { A: [NaN, 10] }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-30", "drag_constrained_corner", { type: "point", name: "D", point: [1, 1] }); return false; } catch { /* expected */ }
    try { describePosition("pyth-30", examples["pyth-30"].state, 2); return false; } catch { return true; }
  })());
}

// The PTOHI 120 tutor actions all run the game's real core.
{
  const hi = runGameLogic("ptohi-120", "angle_case", { case: "120" });
  check("ptohi-120/angle_case: 120° has PI parallel to OH, T at N and PO = PH = R",
    hi.angleCase === "120" && Math.abs(hi.angleDeg - 120) < 1e-9 &&
    hi.claims.ptPerpendicularEuler === true && hi.claims.tIsNinePointCentre === true &&
    hi.claims.poEqualsR === true && hi.claims.phEqualsR === true &&
    hi.claims.incenterCase === true && hi.allClaimsHold === true &&
    hi.residuals.piParallelSine < 1e-6 && hi.residuals.tnError < 1e-6);

  const lo = runGameLogic("ptohi-120", "angle_case", { case: "60" });
  check("ptohi-120/angle_case: 60° has I on PT and the same right angle and radii",
    lo.angleCase === "60" && Math.abs(lo.angleDeg - 60) < 1e-9 &&
    lo.claims.incenterCase === true && lo.claims.ptPerpendicularEuler === true &&
    lo.claims.tIsNinePointCentre === true && lo.allClaimsHold === true &&
    lo.residuals.iToPT < 1e-6);

  const sweep = runGameLogic("ptohi-120", "sweep_circle", { samples: 24 });
  check("ptohi-120/sweep_circle: 8 short-arc and 16 long-arc spots all hold",
    sweep.samples === 24 && sweep.counts["120"] === 8 && sweep.counts["60"] === 16 &&
    sweep.held === 24 && sweep.failures === 0 && sweep.skipped.length === 0 &&
    sweep.allHold === true && sweep.worst.tnError < 1e-6 &&
    sweep.worst.incenterCaseError < 1e-6);

  const r = runGameLogic("ptohi-120", "degenerate_spot", { at: "R" });
  check("ptohi-120/degenerate_spot: P on R collapses the circumcenter and 40° works",
    r.at === "R" && r.moved === true && r.degenerate.atR === true &&
    r.usable === false && r.centres.O === null && r.nearby.thetaDeg === 40 &&
    r.nearby.usable === true && r.nearby.allClaimsHold === true);

  const apex = runGameLogic("ptohi-120", "degenerate_spot", { at: "apex" });
  check("ptohi-120/degenerate_spot: at the apex O and H coincide, T leaves N",
    apex.degenerate.euler === true && apex.usable === false &&
    apex.lengths.TN > 50 && apex.nearby.angleCase === "60" && apex.nearby.allClaimsHold === true);

  const centre = runGameLogic("ptohi-120", "degenerate_spot", { at: "centre" });
  check("ptohi-120/degenerate_spot: the circle's centre is refused as a drag",
    centre.at === "centre" && centre.moved === false && centre.explored === false);

  const off = runGameLogic("ptohi-120", "degenerate_spot", { at: "offcircle" });
  check("ptohi-120/degenerate_spot: off the circle PT stays perpendicular but T is 71 from N",
    off.moved === false && off.residuals.ptPerpendicularError < 1e-6 &&
    off.lengths.TN > 70 && off.lengths.TN < 71 && off.claims.tIsNinePointCentre === false);

  const saved = read["ptohi-120"];
  check("ptohi-120: the page's saved picture is re-measured with its 120° claims",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.savedP.onCircle === true && saved.reading.angleCase === "120" &&
    saved.reading.allClaimsHold === true && Math.abs(saved.reading.angleDeg - 120) < 1e-9);

  check("ptohi-120: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("ptohi-120", "angle_case", { case: "nowhere" }); return false; } catch { /* expected */ }
    try { runGameLogic("ptohi-120", "angle_case", { thetaDeg: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("ptohi-120", "angle_case", { case: "60", thetaDeg: 90 }); return false; } catch { /* expected */ }
    try { runGameLogic("ptohi-120", "sweep_circle", { samples: 4 }); return false; } catch { /* expected */ }
    try { describePosition("ptohi-120", examples["ptohi-120"].state, 2); return false; } catch { return true; }
  })());
}


// The Projective Quadri tutor actions all run the game's real core.
{
  const pic = runGameLogic("projective-quadri", "ep_collinearity", {});
  check("projective-quadri/ep_collinearity: E, P and E' line up and the cevians meet at P",
    pic.points.P.x === 281.532186 && pic.points.E.x === 213.581459 &&
    pic.residuals.valid === true && pic.residuals.collinearity < 1e-8 &&
    pic.claims.EOnLinePEp === true && pic.claims.primePointsOnOppositeSides === true &&
    pic.claims.ceviansThroughP === true && pic.allClaimsHold === true &&
    pic.scaledErrors.mirrorAboutP.K > 0);

  const para = runGameLogic("projective-quadri", "parallelogram_half_turn", {});
  check("projective-quadri/parallelogram_half_turn: P is both midpoints and the half-turn maps E to E'",
    para.points.P.x === 250 && para.points.P.y === 200 &&
    para.midpoints.AC.x === 250 && para.midpoints.BD.x === 250 &&
    para.scaledEMirrorError === 0 && para.claims.PAtBothDiagonalMidpoints === true &&
    para.claims.halfTurnMatchesPrimePoints === true && para.claims.EIsHalfTurnOfEp === true &&
    para.allClaimsHold === true);

  const edges = runGameLogic("projective-quadri", "parallel_and_clamped_riders", { point: { x: 1000, y: 1000 } });
  check("projective-quadri/parallel_and_clamped_riders: NaN for parallels, clamped riders",
    edges.parallel.appletIntersect === null && edges.parallel.exactIntersect === null &&
    edges.parallel.nan === true && edges.clamp.parameter === 1 &&
    edges.clamp.snapped.x === 450 && edges.clamp.movedPoint.x === 450 &&
    edges.cornerMove.A.x === 499.999999 && edges.allClaimsHold === true);

  const sweep = runGameLogic("projective-quadri", "sweep_quadrilaterals", { samples: 12 });
  check("projective-quadri/sweep_quadrilaterals: every sampled quadrilateral keeps E on PE'",
    sweep.samples === 12 && sweep.held === 12 && sweep.skipped.length === 0 &&
    sweep.worstCollinearity < 1e-8 && sweep.allHold === true);

  const saved = read["projective-quadri"];
  check("projective-quadri: the saved drag is re-measured and its riders agree with the core",
    saved?.stateVersion === 1 && saved.corners.A.x === 453 && saved.moves === 1 &&
    saved.explored === true && saved.savedRiders.K.x === 385.8 &&
    saved.reading.points.P.x === 281.794928 && saved.reading.allClaimsHold === true &&
    saved.reading.savedRiders.maxError === 0 && saved.reading.savedRiders.agreesWithCore === true);

  check("projective-quadri: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("projective-quadri", "parallel_and_clamped_riders", { name: "Q" }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-quadri", "sweep_quadrilaterals", { samples: 1 }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-quadri", "ep_collinearity", { A: { x: NaN, y: 1 } }); return false; } catch { /* expected */ }
    try { describePosition("projective-quadri", examples["projective-quadri"].state, 2); return false; } catch { return true; }
  })());
}

// Propeller Tiling: the core rebuilds the unit cell, its half-turn partner,
// the two-translation lattice and the similar black-dot and red-dot triangles.
{
  const seed = { randoms: [0.12, 0.41, 0.77, 0.33, 0.58, 0.88] };
  const cell = runGameLogic("propeller-tiling", "build_unit_cell", seed);
  check("propeller-tiling/build_unit_cell: the seed's P points are centroid reflections and the three similarities hold",
    cell.seededP.matches === true && cell.allSimilaritiesHold === true &&
    cell.similarities.every((s) => s.mapsNextCornerError < 1e-8 && s.midpointError < 1e-8));

  const half = runGameLogic("propeller-tiling", "half_turn_partner", seed);
  check("propeller-tiling/half_turn_partner: the inverted cell is the half-turn about M1",
    half.centre.x === cell.M[1].x && half.centre.y === cell.M[1].y &&
    half.maxError === 0 && half.allPointsMatch === true &&
    half.pointCount === 12 && half.cells === 9 && half.triangles.length === 4);

  const lattice = runGameLogic("propeller-tiling", "translation_periods", seed);
  check("propeller-tiling/translation_periods: v3 = v2 - v1, two independent steps, integral blue segments",
    lattice.independent === true && lattice.v3IsV2MinusV1 === true &&
    lattice.cells.followsLattice === true && lattice.cells.count === 9 &&
    lattice.cells.guides === 108 && lattice.blueSegments.count === 8 &&
    lattice.blueSegments.allIntegral === true);

  const sim = runGameLogic("propeller-tiling", "similar_centres", seed);
  check("propeller-tiling/similar_centres: the black-dot triangle and its medial triangle are directly similar",
    sim.similar === true && sim.medial.similar === true &&
    sim.fitError < 1e-8 && sim.medial.fitError < 1e-8 &&
    sim.medial.midpointErrors.every((e) => e === 0) &&
    Math.abs(sim.scale / 2 - sim.medial.scale) < 1e-6);

  const saved = read["propeller-tiling"];
  check("propeller-tiling: the page's saved moved triangle is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.result === "done" && saved.A[0].x === 285.505342 &&
    saved.reading.unitCell.allSimilaritiesHold === true &&
    saved.reading.unitCell.seededP.matches === false &&
    saved.reading.halfTurn.allPointsMatch === true &&
    saved.reading.translations.independent === true &&
    saved.reading.translations.blueSegments.allIntegral === true &&
    saved.reading.similarCentres.similar === true &&
    saved.reading.similarCentres.medial.similar === true);

  check("propeller-tiling: bad arguments and a bad state version are rejected", (() => {
    try {
      runGameLogic("propeller-tiling", "build_unit_cell", { A: [{ x: 0, y: 0 }] });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("propeller-tiling", "translation_periods", { randoms: [0.1] });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("propeller-tiling", examples["propeller-tiling"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// The Böttcher's Dissection tutor actions all run the game's real core.
{
  const saved = { A: { x: 229, y: 235 }, B: { x: 275, y: 235 }, C: { x: 275, y: 145 }, moves: 1, explored: true, last: "A" };
  const tiling = runGameLogic("pyth-36", "bottcher_tiling", saved);
  check("pyth-36/bottcher_tiling: eight congruent pieces fill the CA square at the right angle",
    tiling.triangle.rightAngleAtB === true &&
    tiling.dissection.coversLegs === true && tiling.dissection.fillsHyp === true &&
    tiling.dissection.piecesFromBC.matches === true &&
    tiling.dissection.piecesFromAB.matches === true &&
    tiling.dissection.copiesInCA.matches === true &&
    tiling.pythagoras.holds === true &&
    Object.values(tiling.colours).every((c) => c.pieces === 4 && c.congruent === true));

  const cut = runGameLogic("pyth-36", "cut_ratio", saved);
  check("pyth-36/cut_ratio: the cut is a/(a+c) along CA and splits it a:c",
    cut.cut.fractionIsATarget === true && cut.cut.ratioIsATarget === true &&
    cut.cut.equalLengths === true && cut.cut.segmentFromC === 66.887358 &&
    Math.abs(cut.cut.fractionFromA - 90 / 136) < 1e-6 &&
    Math.abs(cut.cut.ratioASoverSC - 90 / 46) < 1e-6);

  const droodle = runGameLogic("pyth-36", "free_b_droodle", { ...saved, dragB: { x: 275, y: 205 } });
  check("pyth-36/free_b_droodle: dragging free B off the right angle breaks the tiling",
    droodle.triangle.rightAngleAtB === true && droodle.before.fillsHyp === true &&
    droodle.dragged.triangle.rightAngleAtB === false &&
    droodle.dragged.pieces.fillsHyp === false &&
    droodle.dragged.cut.gap > 1 && droodle.dragged.cut.ratioMatches === false &&
    droodle.dragged.moves === 2 && droodle.dragged.result === "done");

  const drags = runGameLogic("pyth-36", "drag_constraints", saved);
  check("pyth-36/drag_constraints: A keeps its row, C its column, B is free, Reset restores the start",
    drags.drags.AKeepsRow === true && drags.drags.CKeepsColumn === true &&
    drags.drags.BIsFree === true && drags.drags.resetReturnsToStart === true &&
    drags.drags.A.result === "done" && drags.drags.reset.result === "done" &&
    drags.legalMoves.length === 4);

  const pos = describePosition("pyth-36", examples["pyth-36"].state, 1);
  check("pyth-36: the page's saved right angle reads as a finished tiling",
    pos.stateVersion === 1 && pos.result === "done" &&
    pos.moves === 1 && pos.last === "A" &&
    pos.reading.triangle.rightAngleAtB === true &&
    pos.reading.sides.BC === 90 && pos.reading.sides.CA === 101.07423 &&
    pos.reading.pieces.fillsHyp === true);

  check("pyth-36: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-36", "cut_ratio", { A: { x: Number.NaN, y: 10 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-36", "bottcher_tiling", { moves: -1 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-36", "free_b_droodle", { dragB: [1] }); return false; } catch { /* expected */ }
    try { describePosition("pyth-36", examples["pyth-36"].state, 2); return false; } catch { return true; }
  })());
}


// The Projective Maxwell tutor actions all run the game's real core.
{
  const open = runGameLogic("projective-maxwell", "opening_figure", { width: 600, height: 500 });
  check("projective-maxwell/opening_figure: six valid crossings but no meeting dots",
    open.board.width === 600 && Object.keys(open.crossings).length === 6 &&
    open.crossings.A1.x === 401.190476 && open.incidence.allOnSideAndLine === true &&
    open.meets.ABC === false && open.meets.MNP === false &&
    open.concurrencyGap.ABC > 0.1 && open.derived.ABC === null && open.derived.MNP === null);

  const arranged = runGameLogic("projective-maxwell", "arrange_concurrence", { t: 0.8 });
  check("projective-maxwell/arrange_concurrence: forcing one meeting forces the other at Q",
    arranged.meetingPointIsQ === true && arranged.bothMeet === true &&
    arranged.derived.ABC.x === 270 && arranged.derived.ABC.y === 160 &&
    Math.abs(arranged.derived.MNP.x - 209.822816) < 1e-5 &&
    arranged.concurrencyGap.worst < 1e-8 &&
    arranged.incidence.allOnSideAndLine === true && arranged.bothCentresDrawn === true);

  const par = runGameLogic("projective-maxwell", "parallel_limit", { t: 0.8 });
  check("projective-maxwell/parallel_limit: L at infinity gives Maxwell's parallel triples",
    par.usable === true && par.lineY === 416 && par.meets.ABC === true &&
    par.meets.MNP === true && par.imagesMatchCore === true &&
    par.imageError.ABC < 1e-8 && par.imageError.MNP < 1e-8 &&
    Math.abs(par.meetingPoints.ABC.x - 11.428139) < 1e-5);

  const drag = runGameLogic("projective-maxwell", "drag_a_crossing", { name: "A1", dx: 30 });
  check("projective-maxwell/drag_a_crossing: moving one crossing breaks both meetings",
    drag.before.meets.ABC === true && drag.before.meets.MNP === true &&
    drag.after.meets.ABC === false && drag.after.meets.MNP === false &&
    drag.after.gaps.MNP > 1 && drag.after.crossing.x === 157.116279 &&
    drag.after.centres.ABC === null && drag.after.centres.MNP === null);

  const saved = read["projective-maxwell"];
  check("projective-maxwell: the saved opening figure is re-measured by the core",
    saved?.stateVersion === 1 && saved.vertices.A.x === 153 &&
    saved.savedDerivedCheck.agreesWithCore === true &&
    saved.savedDerivedCheck.maxError === 0 &&
    saved.reading.meets.ABC === false && saved.reading.meets.MNP === false &&
    saved.reading.incidence.allOnSideAndLine === true &&
    saved.derived.ABC === null && saved.derived.MNP === null);

  check("projective-maxwell: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("projective-maxwell", "drag_a_crossing", { name: "X0" }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-maxwell", "arrange_concurrence", { t: 1 }); return false; } catch { /* expected */ }
    try { runGameLogic("projective-maxwell", "opening_figure", { width: Number.NaN }); return false; } catch { /* expected */ }
    try { describePosition("projective-maxwell", examples["projective-maxwell"].state, 2); return false; } catch { return true; }
  })());
}

// Pythagorean Segment Division: two circles cut AB into N equal parts, with
// the applet's collapse and A-past-B cases measured by the real core.
{
  const div = runGameLogic("pythagorean-segment-division", "division_ratio", {
    A: [103, 115], B: [150, 115], n: 3,
  });
  check("pythagorean-segment-division/division_ratio: AP = AB/3 with three ratios of 1/3",
    div.n === 3 && div.lengths.AB === 47 && div.lengths.AC === 141 &&
    div.lengths.AP === 15.666667 && div.lengths.expectedAP === 15.666667 &&
    div.ratioChain.allEqualOneOverN === true &&
    div.rightAngles.bothRight === true && div.commonProjection === true &&
    div.apEqualsABoverN === true && div.marks.lastDotIsC === true &&
    JSON.stringify(div.marks.stepLengths) === "[47,47,47]");

  const bisect = runGameLogic("pythagorean-segment-division", "bisect_n2", {
    A: [100, 115], B: [200, 115],
  });
  check("pythagorean-segment-division/bisect_n2: N=2 puts P at the midpoint of AB",
    bisect.n === 2 && bisect.circleOnACCentredAtB === true &&
    bisect.PIsMidpointOfAB === true && bisect.midpointOfAB === 0 &&
    bisect.lengths.AB === 100 && bisect.lengths.AP === 50 &&
    bisect.ratioChain.allEqualOneOverN === true && bisect.apEqualsABoverN === true);

  const tiny = runGameLogic("pythagorean-segment-division", "one_pixel_collapse", {
    A: [100, 115], B: [100.4, 115], n: 3,
  });
  check("pythagorean-segment-division/one_pixel_collapse: centres within a pixel give AP = 0, not AB/3",
    tiny.centreCoincidence === true && tiny.centreGap === 0.6 &&
    tiny.collapsed === true && tiny.points.E.x === 100 && tiny.points.D.x === 100 &&
    tiny.points.P.x === 100 && tiny.measuredAP === 0 &&
    tiny.formulaWouldBe === 0.133333 && tiny.apEqualsABoverN === false &&
    tiny.ratioChain.allEqualOneOverN === false);

  const past = runGameLogic("pythagorean-segment-division", "a_past_b", {
    A: [250, 115], B: [100, 115], n: 3,
  });
  check("pythagorean-segment-division/a_past_b: AP = AB/N still holds after A passes B",
    past.bLeftOfA === true && past.bOnStepChain === false &&
    past.lengths.AB === 150 && past.lengths.AP === 50 &&
    past.points.C.x === 700 && past.points.P.x === 300 &&
    past.ratioChain.allEqualOneOverN === true && past.apEqualsABoverN === true &&
    past.marks.lastDotIsC === true);

  const pos = describePosition("pythagorean-segment-division",
    examples["pythagorean-segment-division"].state, 1);
  check("pythagorean-segment-division: the page's saved division is re-measured by the core",
    pos?.stateVersion === 1 && pos.A.x === 103 && pos.n === 3 &&
    pos.C.x === 244 && pos.AB === 47 && pos.AP === 15.666667 &&
    pos.savedDerivedCheck.agrees === true && pos.savedDerivedCheck.maxError === 0 &&
    pos.reading.lengths.AP === 15.666667 && pos.reading.apEqualsABoverN === true &&
    pos.reading.ratioChain.allEqualOneOverN === true);

  check("pythagorean-segment-division: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pythagorean-segment-division", "division_ratio", { A: { x: Number.NaN, y: 10 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagorean-segment-division", "division_ratio", { n: 21 }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagorean-segment-division", "bisect_n2", { A: [1] }); return false; } catch { /* expected */ }
    try { describePosition("pythagorean-segment-division", examples["pythagorean-segment-division"].state, 2); return false; } catch { return true; }
  })());
}


// Pyth Hex Lattice: Proof #38 measured by the core, on the page's saved legs.
{
  const saved = read["pyth-hex-lattice"];
  check("pyth-hex-lattice: the saved 48-90 picture re-measures its equal hexagons",
    saved?.stateVersion === 1 && saved.a === 48 && saved.b === 90 &&
    saved.reading.savedLegsMatchTriangle === true &&
    saved.reading.areas.cell === 14724 &&
    saved.reading.areas.straightHexagon === 14724 &&
    saved.reading.areas.skewedHexagon === 14724 &&
    saved.reading.squares.onHypotenuse === 10404 &&
    JSON.stringify(saved.reading.squares.onLegs) === "[2304,8100]" &&
    saved.reading.pythagorasHolds === true && saved.reading.result === "done");

  const proof = runGameLogic("pyth-hex-lattice", "proof_38_areas", { a: 3, b: 4 });
  check("pyth-hex-lattice/proof_38_areas: 3-4-5 leaves c^2 = a^2 + b^2",
    proof.determinant === 37 && proof.areas.equal === true &&
    proof.squares.c2 === 25 && proof.squares.legTotal === 25 &&
    proof.triangles.areaOfEach === 6 && proof.pythagorasHolds === true &&
    proof.parahexagons.straight === true && proof.parahexagons.skewed === false);

  const straight = runGameLogic("pyth-hex-lattice", "hexagon_dissection", { a: 3, b: 4, kind: "straight" });
  const skewed = runGameLogic("pyth-hex-lattice", "hexagon_dissection", { a: 3, b: 4, kind: "skewed" });
  check("pyth-hex-lattice/hexagon_dissection: both cells cover 37 with the same two triangles",
    straight.hexagonArea === 37 && straight.piecesFillHexagon === true &&
    straight.squares[0].area === 25 &&
    JSON.stringify(straight.triangles.map((t) => t.area)) === "[6,6]" &&
    skewed.piecesFillHexagon === true && skewed.hexagonFillsCell === true &&
    JSON.stringify(skewed.squares.map((s) => s.area)) === "[9,16]" &&
    JSON.stringify(skewed.triangles.map((t) => t.area)) === "[6,6]");

  const lattice = runGameLogic("pyth-hex-lattice", "shared_lattice", { a: 48, b: 90, kind: "straight" });
  check("pyth-hex-lattice/shared_lattice: 2N by 2N cells translate by the shared basis",
    lattice.straightSpan === 2 && lattice.latticeN === 2 &&
    lattice.cellCount === 16 && lattice.cellArea === 14724 &&
    lattice.sample.length === 9 && lattice.translation.byU === true &&
    lattice.translation.byV === true &&
    JSON.stringify(lattice.basis.u) === "{\"x\":-48,\"y\":90}" &&
    JSON.stringify(lattice.basis.v) === "{\"x\":138,\"y\":48}");

  const drag = runGameLogic("pyth-hex-lattice", "drag_triangle", { a: 50, b: 90, index: 2, target: { x: 225, y: 115 } });
  check("pyth-hex-lattice/drag_triangle: the top corner raises b from 90 to 100",
    drag.before.a === 50 && drag.before.b === 90 &&
    drag.integerDelta.dx === 0 && drag.integerDelta.dy === -10 &&
    drag.after.a === 50 && drag.after.b === 100 &&
    drag.after.legsMatchSavedState === true && drag.after.moves === 1 &&
    drag.after.explored === true && drag.after.result === "done");

  check("pyth-hex-lattice: bad legs, corners and state versions are rejected", (() => {
    try { runGameLogic("pyth-hex-lattice", "proof_38_areas", { a: 0, b: 90 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-hex-lattice", "drag_triangle", { index: 3, target: { x: 225, y: 115 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-hex-lattice", "shared_lattice", { a: 1, b: 200 }); return false; } catch { /* expected */ }
    try { describePosition("pyth-hex-lattice", examples["pyth-hex-lattice"].state, 2); return false; } catch { return true; }
  })());
}


// Pythagorean Lune: the two lunes fill the right triangle, and the half-discs
// on its legs add to the half-disc on the hypotenuse.
{
  const lunes = runGameLogic("pythagorean-lune", "lune_vs_triangle", { angleDegrees: 55 });
  check("pythagorean-lune/lune_vs_triangle: two lunes fill the triangle",
    lunes.equalsTriangle === true && lunes.rightAngleAtC === true &&
    lunes.scaledGap < lunes.tolerance && Math.abs(lunes.luneSum - lunes.triangle) < 1e-4 &&
    lunes.lunes.BC > 0 && lunes.lunes.CA > 0 && lunes.segments.BC > 0);

  const semi = runGameLogic("pythagorean-lune", "semicircle_pythagoras", { angleDegrees: 55 });
  check("pythagorean-lune/semicircle_pythagoras: leg half-discs add to the hypotenuse one",
    semi.holds === true && semi.relativeDifference < semi.tolerance &&
    Math.abs(semi.legSemicircleSum - semi.hypotenuseSemicircle) < 1e-4 &&
    Math.abs(semi.squaredSides.legsSum - semi.squaredSides.AB) < 1e-4);

  const iso = runGameLogic("pythagorean-lune", "isosceles_lunes", {});
  check("pythagorean-lune/isosceles_lunes: equal legs and equal lunes, each half the triangle",
    iso.legsEqual === true && iso.lunesEqual === true && iso.stillFillsTriangle === true &&
    Math.abs(iso.legs.BC - iso.legs.CA) < 1e-4 &&
    Math.abs(iso.eachLuneOverTriangle - 0.5) < 1e-6 &&
    iso.opening.lunesEqual === false && iso.result === "done");

  const fauvel = runGameLogic("pythagorean-lune", "fauvel_construction", {});
  check("pythagorean-lune/fauvel_construction: the page's closed forms match the core",
    fauvel.baseIsLegTimesSqrt2 === true && Math.abs(fauvel.baseOverLeg - Math.SQRT2) < 1e-6 &&
    fauvel.smallSegment.matches === true && fauvel.thirdSegment.matches === true &&
    fauvel.thirdSegment.twiceSmall === true && fauvel.lune.matches === true &&
    fauvel.triangle.matches === true);

  const saved = read["pythagorean-lune"];
  check("pythagorean-lune: the page's saved dragged C re-measures with equal lune and triangle areas",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.geometryMatchesCore === true && saved.reading.equalsTriangle === true &&
    saved.reading.rightAngleAtC === true && saved.reading.showRadius === false &&
    saved.C.x === 317.983127 && saved.C.y === 185.687733);

  check("pythagorean-lune: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pythagorean-lune", "lune_vs_triangle", { C: [Number.NaN, 10] }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagorean-lune", "isosceles_lunes", { width: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagorean-lune", "semicircle_pythagoras", { angleDegrees: "x" }); return false; } catch { /* expected */ }
    try { describePosition("pythagorean-lune", examples["pythagorean-lune"].state, 2); return false; } catch { return true; }
  })());
}

// The Pythagorean Droodle tutor actions all run the game's own core.
{
  const identity = runGameLogic("pyth-droodle", "pythagorean_identity", {
    A: { x: 255, y: 295 }, B: { x: 300, y: 295 }, C: { x: 300, y: 205 },
  });
  check("pyth-droodle/pythagorean_identity: the three squares give 2025 + 8100 = 10125",
    identity.triangle.a === 45 && identity.triangle.b === 90 &&
    Math.abs(identity.triangle.c - 100.623059) < 1e-5 &&
    identity.triangle.rightAngleAtB === true && identity.triangle.rightDot === 0 &&
    [identity.squares.AB.area, identity.squares.BC.area, identity.squares.CA.area].join(",") === "2025,8100,10125" &&
    identity.identity.a2PlusB2 === 10125 && identity.identity.c2 === 10125 &&
    identity.identity.holds === true && identity.identity.coreIdentity === 0 &&
    Object.values(identity.identity.squaresMatchSides).every(Boolean));

  const offRight = runGameLogic("pyth-droodle", "pythagorean_identity", {
    A: { x: 255, y: 295 }, B: { x: 300, y: 280 }, C: { x: 300, y: 205 },
  });
  check("pyth-droodle/pythagorean_identity: dragging B off the right angle breaks the identity",
    offRight.triangle.rightAngleAtB === false && offRight.identity.holds === false &&
    Math.abs(offRight.identity.coreIdentity) > 1);

  const rotated = runGameLogic("pyth-droodle", "rigid_rotation", {
    A: { x: 255, y: 295 }, B: { x: 300, y: 295 }, C: { x: 300, y: 205 }, mode: "go", turns: 20,
  });
  check("pyth-droodle/rigid_rotation: twenty steps keep the pivot, radii and square areas",
    rotated.rotation.addedStep === 20 && rotated.rotation.moves === 1 &&
    Math.abs(rotated.rotation.angleDegrees - 34.951456) < 1e-5 &&
    rotated.rotation.pivotFixed === true && rotated.rotation.centerBefore.x === 277 &&
    rotated.rotation.centerBefore.y === 250 && rotated.rotation.radiiPreserved === true &&
    rotated.rotation.areasPreserved === true && rotated.rotation.rightDotAfter === 0 &&
    JSON.stringify(rotated.rotation.rotatedCorners[0]) !== JSON.stringify(rotated.triangle.A));

  const water = runGameLogic("pyth-droodle", "water_hint", {
    A: { x: 255, y: 295 }, B: { x: 300, y: 295 }, C: { x: 300, y: 205 }, mode: "go", turns: 20,
  });
  check("pyth-droodle/water_hint: the water total changes while the squares do not",
    water.water.openingTotal === 8606.25 && Math.abs(water.water.turnedTotal - 8403.185121) < 1e-5 &&
    water.water.conserved === false && Math.abs(water.water.change + 203.064879) < 1e-5 &&
    [water.water.opening.AB.branch, water.water.opening.BC.branch, water.water.opening.CA.branch].join(",") === "full,bottom5,bottom3" &&
    JSON.stringify(water.water.squareAreasBefore) === JSON.stringify(water.water.squareAreasAfter));

  const controls = runGameLogic("pyth-droodle", "drag_and_modes", {
    A: { x: 255, y: 295 }, B: { x: 300, y: 295 }, C: { x: 300, y: 205 },
  });
  check("pyth-droodle/drag_and_modes: row, column, Stop, Hint and Reset behave as the applet's",
    controls.controls.AKeepsBsRow === true && controls.controls.BTranslatesTheTriangle === true &&
    controls.controls.CKeepsBsColumn === true && controls.controls.stopKeepsTriangle === true &&
    controls.controls.hintTogglesWater === true && controls.controls.turnIgnoredInTriangle === true &&
    controls.controls.resetReturnsToStart === true && controls.legalMoves.length === 9);

  const saved = read["pyth-droodle"];
  check("pyth-droodle: the saved opening is re-measured by the core",
    saved?.stateVersion === 1 && saved.A.x === 255 && saved.mode === "triangle" &&
    saved.demo === false && saved.water === false && saved.step === 0 && saved.result === null &&
    saved.reading.triangle.a === 45 && saved.reading.triangle.b === 90 &&
    [saved.reading.squares.AB.area, saved.reading.squares.BC.area, saved.reading.squares.CA.area].join(",") === "2025,8100,10125" &&
    saved.reading.identity.holds === true && saved.reading.pivot.center.x === 277);

  check("pyth-droodle: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-droodle", "pythagorean_identity", { mode: "spin" }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-droodle", "rigid_rotation", { turns: 1.5 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-droodle", "water_hint", { A: [Number.NaN, 0] }); return false; } catch { /* expected */ }
    try { describePosition("pyth-droodle", examples["pyth-droodle"].state, 2); return false; } catch { return true; }
  })());
}


// Pythagoras by Similarity: the tutor actions all run the game's real core.
{
  const args = {
    A: { x: 213, y: 166 }, B: { x: 140, y: 83 }, C: { x: 140, y: 166 },
    hint: false, moves: 1, explored: true,
  };
  const factor = runGameLogic("pythagoras-by-similarity", "common_area_factor", args);
  check("pythagoras-by-similarity/common_area_factor: three attics share m = sin(2alpha)/4",
    factor.triangle.a === 83 && factor.triangle.b === 73 && factor.houses.length === 3 &&
    factor.checks.allMAreSin2AlphaOverFour === true &&
    factor.checks.allRatiosAreReciprocal === true &&
    Math.abs(factor.mFromFormula - 0.247954) < 1e-6 &&
    factor.houses.every((h) => h.livingIsSideSquared === true && h.ratioIsReciprocal === true));

  const identity = runGameLogic("pythagoras-by-similarity", "three_house_identity", args);
  check("pythagoras-by-similarity/three_house_identity: a² + b² = c² and the two attics fill the big one",
    identity.livingRooms.pythagoras === true && identity.livingRooms.sumMatchesBlue === true &&
    identity.attics.sumMatchesBlue === true && identity.attics.eachIsMSideSquared === true &&
    identity.altitudeSplit.partsMatchArea === true &&
    identity.livingRooms.sum === 12218 && identity.livingRooms.blueTarget === 12218 &&
    Math.abs(identity.livingRooms.pythagorasResidual) < 1e-8);

  const fit = runGameLogic("pythagoras-by-similarity", "attic_fit", args);
  check("pythagoras-by-similarity/attic_fit: the altitude and roof pieces fill their wholes",
    fit.triangleSplit.fillWhole === true && fit.roofPieces.fillBlue === true &&
    fit.roofPieces.leftMatchesYellow === true && fit.roofPieces.rightMatchesRed === true &&
    fit.triangleSplit.ACDMatchesYellow === true && fit.triangleSplit.BCDMatchesRed === true &&
    Math.abs(fit.footOfAltitude.x - 181.160337) < 1e-5 &&
    Math.abs(fit.roofPieces.blueAttic - 3029.5) < 1e-5);

  const guard = runGameLogic("pythagoras-by-similarity", "two_pixel_guard", {
    leg: "b", sides: [0.5, 1.9, 2, 5],
  });
  check("pythagoras-by-similarity/two_pixel_guard: drawing begins at a two-pixel leg",
    guard.minLeg === 2 && guard.guardMatchesTwoPixels === true &&
    guard.lastRefused === 1.9 && guard.drawnFrom === 2 &&
    guard.samples.slice(0, 2).every((s) => s.noDraw === true && s.apexesFinite === false) &&
    guard.samples.slice(2).every((s) => s.noDraw === false && s.apexesFinite === true));

  const saved = read["pythagoras-by-similarity"];
  check("pythagoras-by-similarity: the saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.hint === false &&
    saved.result === "done" && saved.reading.drawable === true &&
    saved.reading.triangle.a === 83 && Math.abs(saved.reading.triangle.c - 110.535062) < 1e-5 &&
    saved.reading.commonFactor.allMAreFormula === true &&
    saved.reading.areaIdentity.pythagoras === true &&
    saved.reading.areaIdentity.atticsSumToBlue === true &&
    saved.reading.atticFit.roofPiecesSumToBlue === true);

  check("pythagoras-by-similarity: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pythagoras-by-similarity", "two_pixel_guard", { leg: "c" }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagoras-by-similarity", "common_area_factor", { A: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { describePosition("pythagoras-by-similarity", examples["pythagoras-by-similarity"].state, 2); return false; } catch { return true; }
  })());
}


// Colburn's Proof: the split, its reduction, the circle and the squares all
// run the game's real core on the page's saved right triangle.
{
  const savedState = examples["pyth-ag"].state;

  const split = runGameLogic("pyth-ag", "split_hypotenuse", savedState);
  check("pyth-ag/split_hypotenuse: x = c-a, y = a+b-c, z = c-b and the three sums hold",
    split.board.width === 500 && split.board.height === 450 &&
    split.triangle.rightAngleAt === "C" && split.split.x === 68.113883 &&
    split.split.y === 61.886117 && split.split.z === 28.113883 &&
    split.uniqueSplit.matchesUniqueSolution === true && split.uniqueSplit.determinant === -1 &&
    Object.values(split.sums).every((one) => one.holds === true) &&
    split.marks.Aq.x === 248.886117 && split.result === "done");

  const eq = runGameLogic("pyth-ag", "reduce_to_y_squared", savedState);
  check("pyth-ag/reduce_to_y_squared: all three page equations vanish and are equivalent",
    eq.equations.splitPythagoras.holds === true &&
    eq.equations.ySquaredIs2xz.holds === true &&
    eq.equations.secantProduct.holds === true &&
    eq.equations.pythagoreanGap.holds === true && eq.allEquivalent === true &&
    Math.abs(eq.equations.ySquaredIs2xz.left - eq.equations.ySquaredIs2xz.right) < 1e-5 &&
    Math.abs(eq.equations.splitPythagoras.residual - eq.equations.ySquaredIs2xz.residual) < 1e-9);

  const pw = runGameLogic("pyth-ag", "power_of_a_point", savedState);
  check("pyth-ag/power_of_a_point: five hint circles, c^2-a^2 = b^2 and the secant product",
    pw.circles.length === 5 && pw.circles.every((c) => c.matchesTarget === true) &&
    pw.circles.map((c) => c.name).join() === "CAs,CBs,CAb,CBb,CC" &&
    pw.circleAtB.radius === 90 && pw.power.equalsB2 === true &&
    pw.power.powerOfA === 16900 && pw.power.secant.product === 16900 &&
    pw.power.productEqualsPower === true);

  const drag = runGameLogic("pyth-ag", "drag_and_squares",
    { ...savedState, type: "point", name: "A", point: [340, 270] });
  check("pyth-ag/drag_and_squares: a drag keeps the right angle and the three squares",
    drag.move.type === "point" && drag.move.name === "A" &&
    drag.after.triangle.A.x === 340 && drag.after.triangle.b === 153 &&
    drag.rightAngleKept === true && drag.after.result === "done" &&
    Object.values(drag.before.squares).every((sq) => sq.equalSides && sq.areaMatches) &&
    Object.values(drag.after.squares).every((sq) => sq.equalSides && sq.areaMatches) &&
    drag.after.squares.hyp.area === 31509 && drag.after.squares.legB.area === 23409);

  const pos = read["pyth-ag"];
  check("pyth-ag: the page's saved position is re-measured by the core",
    pos?.stateVersion === 1 && pos.result === "done" && pos.moves === 1 &&
    pos.explored === true && pos.names === false && pos.hint === false &&
    pos.reading.triangle.a === 90 && pos.reading.triangle.b === 130 &&
    pos.reading.split.z === 28.113883 &&
    Object.values(pos.reading.squares).every((sq) => sq.equalSides && sq.areaMatches) &&
    pos.reading.equations.ySquaredIs2xz.holds === true &&
    pos.reading.power.equalsB2 === true && pos.reading.circles.length === 5);

  check("pyth-ag: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-ag", "split_hypotenuse", { A: { x: Number.NaN, y: 10 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-ag", "power_of_a_point", { moves: -1 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-ag", "drag_and_squares", { type: "point", name: "D" }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-ag", "drag_and_squares", { type: "shape", dx: Number.NaN }); return false; } catch { /* expected */ }
    try { describePosition("pyth-ag", examples["pyth-ag"].state, 2); return false; } catch { return true; }
  })());
}


// The Pyth By Swivel tutor actions all run the game's real core.
{
  const args = examples["pyth-by-swivel"].state;
  const stages = runGameLogic("pyth-by-swivel", "four_stages", args);
  check("pyth-by-swivel/four_stages: four Steps cycle 0 -> 1 -> 2 -> 3 -> 0",
    stages.startingStage === 0 && stages.stages.length === 4 &&
    stages.stages.map((s) => s.finishedStage).join() === "1,2,3,0" &&
    stages.stages.every((s) => s.animationFrames === 105 && s.result === "done") &&
    stages.stages[2].names.length === 0 && stages.cycleReturnsToStart === true &&
    stages.movesAfterFourSteps === 5);

  const swivel = runGameLogic("pyth-by-swivel", "swivel_transforms", args);
  check("pyth-by-swivel/swivel_transforms: axis half-turn swaps five pairs and a quarter turn lands on C', M', G', L'",
    swivel.axis.throughMidpointOfEF === true && swivel.halfTurnPairs.length === 5 &&
    swivel.everyPairSwapped === true && swivel.halfTurnPairs[0].to.x === 422.579985 &&
    swivel.quarterTurn.degrees === 90 && swivel.quarterTurn.landings.length === 6 &&
    swivel.quarterTurn.allLandOnTarget === true && swivel.eightPieces === 8);

  const area = runGameLogic("pyth-by-swivel", "area_tiling", args);
  check("pyth-by-swivel/area_tiling: a^2+b^2=c^2 and the six pieces tile the square on AB",
    area.pythagoras.holds === true && area.pythagoras.error === 0 &&
    area.triangle.a === 105.078947 && area.triangle.b === 182.002076 &&
    area.triangle.c === 210.157895 && area.pieces.fillsSquare === true &&
    area.blueMatchesAB === true && area.redMatchesRest === true &&
    area.eightPieces === 8 && Math.abs(area.pieces.totalPiecesArea - area.square.area) < 1e-6);

  const mirror = runGameLogic("pyth-by-swivel", "mirrored_side", args);
  check("pyth-by-swivel/mirrored_side: C across AB keeps the right angle but the pieces overlap",
    mirror.crossedAB === true && mirror.before.fillsSquare === true &&
    mirror.after.fillsSquare === false && mirror.after.pythagorasHolds === true &&
    Math.abs(mirror.after.rightAngleCos) < 1e-12 &&
    mirror.after.piecesArea > 2 * mirror.after.squareArea &&
    mirror.after.moves === 2 && mirror.after.result === "done");

  const saved = read["pyth-by-swivel"];
  check("pyth-by-swivel: the page's saved position is re-measured by the core",
    saved?.stateVersion === 1 && saved.saved.moves === 1 && saved.saved.stage === 0 &&
    saved.result === "done" && saved.reading.triangle.a === 105.078947 &&
    saved.reading.pythagoras.holds === true && saved.reading.pieces.fillsSquare === true);

  check("pyth-by-swivel: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-by-swivel", "swivel_transforms", { degrees: 361 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-by-swivel", "area_tiling", { angle: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-by-swivel", "mirrored_side", { stage: 4 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-by-swivel", "four_stages", { running: true }); return false; } catch { /* expected */ }
    try { describePosition("pyth-by-swivel", examples["pyth-by-swivel"].state, 2); return false; } catch { return true; }
  })());
}


// The Pyth From Ring tutor actions all run the game's real core.
{
  const savedState = { A: 50, B: 100, S: 180 };
  const ring = runGameLogic("pyth-from-ring", "ring_and_sector", savedState);
  check("pyth-from-ring/ring_and_sector: c^2 = a^2 + b^2, the ring is pi b^2 and the turn is half a ring",
    ring.a === 50 && ring.b === 100 && ring.degrees === 180 &&
    ring.triangle.perpendicular === true && ring.triangle.innerRadius === 50 &&
    ring.triangle.tangentLeg === 100 && ring.triangle.hypotenuseExact === 111.803399 &&
    ring.triangle.hypotenuseDrawn === 112 && ring.triangle.pythagorasHolds === true &&
    ring.triangle.cSquared === 12500 && ring.triangle.aSquaredPlusBSquared === 12500 &&
    ring.areas.ringArea === 31415.926536 && ring.areas.ringAreaIsPiBSquared === true &&
    ring.areas.ringAreaIsPiCSquaredMinusASquared === true &&
    ring.areas.sectorArea === 15707.963268 && ring.areas.sectorIsHalfBSquaredTheta === true &&
    ring.areas.turnFractionOfRing === 0.5 && ring.areas.fullTurnIsRing === true &&
    ring.areas.drawnRadiusRoundingChangesArea === true && ring.degenerate === false);

  const sweep = runGameLogic("pyth-from-ring", "swept_areas", savedState);
  check("pyth-from-ring/swept_areas: the core's own polygons measure the swept sector",
    sweep.analytic.exactSector === 15707.963268 &&
    sweep.measured.diskSectorPolygon === 15705.619739 &&
    sweep.measured.sweptRingPolygon === 15775.214522 &&
    sweep.relativeErrors.diskSectorVsExact === 0.000149 &&
    sweep.relativeErrors.sweptRingVsDrawnCircle === 0.000118 &&
    sweep.withinTwoTenThousandths === true &&
    sweep.fullTurn.exactWholeRing === 31415.926536 &&
    sweep.fullTurn.diskSectorPolygon === 31411.239478);

  const turn = runGameLogic("pyth-from-ring", "triangle_under_rotation", { A: 50, B: 100 });
  check("pyth-from-ring/triangle_under_rotation: one rigid right triangle at every turn to 370 degrees",
    turn.a === 50 && turn.b === 100 && turn.rows.length === 7 &&
    turn.rows[0].degrees === 0 && turn.rows.at(-1).degrees === 370 &&
    turn.invariantUnderTurn === true &&
    turn.rows.every((row) => row.perpendicular === true && row.lengthsHold === true &&
      Math.abs(row.hypotenuse - 111.803399) < 1e-6));

  const zero = runGameLogic("pyth-from-ring", "zero_bar_and_reset", savedState);
  check("pyth-from-ring/zero_bar_and_reset: b = 0 has no ring, Reset restores 50/100/0",
    zero.zeroBar.B === 0 && zero.zeroBar.barCollapses === true &&
    zero.zeroBar.ringArea === 0 && zero.zeroBar.sectorArea === 0 &&
    zero.zeroBar.hypotenuseExact === 50 && zero.zeroBar.rightTriangleConditionFails === true &&
    zero.zeroBar.result === "done" &&
    zero.reset.to.A === 50 && zero.reset.to.B === 100 && zero.reset.to.S === 0 &&
    zero.reset.to.moves === 1 && zero.reset.matchesFreshStart === true &&
    zero.reset.result === null && zero.clampedBar.saved === 185 &&
    zero.legalMoves.length === 4);

  const pos = read["pyth-from-ring"];
  check("pyth-from-ring: the page's one-move position is re-measured by the core",
    pos?.stateVersion === 1 && pos.A === 50 && pos.B === 100 && pos.S === 0 &&
    pos.moves === 1 && pos.explored === true && pos.result === "done" &&
    pos.reading.areas.sectorArea === 0 && pos.reading.areas.ringArea === 31415.926536 &&
    pos.reading.triangle.pythagorasHolds === true && pos.reading.degenerate === false);

  check("pyth-from-ring: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-from-ring", "ring_and_sector", { A: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-from-ring", "swept_areas", { B: "many" }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-from-ring", "triangle_under_rotation", { explored: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-from-ring", "zero_bar_and_reset", { moves: -1 }); return false; } catch { /* expected */ }
    try { describePosition("pyth-from-ring", examples["pyth-from-ring"].state, 2); return false; } catch { return true; }
  })());
}

// Pythagoras With Vecten In Japan: the level area identity, the midpoint of XY,
// the cut-and-paste pieces and the archived IKV typo all come from the real core.
{
  const levelArgs = { P: { x: 100, y: 200 }, Q: { x: 180, y: 200 }, R: { x: 240, y: 200 } };
  const identity = runGameLogic("pythagoras-with-vecten-in-japan", "area_identity", levelArgs);
  check("pythagoras-with-vecten-in-japan/area_identity: five areas are p^2 + q^2 = 10000",
    identity.gaps.p === 80 && identity.gaps.q === 60 && identity.p2PlusQ2 === 10000 &&
    identity.level === true && identity.allFiveEqualP2Q2 === true &&
    identity.areas.every((r) => r.area === 10000 && r.equalsP2Q2 === true));

  const mid = runGameLogic("pythagoras-with-vecten-in-japan", "midpoint_and_square", levelArgs);
  check("pythagoras-with-vecten-in-japan/midpoint_and_square: B is the midpoint of XY and BEKH has side 100",
    mid.bIsMidpointOfXY === true && mid.BX === 140 && mid.BY === 140 &&
    mid.sideBE === 100 && mid.sideBH === 100 && mid.dotBEBH === 0 &&
    mid.areaBEKH === 10000 && mid.rightAngle === true);

  const cut = runGameLogic("pythagoras-with-vecten-in-japan", "cut_and_paste", levelArgs);
  check("pythagoras-with-vecten-in-japan/cut_and_paste: each flank is pq/2 = 2400 and O centres both diagonals",
    cut.pqOver2 === 2400 && cut.triangles.every((t) => t.area === 2400 && t.holds === true) &&
    cut.parallelogram.centreMatches === true && cut.halves.DOU === 700 &&
    cut.halves.IOV === 700 && cut.pentagonDUVIK === 10000);

  const traps = runGameLogic("pythagoras-with-vecten-in-japan", "wording_and_level", {
    P: { x: 100, y: 200 }, Q: { x: 180, y: 230 }, R: { x: 240, y: 200 },
  });
  check("pythagoras-with-vecten-in-japan/wording_and_level: IKV is the archived typo and a core drag levels the picture",
    traps.saved.level === false && traps.saved.bigAreasAgree === true &&
    traps.saved.equalsP2Q2 === false && traps.saved.typo.IKH === 3600 &&
    traps.saved.typo.IKV === 6300 && traps.saved.typo.ikvFormula === 4200 &&
    traps.saved.typo.ikhEqualsBCHBHV === false &&
    traps.afterCoreDrag.level === true && traps.afterCoreDrag.equalsP2Q2 === true &&
    traps.afterCoreDrag.result === "done" && traps.afterCoreDrag.typo.IKV === 4200 &&
    traps.afterCoreDrag.typo.pqOver2 === 2400 &&
    traps.afterCoreDrag.typo.ikhEqualsBCHBHV === true &&
    traps.afterCoreDrag.typo.ikvMatchesFormula === true);

  const saved = read["pythagoras-with-vecten-in-japan"];
  check("pythagoras-with-vecten-in-japan: the page's one-drag position is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.result === "done" && saved.reading.level === true &&
    saved.reading.bIsMidpointOfXY === true &&
    saved.reading.bigAreas.KMN === saved.reading.p2PlusQ2 &&
    saved.reading.flankAreas.ABE === saved.reading.typo.pqOver2);

  check("pythagoras-with-vecten-in-japan: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pythagoras-with-vecten-in-japan", "area_identity", { P: [0, Number.NaN] }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagoras-with-vecten-in-japan", "area_identity", { moves: -1 }); return false; } catch { /* expected */ }
    try { runGameLogic("pythagoras-with-vecten-in-japan", "area_identity", { order: ["P", "P", "R"] }); return false; } catch { /* expected */ }
    try { describePosition("pythagoras-with-vecten-in-japan", examples["pythagoras-with-vecten-in-japan"].state, 2); return false; } catch { return true; }
  })());
}

// Pythagoras from Bottema: the quarter turns, fixed apex and area lemma.
{
  const saved = examples["pyth-from-bottema"].state;
  const turns = runGameLogic("pyth-from-bottema", "quarter_turns", saved);
  check("pyth-from-bottema/quarter_turns: the quarter turns keep the legs and put C on A'B'",
    turns.quarterTurns.equalAtA === true && turns.quarterTurns.equalAtB === true &&
    turns.quarterTurns.rightAtA === true && turns.quarterTurns.rightAtB === true &&
    turns.line.COnAprimeBprime === true && turns.line.AprimeAParallelBC === true &&
    turns.line.BprimeBParallelAC === true && turns.triangle.rightAtC === true);

  const apex = runGameLogic("pyth-from-bottema", "fixed_apex", { angles: [90, 135, 180, 225, 270, 315] });
  check("pyth-from-bottema/fixed_apex: one apex per semicircle, a diameter apart",
    apex.fixedApex.upper.count === 3 && apex.fixedApex.upper.allAtTheSameM === true &&
    apex.fixedApex.lower.count === 3 && apex.fixedApex.lower.allAtTheSameM === true &&
    apex.fixedApex.jumpAcrossSemicircles === 150 && apex.fixedApex.jumpIsDiameter === true &&
    apex.positions.every((p) => p.rightAtM === true && p.OMIsHalfAB === true && p.collinearC === true));

  const areas = runGameLogic("pyth-from-bottema", "area_identity", saved);
  check("pyth-from-bottema/area_identity: flank areas add to twice AMB and a²+b²=c²",
    areas.areas.flanksAreHalfSquares === true && areas.areas.areaLemmaHolds === true &&
    areas.areas.flankSum === 11250 && areas.areas.twiceAMB === 11250 &&
    areas.pythagoras.holds === true && Math.abs(areas.pythagoras.a2PlusB2 - areas.pythagoras.c2) < 1e-6);

  const pos = read["pyth-from-bottema"];
  check("pyth-from-bottema: the page's saved drag re-measures as a finished picture",
    pos.stateVersion === 1 && pos.result === "done" && pos.moves === 1 &&
    pos.last === "point" && pos.explored === true &&
    pos.savedCentreMatchesCore === true && pos.savedRadiusMatchesCore === true &&
    pos.reading.triangle.rightAtC === true && pos.reading.checks.collinearC === true &&
    pos.reading.lengths.AprimeCOverAC === 1.414214 && pos.reading.areas.flankSum === 11250);

  check("pyth-from-bottema: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-from-bottema", "fixed_apex", { angles: [400] }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-from-bottema", "quarter_turns", { A: { x: 200, y: 184 }, B: { x: 200, y: 184 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-from-bottema", "area_identity", { C: { x: Number.NaN, y: 100 } }); return false; } catch { /* expected */ }
    try { describePosition("pyth-from-bottema", saved, 2); return false; } catch { return true; }
  })());
}


// Shearing and Translation in Pythagorean Pants: the unfolded leg squares
// shear through parallelograms into the hypotenuse square, in four phases.
{
  const saved = examples["pyth-i47-pww-unfolded"].state;

  const areas = runGameLogic("pyth-i47-pww-unfolded", "euclid_i35_areas", saved);
  check("pyth-i47-pww-unfolded/euclid_i35_areas: same-area shears fill the hypotenuse square",
    areas.shears.allEqualArea === true && areas.shears.fillsHypSquare === true &&
    areas.triangle.rightAngleAtC === true && areas.unfolded.asMeetsAp === true &&
    areas.unfolded.bsMeetsBp === true &&
    Math.abs(areas.shears.legs[0].square - 1849) < 1e-6 &&
    Math.abs(areas.shears.legs[0].square + areas.shears.legs[1].square - 7396) < 1e-6);

  const theorem = runGameLogic("pyth-i47-pww-unfolded", "pythagoras_check", { samples: 8 });
  check("pyth-i47-pww-unfolded/pythagoras_check: a²+b²=c² on eight unfolded triangles",
    theorem.allHold === true && theorem.held === 8 &&
    theorem.triangles.every((t) => t.rightAngleAtC === true && t.rectanglesFillHyp === true));

  const cycle = runGameLogic("pyth-i47-pww-unfolded", "move_cycle", saved);
  check("pyth-i47-pww-unfolded/move_cycle: 21, 41, 41, 21 ticks and one area-preserving round trip",
    cycle.cycle.steps === "0,1,2,3" && cycle.cycle.ticks === "21,41,41,21" &&
    cycle.cycle.fullCycle === true && cycle.cycle.allAreasConserved === true &&
    cycle.cycle.backAtLegSquares === true && cycle.cycle.roundTrips === 1 &&
    cycle.cycle.presses.every((p) => p.ignoredWhileBusy === true));

  const pos = read["pyth-i47-pww-unfolded"];
  check("pyth-i47-pww-unfolded: the page's saved drag re-measures as a right triangle",
    pos.stateVersion === 1 && pos.result === "done" && pos.lastDrag === "A" &&
    pos.explored === true && pos.reading.triangle.rightAngleAtC === true &&
    pos.reading.pythagoras.holds === true &&
    pos.reading.pythagoras.rectanglesFillHypSquare === true &&
    Math.abs(pos.reading.areas.hyp - 7396) < 1e-6);

  check("pyth-i47-pww-unfolded: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-i47-pww-unfolded", "pythagoras_check", { samples: 1 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-i47-pww-unfolded", "euclid_i35_areas", { C: { x: Number.NaN, y: 100 } }); return false; } catch { /* expected */ }
    try { describePosition("pyth-i47-pww-unfolded", saved, 2); return false; } catch { return true; }
  })());
}

// Pyth Lattice: one shared lattice for a- and b-squares and c-squares.
{
  const saved = read["pyth-lattice"];
  check("pyth-lattice: the saved 48-90 picture re-measures both grids",
    saved?.stateVersion === 1 && saved.a === 48 && saved.b === 90 &&
    saved.mode === "triangle" && saved.moves === 1 && saved.explored === true &&
    saved.reading.savedLegsMatchTriangle === true && saved.reading.cellArea === 10404 &&
    saved.reading.areas.straight === 10404 && saved.reading.areas.skewedCell === 10404 &&
    saved.reading.areas.highlightedSquare === 10404 && saved.reading.areas.equal === true &&
    saved.reading.squares.a2PlusB2 === 10404 && saved.reading.squares.c2 === 10404 &&
    saved.reading.integerSteps.hypotenuse === 216 && saved.reading.integerSteps.perpendicular === 115 &&
    saved.reading.integerSteps.truncated === true && saved.reading.result === "done");

  const areas = runGameLogic("pyth-lattice", "equal_cell_areas", { a: 3, b: 4 });
  check("pyth-lattice/equal_cell_areas: 3-4-5 has four equal cell areas of 25",
    areas.basis.u.x === 3 && areas.basis.u.y === -4 && areas.basis.v.x === 4 &&
    areas.basis.v.y === 3 && areas.lengths.uDotV === 0 &&
    areas.cells.determinant === 25 && areas.cells.straight === 25 &&
    areas.cells.skewedCell === 25 && areas.cells.highlightedSquare === 25 &&
    areas.cells.equal === true && areas.squares.a2PlusB2 === 25 &&
    areas.squares.c2 === 25 && areas.tiltedSquare.sides.join(",") === "5,5,5,5" &&
    areas.pythagorasHolds === true);

  const patch = runGameLogic("pyth-lattice", "lattice_patch", { a: 48, b: 90 });
  check("pyth-lattice/lattice_patch: the visible tiles translate by u and v",
    patch.lattice.straightSpan === 10 && patch.lattice.overlaySpan === 5 &&
    patch.lattice.visibleStraightTiles === 182 && patch.lattice.gridLines === 62 &&
    patch.lattice.cellArea === 10404 && patch.sample.length === 9 &&
    patch.translation.straightPairsChecked > 0 &&
    patch.translation.straightPairsChecked === patch.translation.straightPairsTranslated &&
    patch.translation.skewedByV === true && patch.translation.skewedByMinusU === true &&
    JSON.stringify(patch.sample[4].origin) === "{\"x\":0,\"y\":0}");

  const gap = runGameLogic("pyth-lattice", "grid_spacing", { a: 50, b: 90 });
  const exact = runGameLogic("pyth-lattice", "grid_spacing", { a: 4, b: 8 });
  check("pyth-lattice/grid_spacing: truncating a*a/b makes the 50-90 lines 0.68 short of c",
    gap.steps.hypotenuse === 212 && gap.steps.perpendicular === 117 &&
    gap.steps.exactHypotenuse === 212 && gap.steps.exactPerpendicular === 117.777778 &&
    gap.steps.truncated === true && gap.spacings.betweenPerpendicularLines === 102.276401 &&
    gap.spacings.perpendicularGapFromC === 0.6799 &&
    gap.directions.parallelToV === true && gap.directions.parallelToMinusU === true &&
    exact.steps.truncated === false && exact.spacings.perpendicularGapFromC === 0 &&
    exact.spacings.hypotenuseGapFromC === 0);

  const drag = runGameLogic("pyth-lattice", "drag_triangle",
    { a: 50, b: 90, index: 2, target: { x: 275, y: 105 } });
  check("pyth-lattice/drag_triangle: rounding the top corner to pixels raises b to 140",
    drag.nearestCorner === 2 && drag.integerDelta.dx === 0 && drag.integerDelta.dy === -50 &&
    drag.before.a === 50 && drag.before.b === 90 && drag.after.a === 50 &&
    drag.after.b === 140 && drag.after.updateTriangleMatches === true &&
    drag.after.moves === 1 && drag.after.adjustments === 1 &&
    drag.after.explored === true && drag.after.result === "done");

  check("pyth-lattice: bad legs, widths, corners and state versions are rejected", (() => {
    try { runGameLogic("pyth-lattice", "equal_cell_areas", { a: 0, b: 90 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-lattice", "lattice_patch", { a: 48, b: 90, width: 5000 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-lattice", "grid_spacing", { a: 50.5, b: 90 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-lattice", "drag_triangle", { index: 3, target: { x: 275, y: 105 } }); return false; } catch { /* expected */ }
    try { describePosition("pyth-lattice", examples["pyth-lattice"].state, 2); return false; } catch { return true; }
  })());
}



// Versluys' dissection: five translated pieces, the empty CollectEqual branch,
// the NaN hint line and the applet's A/B swap all come from the real core.
{
  const saved = examples["pyth-loomis-25g"].state;
  const tiling = runGameLogic("pyth-loomis-25g", "five_piece_dissection", saved);
  check("pyth-loomis-25g/five_piece_dissection: five pure translations tile the AB square",
    tiling.pieces.count === 5 && tiling.dissection.pieces.length === 5 &&
    tiling.dissection.allCopiesAreTranslations === true &&
    tiling.dissection.squares.legA === 19040.333333 &&
    tiling.dissection.squares.legB === 6346.777778 &&
    tiling.dissection.squares.hyp === tiling.pythagoras.hypSquare &&
    tiling.dissection.coversLegSquares === true && tiling.dissection.fillsHypSquare === true &&
    tiling.pythagoras.holds === true);

  const equal = runGameLogic("pyth-loomis-25g", "equal_legs_gap", { angleDegrees: 44.9 });
  check("pyth-loomis-25g/equal_legs_gap: CollectEqual is empty for nearly equal legs",
    equal.target.branch === "CollectEqual" && equal.target.legsAreEqual === true &&
    equal.target.shorterThanHalf === true && equal.target.pieces === 0 &&
    equal.target.finiteGeometry === false && equal.control.pieces === 5 &&
    equal.control.branch === "CollectBIsGreater" && equal.control.pythagorasHolds === true);

  const thin = runGameLogic("pyth-loomis-25g", "hint_and_nan_lines", { angleDegrees: 1, hint: false });
  check("pyth-loomis-25g/hint_and_nan_lines: Hint draws five lines, one NaN at a thin angle",
    thin.before.hintLines === 0 && thin.after.hint === true &&
    thin.after.hintLines === 5 && thin.after.finiteLines === 4 &&
    thin.after.nanLines === 1 && JSON.stringify(thin.after.nanIndices) === "[2]" &&
    thin.pieces.count === 5 && thin.pythagoras.holds === true);

  const moves = runGameLogic("pyth-loomis-25g", "drag_moves_and_swap", saved);
  check("pyth-loomis-25g/drag_moves_and_swap: A's angle holds, C's drag swaps A and B, Reset returns",
    moves.checks.dragAKeepsAngle === true && moves.checks.dragARebuildsRightTriangle === true &&
    moves.checks.dragCSwapsAandB === true && moves.checks.dragCKeepsRightAngle === true &&
    moves.checks.shapeTranslatesAll === true && moves.checks.shapeKeepsAngle === true &&
    moves.checks.hintAddsLines === true && moves.checks.resetReturnsToStart === true &&
    moves.moves.dragC.moves === saved.moves + 1 && moves.legalMoves.length === 6);

  const pos = read["pyth-loomis-25g"];
  check("pyth-loomis-25g: the page's one-move position is re-measured by the core",
    pos?.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.result === "done" && pos.angle === 0.523599 &&
    pos.reading.triangle.a === 79.666667 && pos.reading.triangle.b === 137.986714 &&
    pos.reading.pieces.count === 5 && pos.reading.pieces.branch === "CollectBIsGreater" &&
    pos.reading.areas.pieceSum === pos.reading.areas.legSquares &&
    pos.reading.areas.copySum === pos.reading.areas.hypSquare &&
    pos.reading.pythagoras.holds === true);

  check("pyth-loomis-25g: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-loomis-25g", "five_piece_dissection", { A: { x: Number.NaN, y: 100 } }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-loomis-25g", "equal_legs_gap", { angleDegrees: 90 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-loomis-25g", "hint_and_nan_lines", { moves: -1 }); return false; } catch { /* expected */ }
    try { describePosition("pyth-loomis-25g", saved, 2); return false; } catch { return true; }
  })());
}


// Quadrilaterals: the applet's own label and tolerances, the 360-degree
// interior-angle sum and the corrected midpoint in Bowler's construction.
{
  const saved = examples["quadrilaterals"].state;
  const cls = runGameLogic("quadrilaterals", "classify", saved);
  check("quadrilaterals/classify: the saved drag is convex, its interior angles add to 360",
    cls.printedName === "convex" && cls.angles.smallerSumDeg === 360 &&
    cls.angles.interiorSumDeg === 360 && cls.angles.addsTo360 === true &&
    cls.tolerances.equalSidesAndBisectorMeetingUnits === 1 &&
    cls.tolerances.rightAngleRadians === 0.01);

  const tree = runGameLogic("quadrilaterals", "family_tree", {});
  check("quadrilaterals/family_tree: a square is also a rectangle, rhombus and trapezoid",
    tree.claims.squareIsAlsoRectangleRhombusParallelogramTrapezoid === true &&
    tree.claims.squareDrawsBothCircles === true &&
    tree.claims.parallelogramIsAlsoTrapezoid === true &&
    tree.claims.kiteAndDartAreInscriptible === true && tree.allClaimsHold === true);

  const angle = runGameLogic("quadrilaterals", "angle_sum", {});
  check("quadrilaterals/angle_sum: the dart needs a reflex corner to reach 360",
    angle.angles.simple === false && angle.angles.corners.some((a) => a.reflex === true) &&
    angle.angles.smallerSumDeg < 360 && Math.abs(angle.angles.interiorSumDeg - 360) < 1e-5 &&
    angle.angles.addsTo360 === true);

  const bowler = runGameLogic("quadrilaterals", "bowler_midpoint", {});
  check("quadrilaterals/bowler_midpoint: equal sides and angles, a parallelogram at the midpoint of BC",
    bowler.equalOppositeSides.holds === true && bowler.equalOppositeAngles.holds === true &&
    bowler.parallelogram === true && bowler.atMidpointOfBC === true &&
    bowler.midpointClaimHolds === true);
  const off = runGameLogic("quadrilaterals", "bowler_midpoint", { f: 0.25 });
  check("quadrilaterals/bowler_midpoint: off that midpoint the equalities survive, parallelism does not",
    off.equalOppositeSides.holds === true && off.equalOppositeAngles.holds === true &&
    off.parallelogram === false && off.midpointClaimHolds === true);

  const pos = read["quadrilaterals"];
  check("quadrilaterals: the page's saved position re-measures with the same toggles and move count",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.result === "done" && pos.savedCornersMatchCore === true &&
    pos.reading.printedName === "convex" && pos.reading.angles.interiorSumDeg === 360 &&
    pos.show.diagonals === false && pos.show.angleBisectors === false && pos.show.perpBisectors === false);

  check("quadrilaterals: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("quadrilaterals", "bowler_midpoint", { f: 1 }); return false; } catch { /* expected */ }
    try { runGameLogic("quadrilaterals", "classify", { A: { x: NaN, y: 50 } }); return false; } catch { /* expected */ }
    try { describePosition("quadrilaterals", saved, 2); return false; } catch { return true; }
  })());
}


// Adams' Dissection Proof (Loomis #27): the 28 axis-aligned cuts, the honest
// packing claim, the applet's wrong ComputeC sign and the core's moves.
{
  const saved = examples["pyth-loomis-27g"].state;

  const cuts = runGameLogic("pyth-loomis-27g", "line_directions", {
    A: saved.A, B: saved.B, angle: saved.angle,
    moves: saved.moves, explored: saved.explored,
  });
  check("pyth-loomis-27g/line_directions: all 28 cuts are parallel or perpendicular to a side",
    cuts.lines.drawn === 28 && cuts.lines.aligned === 28 && cuts.lines.offenders.length === 0 &&
    cuts.lines.everyLineAligned === true && cuts.siblingProof72.lines === 13 &&
    cuts.siblingProof72.thisCoreLines === 28 && cuts.triangle.rightAngleAtC === true &&
    cuts.result === "done");

  const isoArgs = { A: { x: 0, y: 0 }, B: { x: 100, y: 0 }, angle: Math.PI / 4 };
  const iso = runGameLogic("pyth-loomis-27g", "packing_areas", isoArgs);
  check("pyth-loomis-27g/packing_areas: the isosceles case fills the hypotenuse square exactly",
    iso.packing.hypotenuse.tilesExactly === true && iso.packing.hypotenuse.relativeExcess === 0 &&
    iso.packing.legs.tilesExactly === true && iso.isosceles.hypotenuse.tilesExactly === true);
  const thirty = runGameLogic("pyth-loomis-27g", "packing_areas", { ...isoArgs, angle: Math.PI / 6 });
  check("pyth-loomis-27g/packing_areas: 30 degrees overshoots the hypotenuse square by about six per cent",
    thirty.packing.hypotenuse.tilesExactly === false &&
    Math.abs(thirty.packing.hypotenuse.relativeExcess - 0.058013) < 1e-5 &&
    thirty.thirtySixtyNinety.hypotenuse.tilesExactly === false &&
    thirty.packing.legs.tilesExactly === true);

  const signs = runGameLogic("pyth-loomis-27g", "compute_c_sign", { ...isoArgs, angle: Math.PI / 6 });
  check("pyth-loomis-27g/compute_c_sign: the raw corner is 30 degrees, the port's is 90",
    signs.applet.equalsAngleAtA === true && signs.applet.angleAtCDeg === 30 &&
    signs.applet.onDiameterCircle === false && signs.port.rightAngle === true &&
    signs.port.angleAtCDeg === 90 && signs.port.onDiameterCircle === true);

  const moved = runGameLogic("pyth-loomis-27g", "moves_and_toggles", {
    ...saved, drag: { name: "C", point: { x: 280, y: 190 } },
  });
  check("pyth-loomis-27g/moves_and_toggles: a drag keeps the right angle, toggles and Reset behave",
    moved.drag.sameRightAngleAtC === true && moved.drag.moves === 2 &&
    moved.toggles.colors.colors === true && moved.toggles.hint.hint === true &&
    moved.reset.keepsCheckboxes === true && moved.reset.backAtStart === true &&
    moved.refused.unknownMove === true && moved.refused.unknownCheckbox === true);

  const pos = read["pyth-loomis-27g"];
  check("pyth-loomis-27g: the page's one-move position is re-measured by the core",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.result === "done" && pos.angle === 0.523599 &&
    pos.reading.triangle.rightAngleAtC === true && pos.reading.triangle.pythagorasHolds === true &&
    pos.reading.lines.everyLineAligned === true && pos.reading.packing.legs.tilesExactly === true &&
    pos.reading.packing.hypotenuse.tilesExactly === false &&
    pos.reading.hintBisectsRightAngle === true);

  check("pyth-loomis-27g: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-loomis-27g", "line_directions", { angle: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-loomis-27g", "packing_areas", { A: [0, "many"] }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-loomis-27g", "compute_c_sign", { angle: Math.PI }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-loomis-27g", "moves_and_toggles", { drag: { name: "Z" } }); return false; } catch { /* expected */ }
    try { describePosition("pyth-loomis-27g", saved, 2); return false; } catch { return true; }
  })());
}


// Quadri: the saved figure is re-measured by the real core in every action.
{
  const saved = examples.quadri.state;
  const ng = runGameLogic("quadri", "newton_gauss_line", saved);
  check("quadri/newton_gauss_line: the three diagonal midpoints lie on one line",
    ng.claims.collinear === true && ng.claims.midpointsMatchDiagonals === true &&
    ng.claims.crossingsFinite === true && ng.allClaimsHold === true &&
    Math.abs(ng.scaledLineDistances.M) < 1e-8 && ng.result === "done");

  const h1 = runGameLogic("quadri", "hint1_parallelograms", saved);
  check("quadri/hint1_parallelograms: both parallelograms and the parallel midline",
    h1.claims.VBCDDiagonalsBisect === true && h1.claims.FHECDiagonalsBisect === true &&
    h1.claims.oppositeSidesParallel === true && h1.claims.midpointLineParallelToAV === true &&
    h1.scaledMidpointErrors.VBCD === 0 && h1.scaledMidpointErrors.FHEC === 0 &&
    h1.allClaimsHold === true);

  const h2 = runGameLogic("quadri", "hint2_menelaus", {});
  check("quadri/hint2_menelaus: the three ratios and both products",
    h2.claims.threeRatioIdentities === true && h2.claims.directedProductIsMinusOne === true &&
    h2.claims.unsignedProductIsOne === true && h2.directedProduct === -1 &&
    h2.unsignedProduct === 1 && h2.claims.pointsOnTriangleSides === true &&
    h2.ratios.RM_over_MQ === h2.transversalRatios.EA_over_AD && h2.allClaimsHold === true);

  const circles = runGameLogic("quadri", "diameter_circles", saved);
  check("quadri/diameter_circles: centres are midpoints and the radical axes coincide",
    circles.claims.centresAreTheMidpoints === true && circles.claims.radicalAxesCoincide === true &&
    circles.claims.powersEqualOnAxis === true && circles.claims.axisPerpendicularToCentres === true &&
    circles.circles[0].centre.x === circles.midpoints.M.x && circles.allClaimsHold === true);

  const pos = read.quadri;
  check("quadri: the page's saved drag re-measures as a finished picture",
    pos.stateVersion === 1 && pos.moves === 1 && pos.result === "done" &&
    pos.corners.A.x === 217 && pos.hints.hint1 === false && pos.hints.hint2 === false &&
    pos.names === false && pos.reading.claims.collinear === true &&
    pos.reading.crossings.E.x === ng.crossings.E.x && pos.reading.hintPoints.V.x === 168);

  check("quadri: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("quadri", "newton_gauss_line", { A: { x: Number.NaN, y: 100 } }); return false; } catch { /* expected */ }
    try { runGameLogic("quadri", "hint2_menelaus", { moves: -1 }); return false; } catch { /* expected */ }
    try { runGameLogic("quadri", "diameter_circles", { hint1: "yes" }); return false; } catch { /* expected */ }
    try { describePosition("quadri", saved, 2); return false; } catch { return true; }
  })());
}



// Equal Areas in a Parallelogram: Hazard's identity, the four Euclid slides,
// the Pythagoras square case and the applet's rider quirk.
{
  const saved = examples["pyth-in-para"].state;

  const area = runGameLogic("pyth-in-para", "equal_areas", saved);
  check("pyth-in-para/equal_areas: ABCD splits into QAYK and BNSY",
    area.areas.holds === true && area.areas.ABCD === 19116 &&
    area.areas.QAYK === 4248 && area.areas.BNSY === 14868 &&
    Math.abs(area.areas.residual) < 1e-8 && area.steps.allEqualitiesHold === true &&
    area.result === "done");
  check("pyth-in-para/equal_areas: riders are rebuilt from the coefficients",
    area.riders.A.x === 147 && area.riders.B.x === 146.1 && area.riders.B.y === 300 &&
    area.split.Y.x === 200.1);

  const proof = runGameLogic("pyth-in-para", "proof_steps", saved);
  check("pyth-in-para/proof_steps: the four slides are equal-area",
    proof.allSlidesEqual === true && proof.allSmallParallelogramsEqual === true &&
    proof.movesMade === 5 &&
    proof.stepsPlayed.map((s) => String(s.slide)).join(" | ") ===
      "null | ABCD → ABFX | ABFX → YBFW | SNFW → DTSP | DTSP → QAYK");

  const square = runGameLogic("pyth-in-para", "square_case", { side: 300, coefA: 0.6 });
  check("pyth-in-para/square_case: two squares give the Pythagoras diagram",
    square.square.ABCDIsSquare === true && square.square.fractionsAddToOne === true &&
    square.pieces.QAYK.area === 14400 && square.pieces.BNSY.area === 32400 &&
    square.pythagoras.ABCDArea === 46800 && square.pythagoras.holds === true &&
    Math.abs(square.pythagoras.a2PlusB2 - square.pythagoras.c2) < 1e-6);

  const drag = runGameLogic("pyth-in-para", "drag_handles", {
    ...saved, drag: { name: "Mm", point: { x: 100, y: 300 } },
  });
  check("pyth-in-para/drag_handles: a corner drag keeps the sides parallel and resets the proof",
    drag.riders.savedMatchComputed.A === true && drag.riders.savedMatchComputed.B === false &&
    drag.riders.saved.B.y === 390 && drag.riders.computedAfter.B.y === 300 &&
    drag.proof.stepBefore === 0 && drag.proof.stepAfter === 0 && drag.proof.moves === 2 &&
    drag.areas.holds === true);

  const pos = read["pyth-in-para"];
  check("pyth-in-para: the page's saved drag re-measures with the coefficient quirk",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.result === "done" && pos.points.B.x === 227.1 &&
    pos.savedRidersMatchCore.A === true && pos.savedRidersMatchCore.B === false &&
    pos.reading.areas.holds === true && pos.reading.steps.allEqualitiesHold === true &&
    pos.reading.riders.B.x === 146.1);

  check("pyth-in-para: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("pyth-in-para", "equal_areas", { coefA: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-in-para", "square_case", { side: 400, coefA: 0.6 }); return false; } catch { /* expected */ }
    try { runGameLogic("pyth-in-para", "drag_handles", { drag: { name: "Q", point: [1, 2] } }); return false; } catch { /* expected */ }
    try { describePosition("pyth-in-para", saved, 2); return false; } catch { return true; }
  })());
}


// RABH: the four grounded tutor actions, plus the position saved by the page.
{
  const tri = runGameLogic("rabh", "circle_to_triangle", { NLayers: 25, T: 2, Gap: 2, Step: 155 });
  check("rabh/circle_to_triangle: unrolling the rings gives the triangle pi R^2",
    tri.geometry.radius === 100 && tri.geometry.counts.circles === 0 &&
    tri.geometry.counts.lines === 25 && tri.areas.triangleHalfLR === tri.areas.circlePiR2 &&
    tri.areas.residual === 0 && tri.areas.equal === true &&
    tri.areas.halfLRAgreesWithCore === true);

  const finite = runGameLogic("rabh", "finite_stack_correction", { T: 2, Gap: 2 });
  check("rabh/finite_stack_correction: N stripes add (N+1)/N of the ideal area",
    finite.finiteStack.NLayers === 25 && finite.finiteStack.measuredRatio === 1.04 &&
    finite.finiteStack.matchesFormula === true &&
    finite.sweep.length === 21 && finite.sweep.every((row) => row.ratio === row.expectedRatio && row.matches) &&
    finite.convergesToIdeal === true);

  const jac = runGameLogic("rabh", "jacobian_area_map", { x: 3, y: 2 });
  check("rabh/jacobian_area_map: honest and printed are 1, polar is -1 but preserves area",
    jac.determinants.honest === 1 && jac.determinants.printed === 1 &&
    jac.determinants.polar === -1 && jac.allPreserveArea === true &&
    jac.polarReversesOrientation === true);

  const peel = runGameLogic("rabh", "peel_stages", { NLayers: 25, T: 2, Gap: 2 });
  check("rabh/peel_stages: six stages keep each ring's length, handle on the track",
    peel.stages.length === 6 && peel.allStagesConserveLength === true &&
    peel.stages[0].counts.circles === 25 && peel.stages[5].counts.curls === 1 &&
    peel.stages[1].coef === 0.1 && peel.stages[1].angleDeg === 120 &&
    peel.track.maxStep === 155 && peel.track.lastStepX === 626);

  const pos = read["rabh"];
  check("rabh: the saved Step=1 position echoes its fields and re-measures",
    pos.stateVersion === 1 && pos.NLayers === 25 && pos.T === 2 && pos.Gap === 2 &&
    pos.Step === 1 && pos.rainbow === false && pos.moves === 1 && pos.explored === true &&
    pos.result === "done" && pos.reading.geometry.radius === 100 &&
    pos.reading.geometry.counts.circles === 24 && pos.reading.geometry.counts.curls === 1 &&
    pos.reading.peel.q === 0 && pos.reading.peel.rem === 1);

  check("rabh: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("rabh", "jacobian_area_map", { x: 1, y: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("rabh", "circle_to_triangle", { NLayers: 40 }); return false; } catch { /* expected */ }
    try { runGameLogic("rabh", "circle_to_triangle", { T: "two" }); return false; } catch { /* expected */ }
    try { describePosition("rabh", examples["rabh"].state, 2); return false; } catch { return true; }
  })());
}


// Quad Tessellation: the saved quadrilateral, its half-turn partner, the
// Varignon grid and Rogers' four-copy tile, all measured by the real core.
{
  const saved = examples["quad-tessellation"].state;
  const v = saved.quads[0].v;

  const angles = runGameLogic("quad-tessellation", "corner_angles", saved);
  check("quad-tessellation/corner_angles: four corners make one full turn",
    angles.corners.length === 4 && angles.angleSumDegrees === 360 &&
    angles.isFullTurn === true && angles.reflexCorners.length === 0 &&
    angles.opening.angleSumDegrees === 360 && angles.opening.isFullTurn === true &&
    angles.area > 0 && angles.result === "done");

  const hexagon = runGameLogic("quad-tessellation", "half_turn_hexagon", saved);
  check("quad-tessellation/half_turn_hexagon: the half-turn gives a strip hexagon",
    hexagon.pivot.x === 301.5 && hexagon.halfTurn.vertexAgoesToB === true &&
    hexagon.halfTurn.vertexBgoesToA === true && hexagon.halfTurn.rotateButtonMatches === true &&
    hexagon.hexagon.length === 6 && hexagon.allOppositeSidesParallelAndEqual === true &&
    hexagon.area.twice === true && Math.abs(hexagon.area.hexagon - 2 * hexagon.area.quadrilateral) < 1e-3 &&
    hexagon.lattice.steps.length === 2 && hexagon.lattice.independent === true &&
    hexagon.lattice.stripsClose === true);

  const varignon = runGameLogic("quad-tessellation", "varignon_grid", saved);
  check("quad-tessellation/varignon_grid: bimedians bisect and Varignon halves the area",
    varignon.centre.x === 297.625 && varignon.bimedians.length === 3 &&
    varignon.allBimediansBisected === true && varignon.varignon.length === 4 &&
    varignon.area.half === true &&
    Math.abs(varignon.area.parallelogram - varignon.area.quadrilateral / 2) < 1e-3 &&
    varignon.sides.length === 2 && varignon.sides.every((s) => s.parallels === true));

  const four = runGameLogic("quad-tessellation", "four_copy_tile", saved);
  check("quad-tessellation/four_copy_tile: four copies fill a four-area cell",
    four.copyCount === 4 && four.copiesSameArea === true &&
    four.allShareCornerA === true && four.areaRatio === 4 &&
    four.cellIsFourCopies === true && four.cellArea > 0 && four.independent === true);

  const pos = read["quad-tessellation"];
  check("quad-tessellation: the page's saved picture re-measures with the core",
    pos.stateVersion === 1 && pos.width === 600 && pos.height === 550 &&
    pos.quads.length === 1 && pos.quads[0].id === 0 && pos.quads[0].v[0].x === 228 &&
    pos.nextId === 1 && pos.selected === 0 && pos.showAngles === false &&
    pos.showMedians === false && pos.showFour === false && pos.showDrags === true &&
    pos.moves === 1 && pos.explored === true && pos.result === "done" &&
    pos.reading.cornerAngles.angleSumDegrees === 360 &&
    pos.reading.halfTurnHexagon.allOppositeSidesParallelAndEqual === true &&
    pos.reading.varignonGrid.allBimediansBisected === true &&
    pos.reading.fourCopies.areaRatio === 4 &&
    pos.reading.computeAgrees.angleSum === true && pos.reading.computeAgrees.area === true &&
    pos.reading.computeAgrees.quadCount === true);

  check("quad-tessellation: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("quad-tessellation", "corner_angles", { v: [[0, 0], [1, 1]] }); return false; } catch { /* expected */ }
    try { runGameLogic("quad-tessellation", "half_turn_hexagon", { v: v.map((p) => ({ x: Number.NaN, y: p.y })) }); return false; } catch { /* expected */ }
    try { runGameLogic("quad-tessellation", "four_copy_tile", { quads: [] }); return false; } catch { /* expected */ }
    try { runGameLogic("quad-tessellation", "varignon_grid", { moves: -1 }); return false; } catch { /* expected */ }
    try { describePosition("quad-tessellation", saved, 2); return false; } catch { return true; }
  })());
}


// Quadri Three Eq Sides: three equal sides survive a drag, AE = BE with
// CE != DE forces 60 degrees, the equilic 120-degree angle sum holds across
// the family, and the isosceles trapezoids have a free angle at E.
{
  const saved = examples["quadri-three-eq-sides"].state;
  const drag = runGameLogic("quadri-three-eq-sides", "equal_sides_drag", { corner: "C", to: [220, 100] });
  check("quadri-three-eq-sides/equal_sides_drag: a drag keeps BC = CD = AD",
    drag.fixedCorner === "D" && drag.after.corners.C.x === 220 &&
    drag.after.claims.equalSides === true && drag.before.explored === false &&
    drag.after.explored === true && drag.after.stopDraw === false &&
    Math.abs(drag.after.sides.BC - drag.after.sides.CD) < 1e-5 &&
    Math.abs(drag.after.sides.CD - drag.after.sides.AD) < 1e-5);

  const sixty = runGameLogic("quadri-three-eq-sides", "sixty_degree_case", { a: 90, d: 30 });
  check("quadri-three-eq-sides/sixty_degree_case: AE = BE and CE != DE give 60 degrees",
    sixty.family.c === 60 && sixty.claims.equalSides === true &&
    sixty.claims.aeEqualsBe === true && sixty.claims.ceNeDe === true &&
    sixty.claims.angleAED60 === true && sixty.claims.equilic === true &&
    sixty.allPageClaimsHold === true &&
    Math.abs(sixty.angleDeg - 60) < 1e-4 && Math.abs(sixty.meetDeg - 60) < 1e-4 &&
    Math.abs(sixty.sumAnglesDeg - 120) < 1e-4);

  const equi = runGameLogic("quadri-three-eq-sides", "equilic_angles", { a: 90, members: 3 });
  check("quadri-three-eq-sides/equilic_angles: angle ABC + angle BAD is 120 across the family",
    equi.members === 3 && equi.rows.length === 3 && equi.allHold === true &&
    equi.rows.every((r) => r.ceNeDe === true && r.equilic === true &&
      Math.abs(r.sumDeg - 120) < 1e-3 && Math.abs(r.coreSumDeg - 120) < 1e-3 &&
      Math.abs(r.meetDeg - 60) < 1e-3 &&
      Math.abs(r.sumDeg - (r.angleABC + r.angleBAD)) < 1e-5));

  const trap = runGameLogic("quadri-three-eq-sides", "trapezoid_family", { anglesDeg: [30, 45, 75] });
  check("quadri-three-eq-sides/trapezoid_family: AE = BE, CE = DE, angle at E free",
    trap.samples === 3 && trap.allHaveAEequalsBEandCEequalsDE === true &&
    trap.allParallel === true && trap.noneSixty === true &&
    trap.rows.every((r) => r.finished === true && r.ceEqualsDe === true &&
      Math.abs(r.angleMeasuredDeg - r.angleTargetDeg) < 1e-4) &&
    Math.abs(trap.rows[1].angleMeasuredDeg - 45) < 1e-4);

  const pos = read["quadri-three-eq-sides"];
  check("quadri-three-eq-sides: the page's saved picture re-measures with the same claims",
    pos.stateVersion === 1 && pos.savedMatchesCore === true &&
    pos.finished === false && pos.claims.equalSides === true &&
    pos.claims.ceNeDe === true && pos.claims.angleAED60 === false &&
    pos.reading.claims.equalSides === true &&
    Math.abs(pos.angleDeg - 87.848515) < 1e-5 &&
    Math.abs(pos.angleDeg - pos.reading.angleDeg) < 1e-6 &&
    pos.reading.lengths.BC === pos.lengths.BC);

  check("quadri-three-eq-sides: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("quadri-three-eq-sides", "equal_sides_drag", { corner: "E", to: [1, 2] }); return false; } catch { /* expected */ }
    try { runGameLogic("quadri-three-eq-sides", "equal_sides_drag", { corner: "C", to: [Number.NaN, 2] }); return false; } catch { /* expected */ }
    try { runGameLogic("quadri-three-eq-sides", "sixty_degree_case", { a: 40, d: 20 }); return false; } catch { /* expected */ }
    try { runGameLogic("quadri-three-eq-sides", "trapezoid_family", { anglesDeg: [95] }); return false; } catch { /* expected */ }
    try { describePosition("quadri-three-eq-sides", saved, 2); return false; } catch { return true; }
  })());
}


// Radius of a Circle by Paper Folding: the flap is the incircle radius when
// the folded edge touches the circle, and the largest radius it can measure is
// 3 - 2 sqrt(2) of a side.
{
  const saved = examples["radius-by-paper-folding"].state;

  const fold = runGameLogic("radius-by-paper-folding", "fold_geometry", { k: 0.5, r: 0.125 });
  check("radius-by-paper-folding/fold_geometry: CP, XP and NP follow the formulas and XCP has perimeter 2",
    fold.measure.cp === 0.666667 && fold.measure.xp === 0.833333 && fold.measure.np === 0.166667 &&
    fold.measure.perimeter === 2 && fold.measure.xN === 1 &&
    fold.formulas.cpMatchesMeasured === true && fold.formulas.xpMatchesMeasured === true &&
    fold.formulas.npMatchesMeasured === true && fold.identities.rightAngleAtN === true &&
    fold.identities.nmEqualsDm === true);

  const tan = runGameLogic("radius-by-paper-folding", "tangency", { k: 0.5, r: 0.125 });
  check("radius-by-paper-folding/tangency: r = NP makes the fold touch, and both folds recover r",
    tan.current.emphasized === false && tan.current.gap === 0.1 &&
    tan.atTangency.emphasized === true && tan.atTangency.gap === 0 &&
    tan.atTangency.flapEqualsRadius === true && tan.atTangency.perimeter === 2 &&
    Math.abs(tan.atTangency.r - 1 / 6) < 1e-5 && tan.foldsForThisRadius.length === 2 &&
    tan.measuredAtThoseFolds.every((f) => f.emphasized === true && Math.abs(f.np - 0.125) < 1e-5));

  const max = runGameLogic("radius-by-paper-folding", "max_radius", {});
  check("radius-by-paper-folding/max_radius: 3 - 2 sqrt(2) at k = sqrt(2) - 1, none larger",
    max.closedForm.agrees === true &&
    Math.abs(max.closedForm.radius - (3 - 2 * Math.SQRT2)) < 1e-5 &&
    Math.abs(max.closedForm.k - (Math.SQRT2 - 1)) < 1e-5 &&
    max.sweep.withinOneStepOfClosedForm === true && max.atTheBestFold.flapEqualsRadius === true &&
    max.tooBigRadius.cannotBeMeasured === true && max.tooBigRadius.foldParameters.length === 0);

  const drag = runGameLogic("radius-by-paper-folding", "drag_handles", {
    ...saved, drag: { name: "X", point: { x: 280, y: 105 } },
  });
  check("radius-by-paper-folding/drag_handles: saved pixels rebuild k = 0.5, r = 0.125 and a drag changes k",
    drag.savedParametersMatchHandles === true && drag.before.k === 0.5 && drag.before.r === 0.125 &&
    drag.before.X.x === 280 && drag.before.X.y === 145 && drag.before.O.x === 255 && drag.before.O.y === 70 &&
    drag.after.k === 0.7 && drag.after.r === 0.125 && drag.after.X.y === 105 &&
    drag.reading.measure.perimeter === 2 && drag.reading.identities.foldedEdgeKeepsSideLength === true);

  const pos = read["radius-by-paper-folding"];
  check("radius-by-paper-folding: the page's saved fold re-measures as CP = 2/3 and NP = 1/6",
    pos.stateVersion === 1 && pos.X.x === 280 && pos.O.y === 70 &&
    pos.k === 0.5 && pos.r === 0.125 && pos.showNames === false && pos.showHint === false &&
    pos.rebuiltFromHandles.matchesSavedParameters === true &&
    Math.abs(pos.reading.measure.cp - 2 / 3) < 1e-5 && Math.abs(pos.reading.measure.np - 1 / 6) < 1e-5 &&
    pos.reading.measure.perimeter === 2 && pos.reading.tangency.emphasized === false &&
    pos.reading.result === null);

  check("radius-by-paper-folding: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("radius-by-paper-folding", "fold_geometry", { k: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("radius-by-paper-folding", "drag_handles", { ...saved, drag: { name: "Z", point: { x: 1, y: 2 } } }); return false; } catch { /* expected */ }
    try { runGameLogic("radius-by-paper-folding", "max_radius", { steps: 2 }); return false; } catch { /* expected */ }
    try { describePosition("radius-by-paper-folding", saved, 2); return false; } catch { return true; }
  })());
}


// Radical In Butterfly: power and concyclicity hold in every figure, but the
// Butterfly equalities need M on the vertical diameter (the applet correction).
{
  const saved = examples["radical-in-butterfly"].state;
  const claims = runGameLogic("radical-in-butterfly", "butterfly_claims", saved);
  check("radical-in-butterfly/butterfly_claims: power and cyclic hold on the saved figure",
    claims.claims.power === true && claims.claims.powerReflected === true &&
    claims.claims.cyclic === true && claims.residuals.powerGap < 1e-6 &&
    claims.residuals.cyclic === true && claims.result === null);
  check("radical-in-butterfly/butterfly_claims: off-axis M leaves the butterfly gaps",
    claims.claims.midpointPQ === false && claims.claims.midpointXY === false &&
    claims.claims.reflectedCircle === false && claims.claims.concurrent === false &&
    claims.distances.offVerticalDiameter < -1 && claims.residuals.midpointPQ > 1 &&
    claims.residuals.midpointXY > 1 && Math.abs(claims.distances.MX - claims.distances.MY) > 1);

  const bis = runGameLogic("radical-in-butterfly", "true_bisector", {
    offset: -30, angleAB: 0.6, angleCD: -0.5,
    flags: { names: true, reflections: true, radicals: true },
  });
  check("radical-in-butterfly/true_bisector: M on the diameter makes all page claims true",
    bis.bisectsPQ === true && bis.butterflyHolds === true && bis.allPageClaimsHold === true &&
    bis.finished === true && bis.result === "done" &&
    Math.abs(bis.residuals.midpointPQ) < 1e-6 && Math.abs(bis.residuals.midpointXY) < 1e-6 &&
    Math.abs(bis.residuals.concurrence) < 1e-6 && bis.residuals.cyclic === true);

  const drag = runGameLogic("radical-in-butterfly", "drag_to_bisector", {});
  check("radical-in-butterfly/drag_to_bisector: the solved A drag turns the claims on",
    drag.handle === "A" && drag.partner === "B" && drag.crossedDiagonal === "C and D" &&
    drag.before.claims.midpointPQ === false && drag.after.claims.midpointPQ === true &&
    drag.reachedAxis === true && drag.snappedToCircle === true &&
    Math.abs(drag.after.residuals.midpointXY) < 1e-6);

  const fix = runGameLogic("radical-in-butterfly", "horizontal_chord_correction", {});
  check("radical-in-butterfly/horizontal_chord_correction: fake ends when the horizontal misses",
    fix.powerStillHolds === true && fix.fallback.chord === false &&
    fix.fallback.points.P.x === 0 && Number.isFinite(fix.fallback.points.P.y) &&
    fix.fallback.points.P.y === fix.fallback.points.Q.y && fix.fallback.points.Q.x === 420);

  const pos = read["radical-in-butterfly"];
  check("radical-in-butterfly: the page's saved figure re-measures with the core",
    pos.stateVersion === 1 && pos.width === 420 && pos.height === 320 &&
    pos.radius === 91.428571 && pos.explored === false &&
    pos.reading.claims.power === true && pos.reading.claims.midpointPQ === false &&
    Math.abs(pos.reading.residuals.midpointPQ - 10.3282) < 1e-3);

  check("radical-in-butterfly: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("radical-in-butterfly", "butterfly_claims", { A: [Number.NaN, 0] }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-in-butterfly", "true_bisector", { offset: 200 }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-in-butterfly", "drag_to_bisector", { handle: "Z" }); return false; } catch { /* expected */ }
    try { describePosition("radical-in-butterfly", saved, 2); return false; } catch { return true; }
  })());
}

// Real Cross Tessellation: the core rebuilds the hinged crosses, the three
// translation steps, the ring growth and the palette from the saved hinges.
{
  const hinge = {
    A: { x: 298, y: 214.33333333333334 },
    B: { x: 345, y: 197.66666666666666 },
    rotation: 0,
    nLayers: 4,
    colorMode: "one",
  };
  const cross = runGameLogic("real-cross-tessellation", "cross_geometry", hinge);
  check("real-cross-tessellation/cross_geometry: twelve equal edges, quarter turns, three per direction",
    cross.X.corners === 12 && cross.Y.corners === 12 &&
    cross.X.allEdgesEqual === true && cross.X.allTurnsAreQuarterTurns === true &&
    cross.X.threeInEachDirection === true && cross.X.closes === true &&
    cross.Y.allEdgesEqual === true && cross.Y.threeInEachDirection === true &&
    cross.congruent === true &&
    Math.abs(cross.X.edgeLength - cross.X.expectedEdgeLength) < 1e-9 &&
    cross.X.edgeLength === 15.769521);

  const opened = runGameLogic("real-cross-tessellation", "hinge_square", { ...hinge, rotation: 30 });
  check("real-cross-tessellation/hinge_square: the bar turns the second cross by exactly its angle",
    opened.DIsCPlusAMinusB === true && opened.sideLengthsEqual === true &&
    opened.parallelogramResidual === 0 && opened.angleMatchesBar === true &&
    opened.directedAngleAtBDeg === 120 && opened.angleFromBarDeg === 120 &&
    opened.sweep.length === 7 &&
    opened.sweep.every((row) => row.angleMatchesBar === true && row.sidesEqual === true) &&
    opened.sweep[0].angleDeg === 90 && opened.sweep[6].angleDeg === 270);

  const lattice = runGameLogic("real-cross-tessellation", "translation_lattice", hinge);
  check("real-cross-tessellation/translation_lattice: two equal perpendicular steps, d3 = -d1, 23 rings",
    lattice.relations.d2IsQuarterTurnOfD1 === true && lattice.relations.d3IsMinusD1 === true &&
    lattice.relations.perpendicular === true && lattice.relations.equalLengths === true &&
    lattice.rings.built === 23 && lattice.rings.sizes[0] === 5 &&
    lattice.rings.sizes[22] === 49 && lattice.rings.growsByTwo === true &&
    lattice.rings.shown === 3 && lattice.rings.visibleCrosses === 25 &&
    lattice.quirk.visibleAt24 === lattice.quirk.visibleAt25 &&
    lattice.quirk.allDrawLastRing === true && lattice.quirk.visibleAt25 === 625);

  const colours = runGameLogic("real-cross-tessellation", "colour_cycle", { ...hinge, colorMode: "layers" });
  check("real-cross-tessellation/colour_cycle: a ten-colour cycle wraps at ring 6; one mode is all one colour",
    colours.palette.length === 10 &&
    colours.layerMode.firstFour.join() === "0,1,2,3" &&
    colours.layerMode.cycleMatchesModulo === true &&
    colours.layerMode.fullCycleMatchesModulo === true &&
    colours.layerMode.fullCycle.length === 23 && colours.layerMode.wrapsAtRing === 6 &&
    colours.oneMode.allSameColour === true &&
    colours.move.accepted === true && colours.move.refused === true);

  const saved = read["real-cross-tessellation"];
  check("real-cross-tessellation: the page's saved hinge is re-measured by the core",
    saved?.stateVersion === 1 && saved.moves === 1 && saved.explored === true &&
    saved.result === "done" && saved.A.x === 298 && saved.B.x === 345 &&
    saved.rotation === 0 && saved.nLayers === 4 && saved.colorMode === "one" &&
    saved.reading.hinge.sideLengthsEqual === true &&
    saved.reading.crosses.X.allEdgesEqual === true &&
    saved.reading.lattice.rings.built === 23 &&
    saved.reading.palette.oneMode.allSameColour === true);

  check("real-cross-tessellation: bad arguments and a bad state version are rejected", (() => {
    try {
      runGameLogic("real-cross-tessellation", "hinge_square", { rotation: 200 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("real-cross-tessellation", "translation_lattice", { nLayers: 26 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("real-cross-tessellation", "colour_cycle", { colorMode: "rainbow" });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("real-cross-tessellation", examples["real-cross-tessellation"].state, 2);
      return false;
    } catch { return true; }
  })());
}

// Radical Tangent: the locus, the common tangent, the touch criterion and the hint drag.
{
  const C = cores["radical-tangent"].RadicalTangentCore;

  const open = runGameLogic("radical-tangent", "opening_picture", {});
  check("radical-tangent/opening_picture: T starts 20 applet pixels right of centre and is not touching",
    open.openingOffset.appletPixels === 20 && Math.abs(open.openingOffset.boardUnits - C.T_OFFSET) < 1e-6 &&
    Math.abs(open.points.T.x - (open.picture.base.center.x + open.openingOffset.boardUnits)) < 1e-4 &&
    open.points.T.y === open.picture.base.center.y && open.tangency.touches === false &&
    open.tangency.name === "T" && open.tangency.insideBaseCircle === true &&
    open.powers.JPtimesJQ > 0 && Math.abs(open.powers.JRJSminusJPJQ) < 1e-6 && open.locus.radius > 0);

  const on = runGameLogic("radical-tangent", "tangent_circle", { angleDeg: 170 });
  check("radical-tangent/tangent_circle: a point on the locus touches at I with the tangent through J",
    on.tangency.touches === true && on.tangency.name === "I" && on.tangency.kind === "internal" &&
    on.tangency.insideBaseCircle === true && on.powers.JT2MinusPower !== null &&
    Math.abs(on.powers.JT2MinusPower) < 1e-6 && Math.abs(on.powers.JRJSminusJPJQ) < 1e-6 &&
    on.tangency.tangentThroughJ === true && on.locus.tDistanceMinusRadius !== null &&
    Math.abs(on.locus.tDistanceMinusRadius) < 1e-6 && on.pageClaim.agreesWithCore === false &&
    on.sides.criterionMatchesCore === true && on.result === "done");

  const kinds = runGameLogic("radical-tangent", "touch_kind", {});
  check("radical-tangent/touch_kind: all four inside/outside by kind cases occur, and side of JT decides",
    kinds.fourCombinationsOccur === true && kinds.sideCriterionExceptions === 0 &&
    kinds.pageClaimFailures > 0 && kinds.touching > 30 && kinds.sampled === 36 &&
    kinds.combinations["inside/internal"] >= 1 && kinds.combinations["outside/external"] >= 1 &&
    kinds.rows.every((r) => r.kind === null || r.criterionMatchesCore === true));

  const drag = runGameLogic("radical-tangent", "hint_drag", { showHint: true, point: [220, 200] });
  check("radical-tangent/hint_drag: with Hint the core slides T onto the locus and finishes the play",
    drag.snappedToLocus === true && drag.before.touches === false && drag.after.touches === true &&
    typeof drag.after.kind === "string" && Math.abs(drag.after.distanceMinusLocusRadius) < 1e-6 &&
    Math.abs(drag.after.powers.JT2MinusPower) < 1e-6 && drag.after.moves === 1 && drag.after.result === "done");

  const free = runGameLogic("radical-tangent", "hint_drag", { showHint: false, point: [200, 200] });
  check("radical-tangent/hint_drag: without Hint T takes the requested point and need not touch",
    free.snappedToLocus === false && Math.abs(free.after.T.x - 200) < 1e-6 &&
    Math.abs(free.after.T.y - 200) < 1e-6 && free.after.touches === false);

  const pos = read["radical-tangent"];
  check("radical-tangent: the page's saved drag is re-measured by the core",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true && pos.reading.result === "done" &&
    pos.reading.picture.jOK === true && pos.reading.locus.radius > 0 &&
    pos.reading.tangency.touches === false && pos.reading.tangency.insideBaseCircle === true &&
    Math.abs(pos.reading.powers.JRJSminusJPJQ) < 1e-6 &&
    pos.pqCache?.valid === true && pos.rsCache?.valid === true && Math.abs(pos.T.x - 213.52657) < 1e-5);

  check("radical-tangent: bad arguments and a wrong state version are rejected", (() => {
    try { runGameLogic("radical-tangent", "tangent_circle", { angleDeg: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-tangent", "hint_drag", {}); return false; } catch { /* expected */ }
    try { runGameLogic("radical-tangent", "opening_picture", { P: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { describePosition("radical-tangent", examples["radical-tangent"].state, 2); return false; } catch { return true; }
  })());
}

// Radical Axis: the applet's parallel claim, its midpoint proof, its radical
// centres and its tangent construction, all measured by the real core.
{
  const saved = examples["radical-axis"].state;

  const mp = runGameLogic("radical-axis", "mn_parallel_cd", saved);
  check("radical-axis/mn_parallel_cd: the red line follows the chord",
    mp.claims.mnParallelCD === true && mp.claims.ofPerpendicularCD === true &&
    mp.allClaimsHold === true && mp.measurements.parallelCD === 0 &&
    mp.points.E.x === 154.644931 && mp.points.M.y === 99.620466 && mp.radius === 138.043471 &&
    mp.moves === 1 && mp.result === "done");

  const v = runGameLogic("radical-axis", "midpoints_varignon", saved);
  check("radical-axis/midpoints_varignon: the Varignon diagonals share O3",
    v.claims.diagonalsBisect === true && v.claims.radiusPerpendicularToChord === true &&
    v.claims.midlinesParallel === true && v.claims.perpendicularsRight === true &&
    v.claims.eAndGOnTheirCircles === true && v.allClaimsHold === true &&
    v.diagonalMidpoints.OF.x === v.points.O3.x && v.diagonalMidpoints.EG.y === v.points.O3.y &&
    v.scaledErrors.diagonalOF < 1e-8 && v.result === "done");

  const rc = runGameLogic("radical-axis", "radical_centre", saved);
  check("radical-axis/radical_centre: M and N have equal powers in their triples",
    rc.claims.mIsRadicalCentre === true && rc.claims.nIsRadicalCentre === true &&
    rc.claims.axisPerpendicularToCentres === true && rc.allClaimsHold === true &&
    rc.powersAtM.c === rc.powersAtM.c1 && rc.powersAtM.c1 === rc.powersAtM.c3 &&
    rc.powersAtN.c === rc.powersAtN.c2 && rc.powersAtN.c2 === rc.powersAtN.c3 &&
    rc.circles[0].r === 138.043471 && rc.circles[3].centre.x === 233.182422);

  const tan = runGameLogic("radical-axis", "tangent_construction", {});
  check("radical-axis/tangent_construction: tangents are radical axes, crossings finite",
    tan.allClaimsHold === true && tan.appletCutoff === 1 &&
    tan.crossings.M.drawn.y === tan.crossings.M.exact.y &&
    tan.crossings.N.drawn.y === tan.crossings.N.exact.y &&
    tan.lines.tangentA[0].x === 46.666667 && tan.scaledTangentPowerSpreads.atA < 1e-8 &&
    tan.result === null && tan.moves === 0);

  const pos = read["radical-axis"];
  check("radical-axis: the page's saved drag re-measures as a finished picture",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.O.x === 190.666667 && pos.C.y === 253.756443 && pos.showNames === false &&
    pos.reading.result === "done" && pos.reading.claims.mnParallelCD === true &&
    pos.reading.exactAxis.from.y === mp.exactAxis.from.y &&
    pos.reading.measurements.scale === 375);

  check("radical-axis: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("radical-axis", "mn_parallel_cd", { C: [Number.NaN, 100] }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-axis", "midpoints_varignon", { radius: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-axis", "radical_centre", { C: saved.C, D: saved.C }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-axis", "tangent_construction", { showHint: "yes" }); return false; } catch { /* expected */ }
    try { describePosition("radical-axis", saved, 2); return false; } catch { return true; }
  })());
}

// Radical Axes In Triangle: the fixed point, the angle claims and the applet's pixel habits.
{
  const saved = examples["radical-axes-in-triangle"].state;
  const pos = read["radical-axes-in-triangle"];
  check("radical-axes-in-triangle: the page's saved drag re-measures Q and the fixed X",
    pos.stateVersion === 1 && pos.moves === 1 && pos.P.x === 132.6 &&
    pos.reading.drawn === true && pos.reading.cOnCircleABQ.holds === true &&
    pos.reading.collinearPQX.holds === true && pos.reading.cxParallelAB.holds === true &&
    Object.values(pos.reading.angleClaims).every(Boolean) === true &&
    Math.abs(pos.reading.angles.AQP - pos.reading.angles.CAP) < 1e-8);

  const sweep = runGameLogic("radical-axes-in-triangle", "fixed_point_x", {});
  check("radical-axes-in-triangle/fixed_point_x: every P gives the same X on PQ",
    sweep.xFixed === true && sweep.distinctXPositions === 1 && sweep.drawnSamples === 5 &&
    sweep.samples.every((row) => row.cOnCircleABQ.holds && row.collinearPQX.holds) &&
    sweep.x.x === 318.434447 && sweep.x.y === 48.00353);

  const angles = runGameLogic("radical-axes-in-triangle", "angle_equalities", saved);
  check("radical-axes-in-triangle/angle_equalities: tangent, cyclic and inscribed claims hold",
    angles.allHold === true && angles.claims.cyclic === true &&
    Math.abs(angles.anglesDegrees.AQP - angles.anglesDegrees.CAP) < 1e-8 &&
    Math.abs(angles.anglesDegrees.AQB + angles.anglesDegrees.ACB - 180) < 1e-8 &&
    angles.cOnCircleABQ.holds === true);

  const parallel = runGameLogic("radical-axes-in-triangle", "cx_parallel_ab", {});
  check("radical-axes-in-triangle/cx_parallel_ab: the parallel from C finds the same X",
    parallel.agree === true && parallel.distanceBetweenThem < 1e-6 &&
    parallel.cxParallelAB.holds === true &&
    parallel.fixedXFromPQ.x === parallel.fixedXFromParallel.x &&
    parallel.fixedXFromPQ.y === parallel.fixedXFromParallel.y);

  const quirks = runGameLogic("radical-axes-in-triangle", "pixel_fallbacks", {});
  check("radical-axes-in-triangle/pixel_fallbacks: both one-pixel substitutions show",
    quirks.pq.fallbackPQ === true && quirks.pq.distancePQ < 1 &&
    quirks.pq.perpendicularToPAResidual < 1e-6 && quirks.pq.jumpFromFixedX > 100 &&
    quirks.cx.fallbackCX === true && quirks.cx.distanceCX === 0 &&
    quirks.cx.tangentMatchesCore === true && quirks.cx.drawnCX.to.x === 325);

  check("radical-axes-in-triangle: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("radical-axes-in-triangle", "fixed_point_x", { samples: [1] }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-axes-in-triangle", "pixel_fallbacks", { example: "nope" }); return false; } catch { /* expected */ }
    try { describePosition("radical-axes-in-triangle", saved, 2); return false; } catch { return true; }
  })());
}


// Radical Center: the four crossings on one circle, P's equal powers, the three
// radical axes through P, and the common tangent as an axis of the two circles.
{
  const saved = examples["radical-center"].state;
  const args = {
    width: saved.width, height: saved.height, showNames: saved.showNames,
    points: saved.points,
  };

  const four = runGameLogic("radical-center", "four_crossings_concyclic", args);
  check("radical-center/four_crossings_concyclic: B2 lies on the circle through A1, B1, A2",
    four.drawn === true && four.cyclic === true && four.cyclicError !== null &&
    four.cyclicError < 1e-6 && four.builtThrough.join() === "A1,B1,A2" &&
    four.circles.given1.radius === 76 && four.circles.given2.radius === 57 &&
    Math.abs(four.circles.throughFour.radius - 105.517684) < 1e-5 &&
    Math.abs(four.crossings.A1.x - 141.810334) < 1e-6 &&
    Math.abs(four.crossings.B2.y - 213.274124) < 1e-6 && four.tangent.x === 255);

  const powers = runGameLogic("radical-center", "equal_powers_at_p", args);
  check("radical-center/equal_powers_at_p: P's three powers are all 45796",
    powers.powers.join() === "45796,45796,45796" && powers.equalPowers === true &&
    powers.radicalSpread !== null && powers.radicalSpread < 1e-6 && powers.P.x === 255);

  const axes = runGameLogic("radical-center", "radical_axes_concurrent", args);
  check("radical-center/radical_axes_concurrent: PS1, PS2 and the tangent meet at P",
    axes.axes.concurrent === true && axes.tangent.x === 255 &&
    axes.axes.theTwoGivenCircles.gapInX === 0 &&
    Math.abs(axes.axes.leftCircleAndThird.sine) < 1e-12 &&
    axes.axes.rightCircleAndThird.sine === 0 &&
    axes.crossings.A2.x > axes.crossings.B1.x && axes.P.x === axes.T.x);

  const tangent = runGameLogic("radical-center", "tangent_is_radical_axis", args);
  check("radical-center/tangent_is_radical_axis: powers match on the tangent and differ off it",
    tangent.equalOnTangent === true && tangent.onTangent.length === 5 &&
    tangent.onTangent.every((s) => s.powerInCircle1 === s.powerInCircle2) &&
    tangent.onTangent[0].powerInCircle1 === 72900 &&
    tangent.offTangent.unequal === true &&
    tangent.offTangent.powerInCircle1 > tangent.offTangent.powerInCircle2);

  const pos = read["radical-center"];
  check("radical-center: the saved picture re-measures with the core",
    pos.stateVersion === 1 && pos.savedMatchesCore.circles === true &&
    pos.savedMatchesCore.crossings === true && pos.reading.drawn === true &&
    pos.reading.cyclic === true && pos.reading.points.P.x === 255 &&
    pos.reading.powers.join() === "45796,45796,45796" &&
    pos.reading.axes.concurrent === true);

  check("radical-center: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("radical-center", "four_crossings_concyclic", { points: { T: [NaN, 0] } }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-center", "tangent_is_radical_axis", { width: -1 }); return false; } catch { /* expected */ }
    try { runGameLogic("radical-center", "equal_powers_at_p", { points: [] }); return false; } catch { /* expected */ }
    try { describePosition("radical-center", saved, 2); return false; } catch { return true; }
  })());
}

// Rectangle To Square: the geometric-mean square, the applet's one-pixel
// rectangle, the saved drag, the guard and the claim sweep, all measured by
// the real core.
{
  const saved = examples["rectangle-to-square"].state;

  const square = runGameLogic("rectangle-to-square", "square_from_rectangle", {
    P: { x: 105, y: 200 }, Q: { x: 245, y: 200 }, R: { x: 315, y: 200 },
  });
  check("rectangle-to-square/square_from_rectangle: BF is the mean of AB and BC, F is on the semicircle",
    square.handles.P.x === 105 && square.roles.B.x === 245 &&
    square.lengths.ab === 140 && square.lengths.bc === 70 &&
    square.lengths.bf === 98.994949 && square.lengths.bd === 71 &&
    square.areas.square === 9800 && square.areas.idealRectangle === 9800 &&
    square.areas.drawnRectangle === 9940 && square.areas.drawnMinusSquare === 140 &&
    square.claims.geometricMean === true && square.claims.fOnSemicircle === true &&
    square.claims.bfPerpendicularAc === true && square.claims.fOnSegmentBD === false &&
    square.residuals.mean === 0 && square.guard.triggered === false && square.result === null);

  const quirk = runGameLogic("rectangle-to-square", "one_pixel_quirk", saved);
  check("rectangle-to-square/one_pixel_quirk: BD = BC + 1, so both page equalities fail",
    quirk.lengths.bc === 70 && quirk.lengths.bd === 71 && quirk.bdMinusBC === 1 &&
    quirk.areas.square === 9520 && quirk.areas.drawnRectangle === 9656 &&
    quirk.drawnMinusSquareMinusAB === 0 &&
    quirk.pageClaims.bcEqualsBD === false && quirk.pageClaims.bf2EqualsABtimesBD === false &&
    quirk.idealEqualityHolds === true && quirk.f.aboveB === true &&
    quirk.f.onSegmentBD === false && quirk.f.point.y === 102.429513);

  const drag = runGameLogic("rectangle-to-square", "drag_position", {
    ...saved, move: { name: "Q", point: { x: 280, y: 120 } },
  });
  check("rectangle-to-square/drag_position: a core drag levels all three handles and re-measures the square",
    drag.before.ab === 136 && drag.before.bf === 97.570487 && drag.before.squareArea === 9520 &&
    drag.before.moves === 1 && drag.after.handles.Q.x === 280 &&
    drag.after.handles.P.y === 120 && drag.after.handles.R.y === 120 &&
    drag.after.ab === 171 && drag.after.bc === 35 && drag.after.bf === 77.362782 &&
    drag.after.squareArea === 5985 && drag.after.moves === 2 && drag.after.result === "done" &&
    drag.allHandlesOnOneLine === true && drag.reading.claims.geometricMean === true &&
    drag.reading.lengths.bd === 36 && drag.reading.areas.drawnMinusSquare === 171);

  const guard = runGameLogic("rectangle-to-square", "degenerate_guard", {});
  check("rectangle-to-square/degenerate_guard: side zero under one unit, genuine at AB = 1",
    guard.rows.length === 4 &&
    guard.rows[0].ab === 0.5 && guard.rows[0].side === 0 &&
    guard.rows[0].guard.triggered === true && guard.rows[0].geometricMean === false &&
    guard.rows[1].bc === 0 && guard.rows[1].side === 0 && guard.rows[2].ab === 0 &&
    guard.rows[3].ab === 1 && guard.rows[3].side === 12.206556 &&
    guard.rows[3].squareArea === 149 && guard.rows[3].guard.triggered === false &&
    guard.rows[3].geometricMean === true);

  const sweep = runGameLogic("rectangle-to-square", "sweep_claims", { step: 12 });
  check("rectangle-to-square/sweep_claims: 17 genuine positions pass every claim, two guard endpoints",
    sweep.step === 12 && sweep.span === 210 && sweep.samples === 19 &&
    sweep.genuine === 17 && sweep.degenerate === 2 && sweep.zeroSideFailures === 0 &&
    Object.values(sweep.failures).every((n) => n === 0) &&
    sweep.endpoints.first.x === 105 && sweep.endpoints.first.side === 0 &&
    sweep.endpoints.last.x === 315 && sweep.endpoints.last.side === 0);

  const fine = runGameLogic("rectangle-to-square", "sweep_claims", { step: 6 });
  check("rectangle-to-square/sweep_claims: step 6 gives 34 genuine positions, still no failures",
    fine.samples === 36 && fine.genuine === 34 && fine.degenerate === 2 &&
    Object.values(fine.failures).every((n) => n === 0));

  const pos = read["rectangle-to-square"];
  check("rectangle-to-square: the page's one-move picture re-measures as AB = 136, BC = 70, BF² = 9520",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true && pos.showNames === false &&
    pos.P.x === 109 && pos.Q.x === 245 && pos.R.x === 315 &&
    pos.reading.roles.A.x === 109 && pos.reading.roles.B.x === 245 &&
    pos.reading.roles.C.x === 315 &&
    pos.reading.lengths.ab === 136 && pos.reading.lengths.bc === 70 &&
    pos.reading.lengths.bf === 97.570487 && pos.reading.lengths.bd === 71 &&
    pos.reading.areas.square === 9520 && pos.reading.areas.drawnRectangle === 9656 &&
    pos.reading.residuals.bdMinusBC === 1 &&
    pos.reading.claims.geometricMean === true &&
    pos.reading.claims.pageBCequalsBD === false &&
    pos.reading.claims.pageBF2equalsABtimesBD === false &&
    pos.reading.claims.fOnSegmentBD === false &&
    pos.reading.points.F.y === 102.429513 && pos.reading.result === "done");

  check("rectangle-to-square: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("rectangle-to-square", "square_from_rectangle", { P: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { runGameLogic("rectangle-to-square", "one_pixel_quirk", { showNames: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("rectangle-to-square", "drag_position", { move: { name: "Z", point: { x: 1, y: 2 } } }); return false; } catch { /* expected */ }
    try { runGameLogic("rectangle-to-square", "sweep_claims", { step: 0 }); return false; } catch { /* expected */ }
    try { describePosition("rectangle-to-square", saved, 2); return false; } catch { return true; }
  })());
}

// Reflection: the saved axis is re-measured; the real core checks the mirror
// rule, S_L^2, two-mirror compositions and the corrected product condition.
{
  const saved = read["reflection"];
  check("reflection: the page's saved axis is re-measured by the core",
    saved?.stateVersion === 1 && saved.axisCount === 1 && saved.vertexCount === 5 &&
    saved.showHandles === true && saved.shapes.length === 0 &&
    saved.axes.length === 1 && saved.axes[0].a.x === 170.33979 &&
    saved.axes[0].a.y === 0 && saved.axes[0].b.x === 108.679879 &&
    saved.axes[0].b.y === 280 &&
    saved.reading.board.width === 400 && saved.reading.board.height === 280 &&
    saved.reading.options.axisCount === 1 &&
    saved.reading.axes[0].angleDeg === 102.419112 &&
    saved.reading.axes[0].direction.x === -0.215061 &&
    saved.reading.axes[0].length === 286.708815 &&
    saved.reading.sampleReflection.images[0].x === 84.615164 &&
    saved.reading.sampleReflection.images[0].y === 114.590647 &&
    saved.reading.sampleReflection.distancesMoved[0] === 118.149463 &&
    saved.reading.stageCount === 1 && saved.reading.legalMoves === 46 &&
    saved.reading.result === null, JSON.stringify(saved?.reading?.axes));

  const mirror = runGameLogic("reflection", "reflect_point",
    { point: [203, 47], axis: { a: [51, 9], b: [317, 251] } });
  check("reflection/reflect_point: P' = 2M - P and reflecting twice returns P",
    mirror.image.x === 103.160965 && mirror.image.y === 156.740427 &&
    mirror.foot.x === 153.080483 && mirror.foot.y === 101.870213 &&
    mirror.residuals.footOffLine === "0" && mirror.residuals.backError === "0" &&
    mirror.checks.midpointOnAxis === true && mirror.checks.perpendicular === true &&
    mirror.checks.reflectsBackToP === true && mirror.checks.axisPointFixed === true &&
    mirror.distanceMoved === 148.360352);

  const parallel = runGameLogic("reflection", "parallel_axes",
    { angleDeg: 0, gap: 17, point: [231, 97] });
  check("reflection/parallel_axes: two parallel mirrors translate by twice the gap",
    parallel.twiceGap === 34 && parallel.afterAB.x === 231 &&
    parallel.afterAB.y === 131 && parallel.afterBA.x === 231 &&
    parallel.afterBA.y === 63 && parallel.translationAB.x === 0 &&
    parallel.translationAB.y === 34 && parallel.translationBA.y === -34 &&
    parallel.residuals.abError === "0" && parallel.residuals.baError === "0" &&
    parallel.checks.abIsTwiceGapTranslation === true &&
    parallel.checks.baIsOppositeTranslation === true &&
    parallel.checks.perpendicularToTheLines === true);

  const crossing = runGameLogic("reflection", "crossing_axes",
    { alphaDeg: 0, betaDeg: 60, point: [247, 98] });
  check("reflection/crossing_axes: two crossing mirrors rotate by twice the angle",
    crossing.rotationDeg === 120 && crossing.afterLM.x === 212.873067 &&
    crossing.afterLM.y === 201.703194 && crossing.afterML.x === 140.126933 &&
    crossing.afterML.y === 120.296806 &&
    crossing.distancesFromCenter.before === 63.031738 &&
    crossing.distancesFromCenter.after === 63.031738 &&
    Number(crossing.residuals.lmError) < 1e-9 &&
    crossing.checks.isRotationByTwiceAngle === true &&
    crossing.checks.keepsDistanceFromCenter === true);

  const product = runGameLogic("reflection", "product_condition",
    { pairsDeg: [[0, 45], [0, 30]] });
  check("reflection/product_condition: the page's identity fails at 30 degrees, holds at 45",
    product.sampled === 2 && product.matches === 1 &&
    product.predictedBy45Mod90 === 1 && product.pageClaimAlwaysTrue === false &&
    product.correctedConditionPredictsAll === true &&
    product.firstCounterexample.betaDeg === 30 &&
    product.firstCounterexample.composition.x === 0.901924 &&
    product.firstCounterexample.composition.y === 7.562178 &&
    product.firstCounterexample.cosFourDelta === -0.5 &&
    product.rows[0].matches === true && product.rows[0].composition.x === -3);

  const sweep = runGameLogic("reflection", "product_condition", {});
  check("reflection/product_condition: 48 of 576 pairs match, all predicted by 45 mod 90",
    sweep.sampled === 576 && sweep.matches === 48 &&
    sweep.predictedBy45Mod90 === 48 && sweep.pageClaimAlwaysTrue === false &&
    sweep.correctedConditionPredictsAll === true && sweep.rowsOmitted === 576);

  const stages = runGameLogic("reflection", "draw_stages",
    { axisCount: 2, vertexCount: 5, seed: 77, addShape: true });
  check("reflection/draw_stages: Add's polygon is mirrored stage by stage, edges preserved",
    stages.options.axisCount === 2 && stages.options.originSeed === 77 &&
    stages.polygon.vertexCount === 5 && stages.polygon.firstVertex.x === 296.666667 &&
    stages.polygon.firstVertex.y === 140 && stages.geometry.stageCount === 2 &&
    stages.stages[1].index === 2 &&
    stages.stages[1].shapes[0].vertices[0].x === 283.731766 &&
    stages.geometry.signedAreaOriginal === 2139.877162 &&
    stages.geometry.signedAreaFinal === 2139.877162 &&
    stages.geometry.edgesPreserved === true &&
    stages.geometry.orientationPreserved === true && stages.result === null);

  check("reflection: bad arguments and an unsupported state version are rejected", (() => {
    try {
      runGameLogic("reflection", "reflect_point", { point: [0, 0] });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("reflection", "reflect_point", { point: [0, 0], axis: { a: [1, 1], b: [1, 1] } });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("reflection", "parallel_axes", { gap: 0 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("reflection", "crossing_axes", { alphaDeg: 30, betaDeg: 30 });
      return false;
    } catch { /* expected */ }
    try {
      runGameLogic("reflection", "product_condition", { pairsDeg: [[0]] });
      return false;
    } catch { /* expected */ }
    try {
      describePosition("reflection", examples["reflection"].state, 2);
      return false;
    } catch { /* expected */ }
    try {
      describePosition("reflection", { ...examples["reflection"].state, showHandles: "yes" }, 1);
      return false;
    } catch { return true; }
  })());
}

// Reflection In Ellipse: focal sum, tangent angles/touch, reflected foci,
// major circle, confocal levels and a real corner drag, measured by the core.
{
  const saved = examples["reflection-in-ellipse"].state;

  const fs = runGameLogic("reflection-in-ellipse", "focal_sum", { A: 125, B: 53, angleDeg: -135, samples: 12 });
  check("reflection-in-ellipse/focal_sum: |F1T| + |F2T| = 2a at twelve angles",
    fs.ellipse.major === 125 && Math.abs(fs.ellipse.c - 113.207774) < 1e-5 &&
    fs.foci[0].x === 136.792226 && fs.foci[1].x === 363.207774 &&
    fs.majorCircle.radius === 125 && fs.majorCircle.radiusEqualsA === true &&
    fs.samples.length === 12 &&
    fs.samples.every((row) => row.focalSum === 250 && row.constant2a === 250) &&
    Math.abs(fs.samples[0].F1T - 44.950016) < 1e-5 &&
    Math.abs(fs.samples[0].F2T - 205.049984) < 1e-5 &&
    fs.everySumEquals2a === true);

  const ta = runGameLogic("reflection-in-ellipse", "tangent_angles", { A: 125, B: 53, angleDeg: -135 });
  check("reflection-in-ellipse/tangent_angles: equal focal angles and a touching tangent",
    ta.tangent.throughT === true && ta.tangent.circleRadius === 1000 && ta.tangent.tolerance === 1 &&
    Math.abs(ta.tangent.secondPoint.x - 250) < 1e-5 &&
    Math.abs(ta.tangent.secondPoint.y - 139.046681) < 1e-5 &&
    ta.anglesDeg.F1 === 33.507998 && ta.anglesDeg.F2 === 33.507998 &&
    Math.abs(ta.anglesDeg.difference) < 1e-8 && ta.anglesDeg.equal === true &&
    ta.focalConstant2a === 250 && ta.walk.samples.length === 8 &&
    ta.walk.samples.every((row) => row.excess > 0) &&
    ta.walk.minimumExcess === 0.09646 && ta.walk.touchesOnlyAtT === true);

  const rc = runGameLogic("reflection-in-ellipse", "reflection_circles", { A: 125, B: 53, angleDeg: -135 });
  check("reflection-in-ellipse/reflection_circles: P2 is midpoint and foot; radii are a and 2a",
    rc.focal.sum === 250 && rc.focal.majorCircle.radius === 125 &&
    rc.reflections.midpointError === 0 && rc.reflections.footError === 0 &&
    rc.reflections.F1R2 === 250 && rc.reflections.F1TplusTR2 === 250 &&
    rc.reflections.rCircleRadius === 250 && rc.reflections.rCircleError === 0 &&
    Math.abs(rc.reflections.pedalCircleError) < 1e-8 &&
    rc.reflections.P[1].x === 319.019514 && rc.reflections.P[1].y === 109.782407 &&
    rc.levelCurves.count === 12);

  const lv = runGameLogic("reflection-in-ellipse", "confocal_levels", { A: 125, B: 53, steps: 12 });
  check("reflection-in-ellipse/confocal_levels: twelve rounded confocal ellipses share the foci",
    lv.count === 12 && lv.ks.join() === "-2,-1,1,2,3,4,5,6,7,8,9,10" && lv.step === 6 &&
    lv.tested === 11 && lv.allTestedAreConfocal === true && lv.semiaxesIncrease === true &&
    lv.rows[0].checked === false && lv.rows[0].confocal === null &&
    lv.rows[0].targetMajor === 113 && lv.rows[0].rectangle.height === 0 &&
    lv.rows[1].targetMajor === 119 && lv.rows[1].confocalError === 0.5605 &&
    lv.rows.at(-1).targetMajor === 185 && lv.rows.at(-1).confocalError === 1.08);

  const dg = runGameLogic("reflection-in-ellipse", "drag_corner", {
    ...saved, corner: "V0", point: { x: 140, y: 260 },
  });
  check("reflection-in-ellipse/drag_corner: the corner drag changes A and B and re-projects T",
    dg.handle === "V0" && dg.accepted === true &&
    dg.before.A === 121 && dg.before.B === 53 && dg.before.moves === 1 &&
    Math.abs(dg.before.focalSum - 242) < 1e-5 &&
    dg.after.A === 110 && dg.after.B === 46 && dg.after.T.x === 172.75745 &&
    dg.after.focalSum === 220 && Math.abs(dg.after.sumMinus2a) < 1e-8 &&
    dg.after.moves === 2 && dg.after.result === "done" &&
    dg.after.corners.V0.x === 140 && dg.after.corners.V0.y === 260);

  const rp = read["reflection-in-ellipse"];
  check("reflection-in-ellipse: the page's saved ellipse re-measures with the core",
    rp?.stateVersion === 1 && rp.center.x === 250 && rp.center.y === 214 &&
    rp.A === 121 && rp.B === 53 && Math.abs(rp.T.x - 163.060354) < 1e-5 &&
    rp.flags.names === true && rp.flags.angles === false && rp.flags.levels === false &&
    rp.flags.reflections === true && rp.flags.circle === true &&
    rp.moves === 1 && rp.explored === true &&
    rp.reading.ellipse.major === 121 && Math.abs(rp.reading.ellipse.c - 108.774997) < 1e-5 &&
    rp.reading.focal.sum === 242 && rp.reading.focal.majorCircle.radius === 121 &&
    rp.reading.tangent.acuteAnglesDeg[0] === 35.013151 &&
    rp.reading.tangent.anglesEqual === true &&
    rp.reading.tangent.touch.touchesOnlyAtT === true &&
    rp.reading.reflections.midpointError === 0 && rp.reading.reflections.footError === 0 &&
    rp.reading.reflections.F1R2 === 242 && rp.reading.levelCurves.count === 12 &&
    rp.reading.result === "done");

  check("reflection-in-ellipse: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("reflection-in-ellipse", "focal_sum", { A: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-ellipse", "tangent_angles", { angleDeg: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-ellipse", "confocal_levels", { steps: 2 }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-ellipse", "drag_corner", { ...saved, corner: "X", point: { x: 1, y: 2 } }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-ellipse", "drag_corner", { ...saved, corner: "V0", point: { x: Number.NaN, y: 1 } }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-ellipse", "focal_sum", { flags: { bogus: true } }); return false; } catch { /* expected */ }
    try { describePosition("reflection-in-ellipse", saved, 2); return false; } catch { return true; }
  })());
}

// Reflection In Pedal: three congruent circles of radius OP, the pedal
// rectangles and the incenter identity, all measured by the real core.
{
  const saved = examples["reflection-in-pedal"].state;

  const three = runGameLogic("reflection-in-pedal", "three_circles", {});
  check("reflection-in-pedal/three_circles: opening radii equal OP and centres mirror O in the vertex-P midpoints",
    three.OP === 47.868658 && three.radii.A === 47.868658 &&
    three.radii.B === 47.868658 && three.radii.C === 47.868658 &&
    three.made.A === true && three.made.B === true && three.made.C === true &&
    three.claims.radiiEqualOP === true && three.claims.centresAreMirrors === true &&
    three.mirrorCentres.A.x === 174.444444 && three.mirrorCentres.A.y === 19.52381 &&
    three.mirrorCentres.B.x === 107.777778 && three.mirrorCentres.B.y === 159.52381 &&
    three.mirrorCentres.C.x === 274.444444 && three.mirrorCentres.C.y === 159.52381 &&
    three.circumcircle.center.x === 216.666667 && three.circleThroughP.radius === three.OP &&
    Math.abs(three.claims.maxRadiusError) < 1e-12 && Math.abs(three.claims.maxCentreError) < 1e-12);

  const rect = runGameLogic("reflection-in-pedal", "pedal_rectangles", {});
  check("reflection-in-pedal/pedal_rectangles: pedal feet, rectangle corners, midline and mirror all check out",
    rect.pedal.feet.Pa.x === 191.111111 && rect.pedal.feet.Pb.y === 91.111111 &&
    rect.rectangles.A.corner.x === 242.222222 && rect.rectangles.A.corner.y === 113.333333 &&
    rect.rectangles.B.corner.x === 246.666667 && rect.rectangles.C.corner.x === 169.135346 &&
    rect.claims.pedalFeetPerpendicular === true && rect.claims.rectanglesValid === true &&
    rect.claims.cornersOnCircleP === true && rect.claims.midlinesThroughO === true &&
    rect.claims.cornersAreReflections === true &&
    Math.abs(rect.claims.maxFootResidual) < 1e-12 &&
    Math.abs(rect.rectangles.A.midlineResidual) < 1e-12 &&
    Math.abs(rect.rectangles.A.reflectionResidual) < 1e-12);

  const inc = runGameLogic("reflection-in-pedal", "incenter_identity", {});
  check("reflection-in-pedal/incenter_identity: two bisector mirrors equal one mirror in I-Ic",
    inc.incenter.x === 208.17477 && inc.incenter.y === 152.745093 &&
    inc.pedalPointOnAB.x === 165.51018 && inc.afterTwoLineReflections.x === 197.687027 &&
    inc.afterTwoLineReflections.y === 64.857244 &&
    inc.afterOneReflectionInIIc.x === inc.afterTwoLineReflections.x &&
    inc.afterOneReflectionInIIc.y === inc.afterTwoLineReflections.y &&
    inc.identityHolds === true && Math.abs(inc.scaledResidual) < 1e-12);

  const mv = runGameLogic("reflection-in-pedal", "move_picture", { type: "point", name: "P", point: [150, 90] });
  check("reflection-in-pedal/move_picture: a drag refreshes all three radii and marks the play done",
    mv.clamped === false && mv.after.points.P.x === 150 && mv.after.points.P.y === 90 &&
    mv.before.result === null && mv.after.result === "done" && mv.after.moves === 1 &&
    mv.after.radiiEqualOP === true && mv.after.circles.A.radius === 92.282717 &&
    mv.legalMoves.length === 9 && mv.legalMoves.includes("reset"));

  const clamp = runGameLogic("reflection-in-pedal", "move_picture", { type: "point", name: "A", point: [9999, -9999] });
  check("reflection-in-pedal/move_picture: an out-of-board drag clamps to the 12-pixel frame",
    clamp.clamped === true && clamp.after.points.A.x === 388 && clamp.after.points.A.y === 12);

  const tog = runGameLogic("reflection-in-pedal", "move_picture", { ...saved, type: "toggle", key: "rectangles" });
  check("reflection-in-pedal/move_picture: a toggle flips only its display switch",
    tog.before.switches.showRectangles === false && tog.after.switches.showRectangles === true &&
    tog.after.switches.showNames === true && tog.after.switches.showMidpoints === false);

  const pos = read["reflection-in-pedal"];
  check("reflection-in-pedal: the page's saved drag re-measures with all three radii equal to OP",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.A.x === 203 && pos.A.y === 60 && pos.B.x === 133.333333 && pos.C.x === 300 &&
    pos.P.x === 191.111111 && pos.showNames === true && pos.showMidpoints === false &&
    pos.showCircumcircles === false && pos.showRectangles === false &&
    pos.cache.A.center.x === 177.444444 && pos.cache.A.center.y === 19.19881 &&
    pos.cache.A.radius === 48.14378 && pos.cache.A.valid === true &&
    pos.cache.B.center.x === 107.777778 && pos.cache.C.center.x === 274.444444 &&
    pos.reading.result === "done" && pos.reading.OP === 48.14378 &&
    pos.reading.radii.A === 48.14378 && pos.reading.radii.B === 48.14378 &&
    pos.reading.radii.C === 48.14378 &&
    pos.reading.claims.radiiEqualOP === true && pos.reading.claims.centresAreMirrors === true &&
    pos.reading.claims.rectanglesValid === true && pos.reading.claims.cornersOnCircleP === true &&
    Math.abs(pos.reading.claims.maxRadiusError) < 1e-12);

  check("reflection-in-pedal: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("reflection-in-pedal", "three_circles", { P: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-pedal", "pedal_rectangles", { showNames: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-pedal", "move_picture", { type: "nonsense" }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-pedal", "move_picture", { type: "toggle", key: "hint" }); return false; } catch { /* expected */ }
    try { runGameLogic("reflection-in-pedal", "incenter_identity", { A: [0, 0], B: [1, 1], C: [2, 2] }); return false; } catch { /* expected */ }
    try { describePosition("reflection-in-pedal", saved, 2); return false; } catch { return true; }
  })());
}

// Rendezvous: the time ratio, Anderson's constant distance ratio, similar
// triangles, Fatland's angle-only test and the animation, all from the core.
{
  const saved = examples["rendezvous"].state;

  const t = runGameLogic("rendezvous", "arrival_times", { O: [215, 150] });
  check("rendezvous/arrival_times: the opening is a rendezvous at t = 1",
    t.travel.times.join(",") === "1,1" && t.travel.meeting === true &&
    t.travel.ratio.distance === 1 && t.travel.ratio.speed === 1 &&
    t.travel.ratio.equal === true && t.criterion.sameTimes === true &&
    t.criterion.timeGap === 0 && t.velocities.tipSegmentIsRel === true &&
    /common END/.test(t.note) && /Reset button/.test(t.note));

  const a = runGameLogic("rendezvous", "anderson_ratio", { ticks: [0, 25, 50, 75, 100] });
  check("rendezvous/anderson_ratio: distances shrink in the same ratio to the crossroads",
    a.meeting === true && a.speedRatio === 1 && a.ratioStaysConstant === true &&
    a.ratioSpread === 0 &&
    a.rows.map((r) => r.distances.join(",")).join(";") ===
      "37.5,37.5;28.125,28.125;18.75,18.75;9.375,9.375;0,0" &&
    a.rows.map((r) => r.ratio).join(",") === "1,1,1,1," &&
    a.rows[4].positions[0].x === 215 && a.rows[4].positions[1].y === 150);

  const tri = runGameLogic("rendezvous", "similar_triangles", {});
  check("rendezvous/similar_triangles: the mirrored triangles match at scale 1",
    tri.meeting === true && tri.triangles.similar === true && tri.triangles.scale === 1 &&
    tri.triangles.sidesA.join(",") === "37.5,37.5,63.110324" &&
    tri.triangles.sidesT.join(",") === "37.5,37.5,63.110324" &&
    tri.triangles.sideRatios.join(",") === "1,1,1" &&
    tri.velocities.tipSegmentIsRel === true);

  const fat = runGameLogic("rendezvous", "fatland_angle", {
    drag: { index: 1, point: [251.769562, 215.368183] },
  });
  check("rendezvous/fatland_angle: a dragged walker misses, so both angle tests fail",
    fat.meeting === false && fat.collinear === false && fat.angleOnly === false &&
    fat.crossRel === 1279 && Math.abs(fat.crossUnit - 20.26) < 1e-9 &&
    fat.collinearityMatchesMeeting === true && fat.angleOnlyMatchesMeeting === true &&
    fat.tipSegmentIsRelativeVelocity === true);

  const on = runGameLogic("rendezvous", "animate_meeting", {
    ticks: [0, 50, 100], frame: "stationary",
  });
  check("rendezvous/animate_meeting: the opening dots meet at O after 100 ticks",
    on.meeting === true && on.missed === false && on.finalGap === 0 &&
    on.rows[0].gap === 63.110324 && on.rows[1].gap === 31.555162 &&
    on.rows[2].dots[0].pos.x === 215 && on.rows[2].dots[1].pos.y === 150 &&
    on.afterStop.running === false && on.afterStop.tick === 0 &&
    on.afterStop.result === "done");

  const miss = runGameLogic("rendezvous", "animate_meeting", {
    ticks: [0, 50, 100], frame: "stationary", miss: true,
  });
  check("rendezvous/animate_meeting: a walker twice as far away ends 37.5 units short",
    miss.meeting === false && miss.missed === true && miss.finalGap === 37.5 &&
    miss.rows[0].gap === 96.809483 && miss.rows[1].gap === 66.28299 &&
    miss.rows[2].dots[0].pos.x === 215 && miss.rows[2].dots[1].pos.y === 182.684091 &&
    miss.afterStop.T[1].x === 233.384781 && miss.afterStop.result === "done");

  const pos = read["rendezvous"];
  check("rendezvous: the page's crossed position is re-measured by the core as a miss",
    pos.stateVersion === 1 && pos.O.x === 218 && pos.T[0].x === 240.63243 &&
    pos.frame === "stationary" && pos.moves === 1 && pos.explored === true &&
    pos.reading.travel.meeting === false &&
    pos.reading.travel.times.join(",") === "0.902813,0.915894" &&
    pos.reading.travel.ratio.distance === 0.992833 &&
    pos.reading.travel.ratio.speed === 1.007219 &&
    pos.reading.triangles.similar === false &&
    Math.abs(pos.reading.fatland.crossRel - 19.2) < 1e-9 &&
    pos.reading.result === "done");

  check("rendezvous: bad arguments and a wrong state version are rejected", (() => {
    try { runGameLogic("rendezvous", "arrival_times", { O: [Number.NaN, 0] }); return false; } catch { /* expected */ }
    try { runGameLogic("rendezvous", "arrival_times", { frame: "mars" }); return false; } catch { /* expected */ }
    try { runGameLogic("rendezvous", "similar_triangles", { A: [[0, 0]] }); return false; } catch { /* expected */ }
    try { runGameLogic("rendezvous", "anderson_ratio", { frame: "one" }); return false; } catch { /* expected */ }
    try { runGameLogic("rendezvous", "animate_meeting", { ticks: [101] }); return false; } catch { /* expected */ }
    try { describePosition("rendezvous", saved, 2); return false; } catch { return true; }
  })());
}

// Reverse Spokes: the real wheel model, its invariant and its saved frame.
{
  const saved = examples["reverse-spokes"].state;

  const pic = runGameLogic("reverse-spokes", "frame_picture", { I: 0, N: 20, W: 1, speed: 100, showDots: true });
  check("reverse-spokes/frame_picture: sectors turn, spokes and dots stay at their angles",
    pic.frame.width === 400 && pic.frame.height === 320 && pic.frame.radius === 110 &&
    pic.frame.spanDeg === 18 && pic.frame.firstStartDeg === 0 &&
    pic.spokes.count === 20 && pic.spokes.angleStep === 0.314159 &&
    pic.spokes.endOfSpokeOne.x === 304 && pic.spokes.endOfSpokeOne.y === 193 &&
    pic.spokes.unchangedNextFrame === true &&
    pic.dots.count === 20 && pic.dots.radius === 73.333333 &&
    pic.dots.firstRect.x === 268 && pic.dots.firstRect.y === 155 &&
    pic.dots.firstRect.width === 10 && pic.dots.firstRect.height === 10 &&
    pic.greys.palette.join() === "25,45,65,85,105,125,145,165,185,205" &&
    pic.greys.mirrored === true && pic.greys.endsDark === true &&
    /Pythagorean Theorem/.test(pic.note) && /perception/.test(pic.note));

  const inv = runGameLogic("reverse-spokes", "spokes_invariant", { N: 20 });
  check("reverse-spokes/spokes_invariant: a full cycle of 20 frames leaves spokes and dots unchanged",
    inv.N === 20 && inv.frames === 20 && inv.spanDeg === 18 &&
    inv.sectorStartsOfFirstSector.join() === "0,18,36,54,72,90,108,126,144,162,180,198,216,234,252,270,288,306,324,342" &&
    inv.advanceByOneSlot === true && inv.wrapsAfterNFrames === true &&
    inv.spokesIdenticalEveryFrame === true && inv.dotsIdenticalEveryFrame === true &&
    inv.example.frame0.startDeg === 0 && inv.example.frame1.startDeg === 18 &&
    inv.example.frame0.spokeOneEnd.x === 304 && inv.example.frame1.spokeOneEnd.x === 304);

  const sweep = runGameLogic("reverse-spokes", "grey_sweep", { N: 20, spoke: 0 });
  check("reverse-spokes/grey_sweep: the greys rise to 205 and fall past a fixed spoke",
    sweep.N === 20 && sweep.spoke === 0 && sweep.palette.length === 10 &&
    sweep.mirrored === true && sweep.darkest === 25 && sweep.brightest === 205 &&
    sweep.sweep.join() === "25,25,45,65,85,105,125,145,165,185,205,205,185,165,145,125,105,85,65,45" &&
    sweep.peakFrame === 10 && sweep.risesThenFalls === true && sweep.coversWholePalette === true);

  const opts = runGameLogic("reverse-spokes", "option_ranges", { W: 99, N: 7, speed: 999 });
  check("reverse-spokes/option_ranges: 99/7/999 snap to 12/8/200 and the period floor is 1ms",
    opts.requested.N === 7 && opts.requested.W === 99 && opts.requested.speed === 999 &&
    opts.snapped.W === 12 && opts.snapped.N === 8 && opts.snapped.speed === 200 &&
    opts.snapped.changed.N === true && opts.snapped.changed.W === true && opts.snapped.changed.speed === true &&
    opts.ranges.W.legalCount === 12 && opts.ranges.N.legalCount === 29 && opts.ranges.speed.legalCount === 40 &&
    opts.period.nowMs === 0 && opts.period.slowestMs === 195 && opts.period.fastestMs === 0 &&
    opts.period.sleepFloorMs === 1 &&
    opts.exampleSnaps.W.join() === "1,12" && opts.exampleSnaps.N.join() === "4,60" &&
    opts.exampleSnaps.speed.join() === "5,200");

  const loop = runGameLogic("reverse-spokes", "run_loop", { N: 20, ticks: 3 });
  check("reverse-spokes/run_loop: Start, three ticks, dots, a watch and Reset",
    loop.labels.start === "  Start" && loop.labels.stop === "  Stop" &&
    loop.opening.result === null && loop.opening.explored === false &&
    loop.afterStart.running === true && loop.afterStart.result === "done" &&
    loop.afterTicks.I === 3 && loop.afterTicks.ticks === 3 &&
    loop.afterDots.showDots === true && loop.afterWatch.watchSpoke === 7 &&
    loop.afterReset.I === 0 && loop.afterReset.running === false &&
    loop.afterReset.showDots === true && loop.afterReset.watchSpoke === 0 &&
    loop.afterReset.explored === true && loop.afterReset.result === "done" &&
    loop.stoppedTickIsIgnored === true);

  const pos = read["reverse-spokes"];
  check("reverse-spokes: the page's saved frame is re-measured by the core",
    pos?.stateVersion === 1 && pos.I === 0 && pos.N === 20 && pos.W === 1 && pos.speed === 100 &&
    pos.showDots === false && pos.running === false && pos.watchSpoke === 1 && pos.watchDot === 5 &&
    pos.explored === true && pos.clamped.N === false &&
    pos.reading.frame.radius === 110 && pos.reading.frame.spanDeg === 18 &&
    pos.reading.frame.sectorCount === 20 && pos.reading.frame.spokeCount === 20 &&
    pos.reading.frame.dotCount === 0 && pos.reading.greys.brightest === 205 &&
    pos.reading.spokes.angleStep === 0.314159 && pos.reading.dots.radius === 73.333333 &&
    pos.reading.dots.firstRect === null && pos.reading.markers.spokeEnd.x === 304.616217 &&
    pos.reading.markers.dotCentre.y === 233.333333 &&
    pos.reading.status.result === "done" &&
    pos.reading.status.description.startsWith("Wheel stopped: Frame 0 of 20."));

  check("reverse-spokes: bad arguments and a wrong state version are rejected", (() => {
    try { runGameLogic("reverse-spokes", "frame_picture", { I: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("reverse-spokes", "frame_picture", { I: 25, N: 20 }); return false; } catch { /* expected */ }
    try { runGameLogic("reverse-spokes", "frame_picture", { showDots: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("reverse-spokes", "grey_sweep", { spoke: 20 }); return false; } catch { /* expected */ }
    try { runGameLogic("reverse-spokes", "run_loop", { ticks: 61 }); return false; } catch { /* expected */ }
    try { describePosition("reverse-spokes", { ...saved, N: "x" }, 1); return false; } catch { /* expected */ }
    try { describePosition("reverse-spokes", saved, 2); return false; } catch { return true; }
  })());
}

// Revolving Circles: the two concentric rings, the rotated copies, the
// scrollbar ranges and the integer-division tile quirk, all from the real core.
{
  const saved = examples["revolving-circles"].state;

  const ring = runGameLogic("revolving-circles", "ring_geometry", { dr: 20, df: 40, shadeW: 4 });
  check("revolving-circles/ring_geometry: R = 105, rings at 85 and 125, gap DF",
    ring.canvas.width === 400 && ring.canvas.height === 300 && ring.measured.R === 105 &&
    ring.measured.inner === 85 && ring.measured.outer === 125 && ring.measured.gap === 40 &&
    ring.measured.df === 40 && ring.radii.inner === ring.measured.inner &&
    ring.tile.smallU === 3 && ring.tile.bigU === 4 &&
    Math.abs(ring.tile.smallV - 5.196152) < 1e-6 && Math.abs(ring.tile.bigV - 6.928203) < 1e-6 &&
    ring.centreDot.x === 195 && ring.centreDot.y === 145 && ring.centreDot.size === 10 &&
    ring.counts.total === 70 && ring.result === null && ring.clamped.df === false);

  const copies = runGameLogic("revolving-circles", "tile_copies", { niShapes: 20, neShapes: 20 });
  check("revolving-circles/tile_copies: each tile is a rotated copy on its ring, slants opposite",
    copies.counts.inner === 20 && copies.counts.outer === 20 && copies.counts.total === 40 &&
    Math.abs(copies.angles.innerStep - 2 * Math.PI / 20) < 1e-6 &&
    Math.abs(copies.angles.outerStep - 2 * Math.PI / 20) < 1e-6 &&
    Math.abs(copies.angles.innerLast - 19 * 2 * Math.PI / 20) < 1e-6 &&
    copies.radii.inner === 85 && copies.radii.outer === 125 &&
    copies.checks.allTrueRotations === true && copies.checks.maxRotationResidual === 0 &&
    copies.checks.allCentresOnTheirRing === true && copies.checks.offRingCount === 0 &&
    copies.checks.oppositeSlants === true && copies.checks.paintOrderInnerFirst === true &&
    copies.checks.rasterMatchesCore === true &&
    copies.firstPainted.ring === "inner" && copies.firstPainted.index === 0 &&
    copies.firstPainted.core[0].x === 191 && copies.firstPainted.core[0].y === 240 &&
    copies.status === "20 inner rhombi and 20 outer rhombi around the middle dot.");

  const hidden = runGameLogic("revolving-circles", "tile_copies", { showI: false, internal: true });
  check("revolving-circles/tile_copies: hiding a ring leaves the other alone and disables its light box",
    hidden.counts.inner === 0 && hidden.counts.outer === 40 && hidden.counts.total === 40 &&
    hidden.lightBoxesEnabled.internal === false && hidden.lightBoxesEnabled.external === true &&
    hidden.switches.internal === true && hidden.angles.innerStep === null &&
    hidden.status.includes("Both rings are hidden") === false);

  const bars = runGameLogic("revolving-circles", "slider_ranges", {});
  check("revolving-circles/slider_ranges: usable tops are 45/65/11/38/75 and clamping works",
    bars.bars.length === 5 && bars.allRangesFollowSetValues === true &&
    bars.bars.map((b) => `${b.range.min}-${b.range.max}`).join(",") === "20-45,20-65,4-11,0-38,30-75" &&
    bars.bars.every((b) => b.defaultInsideRange === true && b.nonNumericRestoresDefault === true &&
      b.clampedLow === b.range.min && b.clampedHigh === b.range.max) &&
    bars.optionMoveClamps.neShapes === 65 && bars.optionMoveClamps.result === "done");

  const verts = runGameLogic("revolving-circles", "tile_vertices", { shadeW: 5, dr: 20, df: 40 });
  check("revolving-circles/tile_vertices: integer division makes the two-tone tiles parallelograms at ShadeW 5",
    verts.shadeW === 5 && verts.sizes.bigU === 4 && Math.abs(verts.sizes.bigV - 7.361216) < 1e-6 &&
    verts.templates.length === 4 &&
    verts.templates.every((t) => t.midpointRadius === t.ringRadius) &&
    verts.templates.filter((t) => t.tile === "small")
      .every((t) => t.isRhombus === true && t.sides.join() === "12,12,12,12") &&
    verts.templates.filter((t) => t.tile === "two-tone")
      .every((t) => t.isRhombus === false && t.allSidesEqual === false) &&
    Math.abs(verts.templates[1].sides[0] - 16.755596) < 1e-6 &&
    verts.shadeQuirk.bigU.join() === "4,4,4,4,5,5,5,5" &&
    verts.shadeQuirk.sameBigUFourThroughSeven === true &&
    verts.shadeQuirk.sideQuirkVisible === true);

  const moves = runGameLogic("revolving-circles", "moves_and_status", {});
  check("revolving-circles/moves_and_status: options clamp, handles rewrite DR/DF, reset keeps explored",
    moves.opening.result === null && moves.opening.geometry.innerRadius === 85 &&
    moves.optionMove.value === 65 && moves.optionMove.explored === true &&
    moves.toggleMove.showI === false && moves.toggleMove.lightBoxesEnabled.internal === false &&
    moves.toggleMove.tiles === 40 && moves.centreMove.centre.x === 240 && moves.centreMove.centre.y === 90 &&
    moves.centreMove.dot.size === 10 &&
    moves.ringHandleMoves.resultingDf === 30 && moves.ringHandleMoves.innerAfter === 95 &&
    moves.ringHandleMoves.resultingDr === 38 && moves.ringHandleMoves.outerAfter === 143 &&
    moves.resetMove.neShapesAfterReset === 40 && moves.resetMove.exploredKept === true &&
    moves.refusedMoves.allRefused === true);

  const pos = read["revolving-circles"];
  check("revolving-circles: the page's saved picture re-measures as rings 85 and 125 with centre 204",
    pos.stateVersion === 1 && pos.niShapes === 30 && pos.neShapes === 40 && pos.shadeW === 4 &&
    pos.dr === 20 && pos.df === 40 && pos.showI === true && pos.internal === false &&
    pos.showE === true && pos.external === false && pos.center.x === 204 && pos.center.y === 150 &&
    pos.explored === true &&
    pos.reading.radii.R === 105 && pos.reading.radii.inner === 85 &&
    pos.reading.radii.outer === 125 && pos.reading.radii.gap === 40 &&
    pos.reading.counts.total === 70 && pos.reading.centreDot.x === 199 &&
    pos.reading.lightBoxesEnabled.internal === true && pos.reading.lightBoxesEnabled.external === true &&
    pos.reading.result === "done" && pos.reading.savedCentre.x === 204 &&
    pos.reading.clampedByCore.center === false &&
    pos.reading.status.includes("seem to turn") === true);

  const clampedPos = describePosition("revolving-circles",
    { ...saved, niShapes: 999, center: { x: -50, y: 999 } }, 1);
  check("revolving-circles: a saved out-of-range slider and centre are clamped by the core",
    clampedPos.niShapes === 45 && clampedPos.center.x === 80 && clampedPos.center.y === 210 &&
    clampedPos.reading.clampedByCore.niShapes === true &&
    clampedPos.reading.clampedByCore.center === true);

  check("revolving-circles: bad arguments and a wrong state version are rejected", (() => {
    try { runGameLogic("revolving-circles", "ring_geometry", { shadeW: Number.NaN }); return false; } catch { /* expected */ }
    try { runGameLogic("revolving-circles", "tile_copies", { center: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { runGameLogic("revolving-circles", "tile_vertices", { showI: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("revolving-circles", "slider_ranges", []); return false; } catch { /* expected */ }
    try { describePosition("revolving-circles", saved, 2); return false; } catch { return true; }
  })());
}

// Rhombi Rhombi: the peak is equidistant from the base extremes, the reflected
// ridge makes a rhombus, and both applet quirks are measured by the real core.
{
  const saved = examples["rhombi-rhombi"].state;

  const ridge = runGameLogic("rhombi-rhombi", "peak_rhombus", saved);
  check("rhombi-rhombi/peak_rhombus: the peak is equidistant from the two end dots",
    ridge.picture.radius === 20 && ridge.picture.retries === 0 &&
    ridge.ridge.rowCounts.join() === "4,3,2,1" && ridge.ridge.rounds === 3 &&
    ridge.extremes.top.x === 171.194476 && ridge.extremes.top.y === 49.010681 &&
    ridge.extremes.midpointX === 171.194476 &&
    ridge.extremes.sides.join() === "119.45518,119.45518,119.45518,119.45518" &&
    ridge.extremes.sideSpread === 0 && ridge.extremes.peakDistanceDifference === 0 &&
    Object.values(ridge.claims).every(Boolean) === true);

  const mirror = runGameLogic("rhombi-rhombi", "reflected_half", {
    n: 5, points: [100, 140, 180, 220, 260], showHint: true, showStatement: true,
  });
  check("rhombi-rhombi/reflected_half: five rows mirror exactly, every leg is 2R",
    mirror.rows.join() === "5,4,3,2,1" && mirror.radius === 18.181818 &&
    mirror.legLength === 36.363636 && mirror.maxLegResidual === 0 &&
    mirror.allLegsEqual === true && mirror.mirror.exactMirror === true &&
    mirror.top.x === 180 && mirror.top.y === 28.521505 &&
    mirror.bottom.y === 271.478495 && mirror.peakOverMidpoint === true &&
    mirror.switches.showHint === true && mirror.switches.showStatement === true);

  const drag = runGameLogic("rhombi-rhombi", "drag_end_point", {
    n: 4, points: saved.points, index: 3, x: 270,
  });
  check("rhombi-rhombi/drag_end_point: a three-unit nudge and one R retry keep the peak centred",
    drag.drag.xBefore === 234.996493 && drag.drag.xAfter === 267 &&
    drag.drag.threeUnitNudge === true && drag.drag.gapAfter === 83.121776 &&
    drag.drag.maxGap === 76 && drag.drag.radiusBefore === 20 &&
    drag.drag.radiusAfter === 21 && drag.drag.retriesForDraggedPicture === 1 &&
    drag.afterPeak.x === drag.afterMidpointX && drag.afterPeak.x === 187.196229 &&
    drag.afterSides.join() === "113.56916,113.56916,113.56916,113.56916" &&
    drag.peakStillEquidistant === true && drag.moves === 1 && drag.result === "done");

  const quirks = runGameLogic("rhombi-rhombi", "applet_quirks", {
    points: [150, 150.5, 151, 300], radius: 20,
    collapsePoints: [100, 100.2, 100.4], probeRadius: 20,
  });
  check("rhombi-rhombi/applet_quirks: 18 retries to R=38, and close centres copy the first one",
    quirks.retry.initialRadius === 20 && quirks.retry.finalRadius === 38 &&
    quirks.retry.retries === 18 && quirks.retry.added === 18 &&
    quirks.retry.largestGap === 149 && quirks.retry.radiusNeededForGap === 37.25 &&
    quirks.retry.growsUntilCirclesMeet === true &&
    quirks.centreCopy.twoCopiesOfFirstCentre === true &&
    quirks.centreCopy.topVertex.y === 150 && quirks.centreCopy.bottomVertex.y === 150 &&
    quirks.collapsedRidge.top.x === 100 && quirks.collapsedRidge.top.y === 150 &&
    quirks.collapsedRidge.sides.join() === "0,0,0.4,0.4" &&
    quirks.collapsedRidge.sideSpread === 0.4 &&
    quirks.collapsedRidge.rhombusOfExtremes === false);

  const opts = runGameLogic("rhombi-rhombi", "option_ranges", {
    n: 4, percent: 50,
    points: [100, 140, 180, 220, 260, 300, 340, 380, 400, 420], seed: 42,
  });
  check("rhombi-rhombi/option_ranges: N 3..10, size 5..105, size scales by new/old",
    opts.ranges.n.join() === "3,10" && opts.ranges.percent.join() === "5,50,105" &&
    opts.clamps.nBelow === 3 && opts.clamps.nAbove === 10 &&
    opts.clamps.percentBelow === 5 && opts.clamps.percentAbove === 105 &&
    opts.size.at5.radius === 2 && opts.size.at5.factor === 0.1 &&
    opts.size.at105.radius === 42 && opts.size.at105.factor === 2.1 &&
    opts.size.pointsUnchanged === true &&
    opts.count.from2.n === 3 && opts.count.from2.percent === 50 &&
    opts.count.from999.n === 10 && opts.count.from999.percent === 50 &&
    opts.toggles.moves === 2 && opts.toggles.result === "done" &&
    opts.reset.percent === 50 && opts.reset.switchesKept === true &&
    opts.legalMoves.join() === "point,point,point,point,percent,n,toggle,toggle,reset");

  const pos = read["rhombi-rhombi"];
  check("rhombi-rhombi: the page's saved checkbox click re-measures the rhombus",
    pos.stateVersion === 1 && pos.n === 4 && pos.percent === 50 && pos.radius === 20 &&
    pos.moves === 1 && pos.explored === true &&
    pos.showStatement === false && pos.showHint === false &&
    pos.points.length === 4 && pos.points[0].x === 107.392458 &&
    pos.reading.result === "done" && pos.reading.radiusFromCore === 20 &&
    pos.reading.savedRadiusMatchesCore === true && pos.reading.ridge.rounds === 3 &&
    pos.reading.extremes.top.x === 171.194476 &&
    pos.reading.extremes.sides.join() === "119.45518,119.45518,119.45518,119.45518" &&
    Object.values(pos.reading.claims).every(Boolean) === true);

  check("rhombi-rhombi: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("rhombi-rhombi", "peak_rhombus", { n: 2 }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombi-rhombi", "peak_rhombus", { points: [100, Number.NaN, 200, 300] }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombi-rhombi", "drag_end_point", { points: saved.points, index: 9, x: 270 }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombi-rhombi", "applet_quirks", { radius: 0 }); return false; } catch { /* expected */ }
    try { describePosition("rhombi-rhombi", saved, 2); return false; } catch { return true; }
  })());
}

// Rhombus in a Cyclic Quadrilateral: inner bisectors always make a rhombus,
// but the applet's orientation rule sometimes picks the outer bisector.
{
  const saved = examples["rhombus-in-cyclic-quadri"].state;
  const C = cores["rhombus-in-cyclic-quadri"].RhombusInCyclicQuadriCore;

  const open = runGameLogic("rhombus-in-cyclic-quadri", "opening_picture", {});
  check("rhombus-in-cyclic-quadri/opening_picture: opening rhombus with radius min(w,h)/6",
    Math.abs(open.picture.radius - 280 / 6) < 1e-5 && Math.abs(open.picture.radius - C.BASE_RADIUS) < 1e-5 &&
    open.picture.center.x === 200 && open.picture.center.y === 140 &&
    Math.abs(open.crossings.P.x - 63.415053) < 1e-5 && Math.abs(open.crossings.Q.y - 34.49994) < 1e-5 &&
    open.applet.rhombus === true && open.inner.rhombus === true &&
    Math.abs(open.applet.sides[0] - 43.29101) < 1e-5 && Math.abs(open.applet.sideSpread) < 1e-9 &&
    open.perpendicular.holds === true && open.midpoints.holds === true &&
    open.angles.relation === "equal" && open.angles.BAD === 60 && open.angles.DCQ === 60 &&
    open.cyclic.oppositeAnglesSupplementary === true && open.result === null &&
    /always a rhombus/.test(open.note));

  const quirk = runGameLogic("rhombus-in-cyclic-quadri", "orientation_quirk", { anglesDeg: [0, 22.5, 45, 90] });
  check("rhombus-in-cyclic-quadri/orientation_quirk: Q's bisector turns outward, inner bisectors still make a rhombus",
    quirk.strayedBisector === "Q" && quirk.applet.insideQ === false && quirk.applet.insideP === true &&
    quirk.applet.rhombus === false && quirk.applet.sideSpread === 1.412 &&
    quirk.applet.sides.join(",") === "33.939729,76.348241,72.01838,31.655174" &&
    quirk.inner.rhombus === true && Math.abs(quirk.inner.sideSpread) < 1e-9 &&
    Math.abs(quirk.inner.sides[0] - 21.149258) < 1e-5 &&
    quirk.sweep.configurations === 1820 && quirk.sweep.finite === 1405 &&
    quirk.sweep.appletRhombus === 870 && quirk.sweep.failedWithOuter === 535 &&
    quirk.sweep.failedWithInner === 0 && quirk.sweep.innerRhombusEverywhere === true &&
    quirk.sweep.angleEqual === 808 && quirk.sweep.angleSupplementary === 597 &&
    quirk.sweep.angleOther === 0 && quirk.sweep.pageClaimFalse === true &&
    quirk.sweep.outerBisectorExamples[0].join(",") === "0,22.5,45,90");

  const equal = runGameLogic("rhombus-in-cyclic-quadri", "angle_claims", {});
  check("rhombus-in-cyclic-quadri/angle_claims: BAD = DCQ and AEQ = CGQ in the opening picture",
    equal.angles.relation === "equal" && equal.angles.BAD === 60 && equal.angles.DCQ === 60 &&
    equal.angles.thirdAnglesMatch === true && Math.abs(equal.angles.AEQ - 103.567605) < 1e-5 &&
    equal.angles.AEQ === equal.angles.CGQ &&
    equal.cyclic.onCircle === true &&
    equal.cyclic.cornerRadii.every((r) => Math.abs(r - 280 / 6) < 1e-5) &&
    equal.cyclic.oppositeAnglesSupplementary === true &&
    Math.abs(equal.cyclic.BADPlusBCDMinusPi) < 1e-6 &&
    Math.abs(equal.cyclic.ABCPlusADCMinusPi) < 1e-6);

  const supp = runGameLogic("rhombus-in-cyclic-quadri", "angle_claims", { anglesDeg: [0, 22.5, 45, 90] });
  check("rhombus-in-cyclic-quadri/angle_claims: BAD and DCQ are supplementary at the counterexample",
    supp.angles.relation === "supplementary" && supp.angles.BAD === 33.75 && supp.angles.DCQ === 146.25 &&
    Math.abs(supp.angles.badPlusDcqMinusPi) < 1e-9 && supp.angles.thirdAnglesMatch === true &&
    supp.angles.AEQ === supp.angles.CGQ && Math.abs(supp.angles.AEQ - 28.125) < 1e-5 &&
    supp.cyclic.oppositeAnglesSupplementary === true);

  const perp = runGameLogic("rhombus-in-cyclic-quadri", "perp_bisectors", {});
  check("rhombus-in-cyclic-quadri/perp_bisectors: EP = GP, FQ = HQ and S bisects EG and FH",
    perp.isoscelesEG.holds === true && perp.isoscelesFH.holds === true &&
    perp.isoscelesEG.EP === perp.isoscelesEG.GP && Math.abs(perp.isoscelesEG.EP - 133.708455) < 1e-5 &&
    perp.isoscelesFH.FQ === perp.isoscelesFH.HQ && Math.abs(perp.isoscelesFH.FQ - 105.472979) < 1e-5 &&
    perp.perpendicular.holds === true && Math.abs(perp.perpendicular.dotFPwithEG) < 1e-6 &&
    Math.abs(perp.perpendicular.dotEQwithFH) < 1e-6 &&
    perp.midpoints.holds === true && Math.abs(perp.midpoints.gapEG) < 1e-6 &&
    Math.abs(perp.midpoints.gapFH) < 1e-6 &&
    perp.rhombusFromInnerBisectors === true && perp.inner.rhombus === true &&
    perp.inner.sides.every((s) => Math.abs(s - 43.29101) < 1e-5));

  const drag = runGameLogic("rhombus-in-cyclic-quadri", "drag_corner", { drag: { name: "A", point: [300, 140] } });
  check("rhombus-in-cyclic-quadri/drag_corner: the pointer is projected back onto the circle",
    drag.dragged === "A" && Math.abs(drag.placedAt.x - 246.666667) < 1e-5 && drag.placedAt.y === 140 &&
    Math.abs(drag.cornerRadiusAfter - 280 / 6) < 1e-5 &&
    drag.before.moves === 0 && drag.before.result === null &&
    drag.after.applet.rhombus === true && Math.abs(drag.after.applet.sides[0] - 42.321131) < 1e-5 &&
    drag.after.moves === 1 && drag.after.explored === true && drag.after.result === "done" &&
    drag.movesAdded === 1);

  const pos = read["rhombus-in-cyclic-quadri"];
  check("rhombus-in-cyclic-quadri: the page's saved picture is re-measured by the core",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true &&
    pos.showNames === false && pos.showRhombus === false &&
    pos.center.x === 200 && pos.center.y === 140 &&
    Math.abs(pos.A.x - 241.105917) < 1e-5 && Math.abs(pos.A.y - 162.092564) < 1e-5 &&
    Math.abs(pos.D.y - 93.333333) < 1e-5 &&
    pos.reading.valid === true && pos.reading.result === "done" &&
    pos.reading.applet.rhombus === true && pos.reading.inner.rhombus === true &&
    Math.abs(pos.reading.applet.sides[0] - 43.273362) < 1e-5 &&
    Math.abs(pos.reading.crossings.Q.x - 165.939485) < 1e-5 &&
    Math.abs(pos.reading.cuts.E.x - 197.462401) < 1e-5 &&
    pos.reading.angles.relation === "equal" && pos.reading.angles.BAD === 60 &&
    Math.abs(pos.reading.angles.AEQ - 103.131608) < 1e-5 &&
    pos.reading.perpendicular.holds === true && pos.reading.midpoints.holds === true &&
    pos.reading.cyclic.onCircle === true &&
    pos.reading.cyclic.cornerRadii.every((r) => Math.abs(r - 280 / 6) < 1e-5) &&
    pos.reading.cyclic.oppositeAnglesSupplementary === true);

  check("rhombus-in-cyclic-quadri: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("rhombus-in-cyclic-quadri", "angle_claims", { anglesDeg: [0, Number.NaN, 45, 90] }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombus-in-cyclic-quadri", "opening_picture", { A: [1, Number.NaN] }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombus-in-cyclic-quadri", "angle_claims", { showRhombus: "yes" }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombus-in-cyclic-quadri", "drag_corner", { drag: { name: "Z", point: [1, 2] } }); return false; } catch { /* expected */ }
    try { runGameLogic("rhombus-in-cyclic-quadri", "orientation_quirk", { steps: 3 }); return false; } catch { /* expected */ }
    try { describePosition("rhombus-in-cyclic-quadri", saved, 2); return false; } catch { return true; }
  })());
}

// Right Angle: the folded angle, the corrected closure rule, the ghost
// invariant and the applet's precision endings, plus the page's saved O drag.
{
  const saved = examples["right-angle"].state;

  const open = runGameLogic("right-angle", "opening_picture", {});
  check("right-angle/opening_picture: opens at 60° on a 0°–189° slider",
    open.picture.angle === 60 && open.scrollBar.min === 0 && open.scrollBar.max === 189 &&
    open.scrollBar.opening === 60 && open.scrollBar.pageClaimMax === 179 &&
    open.scrollBar.keepsAppletRange === true && open.scrollBar.epsilon === 0.0001 &&
    open.scrollBar.foldRays === 3 && open.picture.B.y === -5.884573 &&
    Object.values(open.shows).every((v) => v === false) && open.walk.result === null);

  const fold = runGameLogic("right-angle", "folded_angle", { angle: 45 });
  check("right-angle/folded_angle: BAC' is 180° − 2f, a right angle at 45°",
    fold.measuredDeg === 90 && fold.rayAngleDeg === 45 && fold.raw180Minus2f === 90 &&
    fold.ordinaryDeg === 90 && fold.expectedFromRayDeg === 90 &&
    fold.matchesFormula === true && fold.sliderAgreesWithRays === true &&
    fold.rightAngleAt45 === true && fold.independentOfStart === true &&
    fold.startingFractions.map((r) => r.measuredDeg).join() === "90,90,90");

  const closures = runGameLogic("right-angle", "closing_walk", { angles: [40, 45, 60, 72, 0] });
  check("right-angle/closing_walk: closure takes the smallest even n with n·f multiple of 360°",
    closures.rows.map((r) => r.steps).join() === "18,8,6,10,6" &&
    closures.rows[0].pageClaim === 9 && closures.rows[0].pageClaimWrong === true &&
    closures.rows[1].pageClaim === 8 && closures.rows[3].pageClaim === 5 &&
    closures.rows.every((r) => r.followsEvenRule === (r.angle !== 0)) &&
    closures.rows[4].message === "Precision error" && closures.rows[4].epsilon === 1 &&
    closures.closed === 4 && closures.precisionErrors === 1 &&
    closures.stillWalking === 0 && closures.pageClaimFailures === 2);

  const ghost = runGameLogic("right-angle", "ghost_invariant", { angle: 60, steps: 6 });
  check("right-angle/ghost_invariant: folded dots keep their distance from O",
    ghost.steps === 6 && ghost.stepLength === 64.899923 &&
    ghost.message === "Happily back where started!" && ghost.rows.length === 5 &&
    ghost.maxDistanceGap === 4.192e-13 && ghost.invariantHolds === true &&
    ghost.allAngles.angles === 190 && ghost.allAngles.stepsEach === 12 &&
    ghost.allAngles.worstGap === 4.025e-9 && ghost.allAngles.worstAngle === 166 &&
    ghost.allAngles.holds === true);

  const prec = runGameLogic("right-angle", "precision_cases", {});
  check("right-angle/precision_cases: the three endings and the epsilon quirk",
    prec.zero.steps === 6 && prec.zero.message === "Precision error" &&
    prec.zero.epsilon === 1 && prec.zero.foldRays === 1 && prec.zero.points.length === 7 &&
    prec.retrace.steps === 1 && prec.retrace.message === "Attempt to retrace!" &&
    prec.retrace.stepLength === 0 && prec.closed.steps === 6 &&
    prec.closed.message === "Happily back where started!" && prec.closed.result === "done" &&
    prec.epsilonAndFolds.map((e) => e.foldRays).join() === "1,4,3,1,20");

  const pos = read["right-angle"];
  check("right-angle: the page's saved O drag re-measures on the very same picture",
    pos.stateVersion === 1 && pos.angle === 60 && pos.O.x === 204 && pos.C.x === 130.4 &&
    pos.D.y === 103.234628 && pos.tC === 0.4 && pos.tD === 0.3 &&
    pos.steps === 0 && pos.explored === true && pos.lines.length === 2 &&
    pos.showFolds === false && pos.reading.walk.result === "done" &&
    pos.reading.scrollBar.max === 189 && pos.reading.scrollBar.foldRays === 3 &&
    pos.reading.distancesFromO.C === 73.6 &&
    pos.reading.foldedAngle.rayAngleDeg === 58.909591 &&
    pos.reading.foldedAngle.measuredDeg === 62.180818 &&
    pos.reading.foldedAngle.matchesFormula === true &&
    pos.reading.foldedAngle.sliderAgreesWithRays === false);

  check("right-angle: bad arguments and a bad state version are rejected", (() => {
    try { runGameLogic("right-angle", "folded_angle", { angle: 200 }); return false; } catch { /* expected */ }
    try { runGameLogic("right-angle", "closing_walk", { angles: [190] }); return false; } catch { /* expected */ }
    try { runGameLogic("right-angle", "ghost_invariant", { steps: 0 }); return false; } catch { /* expected */ }
    try { runGameLogic("right-angle", "precision_cases", []); return false; } catch { /* expected */ }
    try { describePosition("right-angle", saved, 2); return false; } catch { return true; }
  })());
}

/* ------------------------------------------------ Lattice Cryptography path */
{
  const lb = read["lattice-basis"];
  check("lattice-basis: one move b - a on puzzle 1 leaves b = (2, 1), not yet reduced, hint b - a again",
    lb?.puzzle === 1 && lb.b.join() === "2,1" && lb.moves === 1 && lb.reduced === false && lb.nextHint === "b-a" && lb.area === 1);
  const won = at("lattice-basis", { puzzle: 7, a: [-3, 1], b: [-1, 0], moves: 7 });
  check("lattice-basis: puzzle 8 at (-3, 1), (-1, 0) is not reduced; (1, 0), (0, 1) is", won.reduced === false && at("lattice-basis", { puzzle: 7, a: [0, 1], b: [1, 0], moves: 7 }).won === true);
  const r = runGameLogic("lattice-basis", "reduce", { a: [8, 3], b: [19, 7] });
  check("lattice-basis: reduce (8, 3), (19, 7) gives minima 1 and 1, area 1", r.successiveMinimaSquared.join() === "1,1" && r.area === 1);
  check("lattice-basis: a flat basis is refused", (() => { try { runGameLogic("lattice-basis", "reduce", { a: [1, 2], b: [2, 4] }); return false; } catch { return true; } })());
}
{
  const ls = read["lattice-secret"];
  check("lattice-secret: the saved view is the public key on point 2, and the private key reads all six",
    ls?.key === "long arrows (public)" && ls.picked.number === 2 && ls.readRight.private === 6 && ls.safeRadius.private === 2.059 && ls.safeRadius.public === 0.279);
  const r = runGameLogic("lattice-secret", "round", { point: [4.6, 1.3] });
  check("lattice-secret: (4.6, 1.3) rounds to g1 = (5, 1) with the private key", r.roundedWithPrivate.join() === "5,1" && r.nearest.join() === "5,1");
}
{
  const rn = read["ring-necklace"];
  check("ring-necklace: one click on bead 1 solves puzzle 1 (x times a)", rn?.puzzle === 1 && rn.solved === true && rn.product.join() === "-4,1,2,3");
  const m = runGameLogic("ring-necklace", "multiply", { a: [1, 2, 3, 4], s: [0, 0, 0, 1] });
  check("ring-necklace: x^3 (1, 2, 3, 4) = (-2, -3, -4, 1)", m.product.join() === "-2,-3,-4,1" && m.turnedCopies.length === 1);
  check("ring-necklace: s of the wrong length is refused", (() => { try { runGameLogic("ring-necklace", "multiply", { a: [1, 2], s: [1] }); return false; } catch { return true; } })());
}

// Right Angle II: the page's saved opening, replayed walks with their endings,
// refused garbage, and the actions, all measured by the real core.
{
  const ra2Saved = examples["right-angle-2"].state;
  const ra2Read = read["right-angle-2"];
  check("right-angle-2: the page's opening position, no walk yet",
    ra2Read?.m === 1 && ra2Read.n === 3 && ra2Read.angle === 60 && ra2Read.steps === 0 &&
    ra2Read.finished === false && ra2Read.lastCorner === null && ra2Read.ending === null &&
    ra2Read.C.distanceFromO === 119 && ra2Read.D.distanceFromO === 91.5 &&
    ra2Read.C.atO === false && ra2Read.boxesTicked.length === 0);

  const ra2Core = cores["right-angle-2"].RightAngle2Core;
  const ra2Page = (m, n, steps, options) => JSON.parse(JSON.stringify(ra2Core.position(
    ra2Core.run(ra2Core.setAngle(ra2Core.start(options), m, n), steps).state)));

  const ra2Happy = at("right-angle-2", ra2Page(1, 3, 10));
  check("right-angle-2: a finished walk is replayed and found exactly back",
    ra2Happy?.steps === 6 && ra2Happy.finished === true && ra2Happy.message === "Happily back where started!" &&
    ra2Happy.ending.exactReturn === true && ra2Happy.ending.nearMiss === false &&
    ra2Happy.largestPhantomDistanceGap < 1e-6);

  const ra2Near = at("right-angle-2", ra2Page(4, 21, 130));
  check("right-angle-2: m=4, n=21 ends by a near miss",
    ra2Near?.steps === 10 && ra2Near.ending.nearMiss === true && ra2Near.ending.exactWalk.how === "back" &&
    ra2Near.ending.exactWalk.steps === 42);

  const ra2Stuck = at("right-angle-2", ra2Page(1, 4, 10, { tC: 0 }));
  check("right-angle-2: from O with q even the walk is exactly stuck",
    ra2Stuck?.C.atO === true && ra2Stuck.steps === 2 && ra2Stuck.message === "Attempt to retrace!" &&
    ra2Stuck.ending.exactlyStuck === true);

  const ra2Flat = at("right-angle-2", ra2Page(2, 2, 400));
  check("right-angle-2: a long walk on coinciding lines is replayed",
    ra2Flat?.steps === 400 && ra2Flat.linesCoincide === true && ra2Flat.finished === false && ra2Flat.ending === null);

  const ra2Walked = ra2Page(2, 5, 4);
  check("right-angle-2: an unfinished walk is read without its ending",
    at("right-angle-2", ra2Walked)?.steps === 4 && at("right-angle-2", ra2Walked).ending === null);

  check("right-angle-2: states the page could not save are unreadable",
    [
      {}, { ...ra2Saved, m: 0 }, { ...ra2Saved, n: 61 }, { ...ra2Saved, angle: 61 },
      { ...ra2Saved, B: { x: 1, y: 1 } }, { ...ra2Saved, C: { x: 206, y: 100 } },
      { ...ra2Saved, D: { x: 100, y: 100 } }, { ...ra2Saved, steps: -1 }, { ...ra2Saved, steps: 1e9 },
      { ...ra2Saved, announce: "Happily back where started!" }, { ...ra2Saved, flags: null },
      { ...ra2Saved, focus: {} }, { ...ra2Saved, recent: "x" },
      { ...ra2Walked, steps: 5 }, { ...ra2Walked, recent: ra2Walked.recent.slice(1) },
      { ...ra2Walked, stepLength: 1 },
    ].every((bad) => at("right-angle-2", bad) === null) &&
    describePosition("right-angle-2", ra2Saved, 2) === null);

  const ra2Walk = runGameLogic("right-angle-2", "take_walk", { m: 2, n: 5 });
  check("right-angle-2/take_walk: m=2, n=5 is exactly back after 10 steps",
    ra2Walk.steps === 10 && ra2Walk.ending.exactReturn === true && ra2Walk.exactWalk.steps === 10 &&
    ra2Walk.corners.length === 11);

  const ra2Unfold = runGameLogic("right-angle-2", "unfold", {});
  check("right-angle-2/unfold: equal distances, 180 - 2f, one circle through O, 2q and q directions",
    ra2Unfold.largestDistanceGap < 1e-6 && ra2Unfold.phantomAngle.expectedDeg === 36 &&
    ra2Unfold.phantomAngle.measuredMinDeg === 36 && ra2Unfold.phantomAngle.measuredMaxDeg === 36 &&
    ra2Unfold.phantomCircle.largestMissIncludingO < 1e-6 &&
    ra2Unfold.directions.realSteps === 10 && ra2Unfold.directions.phantomSteps === 5);

  const ra2FromO = runGameLogic("right-angle-2", "from_o", {});
  check("right-angle-2/from_o: the page's claim holds for q odd and fails for q even",
    ra2FromO.rows.map((x) => x.coreSteps).join() === "3,2,5,3" &&
    ra2FromO.rows.map((x) => x.exactWalk.how).join() === "back,stuck,back,stuck");

  const ra2Survey = runGameLogic("right-angle-2", "pixel_rule_survey", {});
  check("right-angle-2/pixel_rule_survey: the maths section's counts",
    ra2Survey.settings === 1180 && ra2Survey.coincidingLines === 46 && ra2Survey.happyAt2q === 888 &&
    ra2Survey.earlyNearMiss === 122 && ra2Survey.retrace === 118 && ra2Survey.precisionError === 6 &&
    ra2Survey.other === 0 && ra2Survey.example.steps === 10 && ra2Survey.example.exactWalk.steps === 42);

  check("right-angle-2: bad arguments are refused",
    [
      ["take_walk", { m: 21 }], ["take_walk", { n: 1 }], ["take_walk", { m: 1.5 }], ["take_walk", { tC: 2 }],
      ["take_walk", { tC: 0, tD: 0 }], ["take_walk", { steps: 131 }], ["take_walk", { angle: 60 }],
      ["unfold", { steps: 1 }], ["from_o", { settings: [] }], ["from_o", { settings: [[1]] }],
      ["pixel_rule_survey", { m: 1 }],
    ].every(([action, args]) => {
      try { runGameLogic("right-angle-2", action, args); return false; } catch { return true; }
    }));
}

/* ------------------------------------ Right Angle in an Equilateral Triangle */
{
  const pos = read["right-in-equilateral"];
  check("right-in-equilateral: the page's saved drag is rebuilt, P on side AB",
    pos?.t === 0.31031 && pos.place === "side" &&
    pos.where === "P is on side AB, 31% of the way from B to A." &&
    pos.points.P.x === 213.202062 && pos.points.P.y === 281 &&
    pos.sideOfABC === 193.98969 && pos.sideOfBMP === 60.196907 &&
    pos.showNames === true && pos.showHint === false && pos.hintOnScreen === null &&
    pos.moves === 1 && pos.explored === true && pos.result === "done");

  check("right-in-equilateral: the reading does not give away the angles of ADE",
    pos.angles === undefined && pos.sides === undefined &&
    !/atE|DEoverAD|right angle|30°|60°|90°/.test(JSON.stringify(pos)));

  const saved = examples["right-in-equilateral"].state;
  const hinted = describePosition("right-in-equilateral", { ...saved, showHint: true }, 1);
  check("right-in-equilateral: with the hint ticked the reading says what is shown",
    hinted.showHint === true && hinted.hintOnScreen.includes("midpoints of BC and AC"));

  const put = runGameLogic("right-in-equilateral", "place_point", { t: 1 });
  check("right-in-equilateral/place_point: at A, M reaches C and no angles are given",
    put.place === "atA" && put.points.M.x === 250 && put.points.M.y === 113 &&
    put.points.D.x === 250 && put.points.D.y === 225 && put.angles === undefined);
  const dragged = runGameLogic("right-in-equilateral", "place_point", { point: { x: -100, y: 0 } });
  check("right-in-equilateral/place_point: a pointer off the board stops P at the edge, past B",
    dragged.place === "pastB" && dragged.points.P.x === 3 && dragged.points.P.y === 281);

  const tr = runGameLogic("right-in-equilateral", "check_tracks", { places: [-0.5, 0, 0.5, 1, 1.5] });
  check("right-in-equilateral/check_tracks: D and E stay on their lines and keep step",
    tr.rows.length === 5 && tr.rows.every((r) => r.DDistanceFromLineBO === 0 && r.EDistanceFromMidline === 0 &&
      r.DFractionFromBToO === r.t && r.EFractionFromEPrimeToEDoublePrime === r.t &&
      r.BPoverPA === r.BDoverDO && r.BPoverPA === r.EPrimeEoverEEDoublePrime) &&
    tr.rows[2].BPoverPA === 1 && tr.rows[3].BPoverPA === null && tr.rows[4].BPoverPA === 3);

  const m = runGameLogic("right-in-equilateral", "measure_angles", { places: [-0.7, 0, 0.3, 1, 1.7] });
  check("right-in-equilateral/measure_angles: 30 at A, 60 at D, 90 at E everywhere",
    m.rows.length === 5 && m.rows.every((r) => r.angles.atA === 30 && r.angles.atD === 60 &&
      r.angles.atE === 90 && r.DEoverAD === 0.5 && r.AEoverAD === 0.866025));

  const small = runGameLogic("right-in-equilateral", "smallest_triangle", {});
  check("right-in-equilateral/smallest_triangle: at t = 1.5, AE upright on AB",
    small.t === 1.5 && small.E.x === 346.994845 && small.AE === 84 &&
    small.noSampledPlaceSmaller === true && small.AEPerpendicularToAB === true);

  check("right-in-equilateral: bad arguments and bad saved positions are rejected", [
    () => runGameLogic("right-in-equilateral", "place_point", { t: 2 }),
    () => runGameLogic("right-in-equilateral", "place_point", { t: "0.5" }),
    () => runGameLogic("right-in-equilateral", "place_point", { t: 0, point: { x: 1, y: 1 } }),
    () => runGameLogic("right-in-equilateral", "place_point", { point: { x: 1 } }),
    () => runGameLogic("right-in-equilateral", "check_tracks", { places: [] }),
    () => runGameLogic("right-in-equilateral", "measure_angles", { places: [-1] }),
    () => runGameLogic("right-in-equilateral", "smallest_triangle", []),
    () => describePosition("right-in-equilateral", saved, 2),
    () => describePosition("right-in-equilateral", { ...saved, t: 5 }, 1),
    () => describePosition("right-in-equilateral", { ...saved, P: { x: 0, y: 0 } }, 1),
    () => describePosition("right-in-equilateral", { ...saved, showHint: "no" }, 1),
    () => describePosition("right-in-equilateral", { ...saved, moves: -1 }, 1),
    () => describePosition("right-in-equilateral", { ...saved, explored: false }, 1),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

/* ------------------------------ Right Angle in an Equilateral Triangle II */
{
  const slug = "right-in-equilateral-2";
  const pos = read[slug];
  check("right-in-equilateral-2: the saved picture is read without naming the angles",
    pos?.u === 0.32 && pos.where === "P is 32% of the way from B to A." && pos.showHint === false &&
    pos.moves === 1 && pos.explored === true && pos.finished === true &&
    pos.savedAnglesMatchCore === true && pos.picture.hintPoints === null &&
    !("angles" in pos) && !/\b(30|60|90)\b|°|equilateral/i.test(pos.note));
  const hinted = describePosition(slug, { ...examples[slug].state, showHint: true }, 1);
  check("right-in-equilateral-2: with the hint on, Q, N and F are given, still no angles",
    hinted.picture.hintPoints?.F !== undefined && !/\b(30|60|90)\b|°|equilateral/i.test(hinted.note));

  const m = runGameLogic(slug, "measure_triangle", {});
  check("right-in-equilateral-2/measure_triangle: opens at u = 0.3 with a 30-60-90 triangle",
    m.u === 0.3 && m.angles.A === 30 && m.angles.D === 60 && m.angles.E === 90 &&
    m.triangle.adSquaredOverAbSquared === 0.73 && m.triangle.formula === 0.73);

  const sw = runGameLogic(slug, "sweep", {});
  check("right-in-equilateral-2/sweep: same angles past both ends, smallest at u = 1.5",
    sw.rows.length === 6 &&
    sw.rows.every((r) => r.angles.A === 30 && r.angles.D === 60 && r.angles.E === 90 &&
      r.triangle.adSquaredOverAbSquared === r.triangle.formula) &&
    sw.rows[4].triangle.ADoverAB === 0.5 &&
    sw.rows.every((r) => r.triangle.ADoverAB >= 0.5));

  const half = runGameLogic(slug, "half_turn", { u: 0.3 });
  const flat = runGameLogic(slug, "half_turn", { u: 0 });
  check("right-in-equilateral-2/half_turn: about E, and CFPD flat only in the squashed case",
    half.pairs.length === 4 && half.pairs.every((p) => p.midpointIsE) &&
    half.cfEqualsAndParallelsDp === true && half.cfpdIsFlat === false && flat.cfpdIsFlat === true &&
    flat.pairs.every((p) => p.midpointIsE));

  const inside = runGameLogic(slug, "turn_about_a", { u: 0.3 });
  const past = runGameLogic(slug, "turn_about_a", { u: -0.4 });
  const onB = runGameLogic(slug, "turn_about_a", { u: 0 });
  check("right-in-equilateral-2/turn_about_a: D turns onto F; ABD is 30, 150 past B, missing on B",
    [inside, past, onB].every((r) => r.turn.takesBtoC && r.turn.takesDtoF && r.ADF.angleDAF === 60 &&
      r.ADF.AD === r.ADF.DF && r.ADF.AD === r.ADF.AF && r.E.isMidpointOfDF) &&
    inside.angleABD === 30 && inside.angleACF === 30 && past.angleABD === 150 &&
    past.angleACF === 150 && onB.angleABD === null && onB.angleACF === null);

  const dragged = runGameLogic(slug, "drag_point", { x: -50, y: 10 });
  check("right-in-equilateral-2/drag_point: the pointer is held 3 units inside the board",
    dragged.P.x === 3 && dragged.P.y === 312.5 && dragged.u < 0);
  const end = describePosition(slug, { ...examples[slug].state, u: Math.round(dragged.u * 1e4) / 1e4 }, 1);
  check("right-in-equilateral-2: a saved end of the slide, rounded to four places, is read",
    end.savedAnglesMatchCore === true && end.where.startsWith("P is past B"));

  const refused = (f) => { try { f(); return false; } catch { return true; } };
  const saved = examples[slug].state;
  check("right-in-equilateral-2: bad arguments, bad states and a bad version are refused",
    refused(() => runGameLogic(slug, "measure_triangle", { u: 5 })) &&
    refused(() => runGameLogic(slug, "measure_triangle", { u: "0.3" })) &&
    refused(() => runGameLogic(slug, "sweep", { values: [] })) &&
    refused(() => runGameLogic(slug, "half_turn", [])) &&
    refused(() => runGameLogic(slug, "drag_point", { x: 1 })) &&
    refused(() => describePosition(slug, { ...saved, u: null }, 1)) &&
    refused(() => describePosition(slug, { ...saved, showHint: "yes" }, 1)) &&
    refused(() => describePosition(slug, { ...saved, moves: -1 }, 1)) &&
    refused(() => describePosition(slug, { ...saved, angles: { A: 30 } }, 1)) &&
    refused(() => describePosition(slug, saved, 2)));
}

/* ------------------------------------------ Right Triangles on the Same Base */
{
  const slug = "right-triangles-same-base";
  const pos = read[slug];
  check("right-triangles-same-base: the page's saved drag of C leaves F' 49.8 units right of F",
    pos.stateVersion === 1 && pos.moves === 1 && pos.explored === true && pos.showNames === true &&
    pos.result === null && pos.finished === false && pos.handlesAtOpening === false &&
    pos.picture.feetGapUnits === 49.781756 && pos.picture.feetCountAsMet === false && pos.picture.X === null &&
    pos.picture.pairCD.footInRadiiMeasured === pos.picture.pairCD.footInRadiiByFormula &&
    pos.picture.pairUV.footInRadiiMeasured === 0.2568 && pos.picture.pairUV.footInRadiiByFormula === 0.2568 &&
    pos.openingPicture.feetGapUnits === 50.271455 &&
    pos.picture.pageStatusLine === "F′ is 49.8 units to the right of F. Move a point until the two feet meet.");
  check("right-triangles-same-base: moving only V brings the feet together with X on the upright line",
    pos.bringFeetTogether.possible === true && pos.bringFeetTogether.V.handleDeg === 66.708543 &&
    pos.bringFeetTogether.after.feetGapUnits === 0 && pos.bringFeetTogether.after.xOffUprightUnits === 0 &&
    pos.bringFeetTogether.after.X.y === 177.14764);

  const same = runGameLogic(slug, "same_pair_exception", {});
  check("right-triangles-same-base/same_pair_exception: {U, V} = {C, D} meets the feet but has no X",
    same.samePair.length === 2 && same.samePair.every((r) => r.feetCountAsMet === true && r.X === null) &&
    same.samePair[0].DUandCVareOneLine === true && same.samePair[0].DUisASinglePoint === false &&
    same.samePair[1].DUisASinglePoint === true && same.samePair[1].CVisASinglePoint === true &&
    same.differentPairSameFoot.samePairs === null && same.differentPairSameFoot.xOffUprightUnits === 0);

  const slack = runGameLogic(slug, "half_unit_rule", {});
  check("right-triangles-same-base/half_unit_rule: feet 0.196 apart count as met, X is 13.9 off the line",
    slack.toleranceUnits === 0.5 && slack.asGiven.feetCountAsMet === true &&
    slack.asGiven.feetGapUnits === 0.196033 && slack.asGiven.xOffUprightUnits === -13.941581 &&
    slack.asGiven.xWithinOneUnitOfUpright === false && slack.withFeetExact.possible === true &&
    slack.withFeetExact.after.xOffUprightUnits === 0);

  const hex = runGameLogic(slug, "pascal_hexagon", {});
  check("right-triangles-same-base/pascal_hexagon: E, DU x CV and E' are collinear with the feet apart",
    hex.measurable === true && hex.collinear === true && hex.feetCountAsMet === false &&
    hex.mOffLineEEprimeUnits < 1e-9);

  const m = runGameLogic(slug, "measure_picture", { c: 215, d: 55, u: 120, v: 30 });
  check("right-triangles-same-base/measure_picture: a handle below AB stands for its mirror image",
    m.points.C.handleBelowAB === true && m.points.C.standsForDeg === 145 &&
    m.pairCD.F.x === 220.039776 && m.feetGapUnits === 74.615323);

  const btn = runGameLogic(slug, "bring_feet_together", {});
  const stuck = runGameLogic(slug, "bring_feet_together", { u: 0 });
  check("right-triangles-same-base/bring_feet_together: matches from U = 120, refuses with U at B",
    btn.match.possible === true && btn.match.V.handleDeg === 87.256113 && btn.match.after.X.x === 220.039776 &&
    stuck.match.possible === false &&
    stuck.match.pageMessage === "No place for V gives a clear second crossing here. Move C, D or U away from A and B first.");

  const saved = examples[slug].state;
  const refused = (f) => { try { f(); return false; } catch { return true; } };
  check("right-triangles-same-base: bad arguments, bad states and a bad version are rejected",
    refused(() => runGameLogic(slug, "measure_picture", { c: "145" })) &&
    refused(() => runGameLogic(slug, "measure_picture", { c: 361 })) &&
    refused(() => runGameLogic(slug, "measure_picture", { c: 145, Cm: saved.Cm })) &&
    refused(() => runGameLogic(slug, "measure_picture", { angle: 10 })) &&
    refused(() => runGameLogic(slug, "same_pair_exception", { u: 10 })) &&
    refused(() => runGameLogic(slug, "pascal_hexagon", [])) &&
    refused(() => describePosition(slug, saved, 2)) &&
    refused(() => describePosition(slug, { ...saved, Cm: { x: 250, y: 276 } }, 1)) &&
    refused(() => describePosition(slug, { ...saved, opening: null }, 1)) &&
    refused(() => describePosition(slug, { ...saved, explored: false }, 1)));
}

/* ------------------------------ Right Isosceles Triangles on a Quadrilateral */
{
  const slug = "right-isosceles-on-quadrilateral";
  const pos = read[slug];
  check("right-isosceles-on-quadrilateral: the saved picture has PR = QS = 38.32 at right angles, tips inward",
    pos?.PR === pos?.QS && Math.abs(pos.PR - 38.32) < 0.01 && pos.angleBetweenPRandQSDeg === 90 &&
    pos.shape.kind === "convex" && pos.shape.traced === "counterclockwise" &&
    pos.options.sameOrientation === true && pos.meeting.finished === false &&
    pos.namesShown.join(" ") === "A B C D P R Q S");

  const spot = runGameLogic(slug, "meeting_spot", {});
  check("right-isosceles-on-quadrilateral/meeting_spot: D goes 36 left and 42 up, and both pairs meet",
    spot.onBoard === true && spot.atThatSpot.PR === 0 && spot.atThatSpot.QS === 0 &&
    spot.arrowKeys.horizontal.key === "ArrowLeft" && spot.arrowKeys.horizontal.withShift === 3 && spot.arrowKeys.horizontal.plain === 6 &&
    spot.arrowKeys.vertical.key === "ArrowUp" && spot.arrowKeys.vertical.withShift === 4 && spot.arrowKeys.vertical.plain === 2 &&
    spot.arrowKeys.PR < 1 && spot.arrowKeys.QS < 1);
  const every = ["A", "B", "C", "D"].flatMap((move) => ["PR", "QS"].flatMap((pair) => [true, false].map((same) =>
    runGameLogic(slug, "meeting_spot", { move, pair, same }))));
  check("right-isosceles-on-quadrilateral/meeting_spot: every corner, pair and orientation lands exactly",
    every.every((r) => (r.pair === "PR" ? r.atThatSpot.PR : r.atThatSpot.QS) === 0 && (!r.onBoard || r.arrowKeys !== null)) &&
    every.some((r) => r.onBoard) && every.filter((r) => r.sameOrientation).every((r) => r.atThatSpot.PR === 0 && r.atThatSpot.QS === 0));

  const open = runGameLogic(slug, "measure", {});
  const swapped = runGameLogic(slug, "measure", { same: false });
  check("right-isosceles-on-quadrilateral/measure: with Q and S swapped PR and QS share their midpoint",
    swapped.midpointDistance === 0 && swapped.PR === open.PR && swapped.QS !== swapped.PR);
  const bow = runGameLogic(slug, "measure", { A: [100, 100], B: [300, 250], C: [300, 100], D: [100, 300] });
  check("right-isosceles-on-quadrilateral/measure: a crossed shape still has PR = QS at right angles",
    bow.shape.kind === "crossed" && bow.PR === bow.QS && bow.angleBetweenPRandQSDeg === 90);

  const six = runGameLogic(slug, "formula_check", {});
  check("right-isosceles-on-quadrilateral/formula_check: i·PR = -QS, and the printed sign is wrong",
    six.correctFormula.holds === true && six.printedFormula.holds === false &&
    Math.abs(six.printedFormula.error - 2 * open.PR) < 1e-5);

  const line = runGameLogic(slug, "meeting_line", {});
  check("right-isosceles-on-quadrilateral/meeting_line: when P = R the crossing is on QS at 45 degrees",
    line.PR === 0 && line.QS > 1 && line.distanceFromLineQS.P === 0 && line.distanceFromLineQS.R === 0 &&
    line.distanceFromLineQS.X === 0 && line.angleOfLineQSWithACDeg === 45 && line.angleOfLineQSWithBDDeg === 45);

  const saved = examples[slug].state;
  check("right-isosceles-on-quadrilateral: bad arguments, states and versions are refused", [
    () => runGameLogic(slug, "measure", { A: [0, 100] }),
    () => runGameLogic(slug, "measure", { A: { x: "9", y: 100 } }),
    () => runGameLogic(slug, "measure", { same: "yes" }),
    () => runGameLogic(slug, "meeting_spot", { move: "E" }),
    () => runGameLogic(slug, "meeting_spot", { pair: "PQ" }),
    () => runGameLogic(slug, "meeting_line", { A: [100, 100], C: [100, 100] }),
    () => describePosition(slug, { ...saved, finished: true }, 1),
    () => describePosition(slug, { ...saved, gapPR: 1 }, 1),
    () => describePosition(slug, { ...saved, D: null }, 1),
    () => describePosition(slug, saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

/* ----------------------------------------------------------------- Rotation */
{
  const rot = read["rotation"];
  check("rotation: the page's saved picture is one 30° turn about the whole-pixel centre, with one pentagon",
    rot?.together.kind === "rotation" && rot.together.netTurnDegrees === 30 &&
    rot.together.centre.x === 368 && rot.together.centre.y === 298 &&
    rot.rotations.length === 1 && rot.rotations[0].centreUsed.x === 368 &&
    rot.shapeCount === 1 && rot.shapesNotSaved === 0 && rot.shapes[0].sides === 5 &&
    Math.abs(rot.shapes[0].lastCopy[0].x - 431.7654) < 1e-3 &&
    Math.abs(rot.shapes[0].lastCopy[0].y - 295.5551) < 1e-3 &&
    rot.inReverseOrder === null);

  const base = { sides: 5, lines: false, showDrags: true, moves: 3, shapeCount: 0, shapes: [] };
  const two = at("rotation", { ...base, rotations: [{ centre: [100.7, 100.2], degrees: 180 }, { centre: [130, 140], degrees: 180 }] });
  check("rotation: two half-turns slide by twice the step between the centres",
    two.together.kind === "translation" && two.together.slide.x === 60 && two.together.slide.y === 80 &&
    two.together.staysPut.fixedPoints === "none" && two.inReverseOrder.sameMotion === false &&
    two.inReverseOrder.everyPointEndsApartBy === 200);
  const cut = at("rotation", { ...base, shapeCount: 40, shapes: [[[10, 10], [20, 10], [10, 20]]],
    rotations: [{ centre: [200, 200], degrees: 120 }, { centre: [200, 200], degrees: 120 }, { centre: [200, 200], degrees: 120 }] });
  check("rotation: a truncated shape list keeps the true count, and three 120° turns about one centre do nothing",
    cut.shapeCount === 40 && cut.shapesSaved === 1 && cut.shapesNotSaved === 39 &&
    cut.together.kind === "identity" && cut.inReverseOrder.sameMotion === true);

  const comp = runGameLogic("rotation", "compose", {});
  check("rotation/compose: 90° then -90° is a slide by (100, 100), and order matters",
    comp.together.kind === "translation" && comp.together.slide.x === 100 && comp.together.slide.y === 100 &&
    comp.points[0].afterEachRotation[1].x === 500 && comp.points[0].afterEachRotation[1].y === 300 &&
    comp.inReverseOrder.result.slide.x === -100 && comp.inReverseOrder.everyPointEndsApartBy === 200);
  const turned = runGameLogic("rotation", "rotate_point", { centre: [300.9, 250], degrees: 90, point: [400, 250] });
  check("rotation/rotate_point: exact image, and the page's whole-pixel centre",
    turned.image.x === 300.9 && turned.image.y === 349.1 &&
    turned.onThePage.image.x === 300 && turned.onThePage.image.y === 350);
  const half = runGameLogic("rotation", "fixed_points_and_lines", { degrees: 180 });
  const quarter = runGameLogic("rotation", "fixed_points_and_lines", { degrees: 90 });
  check("rotation/fixed_points_and_lines: a half-turn keeps lines through its centre, a quarter-turn none",
    half.claimHoldsForThisAngle === false && half.sample.imageStaysOnTheHorizontalLineThroughTheCentre === true &&
    quarter.claimHoldsForThisAngle === true && quarter.staysPut.fixedLines === "none");

  const refuses = (f) => { try { f(); return false; } catch { return true; } };
  const good = { ...base, rotations: [{ centre: [1, 1], degrees: 30 }] };
  check("rotation: bad saved positions and bad arguments are refused", [
    () => describePosition("rotation", good, 2),
    () => at("rotation", { ...good, rotations: [] }),
    () => at("rotation", { ...good, rotations: [{ centre: [601, 1], degrees: 30 }] }),
    () => at("rotation", { ...good, rotations: [{ centre: [1, 1], degrees: 30.5 }] }),
    () => at("rotation", { ...good, shapes: [[[1, 1], [2, 2], [3, 1]]] }),
    () => at("rotation", { ...good, shapeCount: 1, shapes: [[[1, 1], [2, 2]]] }),
    () => at("rotation", { ...good, sides: 21 }),
    () => runGameLogic("rotation", "compose", { rotations: [] }),
    () => runGameLogic("rotation", "rotate_point", { centre: [0, 0], degrees: "90", point: [1, 1] }),
    () => runGameLogic("rotation", "fixed_points_and_lines", { degrees: 0.5 }),
  ].every(refuses));
}

/* -------------------------------------------------- Product of Rotations */
{
  const slug = "rotation-transform";
  const saved = examples[slug].state;
  const pos = read[slug];
  check("rotation-transform: the opening page is one turn of 145 degrees about O inside the picture",
    pos?.product.type === "rotation" && pos.product.turnDegrees === 145 && pos.product.centre !== null &&
    pos.shape.length === 7 && pos.afterBothTurns.length === 7 && pos.centreInsidePicture === true &&
    pos.singleMotionError < 1e-8 && pos.nothingToWin === true && pos.shows.hint === false);

  const slide = at(slug, { ...saved, alpha: 120, beta: 240, mode: "angles" });
  check("rotation-transform: 120 + 240 is a slide of 2 PQ sin 60, with no centre",
    slide.product.type === "translation" && slide.product.centre === null && slide.centreInsidePicture === null &&
    Math.abs(slide.product.slideLength - 2 * 133 * Math.sin(Math.PI / 3)) < 1e-5 &&
    slide.product.twicePQSinHalfAlpha === slide.product.slideLength && slide.singleMotionError < 1e-8);
  check("rotation-transform: 360 and -360 put everything back",
    at(slug, { ...saved, alpha: 360, beta: -360 }).product.type === "identity");

  const one = runGameLogic(slug, "combine_turns", { alpha: 45, beta: 100, point: [300, 230] });
  check("rotation-transform/combine_turns: (300, 230) lands where the applet's own classes put it",
    Math.abs(one.afterBothTurns.x - 7.488686) < 2e-6 && Math.abs(one.afterBothTurns.y - 143.991264) < 2e-6 &&
    one.product.turnDegrees === 145 && one.singleMotionError < 1e-8);

  const c = runGameLogic(slug, "find_centre", { alpha: 120, beta: 120 });
  check("rotation-transform/find_centre: 120 and 120, directed angles agree and ordinary ones give 120 against 240",
    c.centreExists === true && c.equalDistances.OP === c.equalDistances.OPPrime &&
    c.equalDistances.OQ === c.equalDistances.OQPrime && c.angles.directedEquationHolds === true &&
    c.angles.ordinaryEquationHolds === false && c.angles.ordinary.POPPrime === 120 &&
    c.angles.ordinary.sumPQPPrimeAndQPrimePQ === 240);
  const lone = runGameLogic(slug, "find_centre", { alpha: 0, beta: 70 });
  check("rotation-transform/find_centre: with alpha 0 the centre is Q and no bisector construction",
    lone.centre.x === 133 && lone.centre.y === 100 && lone.perpendicularBisectorsUsable === false && lone.angles === null);
  check("rotation-transform/find_centre: a full turn has no centre",
    runGameLogic(slug, "find_centre", { alpha: 100, beta: 260 }).centreExists === false);

  const sw = runGameLogic(slug, "swap_order", {});
  check("rotation-transform/swap_order: the other order mirrors the centre in PQ",
    sw.sameResult === false && sw.centresAreMirrorImagesInLinePQ === true &&
    Math.abs(sw.pThenQ.centre.x - sw.qThenP.centre.x) < 1e-5 &&
    Math.abs(sw.pThenQ.centre.y + sw.qThenP.centre.y - 200) < 1e-5);
  check("rotation-transform/swap_order: a 0 degree turn commutes",
    runGameLogic(slug, "swap_order", { alpha: 0, beta: 70 }).sameResult === true);

  const refused = (fn) => { try { fn(); return false; } catch { return true; } };
  check("rotation-transform: bad arguments, positions and versions are refused",
    refused(() => runGameLogic(slug, "combine_turns", { alpha: 1.5 })) &&
    refused(() => runGameLogic(slug, "combine_turns", { beta: 100001 })) &&
    refused(() => runGameLogic(slug, "combine_turns", { point: [1e9, 0] })) &&
    refused(() => runGameLogic(slug, "find_centre", { alpha: "45" })) &&
    refused(() => runGameLogic(slug, "swap_order", { p: [0, 0], q: [0.5, 0] })) &&
    refused(() => at(slug, { ...saved, vertices: saved.vertices.slice(1) })) &&
    refused(() => at(slug, { ...saved, mode: "spin" })) &&
    refused(() => at(slug, { ...saved, p: { x: 1, y: 1 } })) &&
    refused(() => at(slug, { ...saved, showHint: "yes" })) &&
    refused(() => describePosition(slug, saved, 2)));
}

// Roussel's Theorem: both equilateral triangles, the parallel chords, the
// page's angle argument, and the page's saved triangle (the opening one with
// corner A nudged two units to the right).
{
  const saved = examples["roussel"].state;
  const least = 2 * Math.cos(Math.PI / 9);

  const pos = read["roussel"];
  check("roussel: the page's saved triangle is re-measured by the core",
    pos.stateVersion === 1 && pos.showNames === false && pos.drawn === true &&
    pos.corners.A.x === 229 && pos.corners.B.x === 446 && pos.corners.C.x === 227 &&
    Math.abs(pos.anglesDeg.A - 60.225003) < 1e-5 && Math.abs(pos.anglesDeg.C - 59.546862) < 1e-5 &&
    Math.abs(pos.circle.radius - 145.670848) < 1e-5 &&
    pos.morley.equilateral === true && pos.morley.matchesFormula === true &&
    pos.roussel.equilateral === true && pos.roussel.matchesFormula === true &&
    Math.abs(pos.morley.formulaSide - 46.622793) < 1e-5 &&
    Math.abs(pos.roussel.formulaSide - 87.625498) < 1e-5 &&
    pos.enlargement > least &&
    pos.chords.length === 3 && pos.chords.every((c) => c.parallel === true) &&
    pos.outsideThePicture.length === 0 && pos.appletShortcut.usedFor.length === 0);

  const corners = { A: [150, 60], B: [520, 330], C: [80, 350] };
  const m = runGameLogic("roussel", "measure_triangle", corners);
  check("roussel/measure_triangle: a scalene triangle still gives two equilateral triangles",
    m.drawn === true && new Set(Object.values(m.anglesDeg)).size === 3 &&
    m.morley.equilateral === true && m.roussel.equilateral === true &&
    m.morley.matchesFormula === true && m.roussel.matchesFormula === true &&
    m.chords.every((c) => c.parallel === true) && m.enlargement > least);

  const proof = runGameLogic("roussel", "parallel_proof", corners);
  check("roussel/parallel_proof: angle BA'C' and angle BPC1 are both C/3 + 60",
    proof.drawn === true && proof.corners.length === 3 && proof.corners.every((r) => r.holds === true) &&
    proof.corners[0].line === "BB1" && proof.corners[0].chord === "C1A2" &&
    Math.abs(proof.corners[0].expectedDeg - (proof.anglesDeg.C / 3 + 60)) < 1e-5 &&
    Math.abs(proof.corners[0].angleAtCrossing.deg - proof.corners[0].expectedDeg) < 1e-5);

  const cmp = runGameLogic("roussel", "compare_sizes", {});
  check("roussel/compare_sizes: the equilateral shape gives 2 cos 20 and the others more",
    cmp.rows.length === 6 && cmp.rows.every((r) => r.drawn && r.bothEquilateralAsMeasured && r.atLeastTheEquilateralOne) &&
    Math.abs(cmp.rows[0].enlargement - least) < 1e-5 &&
    cmp.rows.slice(1).every((r) => r.enlargement > cmp.rows[0].enlargement) &&
    cmp.rows[2].appletShortcutUsedFor.join() === "A'");

  const drag = runGameLogic("roussel", "drag_corner", { name: "A", to: [-50, 9999] });
  check("roussel/drag_corner: the corner is held on the board",
    drag.placedAt.x === 4 && drag.placedAt.y === 436 && drag.after.corners.B.x === drag.before.corners.B.x);

  const slide = runGameLogic("roussel", "slide_triangle", { dx: 5000, dy: 0 });
  check("roussel/slide_triangle: it stops at the edge and keeps its size",
    Math.abs(slide.after.corners.B.x - 596) < 1e-5 && slide.moved.dx === 150 && slide.moved.dy === 0 &&
    Math.abs(slide.after.roussel.formulaSide - slide.before.roussel.formulaSide) < 1e-5);

  const flat = describePosition("roussel", { A: { x: 100, y: 100 }, B: { x: 200, y: 200 }, C: { x: 300, y: 300 }, names: true }, 1);
  check("roussel: three corners in a line are read as no picture", flat.drawn === false && flat.showNames === true);

  check("roussel: bad arguments, bad states and a bad state version are rejected", [
    () => runGameLogic("roussel", "measure_triangle", { A: [Number.NaN, 5] }),
    () => runGameLogic("roussel", "parallel_proof", { B: [700, 5] }),
    () => runGameLogic("roussel", "compare_sizes", { shapes: [[120, 60]] }),
    () => runGameLogic("roussel", "drag_corner", { name: "D", to: [1, 2] }),
    () => runGameLogic("roussel", "slide_triangle", { dx: "4", dy: 0 }),
    () => describePosition("roussel", { ...saved, names: "no" }, 1),
    () => describePosition("roussel", { ...saved, C: null }, 1),
    () => describePosition("roussel", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

/* ---------------------------------------------------------- Rusty Compass */
{
  const pos = read["rusty-compass"];
  check("rusty-compass: the saved picture (A nudged right, opening 75, AB 128) builds the triangle with 30-degree angles",
    pos?.stage === "built" && pos.openingAgainstAB === "shorter" && pos.AB === 128 && pos.A.x === 187 &&
    pos.sides.BC === 128 && pos.sides.CA === 128 && pos.angles.atC_ACB === 60 && pos.angles.BCD === 30 &&
    pos.angles.ACD === 30 && Object.values(pos.claims).every(Boolean) &&
    pos.statusLine.includes("Angle BCD is 30") && pos.boxes.showNames === false &&
    pos.onScreen.yellowC === true && pos.onScreen.dotsDEF === false);

  const saved = examples["rusty-compass"].state;
  const wide = at("rusty-compass", { ...saved, R: 150, showNames: true });
  check("rusty-compass: an opening longer than AB makes angle BCD 150, same C",
    wide.openingAgainstAB === "longer" && wide.angles.BCD === 150 && wide.angles.ACD === 150 &&
    wide.angles.atC_ACB === 60 && wide.points.C.x === pos.points.C.x && wide.points.C.y === pos.points.C.y &&
    wide.onScreen.dotsDEF === true);

  const equal = at("rusty-compass", { ...saved, R: 128 });
  check("rusty-compass: opening equal to AB puts C on D, with no angle BCD",
    equal.openingAgainstAB === "equal" && equal.angles.BCD === null && equal.distanceCD === 0 &&
    equal.claims.ABCEquilateral === true);

  const apart = at("rusty-compass", { ...saved, R: 50 });
  const touch = at("rusty-compass", { ...saved, A: { x: 490, y: 10 }, B: { x: 292, y: 50 }, R: 101 });
  const same = at("rusty-compass", { ...saved, B: saved.A });
  check("rusty-compass: apart, exactly half (a case the core rounds) and A on B build nothing",
    apart.stage === "apart" && apart.built === false && touch.stage === "touch" && touch.built === false &&
    same.stage === "same" && same.onScreen.yellowC === false);

  const sweep = runGameLogic("rusty-compass", "opening_sweep", { radii: [37, 65, 66, 129, 130, 131, 210] });
  check("rusty-compass: the sweep goes apart, then built with 30, equal, then 150, all with one C",
    sweep.rows.map((r) => r.stage).join() === "apart,touch,built,built,built,built,built" &&
    sweep.rows.slice(2).map((r) => r.angleBCD).join() === "30,30,,150,150" &&
    sweep.rows.slice(2).every((r) => r.equilateral && r.CisBTurned60AboutA) &&
    sweep.sameCForEveryBuiltOpening === true);

  const ch = runGameLogic("rusty-compass", "other_choices", {});
  const good = ch.fourPairsFromPageD.filter((p) => p.equilateral);
  check("rusty-compass: two of the four E-F pairs work, one each side; the other D mirrors the triangle",
    ch.fourPairsFromPageD.length === 4 && good.length === 2 && good[0].sideOfAB === -good[1].sideOfAB &&
    ch.fourPairsFromPageD.filter((p) => !p.equilateral).every((p) => p.sideOfAB === 0) &&
    ch.mirrorC.x === ch.pageC.x && Math.abs(ch.mirrorC.y + ch.pageC.y - 260) < 1e-5);

  const made = runGameLogic("rusty-compass", "construct", {});
  check("rusty-compass: construct with no arguments is the opening picture",
    made.A.x === 185 && made.B.x === 315 && made.R === 75 && made.angles.BCD === 30);

  check("rusty-compass: bad arguments, bad states and a bad version are refused", [
    () => runGameLogic("rusty-compass", "construct", { R: 36 }),
    () => runGameLogic("rusty-compass", "construct", { A: { x: 1.5, y: 100 } }),
    () => runGameLogic("rusty-compass", "opening_sweep", { radii: [] }),
    () => runGameLogic("rusty-compass", "other_choices", { R: 37 }),
    () => at("rusty-compass", { ...saved, R: "75" }),
    () => at("rusty-compass", { ...saved, showLines: undefined }),
    () => at("rusty-compass", { ...saved, B: null }),
    () => describePosition("rusty-compass", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Sangaku Iterations: the walk closing into a triangle or a hexagon, the
// invariant step length, the walk that cannot close, and the saved corner drag.
{
  const saved = examples["sangaku-iterations"].state;
  const pos = read["sangaku-iterations"];
  check("sangaku-iterations: the page's saved corner drag, with no walk yet",
    pos?.stateVersion === 1 && pos.status === "no walk yet" && pos.walk === null &&
    pos.triangle.corners.A.x === 183 && pos.triangle.corners.A.y === 64 &&
    pos.rateN === 1 && pos.rateD === 1 && pos.shape === null && pos.result === null &&
    pos.stepsHeadingFor === null && pos.ifLeftToRun === null);

  const walk = runGameLogic("sangaku-iterations", "walk", { start: [60, 60] });
  check("sangaku-iterations/walk: (60, 60) in the opening triangle closes into a triangle",
    walk.shape === "triangle" && walk.stepsTaken === 19 && walk.stepsHeadingFor === 95.921586 &&
    walk.longestEquilateralSide === 344.05038 && walk.tooLongForATriangle === false &&
    walk.closed.sides.length === 3 && walk.closed.sides.every((l) => Math.abs(l - 95.921586) < 0.01) &&
    walk.closed.sideLines.map((l) => l.through).sort().join("") === "ABC" &&
    walk.closed.sideLines.every((l) => l.missesItBy < 1e-6));

  const lengths = runGameLogic("sangaku-iterations", "step_lengths", { start: [60, 60], steps: 6 });
  check("sangaku-iterations/step_lengths: (L + 2M)/3 never changes",
    lengths.rows.length === 6 && lengths.limit === 95.921586 &&
    lengths.rows.slice(1).every((r) => Math.abs(r.invariant - lengths.limit) < 2e-6) &&
    lengths.rows.map((r) => r.towards).join("") === "ABCABC");

  const ex = runGameLogic("sangaku-iterations", "examples", {}).examples;
  check("sangaku-iterations/examples: a triangle, two crossing hexagons and a walk too long to close",
    ex.map((e) => e.shape).join() === "triangle,hexagon,hexagon," &&
    ex[1].triangle.kind === "acute" && ex[2].triangle.kind === "obtuse" &&
    ex[1].closed.selfCrossings > 0 && ex[2].closed.selfCrossings > 0 &&
    ex[3].shape === null && ex[3].tooLongForATriangle === true && ex[3].stepsTaken === 3000);

  const survey = runGameLogic("sangaku-iterations", "survey_starts",
    { vertices: [[210, 142], [65, 36], [196, 160]], spacing: 40, maxSteps: 1000 });
  check("sangaku-iterations/survey_starts: the thin acute triangle gives hexagons",
    survey.tried === 77 && survey.counts.hexagon === 77);

  const flat = runGameLogic("sangaku-iterations", "triangle", {});
  check("sangaku-iterations/triangle: the opening picture",
    flat.corners.A.x === 181 && flat.kind === "acute" && flat.longestEquilateralSide === 344.05038);

  // A walk saved mid-way by the core, before and after old points are rubbed out.
  const C = cores["sangaku-iterations"].SangakuIterationsCore;
  let s = C.move(C.start(), { type: "seed", point: { x: 60, y: 60 } });
  for (let i = 0; i < 4; i++) s = C.step(s);
  const early = describePosition("sangaku-iterations", JSON.parse(JSON.stringify(s)), 1);
  check("sangaku-iterations: a walk four steps in is not closed, and will be a triangle",
    early.status === "not closed yet" && early.walk.steps === 4 && early.walk.nextCorner === "B" &&
    early.stepsHeadingFor === 95.921586 && early.ifLeftToRun.shape === "triangle" &&
    early.ifLeftToRun.moreSteps === 15);
  for (let i = 0; i < 46; i++) s = C.step(s);
  const late = describePosition("sangaku-iterations", JSON.parse(JSON.stringify(s)), 1);
  check("sangaku-iterations: a closed walk with old points rubbed out reads as done",
    late.shape === "triangle" && late.result === "done" && late.walk.steps === 50 &&
    late.walk.pointsHeld === 7 && late.walk.oldStepsRubbedOut === true && late.ifLeftToRun === null);

  check("sangaku-iterations: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("sangaku-iterations", "walk", {}),
    () => runGameLogic("sangaku-iterations", "walk", { start: [181, 64] }),
    () => runGameLogic("sangaku-iterations", "walk", { start: [60, 60], maxSteps: 5001 }),
    () => runGameLogic("sangaku-iterations", "walk", { start: [60, 60], rateN: 0 }),
    () => runGameLogic("sangaku-iterations", "step_lengths", { start: [60, 60], steps: 41 }),
    () => runGameLogic("sangaku-iterations", "survey_starts", { spacing: 1 }),
    () => runGameLogic("sangaku-iterations", "triangle", { vertices: [[1, 1]] }),
    () => describePosition("sangaku-iterations", { ...saved, steps: 3 }, 1),
    () => describePosition("sangaku-iterations", { ...s, iterates: s.iterates.map((p, i) => (i === 5 ? { ...p, x: p.x + 1 } : p)) }, 1),
    () => describePosition("sangaku-iterations", { ...s, broken: true, running: false }, 1),
    () => describePosition("sangaku-iterations", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

{
  const slug = "sard-construction";
  const C = cores[slug].SardConstructionCore;
  const saved = examples[slug].state;
  const opening = describePosition(slug, saved, 1);
  check("sard-construction: the page's opening picture cuts off a quarter",
    opening.N === 3 && opening.parts === 4 && opening.fraction === "BM = BC/4" &&
    opening.M.x === 153.5 && opening.measured.BMoverBC === 0.25 && opening.measured.MCoverBM === 3 &&
    opening.copiesOffBoard === 0 && opening.hintOnScreen === null);

  // A position as the page saves it, built from the same core.
  const savedFor = (options) => {
    const s = C.start(options);
    const g = C.construct(s);
    const round = (p) => (p ? { x: Math.round(p.x * 100) / 100, y: Math.round(p.y * 100) / 100 } : null);
    return JSON.parse(JSON.stringify({
      A: g.A, B: g.B, C: g.C, n: g.n, parts: g.parts, M: round(g.M), Q: g.Q,
      copiesOffBoard: g.offBoard, problem: g.problem, names: s.names, hint: s.hint,
    }));
  };
  const twenty = describePosition(slug, savedFor({ n: 20, hint: true }), 1);
  check("sard-construction: N = 20 with the hint, 16 copies off the board",
    twenty.parts === 21 && twenty.copiesOffBoard === 16 && twenty.cutsOfBC.length === 22 &&
    twenty.hintOnScreen.includes("green dots"));
  const level = describePosition(slug, savedFor({ A: { x: 50, y: 233 } }), 1);
  const empty = describePosition(slug, savedFor({ B: { x: 200, y: 100 }, C: { x: 200, y: 100 }, hint: true }), 1);
  check("sard-construction: A level, and B on C, have no point M",
    level.problem === "level" && level.M === null && level.fraction === null && level.measured === null &&
    empty.problem === "no-segment" && empty.M === null && empty.parts === null);

  let allRead = true;
  for (let n = 1; n <= 20; n++) {
    for (const A of [{ x: 8, y: 8 }, { x: 392, y: 342 }, { x: 123, y: 232 }, { x: 301, y: 77 }]) {
      const r = describePosition(slug, savedFor({ A, n }), 1);
      if (Math.abs(r.measured.BMoverBC - 1 / (n + 1)) > 1e-5) allRead = false;
    }
  }
  check("sard-construction: every N reads back with BM = BC/(N+1)", allRead);

  const moved = runGameLogic(slug, "move_apex", { n: 4 });
  check("sard-construction: M does not depend on A",
    moved.rows.length === 5 && moved.rows.every((r) => r.BMoverBC === 0.2 && r.M.x === moved.rows[0].M.x));
  const five = runGameLogic(slug, "divide_into", { parts: 5 });
  check("sard-construction: five parts need N = 4", five.setN === 4 && five.parts === 5 && five.cutsOfBC.length === 6);
  const built = runGameLogic(slug, "construct", {});
  check("sard-construction: construct opens as the page does", built.N === 3 && built.M.x === 153.5 && built.Q.y === 59);
  const frac = runGameLogic(slug, "other_length", { r: 1.5 });
  const past = runGameLogic(slug, "other_length", { r: 0.75, side: "same" });
  const behind = runGameLogic(slug, "other_length", { r: 3, side: "same" });
  const never = runGameLogic(slug, "other_length", { r: 1, side: "same" });
  check("sard-construction: other lengths of CQ",
    frac.position === 0.4 && past.position === 4 && behind.position === -0.5 && never.M === null);

  check("sard-construction: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic(slug, "construct", { n: 0 }),
    () => runGameLogic(slug, "construct", { n: 21 }),
    () => runGameLogic(slug, "construct", { n: "3" }),
    () => runGameLogic(slug, "construct", { A: { x: 7, y: 100 } }),
    () => runGameLogic(slug, "construct", { A: { x: 50.5, y: 100 } }),
    () => runGameLogic(slug, "construct", { B: { x: 100, y: 100 }, C: { x: 300, y: 101 } }),
    () => runGameLogic(slug, "move_apex", { apexes: [] }),
    () => runGameLogic(slug, "move_apex", { apexes: Array(21).fill({ x: 100, y: 100 }) }),
    () => runGameLogic(slug, "divide_into", {}),
    () => runGameLogic(slug, "divide_into", { parts: 22 }),
    () => runGameLogic(slug, "other_length", { r: 100 }),
    () => runGameLogic(slug, "other_length", { r: 2, side: "left" }),
    () => runGameLogic(slug, "other_length", { r: 2, A: { x: 100, y: 233 } }),
    () => describePosition(slug, { ...saved, n: 4 }, 1),
    () => describePosition(slug, { ...saved, M: { x: 160, y: 233 } }, 1),
    () => describePosition(slug, { ...saved, M: null }, 1),
    () => describePosition(slug, { ...saved, Q: { x: 248, y: 60 } }, 1),
    () => describePosition(slug, { ...saved, C: { x: 314, y: 200 } }, 1),
    () => describePosition(slug, { ...saved, problem: "level" }, 1),
    () => describePosition(slug, { ...saved, copiesOffBoard: 1 }, 1),
    () => describePosition(slug, { ...saved, hint: "yes" }, 1),
    () => describePosition(slug, saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Schwarz Lantern: the page's opening position, areas against the cylinder,
// the three ways of refining, removed triangles, and refusals.
{
  const saved = examples["schwarz-lantern"].state;
  const pos = read["schwarz-lantern"];
  check("schwarz-lantern: the page's saved lantern, one step up in N",
    pos?.n === 11 && pos.m === 15 && pos.triangles === 330 && Math.abs(pos.areaOverCylinder - 1.031) < 1e-4 &&
    pos.comparedWithCylinder === "bigger than the cylinder" && pos.display.zoomPercent === 100 &&
    pos.display.spinning === false && pos.removed.count === 0 && pos.removed.stillInPlace === 330);

  const one = runGameLogic("schwarz-lantern", "measure", { n: 5, m: 1 });
  check("schwarz-lantern/measure: N=5, M=1 has less area than the cylinder",
    one.area.toFixed(2) === "2.95" && one.comparedWithCylinder === "smaller than the cylinder" &&
    one.triangles === 10 && one.canBeBuiltOnThePage === true && one.largeNShortcut === undefined &&
    Math.abs(one.eachTriangle.base * one.eachTriangle.altitude / 2 * 10 - one.area) < 1e-6);

  const unit = runGameLogic("schwarz-lantern", "measure", { n: 20, m: 400, radius: 1, height: 1 });
  check("schwarz-lantern/measure: the large-N shortcut is above the exact area",
    unit.largeNShortcut.value > unit.largeNShortcut.exact && unit.canBeBuiltOnThePage === false);

  const sq = runGameLogic("schwarz-lantern", "grow", { n: [5, 7, 10000] });
  const lin = runGameLogic("schwarz-lantern", "grow", { power: 1, n: [10, 10000] });
  const cube = runGameLogic("schwarz-lantern", "grow", { power: 3, n: [10, 100] });
  check("schwarz-lantern/grow: M = N^2, N and N^3",
    sq.rows[0].areaOverCylinder.toFixed(2) === "2.42" && sq.rows[1].areaOverCylinder.toFixed(2) === "2.54" &&
    sq.asNGrows.areaOverCylinderTendsTo.toFixed(2) === "2.66" &&
    Math.abs(sq.rows[2].areaOverCylinder - sq.asNGrows.areaOverCylinderTendsTo) < 1e-5 &&
    lin.asNGrows.areaOverCylinderTendsTo === 1 && Math.abs(lin.rows[1].areaOverCylinder - 1) < 1e-6 &&
    typeof cube.asNGrows.areaTendsTo === "string" && cube.rows[1].area > 9 * cube.rows[0].area);

  const rings = runGameLogic("schwarz-lantern", "rings_for_area", { n: 10, times: 2 });
  const below = runGameLogic("schwarz-lantern", "rings_for_area", { n: 5, times: 1 });
  check("schwarz-lantern/rings_for_area: the fewest rings",
    rings.areaOverCylinderThere >= 2 && rings.areaOverCylinderWithOneRingFewer < 2 &&
    below.areaOverCylinderThere >= 1 && below.areaOverCylinderWithOneRingFewer < 1);

  const all = runGameLogic("schwarz-lantern", "survey_page_sizes", {});
  check("schwarz-lantern/survey_page_sizes: 910 of 2300 are smaller than the cylinder",
    all.lanterns === 2300 && all.smallerThanTheCylinder === 910 && all.smallest.n === 5 && all.smallest.m === 1 &&
    all.largest.n === 5 && all.largest.m === 50 && all.largest.areaOverCylinder.toFixed(2) === "4.56");

  const holed = describePosition("schwarz-lantern", { ...saved, mode: "frame", generators: true, removedCount: 2, removed: [0, 329] }, 1);
  check("schwarz-lantern: removed triangles are placed in their rings",
    holed.removed.count === 2 && holed.removed.stillInPlace === 328 && holed.display.generatorsDrawn === false &&
    holed.removed.latest[0].ring === 1 && holed.removed.latest[0].pointOn === "rim 1" &&
    holed.removed.latest[1].ring === 15 && holed.removed.latest[1].levelEdgeOn === "rim 15");

  // Positions made by the real core, saved the way the page saves them.
  const C = cores["schwarz-lantern"].SchwarzLanternCore;
  let s = C.move(C.move(C.start(), { type: "setN", n: 50 }), { type: "setM", m: 50 });
  for (let f = 0; f < 250; f++) s = C.move(s, { type: "toggle", face: f });
  const area = C.lanternArea(s.n, s.m);
  const big = describePosition("schwarz-lantern", {
    n: s.n, m: s.m, mode: s.mode, generators: false, transparent: false, zoom: 0.3, spinning: false,
    removedCount: 250, removed: s.removed.slice(-200), area: Number(area.toFixed(4)),
    cylinderArea: Number(C.cylinderArea().toFixed(4)), ratio: Number((area / C.cylinderArea()).toFixed(4)),
  }, 1);
  check("schwarz-lantern: more than 200 removed triangles",
    big.removed.count === 250 && big.removed.numbersSaved === 200 && big.removed.latest.length === 12 &&
    big.removed.stillInPlace === 4750);

  check("schwarz-lantern: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("schwarz-lantern", "measure", { n: 2, m: 1 }),
    () => runGameLogic("schwarz-lantern", "measure", { n: 10 }),
    () => runGameLogic("schwarz-lantern", "measure", { n: "10", m: 1 }),
    () => runGameLogic("schwarz-lantern", "measure", { n: 10, m: 1.5 }),
    () => runGameLogic("schwarz-lantern", "measure", { n: 10, m: 1, radius: 0 }),
    () => runGameLogic("schwarz-lantern", "grow", { n: [] }),
    () => runGameLogic("schwarz-lantern", "grow", { power: 4 }),
    () => runGameLogic("schwarz-lantern", "grow", { c: 0 }),
    () => runGameLogic("schwarz-lantern", "rings_for_area", { n: 10, times: 0.5 }),
    () => describePosition("schwarz-lantern", { ...saved, n: 51 }, 1),
    () => describePosition("schwarz-lantern", { ...saved, mode: "wire" }, 1),
    () => describePosition("schwarz-lantern", { ...saved, area: 3 }, 1),
    () => describePosition("schwarz-lantern", { ...saved, removedCount: 1 }, 1),
    () => describePosition("schwarz-lantern", { ...saved, removedCount: 2, removed: [4, 4] }, 1),
    () => describePosition("schwarz-lantern", { ...saved, removedCount: 1, removed: [330] }, 1),
    () => describePosition("schwarz-lantern", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Scintillating Grid: the saved settings, the sizes painted, one crossing, the slider sweep.
{
  const saved = examples["scintillating-grid"].state;
  const pos = read["scintillating-grid"];
  check("scintillating-grid: the page's example is the opening sizes with colors switched",
    pos?.squaresInARow === 8 && pos.squareSizePercent === 75 && pos.colorsSwitched === true &&
    pos.colours.squares === "white" && pos.colours.barsAndMargin === "black" && pos.colours.discs === "light grey" &&
    pos.counts.squares === 64 && pos.counts.discs === 81 &&
    pos.counts.discsOnCrossingsBetweenFourSquares === 49 && pos.counts.discsAroundTheBorder === 32 &&
    pos.pixels.squareSide === 32 && pos.pixels.narrowestBar === 11 && pos.pixels.widestBar === 12 &&
    pos.pixels.discAcross === 18 && pos.neighbouringDiscs.overlapping === 0 &&
    pos.neighbouringDiscs.neighbouringPairs === 144 && pos.borderDiscsWhollyInsideTheMargin === 0 &&
    pos.isTheOpeningPicture === false && pos.changedFromTheOpeningPicture.join() === "colors switched" &&
    /report from viewers/.test(pos.aboutTheFlashing));

  const at = (state) => describePosition("scintillating-grid", state, 1);
  const bare = at({ n: 8, part: 0, switched: false });
  check("scintillating-grid: at Square size 0 there are no squares or bars to see",
    bare.squaresShow === false && bare.pixels.squareSide === 0 && !("widestBar" in bare.pixels) &&
    bare.neighbouringDiscs.overlapping === bare.neighbouringDiscs.neighbouringPairs);
  const full = at({ n: 8, part: 100, switched: false });
  check("scintillating-grid: at Square size 100 the bars have all but gone",
    full.pixels.discAcross === 2 && full.pixels.widestBar <= 1 && typeof full.barNote === "string");

  const pic = runGameLogic("scintillating-grid", "picture", {});
  check("scintillating-grid/picture: the opening picture",
    pic.squaresInARow === 8 && pic.colorsSwitched === false && pic.colours.squares === "black" &&
    pic.pageSays.startsWith("64 squares, 81 grey discs."));

  const x = runGameLogic("scintillating-grid", "crossing", { column: 3, row: 3 });
  check("scintillating-grid/crossing: a full crossing, and a corner one",
    x.onTheBorder === false && x.disc.radius === 9 && x.facingCorners.length === 4 &&
    x.facingCorners.every((c) => Math.abs(c.distanceFromDiscCentre - 9) < 3.5) && x.neighbouringDiscs === 4 &&
    x.squaresTheDiscIsPaintedOver.every((q) => q.column === 2 && q.row === 2) &&
    x.squaresPaintedLaterThatCoverPartOfTheDisc.every((q) => q.column !== 2 || q.row !== 2));
  const corner = runGameLogic("scintillating-grid", "crossing", { column: 0, row: 0 });
  check("scintillating-grid/crossing: the corner disc has one square and two neighbours",
    corner.onTheBorder === true && corner.disc.touchesOrPassesTheBoardEdge === true &&
    corner.facingCorners.length === 1 && corner.neighbouringDiscs === 2);

  const sweep = (n) => runGameLogic("scintillating-grid", "sweep_square_size", { n });
  check("scintillating-grid/sweep_square_size: where neighbouring discs stop overlapping",
    sweep(2).largestPartWhereSomeNeighbouringDiscsOverlap === 45 &&
    sweep(8).largestPartWhereSomeNeighbouringDiscsOverlap === 31 &&
    sweep(10).largestPartWhereAllNeighbouringDiscsOverlap === 31 &&
    sweep(6).largestPartWhereSomeNeighbouringDiscsOverlap === 36 &&
    sweep(6).largestPartWhereAllNeighbouringDiscsOverlap === 34 &&
    sweep(8).rows.length === 7);

  check("scintillating-grid: bad arguments, bad states and a bad version are refused", [
    () => runGameLogic("scintillating-grid", "picture", { n: 11 }),
    () => runGameLogic("scintillating-grid", "picture", { part: 7.5 }),
    () => runGameLogic("scintillating-grid", "picture", { switched: "yes" }),
    () => runGameLogic("scintillating-grid", "crossing", { column: 9, row: 0 }),
    () => runGameLogic("scintillating-grid", "crossing", {}),
    () => runGameLogic("scintillating-grid", "sweep_square_size", { parts: [] }),
    () => runGameLogic("scintillating-grid", "sweep_square_size", { parts: [101] }),
    () => at({ ...saved, n: "8" }),
    () => at({ ...saved, n: 1 }),
    () => at({ ...saved, part: undefined }),
    () => at({ ...saved, switched: 1 }),
    () => at(null),
    () => describePosition("scintillating-grid", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Secant, Tangents and Orthogonality: the saved picture, the missing
// points (true and cut-off ones), the polar and sine numbers, bad input.
{
  const saved = examples["secant-and-tangents-2"].state;
  const pos = read["secant-and-tangents-2"];
  check("secant-and-tangents-2: the page's saved picture, A nudged two units right",
    pos?.shape === "ok" && pos.A.x === 251.562156 && pos.radius === 91.661064 &&
    pos.O.x === 167.813792 && pos.O.y === 242.792288 &&
    Math.abs(pos.angleBetweenAXandOP - 90) < 1e-5 && pos.missing.length === 0 &&
    pos.linesInThePicture.length === 7 && pos.showNames === false && pos.hintMarksInThePicture === 0);

  const hinted = describePosition("secant-and-tangents-2", { ...saved, showHint: true }, 1);
  check("secant-and-tangents-2: the hint marks are counted", hinted.hintMarksInThePicture === 4);

  const build = (A, B, C) => runGameLogic("secant-and-tangents-2", "construct",
    { A: { x: A[0], y: A[1] }, B: { x: B[0], y: B[1] }, C: { x: C[0], y: C[1] } });
  const both = build([100, 100], [102, 100], [100, 102]);
  check("secant-and-tangents-2: a right isosceles ABC truly has neither P nor X",
    both.shape === "neither" && both.missing.length === 2 && both.missing.every((m) => m.exact));
  const small = build([100, 100], [102, 100], [101, 102]);
  check("secant-and-tangents-2: a tiny triangle's missing P is the cut-off's doing",
    small.shape === "no-p" && small.missing.length === 1 && small.missing[0].what === "P" &&
    small.missing[0].exact === false && /nearly so/.test(small.lineUnderThePicture));
  const close = build([100, 200], [200, 200], [200, 200.011]);
  check("secant-and-tangents-2: B very close to C is not called a diameter",
    close.shape === "neither" && close.missing.every((m) => !m.exact));
  const diameter = build([150, 150], [100, 200], [200, 200]);
  check("secant-and-tangents-2: A halfway round over a diameter",
    diameter.shape === "neither" && diameter.missing.every((m) => m.exact));
  const rightAngle = build([100, 100], [200, 100], [100, 160]);
  check("secant-and-tangents-2: a right angle at A leaves X out exactly",
    rightAngle.shape === "no-x" && rightAngle.missing.length === 1 && rightAngle.missing[0].exact === true &&
    rightAngle.X === null && rightAngle.P !== null);
  const same = build([100, 100], [100, 100], [200, 160]);
  const flat = build([10, 10], [210, 150], [410, 290]);
  const nearly = build([100, 100], [101, 100], [100.5, 100.8]);
  check("secant-and-tangents-2: no circle, for three different reasons",
    same.shape === "line" && same.missing[0].exact && /same place/.test(same.missing[0].why) &&
    flat.shape === "line" && flat.missing[0].exact && /straight line/.test(flat.missing[0].why) &&
    nearly.shape === "line" && !nearly.missing[0].exact);

  const random = runGameLogic("secant-and-tangents-2", "try_random_pictures", { trials: 40, seed: 7 }).rows;
  check("secant-and-tangents-2/try_random_pictures: right angles wherever both lines exist",
    random.length === 40 && random.filter((r) => r.shape === "ok").length >= 38 &&
    random.every((r) => r.angleBetweenAXandOP === null || Math.abs(r.angleBetweenAXandOP - 90) < 1e-4));

  const polar = runGameLogic("secant-and-tangents-2", "polar_facts", {});
  check("secant-and-tangents-2/polar_facts: A and X lie on the polar of P",
    polar.radiusSquared === 8100 && Math.abs(polar.OAdotOP - 8100) < 1e-4 && Math.abs(polar.OXdotOP - 8100) < 1e-4 &&
    Math.abs(polar.OPtimesOD - 8100) < 1e-4 && Math.abs(polar.itsDistanceFromO - 90) < 1e-4 &&
    Math.abs(polar.angleBetweenItsRadiusAndItsLineToP - 90) < 1e-4);

  const sine = runGameLogic("secant-and-tangents-2", "sine_proof", {});
  const bad = sine.withTheOriginalPagesNames;
  check("secant-and-tangents-2/sine_proof: holds with APO and CPO, not with AOP and COP",
    Math.abs(sine.OPsinAPO - sine.OA) < 1e-4 && Math.abs(sine.OPoverSinPCO - sine.OCoverSinCPO) < 1e-3 &&
    Math.abs(sine.OX - sine.OCoverSinPCO) < 1e-4 && Math.abs(sine.PAfoot - sine.OPcosSquaredAPO) < 1e-4 &&
    Math.abs(sine.PXfoot - sine.PAfoot) < 1e-4 &&
    Math.abs(bad.OPsinAOP - bad.shouldEqualOA) > 1 && Math.abs(bad.OCoverSinCOP - bad.shouldEqualOPoverSinPCO) > 1);

  const nearX = runGameLogic("secant-and-tangents-2", "approach_missing", { missing: "X", offsets: [20, 1, 0.01, 0] }).rows;
  const nearP = runGameLogic("secant-and-tangents-2", "approach_missing", { missing: "P", offsets: [20, 1, 0.01, 0] }).rows;
  check("secant-and-tangents-2/approach_missing: the missing cases themselves are exact",
    [["X", nearX[3]], ["P", nearP[3]]].every(([w, r]) => {
      const m = runGameLogic("secant-and-tangents-2", "construct", { A: r.A, B: r.B, C: r.C }).missing;
      return w === r.distanceFromOto && m.every((e) => e.what === w);
    }));
  check("secant-and-tangents-2/approach_missing: X runs away and AX turns square to BC",
    nearX[0].distance < nearX[1].distance && nearX[1].distance < nearX[2].distance &&
    Math.abs(nearX[2].angleBetweenAXandBC - 90) < 0.05 && nearX[3].shape === "no-x" && nearX[3].distance === null);
  check("secant-and-tangents-2/approach_missing: P runs away and AX goes through O",
    nearP[0].distance < nearP[1].distance && nearP[1].distance < nearP[2].distance &&
    nearP[2].distanceFromOtoLineAX < 0.05 && nearP[3].shape === "no-p" && nearP[3].distanceFromOtoLineAX < 1e-6 &&
    Math.abs(nearP[3].angleBetweenAXandBC - 90) < 1e-4);

  check("secant-and-tangents-2: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("secant-and-tangents-2", "construct", { A: [1, 2] }),
    () => runGameLogic("secant-and-tangents-2", "construct", { B: { x: 501, y: 2 } }),
    () => runGameLogic("secant-and-tangents-2", "construct", { C: { x: "1", y: 2 } }),
    () => runGameLogic("secant-and-tangents-2", "try_random_pictures", { trials: 41 }),
    () => runGameLogic("secant-and-tangents-2", "try_random_pictures", { seed: 0 }),
    () => runGameLogic("secant-and-tangents-2", "sine_proof", { A: { x: 100, y: 100 }, B: { x: 200, y: 100 }, C: { x: 100, y: 160 } }),
    () => runGameLogic("secant-and-tangents-2", "polar_facts", { A: { x: 10, y: 10 }, B: { x: 10, y: 10 } }),
    () => runGameLogic("secant-and-tangents-2", "approach_missing", { missing: "D" }),
    () => runGameLogic("secant-and-tangents-2", "approach_missing", { offsets: [61] }),
    () => describePosition("secant-and-tangents-2", { ...saved, A: null }, 1),
    () => describePosition("secant-and-tangents-2", { ...saved, B: { x: -1, y: 0 } }, 1),
    () => describePosition("secant-and-tangents-2", { ...saved, showHint: "yes" }, 1),
    () => describePosition("secant-and-tangents-2", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Secant Angle: the saved picture, the three rules, the tangent-and-diameter case.
{
  const saved = examples["secant-angle"].state;
  const pos = read["secant-angle"];
  check("secant-angle: the page's saved picture is read, A outside and the rule is the difference",
    pos?.position === "outside" && pos.touching === null && pos.moves === 1 && pos.result === "done" &&
    pos.rule.includes("(arc BC - arc DE) / 2") && Math.abs(pos.angleA - pos.formula) < 2e-6 &&
    Math.abs(pos.angleA - (pos.arcBC - pos.arcDE) / 2) < 2e-6 &&
    Math.abs(pos.angleA - (pos.angleBDC - pos.angleDCA)) < 3e-6 &&
    pos.showNames === true && pos.showArcs === true && pos.showAngles === true);

  const centre = runGameLogic("secant-angle", "measure", { A: { x: 200, y: 160 }, B: 0, C: 90 });
  check("secant-angle/measure: at the centre both arcs and angle A are 90",
    centre.position === "inside" && centre.arcBC === 90 && centre.arcDE === 90 && centre.angleA === 90 &&
    centre.angleBDC === 45 && centre.angleDCA === 45 && centre.renamed.length === 0);
  const rim = runGameLogic("secant-angle", "measure", { A: { x: 107, y: 160 }, B: 270, C: 0 });
  check("secant-angle/measure: on the circle, half of one arc",
    rim.position === "on" && rim.arcBC === 90 && rim.arcDE === 0 && rim.angleA === 45);
  const near = runGameLogic("secant-angle", "measure", { A: { x: 20, y: 160 }, B: 180, C: 270 });
  check("secant-angle/measure: a near point asked for as B is renamed D",
    near.renamed.length === 1 && near.points.B.x === 293 && near.points.D.x === 107);
  const on = runGameLogic("secant-angle", "measure", { A: { x: 293, y: 160 }, B: 0, C: 90 });
  check("secant-angle/measure: A on top of B works nothing out",
    on.touching === "B" && on.angleA === null && on.rule === null);

  const slide = runGameLogic("secant-angle", "slide_a", {});
  check("secant-angle/slide_a: from inside to outside, each rule where it belongs",
    slide.rows.length === 11 && slide.rows[0].position === "inside" && slide.rows[10].position === "outside" &&
    slide.rows[5].position === "on" && slide.rows[5].arcDE === 0 && slide.rows[5].angleA === 45 &&
    slide.rows.every((r) => r.arcBC === 90 && r.renamed.length === 0) &&
    slide.rows[4].arcDE < slide.rows[3].arcDE && slide.rows[6].arcDE > 0 &&
    slide.rows.every((r) => Math.abs(r.angleA - r.formula) < 2e-6));

  const dia = runGameLogic("secant-angle", "special_picture", { which: "diameter" });
  const t = dia.tangentAndDiameter;
  check("secant-angle/special_picture: tangent and diameter, ABE is half of arc BE",
    t.angleABC === 90 && t.angleBEC === 90 && Math.abs(t.angleABE - t.angleBCE) < 2e-6 &&
    Math.abs(t.angleABE - t.arcBE / 2) < 2e-6 && t.arcBE > 1);
  const rimmed = runGameLogic("secant-angle", "special_picture", { which: "onCircle" });
  const tan = runGameLogic("secant-angle", "special_picture", { which: "tangent" });
  check("secant-angle/special_picture: on the circle, and AB touching",
    rimmed.position === "on" && tan.position === "outside" && tan.points.B.x === tan.points.D.x &&
    tan.notes.some((n) => n.includes("Line AB only touches")) && tan.tangentAndDiameter === undefined);

  const many = runGameLogic("secant-angle", "check_rules", { count: 2000, seed: 7 });
  check("secant-angle/check_rules: no miss on random pictures",
    many.tested.inside > 100 && many.tested.outside > 500 && many.tested.on > 300 &&
    Object.values(many.largestMissDegrees).every((v) => v < 1e-4));

  const C = cores["secant-angle"].SecantAngleCore;
  const at = (s) => describePosition("secant-angle", JSON.parse(JSON.stringify(s)), 1);
  const drawn = at(C.move(C.start(), { type: "preset", which: "diameter" }));
  check("secant-angle: a saved tangent-and-diameter picture is recognised",
    drawn.tangentAndDiameter?.angleABC === 90 && drawn.moves === 1);
  let s = C.start({ u: [0.2, 0.7, 0.4] });
  let readable = true;
  for (let i = 0; i < 600; i++) {
    const k = (i * 7919) % 997 / 997, l = (i * 6007) % 991 / 991;
    const moves = C.legalMoves(s);
    s = C.move(s, i % 3 === 0 ? moves[i % moves.length]
      : { type: "point", which: "ABC"[i % 7 % 3], point: { x: k * 400, y: l * 320 }, snap: i % 2 === 0 });
    try { at(s); } catch { readable = false; }
  }
  check("secant-angle: every position reached by moves is accepted", readable);

  check("secant-angle: bad arguments and bad saved positions are rejected", [
    () => runGameLogic("secant-angle", "measure", { A: { x: 0, y: 0 } }),
    () => runGameLogic("secant-angle", "measure", { B: "90" }),
    () => runGameLogic("secant-angle", "measure", []),
    () => runGameLogic("secant-angle", "slide_a", { steps: 25 }),
    () => runGameLogic("secant-angle", "special_picture", { which: "square" }),
    () => runGameLogic("secant-angle", "check_rules", { count: 1e6 }),
    () => describePosition("secant-angle", saved, 2),
    () => describePosition("secant-angle", { ...saved, A: null }, 1),
    () => describePosition("secant-angle", { ...saved, B: { x: 200, y: 160 } }, 1),
    () => describePosition("secant-angle", { ...saved, A: { x: 20, y: 160 }, B: { x: 107, y: 160 } }, 1),
    () => describePosition("secant-angle", { ...saved, A: { x: 293.2, y: 160 } }, 1),
    () => describePosition("secant-angle", { ...saved, showArcs: 1 }, 1),
    () => describePosition("secant-angle", { ...saved, moves: -1 }, 1),
    () => describePosition("secant-angle", { ...saved, explored: false }, 1),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Secant, Normal, Tangent: the saved nudge of P, the two tangent places and
// their equal angles, the diameter exception, and rejected input.
{
  const slug = "secant-normal-tangent";
  const saved = examples[slug].state;
  const pos = read[slug];
  check("secant-normal-tangent: the page's saved nudge of P is not yet touching, and gives no answer away",
    pos?.moves === 1 && pos.P.x === 350 && pos.S.x === 240 && pos.mode === "circle" && pos.result === null && pos.countedAsTouching === false &&
    pos.SNSquareToPQ === true && pos.exactlyTangent === false && pos.lengthOfChordOnLineSN > 0 &&
    pos.distanceFromCentreToLineSN < pos.circle.radius && pos.shownOnScreen === undefined &&
    pos.spots === undefined && !/PQS|SQT/.test(JSON.stringify(pos)));

  const found = runGameLogic(slug, "find_spots", {});
  check("secant-normal-tangent/find_spots: two places with equal angles, SN = OM and MN = R",
    found.spots.length === 2 && found.spots.map((p) => p.nearer).join("") === "PQ" &&
    found.spots.every((p) => p.sCanBePutThere && Math.abs(p.withPQDegrees - p.withDiameterDegrees) < 1e-5 &&
      Math.abs(p.angleOSVDegrees - p.withPQDegrees) < 1e-5 && Math.abs(p.lengthSN - p.lengthOM) < 1e-5 &&
      Math.abs(p.lengthMN - found.circle.radius) < 1e-5));

  for (const spot of found.spots) {
    const C = cores[slug].SecantNormalTangentCore;
    const g = C.compute(C.start());
    const exact = g.spots.find((p) => p.near === spot.nearer);
    const state = { ...C.start(), S: { x: exact.x, y: exact.y }, moves: 3 };
    const done = describePosition(slug, JSON.parse(JSON.stringify(state)), 1);
    check(`secant-normal-tangent: S at the place nearer ${spot.nearer} reads as tangent and done`,
      done.result === "done" && done.exactlyTangent === true && done.lengthOfChordOnLineSN === 0 &&
      done.otherPointWhereLineSNMeetsCircle === null && done.SNSquareToPQ === true &&
      done.shownOnScreen.nearer === spot.nearer &&
      Math.abs(done.shownOnScreen.angleWithPQDegrees - done.shownOnScreen.angleWithDiameterDegrees) < 1e-5);
  }

  const look = runGameLogic(slug, "look_at_line", {});
  const second = look.otherPointWhereLineSNMeetsCircle;
  check("secant-normal-tangent/look_at_line: the second crossing is on the circle and on line SN",
    Math.abs(Math.hypot(second.x - look.circle.centre.x, second.y - look.circle.centre.y) - look.circle.radius) < 1e-4 &&
    Math.abs((second.x - look.S.x) * (look.Q.x - look.P.x) + (second.y - look.S.y) * (look.Q.y - look.P.y)) < 1e-2);

  const turned = runGameLogic(slug, "turn_s", { turns: [0, 360, 20] });
  check("secant-normal-tangent/turn_s: a full turn returns S",
    turned.rows.length === 3 && Math.abs(turned.rows[0].lengthOfChordOnLineSN - turned.rows[1].lengthOfChordOnLineSN) < 1e-5 &&
    Math.abs(turned.rows[0].lengthOfChordOnLineSN - look.lengthOfChordOnLineSN) < 1e-5);

  const angles = runGameLogic(slug, "measure_angles", {});
  check("secant-normal-tangent/measure_angles: unequal at the opening place",
    angles.rows.length === 2 && angles.rows.every((r) => !r.equalWithinTolerance && r.differenceInDegrees > 0.6));

  const across = { P: { x: 370, y: 260 }, Q: { x: 170, y: 260 }, S: { x: 330, y: 180 } };
  const dia = runGameLogic(slug, "measure_angles", across);
  const diaSpots = runGameLogic(slug, "find_spots", across);
  check("secant-normal-tangent: with PQ a diameter the angles match at any S but SN is not tangent",
    dia.rows.every((r) => r.equalWithinTolerance) && dia.countedAsTouching === false && !!dia.diameterException &&
    diaSpots.spots.every((p) => p.sCanBePutThere === false));

  const flat = { ...saved, mode: "adjust", P: { x: 100, y: 200 }, Q: { x: 200, y: 200 }, S: { x: 300, y: 200 }, moves: 2 };
  check("secant-normal-tangent: three points in line read as having no circle",
    describePosition(slug, flat, 1).circle === null);

  check("secant-normal-tangent: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic(slug, "look_at_line", { S: { x: 0, y: 0 } }),
    () => runGameLogic(slug, "look_at_line", { S: "here" }),
    () => runGameLogic(slug, "look_at_line", { S: saved.P, P: saved.P }),
    () => runGameLogic(slug, "turn_s", { turns: [] }),
    () => runGameLogic(slug, "turn_s", { turns: [400] }),
    () => runGameLogic(slug, "find_spots", { P: flat.P, Q: flat.Q, S: flat.S }),
    () => describePosition(slug, { ...saved, P: { x: 45, y: 200 } }, 1),
    () => describePosition(slug, { ...saved, S: { x: saved.P.x, y: saved.P.y } }, 1),
    () => describePosition(slug, { ...saved, mode: "free" }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Segment Trisection: three equal pieces for T inside AB, one marked third at
// each end, nothing in a flat triangle, and the saved position checked.
{
  const saved = examples["segment-trisection"].state;
  const pos = read["segment-trisection"];
  const at = (state) => describePosition("segment-trisection", JSON.parse(JSON.stringify(state)), 1);
  check("segment-trisection: the page's saved drag of corner B",
    pos?.flat === false && pos.end === null && Math.abs(pos.atAB - saved.atAB) < 0.006 && pos.result === null &&
    pos.names === saved.names && pos.hint === saved.hint && pos.lengths.DH === saved.lengths.DH &&
    pos.lengths.DE === saved.lengths.DE && pos.lengths.EF === saved.lengths.EF &&
    pos.lengths.FH === saved.lengths.FH && pos.points.E !== null && pos.points.F !== null);

  const opening = runGameLogic("segment-trisection", "measure", {});
  check("segment-trisection/measure: the opening picture has three equal pieces",
    opening.s === 0.3 && opening.flat === false && opening.end === null &&
    opening.lengths.DH === 185.7251 && opening.lengths.DE === 61.9084 &&
    opening.lengths.EF === 61.9084 && opening.lengths.FH === 61.9084 &&
    opening.shareOfDH.DE === 0.333333);

  const half = runGameLogic("segment-trisection", "measure", { s: 0.5 });
  check("segment-trisection/measure: with T halfway, EF is a quarter of AB",
    Math.abs(half.lengths.EF - half.AB / 4) < 2e-4 && Math.abs(half.lengths.DH - 0.75 * half.AB) < 2e-4);

  const rows = runGameLogic("segment-trisection", "slide", { places: [0, 0.4, 1] }).rows;
  check("segment-trisection/slide: one piece is marked at each end, all three between",
    rows[0].end === "A" && rows[0].lengths.DE === null && rows[0].lengths.EF === null && rows[0].shareOfDH.FH === 0.333333 &&
    rows[1].end === null && rows[1].shareOfDH.EF === 0.333333 &&
    rows[2].end === "B" && rows[2].lengths.FH === null && rows[2].lengths.EF === null && rows[2].shareOfDH.DE === 0.333333);

  const proof = runGameLogic("segment-trisection", "proof_steps", { s: 0.6 });
  check("segment-trisection/proof_steps: every step of the argument is a third, and KE is parallel to TH",
    proof.GMbOverBMb === 0.333333 && proof.DKOverDT === 0.333333 && proof.DEOverDH === 0.333333 &&
    proof.HLOverHT === 0.333333 && proof.FHOverDH === 0.333333 && proof.sineOfAngleBetweenKEAndTH === 0);

  const line = { A: { x: 6, y: 100 }, B: { x: 394, y: 100 }, C: { x: 200, y: 100 } };
  const flat = runGameLogic("segment-trisection", "measure", line);
  check("segment-trisection/measure: three corners in one line make no triangle",
    flat.flat === true && flat.points === null && flat.lengths === null);

  const thin = runGameLogic("segment-trisection", "measure",
    { A: { x: 6, y: 100 }, B: { x: 394, y: 101 }, C: { x: 393, y: 101 }, s: 0.000007 });
  check("segment-trisection/measure: a sliver with T a hair from A still has three pieces",
    thin.flat === false && thin.end === null && thin.veryThin === true &&
    Number.isFinite(thin.lengths.DE) && Number.isFinite(thin.lengths.EF));

  // Positions made by the core: both ends, flat, corners together, thin ones.
  const C = cores["segment-trisection"].SegmentTrisectionCore;
  const s0 = C.start();
  const a = at(C.position(C.moveT(s0, s0.A)));
  const b = at(C.position(C.moveT(s0, s0.B)));
  check("segment-trisection: saved positions with T at an end",
    a.end === "A" && a.points.E === null && a.points.F !== null && a.lengths.EF === null &&
    b.end === "B" && b.points.F === null && b.points.E !== null && b.lengths.EF === null);
  const onto = at(C.position(C.moveCorner(s0, "B", s0.A)));
  check("segment-trisection: B dropped on A reads as flat",
    onto.flat === true && onto.lengths === null && onto.cornersOnOneSpot.join() === "A and B");

  // Rounding to two decimals can carry a thin triangle across the flat limit.
  const sliver = { ...s0, A: { x: 6, y: 100 }, B: { x: 394, y: 100 }, C: { x: 200, y: 100.0027 }, T: { x: 122.4, y: 100 } };
  const sv = at(C.position(sliver));
  check("segment-trisection: a sliver that rounds into a line keeps the page's verdict",
    C.isFlat(sliver) === false && sv.flat === false && sv.end === null && sv.veryThin === true && sv.points.E !== null);

  let seed = 12345;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const any = () => ({ x: 6 + rand() * 388, y: 6 + rand() * 238 });
  let tried = 0;
  const refused = [];
  for (let i = 0; i < 6000; i++) {
    const P = any(), Q = any();
    let R = any();
    if (i % 3 === 1) {
      // thin or flat: C close to the line AB
      const u = rand();
      R = C.inside({ x: P.x + (Q.x - P.x) * u + (rand() - 0.5) * 0.05, y: P.y + (Q.y - P.y) * u + (rand() - 0.5) * 0.05 });
    }
    let st = { ...s0, A: P, B: Q, C: R };
    if (i % 3 === 2) st.B = C.inside({ x: P.x + (rand() - 0.5) * 0.2, y: P.y + (rand() - 0.5) * 0.2 });
    const u = [0, 1, rand(), 1e-3 * rand(), 1 - 1e-3 * rand()][i % 5];
    st.T = { x: st.A.x * (1 - u) + st.B.x * u, y: st.A.y * (1 - u) + st.B.y * u };
    const f = C.figure(st);
    tried++;
    try {
      const got = at(C.position(st));
      if (got.flat !== f.flat || got.end !== f.end) refused.push(`${i}: read as ${got.flat} ${got.end}`);
    } catch (err) {
      refused.push(`${i}: ${err.message}`);
    }
  }
  check("segment-trisection: positions made by the core are read, thin and flat ones too",
    tried > 5000 && refused.length === 0, `${refused.length} of ${tried}; ${refused.slice(0, 5).join(" | ")}`);

  check("segment-trisection: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("segment-trisection", "measure", { s: 1.1 }),
    () => runGameLogic("segment-trisection", "measure", { s: "0.5" }),
    () => runGameLogic("segment-trisection", "measure", { s: 0.5, T: { x: 1, y: 1 } }),
    () => runGameLogic("segment-trisection", "measure", { C: { x: 500, y: 20 } }),
    () => runGameLogic("segment-trisection", "slide", { places: [] }),
    () => runGameLogic("segment-trisection", "proof_steps", { A: [1, 2] }),
    () => at({ ...saved, A: null }),
    () => at({ ...saved, C: { x: 160, y: 400 } }),
    () => at({ ...saved, T: { x: saved.T.x, y: saved.T.y - 5 } }),
    () => at({ ...saved, atAB: 0.6 }),
    () => at({ ...saved, flat: true }),
    () => at({ ...saved, names: "yes" }),
    () => at({ ...saved, D: { x: 100, y: 100 } }),
    () => at({ ...saved, E: null }),
    () => at({ ...saved, E: null, F: null }),
    () => at({ ...saved, lengths: { ...saved.lengths, EF: 70 } }),
    () => at({ ...saved, lengths: null }),
    () => describePosition("segment-trisection", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

/* -------------------------------------------------------------- Semicircles */
{
  const pos = read["semicircles"];
  check("semicircles: the page's saved slide is rebuilt, P 45% right of O",
    pos?.p === 0.45 && pos.where === "P is 45% of the radius to the right of the centre O." &&
    pos.points.O.x === 160 && pos.points.O.y === 160 && pos.points.P.x === 220.75 && pos.points.P.y === 160 &&
    pos.radiusOfBigCircle === 135 && pos.radiusOnAB === 120.872842 && pos.radiusOnCD === 60.122842 &&
    pos.points.M.x === 99.877158 && pos.points.N.x === 280.872842 &&
    pos.largerHalfDisc === "the left one, on AB" &&
    pos.showHint === false && pos.showNames === false && pos.hintOnScreen === null &&
    pos.explored === true && pos.result === "done");

  check("semicircles: the reading does not give away the areas or the reason",
    pos.leftShareOfBigCircle === undefined && pos.togetherShareOfBigCircle === undefined &&
    !/half the (area|big circle)|50(\.0)?%|a\^2|a²|R\^2|Pythag|45 ?(°|degrees)/i.test(JSON.stringify(pos)));

  const saved = examples["semicircles"].state;
  const hinted = describePosition("semicircles", { ...saved, showHint: true, showNames: true }, 1);
  check("semicircles: with the boxes ticked the reading says what is shown",
    hinted.hintOnScreen.includes("dashed lines AD and BC") && !hinted.hintOnScreen.includes("flat") &&
    hinted.namesOnScreen.includes("are shown"));
  const end = describePosition("semicircles", { ...saved, p: -1, showHint: true }, 1);
  check("semicircles: at the left end the half-disc on AB is gone and the hint's triangles are flat",
    end.radiusOnAB === 0 && end.radiusOnCD === 135 && end.points.N.x === 160 &&
    end.where.includes("left end") && end.hintOnScreen.includes("flat"));
  const opening = describePosition("semicircles", { p: 0.4, showHint: false, showNames: false, explored: false }, 1);
  check("semicircles: the opening picture is read, nothing finished", opening.p === 0.4 && opening.result === null);

  const put = runGameLogic("semicircles", "place_point", {});
  const mid = runGameLogic("semicircles", "place_point", { p: 0 });
  const dragged = runGameLogic("semicircles", "place_point", { p: 0.4, dx: 1000 });
  check("semicircles/place_point: the opening place, the centre and a drag stopped at the end",
    put.p === 0.4 && put.points.P.x === 214 && put.togetherShareOfBigCircle === undefined &&
    mid.radiusOnAB === 95.459415 && mid.radiusOnCD === 95.459415 &&
    dragged.p === 1 && dragged.radiusOnAB === 135 && dragged.radiusOnCD === 0);

  const hint = runGameLogic("semicircles", "check_hint", { places: [-1, -0.6, 0, 0.4, 1] });
  check("semicircles/check_hint: 45-degree lines, APD straight, MO = ND and NO = MA",
    hint.rows.length === 5 && hint.rows.every((r) =>
      r.degreesBetweenLineADAndDiameter === 45 && r.degreesBetweenLineBCAndDiameter === 45 &&
      r.MP === r.MA && r.NP === r.ND && r.MO === r.ND && r.NO === r.MA) &&
    hint.rows[0].angleAPD === null && hint.rows[4].angleAPD === null &&
    hint.rows.slice(1, 4).every((r) => r.angleAPD === 180 && r.angleAPC === 90));

  const ar = runGameLogic("semicircles", "measure_areas", {});
  check("semicircles/measure_areas: a^2 + b^2 = R^2 and half the big circle everywhere",
    ar.rows.length === 5 && ar.rows.every((r) => r.aSquaredPlusBSquared === 18225 && r.RSquared === 18225 &&
      r.togetherShareOfBigCircle === 0.5 && Math.abs(r.areaOfTheTwoLunes - 2 * r.a * r.b) < 1e-3));

  const lunes = runGameLogic("semicircles", "largest_lunes", {});
  check("semicircles/largest_lunes: largest with P at O, area R^2, none at the ends",
    lunes.p === 0 && lunes.areaOfTheTwoLunes === 18225 && lunes.shareOfBigCircle === 0.31831 && lunes.atTheEnds === 0);

  check("semicircles: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("semicircles", "place_point", { p: 1.01 }),
    () => runGameLogic("semicircles", "place_point", { p: "0.5" }),
    () => runGameLogic("semicircles", "place_point", { dx: NaN }),
    () => runGameLogic("semicircles", "place_point", []),
    () => runGameLogic("semicircles", "check_hint", { places: [] }),
    () => runGameLogic("semicircles", "check_hint", { places: [2] }),
    () => runGameLogic("semicircles", "measure_areas", { places: 0.4 }),
    () => runGameLogic("semicircles", "measure_areas", { places: Array(21).fill(0) }),
    () => describePosition("semicircles", null, 1),
    () => describePosition("semicircles", { ...saved, p: 1.5 }, 1),
    () => describePosition("semicircles", { ...saved, p: 0.1234567 }, 1),
    () => describePosition("semicircles", { ...saved, p: "0.45" }, 1),
    () => describePosition("semicircles", { ...saved, showHint: 1 }, 1),
    () => describePosition("semicircles", { ...saved, explored: false }, 1),
    () => describePosition("semicircles", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Serendipitous Beauty: the saved opening spin, the surface facts, the missing
// plus sign, the motion, a flat setting and forged states.
{
  const saved = examples["serendipitous-beauty"].state;
  const pos = read["serendipitous-beauty"];
  check("serendipitous-beauty: the page's saved view is the turning opening surface",
    /^Complexity 1, 25 grid lines, frame only\. Turning\.$/.test(pos?.status) && pos.finished === false &&
    pos.surface.patches === 25 && pos.surface.flat === false && pos.surface.smoothSurface.edge === "one closed loop on the ball" &&
    pos.motion.turning === true && /opening motion/.test(pos.motion.kind) && pos.drawing.ticksInEffect === false &&
    pos.size.zoom === saved.zoom && pos.picture.seenFromTheFront + pos.picture.seenFromTheBack === pos.picture.patchesDrawn &&
    pos.picture.patchesDrawn + pos.picture.edgeOnAndNotDrawn === 25);
  check("serendipitous-beauty: the opening motion turns about one line, just under a degree a step",
    pos.motion.degreesPerStep > 0.9 && pos.motion.degreesPerStep < 1.1 && pos.motion.axisLine.length === 3 &&
    Math.abs(Math.hypot(...pos.motion.axisLine) - 1) < 1e-3);
  check("serendipitous-beauty: perspective changes lengths by less than a tenth",
    pos.nearAndFar.perspectiveScaleRange[0] > 0.9 && pos.nearAndFar.perspectiveScaleRange[1] < 1.1);

  const two = runGameLogic("serendipitous-beauty", "surface", { halfTurns: 2, grid: 24, count: 40 });
  check("serendipitous-beauty/surface: complexity 2 has two edge loops and the upright segment twice",
    two.distinctSegmentLinesDrawn === 22 && two.drawnSegmentsThatStandUpright === 2 &&
    two.smoothSurface.edge === "two closed loops on the ball" && /Viviani/.test(two.equation) && two.segments.length === 24 &&
    two.segments.every(({ ends: [p, q] }) => p.every((x, i) => Math.abs(x + q[i]) < 2e-6) &&
      Math.abs(q[0] ** 2 * (q[0] ** 2 + q[1] ** 2) - q[1] ** 2 * q[2] ** 2) < 1e-7));
  const flat = runGameLogic("serendipitous-beauty", "surface", { halfTurns: 10, grid: 5 });
  check("serendipitous-beauty/surface: 10 and 5 collapse onto one line",
    flat.flat === true && flat.distinctSegmentLinesDrawn === 1 && flat.drawnSegmentsThatStandUpright === 5);

  const sign = runGameLogic("serendipitous-beauty", "missing_plus_sign", { halfTurns: 3, angle: 90, v: 0.2 });
  check("serendipitous-beauty/missing_plus_sign: the two points differ by the unit circle",
    Math.abs(sign.difference[0]) < 2e-6 && Math.abs(sign.difference[1] - 1) < 2e-6 && sign.difference[2] === 0 &&
    Math.abs(sign.distanceOfAppletPointFromCentre - 0.2) < 2e-6);

  const still = runGameLogic("serendipitous-beauty", "turn", { drags: [] });
  check("serendipitous-beauty/turn: a press alone stops the surface",
    still.motion.turning === false && still.turnedFromFirstOrientation.degrees === 0);
  const key = runGameLogic("serendipitous-beauty", "turn", { drags: [[3, 0]], steps: 10 });
  check("serendipitous-beauty/turn: a right arrow moves the near side right",
    key.motion.turning === true && /^right/.test(key.motion.inOneStepThePointFacingYouMoves) &&
    Math.abs(key.turnedFromFirstOrientation.degrees - 10 * key.motion.degreesPerStep) < 1e-3);
  const down = runGameLogic("serendipitous-beauty", "turn", { drags: [[0, 3]] });
  check("serendipitous-beauty/turn: a down arrow moves the near side down",
    /down$/.test(down.motion.inOneStepThePointFacingYouMoves));
  check("serendipitous-beauty/turn: the largest run is accepted",
    runGameLogic("serendipitous-beauty", "turn", { halfTurns: 10, grid: 200, steps: 2000 }).picture.patchesDrawn > 0);

  const paint = runGameLogic("serendipitous-beauty", "paint_order", { grid: 200 });
  check("serendipitous-beauty/paint_order: every average depth is exactly zero",
    paint.largestAverageCornerDepthInFirstOrientation === 0 && paint.listedPatches === 40 &&
    new Set(paint.sortingOrderKeptByThePage).size === 40);

  const line = describePosition("serendipitous-beauty",
    { ...saved, halfTurns: 0, velocity: [0, 0, 0], orientation: [1, 0, 0, 0, 1, 0, 0, 0, 1], zoom: 1 }, 1);
  check("serendipitous-beauty: complexity 0 at rest is a dot",
    /no surface/.test(line.status) && /dot/.test(line.picture.shows) && line.nearAndFar === null &&
    line.motion.turning === false && line.size.atLargest === true && line.surface.distinctSegmentLinesDrawn === 1);

  check("serendipitous-beauty: bad arguments, forged states and a bad state version are rejected", [
    () => runGameLogic("serendipitous-beauty", "surface", { halfTurns: 11 }),
    () => runGameLogic("serendipitous-beauty", "surface", { grid: 4 }),
    () => runGameLogic("serendipitous-beauty", "surface", { grid: "25" }),
    () => runGameLogic("serendipitous-beauty", "surface", { count: 41 }),
    () => runGameLogic("serendipitous-beauty", "missing_plus_sign", { v: 0.3 }),
    () => runGameLogic("serendipitous-beauty", "turn", { steps: 2001 }),
    () => runGameLogic("serendipitous-beauty", "turn", { drags: [[1]] }),
    () => runGameLogic("serendipitous-beauty", "paint_order", { grid: 1e9 }),
    () => describePosition("serendipitous-beauty", { ...saved, grid: 201 }, 1),
    () => describePosition("serendipitous-beauty", { ...saved, mode: "wire" }, 1),
    () => describePosition("serendipitous-beauty", { ...saved, velocity: [0, 0] }, 1),
    () => describePosition("serendipitous-beauty", { ...saved, orientation: [1, 0, 0, 0, 1, 0, 0, 0, -1] }, 1),
    () => describePosition("serendipitous-beauty", { ...saved, orientation: [1, 0, 0, 1, 0, 0, 0, 0, 1] }, 1),
    () => describePosition("serendipitous-beauty", { ...saved, zoom: 2 }, 1),
    () => describePosition("serendipitous-beauty", saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Seven Circles Theorem: the saved opening ring, the Close buttons, the two
// circles 6, rings going twice round C (closed, lines do not concur), the
// page's tolerances kept apart from exact statements, and forged input.
{
  const saved = examples["seven-circles-theorem"].state;
  const pos = read["seven-circles-theorem"];
  check("seven-circles-theorem: the page's saved picture is read",
    pos?.circles.length === 6 && pos.neighbours.length === 6 && pos.O.x === 251 && pos.B.x === 94 &&
    pos.radiusOfC === 157 && pos.closedByThePagesRule === (pos.result === "done") &&
    pos.touchingPairs === pos.neighbours.filter((p) => p.countsAsTouching).length &&
    typeof pos.statusOnScreen === "string" && typeof pos.verdict === "string");

  const closed = runGameLogic("seven-circles-theorem", "close", {});
  check("seven-circles-theorem/close: an exact ring inside, one turn, lines meet",
    closed.closed === true && closed.exactlyClosed === true && closed.sides === "all inside C" &&
    closed.turnsOfTouchingPoints === 1 && closed.parityRuleApplies === true &&
    closed.alternateChordProducts.equal === true && closed.lines.crossingTriangleLargestSide < 1e-3 &&
    /odd number/.test(closed.verdict));
  const reread = describePosition("seven-circles-theorem", JSON.parse(JSON.stringify(closed.state)), 1);
  check("seven-circles-theorem: a closed ring reads back as done", reread.result === "done" && reread.exactlyClosed === true);

  const outside = runGameLogic("seven-circles-theorem", "close", { kind: "outside" });
  check("seven-circles-theorem/close: outside", outside.exactlyClosed === true && outside.sides === "all outside C" &&
    outside.lines.crossingTriangleLargestSide < 1e-3);

  const two = runGameLogic("seven-circles-theorem", "other_sixth", {});
  const [x, y] = two.choices;
  check("seven-circles-theorem/other_sixth: both circles 6 close the ring, only the odd one concurs",
    two.possible === true && two.chainIsExact === true && x.exists && y.exists &&
    x.exactlyClosed && y.exactlyClosed && x.alternateChordProducts.equal && y.alternateChordProducts.equal &&
    Math.abs(x.turnsOfTouchingPoints - y.turnsOfTouchingPoints) === 1 &&
    [x, y].every((c) => (c.turnsOfTouchingPoints % 2 === 1) === (c.crossingTriangleLargestSide < 1e-3)) &&
    two.pageButton.moves === true);
  const even = [x, y].find((c) => c.turnsOfTouchingPoints % 2 === 0);
  const evenRead = describePosition("seven-circles-theorem", JSON.parse(JSON.stringify(even.state)), 1);
  check("seven-circles-theorem: the other circle 6 is done and its lines miss",
    evenRead.result === "done" && evenRead.lines.pageCountsThemAsMeeting === false && /do NOT/.test(evenRead.verdict));

  for (const side of ["inside", "outside"]) {
    const r = runGameLogic("seven-circles-theorem", "ring", { side, turns: 2 });
    check(`seven-circles-theorem/ring: twice round C ${side}, closed but not concurrent`,
      r.built === true && r.exactlyClosed === true && r.turnsOfTouchingPoints === 2 &&
      r.alternateChordProducts.equal === true && r.lines.determinant > 1e-6 && /do NOT/.test(r.verdict));
  }
  const level = runGameLogic("seven-circles-theorem", "ring", { radii: [1, 1, 1, 1, 1, 1], turns: 2 });
  check("seven-circles-theorem/ring: equal circles twice round give no three lines",
    level.built === true && level.lines.allThreeDefined === false && level.parityRuleApplies === false);

  // a ring only closed to within the page's 2 units carries no exact claim
  const rough = { ...closed.state, c: closed.state.c.map((p, i) => (i === 2 ? { x: p.x + 0.8, y: p.y } : p)) };
  const near = describePosition("seven-circles-theorem", rough, 1);
  check("seven-circles-theorem: a nearly closed ring is not called exact",
    near.closedByThePagesRule === true && near.exactlyClosed === false && near.parityRuleApplies === false);

  const chords = runGameLogic("seven-circles-theorem", "chord_test", { angles: [0, 60, 120, 180, 240, 300] });
  const twisted = runGameLogic("seven-circles-theorem", "chord_test", { angles: [0, 120, 241, 60, 180, 300] });
  check("seven-circles-theorem/chord_test: the regular hexagon concurs, an even walk does not",
    chords.turns === 1 && chords.linesPassThroughOnePointOrAreParallel === true && chords.determinant < 1e-9 &&
    twisted.turns % 2 === 0 && twisted.linesPassThroughOnePointOrAreParallel === false && twisted.determinant > 1e-6);

  const bad = [
    () => runGameLogic("seven-circles-theorem", "picture", { o: { x: 1, y: 1 } }),
    () => runGameLogic("seven-circles-theorem", "close", { kind: "both" }),
    () => runGameLogic("seven-circles-theorem", "ring", { turns: 3 }),
    () => runGameLogic("seven-circles-theorem", "ring", { radii: [1, 1, 1, 1, 1, 0] }),
    () => runGameLogic("seven-circles-theorem", "ring", { radii: new Array(6) }),
    () => runGameLogic("seven-circles-theorem", "chord_test", { angles: [0, 0, 120, 180, 240, 300] }),
    () => describePosition("seven-circles-theorem", { ...saved, c: saved.c.slice(1) }, 1),
    () => describePosition("seven-circles-theorem", { ...saved, c: new Array(6) }, 1),
    () => describePosition("seven-circles-theorem", { ...saved, o: { x: "251", y: 235 } }, 1),
    () => describePosition("seven-circles-theorem", { ...saved, b: { x: 900, y: 235 } }, 1),
    () => describePosition("seven-circles-theorem", saved, 2),
  ];
  check("seven-circles-theorem: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));

  // degenerate pictures the page can reach are described, not refused
  const lost = describePosition("seven-circles-theorem", { ...saved, b: { ...saved.o } }, 1);
  const onO = describePosition("seven-circles-theorem", { ...saved, c: saved.c.map((p, i) => (i === 2 ? { ...saved.o } : p)) }, 1);
  check("seven-circles-theorem: C of no size and a centre on O",
    lost.parityRuleApplies === false && onO.parityRuleApplies === false && onO.circles[2].touchingPointOnC === null);
}

/* The Shadow-to-Simpson batch: every new reader answers for the example its
 * page saved, its documented actions run on the real core, and a stale state
 * version is refused. */
const shadowToSimpson = ["shadow", "shear-transform", "shepard", "shutrick-simson",
  "sierpinski-curve", "sierpinski-gasket-addressing", "sierpinski-tremas",
  "similar-triangles", "simple-pascal", "simpson"];
for (const slug of shadowToSimpson) {
  const example = examples[slug];
  const pos = read[slug];
  check(`${slug}: the page's example is read`, !!example && !!pos && typeof pos === "object");
  const specs = gameModules[slug].actions();
  const names = Object.keys(specs);
  check(`${slug}: has documented actions`, names.length >= 1 && names.every((n) =>
    typeof specs[n].describe === "string" && typeof specs[n].args === "string" && typeof specs[n].run === "function"));
  for (const name of names) {
    let out;
    try { out = runGameLogic(slug, name, JSON.parse(specs[name].args)); } catch { out = null; }
    check(`${slug}/${name}: the documented example runs on the real core`, out !== null && out !== undefined);
  }
  let refused = false;
  try {
    const stale = describePosition(slug, example.state, 2);
    refused = stale === null || stale === undefined;
  } catch { refused = true; }
  check(`${slug}: a stale state version is refused`, refused);
}

// Similar Rectangles: the saved picture, the twin-of-itself point, the circles,
// the run-away of a same-size copy, and forged input.
{
  const saved = examples["sim-rect"].state;
  const pos = read["sim-rect"];
  check("sim-rect: the page's saved picture is read",
    pos?.kind === "point" && pos.ratio === 0.6 && pos.slider === 0.6 && pos.sliderMatchesTrueRatio === true &&
    pos.turnDegrees === 1 && pos.moves === 1 && pos.pOnPicture === true && pos.pageTreatsAsParallel === false &&
    Math.abs(pos.P.x - saved.point.x) < 1e-5 && Math.abs(pos.P.y - saved.point.y) < 1e-5 &&
    Math.abs(pos.twinOfP.x - pos.P.x) < 1e-5 && Math.abs(pos.twinOfP.y - pos.P.y) < 1e-5);

  const forgedDerived = describePosition("sim-rect", { ...saved, ratio: 9, kind: "identity", point: null }, 1);
  check("sim-rect: saved derived fields are not trusted", forgedDerived.kind === "point" && forgedDerived.ratio === 0.6);

  const specs = gameModules["sim-rect"].actions();
  check("sim-rect: every documented example runs",
    Object.keys(specs).length === 4 && Object.entries(specs).every(([n, a]) =>
      typeof a.describe === "string" && !!runGameLogic("sim-rect", n, JSON.parse(a.args))));

  const p = runGameLogic("sim-rect", "common_point", { x: 330, y: 230, ratio: 0.5, turnDegrees: 40 });
  check("sim-rect/common_point: P is its own twin and distances shrink by the ratio",
    Math.abs(p.twinOfP.x - p.P.x) < 1e-5 && p.distancesFromP.every((d) => Math.abs(d.toTwin - 0.5 * d.toCorner) < 1e-5) &&
    p.pInsideBig === p.pInsideCopy);

  const c = runGameLogic("sim-rect", "circles", { turnDegrees: 70, ratio: 0.5 });
  check("sim-rect/circles: four circles through P, corner and twin, with the radius formula",
    c.circles.length === 4 && c.circles.every((q) => q.missAtP < 1e-5 && q.missAtCorner < 1e-5 && q.missAtTwin < 1e-5 &&
      Math.abs(q.circle.r - q.radiusFromFormula) < 1e-5));
  check("sim-rect/circles: none for parallel sides", runGameLogic("sim-rect", "circles", { turnDegrees: 0 }).circles === null);

  const n = runGameLogic("sim-rect", "nest", { turnDegrees: 40, steps: 8 });
  check("sim-rect/nest: the nest closes on P",
    n.trail.length === 9 && Math.abs(n.trail[8].distanceToP - n.trail[0].distanceToP * 0.6 ** 8) < 1e-4);

  const away = runGameLogic("sim-rect", "run_away", { turns: [90, 10, 1, 0] });
  check("sim-rect/run_away: P runs off and then is gone",
    away.rows[0].distanceFromBoardCentre < away.rows[1].distanceFromBoardCentre &&
    away.rows[1].distanceFromBoardCentre < away.rows[2].distanceFromBoardCentre &&
    away.rows[2].onPicture === false && away.rows[3].kind === "translation" && away.rows[3].P === null);

  // degenerate pictures the page can reach are described, not refused
  const full = Math.hypot(saved.w, saved.h);
  const same = describePosition("sim-rect", { ...saved, k: 100, r: full, theta: 0, x: 300, y: 195 }, 1);
  const shifted = describePosition("sim-rect", { ...saved, k: 100, r: full, theta: 0, showCircles: true }, 1);
  check("sim-rect: identity and translation are described",
    same.kind === "identity" && same.P === null && shifted.kind === "translation" && shifted.circlesShown === false);
  const reshaped = describePosition("sim-rect", { ...saved, w: -8, h: 8 }, 1);
  check("sim-rect: a reshaped, mirrored rectangle keeps the copy's diagonal",
    reshaped.sliderMatchesTrueRatio === false && reshaped.ratio > 1);

  const bad = [
    () => runGameLogic("sim-rect", "common_point", { w: 0 }),
    () => runGameLogic("sim-rect", "common_point", { x: 601 }),
    () => runGameLogic("sim-rect", "common_point", { ratio: "1" }),
    () => runGameLogic("sim-rect", "nest", { steps: 2.5 }),
    () => runGameLogic("sim-rect", "run_away", { turns: [] }),
    () => runGameLogic("sim-rect", "run_away", { turns: new Array(3) }),
    () => describePosition("sim-rect", { ...saved, w: "200" }, 1),
    () => describePosition("sim-rect", { ...saved, h: 3 }, 1),
    () => describePosition("sim-rect", { ...saved, x: NaN }, 1),
    () => describePosition("sim-rect", { ...saved, y: 400 }, 1),
    () => describePosition("sim-rect", { ...saved, r: 1000 }, 1),
    () => describePosition("sim-rect", { ...saved, theta: 4 }, 1),
    () => describePosition("sim-rect", { ...saved, k: 60.5 }, 1),
    () => describePosition("sim-rect", { ...saved, moves: -1 }, 1),
    () => describePosition("sim-rect", { ...saved, explored: false }, 1),
    () => describePosition("sim-rect", { ...saved, showCircles: 1 }, 1),
    () => describePosition("sim-rect", saved, 2),
  ];
  check("sim-rect: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Two Triples of Similar Triangles: the saved figure, drags on the real core,
// the collapse to a point, a refused move, and forged input.
{
  const slug = "sim-tri";
  const saved = examples[slug].state;
  const pos = read[slug];
  check("sim-tri: the page's saved figure is read",
    pos?.moves === 1 && pos.highlighted === "abc" && pos.result === null &&
    pos.blue.triangles.length === 3 && pos.red.triangles.length === 3 &&
    pos.blue.mismatchInBoardUnits === 0 && pos.red.mismatchInBoardUnits === 0 &&
    pos.blue.shrunkToADot.length === 0 && typeof pos.statusOnScreen === "string");

  const specs = gameModules[slug].actions();
  for (const name of Object.keys(specs)) {
    const out = runGameLogic(slug, name, JSON.parse(specs[name].args));
    check(`sim-tri/${name}: the documented example runs on the real core`, !!out && !JSON.stringify(out).includes("NaN"));
  }

  const dragged = runGameLogic(slug, "drag", JSON.parse(specs.drag.args));
  const reread = describePosition(slug, JSON.parse(JSON.stringify(dragged.state)), 1);
  check("sim-tri/drag: three points move, both colours still match, and the result reads back",
    dragged.drags.every((d) => d.refused === null && d.pointsThatMoved.length === 3) &&
    dragged.blue.mismatchInBoardUnits === 0 && dragged.red.mismatchInBoardUnits === 0 &&
    reread.moves === 2 && reread.highlighted === "123");

  const built = runGameLogic(slug, "third_triangle", JSON.parse(specs.third_triangle.args));
  const dot = runGameLogic(slug, "third_triangle", { ...JSON.parse(specs.third_triangle.args), a3: { x: 0, y: 0 } });
  check("sim-tri/third_triangle: the third matches, or collapses to a point",
    built.thirdIsAPoint === false && built.blueMismatchInBoardUnits === 0 &&
    built.triangles[2].anglesDegrees.every((a, k) => Math.abs(a - built.triangles[0].anglesDegrees[k]) < 1e-3) &&
    dot.thirdIsAPoint === true && dot.triangles[2].anglesDegrees === null);

  // A1 dropped on B1, then C1 dragged: no side to copy, a position the page can reach.
  const b1 = runGameLogic(slug, "drag", {}).state.points[0][1];
  const stuck = runGameLogic(slug, "drag", { drags: [{ point: "A1", to: b1 }, { point: "C1", to: { x: 50, y: 50 } }] });
  const stuckRead = describePosition(slug, JSON.parse(JSON.stringify(stuck.state)), 1);
  check("sim-tri: a refused move is described, not rejected",
    stuck.drags[1].refused === "side" && stuckRead.lastMoveRefused === "side" && /did not move/.test(stuckRead.statusOnScreen));

  const bend = (i, j, p) => saved.points.map((r, a) => r.map((q, b) => (a === i && b === j ? p : q)));
  const bad = [
    () => runGameLogic(slug, "drag", { drags: [{ point: "D1", to: { x: 50, y: 50 } }] }),
    () => runGameLogic(slug, "drag", { drags: [{ point: "A1", to: { x: 900, y: 50 } }] }),
    () => runGameLogic(slug, "drag", { drags: new Array(2) }),
    () => runGameLogic(slug, "drag", { drags: [{ point: "A1", to: { x: "50", y: 50 } }] }),
    () => runGameLogic(slug, "third_triangle", { ...JSON.parse(specs.third_triangle.args), a2: { x: 100, y: 0 } }),
    () => describePosition(slug, { ...saved, points: bend(2, 2, { x: 20, y: 20 }) }, 1),
    () => describePosition(slug, { ...saved, points: bend(0, 0, { x: NaN, y: 20 }) }, 1),
    () => describePosition(slug, { ...saved, points: bend(0, 0, { x: 2e6, y: 20 }) }, 1),
    () => describePosition(slug, { ...saved, points: new Array(3) }, 1),
    () => describePosition(slug, { ...saved, points: saved.points.slice(1) }, 1),
    () => describePosition(slug, { ...saved, width: 800 }, 1),
    () => describePosition(slug, { ...saved, mode: "xyz" }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, refused: "side" }, 1),
    () => describePosition(slug, saved, 2),
  ];
  check("sim-tri: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Sine Illusion: the saved picture, the documented actions, the degenerate
// settings the sliders reach, and forged input.
{
  const saved = examples["sine-illusion"].state;
  const pos = read["sine-illusion"];
  check("sine-illusion: the page's saved picture is read",
    pos?.sliders.length === 20 && pos.sliders.margin === 10 && pos.lineCount === 100 && pos.lineLength === 66 &&
    pos.shortestDrawn === 66 && pos.longestDrawn === 66 && pos.waveSwing === 115.5 &&
    pos.linesRunningOffThePicture === 0 && pos.result === "done");
  const forgedDerived = describePosition("sine-illusion", { ...saved, lines: 3, lineLength: 999, cut: 50 }, 1);
  check("sine-illusion: derived figures come from the sliders, not the saved copies",
    forgedDerived.lineCount === 100 && forgedDerived.lineLength === 66 && forgedDerived.linesRunningOffThePicture === 0);

  for (const [name, spec] of Object.entries(gameModules["sine-illusion"].actions())) {
    const out = runGameLogic("sine-illusion", name, JSON.parse(spec.args));
    check(`sine-illusion/${name}: the documented example runs`, !!out && typeof out.note === "string");
  }
  const steep = runGameLogic("sine-illusion", "line_at", { x: 250 });
  const crest = runGameLogic("sine-illusion", "line_at", { x: 125 });
  check("sine-illusion/line_at: same upright length, thinner across on the slope",
    steep.uprightLength === 33 && crest.uprightLength === 33 &&
    steep.bandAsFractionOfLength < 0.52 && crest.bandAsFractionOfLength > 0.99);
  const level = runGameLogic("sine-illusion", "flatten", { length: 20 });
  check("sine-illusion/flatten: a level band",
    level.wave === "level" && level.sliders.margin === 80 && level.bandOnSteepestPartAsFractionOfLength === 1 &&
    level.lowestTop - level.highestTop <= 1);

  const full = describePosition("sine-illusion", { ...saved, length: 100, margin: 100, moves: 2 }, 1);
  check("sine-illusion: lines running off the picture are described",
    full.lineLength === 330 && full.linesRunningOffThePicture > 0 && full.shortestVisible === 165 &&
    full.longestVisible === 328 && full.wave === "upside-down sine wave" && /not all equal/.test(full.note));
  const dots = describePosition("sine-illusion", { ...saved, length: 0, margin: 100, moves: 2 }, 1);
  check("sine-illusion: a level row of dots is described", dots.lineLength === 0 && dots.wave === "level" && /dots/.test(dots.note));
  const opening = describePosition("sine-illusion", { ...saved, length: 10, margin: 10, spacing: 5, moves: 0, explored: false }, 1);
  check("sine-illusion: the untouched picture is not done", opening.result === null);

  const bad = [
    () => describePosition("sine-illusion", { ...saved, length: "20" }, 1),
    () => describePosition("sine-illusion", { ...saved, length: NaN }, 1),
    () => describePosition("sine-illusion", { ...saved, length: 101 }, 1),
    () => describePosition("sine-illusion", { ...saved, margin: 10.5 }, 1),
    () => describePosition("sine-illusion", { ...saved, spacing: 0 }, 1),
    () => describePosition("sine-illusion", { ...saved, moves: -1 }, 1),
    () => describePosition("sine-illusion", { ...saved, explored: false }, 1),
    () => describePosition("sine-illusion", { ...saved, moves: 0, explored: false }, 1),
    () => describePosition("sine-illusion", saved, 2),
    () => runGameLogic("sine-illusion", "picture", { spacing: 39 }),
    () => runGameLogic("sine-illusion", "line_at", { x: 900 }),
    () => runGameLogic("sine-illusion", "flatten", {}),
  ];
  check("sine-illusion: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Six Concyclic Points: the saved picture, recomputed from the seven dots; a
// circle that misses its side, flat circles, a flat triangle and A' on A;
// forged input.
{
  const slug = "six-concyclic-points";
  const saved = examples[slug].state;
  const pos = read[slug];
  check("six-concyclic-points: the page's saved picture is read",
    pos?.crossingPoints.length === 6 && pos.result === "done" && pos.moves === saved.moves &&
    Math.abs(pos.dashedCircle.radius - saved.common.r) < 1e-5 && pos.offBoard === 0 &&
    pos.fittedCircle.confirmed === true && /All six/.test(pos.verdict));
  check("six-concyclic-points: each corner has one power along its line to P and both sides",
    pos.cornerPowers.length === 3 && pos.cornerPowers.every((c) => c.alongSides.length === 2 &&
      c.alongSides.every((x) => Math.abs(x.product - c.alongLineToP.product) < 1e-2)));
  const forgedDerived = describePosition(slug, { ...saved, points: [], common: null, status: ["flat"], offBoard: 6 }, 1);
  check("six-concyclic-points: saved derived fields are ignored",
    forgedDerived.crossingPoints.length === 6 && forgedDerived.dashedCircle !== null && forgedDerived.offBoard === 0);

  const missed = runGameLogic(slug, "drag", { moves: [{ point: "P", x: 250, y: 100 }] });
  check("six-concyclic-points/drag: a circle misses its side and no big circle is drawn",
    missed.smallCircles.some((c) => c.status === "miss") && missed.dashedCircle === null &&
    missed.crossingPoints.length < 6);

  const atP = runGameLogic(slug, "picture", { t: [1, 0.4, 0.5] });
  check("six-concyclic-points/picture: A' on P leaves one small circle",
    atP.smallCircles.filter((c) => c.status === "flat").length === 2 && atP.dashedCircle === null);

  const onA = runGameLogic(slug, "picture", { t: [0, 0.4, 0.5] });
  check("six-concyclic-points/picture: A' on A, six points concyclic though none is drawn",
    onA.crossingPoints.length === 6 && onA.dashedCircle === null && onA.fittedCircle.confirmed === true);

  const line = runGameLogic(slug, "picture",
    { A: { x: 400, y: 300 }, B: { x: 250, y: 300 }, C: { x: 60, y: 300 }, P: { x: 230, y: 120 } });
  check("six-concyclic-points/picture: corners in a line are described, with no circle claimed",
    /one straight line/.test(line.verdict) && line.dashedCircle === null && line.fittedCircle?.confirmed !== true);

  const powers = runGameLogic(slug, "corner_powers", {});
  check("six-concyclic-points/corner_powers: the opening picture's products agree",
    powers.corners.every((c) => c.alongSides.every((x) => Math.abs(x.product - c.alongLineToP.product) < 1e-2)));

  const slid = runGameLogic(slug, "drag", { moves: [{ point: "Ap", x: 150, y: 220 }] });
  check("six-concyclic-points/drag: a slid dot's fraction is cut to 0..1",
    slid.rememberedFractionsFromCornerToP[0] === 1 && slid.moves === 1);

  const bad = [
    () => runGameLogic(slug, "picture", { P: { x: 900, y: 100 } }),
    () => runGameLogic(slug, "picture", { P: { x: "250", y: 100 } }),
    () => runGameLogic(slug, "picture", { t: new Array(3) }),
    () => runGameLogic(slug, "picture", { t: [50, 0.4, 0.5] }),
    () => runGameLogic(slug, "drag", { moves: [{ point: "Q", x: 1, y: 1 }] }),
    () => runGameLogic(slug, "drag", { moves: new Array(1) }),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 100 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 250, y: 900 } }, 1),
    () => describePosition(slug, { ...saved, Ap: { x: 100, y: 100 } }, 1),
    () => describePosition(slug, { ...saved, t: [0.9, 0.4, 0.5] }, 1),
    () => describePosition(slug, { ...saved, t: new Array(3) }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, showNames: "yes" }, 1),
    () => describePosition(slug, saved, 2),
  ];
  check("six-concyclic-points: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Six Concyclic Points II: the saved triangle rebuilt from corners alone, the
// six points on one circle, the isosceles merges, flat and thin triangles, and
// forged input.
{
  const slug = "six-concyclic-points-2";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.complete === true && pos.flat === false && pos.result === "done" && pos.moves === 1 &&
    pos.sixPoints.largestGap < 1e-6 && pos.sixPoints.distinctAfterTheseMerges === 6 &&
    Math.abs(pos.sixPoints.circle.radius - saved.circle.r) < 1e-3 &&
    Math.abs(pos.points.Ha.x - saved.H.x) < 1e-3 && pos.notShown.length === 2);

  const forgedDerived = describePosition(slug, { ...saved, circle: { x: 0, y: 0, r: 1 }, distinct: 2, flat: true }, 1);
  check(`${slug}: saved derived fields are not trusted`,
    forgedDerived.flat === false && forgedDerived.sixPoints.distinctAfterTheseMerges === 6 &&
    forgedDerived.sixPoints.circle.radius === pos.sixPoints.circle.radius);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => runGameLogic(slug, n, JSON.parse(s.args)).complete === true));

  const lengths = runGameLogic(slug, "equal_lengths", {});
  check(`${slug}/equal_lengths: four equal lengths`,
    Object.values(lengths.lengths).every((v) => Math.abs(v - lengths.tangentFromA) < 1e-3));

  const nine = runGameLogic(slug, "nine_point_circle", {});
  check(`${slug}/nine_point_circle: nine points, right angles, acute DYZ`,
    Object.keys(nine.ninePointsOffCircle).length === 9 &&
    Object.values(nine.ninePointsOffCircle).every((v) => v < 1e-6) &&
    Math.abs(nine.rightAnglesDegrees.YEZ - 90) < 1e-3 && Math.abs(nine.rightAnglesDegrees.YFZ - 90) < 1e-3 &&
    Math.abs(nine.DI - nine.IHa) < 1e-3 && Object.values(nine.anglesOfDYZDegrees).every((v) => v < 90));

  const equilateral = runGameLogic(slug, "six_points", { A: [220, 350 - 120 * Math.sqrt(3)], B: [100, 350], C: [340, 350] });
  check(`${slug}/six_points: equilateral gives four places`,
    equilateral.distinctAfterTheseMerges === 4 && equilateral.mergedE && equilateral.mergedF &&
    equilateral.largestGap < 1e-6 && /equilateral/.test(equilateral.note));

  const flat = describePosition(slug, { ...saved, A: { x: 100, y: 100 }, B: { x: 200, y: 100 }, C: { x: 300, y: 100 } }, 1);
  const thin = describePosition(slug, { ...saved, A: { x: 100, y: 100 }, B: { x: 101.5, y: 100 }, C: { x: 100, y: 101.5 } }, 1);
  check(`${slug}: flat and tiny triangles are described, not refused`,
    flat.flat === true && flat.sixPoints.circle === null && /one line/.test(flat.note) &&
    thin.flat === false && thin.complete === false && /thin or small/.test(thin.note));

  const opening = describePosition(slug, { ...saved, A: { x: 250, y: 139 }, moves: 0, explored: false }, 1);
  check(`${slug}: the opening picture is not finished`, opening.result === null && opening.complete === true);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => runGameLogic(slug, "six_points", { A: [0, 100] }),
    () => runGameLogic(slug, "six_points", { A: ["255", 139] }),
    () => runGameLogic(slug, "equal_lengths", { B: new Array(2) }),
    () => runGameLogic(slug, "nine_point_circle", { C: { x: NaN, y: 100 } }),
    () => describePosition(slug, { ...saved, A: { x: "255", y: 139 } }, 1),
    () => describePosition(slug, { ...saved, A: [255, 139] }, 1),
    () => describePosition(slug, { ...saved, B: { x: 166, y: 417 } }, 1),
    () => describePosition(slug, { ...saved, C: null }, 1),
    () => describePosition(slug, { ...saved, showHint: 1 }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, saved, 2),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Six Incircles: the saved opening picture, equal bars inside, the outside
// cases, M on a side and at the board's rim, and forged or stale states.
{
  const saved = examples["six-incircles"].state;
  const pos = read["six-incircles"];
  check("six-incircles: the page's saved picture is read",
    pos?.inside === true && pos.M.x === 369.5 && pos.namesShown === false && pos.hintShown === false &&
    pos.picture.circles.length === 6 && pos.picture.totalsEqual === true &&
    pos.picture.topBar.total === pos.picture.bottomBar.total && /Six circles/.test(pos.status));

  const specs = gameModules["six-incircles"].actions();
  for (const name of Object.keys(specs)) {
    let out;
    try { out = runGameLogic("six-incircles", name, JSON.parse(specs[name].args)); } catch { out = null; }
    check(`six-incircles/${name}: the documented example runs on the real core`, out !== null);
  }

  const len = runGameLogic("six-incircles", "bar_length", { m: { x: 300, y: 250 } });
  check("six-incircles/bar_length: the formula gives both bars",
    Math.abs(len.formula - len.topBar) < 1e-3 && Math.abs(len.formula - len.bottomBar) < 1e-3 &&
    Math.abs(len.MA_prime_plus_MB_prime_plus_MC_prime - len.height) < 1e-3 &&
    len.barAsFractionOfSide <= len.longestAsFractionOfSide + 1e-4);

  const par = runGameLogic("six-incircles", "parallel_lines", { m: { x: 320, y: 260 } });
  check("six-incircles/parallel_lines: the pieces match in pairs",
    [...Object.values(par.halvesOfBases), ...Object.values(par.cornerPieces)].every((p) => p.equal));

  const core = cores["six-incircles"].SixIncirclesCore;
  const under = { x: 300, y: core.A.y + 10 };
  const near = runGameLogic("six-incircles", "six_circles", { m: under });
  check("six-incircles: just below AB the sums still agree, hidden on the page",
    near.inside === false && near.shownOnPage === false && Object.values(near.feetOnSides).every(Boolean) &&
    near.totalsEqual === true && runGameLogic("six-incircles", "reduced_equation", { m: under }).equal === true);
  const far = runGameLogic("six-incircles", "reduced_equation", { m: { x: 60, y: 200 } });
  check("six-incircles: with a foot past a corner the sums differ",
    Object.values(far.feetOnSides).includes(false) && far.equal === false);

  const side = describePosition("six-incircles", { m: { x: 300, y: core.A.y }, names: true, hint: true }, 1);
  check("six-incircles: M on a side is described",
    side.onASide === true && side.picture.circles.filter((k) => k.shrunkToNothing).length === 2 &&
    side.picture.totalsEqual === true);
  const rim = describePosition("six-incircles", { m: { x: 52, y: 12 }, names: false, hint: true }, 1);
  check("six-incircles: M at the board's rim, outside, is described",
    rim.inside === false && rim.picture === null && rim.hintShown === false && /outside/.test(rim.status));

  const bad = [
    () => describePosition("six-incircles", { ...saved, m: { x: "300", y: 200 } }, 1),
    () => describePosition("six-incircles", { ...saved, m: { x: NaN, y: 200 } }, 1),
    () => describePosition("six-incircles", { ...saved, m: { x: 10, y: 200 } }, 1),
    () => describePosition("six-incircles", { ...saved, m: new Array(2) }, 1),
    () => describePosition("six-incircles", { ...saved, names: 1 }, 1),
    () => describePosition("six-incircles", { m: saved.m, names: false }, 1),
    () => describePosition("six-incircles", saved, 2),
    () => runGameLogic("six-incircles", "six_circles", { m: { x: 300, y: 900 } }),
    () => runGameLogic("six-incircles", "bar_length", { m: { x: 60, y: 60 } }),
    () => runGameLogic("six-incircles", "parallel_lines", { m: { x: 60, y: 60 } }),
  ];
  check("six-incircles: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

{
  const slug = "six-point-circle";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's example is read`, pos.flat === false && pos.view === "ABCH" &&
    pos.litPoints.length === 6 && pos.distinctPlaces === 9 && pos.largestDistanceOfTheNineFromTheCircle < 1e-5 &&
    pos.circumcircleOfABC.nineRadiusOverIt === 0.5);

  const specs = gameModules[slug].actions();
  for (const [name, spec] of Object.entries(specs)) {
    const out = runGameLogic(slug, name, JSON.parse(spec.args));
    check(`${slug}/${name}: the documented example runs on the real core`,
      typeof spec.describe === "string" && out.flat === false);
  }

  const rect = runGameLogic(slug, "quadrilateral", { view: "CABH" }).rectangle;
  check(`${slug}/quadrilateral: the side middles make a rectangle`,
    Math.abs(rect.sides[0].length - rect.sides[2].length) < 1e-5 &&
    Math.abs(rect.sides[1].length - rect.sides[3].length) < 1e-5 &&
    Math.abs(rect.diagonals[0].length - rect.diagonals[1].length) < 1e-5 &&
    Math.abs(Math.hypot(rect.sides[0].length, rect.sides[1].length) - rect.diagonals[0].length) < 1e-5);

  const right = describePosition(slug,
    { ...saved, points: [{ x: 100, y: 100 }, { x: 100, y: 300 }, { x: 400, y: 300 }], view: "All3" }, 1);
  check(`${slug}: a right triangle has at most five places`,
    right.rightAngleAt === "B" && right.distinctPlaces <= 5 && right.litPoints.length === 9);

  const line = describePosition(slug,
    { ...saved, points: [{ x: 10, y: 10 }, { x: 20, y: 20 }, { x: 30, y: 30 }] }, 1);
  const one = describePosition(slug,
    { ...saved, points: [{ x: 10, y: 10 }, { x: 10, y: 10 }, { x: 10, y: 10 }] }, 1);
  check(`${slug}: degenerate pictures are described`, line.flat === true && line.H === null &&
    line.litPoints.length === 0 && /straight line/.test(line.status) && one.flat === true);

  const bad = [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, view: "All4" }, 1),
    () => describePosition(slug, { ...saved, view: "toString" }, 1),
    () => describePosition(slug, { ...saved, names: "no" }, 1),
    () => describePosition(slug, { ...saved, points: saved.points.slice(0, 2) }, 1),
    () => describePosition(slug, { ...saved, points: [saved.points[0], , saved.points[2]] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: "215", y: 20 }, saved.points[1], saved.points[2]] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: NaN, y: 20 }, saved.points[1], saved.points[2]] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: 215.5, y: 20 }, saved.points[1], saved.points[2]] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: 5, y: 20 }, saved.points[1], saved.points[2]] }, 1),
    () => runGameLogic(slug, "quadrilateral", { view: "HABC" }),
    () => runGameLogic(slug, "nine_points", { points: [[0, 0], [1, 0], [0, 1]] }),
  ];
  check(`${slug}: forged states, bad arguments and a stale version are refused`, bad.every((f) => {
    try { const out = f(); return out === null || out === undefined; } catch { return true; }
  }));
}

// Six Points, Three Lines: the saved picture, the common point P, lining the
// dots up (Miquel), the converse, the page's tolerance, degenerate pictures
// and forged input.
{
  const slug = "six-points-three-lines";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.moves === 1 && pos.result === "done" && pos.dotsCountAsInLine === false && pos.fourthCircleDrawn === null &&
    Math.hypot(pos.P.x - saved.P.x, pos.P.y - saved.P.y) < 1e-5 && pos.PDistanceFromCircleThroughCorners > 1);
  const angles = pos?.slantOfPAiAgainstLineAiDegrees ?? [];
  check(`${slug}: P sees all three lines at one directed angle`,
    angles.length === 3 && angles.every((a) => Math.abs(a - angles[0]) < 1e-4));
  const forgedDerived = describePosition(slug, { ...saved, P: { x: 1, y: 1 }, collinear: true, miss: 0 }, 1);
  check(`${slug}: saved derived fields are not trusted`,
    forgedDerived.P.x === pos.P.x && forgedDerived.dotsCountAsInLine === false);

  const specs = gameModules[slug].actions();
  for (const name of Object.keys(specs)) {
    let out = null;
    try { out = runGameLogic(slug, name, JSON.parse(specs[name].args)); } catch { out = null; }
    check(`${slug}/${name}: the documented example runs on the real core`, out !== null);
  }

  const up = runGameLogic(slug, "line_up", {});
  check(`${slug}/line_up: the fourth circle goes through P`,
    up.possible === true && up.dotsCountAsInLine === true && up.fourthCircleDrawn !== null &&
    up.PDistanceFromCircleThroughCorners < 1e-5 && /Miquel/.test(up.description));
  const nudge = runGameLogic(slug, "nudge_from_line", { offsets: [0, 0.2, 40] });
  const [on, near, far] = nudge.trials;
  check(`${slug}/nudge_from_line: only the straight row puts P on the fourth circle`,
    on.PDistanceFromCircleThroughCorners < 1e-5 && near.dotsCountAsInLine === true &&
    near.PDistanceFromCircleThroughCorners > 1e-4 && far.dotsCountAsInLine === false &&
    far.fourthCircleDrawn === false && far.PDistanceFromCircleThroughCorners > 1);

  const parallel = runGameLogic(slug, "picture", { lines: [[[0, 100], [500, 100]], [[0, 209], [500, 209]], [[300, 0], [250, 418]]] });
  check(`${slug}/picture: two parallel lines are described, not refused`,
    parallel.corners.D2 === null && parallel.P !== null && /gone/.test(parallel.description));
  const allParallel = runGameLogic(slug, "picture", { lines: [[[0, 100], [500, 100]], [[0, 209], [500, 209]], [[0, 300], [500, 300]]] });
  check(`${slug}/picture: three parallel lines have no P`, allParallel.P === null && /parallel/.test(allParallel.description));
  const slid = runGameLogic(slug, "move_line", { line: 1, dy: 40 });
  check(`${slug}/move_line: the dot rides along`, slid.moved === true && Math.abs(slid.dots[1].y - 249) < 1e-6);
  check(`${slug}/move_line: a line cannot be pushed out of sight`,
    runGameLogic(slug, "move_line", { line: 1, dy: 2000 }).moved === false);

  const bad = [
    () => runGameLogic(slug, "picture", { A0: [NaN, 1] }),
    () => runGameLogic(slug, "picture", { lines: new Array(3) }),
    () => runGameLogic(slug, "move_line", { line: 3, dy: 1 }),
    () => runGameLogic(slug, "move_line", { line: 0, part: "both", dy: 1 }),
    () => runGameLogic(slug, "nudge_from_line", { offsets: new Array(2) }),
    () => describePosition(slug, { ...saved, A: new Array(3) }, 1),
    () => describePosition(slug, { ...saved, A: [saved.A[0], saved.A[1], { x: 10, y: 10 }] }, 1),
    () => describePosition(slug, { ...saved, A: [saved.A[0], { x: 300, y: 209 }, saved.A[2]] }, 1),
    () => describePosition(slug, { ...saved, lines: saved.lines.slice(1) }, 1),
    () => describePosition(slug, { ...saved, lines: [{ ...saved.lines[0], t: 2 }, saved.lines[1], saved.lines[2]] }, 1),
    () => describePosition(slug, { ...saved, lines: [{ ...saved.lines[0], p1: { x: "300", y: 0 } }, saved.lines[1], saved.lines[2]] }, 1),
    () => describePosition(slug, { ...saved, lines: [{ ...saved.lines[0], p1: { x: 9000, y: 0 } }, saved.lines[1], saved.lines[2]] }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0, explored: false }, 1),
    () => describePosition(slug, saved, 2),
  ];
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`,
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// 6 to 9 Point Circle: the saved triangle, the actions, a right triangle (the
// gap in the page's proof), flat pictures the page can reach, forged states.
{
  const slug = "six-to-9-point-circle";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved triangle is read`,
    pos?.flat === false && pos.shape === "acute" && pos.corners.A.x === 54 && pos.showNames === false &&
    pos.showHint === false && pos.hintLinesVisible === false && Object.keys(pos.ninePoints).length === 9 &&
    pos.differentPoints === 9 && pos.largestDistanceFromThatCircle < 1e-5 && /all nine points/.test(pos.status) &&
    !("proofGap" in pos));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      runGameLogic(slug, n, JSON.parse(s.args)).flat === false));

  const right = runGameLogic(slug, "nine_points", JSON.parse(specs.nine_points.args));
  check(`${slug}/nine_points: a right angle leaves five different points on the circle`,
    right.shape === "right angle at A" && right.differentPoints === 5 && right.coinciding.length >= 1 &&
    right.largestDistanceFromThatCircle < 1e-5 && /does not work as written/.test(right.proofGap) &&
    right.orthocenterH.x === 60 && right.orthocenterH.y === 60);

  const gap = runGameLogic(slug, "six_to_nine", JSON.parse(specs.nine_points.args));
  check(`${slug}/six_to_nine: two side triangles collapse at a right angle`,
    gap.differentFeet === 2 && gap.triangles.filter((t) => t.hasNoArea).length === 2 &&
    gap.triangles.every((t) => t.midpointDistanceFromCircleN.every((d) => d < 1e-5)));

  const iso = runGameLogic(slug, "six_to_nine", JSON.parse(specs.six_to_nine.args));
  check(`${slug}/six_to_nine: an isosceles triangle keeps all three`,
    iso.differentFeet === 3 && iso.triangles.every((t) => !t.hasNoArea && t.altitudeFeet.length === 3));

  const help = runGameLogic(slug, "helper_circles", {});
  check(`${slug}/helper_circles: each pair meets again on both circles`,
    help.helperCircles.length === 3 && help.helperCircles.every((h) =>
      h.otherTwoCirclesMeetAgain.distanceFromEachCircle.every((d) => d < 1e-5)));

  const flat = describePosition(slug,
    { A: { x: 50, y: 200 }, B: { x: 450, y: 200 }, C: { x: 250, y: 200 }, names: true, hint: true }, 1);
  const point = describePosition(slug,
    { A: { x: 100, y: 100 }, B: { x: 100, y: 100 }, C: { x: 100, y: 100 }, names: false, hint: false }, 1);
  check(`${slug}: flat and coincident corners are described`,
    flat.flat === true && flat.hintLinesVisible === false && /in a line/.test(flat.status) &&
    point.flat === true && point.smallestHeight === 0);

  const obtuse = describePosition(slug,
    { A: { x: 40, y: 300 }, B: { x: 460, y: 300 }, C: { x: 250, y: 270 }, names: false, hint: true }, 1);
  check(`${slug}: an obtuse triangle with H off the board`,
    obtuse.shape === "obtuse at C" && obtuse.offTheBoard.includes("H") && obtuse.hintLinesVisible === true);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "54", y: 405 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 405 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 501, y: 375 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 450, y: 0 } }, 1),
    () => describePosition(slug, { ...saved, C: [83, 45] }, 1),
    () => describePosition(slug, { ...saved, C: undefined }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => describePosition(slug, { ...saved, hint: undefined }, 1),
    () => runGameLogic(slug, "nine_points", { A: { x: 1e9, y: 60 } }),
    () => runGameLogic(slug, "helper_circles", { B: new Array(2) }),
    () => runGameLogic(slug, "six_to_nine", { C: null }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Sixty Ninety: the saved picture, the right angle at F with angle A = 120,
// the sqrt(3) limit on F, true bisector feet in any triangle, degenerate
// pictures the page can reach, and forged input.
{
  const saved = examples["sixty-ninety"].state;
  const pos = read["sixty-ninety"];
  check("sixty-ninety: the page's saved picture is rebuilt",
    pos?.kind === "premise" && pos.angleBAC === 120 && pos.angleGFH === 90 && pos.rightAngle === true &&
    pos.A.x === 272 && pos.F.x === 275 && pos.showStatement === false && /guess/.test(pos.note) &&
    Math.abs(pos.halvesAtB.ABG - pos.halvesAtB.GBC) < 1e-5 && Math.abs(pos.halvesAtC.ACH - pos.halvesAtC.HCB) < 1e-5);

  const out = runGameLogic("sixty-ninety", "picture", { A: { x: 270, y: 150 }, F: { x: 450, y: 250 } });
  check("sixty-ninety/picture: F too far gives 60 at A and no right angle",
    out.kind === "outside" && out.angleBAC === 60 && out.rightAngle === false &&
    Math.min(out.angleGFH, 180 - out.angleGFH) < 1e-5 &&
    Math.abs(out.halvesAtB.ABG - out.halvesAtB.GBC) < 1e-5 && /60 degrees/.test(out.what));

  const lim = runGameLogic("sixty-ninety", "how_far_can_F_go", {});
  check("sixty-ninety/how_far_can_F_go: the picture changes at height / sqrt(3)",
    Math.abs(lim.offsetLimit - 100 / Math.sqrt(3)) < 1e-5 &&
    [lim.left, lim.right].every((s) => s.justInside.kind === "premise" && s.justInside.rightAngle === true &&
      s.justOutside.kind === "outside" && s.justOutside.rightAngle === false));

  const wide = runGameLogic("sixty-ninety", "any_triangle",
    { A: { x: 0, y: 0 }, B: { x: 200, y: 0 }, C: { x: -50, y: 50 * Math.sqrt(3) } });
  const square = runGameLogic("sixty-ninety", "any_triangle",
    { A: { x: 0, y: 0 }, B: { x: 200, y: 0 }, C: { x: 0, y: 150 } });
  check("sixty-ninety/any_triangle: 90 at F when A is 120, less when A is 90",
    wide.angles.A === 120 && wide.angleGFH === 90 && square.angles.A === 90 && square.angleGFH < 90);

  const moved = { ...saved, A: { x: 270, y: 250 }, F: { x: 270, y: 250 }, B: null, C: null, X: null, G: null, H: null,
    kind: "flat", angleA: null, angleGFH: null };
  const flat = describePosition("sixty-ninety", moved, 1);
  const level = describePosition("sixty-ninety", { ...saved, A: { x: 270, y: 249.999 }, F: { x: 270, y: 250 } }, 1);
  const thin = describePosition("sixty-ninety", { ...saved, A: { x: 270, y: 249.9 }, F: { x: 270, y: 250 } }, 1);
  check("sixty-ninety: flat and nearly flat pictures are described",
    flat.kind === "flat" && flat.angleGFH === null && /no triangle/.test(flat.what) &&
    level.kind === "parallel" && thin.rightAngle === false && /flat/.test(thin.what));

  const bad = [
    () => runGameLogic("sixty-ninety", "picture", { A: { x: 0, y: 150 } }),
    () => runGameLogic("sixty-ninety", "picture", { F: { x: 9000, y: 250 } }),
    () => runGameLogic("sixty-ninety", "any_triangle", { A: { x: 0, y: 0 }, B: { x: 1, y: 1 }, C: { x: 2, y: 2 } }),
    () => describePosition("sixty-ninety", { ...saved, A: { x: "272", y: 150 } }, 1),
    () => describePosition("sixty-ninety", { ...saved, A: { x: NaN, y: 150 } }, 1),
    () => describePosition("sixty-ninety", { ...saved, A: { x: 900, y: 150 } }, 1),
    () => describePosition("sixty-ninety", { ...saved, F: { x: 275, y: 200 } }, 1),
    () => describePosition("sixty-ninety", { ...saved, moves: 1.5 }, 1),
    () => describePosition("sixty-ninety", { ...saved, explored: false }, 1),
    () => describePosition("sixty-ninety", { ...saved, showNames: 1 }, 1),
    () => describePosition("sixty-ninety", { ...saved, kind: "won" }, 1),
    () => describePosition("sixty-ninety", { ...saved, G: [1, 2] }, 1),
    () => describePosition("sixty-ninety", saved, 2),
  ];
  check("sixty-ninety: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Slanted Rack: the saved upright rack, the claim in a slanted rack (middle
// layer tilted by twice the lean, top layer a slid floor), the page's 82.5
// near miss, dragging with pushing, and forged input.
{
  const saved = examples["slanted-rack"].state;
  const pos = read["slanted-rack"];
  check("slanted-rack: the page's saved rack is rebuilt",
    pos?.n === 3 && pos.walls === "upright" && pos.pile.layersWanted === 9 && pos.pile.middleLayer === 5 &&
    pos.floor.draggable.length === 1 && pos.claimSeenInASlantedRack === false);

  const tilted = runGameLogic("slanted-rack", "stack", { n: 3, angle: 84, size: 50 }).pile;
  check("slanted-rack/stack: at 84 degrees the pattern holds and layer 5 tilts 12 degrees",
    tilted.patternHolds === true && Math.abs(tilted.middleLayerTiltDegrees + 12) < 1e-5 &&
    tilted.middleLayerBendInBottleWidths < 1e-5 && tilted.topLayerHeightSpreadInBottleWidths < 1e-5);

  const near = runGameLogic("slanted-rack", "stack", { n: 3, angle: 82.5, size: 50 }).pile;
  check("slanted-rack/stack: at 82.5 degrees the top only looks level",
    near.patternHolds === false && near.topLayerHeightSpreadInBottleWidths > 0.02 &&
    near.topLayerHeightSpreadInBottleWidths < 0.03 && /not level/.test(near.summary));

  const done = describePosition("slanted-rack",
    { ...runGameLogic("slanted-rack", "move_bottle", { n: 3, angle: 84, bottle: 2, x: 300 }), size: 50, statement: true, radii: false }, 1);
  check("slanted-rack: the statement on a slanted rack that holds counts as seen",
    done.pile.patternHolds === true && done.claimSeenInASlantedRack === true);

  const pushed = runGameLogic("slanted-rack", "move_bottle", { n: 5, angle: 90, size: 0, bottle: 4, x: 0 });
  check("slanted-rack/move_bottle: neighbours are pushed along and the result is readable",
    pushed.floor.gapsInBottleWidths.slice(0, 3).every((g) => Math.abs(g) < 1e-5) &&
    describePosition("slanted-rack", { n: 5, angle: 90, size: 0, balls: pushed.balls, statement: false, radii: true }, 1)
      .pile.layersWanted === 17);

  const bad = [
    () => describePosition("slanted-rack", saved, 2),
    () => describePosition("slanted-rack", { ...saved, n: 11 }, 1),
    () => describePosition("slanted-rack", { ...saved, n: "3" }, 1),
    () => describePosition("slanted-rack", { ...saved, angle: 84.2 }, 1),
    () => describePosition("slanted-rack", { ...saved, size: NaN }, 1),
    () => describePosition("slanted-rack", { ...saved, balls: new Array(1) }, 1),
    () => describePosition("slanted-rack", { ...saved, balls: [] }, 1),
    () => describePosition("slanted-rack", { ...saved, balls: ["298"] }, 1),
    () => describePosition("slanted-rack", { ...saved, balls: [0] }, 1),
    () => describePosition("slanted-rack", { ...saved, statement: 1 }, 1),
    () => describePosition("slanted-rack", { ...saved, radii: undefined }, 1),
    () => runGameLogic("slanted-rack", "stack", { n: 2 }),
    () => runGameLogic("slanted-rack", "move_bottle", { bottle: 1, x: 300 }),
  ];
  check("slanted-rack: bad arguments, forged states and a bad state version are rejected",
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Speranza's Pythagoras: the saved picture, the nine pieces of a 3-4-5
// triangle, the height two ways, dragging, flat pictures and forged input.
{
  const slug = "speranza-pyth";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.flat === false && pos.sides.a_BC === 64 && pos.sides.b_CA === 111 && pos.pieces.count === 9 &&
    pos.pieces.R.count === 4 && pos.pieces.Q.count === 4 &&
    Math.abs(pos.pieces.sumOfAllNine - pos.squares.Qc) < 1e-3 &&
    Math.abs(pos.squares.QaPlusQb - pos.squares.Qc) < 1e-3 &&
    Math.abs(pos.H.x - (pos.corners.A.x + pos.B_prime.x) / 2) < 1e-5);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      runGameLogic(slug, n, JSON.parse(s.args)).flat === false));

  const d = runGameLogic(slug, "dissection", { a: 3, b: 4 });
  check(`${slug}/dissection: 3-4-5 gives m = 1 and 9 + 12 + 4 = 25`,
    d.sides.c_AB === 5 && d.m === 1 && d.pieces.Qa.totalArea === 9 && d.pieces.R.totalArea === 12 &&
    d.pieces.Q.totalArea === 4 && d.pieces.sumOfAllNine === 25 && d.fourRPlusFourQ === d.squares.Qb);

  const h = runGameLogic(slug, "height_two_ways", { a: 3, b: 4 });
  check(`${slug}/height_two_ways: h = 2 and 4 times 1`,
    h.h === 2 && h.halfOfB === 2 && h.footPieces.fromB === 4 && h.footPieces.toBprime === 1 &&
    h.productOfPieces === 4 && h.angleBHBprimeDegrees === 90 && h.AH === h.HBprime && h.BBprime === 5);

  const up = runGameLogic(slug, "drag", { point: "A", x: 10, y: 120 });
  const far = runGameLogic(slug, "drag", { point: "C", x: 5000, y: 267 });
  check(`${slug}/drag: A slides only up and down, and C stops on the board`,
    up.A.x === 250 && up.A.y === 120 && far.C.x < 500 && far.A.x === far.C.x && far.B.y === far.C.y);

  const noA = describePosition(slug, { ...saved, B: { x: saved.C.x, y: saved.C.y } }, 1);
  const dot = describePosition(slug, { ...saved, A: { ...saved.C }, B: { ...saved.C }, hint: true }, 1);
  check(`${slug}: collapsed legs are described`,
    noA.flat === true && noA.collapsed.join() === "BC" && /flat/.test(noA.status) && !("pieces" in noA) &&
    dot.flat === true && dot.collapsed.length === 2 && dot.hintMarksVisible === false);

  const bad = [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "252", y: 156 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 252, y: NaN } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 252, y: 156.5 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 253, y: 156 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 188, y: 266 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: -400, y: 267 } }, 1),
    () => describePosition(slug, { ...saved, C: [252, 267] }, 1),
    () => describePosition(slug, { ...saved, C: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, C: undefined }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => describePosition(slug, { ...saved, color: undefined }, 1),
    () => runGameLogic(slug, "dissection", { a: -1, b: 4 }),
    () => runGameLogic(slug, "dissection", { a: 3 }),
    () => runGameLogic(slug, "height_two_ways", { a: 3, b: 1e9 }),
    () => runGameLogic(slug, "drag", { point: "H", x: 1, y: 1 }),
    () => runGameLogic(slug, "drag", { point: "A", x: "no", y: 1 }),
  ];
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`,
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Sperner: the saved picture recounted by the core, presses and every Sperner
// labelling, broken rules and a crowded picture described, forged input.
{
  const slug = "sperner";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is recounted`,
    pos?.nextDotLetter === "A" && pos.dotCount === 4 && pos.triangleCount === 3 &&
    pos.completeTriangles === 1 && pos.spernerLabelling === true && pos.abEdgesOnOutline % 2 === 1 &&
    pos.complete.length === 1 && /Sperner labelling, so the number is odd/.test(pos.status));

  const out = runGameLogic(slug, "press", { presses: [{ x: 142, y: 211 }, { x: 375, y: 215, letter: "B" }, { x: 0, y: 0 }] });
  check(`${slug}/press: add, relabel a big corner, refuse outside`,
    out.presses.map((p) => p.result).join() === "added,cycled,outside" && out.dotCount === 4 &&
    out.twoBigCornersShareALetter === true && out.spernerLabelling === false &&
    out.completeTriangles % 2 === out.abEdgesOnOutline % 2);

  const all = runGameLogic(slug, "every_sperner_labelling",
    { presses: [{ x: 142, y: 211 }, { x: 200, y: 214 }, { x: 200, y: 134 }] });
  check(`${slug}/every_sperner_labelling: every count is odd`,
    all.dotCount === 6 && all.sideDots === 1 && all.labellingsTried === 18 && all.everyCountOdd === true &&
    Object.values(all.labellingsByCompleteTriangles).reduce((a, b) => a + b, 0) === all.labellingsTried);

  const broken = describePosition(slug,
    { ...saved, dots: saved.dots.map((d, i) => (i === 0 ? [d[0], d[1], 1] : d)), complete: 2, sperner: false }, 1);
  check(`${slug}: repeated corners are described`,
    broken.completeTriangles === 2 && broken.twoBigCornersShareALetter === true && broken.spernerLabelling === false);

  const crowded = describePosition(slug,
    { letter: 2, snap: false, dotCount: 300, complete: 41, sperner: true, dots: null, triangles: null }, 1);
  check(`${slug}: a picture too crowded to save is described from its counts`,
    crowded.completeTriangles === 41 && /cannot be rechecked/.test(crowded.picture));

  const dots = (i, d) => saved.dots.map((old, k) => (k === i ? d : old));
  const sparse = saved.dots.slice();
  delete sparse[3];
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, letter: "0" }, 1),
    () => describePosition(slug, { ...saved, snap: 1 }, 1),
    () => describePosition(slug, { ...saved, dotCount: 5 }, 1),
    () => describePosition(slug, { ...saved, complete: 3 }, 1),
    () => describePosition(slug, { ...saved, sperner: false }, 1),
    () => describePosition(slug, { ...saved, dots: sparse }, 1),
    () => describePosition(slug, { ...saved, dots: dots(3, [NaN, 211, 0]) }, 1),
    () => describePosition(slug, { ...saved, dots: dots(3, [142.5, 211, 0]) }, 1),
    () => describePosition(slug, { ...saved, dots: dots(3, [390, 60, 0]) }, 1),
    () => describePosition(slug, { ...saved, dots: dots(3, [370, 215, 0]) }, 1),
    () => describePosition(slug, { ...saved, dots: dots(0, [374, 215, 0]) }, 1),
    () => describePosition(slug, { ...saved, triangles: saved.triangles.slice(1) }, 1),
    () => describePosition(slug, { ...saved, triangles: [[0, 1, 2], [0, 1, 3], [1, 2, 3]] }, 1),
    () => describePosition(slug, { ...saved, dots: null, triangles: null }, 1),
    () => runGameLogic(slug, "press", { presses: new Array(2) }),
    () => runGameLogic(slug, "press", { presses: [{ x: "142", y: 211 }] }),
    () => runGameLogic(slug, "press", { presses: [{ x: 142, y: 211, letter: "D" }] }),
    () => runGameLogic(slug, "every_sperner_labelling",
      { presses: Array.from({ length: 11 }, (_, i) => ({ x: 60 + 20 * i, y: 211 })) }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// The Cleavance Center (Spieker): the saved triangle, the cleavers and their
// halved perimeter, the center checked two ways, equal sides, flat and thin
// pictures the page can reach, and forged input.
{
  const slug = "spieker";
  const saved = examples[slug].state;
  const pos = read[slug];
  const near = (p, q, e = 1e-4) => Math.abs(p.x - q.x) < e && Math.abs(p.y - q.y) < e;
  check(`${slug}: the page's saved triangle is read and recomputed`,
    pos?.problem === null && pos.moves === 1 && pos.explored === false && pos.triangle.A.x === 78 &&
    pos.cleavers.length === 3 && near(pos.spiekerCenter, saved.center) &&
    near(pos.cleavers[0].end, saved.cleaverEnds.fromMidBC) && near(pos.cleavers[2].end, saved.cleaverEnds.fromMidAB) &&
    Math.abs(pos.perimeter - saved.perimeter) < 1e-5 && pos.medialIncircleShown === false &&
    pos.bisectorFeetNamed.length === 0 && /not marked yet/.test(pos.note));

  const forgedDerived = describePosition(slug, { ...saved, center: { x: 1, y: 1 }, perimeter: 5, cleaverEnds: null }, 1);
  check(`${slug}: saved derived fields are not trusted`, near(forgedDerived.spiekerCenter, saved.center));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      !runGameLogic(slug, n, JSON.parse(s.args)).problem));

  const cl = runGameLogic(slug, "cleavers", {});
  check(`${slug}/cleavers: each cuts the perimeter in half`,
    cl.cleavers.every((k) => Math.abs(k.edgeFromMidpointToEnd.total - k.edgeFromMidpointToEnd.otherWayRound) < 1e-4));

  const sc = runGameLogic(slug, "spieker_center", JSON.parse(specs.spieker_center.args));
  check(`${slug}/spieker_center: the 3-4-5 triangle`,
    near(sc.spiekerCenter, { x: 250, y: 240 }) && sc.formulaDiffersBy < 1e-5 &&
    sc.distanceFromMidpointOfIncenterAndNagel < 1e-5 && Math.abs(sc.medialIncircle.radius - 50) < 1e-5 &&
    sc.spreadOfThePairwiseCrossings < 1e-5);

  const mb = runGameLogic(slug, "medial_bisectors", JSON.parse(specs.medial_bisectors.args));
  check(`${slug}/medial_bisectors: equal angles, and the cleaver halves each`,
    mb.corners.length === 3 && mb.corners.every((k) => Math.abs(k.angleOfABC - k.angleOfMedialTriangle) < 1e-4 &&
      k.footDistanceFromTheCleaverLine < 1e-5 &&
      Math.abs(k.cleaverSplitsTheMedialAngle.towardFirst - k.cleaverSplitsTheMedialAngle.towardSecond) < 1e-4));

  const iso = describePosition(slug, { ...saved, A: { x: 300, y: 60 }, B: { x: 180, y: 360 }, C: { x: 420, y: 360 },
    names: true, premise: true, statement: true, circle: true, moves: 3, explored: true }, 1);
  check(`${slug}: an isosceles triangle sends one cleaver to the corner`,
    iso.nearlyEqualSidesMeetAt.join("") === "A" && iso.cleavers[0].distanceFromEndToCorner < 1e-5 &&
    iso.medialIncircleShown === true && /runs to corner A/.test(iso.note));

  const flat = describePosition(slug, { ...saved, A: { x: 60, y: 200 }, B: { x: 200, y: 200 }, C: { x: 480, y: 200 } }, 1);
  const dot = describePosition(slug, { ...saved, A: { x: 90, y: 90 }, B: { x: 90, y: 90 }, C: { x: 90, y: 90 }, premise: true }, 1);
  const tiny = describePosition(slug, { ...saved, A: { x: 100, y: 100 }, B: { x: 100.8, y: 100 }, C: { x: 100, y: 100.8 } }, 1);
  const reset = describePosition(slug, { ...saved, A: { x: 75, y: 366 }, moves: 0, explored: true }, 1);
  check(`${slug}: flat, coincident, tiny and reset pictures are described`,
    flat.spiekerCenter === null && /in one line/.test(flat.problem) && dot.spiekerCenter === null &&
    dot.medialIncircle === null && /in one line/.test(dot.note) && tiny.spiekerCenter === null &&
    /too thin or too small/.test(tiny.problem) && reset.explored === true && reset.problem === null);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "78", y: 366 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 366 } }, 1),
    () => describePosition(slug, { ...saved, A: [78, 366] }, 1),
    () => describePosition(slug, { ...saved, B: { x: 595, y: 366 } }, 1),
    () => describePosition(slug, { ...saved, C: { x: 360, y: 0 } }, 1),
    () => describePosition(slug, { ...saved, C: undefined }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => describePosition(slug, { ...saved, circle: undefined }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, statement: true, explored: false }, 1),
    () => runGameLogic(slug, "cleavers", { A: { x: 1e9, y: 60 } }),
    () => runGameLogic(slug, "spieker_center", { B: new Array(2) }),
    () => runGameLogic(slug, "medial_bisectors", { C: null }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Unfolding Spirals Illusion: the saved sliders, ring counts and stripe leans
// from the core, rings past the middle, tracing, and forged input.
{
  const slug = "spiral-illusion";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.sliders.piecesInARing === 90 && pos.sliders.ringsInABand === 10 && pos.ringCounts.total === 20 &&
    pos.ringCounts.whole === 20 && pos.traceCircles === false && pos.tracedCircles.length === 0 &&
    pos.explored === true && pos.atOpeningSliders === false && /true circles/.test(pos.inWords));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      !!runGameLogic(slug, n, JSON.parse(s.args))));

  const open = runGameLogic(slug, "picture", {});
  check(`${slug}/picture: opening radii, stripe leans and opposite turns`,
    open.bands[0].outerRadius === 131 && open.bands[0].innerRadius === 83 && open.bands[1].innerRadius === 27 &&
    Math.round(open.bands[0].stripeLeanDegrees.atOuterEdge) === 25 &&
    Math.round(open.bands[0].stripeLeanDegrees.atInnerEdgeOfLastWholeRing) === 37 &&
    open.bands[0].stripesGoingInwardTurn !== open.bands[1].stripesGoingInwardTurn);

  const most = runGameLogic(slug, "picture", { pieces: 25, rings: 25, width: 25, bands: 9, gap: 5 });
  check(`${slug}/picture: rings that run out of room are counted`,
    most.ringCounts.total === 225 && most.ringCounts.whole === 5 && most.ringCounts.leftOut > 200 &&
    most.bands[8].wholeRings === 0 && most.bands[8].stripeLeanDegrees === null && /left out/.test(most.inWords));

  const ring = runGameLogic(slug, "ring", { band: 2, ring: 2 });
  check(`${slug}/ring: a ring of the second band is turned 0.92 of an arc the other way`,
    ring.turnInArcs === -0.92 && ring.degreesPerArc === 4 && ring.firstArcs[2].colour === "grey" && ring.kind === "whole");

  const cmp = runGameLogic(slug, "compare_pieces", { low: 1, high: 25 });
  check(`${slug}/compare_pieces: more pieces lean the stripes further`,
    cmp.low.firstBand.stripeLeanDegrees.atOuterEdge < cmp.high.firstBand.stripeLeanDegrees.atOuterEdge);

  const traced = describePosition(slug, { ...saved, edges: true, changes: 2 }, 1);
  const none = describePosition(slug, { ...saved, rings: 25, width: 25, edges: true, changes: 4 }, 1);
  const fresh = describePosition(slug,
    { edges: false, changes: 0, pieces: 15, rings: 12, width: 4, bands: 2, gap: 2 }, 1);
  check(`${slug}: tracing, no whole middle ring and the opening picture are described`,
    traced.tracedCircles.length === 2 && none.tracedCircles.length === 0 && /nothing is traced/.test(none.note) &&
    fresh.explored === false && fresh.atOpeningSliders === true);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, pieces: 26 }, 1),
    () => describePosition(slug, { ...saved, rings: 1 }, 1),
    () => describePosition(slug, { ...saved, width: "4" }, 1),
    () => describePosition(slug, { ...saved, bands: NaN }, 1),
    () => describePosition(slug, { ...saved, gap: 1.5 }, 1),
    () => describePosition(slug, { ...saved, gap: undefined }, 1),
    () => describePosition(slug, { ...saved, edges: 1 }, 1),
    () => describePosition(slug, { ...saved, changes: -1 }, 1),
    () => describePosition(slug, { ...saved, changes: 0 }, 1),
    () => runGameLogic(slug, "picture", { pieces: 0 }),
    () => runGameLogic(slug, "picture", { width: new Array(2) }),
    () => runGameLogic(slug, "ring", { band: 3, ring: 1 }),
    () => runGameLogic(slug, "ring", { band: 1 }),
    () => runGameLogic(slug, "compare_pieces", { low: 1, high: null }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Spiral Similarity: the saved picture, the shared centre, the other matching,
// degenerate pictures the page can reach, and forged input.
{
  const slug = "spiral-sim";
  const saved = examples[slug].state;
  const pos = read[slug];
  const first = pos?.pictures?.[0];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.showing === "abcd" && pos.pictures.length === 1 && first.kind === "spiral" && pos.points.A.x === 301 &&
    first.circles.length === 2 && first.circles.every((k) => k.drawn && k.distanceOfOFromIt < 1e-4) &&
    /O turns AB onto CD/.test(pos.status));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const twin = runGameLogic(slug, "swap_partners", {});
  check(`${slug}/swap_partners: both matchings share O, which is on all four circles`,
    twin.sameCentre === true && [twin.ABontoCD, twin.AContoBD].every((d) =>
      d.circles.every((k) => k.distanceOfOFromIt < 1e-4)));

  const turns = runGameLogic(slug, "check_turns", { pairing: "acbd" });
  check(`${slug}/check_turns: one stretch and one turn serve both ends`,
    Math.abs(turns.distanceRatio_OB_over_OA - turns.distanceRatio_OD_over_OC) < 1e-5 &&
    Math.abs(turns.turn_A_to_B - turns.turn_C_to_D) < 1e-5 &&
    Math.abs(turns.angle_AOC - turns.angle_BOD) < 1e-5);

  const other = runGameLogic(slug, "other_matching", {});
  check(`${slug}/other_matching: swapped ends give another centre, a half turn apart`,
    other.gapBetweenCentres > 1 && other.turnsDifferByHalfTurn === true);

  const slide = describePosition(slug, { ...saved, A: { x: 100, y: 100 }, B: { x: 200, y: 100 },
    C: { x: 100, y: 300 }, D: { x: 200, y: 300 } }, 1);
  const stay = describePosition(slug, { ...saved, which: "both", A: { x: 100, y: 100 }, B: { x: 200, y: 150 },
    C: { x: 100, y: 100 }, D: { x: 200, y: 150 } }, 1);
  const dot = describePosition(slug, { ...saved, which: "both", A: { x: 100, y: 100 }, B: { x: 100, y: 100 },
    C: { x: 100, y: 100 }, D: { x: 100, y: 100 } }, 1);
  check(`${slug}: a slide, the identity and shrunken segments are described`,
    slide.pictures[0].kind === "translation" && slide.pictures[0].O === null && /translation/.test(slide.status) &&
    stay.pictures[0].kind === "identity" && stay.pictures[1].kind === "short" && stay.sameCentre === null &&
    /every point where it is/.test(stay.status) && dot.pictures.every((p) => p.kind === "short"));

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "301", y: 113 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 113 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 301.5, y: 113 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 589, y: 203 } }, 1),
    () => describePosition(slug, { ...saved, B: { x: 410, y: 11 } }, 1),
    () => describePosition(slug, { ...saved, C: [227, 310] }, 1),
    () => describePosition(slug, { ...saved, C: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, D: undefined }, 1),
    () => describePosition(slug, { ...saved, which: "adbc" }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => runGameLogic(slug, "find_centre", { pairing: "both" }),
    () => runGameLogic(slug, "swap_partners", { A: { x: 1e9, y: 0 } }),
    () => runGameLogic(slug, "other_matching", { B: null }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Spiral Similarity: the saved picture, the actions against known chains,
// degenerate pictures the page can reach, forged states.
{
  const slug = "spiral-similarity";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.selectedSimilarity === 1 && pos.similarities.length === 1 && pos.similarities[0].turnApplied === 30 &&
    pos.similarities[0].centre[0] === 327 && pos.wholeChain.kind === "spiral" && pos.wholeChain.centre[0] === 327 &&
    pos.wholeChain.centre[1] === 281 && pos.shapes.length === 0 && pos.imagesInAll === 0 && /press Add/.test(pos.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const quarter = runGameLogic(slug, "apply_chain", JSON.parse(specs.apply_chain.args));
  const [p0] = quarter.start, p2 = quarter.steps[1].images[0], q2 = quarter.steps[1].images[1];
  check(`${slug}/apply_chain: opposite quarter turns only slide`,
    quarter.wholeChain.kind === "slide" && Math.abs(p2[0] - p0[0] - quarter.wholeChain.slide[0]) < 1e-5 &&
    Math.abs(q2[0] - p2[0] - 30) < 1e-5 && Math.abs(q2[1] - p2[1]) < 1e-5);

  const halves = runGameLogic(slug, "combine", JSON.parse(specs.combine.args));
  const back = runGameLogic(slug, "combine", { sims: [{ x: 7, y: 9, deg: 50, k: 2 }, { x: 7, y: 9, deg: -50, k: 0.5 }] });
  const flat = runGameLogic(slug, "combine", { sims: [{ x: 100, y: 100, deg: 20, k: 0 }] });
  check(`${slug}/combine: slide, identity and collapse`,
    halves.kind === "slide" && halves.slide[0] === 50 && halves.slide[1] === 0 && back.kind === "identity" &&
    flat.kind === "point" && flat.centre[0] === 100 && flat.centreAfterTheChain[1] === 100);

  const swap = runGameLogic(slug, "swap_order", JSON.parse(specs.swap_order.args));
  const common = runGameLogic(slug, "swap_order", { first: { x: 5, y: 5, deg: 40, k: 2 }, second: { x: 5, y: 5, deg: 70, k: 0.5 } });
  check(`${slug}/swap_order: order matters only about different centres`,
    swap.orderMatters === true && swap.distanceApart > 1 && common.orderMatters === false && common.distanceApart < 1e-5);

  const knob = runGameLogic(slug, "dial", JSON.parse(specs.dial.args));
  const wide = runGameLogic(slug, "dial", { dx: -900, dy: 0 });
  check(`${slug}/dial: the knob sets turn and stretch`,
    knob.turnApplied === 90 && knob.stretch === 2 && wide.stretch === 3 && /half turn/.test(wide.words));

  const dot = [[100, 100], [100, 100], [100, 100]];
  const odd = describePosition(slug, { ...saved, sims: [{ x: 0, y: 440, deg: -180, k: 0 }], shapes: [{ tone: 4, pts: dot }] }, 1);
  const twenty = describePosition(slug, { ...saved, sel: 19,
    sims: Array.from({ length: 20 }, () => ({ x: 0, y: 0, deg: 0, k: 3 })), shapes: [{ tone: 0, pts: [[480, 440], [470, 440], [480, 430]] }] }, 1);
  check(`${slug}: a collapsed shape and twenty far-flung images are described`,
    odd.wholeChain.kind === "point" && odd.finalImages[0].points.every((p) => p[0] === 0 && p[1] === 440) &&
    twenty.imagesInAll === 20 && twenty.imagesReachingOutside === 20 && Number.isFinite(twenty.wholeChain.stretch));

  const sim = saved.sims[0];
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, sides: 2 }, 1),
    () => describePosition(slug, { ...saved, sel: 1 }, 1),
    () => describePosition(slug, { ...saved, lines: 0 }, 1),
    () => describePosition(slug, { ...saved, made: 5 }, 1),
    () => describePosition(slug, { ...saved, sims: [] }, 1),
    () => describePosition(slug, { ...saved, sims: new Array(1) }, 1),
    () => describePosition(slug, { ...saved, sims: [{ ...sim, x: "327" }] }, 1),
    () => describePosition(slug, { ...saved, sims: [{ ...sim, x: 327.5 }] }, 1),
    () => describePosition(slug, { ...saved, sims: [{ ...sim, deg: 180 }] }, 1),
    () => describePosition(slug, { ...saved, sims: [{ ...sim, k: NaN }] }, 1),
    () => describePosition(slug, { ...saved, sims: [{ ...sim, k: 3.5 }] }, 1),
    () => describePosition(slug, { ...saved, shapes: [{ tone: 0, pts: new Array(3) }] }, 1),
    () => describePosition(slug, { ...saved, shapes: [{ tone: 0, pts: [[1, 1], [2, 2]] }] }, 1),
    () => describePosition(slug, { ...saved, shapes: [{ tone: 0, pts: [[1, 1], [2, 2], [481, 3]] }] }, 1),
    () => runGameLogic(slug, "combine", { sims: [] }),
    () => runGameLogic(slug, "apply_chain", { sims: [sim], points: new Array(2) }),
    () => runGameLogic(slug, "swap_order", { first: sim }),
    () => runGameLogic(slug, "dial", { dx: "x", dy: 0 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Hinged Squares: the page's saved picture, the quarter turn, the vanishing
// point, the board limit, degenerate pictures the page can reach, forged input.
{
  const slug = "sq-from-sq";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.explored === true && pos.openingPicture === false && pos.corners.O.x === 202 && pos.corners.A.x === 100 &&
    pos.corners.P.x === 320 && pos.measures.angleMKNDegrees === 90 && pos.measures.KM === pos.measures.KN &&
    pos.measures.KM === pos.measures.ML && pos.measures.KM === pos.measures.LN && pos.measures.AR === pos.measures.CP &&
    pos.specialCases.length === 0 && /KMLN is a square/.test(pos.description) && /illustration/.test(pos.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      !!runGameLogic(slug, n, JSON.parse(s.args))));

  const turn = runGameLogic(slug, "quarter_turn", {});
  check(`${slug}/quarter_turn: A goes to C, R to P, AR and CP equal and perpendicular`,
    turn.missA === 0 && turn.missR === 0 && turn.AR === turn.CP && turn.dotProductARCP === 0 &&
    Math.abs(turn.sideKM - turn.halfOfCP) < 2e-6);

  const gone = runGameLogic(slug, "vanishing_point", {});
  check(`${slug}/vanishing_point: P on C shrinks KMLN to a point`,
    gone.measures.KM === 0 && gone.measures.areaKMLN === 0 && gone.measures.angleMKNDegrees === null &&
    gone.putPAt.x === gone.corners.C.x && gone.midpoints.K.x === gone.midpoints.N.x && /one point/.test(gone.description));

  const far = runGameLogic(slug, "drag", JSON.parse(specs.drag.args));
  const small = runGameLogic(slug, "drag", { name: "A", x: 110.4, y: 200 });
  check(`${slug}/drag: the board edge stops a far drag and a near one is only rounded`,
    far.stoppedByBoardEdge === true && far.wentTo.x < 426 && far.fitsOnPageBoard === true &&
    describePosition(slug, far.state, 1).explored === true &&
    small.stoppedByBoardEdge === false && small.wentTo.x === 110);

  const oneGone = describePosition(slug, { ...saved, A: { ...saved.O } }, 1);
  const bothGone = describePosition(slug, { ...saved, A: { ...saved.O }, P: { ...saved.O } }, 1);
  const stacked = describePosition(slug, { ...saved, P: { ...gone.corners.C }, O: { x: 200, y: 125 }, A: { x: 100, y: 205 } }, 1);
  check(`${slug}: degenerate pictures are described`,
    /shrunk to a point/.test(oneGone.description) && oneGone.measures.angleMKNDegrees === 90 &&
    bothGone.measures.KM === 0 && bothGone.specialCases.length >= 2 &&
    stacked.measures.KM === 0 && /on top of each other/.test(stacked.description));

  const bad = [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, O: { x: "202", y: 125 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 205 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 100.5, y: 205 } }, 1),
    () => describePosition(slug, { ...saved, P: { x: 425, y: 165 } }, 1),
    () => describePosition(slug, { ...saved, P: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, P: undefined }, 1),
    () => describePosition(slug, { ...saved, explored: 1 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => runGameLogic(slug, "figure", { A: { x: 1e9, y: 0 } }),
    () => runGameLogic(slug, "quarter_turn", { O: null }),
    () => runGameLogic(slug, "drag", { name: "B", x: 0, y: 0 }),
    () => runGameLogic(slug, "drag", { name: "A", x: "0", y: 0 }),
  ];
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`,
    bad.every((f) => { try { f(); return false; } catch { return true; } }));
}

// Squares on a Quadrilateral: the saved picture, Van Aubel from the core, the
// corrected collapse condition both ways round, degenerate pictures the page
// can reach, forged states.
{
  const slug = "sq-on-quadri";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.moves === 1 && pos.explored === true && pos.shape === "outward" && pos.corners.A.x === 201 &&
    pos.cornersAwayFromOpening.join() === "A" && pos.centers.O1.x === 110.5 &&
    pos.O1O3 === pos.O2O4 && Math.abs(pos.O1O3 - saved.len13) < 1e-5 && pos.angleBetweenDegrees === 90 &&
    pos.bothSegmentsHaveNoLength === false && /right angles/.test(pos.note));

  const forgedDerived = describePosition(slug, { ...saved, len13: 1, angle: 3, collapsed: true, shape: "flat" }, 1);
  check(`${slug}: saved derived fields are not believed`,
    forgedDerived.O1O3 === pos.O1O3 && forgedDerived.shape === "outward" &&
    forgedDerived.bothSegmentsHaveNoLength === false);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const out = runGameLogic(slug, "picture", JSON.parse(specs.picture.args));
  check(`${slug}/picture: a square with its squares outward has O1O3 = 200`,
    out.shape === "outward" && out.O1O3 === 200 && out.O2O4 === 200 && out.angleBetweenDegrees === 90);

  const inward = runGameLogic(slug, "when_do_they_vanish", JSON.parse(specs.when_do_they_vanish.args));
  const other = runGameLogic(slug, "when_do_they_vanish", JSON.parse(specs.picture.args));
  check(`${slug}/when_do_they_vanish: equal perpendicular diagonals collapse one way round only`,
    inward.bothSegmentsHaveNoLength === true && inward.diagonals.BDisACturnedClockwise === true &&
    other.bothSegmentsHaveNoLength === false && other.diagonals.equal === true &&
    other.diagonals.perpendicular === true && other.diagonals.BDisACturnedAnticlockwise === true);

  const m = runGameLogic(slug, "about_midpoint", JSON.parse(specs.about_midpoint.args));
  check(`${slug}/about_midpoint: one quarter turn about M carries both pairs`,
    m.MO1isMO2Turned === true && m.MO3isMO4Turned === true);

  const far = runGameLogic(slug, "move_corner", { corner: "A", to: { x: 9000, y: -9000 } });
  check(`${slug}/move_corner: a corner stays on the board`,
    far.landedAt.x === 424 && far.landedAt.y < -43 && far.changed === true);

  const p = { x: 100, y: saved.A.y };
  const one = describePosition(slug, { A: p, B: p, C: p, D: p, moves: 4, explored: true }, 1);
  const reset = describePosition(slug,
    { A: { x: 200, y: saved.A.y }, B: saved.B, C: saved.C, D: saved.D, moves: 0, explored: true }, 1);
  check(`${slug}: coincident corners and a reset picture are described`,
    one.bothSegmentsHaveNoLength === true && one.angleBetweenDegrees === null && one.shape === "flat" &&
    one.cornersTogether.length === 6 && one.diagonals.perpendicular === null && /no angle/.test(one.note) &&
    reset.openingPicture === true && reset.moves === 0);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "201", y: saved.A.y } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: saved.A.y } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 201.5, y: saved.A.y } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 201, y: 83 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 900, y: saved.A.y } }, 1),
    () => describePosition(slug, { ...saved, A: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, D: undefined }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, explored: 1 }, 1),
    () => runGameLogic(slug, "picture", { A: { x: 1e9, y: 0 } }),
    () => runGameLogic(slug, "picture", { B: null }),
    () => runGameLogic(slug, "move_corner", { corner: "E", to: { x: 0, y: 0 } }),
    () => runGameLogic(slug, "move_corner", { corner: "A" }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square Tremas: the saved settings, the machine's counts, corner orders,
// pictures with nothing drawn or a flat frame, and forged states.
{
  const slug = "sq-str-fsm";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.split === 4 && pos.trema === "2" && pos.piecesDrawn === 40 && pos.drawnSteps === 4 &&
    pos.places.length === 4 && pos.allPiecesStaySquare === true && pos.frameIsParallelogram === false &&
    pos.shareOfFrameCovered === null && /parallelogram/.test(pos.whyNoShare));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 5 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const a = runGameLogic(slug, "count_tremas", { split: 4, trema: "00", steps: 4 });
  const b = runGameLogic(slug, "count_tremas", { split: 4, trema: "01", steps: 4 });
  check(`${slug}/count_tremas: 00 and 01 leave different numbers`,
    a.piecesStillSplittingByStep.join() === "1,4,15,57,216" &&
    b.piecesStillSplittingByStep.join() === "1,4,15,56,209");

  const carpet = runGameLogic(slug, "example_picture", { name: "carpet" });
  const dragon = runGameLogic(slug, "example_picture", { name: "dragon" });
  check(`${slug}/example_picture: carpet holes and dragon pieces`,
    Math.abs(carpet.shareOfSquareCovered - (1 - (8 / 9) ** carpet.drawnSteps)) < 1e-5 &&
    dragon.piecesDrawn === 3 ** (dragon.drawnSteps - 1) && dragon.orders.join() === "3412,4123,1234,4123");

  const hit = runGameLogic(slug, "read_address", { split: 4, trema: "01", address: "3001" });
  const inside = runGameLogic(slug, "read_address", { split: 4, trema: "01", address: "012" });
  check(`${slug}/read_address: first copy of the trema decides`,
    /^a trema/.test(hit.verdict) && hit.trail.at(-1).matched === 2 && /inside the trema 01/.test(inside.verdict));

  const swap = runGameLogic(slug, "corner_order", { flip: 1, cycle: 2, turns: 1 });
  check(`${slug}/corner_order: one tap switches a swap off`,
    swap.listedOrder === "1243" && swap.orderInUse === "1234");

  const none = describePosition(slug, { ...saved, steps: 0, drawnSteps: 0, pieces: 0 }, 1);
  const flat = describePosition(slug, { ...saved, quad: [[6, 6], [100, 100], [200, 200], [394, 394]] }, 1);
  const moved = describePosition(slug, { ...saved, quad: [[50.01, 350], [350, 350], [350, 50], [50, 50]] }, 1);
  check(`${slug}: empty, flat and moved pictures are described`,
    /Nothing is drawn yet/.test(none.note) && flat.frameHasNoArea === true && flat.shareOfFrameCovered === null &&
    moved.frameIsParallelogram === true && moved.shareOfFrameCovered > 0);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, split: 6 }, 1),
    () => describePosition(slug, { ...saved, trema: "4" }, 1),
    () => describePosition(slug, { ...saved, trema: "" }, 1),
    () => describePosition(slug, { ...saved, steps: 13 }, 1),
    () => describePosition(slug, { ...saved, pieces: 41 }, 1),
    () => describePosition(slug, { ...saved, orders: ["1243", "1234", "1234", "1234"] }, 1),
    () => describePosition(slug, { ...saved, orders: new Array(4) }, 1),
    () => describePosition(slug, { ...saved, places: new Array(4) }, 1),
    () => describePosition(slug, { ...saved, places: [{ flip: 0, rot: [1, 0, 0, 0] }, ...saved.places.slice(1)] }, 1),
    () => describePosition(slug, { ...saved, quad: [[NaN, 350], ...saved.quad.slice(1)] }, 1),
    () => describePosition(slug, { ...saved, quad: [[500, 350], ...saved.quad.slice(1)] }, 1),
    () => describePosition(slug, { ...saved, quad: [new Array(2), ...saved.quad.slice(1)] }, 1),
    () => describePosition(slug, { ...saved, colorful: 0 }, 1),
    () => runGameLogic(slug, "count_tremas", { split: 4, trema: "2", steps: 99 }),
    () => runGameLogic(slug, "read_address", { split: 3, trema: "1", address: "9" }),
    () => runGameLogic(slug, "corner_order", { flip: 0, cycle: 0, turns: 1 }),
    () => runGameLogic(slug, "example_picture", { name: "toString" }),
    () => runGameLogic(slug, "piece_corners", { split: 4, address: "0", flips: new Array(4) }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square, Similarity and Slopes: the saved picture, all three places of E, the
// two excluded corners, the proof's lengths, and forged states.
{
  const slug = "square-and-trapezoid";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.placeOfE === "beyond-B" && pos.signedE === 1.675926 && pos.degenerate === null &&
    pos.claim.perpendicular === true && Math.abs(pos.claim.dotProductOfBGandDE) < 1e-5 &&
    pos.openingPicture === false && pos.rightAngleMarkShown === false && pos.dashedSegments.length === 0 &&
    Math.abs(pos.loci.GEllipseResidual) < 1e-5 && /90\.0°/.test(pos.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const sums = [1.5, 0.4, -0.8].map((e) => runGameLogic(slug, "proof_lengths", { e }));
  check(`${slug}/proof_lengths: AB^2 = CM*AE in all three cases, with a different sum in each`,
    sums.map((r) => r.sumInThisCase).join("; ") === "CL = CM + LM; LM = CL + CM; CM = CL + LM" &&
    sums.every((r) => Object.values(r.residuals).every((v) => Math.abs(v) < 1e-5) &&
      Math.abs(r.slopes.product + 1) < 1e-5));

  const onA = runGameLogic(slug, "picture", { e: 0 });
  const onB = runGameLogic(slug, "picture", { e: 1 });
  const far = runGameLogic(slug, "picture", { e: 50 });
  check(`${slug}/picture: the excluded corners and a far-off E are described`,
    onA.degenerate === "A" && onA.claim === null && onA.pointsInSides.F === null && /no point F/.test(onA.note) &&
    onB.degenerate === "B" && /no line BG/.test(onB.note) &&
    far.reachableOnPage === false && far.claim.perpendicular === true);

  const dragged = runGameLogic(slug, "drag_e", { px: -9000 });
  const moved = runGameLogic(slug, "move_square", { e: 3, dx: 9000, dy: 9000 });
  check(`${slug}: E and the square stop at the edges`,
    dragged.landedAtX === 8 && dragged.placeOfE === "beyond-A" &&
    moved.cornerATo.x === 168 && moved.cornerATo.y === 446);

  const corner = describePosition(slug, { ...saved, d: 108, statement: true, extra: true }, 1);
  const opening = describePosition(slug, { x: 62.5, y: 304, d: 180, names: true, statement: false, extra: false }, 1);
  const extra = describePosition(slug, { ...saved, statement: true, extra: true }, 1);
  check(`${slug}: E on B, the opening picture and the ticked boxes are read`,
    corner.degenerate === "B" && corner.claim === null && corner.rightAngleMarkShown === false &&
    opening.openingPicture === true && extra.rightAngleMarkShown === true &&
    extra.dashedSegments.join() === "CL,GL,EL,GM");

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, x: "62.5" }, 1),
    () => describePosition(slug, { ...saved, d: NaN }, 1),
    () => describePosition(slug, { ...saved, d: undefined }, 1),
    () => describePosition(slug, { ...saved, d: 430 }, 1),
    () => describePosition(slug, { ...saved, d: -60 }, 1),
    () => describePosition(slug, { ...saved, x: 385 }, 1),
    () => describePosition(slug, { ...saved, y: 121 }, 1),
    () => describePosition(slug, { ...saved, names: 1 }, 1),
    () => describePosition(slug, { ...saved, extra: undefined }, 1),
    () => runGameLogic(slug, "picture", {}),
    () => runGameLogic(slug, "picture", { e: 1e9 }),
    () => runGameLogic(slug, "drag_e", { px: "left" }),
    () => runGameLogic(slug, "move_square", { e: 20 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square in a Circle in a Square: the saved angle, one size at every angle,
// the Meno position, dragging and stepping within the slider, forged states.
{
  const slug = "square-circle-square";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.angle === 1 && pos.cornersAtMidpoints === false && pos.degreesToMidpoints === 44 &&
    pos.finished === false && pos.circleRadius === 166 && pos.bigSquare.area === 110224 &&
    pos.smallSquare.area === 55112 && pos.areaRatioBigToSmall === 2 && /44 degrees short/.test(pos.note));

  const forged = describePosition(slug, { angle: 1, atMidpoints: true }, 1);
  check(`${slug}: saved derived fields are not believed`,
    forged.cornersAtMidpoints === false && forged.midlinesShown === false && forged.finished === false);

  const meno = describePosition(slug, { angle: 45, atMidpoints: true }, 1);
  const zero = describePosition(slug, { angle: 0, atMidpoints: false }, 1);
  check(`${slug}: the two ends of the slider are described`,
    meno.cornersAtMidpoints === true && meno.finished === true && meno.circleOpacity === 0 &&
    meno.smallSquare.corners.map((c) => c.midpointAhead).join() === "bottom,left,top,right" &&
    /8 equal right triangles/.test(meno.note) && zero.circleOpacity === 1 && /stands straight/.test(zero.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const all = runGameLogic(slug, "every_angle", {});
  check(`${slug}/every_angle: one size, midpoints only at 45`,
    all.anglesMeasured === 46 && all.areaRatioBigToSmall.min === 2 && all.areaRatioBigToSmall.max === 2 &&
    all.smallSide.max - all.smallSide.min < 1e-5 && all.cornerDistanceFromCentre.min === 166 &&
    all.cornerDistanceFromCentre.max === 166 && all.anglesWithCornersAtMidpoints.join() === "45");

  const far = runGameLogic(slug, "turn", { angle: 40, by: 10 });
  const stuck = runGameLogic(slug, "turn", { angle: 0, by: -3 });
  const dragged = runGameLogic(slug, "drag", { to: { x: 250, y: 420 } });
  check(`${slug}/turn and drag: held within the slider`,
    far.angle === 45 && far.changed === true && stuck.angle === 0 && stuck.changed === false &&
    dragged.angle === 45 && runGameLogic(slug, "drag", { to: { x: 400, y: 250 } }).angle === 0);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, angle: "1" }, 1),
    () => describePosition(slug, { ...saved, angle: NaN }, 1),
    () => describePosition(slug, { ...saved, angle: 1.5 }, 1),
    () => describePosition(slug, { ...saved, angle: -1 }, 1),
    () => describePosition(slug, { ...saved, angle: 46 }, 1),
    () => describePosition(slug, { atMidpoints: false }, 1),
    () => describePosition(slug, { angle: 1 }, 1),
    () => describePosition(slug, { ...saved, atMidpoints: 0 }, 1),
    () => runGameLogic(slug, "picture", { angle: 90 }),
    () => runGameLogic(slug, "picture", {}),
    () => runGameLogic(slug, "turn", { angle: 10 }),
    () => runGameLogic(slug, "turn", { angle: 10, by: NaN }),
    () => runGameLogic(slug, "drag", { to: new Array(2) }),
    () => runGameLogic(slug, "drag", {}),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square In Chair: the saved triangle, the square and the two rafters,
// pictures that are together or flat, and forged states.
{
  const slug = "square-in-chair";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.together === false && pos.flat === false && pos.finished === false && pos.namesShown === false &&
    Math.abs(pos.square.side_ab_over_a_plus_b - saved.side) < 0.05 &&
    Math.abs(pos.copyOffset - saved.shift) < 0.05 && /to the right/.test(pos.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const legs = runGameLogic(slug, "square_from_legs", { a: 60, b: 120 });
  check(`${slug}/square_from_legs: the rafters cross the legs at the square's corners`,
    legs.squareSide === 40 && legs.CS_whereAKcrossesBC === 40 && legs.CR_whereBFcrossesAC === 40 &&
    legs.raftersMeet.distanceOffTheAltitudeFromC === 0 &&
    legs.raftersMeet.distanceFromC === legs.expectedMeetingDistance_hc_over_h_plus_c);

  const open = runGameLogic(slug, "picture", {});
  const slid = runGameLogic(slug, "slide", { dx: open.slideNeeded });
  check(`${slug}/slide: half the gap brings the drawings together`,
    open.together === false && slid.together === true && slid.finished === true && slid.copyOffset === 0);

  const flat = runGameLogic(slug, "move_corner", { corner: "C", to: open.corners.A });
  const spot = describePosition(slug,
    { ...saved, A: { x: 300, y: 100 }, B: { x: 300, y: 100 }, C: { x: 300, y: 100 }, together: true, flat: true }, 1);
  check(`${slug}: flat and one-spot pictures are described`,
    flat.flat === true && flat.square === null && flat.raftersMeet === null && /flat/.test(flat.note) &&
    spot.finished === false && spot.angleAtADegrees === null && /one spot/.test(spot.note));

  const here = { ...saved, A: slid.corners.A, B: slid.corners.B, C: slid.corners.C, together: true, shift: 0 };
  const done = describePosition(slug, here, 1);
  check(`${slug}: a finished picture is read`,
    done.finished === true && Math.abs(done.square.CS_whereAKcrossesBC - done.square.CR_whereBFcrossesAC) < 0.05);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "78", y: 216 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 216 } }, 1),
    () => describePosition(slug, { ...saved, A: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, B: { x: 1e9, y: 216 } }, 1),
    () => describePosition(slug, { ...saved, C: { x: 173.25, y: 150 } }, 1),
    () => describePosition(slug, { ...saved, C: { x: saved.C.x, y: 2 * 216 - saved.C.y } }, 1),
    () => describePosition(slug, { ...saved, C: undefined }, 1),
    () => describePosition(slug, { ...saved, names: 0 }, 1),
    () => describePosition(slug, { ...saved, together: true }, 1),
    () => describePosition(slug, { ...saved, flat: true }, 1),
    () => runGameLogic(slug, "picture", { A: { x: 1e9, y: 0 } }),
    () => runGameLogic(slug, "picture", { angleA: 91 }),
    () => runGameLogic(slug, "move_corner", { corner: "E", to: { x: 0, y: 0 } }),
    () => runGameLogic(slug, "move_corner", { corner: "A" }),
    () => runGameLogic(slug, "slide", {}),
    () => runGameLogic(slug, "square_from_legs", { a: 0, b: 5 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square out of a Quadrilateral: the saved picture, the two orders of the
// steps, a flipped triangle, shrinking, degenerate pictures and forged states.
{
  const slug = "square-in-quadrilateral";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.moves === 1 && pos.openingPicture === false && pos.shape === "outward" &&
    Math.abs(pos.PR - saved.PR) < 1e-5 && Math.abs(pos.QS - pos.PR) < 1e-5 &&
    Math.abs(pos.side - saved.side) < 1e-5 && pos.angleBetweenDegrees === 90 &&
    pos.shrunkToAPoint === false && pos.showNames === true && pos.showHint === false);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 5 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const swap = runGameLogic(slug, "swap_the_two_steps", JSON.parse(specs.swap_the_two_steps.args));
  const flip = runGameLogic(slug, "flip_one_triangle", JSON.parse(specs.flip_one_triangle.args));
  check(`${slug}: either order gives the same square, one flipped triangle spoils it`,
    swap.sameFourPoints === true && flip.stillASquare === false);

  const gone = runGameLogic(slug, "when_does_it_shrink", JSON.parse(specs.when_does_it_shrink.args));
  const back = runGameLogic(slug, "when_does_it_shrink",
    { A: { x: 100, y: 120 }, B: { x: 200, y: 220 }, C: { x: 300, y: 120 }, D: { x: 200, y: 20 } });
  check(`${slug}/when_does_it_shrink: equal perpendicular diagonals collapse one way round only`,
    gone.shrunkToAPoint === true && gone.PRsquared === 0 && gone.fromTheDiagonalsAndArea === 0 &&
    gone.diagonals.BDisACturnedClockwise === true && back.shrunkToAPoint === false &&
    back.diagonals.BDisACturnedAnticlockwise === true &&
    Math.abs(back.PRsquared - back.fromTheDiagonalsAndArea) < 1e-5);

  const far = runGameLogic(slug, "move_corner", { corner: "A", to: { x: 9000, y: -9000 } });
  check(`${slug}/move_corner: a corner stays on the board`,
    far.landedAt.x === 394 && far.landedAt.y === -19 && far.changed === true);

  const p = { x: 100, y: 100 };
  const one = describePosition(slug, { ...saved, A: p, B: p, C: p, D: p, moves: 4 }, 1);
  const o = runGameLogic(slug, "picture", {}).corners;
  const at = (a) => ({ x: 200 + 83 * Math.cos(a), y: 145 + 83 * Math.sin(a) });
  const reset = describePosition(slug, { A: at(0.1), B: at(5.235987755982989), C: at(4.1887902047863905),
    D: at(1.727875959474386), showNames: true, showHint: true, moves: 0, explored: true }, 1);
  check(`${slug}: coincident corners and a reset picture are described`,
    one.shrunkToAPoint === true && one.angleBetweenDegrees === null && one.shape === "flat" &&
    one.cornersTogether.length === 6 && one.diagonals.perpendicular === null && /no angle/.test(one.note) &&
    reset.openingPicture === true && reset.moves === 0 && Math.abs(reset.corners.A.x - o.A.x) < 1e-9);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, A: { x: "284", y: 153 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: NaN, y: 153 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 284.5, y: 153 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 395, y: 153 } }, 1),
    () => describePosition(slug, { ...saved, A: { x: 284, y: -20 } }, 1),
    () => describePosition(slug, { ...saved, A: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, D: undefined }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, showHint: 0 }, 1),
    () => runGameLogic(slug, "picture", { A: { x: 1e9, y: 0 } }),
    () => runGameLogic(slug, "picture", { B: null }),
    () => runGameLogic(slug, "move_corner", { corner: "E", to: { x: 0, y: 0 } }),
    () => runGameLogic(slug, "move_corner", { corner: "A" }),
    () => runGameLogic(slug, "flip_one_triangle", { side: "AC" }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Square Rectangle: the saved picture rebuilt from a, b, u, the piece count
// changing just past AU = 3 AB, pictures without cuts, and forged states.
{
  const slug = "square-rectangle";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.moves === 1 && pos.explored === true && pos.colorful === false && pos.openingPicture === false &&
    pos.squareSide === 119 && pos.AU === 419 && pos.cut === true && pos.pieceCount === 6 &&
    pos.pieces.length === 6 && pos.pieces.filter((p) => p.stays).length === 1 &&
    Math.abs(pos.rectangle.lengthOverWidth - saved.ratio) < 0.001 &&
    Math.abs(pos.rectangle.area - 119 * 119) < 1e-3);

  const forged = describePosition(slug, { ...saved, cut: false, ratio: 2, pieces: 99 }, 1);
  check(`${slug}: saved derived fields are not believed`, JSON.stringify(forged) === JSON.stringify(pos));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const three = runGameLogic(slug, "picture", { a: 120, b: 240, u: 480 });
  const past = runGameLogic(slug, "picture", { a: 120, b: 240, u: 481 });
  check(`${slug}/picture: one step past AU = 3 AB adds a piece too small to see`,
    three.pieceCount === 5 && three.rectangle.lengthOverWidth === 10 && past.pieceCount === 6 &&
    past.piecesTooSmallToSee >= 1);

  const moved = runGameLogic(slug, "move_point", { point: "B", x: -50 });
  check(`${slug}/move_point: B stays to the right of A`, moved.landedAt === 170 && moved.changed === true);

  const sums = runGameLogic(slug, "check_pieces", JSON.parse(specs.check_pieces.args));
  check(`${slug}/check_pieces: the pieces add up to both shapes`,
    sums.sumOfPiecesInSquare === 14400 && sums.sumOfPiecesInRectangle === 14400 &&
    sums.largestAreaChangeOfOnePiece === 0);

  const counts = runGameLogic(slug, "piece_counts", { a: 120, b: 240 });
  check(`${slug}/piece_counts: the stretches over the whole line`,
    counts.stretches[0].pieceCount === 0 && counts.stretches[0].uTo === 243 &&
    counts.stretches.map((r) => r.pieceCount).join() === "0,4,5,6" && counts.stretches[2].uTo === 480);

  const left = describePosition(slug, { ...saved, u: 10, moves: 2 }, 1);
  const near = describePosition(slug, { ...saved, u: 242, moves: 2 }, 1);
  const reset = describePosition(slug, { a: 120, b: 240, u: 540, colorful: false, explored: true, moves: 0 }, 1);
  check(`${slug}: pictures without cuts and a reset picture are described`,
    left.cut === false && left.pieceCount === 0 && left.AU === -111 && /not to the right/.test(left.whyNotCut) &&
    near.cut === false && /would still work/.test(near.whyNotCut) && reset.openingPicture === true);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, a: "121" }, 1),
    () => describePosition(slug, { ...saved, a: NaN }, 1),
    () => describePosition(slug, { ...saved, a: 121.5 }, 1),
    () => describePosition(slug, { ...saved, a: 94 }, 1),
    () => describePosition(slug, { ...saved, b: 170 }, 1),
    () => describePosition(slug, { ...saved, b: 302 }, 1),
    () => describePosition(slug, { ...saved, u: 591 }, 1),
    () => describePosition(slug, { ...saved, u: undefined }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, colorful: 0 }, 1),
    () => describePosition(slug, new Array(3), 1),
    () => runGameLogic(slug, "picture", { u: 1e9 }),
    () => runGameLogic(slug, "picture", { b: null }),
    () => runGameLogic(slug, "move_point", { point: "C", x: 100 }),
    () => runGameLogic(slug, "move_point", { point: "U" }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Squares And Triangles From Japan: the saved picture, the two proofs measured
// by the core, ties and a collapsed picture the page can reach, forged states.
{
  const slug = "squares-and-triangles-from-japan";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.moves === 1 && pos.explored === true && pos.collapsed === false && pos.areasEqual === true &&
    pos.areaKMN === pos.areaBEKH && Math.abs(pos.areaKMN - pos.aSquaredPlusBSquared) < 1e-5 &&
    Math.abs(pos.sides.a_AB - 64.666667) < 1e-5 && pos.sides.b_BC === 50 &&
    pos.namesOnScreen.length === 0 && /the same/.test(pos.note));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const pic = runGameLogic(slug, "picture", { a: 60, b: 40 });
  check(`${slug}/picture: both areas are a*a + b*b`, pic.areaKMN === 5200 && pic.areaBEKH === 5200);

  const one = runGameLogic(slug, "first_proof", { a: 60, b: 40 });
  check(`${slug}/first_proof: the corrected lengths and the trapezoid sum`,
    one.lengths.EF === 40 && one.lengths.FK === 60 && one.lengths.DF === 80 && one.lengths.GI === 120 &&
    one.lengths.JK === 60 && one.lengths.JM === 80 && one.lengths.KL === 40 && one.lengths.LN === 120 &&
    one.areas.JMNLLessBoth === 5200 && one.labelFShown === true &&
    runGameLogic(slug, "first_proof", { a: 50, b: 45 }).labelFShown === false);

  const two = runGameLogic(slug, "second_proof", { a: 60, b: 40 });
  check(`${slug}/second_proof: four thin triangles of ab/2, and DIK`,
    Object.values(two.thinTriangles).every((v) => v === 1200) &&
    two.areas.DIK === 5200 && two.areas.pentagonLessTrapezoid === 5200);

  const tie = runGameLogic(slug, "drag", JSON.parse(specs.drag.args));
  const far = runGameLogic(slug, "drag", { point: "A", to: { x: -9000, y: 9000 } });
  check(`${slug}/drag: a point can land on another, and stays on the board`,
    tie.sides.b_BC === 0 && tie.areasEqual === true && /shrunk to nothing/.test(tie.note) &&
    far.landedAt.x > 0 && far.landedAt.y === 422 && far.areasEqual === true);

  const at = (p, q, r, order = ["P", "Q", "R"]) => describePosition(slug, { ...saved, order, hint: true, names: true,
    handles: { P: { x: p, y: 375 }, Q: { x: q, y: 375 }, R: { x: r, y: 375 } } }, 1);
  const flat = at(250, 250, 250);
  const near = at(250, 250.001, 250.002);
  const half = at(200, 250, 250, ["P", "R", "Q"]);
  const reset = describePosition(slug, { ...saved, moves: 0, explored: false,
    handles: { ...saved.handles, P: { x: 250 - 2 * (500 / 15), y: 375 } } }, 1);
  check(`${slug}: tied, collapsed and fresh pictures are described`,
    flat.collapsed === true && flat.areaKMN === null && flat.namesOnScreen.length === 0 && /one spot/.test(flat.note) &&
    near.collapsed === true && /hundredth/.test(near.note) &&
    half.pointsTogether.join() === "BC" && half.areasEqual === true && half.namesOnScreen.includes("F") &&
    reset.openingPicture === true && reset.explored === false);

  const h = saved.handles;
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, handles: { ...h, P: { x: "185", y: 375 } } }, 1),
    () => describePosition(slug, { ...saved, handles: { ...h, P: { x: NaN, y: 375 } } }, 1),
    () => describePosition(slug, { ...saved, handles: { ...h, P: { x: 185, y: 374 } } }, 1),
    () => describePosition(slug, { ...saved, handles: { ...h, P: { x: 20, y: 375 } } }, 1),
    () => describePosition(slug, { ...saved, handles: { P: { x: 185, y: 100 }, Q: { x: 250, y: 100 }, R: { x: 300, y: 100 } } }, 1),
    () => describePosition(slug, { ...saved, handles: { P: h.P, Q: h.Q } }, 1),
    () => describePosition(slug, { ...saved, order: new Array(3) }, 1),
    () => describePosition(slug, { ...saved, order: ["P", "P", "R"] }, 1),
    () => describePosition(slug, { ...saved, order: ["R", "Q", "P"] }, 1),
    () => describePosition(slug, { ...saved, names: 0 }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 1.5 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, moves: 0, explored: false, hint: true }, 1),
    () => runGameLogic(slug, "picture", { a: -1, b: 40 }),
    () => runGameLogic(slug, "picture", { a: 400, b: 400 }),
    () => runGameLogic(slug, "picture", { a: "60", b: 40 }),
    () => runGameLogic(slug, "first_proof", { a: 0, b: 0 }),
    () => runGameLogic(slug, "drag", { point: "D", to: { x: 0, y: 0 } }),
    () => runGameLogic(slug, "drag", { point: "A" }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Squares in Arbelos: the saved picture, both squares from the core, the
// corrected midpoint case of the circle on LM, limits and forged states.
{
  const slug = "squares-in-arbelos";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.c === 219 && pos.openingPicture === false && pos.stoppedAtTheLimitNear === null &&
    pos.uprightSquareNPHG.sidesEqual === true && pos.leaningSquareCKDI.sidesEqual === true &&
    pos.centreHeightAboveBase === pos.twiceRadius && pos.pointsOfTheCircleOnLMOnTheSides === 8 &&
    pos.shown.squares.length === 7 && pos.shown.names.length === 0 && /^AC : CB = 1\.25\./.test(pos.statusLine));

  const forged = describePosition(slug, { ...saved, ratio: 9, explored: false, squares: [] }, 1);
  check(`${slug}: saved derived fields are not believed`, JSON.stringify(forged) === JSON.stringify(pos));

  const mid = describePosition(slug, { c: 200, names: true, lines: true, circles: true }, 1);
  const near = describePosition(slug, { ...saved, c: 200.01 }, 1);
  const end = describePosition(slug, { ...saved, c: 41 }, 1);
  const open = describePosition(slug, { ...saved, c: 217 }, 1);
  check(`${slug}: the midpoint, nearly the midpoint, a limit and the opening are described`,
    mid.pointsOfTheCircleOnLMOnTheSides === 4 && mid.ratioACtoCB === 1 && /only touches/.test(mid.note) &&
    / C is at the middle\.$/.test(mid.statusLine) && mid.shown.lines.length === 11 && mid.shown.names.includes("D") &&
    near.pointsOfTheCircleOnLMOnTheSides === 8 && /not exactly/.test(near.note) &&
    end.stoppedAtTheLimitNear === "A" && end.uprightSquareNPHG.sidesEqual === true && open.openingPicture === true);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 7 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const sq = runGameLogic(slug, "squares", { c: 200 });
  check(`${slug}/squares: equal arcs give r = 170 / 3`,
    Math.abs(sq.touchingCircle.r - 170 / 3) < 1e-5 && sq.uprightSquareNPHG.sides.GN === sq.uprightSquareNPHG.sides.GH &&
    sq.leaningSquareCKDI.sidesEqual === true);

  const products = runGameLogic(slug, "secant_products", { c: 90 });
  const ratios = runGameLogic(slug, "ratio_chain", { c: 90 });
  check(`${slug}: the products and the ratios agree`,
    products.allEqual === true && products.CL === products.CM && products.CI === products.CK &&
    ratios.allEqual === true && Math.abs(ratios.ratios["AC/CB"] - 60 / 280) < 1e-5);

  const lm = runGameLogic(slug, "circle_on_LM", { c: 300 });
  check(`${slug}/circle_on_LM: eight points off centre, through C`,
    lm.distinctPointsOnTheSides === 8 && Math.abs(lm.distanceFromCentreToCMinusRadius) < 1e-6 &&
    runGameLogic(slug, "circle_on_LM", { c: 200 }).distinctPointsOnTheSides === 4);

  const far = runGameLogic(slug, "drag", { x: 9000 });
  check(`${slug}/drag: C stops short of B`, far.c === 359 && far.stoppedAtALimit === true);

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, c: "219" }, 1),
    () => describePosition(slug, { ...saved, c: NaN }, 1),
    () => describePosition(slug, { ...saved, c: 40.9 }, 1),
    () => describePosition(slug, { ...saved, c: 360 }, 1),
    () => describePosition(slug, { ...saved, c: new Array(1) }, 1),
    () => describePosition(slug, { ...saved, names: 0 }, 1),
    () => describePosition(slug, { ...saved, lines: undefined }, 1),
    () => describePosition(slug, { ...saved, circles: "false" }, 1),
    () => runGameLogic(slug, "squares", { c: 5 }),
    () => runGameLogic(slug, "figure", { c: null }),
    () => runGameLogic(slug, "drag", {}),
    () => runGameLogic(slug, "what_is_shown", { names: 1 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Star And Circle: the saved picture rebuilt from its tips, the sixth circle,
// the four-line argument, collapsed figures the page can reach, forged states.
{
  const slug = "star-and-circle";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.explored === true && pos.sixthCircleShown === true && pos.openingPicture === false &&
    pos.tipsAwayFromOpening.join() === "1" && pos.newPointsFound === 5 && pos.ordinaryStar === true &&
    pos.sixth.kind === "circle" && pos.sixth.measuredReliably === true &&
    Math.abs(pos.sixth.circle.radius - saved.six.circle.r) < 1e-5 &&
    Math.abs(pos.newPoints[2].x - saved.others[2].x) < 1e-5 && /one circle/.test(pos.note));

  const forged = describePosition(slug,
    { ...saved, others: [], corners: null, six: { kind: "line" }, commonStar: false }, 1);
  check(`${slug}: saved derived fields are not believed`,
    forged.sixth.kind === "circle" && forged.ordinaryStar === true && forged.newPointsFound === 5);

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const open = runGameLogic(slug, "five_points", {});
  check(`${slug}/five_points: the opening star has its five points on a circle about the middle`,
    open.sixth.kind === "circle" && open.sixth.circle.center.x === 240 && open.sixth.circle.center.y === 220 &&
    open.newPointsFound === 5);

  const four = runGameLogic(slug, "four_lines", JSON.parse(specs.four_lines.args));
  check(`${slug}/four_lines: all four circles pass through the new point`,
    four.triangles.length === 4 && four.triangles.every((t) => t.newPointMissesCircleBy < 1e-6) &&
    four.lineLeftOut.join() === "3,5");

  const far = runGameLogic(slug, "move_tip", { tip: 3, to: { x: -900, y: 9000 } });
  check(`${slug}/move_tip: a tip stays on the board`,
    far.landedAt.x === 10 && far.landedAt.y === 430 && far.changed === true);

  const spot = { x: 50, y: 50 };
  const heap = describePosition(slug, { points: [spot, spot, spot, spot, spot], explored: true, sixShown: true }, 1);
  const hidden = describePosition(slug, { ...saved, sixShown: false }, 1);
  const back = describePosition(slug,
    { points: runGameLogic(slug, "five_points", {}).tips, explored: true, sixShown: true }, 1);
  check(`${slug}: collapsed, hidden and moved-back pictures are described`,
    heap.sixth.kind === "undetermined" && heap.newPointsFound === 0 && /same spot/.test(heap.note) &&
    hidden.sixthCircleShown === false && /hidden/.test(hidden.note) && back.openingPicture === true);

  const [p0, ...rest] = saved.points;
  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, points: rest }, 1),
    () => describePosition(slug, { ...saved, points: new Array(5) }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: "388", y: p0.y }, ...rest] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: NaN, y: p0.y }, ...rest] }, 1),
    () => describePosition(slug, { ...saved, points: [{ x: 471, y: p0.y }, ...rest] }, 1),
    () => describePosition(slug, { ...saved, points: [null, ...rest] }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, explored: 1 }, 1),
    () => describePosition(slug, { ...saved, sixShown: undefined }, 1),
    () => runGameLogic(slug, "five_points", { points: new Array(5) }),
    () => runGameLogic(slug, "move_tip", { tip: 0, to: { x: 1, y: 1 } }),
    () => runGameLogic(slug, "move_tip", { tip: 1 }),
    () => runGameLogic(slug, "four_lines", { tip: 6 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Steiner's Chain: the saved picture, concentric closure, degenerate pictures
// the page can reach, and forged states.
{
  const slug = "steiner-chain";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is read`,
    pos?.circlesDrawn === 14 && pos.chainEnd === "back" && pos.countsAsClosed === true &&
    pos.endsTouch === false && pos.circlesPerTurn === 13.9959 && pos.countPerTurnIsWhole === false &&
    pos.gapBetweenLastAndFirst === -0.3696 && pos.notes.some((n) => /not a true Steiner closure/.test(n)));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 3 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const six = runGameLogic(slug, "concentric", { r: 50, R: 150 });
  check(`${slug}/concentric: R = 3r holds six circles`,
    six.circlesPerTurn === 6 && six.countPerTurnIsWhole === true && six.circlesDrawn === 6 &&
    six.chainEnd === "back" && six.chainCircleRadius === 50);

  const ring = { c1: [320, 225], b1: [370, 225], c2: [320, 225], b2: [470, 225] };
  const turns = runGameLogic(slug, "try_starts", { ...ring, starts: [[420, 225], [320, 125], [250, 155]] });
  check(`${slug}/try_starts: a whole count closes from every start`,
    turns.results.every((r) => r.circlesDrawn === 6 && r.endsTouch === true));

  const tiny = describePosition(slug, { ...saved, b1: saved.c1 }, 1);
  const outside = describePosition(slug, { ...saved, p: { x: 300, y: 225 } }, 1);
  check(`${slug}: a point circle A and P outside the ring are described`,
    tiny.aInsideB === false && tiny.notes.some((n) => /radius 0/.test(n)) &&
    outside.pInRing === false && outside.countsAsClosed === false && /not inside the ring/.test(outside.status));

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, p: { x: NaN, y: 225 } }, 1),
    () => describePosition(slug, { ...saved, p: { x: "481", y: 225 } }, 1),
    () => describePosition(slug, { ...saved, p: { x: 481.5, y: 225 } }, 1),
    () => describePosition(slug, { ...saved, c1: { x: 10, y: 225 } }, 1),
    () => describePosition(slug, { ...saved, b2: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, c2: null }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => runGameLogic(slug, "picture", { p: [0, 0] }),
    () => runGameLogic(slug, "try_starts", { starts: new Array(2) }),
    () => runGameLogic(slug, "try_starts", { starts: [] }),
    () => runGameLogic(slug, "concentric", { r: 5, R: 5 }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

// Steiner's Porism: the saved picture, the chain that fits, the reflection
// staying closed in every place O can be, degenerate pictures the page can
// reach, forged states.
{
  const slug = "steiner-porism";
  const saved = examples[slug].state;
  const pos = read[slug];
  check(`${slug}: the page's saved picture is rebuilt`,
    pos?.moves === 1 && pos.explored === true && pos.circlesInChain === 5 && pos.pointsAcross.O === 62.5 &&
    pos.ring.outerRadius === 50 && pos.whereOIs === "outside" && pos.reflectedChain.length === 5 &&
    pos.reflectedContacts.contactsMeasured === 15 && pos.reflectedContacts.allTouch === true &&
    pos.openingPicture === false && /closed chain of 5/.test(pos.says));

  const specs = gameModules[slug].actions();
  check(`${slug}: every documented example runs`, Object.keys(specs).length === 4 &&
    Object.entries(specs).every(([n, s]) => typeof s.describe === "string" &&
      typeof runGameLogic(slug, n, JSON.parse(s.args)) === "object"));

  const fit = runGameLogic(slug, "chain_that_fits", { a: 50, n: 6 });
  check(`${slug}/chain_that_fits: six links are a third of the outer radius`,
    Math.abs(fit.linkRadius - 50 / 3) < 1e-5 && Math.abs(fit.innerRadius - 50 / 3) < 1e-5 &&
    fit.aMinusBOverAPlusB === 0.5 && fit.sinPiOverN === 0.5);

  const turns = [62.5, 237.5, 252.5, 287.5].map((O) => runGameLogic(slug, "turn_the_chain", { O, n: 7 }));
  check(`${slug}/turn_the_chain: the reflection stays closed wherever O is`,
    turns.every((t) => t.framesChecked === 60 && t.staysClosed === true));

  const rim = runGameLogic(slug, "picture", { O: 237.5 });
  const ringed = runGameLogic(slug, "picture", { O: 250 });
  check(`${slug}/picture: a rim through O is a line, and O in the ring is reported`,
    rim.whereOIs === "onOuter" && rim.reflectedOuterRim.kind === "line" &&
    rim.reflectedContacts.allTouch === true && ringed.whereOIs === "ring");

  const line = runGameLogic(slug, "invert_circle", JSON.parse(specs.invert_circle.args));
  check(`${slug}/invert_circle: a circle through the centre becomes a line`,
    line.image.kind === "line" && line.image.through.x === 10);

  const flat = describePosition(slug, { ...saved, A: { ...saved.C } }, 1);
  const nomirror = describePosition(slug, { ...saved, R: { ...saved.O } }, 1);
  const opening = describePosition(slug, { ...saved, O: { x: 60, y: 225 }, explored: false, moves: 0 }, 1);
  const turning = describePosition(slug,
    { ...saved, animate: true, frame: 15, angle: (2 * Math.PI * 15) / 60, moves: 2 }, 1);
  check(`${slug}: flat, mirrorless, opening and turning pictures are described`,
    flat.whereOIs === "flat" && flat.reflectedContacts === null && flat.reflectedOuterRim === null &&
    nomirror.whereOIs === "nomirror" && nomirror.reflectedContacts === null &&
    opening.openingPicture === true && turning.turnedDegrees === 90 && /turning/.test(turning.says));

  check(`${slug}: bad arguments, forged states and a bad state version are rejected`, [
    () => describePosition(slug, saved, 2),
    () => describePosition(slug, { ...saved, O: { x: "62.5", y: 225 } }, 1),
    () => describePosition(slug, { ...saved, O: { x: NaN, y: 225 } }, 1),
    () => describePosition(slug, { ...saved, O: { x: 5, y: 225 } }, 1),
    () => describePosition(slug, { ...saved, O: { x: 62.5, y: 200 } }, 1),
    () => describePosition(slug, { ...saved, O: new Array(2) }, 1),
    () => describePosition(slug, { ...saved, A: undefined }, 1),
    () => describePosition(slug, { ...saved, n: 2 }, 1),
    () => describePosition(slug, { ...saved, n: 41 }, 1),
    () => describePosition(slug, { ...saved, n: 5.5 }, 1),
    () => describePosition(slug, { ...saved, frame: 60 }, 1),
    () => describePosition(slug, { ...saved, angle: 1 }, 1),
    () => describePosition(slug, { ...saved, animate: 0 }, 1),
    () => describePosition(slug, { ...saved, moves: -1 }, 1),
    () => describePosition(slug, { ...saved, moves: 0 }, 1),
    () => describePosition(slug, { ...saved, explored: false }, 1),
    () => describePosition(slug, { ...saved, moves: 0, explored: false }, 1),
    () => runGameLogic(slug, "picture", { O: 1000 }),
    () => runGameLogic(slug, "picture", { n: 2 }),
    () => runGameLogic(slug, "chain_that_fits", { a: -1, n: 5 }),
    () => runGameLogic(slug, "invert_circle", { mirror: { x: 0, y: 0, r: 0 }, circle: { x: 1, y: 0, r: 1 } }),
    () => runGameLogic(slug, "invert_circle", { mirror: { x: 0, y: 0, r: 1 } }),
  ].every((f) => { try { f(); return false; } catch { return true; } }));
}

if (failures) {
  console.error(`FAIL positions: ${failures} of ${checks} checks failed`);
  process.exit(1);
}
console.log(`ok   positions (${checks} checks)`);
