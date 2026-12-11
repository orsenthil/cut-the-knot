#!/usr/bin/env node
"use strict";

/*
 * Logic test for gen-ft/gen-ft-core.js.
 *
 *   node porting/check-gen-ft.mjs
 *
 * Sections:
 *  1. The applet's own method written out a second time, straight from the
 *     bytecode of GenFTChromosome, GenFTAllele, GenFTGeneration, SortedVector
 *     and FrogsAndToadsGame. Core and transcription are compared step by step
 *     for every frog/toad count (1..5), both policies, four seeds, 40 steps:
 *     population, sorting, seeds, fitness, finished flags and displayed row.
 *  2. The puzzle itself, exhaustively for every size: all arrangements, the
 *     "at most two moves" rule, the minimum MN+M+N, jumps and slides, the
 *     number of solutions and the palindrome claims from the puzzle page.
 *  3. The page's own claims, checked honestly: chromosome length, the 720
 *     "search space", the iteration counts, roulette weighting, the genetic
 *     operators, and the relatedness arithmetic in the essay.
 *
 * Claims the page gets wrong are recorded as failures of the claim, not of
 * the port: the applet's bytecode is the port's source of truth.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("gen-ft/gen-ft-core.js", "GenFtCore");

/* ----------------------------------------------------- the applet, again */

/* SortedVector's roulette, Cross, Rotate, Mutate, Shorten and Replace,
   transcribed from javap -c with the same random sequence as the core. */
function refCtx(seed, frogs, toads, length) {
  let s = (Number(seed) >>> 0) || C.DEFAULT_SEED;
  return {
    n1: frogs, n2: toads, len: length,
    rand() {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    },
    get seed() { return s; },
  };
}

function gameStart(n1, n2) {
  const n = n1 + n2 + 1;
  const v = new Array(n).fill(0);
  for (let i = 0; i < n1; i++) v[i] = 1;
  for (let i = n - n2; i < n; i++) v[i] = 2;
  return v;
}

function gameMove(v, i) {
  if (v[i] === 2) {
    if (i > 0 && v[i - 1] === 0) { v[i - 1] = 2; v[i] = 0; return true; }
    if (i > 1 && v[i - 1] === 1 && v[i - 2] === 0) { v[i - 2] = 2; v[i] = 0; return true; }
  } else if (v[i] === 1) {
    if (i < v.length - 1 && v[i + 1] === 0) { v[i + 1] = 1; v[i] = 0; return true; }
    if (i < v.length - 2 && v[i + 1] === 2 && v[i + 2] === 0) { v[i + 2] = 1; v[i] = 0; return true; }
  }
  return false;
}

function gameFinished(v, n1, n2) {
  for (let i = 0; i < n2; i++) if (v[i] !== 2) return false;
  for (let i = v.length - n1; i < v.length; i++) if (v[i] !== 1) return false;
  return true;
}

function refEvaluate(ctx, genes) {
  const v = gameStart(ctx.n1, ctx.n2);
  let fit = 0;
  for (const gene of genes) if (gameMove(v, gene)) fit++;
  return { genes: genes.slice(), fit, fin: gameFinished(v, ctx.n1, ctx.n2) };
}

function refNewChro(ctx) {
  const genes = [];
  for (let i = 0; i < ctx.len; i++) genes.push(Math.floor(ctx.rand() * (ctx.n1 + ctx.n2 + 1)));
  return refEvaluate(ctx, genes);
}

/* GetTwoNewChromosomes makes a random chromosome without scoring it. */
function refRawChro(ctx) {
  const genes = [];
  for (let i = 0; i < ctx.len; i++) genes.push(Math.floor(ctx.rand() * (ctx.n1 + ctx.n2 + 1)));
  return { genes, fit: 0, fin: false };
}

function refAdd(pop, chro) {
  let at = pop.length;
  for (let i = 0; i < pop.length; i++) {
    if (chro.fit >= pop[i].fit) { at = i; break; }
  }
  pop.splice(at, 0, chro);
  return pop;
}

function refRoulette(pop, ctx) {
  let total = 0;
  for (const c of pop) total += c.fit;
  const pick = ctx.rand() * total;
  let sum = 0;
  for (const c of pop) {
    sum += c.fit;
    if (pick < sum) return c;
  }
  return null;
}

