#!/usr/bin/env node
"use strict";

/*
 * Logic test for apportionment/apportionment-core.js.
 *
 *   node porting/check-apportionment.mjs
 *
 *   1. The rules: ranges, the standard divisor, adding and removing states,
 *      editing populations, and the divisor staying put when other things
 *      change.
 *   2. Every small case: for all populations from 0 to 8 (one to three
 *      states) and 1 to 10 seats, the standard quotas add up to the seats,
 *      their floors leave a whole number of spare seats fewer than the
 *      number of states, and lowering the divisor never shrinks a quota.
 *   3. The jump-over case: two equal states can never share an odd number
 *      of seats by rounding quotas down, at any divisor. A search over the
 *      breakpoints of every small case counts how many seat totals no
 *      divisor can reach exactly.
 *   4. A second, literal transcription of the applet's own population
 *      methods (parse, total, standard divisor, add/remove state, set
 *      element), compared with the core over the same operation sequences.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("apportionment/apportionment-core.js", "ApportionmentCore");

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({ seats: 23, populations: [86, 270, 85] });
  equal("the seats are kept", s.seats, 23);
  equal("the states are kept", s.states, 3);
  equal("the populations are kept", s.populations, [86, 270, 85]);
  equal("the total population", C.total(s), 441);
  equal("the standard divisor starts the working divisor", s.divisor, 441 / 23);
  equal("letters run A, B, C", C.LETTERS.slice(0, 3), "ABC");

  const seeded = C.start({ random: rng(7) });
  check("a fresh start has 3 states and 23 seats", seeded.states === 3 && seeded.seats === 23);
  check(
    "fresh populations are whole numbers below 300",
    seeded.populations.every((p) => Number.isInteger(p) && p >= 0 && p < 300),
    JSON.stringify(seeded.populations),
  );

  equal("states clamp at 26", C.setStates(s, 99).states, 26);
  equal("states clamp at 1", C.setStates(s, 0).states, 1);
  equal("seats clamp at 1000", C.setSeats(s, 9999).seats, 1000);
  equal("seats clamp at 1", C.setSeats(s, 0).seats, 1);
  equal("population clamps at 1000", C.setPopulation(s, 0, 5000).populations[0], 1000);
  equal("population clamps at 0", C.setPopulation(s, 0, -4).populations[0], 0);
  equal("divisor clamps at 1", C.setDivisor(s, 0).divisor, 1);
  equal("divisor clamps at 1000", C.setDivisor(s, 5000).divisor, 1000);
  equal("divisor keeps two decimals", C.setDivisor(s, 12.347).divisor, 12.35);
  check("out-of-range population index is refused", C.setPopulation(s, 9, 10) === s);

  const grown = C.setStates(s, 5, rng(11));
  equal("adding two states adds two populations", grown.populations.length, 5);
  check(
    "added populations are below 300 and the old ones stay",
    grown.populations.slice(0, 3).join() === "86,270,85" &&
      grown.populations.slice(3).every((p) => p >= 0 && p < 300),
  );
  equal("removing states takes the last ones", C.setStates(s, 2).populations, [86, 270]);

  // Changing seats, states or a population moves the standard divisor but
  // leaves the working divisor where the player put it.
  const tuned = C.setDivisor(s, 10);
  equal("seats leave the divisor alone", C.setSeats(tuned, 10).divisor, 10);
  equal("states leave the divisor alone", C.setStates(tuned, 4, rng(3)).divisor, 10);
  equal("a population leaves the divisor alone", C.setPopulation(tuned, 0, 100).divisor, 10);
  equal("but the standard divisor follows the seats",
    C.standardDivisor(C.setSeats(s, 10)), 441 / 10);
  equal("and it follows a population change",
    C.standardDivisor(C.setPopulation(s, 0, 186)), 541 / 23);

  equal("parse reads seats then colon then populations",
    C.parseInfo("23:86,270,85"), { seats: 23, populations: [86, 270, 85] });
  equal("parse refuses a string with no colon", C.parseInfo("23"), null);
  equal("parse refuses words", C.parseInfo("many:86,270"), null);
  equal("parse refuses an empty list", C.parseInfo("23:"), null);
  equal("parse refuses a missing string", C.parseInfo(null), null);

  const zero = C.start({ seats: 5, populations: [0, 0] });
  const za = C.analyze(zero);
  check("no people means no quotas and no exact total",
    za.standardQuotas.join() === "0,0" && za.downwardTotal === 0 && za.exact === false);
}

/* ------------------------------------------ 2. every small case, exactly */

