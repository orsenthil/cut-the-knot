#!/usr/bin/env node
"use strict";

/*
 * Logic test for prime-padlock/prime-padlock-core.js.
 *
 *   node porting/check-prime-padlock.mjs
 *
 * Verifies:
 *  1. Primality testing against a naive reference implementation up to 2000.
 *  2. Sieve primesUpTo and worstCaseTrials against exact counts.
 *  3. All curated puzzles across the 4 tiers: p, q are distinct primes,
 *     p * q === n, Gardner's 1977 key (2773 = 47 * 59) is present.
 *  4. Every curated puzzle is winnable by binary search within budget, while
 *     blind linear search from 2 fails (budget < worstCaseTrials).
 *  5. probe() purity, higher/lower bounds narrowing, invalid/composite/duplicate
 *     rejection without spending budget, win and loss transitions.
 *  6. forge() exact multiplication, worst-case trials, and input validation.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("prime-padlock/prime-padlock-core.js", "PrimePadlockCore");

// 1. Primality test vs independent reference up to 2000
function refPrime(n) {
  if (!Number.isInteger(n) || n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
}

{
  let agree = true;
  for (let n = -5; n <= 2000; n++) {
    if (C.isPrime(n) !== refPrime(n)) agree = false;
  }
  check("isPrime agrees with reference for all integers -5..2000", agree);
  check("isPrime handles non-integers and large primes", !C.isPrime(7.5) && C.isPrime(9973) && !C.isPrime(9973 * 2));
}

// 2. primesUpTo & worstCaseTrials
{
  const upTo52 = C.primesUpTo(52);
  equal("number of primes up to 52 (floor(sqrt(2773)))", upTo52.length, 15);
  equal("worstCaseTrials(2773)", C.worstCaseTrials(2773), 15);
  equal("worstCaseTrials(77)", C.worstCaseTrials(77), 4);
  equal("worstCaseTrials(10403)", C.worstCaseTrials(10403), 26);
  equal("worstCaseTrials(991 * 997)", C.worstCaseTrials(991 * 997), 167);
}

// 3. Curated puzzles integrity
{
  equal("four difficulty tiers exist", C.TIERS.length, 4);
  let allValid = true;
  let hasGardner = false;
  let allBudgetBelowWorst = true;
  for (const tier of C.TIERS) {
    if (tier.puzzles.length < 3) allValid = false;
    for (const puz of tier.puzzles) {
      if (!refPrime(puz.p) || !refPrime(puz.q) || puz.p >= puz.q || puz.p * puz.q !== puz.n) {
        allValid = false;
      }
      if (puz.n === 2773 && puz.p === 47 && puz.q === 59) hasGardner = true;
      if (puz.budget >= C.worstCaseTrials(puz.n)) allBudgetBelowWorst = false;
    }
  }
  check("every curated puzzle has distinct primes p < q with p * q === n", allValid);
  check("Gardner's 1977 key (2773 = 47 * 59) is in the curated set", hasGardner);
  check("every puzzle budget is strictly less than worst-case sqrt(n) trials", allBudgetBelowWorst);
}

// 4. Every curated puzzle is winnable by binary search on candidatePrimes(n)
{
  let allWinnable = true;
  let maxUsed = 0;
  for (let t = 0; t < C.TIERS.length; t++) {
    for (let i = 0; i < C.TIERS[t].puzzles.length; i++) {
      let s = C.start({ tier: t, puzzleIndex: i });
      const primes = C.candidatePrimes(s.n);
      let lo = 0;
      let hi = primes.length - 1;
      while (s.status === "playing" && lo <= hi) {
        const mid = (lo + hi) >> 1;
        const res = C.probe(s, primes[mid]);
        if (res.error) { allWinnable = false; break; }
        s = res.state;
        if (res.probe.direction === "higher") lo = mid + 1;
        else if (res.probe.direction === "lower") hi = mid - 1;
      }
      if (s.status !== "won") allWinnable = false;
      if (s.probes.length > maxUsed) maxUsed = s.probes.length;
    }
  }
  check("binary search on primes <= sqrt(n) wins every curated puzzle within budget", allWinnable);
  check("binary search uses at most 5 probes across all curated puzzles", maxUsed <= 5);
}

// 5. probe() validation, purity, bounds, win and loss
{
  const s0 = C.start({ tier: 2, puzzleIndex: 0 }); // 2773 = 47 * 59, budget 8
  equal("tier 2 puzzle 0 is Gardner's 2773", s0.n, 2773);

  // Composite rejected without spending budget
  const comp = C.probe(s0, 9);
  check("composite divisor is rejected without consuming budget", Boolean(comp.error) && comp.state.probes.length === 0);

  // Non-integer / < 2 / >= n rejected
  check("invalid divisors (<2, non-integer, >=n) are rejected",
    Boolean(C.probe(s0, 1).error) && Boolean(C.probe(s0, 3.5).error) && Boolean(C.probe(s0, 2773).error));

  // Valid miss below p: updates lowBound and direction === 'higher'
  const r1 = C.probe(s0, 29);
  check("miss below p gives direction 'higher' and raises lowBound",
    !r1.error && r1.probe.direction === "higher" && r1.probe.remainder === 2773 % 29 && r1.state.lowBound === 30);
  equal("probe() is pure (original state unchanged)", s0.probes.length, 0);

  // Duplicate rejected without consuming budget
  const dup = C.probe(r1.state, 29);
  check("duplicate prime is rejected without consuming budget", Boolean(dup.error) && dup.state.probes.length === 1);

  // Valid miss above sqrt(n): marks pastSqrt and lowers highBound
  const r2 = C.probe(r1.state, 53);
  check("miss above sqrt(n) marks pastSqrt and gives direction 'lower'",
    !r2.error && r2.probe.pastSqrt === true && r2.probe.direction === "lower");

  // Finding q (59) or p (47) wins immediately
  const win = C.probe(r2.state, 47);
  check("probing a true factor wins immediately",
    !win.error && win.state.status === "won" && win.state.foundFactor === 47 && win.probe.hit === true);

  // Further probes after win are rejected
  check("probing after win is rejected", Boolean(C.probe(win.state, 59).error));

  // Exhausting budget loses
  let sl = C.start({ tier: 0, puzzleIndex: 0 }); // 77 = 7 * 11, budget 3
  for (const d of [2, 3, 5]) {
    sl = C.probe(sl, d).state;
  }
  equal("exhausting budget on wrong primes sets status to 'lost'", sl.status, "lost");
}

// 6. forge() tests
{
  const f1 = C.forge(47, 59);
  check("forge(47, 59) computes Gardner's 2773 in 1 step with 15 worst-case trials",
    f1.ok && f1.n === 2773 && f1.digits === 4 && f1.multiplySteps === 1 && f1.worstCaseTrials === 15);

  const f2 = C.forge(997, 991);
  check("forge normalizes p <= q and computes 991 * 997 = 988027",
    f2.ok && f2.p === 991 && f2.q === 997 && f2.n === 988027 && f2.digits === 6);

  const fBad = C.forge(15, 17);
  check("forge rejects composite inputs", !fBad.ok && Boolean(fBad.error));
}

done("prime-padlock");