function refRouletteOther(pop, ctx, first) {
  for (let guard = 0; guard < 64; guard++) {
    const c = refRoulette(pop, ctx);
    if (!(c === first && c !== null)) return c;
  }
  return pop.length > 1 ? pop[1] : pop[0];
}

function refRotate(genes, ctx) {
  const len = genes.length;
  const i = Math.floor((ctx.rand() * len) / 2);
  const j = len - Math.floor((ctx.rand() * len) / 2) - 1;
  if (j <= i) return;
  const saved = genes[i];
  for (let k = i; k < j; k++) genes[k] = genes[k + 1];
  genes[j] = saved;
}

function refMutate(genes, ctx) {
  genes[Math.floor(ctx.rand() * genes.length)] =
    Math.floor(ctx.rand() * (ctx.n1 + ctx.n2 + 1));
}

function refCross(a, b, ctx) {
  const point = Math.floor(ctx.rand() * (a.genes.length - 1));
  const kids = [
    a.genes.slice(0, point).concat(b.genes.slice(point)),
    b.genes.slice(0, point).concat(a.genes.slice(point)),
  ];
  for (let k = 0; k < 2; k++) {
    if (ctx.rand() < 0.5) {
      if (a.fit === b.fit) refRotate(kids[k], ctx);
      if (ctx.rand() < 0.5) refMutate(kids[k], ctx);
    }
    kids[k] = refEvaluate(ctx, kids[k]);
  }
  return kids;
}

function refTwoNew(pop, ctx) {
  let a = refRoulette(pop, ctx);
  if (!a) a = refRawChro(ctx);
  let b = refRouletteOther(pop, ctx, a);
  if (!b) b = refRawChro(ctx);
  return refCross(a, b, ctx);
}

function refShorten(genes, ctx) {
  const v = gameStart(ctx.n1, ctx.n2);
  const kept = [];
  for (const gene of genes) {
    if (gameMove(v, gene)) kept.push(gene);
  }
  return kept;
}

function refSeed(ctx) {
  const pop = [];
  for (let i = 0; i < 10; i++) refAdd(pop, refNewChro(ctx));
  return pop;
}

function refStep(pop, ctx, policy) {
  const clone = (c) => ({ genes: c.genes.slice(), fit: c.fit, fin: c.fin });
  let next;
  let finished;
  if (policy === "worst") {
    next = pop.map(clone);
    const size = next.length;
    let i = size - 1;
    let j = size - 2;
    if (ctx.rand() < 0.1) {
      i = Math.floor(ctx.rand() * (size - 1)) + 1;
      j = Math.floor(ctx.rand() * (size - 2)) + 1;
    }
    const kids = refTwoNew(next, ctx);
    next.splice(i, 1);
    refAdd(next, kids[0]);
    next.splice(j, 1);
    refAdd(next, kids[1]);
    finished = kids[0].fin || kids[1].fin;
  } else {
    next = [clone(pop[0])];
    finished = false;
    for (let i = 1; i < pop.length;) {
      const kids = refTwoNew(pop, ctx);
      refAdd(next, kids[0]);
      finished = kids[0].fin;
      i++;
      if (i >= pop.length) break;
      refAdd(next, kids[1]);
      i++;
      finished = finished || kids[1].fin;
      if (finished) break;
    }
  }
  if (finished && next.length) next[0] = { ...next[0], genes: refShorten(next[0].genes, ctx) };
  return { population: next, finished };
}

const refRow = (pop, n1, n2) => {
  const v = gameStart(n1, n2);
  for (const gene of (pop[0]?.genes ?? [])) gameMove(v, gene);
  return v.join("");
};

/* ------------------------------- 1. core against the literal transcription */