{
  let cases = 0;
  let quotaSums = 0;
  let leftoverWhole = 0;
  let monotone = 0;
  let monotoneTried = 0;

  const tuples = [];
  for (let n = 1; n <= 3; n++) {
    const build = (prefix) => {
      if (prefix.length === n) { tuples.push(prefix.slice()); return; }
      for (let p = 0; p <= 8; p++) { prefix.push(p); build(prefix); prefix.pop(); }
    };
    build([]);
  }

  for (const populations of tuples) {
    for (let seats = 1; seats <= 10; seats++) {
      const state = C.start({ seats, populations });
      const a = C.analyze(state);
      cases++;
      if (a.total === 0) continue;
      const sum = a.standardQuotas.reduce((x, y) => x + y, 0);
      if (Math.abs(sum - seats) < 1e-9) quotaSums++;
      const leftover = seats - a.lowerTotal;
      if (Number.isInteger(leftover) && leftover >= 0 && leftover < populations.length) {
        leftoverWhole++;
      }
      // At the standard divisor the working quotas are the standard quotas.
      if (state.divisor !== a.standardDivisor || a.downwardTotal !== a.lowerTotal) {
        quotaSums = -1;
      }
    }
  }
  check("every small case was tried", cases > 8000, `${cases}`);
  equal("standard quotas always add up to the seats", quotaSums,
    cases - tuples.filter((t) => t.every((p) => p === 0)).length * 10);
  equal("floors always leave a whole number of spare seats, fewer than the states",
    leftoverWhole, quotaSums);

  // Lowering the divisor never shrinks any quota or the rounded-down total.
  const rnd = rng(99);
  for (let t = 0; t < 300; t++) {
    const populations = Array.from({ length: 1 + Math.floor(rnd() * 4) },
      () => Math.floor(rnd() * 50));
    let prev = null;
    let ok = true;
    for (let d = 60; d >= 1; d -= 1) {
      const a = C.analyze({ seats: 7, states: populations.length, populations, divisor: d });
      if (prev && (a.downwardTotal < prev.downwardTotal ||
          a.quotas.some((q, i) => q < prev.quotas[i] - 1e-12))) ok = false;
      prev = a;
    }
    monotoneTried++;
    if (ok) monotone++;
  }
  equal("lowering the divisor never shrinks a quota", monotone, monotoneTried);
}

/* ----------------------------------------------------- 3. the jump-over */

{
  // Two equal states: at every divisor their quotas are equal, so their
  // rounded-down seats are equal and the total is even. Three seats can
  // never be reached, however finely the divisor is tuned.
  let oddTotals = 0;
  let tried = 0;
  for (let cents = 1; cents <= 2000; cents++) {
    const a = C.analyze(C.start({ seats: 3, populations: [10, 10], divisor: cents / 100 }));
    tried++;
    if (a.downwardTotal === 3) oddTotals++;
    if (a.downward[0] !== a.downward[1]) oddTotals += 1000;
  }
  check("two equal states were tried at 2000 divisors", tried === 2000);
  equal("two equal states never round down to 3 seats", oddTotals, 0);

  // Which seat totals can some divisor reach exactly? The rounded-down
  // total only changes where a quota crosses a whole number, i.e. at
  // divisors pop/k, so sampling between consecutive breakpoints (and at
  // the breakpoints themselves) sees every outcome there is.
  const reachable = (populations, seats) => {
    const crit = new Set();
    for (const p of populations) {
      for (let k = 1; k <= seats + 2; k++) if (p > 0) crit.add(p / k);
    }
    const sorted = [...crit].sort((a, b) => b - a);
    const divisors = [sorted[sorted.length - 1] / 2, ...sorted, sorted[0] * 2 + 1];
    for (let i = 0; i + 1 < sorted.length; i++) divisors.push((sorted[i] + sorted[i + 1]) / 2);
    return divisors.some((d) => {
      const a = C.analyze({ seats, states: populations.length, populations, divisor: d });
      return a.downwardTotal === seats;
    });
  };

  let unreachable = 0;
  let totalCases = 0;
  for (let p = 1; p <= 6; p++) {
    for (let q = 1; q <= 6; q++) {
      for (let seats = 1; seats <= 8; seats++) {
        totalCases++;
        if (!reachable([p, q], seats)) unreachable++;
      }
    }
  }
  check("the jump-over search covered every small case", totalCases === 288);
  check("some seat totals jump over every divisor", unreachable > 0, `${unreachable} of ${totalCases}`);
  check("equal states jumping over an odd total is one of them", !reachable([10, 10], 3));
  check("unequal states can still share 3 seats", reachable([86, 270, 85].slice(0, 2), 3));
}

