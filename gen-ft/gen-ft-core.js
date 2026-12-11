"use strict";

/*
 * Gen FT - Alexander Bogomolny's applet GenFT, from "Mathematics and Biology".
 *
 * The applet evolves solutions to the Toads and Frogs puzzle. A chromosome is
 * a string of move numbers: square 0 is the leftmost one and a gene i means
 * "make the legal move starting on square i". Fitness is how many legal moves
 * the string makes from the opening row; ballast moves after that are skipped.
 * A generation of ten chromosomes is sorted by fitness, and either the best
 * one is kept and the other nine replaced, or the two worst are replaced.
 * Parents are picked by roulette with weights equal to their fitness, cut at
 * one shared point, spliced, and sometimes rotated or have one gene replaced.
 *
 * Key idea behind the code: Toads and Frogs has at most two legal moves from
 * any position, and every solution takes exactly MN + M + N moves. The
 * applet's chromosome length is 10MN + M + N + 5, not "5 longer than needed"
 * as the page says; the test checks that and the page's other counts.
 *
 * No document, no window, one global. The position is plain data: numbers,
 * strings, arrays and plain objects only, so the page can hand it to Track and
 * to the tutor. Functions return new positions; they do not mutate their input.
 * Math.random is replaced by a seeded linear congruential generator so that
 * an exploration can be replayed; every other choice follows the bytecode.
 */