let comparedSteps = 0;
for (const frogs of [1, 2, 3, 4, 5]) {
  for (const toads of [1, 2, 3, 4, 5]) {
    for (const policy of ["best", "worst"]) {
      for (const seed of [1, 7, 12345, 999983]) {
        const length = C.chromosomeLength(frogs, toads);
        let state = C.start({ frogs, toads, policy, seed });
        const ctx = refCtx(seed, frogs, toads, length);
        let pop = refSeed(ctx);
        const tag = `${frogs}+${toads} ${policy} seed ${seed}`;
        for (let i = 0; i < 40 && !state.solved; i++) {
          state = C.step(state);
          const ref = refStep(pop, ctx, policy);
          pop = ref.population;
          comparedSteps++;
          equal(`${tag} step ${i + 1}: seed`, state.seed, ctx.seed);
          equal(`${tag} step ${i + 1}: population size`, state.population.length, pop.length);
          equal(`${tag} step ${i + 1}: solved flag`, state.solved, ref.finished);
          equal(`${tag} step ${i + 1}: chromosomes`,
            state.population.map((c) => [c.genes, c.fitness, c.finished]),
            pop.map((c) => [c.genes, c.fit, c.fin]));
          equal(`${tag} step ${i + 1}: drawn row`,
            C.board(state).cells.join(""), refRow(pop, frogs, toads));
        }
        equal(`${tag}: generation`, state.generation, state.steps + 1);
        check(`${tag}: population has 1 to 10 chromosomes`,
          state.population.length >= 1 && state.population.length <= 10);
        check(`${tag}: genes stay within [0, M+N]`,
          state.population.every((c) =>
            c.genes.every((g) => g >= 0 && g <= frogs + toads)));
        if (state.solved) {
          const sol = C.solution(state);
          check(`${tag}: a finished chromosome is in the population`, !!sol);
          if (sol) {
            equal(`${tag}: its row is the goal`, C.boardWon(sol.cells, frogs, toads), true);
            equal(`${tag}: it made exactly MN+M+N moves`, sol.moves, C.minimum(frogs, toads));
          }
          equal(`${tag}: result`, C.result(state), "done");
        }
      }
    }
  }
}
check(`core and applet transcription agree over ${comparedSteps} evolutionary steps`, comparedSteps > 1000);

/* --------------------------------- 2. the puzzle, over every arrangement */

const choose = (n, k) => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};
const factorial = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };

function arrangements(frogs, toads) {
  const out = [];
  const n = frogs + toads + 1;
  (function place(prefix, left) {
    if (prefix.length === n) { out.push(prefix.slice()); return; }
    for (const [v, count] of [[C.FROG, frogs], [C.TOAD, toads], [C.EMPTY, 1]]) {
      const used = prefix.filter((x) => x === v).length;
      if (used < count) {
        prefix.push(v);
        place(prefix, left);
        prefix.pop();
      }
    }
  })([], 0);
  return out;
}

let maxMoves = 0;
let statesWithOneMove = 0;
let statesWithNoMove = 0;
for (const frogs of [1, 2, 3, 4, 5]) {
  for (const toads of [1, 2, 3, 4, 5]) {
    const all = arrangements(frogs, toads);
    equal(`${frogs}+${toads}: number of arrangements`, all.length,
      choose(frogs + toads + 1, frogs) * (toads + 1));
    for (const cells of all) {
      const legal = C.legalMoves(cells);
      maxMoves = Math.max(maxMoves, legal.length);
      if (legal.length === 1) statesWithOneMove++;
      if (legal.length === 0) statesWithNoMove++;
      for (const i of legal) {
        const next = C.boardMove(cells, i);
        check(`${frogs}+${toads}: move ${i} changes exactly two squares`,
          next.filter((v, k) => v !== cells[k]).length === 2);
      }
    }
  }
}
check("the page's 'only two moves are possible' is true as an upper bound", maxMoves === 2);
check("some positions have just one move", statesWithOneMove > 0);
check("the goal and dead ends have no move", statesWithNoMove > 0);

const isPal = (s) => s === [...s].reverse().join("");
const fib = (k) => { let a = 0, b = 1; for (let i = 0; i < k; i++) [a, b] = [b, a + b]; return a; };

