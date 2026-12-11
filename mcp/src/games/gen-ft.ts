/*
 * run_game_logic actions and saved-position reader for Genetic Frogs and
 * Toads.
 *
 * Everything is computed with the game's real core
 * (gen-ft/gen-ft-core.js, copied into src/generated/cores/ at build time as
 * cores["gen-ft"]). The applet breeds guesses for the Toads and Frogs puzzle:
 * square 0 is the leftmost of M toads, a hole and N frogs, and a chromosome is
 * a string of move numbers where gene i means "make the legal move starting
 * on square i". Its fitness is how many legal moves the string makes from the
 * opening row; genes that cannot move are ballast. A generation of ten is
 * kept sorted by fitness, parents are drawn by roulette with weights equal to
 * their fitness, cut at one shared point and spliced, and a child is
 * sometimes rotated or has one gene replaced. The "best" policy keeps the
 * best chromosome and refills the other nine; the "worst" policy replaces the
 * two weakest. Every solution takes exactly MN + M + N moves, and the
 * applet's chromosome is 10MN + M + N + 5 genes long. The core replaces
 * Math.random with a seeded linear congruential generator, so a run is
 * decided by its seed. See _shared.ts for the module shape.
 */

import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

type Policy = "best" | "worst";

interface Chromosome {
  genes: number[];
  fitness: number;
  finished?: boolean;
}

interface FtState {
  frogs: number;
  toads: number;
  policy: Policy;
  seed: number;
  generation: number;
  steps: number;
  population: Chromosome[];
  solved: boolean;
}

interface Target { to: number; jump: boolean; }

interface SolvedRow { index: number; cells: number[]; moves: number; won: boolean; }

interface FtCoreType {
  EMPTY: number; FROG: number; TOAD: number;
  POPULATION: number; MIN_COUNT: number; MAX_COUNT: number; DEFAULT_COUNT: number; DEFAULT_SEED: number;
  boardStart(frogs: number, toads: number): number[];
  boardTarget(cells: number[], i: number): Target | null;
  boardMove(cells: number[], i: number): number[] | null;
  legalMoves(cells: number[]): number[];
  boardWon(cells: number[], frogs: number, toads: number): boolean;
  boardStuck(cells: number[]): boolean;
  minimum(frogs: number, toads: number): number;
  chromosomeLength(frogs: number, toads: number): number;
  start(options?: { frogs?: number; toads?: number; seed?: number; policy?: string }): FtState;
  step(state: FtState): FtState;
  advance(state: FtState, n: number): FtState;
  reset(state: FtState): FtState;
  restart(state: FtState, frogs: number, toads: number): FtState;
  setPolicy(state: FtState, policy: string): FtState;
  board(state: FtState): { cells: number[]; moves: number; won: boolean };
  solution(state: FtState): SolvedRow | null;
  result(state: FtState): string | null;
  describe(state: FtState): string;
}

/* Cast through Record so this typechecks before and after the registry has the core. */
const core = (): FtCoreType => {
  const entry = (cores as unknown as Record<string, { GenFtCore: FtCoreType } | undefined>)["gen-ft"];
  if (!entry?.GenFtCore) {
    throw new Error(
      'the generated cores have no "gen-ft" entry yet: add ' +
      '"gen-ft/gen-ft-core.js": ["GenFtCore"] to scripts/build-index.mjs and rebuild',
    );
  }
  return entry.GenFtCore;
};

const isPlain = (v: unknown): v is Json => !!v && typeof v === "object" && !Array.isArray(v);
const r2 = (v: number): number => Math.round(v * 100) / 100;

/** The row as the page draws it: F for a frog, T for a toad, _ for the hole. */
function cellsText(C: FtCoreType, cells: number[]): string {
  return cells.map((v) => (v === C.FROG ? "F" : v === C.TOAD ? "T" : "_")).join("");
}

/** The goal row: toads where the frogs started, and the other way round. */
function goalRow(C: FtCoreType, frogs: number, toads: number): string {
  return cellsText(C, C.boardStart(frogs, toads).slice().reverse());
}