const GenFtCore = (() => {
  const EMPTY = 0;
  const FROG = 1;
  const TOAD = 2;
  const POPULATION = 10; // applet: GenLen
  const MIN_COUNT = 1;
  const MAX_COUNT = 5;
  const DEFAULT_COUNT = 3;
  const DEFAULT_SEED = 20260610;
  const MUTATE_CHANCE = 0.5; // applet: Cross(c1, c2, 0.5)
  const WORST_SHUFFLE_CHANCE = 0.1; // applet: ReplaceWorst()

  const clampCount = (n) =>
    Math.max(MIN_COUNT, Math.min(MAX_COUNT, Math.trunc(Number(n) || DEFAULT_COUNT)));

  /** A fresh row: N frogs, one hole, M toads. */
  function boardStart(frogs, toads) {
    const cells = [];
    for (let i = 0; i < frogs; i++) cells.push(FROG);
    cells.push(EMPTY);
    for (let i = 0; i < toads; i++) cells.push(TOAD);
    return cells;
  }

  /** FrogsAndToadsGame.CanMove(): where square i can go, and whether it jumps. */
  function boardTarget(cells, i) {
    if (cells[i] === TOAD) {
      if (i > 0 && cells[i - 1] === EMPTY) return { to: i - 1, jump: false };
      if (i > 1 && cells[i - 1] === FROG && cells[i - 2] === EMPTY) {
        return { to: i - 2, jump: true };
      }
    } else if (cells[i] === FROG) {
      if (i < cells.length - 1 && cells[i + 1] === EMPTY) return { to: i + 1, jump: false };
      if (i < cells.length - 2 && cells[i + 1] === TOAD && cells[i + 2] === EMPTY) {
        return { to: i + 2, jump: true };
      }
    }
    return null;
  }

  /** FrogsAndToadsGame.MakeMove(): a new row, or null if i cannot move. */
  function boardMove(cells, i) {
    const t = boardTarget(cells, i);
    if (!t) return null;
    const next = cells.slice();
    next[t.to] = cells[i];
    next[i] = EMPTY;
    return next;
  }

  /** The squares from which a move can be made. */
  function legalMoves(cells) {
    const out = [];
    for (let i = 0; i < cells.length; i++) if (boardTarget(cells, i)) out.push(i);
    return out;
  }

  /** FrogsAndToadsGame.Finished(). */
  function boardWon(cells, frogs, toads) {
    for (let i = 0; i < toads; i++) if (cells[i] !== TOAD) return false;
    for (let i = cells.length - frogs; i < cells.length; i++) if (cells[i] !== FROG) return false;
    return true;
  }

  /** No animal can move. */
  function boardStuck(cells) {
    return legalMoves(cells).length === 0;
  }

  /** The puzzle's shortest, and only, solution length. */
  function minimum(frogs, toads) {
    return frogs * toads + frogs + toads;
  }

  /** Applet SetGame(): 10 * MN + M + N + 5 genes. */
  function chromosomeLength(frogs, toads) {
    return POPULATION * frogs * toads + frogs + toads + 5;
  }

  /* The seeded generator stands in for Math.random. Only the seed is stored,
     so a saved position is still plain data. */
  function context(state) {
    const ctx = {
      frogs: state.frogs,
      toads: state.toads,
      seed: (Number(state.seed) >>> 0) || DEFAULT_SEED,
    };
    ctx.rand = () => {
      ctx.seed = (Math.imul(ctx.seed, 1664525) + 1013904223) >>> 0;
      return ctx.seed / 4294967296;
    };
    return ctx;
  }

  const copyChro = (c) => ({ genes: c.genes.slice(), fitness: c.fitness, finished: !!c.finished });
  const geneMax = (ctx) => ctx.frogs + ctx.toads;
  const randomGene = (ctx) => Math.floor(ctx.rand() * (geneMax(ctx) + 1)); // [0, M+N]

  /* A move in place, the way FrogsAndToadsGame.MakeMove works; used where the
     caller owns the row and thousands of replays must stay cheap. */
  function playMove(cells, i) {
    const t = boardTarget(cells, i);
    if (!t) return false;
    cells[t.to] = cells[i];
    cells[i] = EMPTY;
    return true;
  }

  /* GenFTChromosome.setFitness(): replay the genes, counting legal moves. */
  function evaluate(ctx, genes) {
    const cells = boardStart(ctx.frogs, ctx.toads);
    let fitness = 0;
    for (let k = 0; k < genes.length; k++) if (playMove(cells, genes[k])) fitness++;
    return { genes: genes.slice(), fitness, finished: boardWon(cells, ctx.frogs, ctx.toads) };
  }

  /** GenFTChromosome(int): random genes, then fitness. */
  function newChromosome(ctx, length) {
    const genes = [];
    for (let i = 0; i < length; i++) genes.push(randomGene(ctx));
    return evaluate(ctx, genes);
  }

  /** A random chromosome as GetTwoNewChromosomes makes it: not yet scored. */
  function rawChromosome(ctx, length) {
    const genes = [];
    for (let i = 0; i < length; i++) genes.push(randomGene(ctx));
    return { genes, fitness: 0, finished: false };
  }

  /** SortedVector.addElement(): descending fitness, with new ties in front. */
  function sortedAdd(pop, chro) {
    let at = pop.length;
    for (let i = 0; i < pop.length; i++) {
      if (chro.fitness >= pop[i].fitness) {
        at = i;
        break;
      }
    }
    pop.splice(at, 0, chro);
    return pop;
  }

  /** SortedVector.RouletteSelect(). A zero-fitness population selects null. */
  function roulette(pop, ctx) {
    let total = 0;
    for (const chro of pop) total += chro.fitness;
    const pick = ctx.rand() * total;
    let seen = 0;
    for (const chro of pop) {
      seen += chro.fitness;
      if (pick < seen) return chro;
    }
    return null;
  }

  /** RouletteSelectOtherThan(): draw again while it is the same object. */
  function rouletteOther(pop, ctx, first) {
    for (let guard = 0; guard < 64; guard++) {
      const pick = roulette(pop, ctx);
      if (!(pick === first && pick !== null)) return pick;
    }
    // A one-chromosome population would spin in the applet; pick another slot.
    return pop.length > 1 ? pop[1] : pop[0];
  }

  /** GenFTChromosome.Rotate(): shift genes i+1..j down, saving genes[i]. */
  function rotate(genes, ctx) {
    const len = genes.length;
    const i = Math.floor((ctx.rand() * len) / 2);
    const j = len - Math.floor((ctx.rand() * len) / 2) - 1;
    if (j <= i) return;
    const saved = genes[i];
    for (let k = i; k < j; k++) genes[k] = genes[k + 1];
    genes[j] = saved;
  }

  /** GenFTChromosome.Mutate(): replace one gene with a fresh random one. */
  function mutate(genes, ctx) {
    genes[Math.floor(ctx.rand() * genes.length)] = randomGene(ctx);
  }

  /** GenFTChromosome.Cross(): one shared cut, then optional rotate and mutation. */
  function cross(a, b, ctx) {
    const len = a.genes.length;
    if (len !== b.genes.length) return [null, null];
    const point = Math.floor(ctx.rand() * (len - 1));
    const first = a.genes.slice(0, point).concat(b.genes.slice(point));
    const second = b.genes.slice(0, point).concat(a.genes.slice(point));
    const kids = [first, second];
    for (let k = 0; k < 2; k++) {
      // One draw opens the block; rotate depends on the parents' fitness and
      // mutation gets its own draw only inside that block.
      if (ctx.rand() < MUTATE_CHANCE) {
        if (a.fitness === b.fitness) rotate(kids[k], ctx);
        if (ctx.rand() < MUTATE_CHANCE) mutate(kids[k], ctx);
      }
      kids[k] = evaluate(ctx, kids[k]);
    }
    return kids;
  }

  /** GenFTGeneration.GetTwoNewChromosomes(). */
  function twoNew(pop, ctx) {
    const length = pop.length ? pop[0].genes.length : chromosomeLength(ctx.frogs, ctx.toads);
    let a = roulette(pop, ctx);
    if (!a) a = rawChromosome(ctx, length); // unscored, as in the applet
    let b = rouletteOther(pop, ctx, a);
    if (!b) b = rawChromosome(ctx, length);
    return cross(a, b, ctx);
  }

  /** GenFTGeneration.ReplaceButBest(): keep chromosome 0, refill the rest. */
  function replaceBest(pop, ctx) {
    const next = [copyChro(pop[0])];
    let finished = false;
    for (let i = 1; i < pop.length; ) {
      const kids = twoNew(pop, ctx);
      if (!kids[0] || !kids[1]) break;
      sortedAdd(next, kids[0]);
      finished = !!kids[0].finished;
      i++;
      if (i >= pop.length) break;
      sortedAdd(next, kids[1]);
      i++;
      finished = finished || !!kids[1].finished;
      if (finished) break;
    }
    return { population: next, finished };
  }

  /** GenFTGeneration.ReplaceWorst(): remove two and insert two children. */
  function replaceWorst(pop, ctx) {
    const next = pop.map(copyChro);
    const size = next.length;
    let i = size - 1;
    let j = size - 2;
    if (ctx.rand() < WORST_SHUFFLE_CHANCE) {
      i = Math.floor(ctx.rand() * (size - 1)) + 1;
      j = Math.floor(ctx.rand() * (size - 2)) + 1;
    }
    const kids = twoNew(next, ctx);
    if (!kids[0] || !kids[1]) return { population: next, finished: false };
    next.splice(i, 1);
    sortedAdd(next, kids[0]);
    next.splice(j, 1);
    sortedAdd(next, kids[1]);
    return { population: next, finished: !!kids[0].finished || !!kids[1].finished };
  }

  /** GenFTChromosome.Shorten(): keep only genes that made a legal move. */
  function shorten(genes, ctx) {
    const cells = boardStart(ctx.frogs, ctx.toads);
    const kept = [];
    for (const gene of genes) if (playMove(cells, gene)) kept.push(gene);
    return kept;
  }

  function shortenBest(pop, ctx) {
    if (!pop.length) return pop;
    const best = pop[0];
    return [{ ...best, genes: shorten(best.genes, ctx) }, ...pop.slice(1).map(copyChro)];
  }

  /** The row reached by replaying a chromosome's genes. */
  function rowOf(state, chro) {
    const cells = boardStart(state.frogs, state.toads);
    let moves = 0;
    for (const gene of (chro?.genes ?? [])) if (playMove(cells, gene)) moves++;
    return { cells, moves, won: boardWon(cells, state.frogs, state.toads) };
  }

  /** The row reached by replaying the best chromosome's genes. */
  function board(state) {
    return rowOf(state, state.population[0]);
  }

  /**
   * The first finished chromosome, with its row. The applet's ShortenBest
   * trims chromosome 0 even when the solved one sits elsewhere, so this can
   * be a different entry.
   */
  function solution(state) {
    const index = state.population.findIndex((c) => c.finished);
    if (index < 0) return null;
    return { index, ...rowOf(state, state.population[index]) };
  }

  /** Applet SetGame(): a new, sorted generation. */
  function newGeneration(ctx) {
    const length = chromosomeLength(ctx.frogs, ctx.toads);
    const pop = [];
    for (let i = 0; i < POPULATION; i++) sortedAdd(pop, newChromosome(ctx, length));
    return pop;
  }

  function assemble(ctx, extra) {
    return {
      frogs: ctx.frogs,
      toads: ctx.toads,
      policy: extra.policy,
      seed: ctx.seed,
      generation: extra.generation,
      steps: extra.steps,
      population: extra.population,
      solved: extra.solved,
    };
  }

  function start(options = {}) {
    const policy = options.policy === "worst" ? "worst" : "best";
    const ctx = context({
      frogs: clampCount(options.frogs),
      toads: clampCount(options.toads),
      seed: options.seed ?? DEFAULT_SEED,
    });
    const population = newGeneration(ctx);
    return assemble(ctx, {
      policy, population, generation: 1, steps: 0,
      // The applet's bFinished starts false: only a replacement that
      // produces a finished chromosome marks the generation solved.
      solved: false,
    });
  }

  /** One applet evolutionary step: Replace(1), then ShortenBest on a solution. */
  function step(state) {
    if (state.solved) return state;
    const ctx = context(state);
    const pop = state.population.map(copyChro);
    const result = state.policy === "worst" ? replaceWorst(pop, ctx) : replaceBest(pop, ctx);
    const population = result.finished ? shortenBest(result.population, ctx) : result.population;
    return assemble(ctx, {
      policy: state.policy,
      population,
      generation: state.generation + 1,
      steps: state.steps + 1,
      solved: result.finished,
    });
  }

  /** Applet MakeStep(n): stop at the first finished chromosome. */
  function advance(state, n) {
    let next = state;
    for (let i = 0; i < n && !next.solved; i++) next = step(next);
    return next;
  }

  /** Applet Reset(): same settings, a fresh generation from a new seed. */
  function reset(state) {
    const ctx = context(state);
    ctx.seed = Math.floor(ctx.rand() * 4294967296) >>> 0 || 1;
    const population = newGeneration(ctx);
    return assemble(ctx, {
      policy: state.policy, population, generation: 1, steps: 0,
      solved: false,
    });
  }

  /** Applet Restart(left, right): new puzzle size, fresh generation. */
  function restart(state, frogs, toads) {
    return reset({ ...state, frogs: clampCount(frogs), toads: clampCount(toads) });
  }

  /** The Best/Worst checkboxes: the policy is read at the next step. */
  function setPolicy(state, policy) {
    return { ...state, policy: policy === "worst" ? "worst" : "best" };
  }

  /** A short status line. "done" tells Track that this demonstration finished. */
  function result(state) {
    return state.solved ? "done" : null;
  }

  function describe(state) {
    const best = state.population[0];
    const row = board(state);
    if (state.solved) {
      return `A solution appeared at generation ${state.generation}: ${row.moves} moves, exactly the minimum ${minimum(state.frogs, state.toads)}. The extra genes were trimmed away.`;
    }
    return `Generation ${state.generation}: best of ${state.population.length} chromosomes makes ${best.fitness} legal moves; the puzzle needs ${minimum(state.frogs, state.toads)}.`;
  }

  return {
    EMPTY, FROG, TOAD, POPULATION, MIN_COUNT, MAX_COUNT, DEFAULT_COUNT, DEFAULT_SEED,
    boardStart, boardTarget, boardMove, legalMoves, boardWon, boardStuck, minimum,
    chromosomeLength, start, step, advance, reset, restart, setPolicy, board,
    solution, result, describe,
  };
})();