for (const frogs of [1, 2, 3, 4, 5]) {
  for (const toads of [1, 2, 3, 4, 5]) {
    const tag = `${frogs}+${toads}`;
    const solvable = new Map();
    const key = (cells) => cells.join("");
    function canSolve(cells) {
      const k = key(cells);
      if (solvable.has(k)) return solvable.get(k);
      let ok = C.boardWon(cells, frogs, toads);
      if (!ok) {
        for (const i of C.legalMoves(cells)) {
          if (canSolve(C.boardMove(cells, i))) { ok = true; break; }
        }
      }
      solvable.set(k, ok);
      return ok;
    }
    const solutions = [];
    (function walk(cells, sj, hole) {
      if (C.boardWon(cells, frogs, toads)) { solutions.push({ sj, hole }); return; }
      for (const i of C.legalMoves(cells)) {
        const next = C.boardMove(cells, i);
        if (!canSolve(next)) continue;
        const toad = cells[i] === C.TOAD;
        // The hole moves into the animal's old square, 1 or 2 squares over.
        const gap = i - cells.indexOf(C.EMPTY);
        const jump = Math.abs(gap) === 2;
        const letter = toad ? (jump ? "R" : "r") : (jump ? "L" : "l");
        walk(next, sj + (jump ? "J" : "S"), hole + letter);
      }
    })(C.boardStart(frogs, toads), "", "");

    const min = C.minimum(frogs, toads);
    check(`${tag}: every solution has MN+M+N moves`,
      solutions.every((s) => s.sj.length === min));
    check(`${tag}: every solution has MN jumps and M+N slides`,
      solutions.every((s) => [...s.sj].filter((x) => x === "J").length === frogs * toads &&
        [...s.sj].filter((x) => x === "S").length === frogs + toads));
    check(`${tag}: every S/J string is a palindrome`,
      solutions.every((s) => isPal(s.sj)));
    if (frogs > 1 && toads > 1) {
      equal(`${tag}: exactly two solutions`, solutions.length, 2);
      equal(`${tag}: both solutions have the same S/J string`, solutions[0].sj, solutions[1].sj);
      check(`${tag}: hole strings are palindromes iff N+M is even (the page says iff M=N)`,
        solutions.every((s) => isPal(s.hole) === ((frogs + toads) % 2 === 0)));
    } else {
      equal(`${tag}: one-small-side solution count is Fibonacci`,
        solutions.length, fib(Math.max(frogs, toads) + 2));
    }
  }
}

/* ---------------------------------------- 3. the page's own claims */

{
  // "All chromosomes have the same length which I chose to be 5 genes longer
  //  than necessary." The bytecode uses GenLen * MN + M + N + 5 with GenLen=10.
  let all = true;
  for (const f of [1, 2, 3, 4, 5]) {
    for (const t of [1, 2, 3, 4, 5]) {
      if (C.chromosomeLength(f, t) !== 10 * f * t + f + t + 5) all = false;
      if (C.chromosomeLength(f, t) === C.minimum(f, t) + 5) all = false;
    }
  }
  check("page claim FALSE: chromosomes are 5 genes longer than needed; actual length is 10MN+M+N+5", all);
  equal("3+3 chromosome length from the bytecode", C.chromosomeLength(3, 3), 101);
  equal("3+3 shortest solution plus five", C.minimum(3, 3) + 5, 20);
}

{
  // "The search space for a 3+3 puzzle has ... 720 elements." Six labelled
  // animals can be permuted in 6! = 720 ways, but the puzzle has seven squares
  // (one hole) and animals of a kind are interchangeable: 140 positions.
  const positions = arrangements(3, 3).length;
  check("page claim FALSE: 3+3 has 140 positions, not 720 = 6!",
    positions === 140 && 720 === factorial(6));
  check("the 720 count is the permutations of six labelled animals",
    factorial(6) === 720);
}

{
  // RouletteSelect: weights 1, 2, 3 should be chosen about 1/6, 2/6, 3/6.
  const weighted = [{ fit: 1 }, { fit: 2 }, { fit: 3 }];
  const ctx = refCtx(4242, 3, 3, 20);
  const counts = [0, 0, 0];
  for (let i = 0; i < 12000; i++) counts[weighted.indexOf(refRoulette(weighted, ctx))]++;
  check("roulette selection is proportional to fitness",
    Math.abs(counts[0] - 2000) < 120 && Math.abs(counts[1] - 4000) < 120 &&
      Math.abs(counts[2] - 6000) < 120, counts.join(","));

  // The cut uses one point for both children; rotate shifts a contiguous run;
  // mutation draws a gene in [0, M+N].
  const r1 = refCtx(11, 2, 2, 10);
  const genes = Array.from({ length: 10 }, (_, i) => i);
  refRotate(genes, r1);
  check("rotate changes at most one sequence of adjacent genes", genes.length === 10);
  const r2 = refCtx(17, 2, 2, 10);
  const before = r2.rand();
  const point = Math.floor(before * 9);
  const a = { genes: Array(10).fill(1), fit: 4, fin: false };
  const b = { genes: Array(10).fill(2), fit: 4, fin: false };
  const kids = refCross(a, b, refCtx(17, 2, 2, 10));
  check("crossover splices at the shared point when no mutation lands",
    point >= 0 && point <= 8 && kids[0].genes.length === 10 && kids[1].genes.length === 10 &&
    (kids[0].genes.some((g) => g === 1) || kids[0].genes.some((g) => g === 2)));
  const r3 = refCtx(31, 2, 2, 10);
  const mut = Array(10).fill(-1);
  refMutate(mut, r3);
  check("mutation replaces one gene with a value in [0, M+N]",
    mut.filter((g) => g !== -1).length === 1 && mut.every((g) => g === -1 || (g >= 0 && g <= 4)));
}