/* --------------------------- 4. a second transcription of the applet's own */

{
  // The applet's population methods, written out again as literally as the
  // bytecode reads: a vector of populations, a running total, the standard
  // divisor recomputed after every change, states added with
  // (int)(Math.random() * 300) and removed from the end.
  class Population {
    constructor() {
      this.pops = [];
      this.NumOfSeats = 0;
      this.Divisor = 0;
      this.StdDivisor = 0;
      this.Total = 0;
      this.MaxPop = 1000;
      this.MaxStartPop = 300;
    }
    parse(text) {
      const half = text.split(":");
      this.NumOfSeats = parseInt(half[0], 10);
      this.pops = half[1].split(",").map((t) => parseInt(t, 10));
      this.computeTotal();
      this.StdDivisor = this.Total / this.NumOfSeats;
      this.Divisor = this.StdDivisor;
    }
    computeTotal() {
      this.Total = 0;
      for (const p of this.pops) this.Total += p;
    }
    recomputeStdDivisor() {
      this.StdDivisor = this.Total / this.NumOfSeats;
    }
    setElementAt(i, v) {
      this.pops[i] = v;
      this.computeTotal();
      this.recomputeStdDivisor();
    }
    setNumOfSeats(n) {
      this.NumOfSeats = n;
      this.recomputeStdDivisor();
    }
    addState(count, random) {
      for (let i = 0; i < count; i++) {
        this.pops.push(Math.trunc(random() * this.MaxStartPop));
      }
      this.computeTotal();
      this.recomputeStdDivisor();
    }
    removeState(count) {
      for (let i = 0; i < count; i++) {
        if (this.pops.length > 0) this.pops.pop();
      }
      this.computeTotal();
      this.recomputeStdDivisor();
    }
    setNumOfStates(n, random) {
      if (n > this.pops.length) this.addState(n - this.pops.length, random);
      else if (n < this.pops.length) this.removeState(this.pops.length - n);
    }
    setDivisor(d) {
      this.Divisor = d;
    }
    get length() { return this.pops.length; }
  }

  let compared = 0;
  let mismatches = 0;
  const rnd = rng(2024);
  for (let trial = 0; trial < 400; trial++) {
    const seats = 1 + Math.floor(rnd() * 50);
    const pops = Array.from({ length: 1 + Math.floor(rnd() * 6) },
      () => Math.floor(rnd() * 400));
    const info = `${seats}:${pops.join(",")}`;
    const pop = new Population();
    pop.parse(info);
    let state = C.start({ seats, populations: pops.slice() });

    const parsed = C.parseInfo(info);
    if (JSON.stringify(parsed) !== JSON.stringify({ seats, populations: pops })) mismatches++;

    const ops = 1 + Math.floor(rnd() * 6);
    for (let op = 0; op < ops; op++) {
      const kind = Math.floor(rnd() * 5);
      // The same random draws feed both sides, so added states match.
      const r1 = rng(1000 + trial * 10 + op);
      const r2 = rng(1000 + trial * 10 + op);
      if (kind === 0) {
        const n = 1 + Math.floor(rnd() * 26);
        pop.setNumOfStates(n, r1);
        state = C.setStates(state, n, r2);
      } else if (kind === 1) {
        const n = 1 + Math.floor(rnd() * 1000);
        pop.setNumOfSeats(n);
        state = C.setSeats(state, n);
      } else if (kind === 2) {
        const i = Math.floor(rnd() * pop.length);
        const v = Math.floor(rnd() * 1001);
        pop.setElementAt(i, v);
        state = C.setPopulation(state, i, v);
      } else if (kind === 3) {
        const d = 1 + Math.floor(rnd() * 500);
        pop.setDivisor(d);
        state = C.setDivisor(state, d);
      } else {
        pop.setDivisor(pop.StdDivisor);
        state = C.useStandardDivisor(state);
      }
      compared++;
      if (pop.NumOfSeats !== state.seats || pop.Divisor !== state.divisor ||
          pop.StdDivisor !== C.standardDivisor(state) ||
          pop.Total !== C.total(state) ||
          JSON.stringify(pop.pops) !== JSON.stringify(state.populations)) {
        mismatches++;
      }
    }
  }
  check("the transcription was compared hundreds of times", compared > 400, `${compared}`);
  equal("the core and the transcription agree everywhere", mismatches, 0);
}

done("apportionment");