interface Move { square: number; to: number; jump: boolean; }

/** Replay a gene string the way the core's evaluate() does, keeping the moves it made. */
function replay(C: FtCoreType, frogs: number, toads: number, genes: number[]) {
  let cells = C.boardStart(frogs, toads);
  const moves: Move[] = [];
  const skipped: number[] = [];
  for (const gene of genes) {
    const target = C.boardTarget(cells, gene);
    const next = target ? C.boardMove(cells, gene) : null;
    if (!target || !next) {
      skipped.push(gene);
      continue;
    }
    moves.push({ square: gene, to: target.to, jump: target.jump });
    cells = next;
  }
  return { cells, moves, skipped, won: C.boardWon(cells, frogs, toads) };
}

/* ---------------------------------------------------------------- actions */

function argWhole(args: Json, key: string, min: number, max: number, fallback?: number): number {
  const v = num(args, key, fallback);
  if (!Number.isInteger(v) || v < min || v > max) {
    throw new Error(`argument "${key}" must be a whole number from ${min} to ${max}, got ${JSON.stringify(args[key])}`);
  }
  return v;
}

function argPolicy(args: Json): Policy {
  const v = args.policy;
  if (v === undefined || v === null) return "best";
  if (v !== "best" && v !== "worst") {
    throw new Error(`argument "policy" must be "best" or "worst", got ${JSON.stringify(v)}`);
  }
  return v;
}

export function actions(): GameActions {
  return {
    evolve: {
      describe:
        "Breed guesses for Toads and Frogs with the core: start a generation from `frogs` and `toads` (1 to 5 each), `seed` and `policy` (\"best\" keeps the best chromosome and refills the rest, \"worst\" replaces the two weakest), then run `steps` evolutionary steps (0 to 1000). Returns the generation reached, the seed now, every chromosome's fitness, the best guess's fitness and row, and the solution's move count once one appears. The core uses a seeded linear congruential generator instead of Math.random, so the same arguments replay the same run.",
      args: '{ "frogs": 3, "toads": 3, "seed": 20260610, "policy": "best", "steps": 5 }',
      run: (args) => {
        const C = core();
        const frogs = argWhole(args, "frogs", C.MIN_COUNT, C.MAX_COUNT, C.DEFAULT_COUNT);
        const toads = argWhole(args, "toads", C.MIN_COUNT, C.MAX_COUNT, C.DEFAULT_COUNT);
        const seed = argWhole(args, "seed", 0, 0xffffffff, C.DEFAULT_SEED);
        const steps = argWhole(args, "steps", 0, 1000, 0);
        let s = C.start({ frogs, toads, seed, policy: argPolicy(args) });
        s = C.advance(s, steps);
        const best = C.board(s);
        const sol = s.solved ? C.solution(s) : null;
        return {
          frogs,
          toads,
          policy: s.policy,
          startingSeed: seed,
          seed: s.seed,
          generation: s.generation,
          steps: s.steps,
          solved: s.solved,
          minimumMoves: C.minimum(frogs, toads),
          chromosomeLength: C.chromosomeLength(frogs, toads),
          populationFitness: s.population.map((c) => c.fitness),
          best: {
            fitness: s.population[0].fitness,
            geneCount: s.population[0].genes.length,
            movesMade: best.moves,
            row: cellsText(C, best.cells),
          },
          solution: sol
            ? { index: sol.index, moves: sol.moves, geneCount: s.population[sol.index].genes.length, row: cellsText(C, sol.cells) }
            : null,
          description: C.describe(s),
          note:
            "Fitness counts the legal moves a gene string makes from the opening row; genes that cannot move are ballast. " +
            "The shortest solution is MN + M + N moves, and the applet's chromosome is 10MN + M + N + 5 genes. " +
            "The seed returned is the generator's state after the run, not the one it started from.",
        };
      },
    },

    decode_genes: {
      describe:
        "Replay a gene string on `frogs` frogs and `toads` toads with the core (square 0 is leftmost; gene i means \"make the legal move starting on square i\"). Returns each gene that made a move with its landing square and whether it jumped, the fitness as legal moves made, the ballast genes, the row reached, and the moves still legal there.",
      args: '{ "frogs": 3, "toads": 3, "genes": [2, 4, 3, 5, 1] }',
      run: (args) => {
        const C = core();
        const frogs = argWhole(args, "frogs", C.MIN_COUNT, C.MAX_COUNT, C.DEFAULT_COUNT);
        const toads = argWhole(args, "toads", C.MIN_COUNT, C.MAX_COUNT, C.DEFAULT_COUNT);
        const maxGene = frogs + toads;
        const raw = args.genes;
        if (!Array.isArray(raw) || raw.length === 0 || raw.length > 500) {
          throw new Error('argument "genes" must be an array of 1 to 500 move numbers');
        }
        const genes = raw.map((g, i) => {
          if (typeof g !== "number" || !Number.isInteger(g) || g < 0 || g > maxGene) {
            throw new Error(`genes[${i}] must be a whole number from 0 to ${maxGene}, got ${JSON.stringify(g)}`);
          }
          return g;
        });
        const r = replay(C, frogs, toads, genes);
        return {
          frogs,
          toads,
          genes: genes.length,
          fitness: r.moves.length,
          minimumMoves: C.minimum(frogs, toads),
          moves: r.moves,
          ballastGenes: r.skipped.length,
          startRow: cellsText(C, C.boardStart(frogs, toads)),
          goalRow: goalRow(C, frogs, toads),
          row: cellsText(C, r.cells),
          won: r.won,
          legalMovesNow: C.legalMoves(r.cells),
          stuck: C.boardStuck(r.cells),
          note: "A gene that cannot move is skipped, exactly as the core's fitness replay does; it is ballast, not a move.",
        };
      },
    },
  };
}