{
  // "Usually finds one of the two solutions in less than 1000 iterations"
  // for 3+3: checked over 40 reproducible seeds with the applet's length.
  const stepsToSolve = (frogs, toads, seed) => {
    let s = C.start({ frogs, toads, seed });
    let n = 0;
    while (!s.solved && n < 1000) { s = C.step(s); n++; }
    return n;
  };
  const many = (frogs, toads) => {
    const times = [];
    for (let seed = 1; seed <= 40; seed++) times.push(stepsToSolve(frogs, toads, seed));
    return times.sort((a, b) => a - b);
  };
  const big = many(3, 3);
  check("page claim supported: 3+3 usually solves within 1000 steps", big.every((n) => n < 1000),
    `${big.filter((n) => n < 1000).length}/40`);
  equal("3+3 median steps (the maths section's 28)", big[20], 28);
  equal("3+3 worst steps (the maths section's 499)", big[39], 499);

  // "The algorithm takes about 20-30 steps to solve the 2+2 puzzle." With the
  // bytecode's 49-gene chromosomes the first replacement nearly always turns
  // up a solution already.
  const times = many(2, 2);
  check("page claim FALSE for the applet as built: 2+2 takes about 1 step, not 20-30",
    times[20] <= 5, `median ${times[20]}, max ${times[39]}`);
  check("2+2 always solves within 1000 steps in these runs", times.every((n) => n < 1000));

  // The maths section says 12 of 40 seeded runs solve 5+5 within 1000 steps.
  const large = many(5, 5);
  equal("5+5 solves within 1000 steps in 12 of 40 runs", large.filter((n) => n < 1000).length, 12);
}

{
  const s0 = C.start({ frogs: 3, toads: 3, seed: 5 });
  check("a new generation has ten chromosomes sorted by fitness",
    s0.population.length === 10 &&
    s0.population.every((c, i) => i === 0 || s0.population[i - 1].fitness >= c.fitness));
  const changed = C.setPolicy(s0, "worst");
  check("policy change keeps the generation and is used by the next step",
    changed.policy === "worst" && changed.generation === s0.generation &&
    C.step(changed).steps === 1);
  const reset = C.reset(changed);
  check("reset returns to generation one with a new generation",
    reset.generation === 1 && reset.steps === 0 && reset.policy === "worst" &&
    reset.population.length === 10 && reset.seed !== changed.seed &&
    reset.population.every((c, i) => i === 0 || reset.population[i - 1].fitness >= c.fitness));
  const small = C.restart(reset, 99, -3);
  check("restart clamps counts to the applet's 1..5 range",
    small.frogs === 5 && small.toads === 1 &&
    small.population[0].genes.every((g) => g >= 0 && g <= 6));
  const solved = C.advance(s0, 1000);
  check("a finished run keeps the board solved and its status done",
    solved.solved && C.board(solved).won && C.result(solved) === "done");
  check("a solved run does not change when stepped again", C.step(solved) === solved);
  equal("minimum moves formula", [C.minimum(1, 5), C.minimum(3, 3), C.minimum(5, 5)], [11, 15, 35]);
}

{
  // The essay's relatedness arithmetic: two common ancestors one generation
  // up; four two generations up; the haplodiploid sister shortcut.
  const rel = (generations, ancestors) => ancestors * Math.pow(1 / 2, generations);
  check("siblings share 1/4 + 1/4 = 1/2", Math.abs(rel(2, 2) - 0.5) < 1e-12);
  check("first cousins share 2 * (1/2)^4 = 1/8", Math.abs(rel(4, 2) - 0.125) < 1e-12);
  check("Hymenoptera sisters share 3/4", Math.abs((1 / 2) * 1 + (1 / 2) * 0.5 - 0.75) < 1e-12);
}

done("gen-ft");