/* ------------------------------------------------------ saved positions */

function savedWhole(
  v: unknown,
  what: string,
  min: number,
  max: number,
  bad: (why: string) => never,
): number {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) {
    bad(`${what} must be a whole number from ${min} to ${max}, got ${JSON.stringify(v)}`);
  }
  return v;
}

function savedCount(C: FtCoreType, v: unknown, what: string, bad: (why: string) => never): number {
  return savedWhole(v, what, C.MIN_COUNT, C.MAX_COUNT, bad);
}

function savedGenes(
  C: FtCoreType,
  v: unknown,
  what: string,
  maxGene: number,
  bad: (why: string) => never,
): number[] {
  if (!Array.isArray(v) || v.length === 0) bad(`${what} must be a non-empty array of move numbers`);
  const genes = (v as unknown[]).map((g, i) => {
    if (typeof g !== "number" || !Number.isInteger(g) || g < 0 || g > maxGene) {
      bad(`${what}[${i}] must be a whole number from 0 to ${maxGene}, got ${JSON.stringify(g)}`);
    }
    return g;
  });
  return genes;
}

/** The watch mode the fixture and the page save: the best genes plus every fitness. */
function watchPosition(C: FtCoreType, state: Json) {
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved Genetic Frogs and Toads position: ${why}`);
  };
  const frogs = savedCount(C, state.frogs, '"frogs"', bad);
  const toads = savedCount(C, state.toads, '"toads"', bad);
  const policy = state.policy;
  if (policy !== "best" && policy !== "worst") {
    bad(`"policy" must be "best" or "worst", got ${JSON.stringify(policy)}`);
  }
  const seed = savedWhole(state.seed, '"seed"', 0, 0xffffffff, bad);
  const generation = savedWhole(state.generation, '"generation"', 1, 1e9, bad);
  const steps = savedWhole(state.steps, '"steps"', 0, 1e9, bad);
  const solved = state.solved;
  if (typeof solved !== "boolean") bad(`"solved" must be true or false, got ${JSON.stringify(solved)}`);

  const min = C.minimum(frogs, toads);
  const length = C.chromosomeLength(frogs, toads);
  const maxGene = frogs + toads;

  const best = state.best;
  if (!isPlain(best)) bad(`"best" must be an object with genes and fitness, got ${JSON.stringify(best)}`);
  const genes = savedGenes(C, best.genes, '"best.genes"', maxGene, bad);
  const fitness = savedWhole(best.fitness, '"best.fitness"', 0, min, bad);
  const r = replay(C, frogs, toads, genes);
  if (r.moves.length !== fitness) {
    bad(`"best.fitness" is ${fitness} but replaying "best.genes" with the core makes ${r.moves.length} legal moves`);
  }
  // A solved generation has its best chromosome shortened to the genes that moved.
  if (solved ? genes.length !== r.moves.length : genes.length !== length) {
    bad(
      solved
        ? `"best.genes" must be shortened to the ${r.moves.length} genes that moved once the puzzle is solved, got ${genes.length}`
        : `"best.genes" must be ${length} move numbers (10MN + M + N + 5), got ${genes.length}`,
    );
  }

  const list = state.fitness;
  // A solved generation stops filling as soon as a solution appears, so it can hold fewer than POPULATION.
  if (!Array.isArray(list) || list.length < 1 || list.length > C.POPULATION) {
    bad(`"fitness" must list 1 to ${C.POPULATION} chromosomes, got ${Array.isArray(list) ? list.length : JSON.stringify(list)}`);
  }
  const populationFitness = (list as unknown[]).map((f, i) => savedWhole(f, `"fitness"[${i}]`, 0, min, bad));
  for (let i = 1; i < populationFitness.length; i++) {
    if (populationFitness[i] > populationFitness[i - 1]) {
      bad(`"fitness" must run from best to worst, but ${populationFitness[i - 1]} comes before ${populationFitness[i]}`);
    }
  }
  if (populationFitness[0] !== fitness) {
    bad(`"best.fitness" ${fitness} is not the first of "fitness" (${populationFitness[0]})`);
  }

  const savedSolution = state.solution;
  if (solved && savedSolution === undefined) bad('"solution" must be saved once the puzzle is solved');
  if (!solved && savedSolution !== undefined) bad('"solution" should not be saved before the puzzle is solved');
  let solution: { moves: number; geneCount: number; row: string } | null = null;
  if (savedSolution !== undefined) {
    if (!isPlain(savedSolution)) bad(`"solution" must be an object with genes and moves, got ${JSON.stringify(savedSolution)}`);
    const sgenes = savedGenes(C, savedSolution.genes, '"solution.genes"', maxGene, bad);
    const sr = replay(C, frogs, toads, sgenes);
    if (!sr.won || sr.moves.length !== min) {
      bad(`"solution.genes" must solve the puzzle in the minimum ${min} moves, but replaying it makes ${sr.moves.length} moves and ${sr.won ? "reaches" : "does not reach"} the goal`);
    }
    const moves = savedWhole(savedSolution.moves, '"solution.moves"', 0, min, bad);
    if (moves !== sr.moves.length) bad(`"solution.moves" is ${moves} but replaying "solution.genes" makes ${sr.moves.length}`);
    solution = { moves: sr.moves.length, geneCount: sgenes.length, row: cellsText(C, sr.cells) };
  }

  const total = populationFitness.reduce((a, b) => a + b, 0);
  return {
    mode: "watch",
    frogs,
    toads,
    squares: frogs + toads + 1,
    startRow: cellsText(C, C.boardStart(frogs, toads)),
    goalRow: goalRow(C, frogs, toads),
    minimumMoves: min,
    chromosomeLength: length,
    policy,
    seed,
    generation,
    steps,
    solved,
    best: {
      fitness,
      geneCount: genes.length,
      movesMade: r.moves.length,
      moves: r.moves,
      ballastGenes: r.skipped.length,
      row: cellsText(C, r.cells),
      reachedGoal: r.won,
    },
    population: {
      size: populationFitness.length,
      bestFitness: Math.max(...populationFitness),
      worstFitness: Math.min(...populationFitness),
      averageFitness: r2(total / populationFitness.length),
      fitness: populationFitness,
    },
    solution,
    description:
      solved && solution
        ? `A solution appeared at generation ${generation}: ${solution.moves} moves, exactly the minimum ${min}.`
        : `Generation ${generation}: the best of ${populationFitness.length} chromosomes makes ${fitness} legal moves; the puzzle needs ${min}.`,
    note:
      "The saved state keeps only the best chromosome's genes and every chromosome's fitness, so the rest of the population cannot be rebuilt. " +
      "The seed is the generator's state after the saved step; the core replays the best guess exactly from its genes.",
  };
}

/** Puzzle mode: the row the player is solving by hand, and the squares played. */
function puzzlePosition(C: FtCoreType, state: Json) {
  const bad: (why: string) => never = (why) => {
    throw new Error(`saved Genetic Frogs and Toads position: ${why}`);
  };
  const frogs = savedCount(C, state.frogs, '"frogs"', bad);
  const toads = savedCount(C, state.toads, '"toads"', bad);
  const n = frogs + toads + 1;
  const min = C.minimum(frogs, toads);
  const cells = state.cells;
  if (!Array.isArray(cells) || cells.length !== n) {
    bad(`"cells" must be the ${n} squares of the row, got ${Array.isArray(cells) ? cells.length : JSON.stringify(cells)}`);
  }
  (cells as unknown[]).forEach((v, i) => {
    if (v !== C.EMPTY && v !== C.FROG && v !== C.TOAD) {
      bad(`"cells"[${i}] must be ${C.EMPTY} (hole), ${C.FROG} (frog) or ${C.TOAD} (toad), got ${JSON.stringify(v)}`);
    }
  });
  const row = cells as number[];
  const count = (what: number): number => row.filter((v) => v === what).length;
  if (count(C.FROG) !== frogs || count(C.TOAD) !== toads || count(C.EMPTY) !== 1) {
    bad(`"cells" must hold ${frogs} frogs, ${toads} toads and one hole`);
  }

  const history = state.moves;
  if (!Array.isArray(history)) bad(`"moves" must be the squares played, in order, got ${JSON.stringify(history)}`);
  if ((history as unknown[]).length > min) bad(`"moves" has more than the ${min} moves any solution takes`);
  let reached = C.boardStart(frogs, toads);
  (history as unknown[]).forEach((m, k) => {
    if (typeof m !== "number" || !Number.isInteger(m) || m < 0 || m >= n) {
      bad(`"moves"[${k}] must be a square from 0 to ${n - 1}, got ${JSON.stringify(m)}`);
    }
    const next = C.boardMove(reached, m);
    if (!next) bad(`"moves"[${k}] = ${m} is not a legal move after ${k} moves`);
    else reached = next;
  });
  if (reached.join() !== row.join()) bad('"cells" is not the row reached by replaying "moves"');

  const won = C.boardWon(row, frogs, toads);
  return {
    mode: "puzzle",
    frogs,
    toads,
    squares: n,
    startRow: cellsText(C, C.boardStart(frogs, toads)),
    goalRow: goalRow(C, frogs, toads),
    minimumMoves: min,
    movesPlayed: (history as unknown[]).length,
    moves: history,
    row: cellsText(C, row),
    legalMoves: C.legalMoves(row),
    won,
    stuck: C.boardStuck(row),
    note: won
      ? `The row is solved in ${(history as unknown[]).length} moves, the minimum.`
      : "The row is not solved yet; legalMoves lists the squares that can move.",
  };
}

export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported Genetic Frogs and Toads state version ${stateVersion}`);
  if (!isPlain(state)) throw new Error("saved Genetic Frogs and Toads position must be an object");
  const mode = state.mode;
  if (mode !== undefined && mode !== "puzzle") {
    throw new Error(`saved Genetic Frogs and Toads position: "mode" must be absent or "puzzle", got ${JSON.stringify(mode)}`);
  }
  const C = core();
  return mode === "puzzle" ? puzzlePosition(C, state) : watchPosition(C, state);
}
