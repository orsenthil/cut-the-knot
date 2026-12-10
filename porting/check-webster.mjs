#!/usr/bin/env node
"use strict";

/*
 * Logic test for webster/webster-core.js.
 *
 *   node porting/check-webster.mjs
 *
 * 1. The starting country (23 seats; populations 85, 270, 86), the four
 *    quota columns, and the divisor that first makes the rounded quotas
 *    add to the house.
 * 2. The same columns recomputed by a second, literal transcription of the
 *    defining operations (total over seats, truncating to lower, dividing by
 *    the modified divisor, rounding halves up) over an exhaustive grid.
 * 3. The page's claims, exhaustively where they are small: the standard
 *    quotas add to the seat count; the lower quotas leave fewer missing
 *    seats than states; the rounded total only grows as the divisor falls;
 *    and "modify the divisor until the rounded quotas add up" — true exactly
 *    when the fitting interval is non-empty, false for two equal states
 *    sharing one seat (the total jumps 0 to 2), false with nobody at all,
 *    and false on the hundredth grid for a fitting interval that falls
 *    between two hundredths.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("webster/webster-core.js", "WebsterCore");

/* A second transcription of the column arithmetic, written from the
 * definitions themselves: (int) truncation for the lower quota and
 * floor(x + 1/2) for rounding a positive quota. */
function literalRow(pop, seats, totalPop, divisor) {
  const std = totalPop / seats;
  const standard = std > 0 ? pop / std : 0;
  const modified = divisor > 0 ? pop / divisor : 0;
  return {
    standard,
    lower: std > 0 ? Math.trunc(standard) : 0,
    modified,
    rounded: Math.floor(modified + 0.5),
  };
}

function literalTotals(pops, seats, divisor) {
  const totalPop = pops.reduce((a, b) => a + b, 0);
  const rows = pops.map((p) => literalRow(p, seats, totalPop, divisor));
  return {
    rows,
    lower: rows.reduce((a, r) => a + r.lower, 0),
    rounded: rows.reduce((a, r) => a + r.rounded, 0),
  };
}

const approx = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));

/* ------------------------------------------------------------ 1. the table */

{
  const s = C.start();
  equal("default seats", s.seats, 23);
  equal("default states", s.states, 3);
  equal("default populations", s.populations, [85, 270, 86]);
  equal("total population", C.total(s), 441);
  equal("standard divisor is total over seats", C.standardDivisor(s), 441 / 23);
  equal("the starting divisor is that divisor to a hundredth", s.divisor, 19.17);

  const a = C.analyze(s);
  equal("standard quotas shown to two decimals", a.rows.map((r) => r.standard.toFixed(2)), ["4.43", "14.08", "4.49"]);
  equal("lower quotas", a.rows.map((r) => r.lower), [4, 14, 4]);
  equal("the lower quotas total 22 of 23", a.totals.lower, 22);
  equal("rounded quotas at the starting divisor", a.rows.map((r) => r.rounded), [4, 14, 4]);
  equal("the rounded total starts one short", a.totals.rounded, 22);
  check("the starting position is not exact", !a.exact && C.result(s) === null);

  const fixed = C.setDivisor(s, 19.11);
  const b = C.analyze(fixed);
  equal("at divisor 19.11 the rounded quotas are", b.rows.map((r) => r.rounded), [4, 14, 5]);
  equal("… and they fill the house", b.totals.rounded, 23);
  check("… so the position is done", b.exact && C.result(fixed) === "done");
  equal("at 19.12 state C is still rounded down", C.analyze(C.setDivisor(s, 19.12)).rows.map((r) => r.rounded), [4, 14, 4]);

  const interval = C.divisorInterval(s);
  equal("the fitting allocation is", interval.allocation, [4, 14, 5]);
  check("its interval is (85/4.5, 86/4.5]", interval.exists && approx(interval.low, 85 / 4.5) && approx(interval.high, 86 / 4.5), `${interval.low} ${interval.high}`);

  equal("halves round up: 0.5", C.roundQuota(0.5), 1);
  equal("halves round up: 2.5", C.roundQuota(2.5), 3);
  equal("halves round up: 4.5", C.roundQuota(4.5), 5);
  equal("just below a half rounds down", C.roundQuota(4.4999), 4);
  equal("an exact quota is its own lower quota", C.analyze({ seats: 4, populations: [10, 30], divisor: 10 }).rows.map((r) => r.lower), [1, 3]);
}

/* ---------------------------------------------------------- 2. the controls */

{
  const s = C.start();
  check("a bad population index is ignored", C.setPopulation(s, 9, 5) === s);
  equal("populations are clamped at 1000", C.setPopulation(s, 0, 9999).populations[0], 1000);
  equal("populations are clamped at 0", C.setPopulation(s, 0, -5).populations[0], 0);
  equal("the original is not changed by an edit", s.populations, [85, 270, 86]);
  equal("seats are clamped below at 1", C.setSeats(s, 0).seats, 1);
  equal("seats are clamped above at 1000", C.setSeats(s, 9999).seats, 1000);
  equal("states are clamped below at 1", C.setStates(s, 0).states, 1);
  equal("states are clamped above at 26", C.setStates(s, 99).states, 26);
  equal("removing states drops populations from the end", C.setStates(s, 2).populations, [85, 270]);
  equal("a new state arrives with a population", C.setStates(s, 4).populations.length, 4);
  equal("changing seats keeps the tuned divisor", C.setSeats(s, 24).divisor, s.divisor);
  equal("changing a population keeps the tuned divisor", C.setPopulation(s, 0, 90).divisor, s.divisor);
  equal("the divisor is clamped below at 1", C.setDivisor(s, 0).divisor, 1);
  equal("the divisor is clamped above at 1000", C.setDivisor(s, 4000).divisor, 1000);
  equal("the divisor moves in hundredths", C.setDivisor(s, 19.1739).divisor, 19.17);
  equal("the divisor rounds to the nearest hundredth", C.setDivisor(s, 19.176).divisor, 19.18);
  equal("a non-number divisor keeps the old one", C.setDivisor(s, "x").divisor, s.divisor);
  const one = C.start({ seats: 7, states: 1, populations: [10] });
  check("one state always has a fitting divisor", C.divisorInterval(one).exists);
  equal("… and divisor 1.5 rounds its quota to all 7 seats", C.analyze(C.setDivisor(one, 1.5)).totals.rounded, 7);
}

/* ----------------------------- 3. a second transcription, over a whole grid */

{
  const popValues = [0, 1, 2, 3, 5, 8, 13];
  const seatValues = [1, 2, 3, 7, 23];
  const divisorValues = [1, 3.33, 19.11, 100];
  let cases = 0;
  let mismatches = 0;
  for (const x of popValues) for (const y of popValues) for (const z of popValues) {
    const pops = [x, y, z];
    for (const seats of seatValues) for (const divisor of divisorValues) {
      cases++;
      const a = C.analyze({ seats, populations: pops, divisor });
      const lit = literalTotals(pops, seats, divisor);
      const sameRows = a.rows.every((r, i) =>
        approx(r.standard, lit.rows[i].standard) && r.lower === lit.rows[i].lower &&
        approx(r.modified, lit.rows[i].modified) && r.rounded === lit.rows[i].rounded);
      if (!sameRows || a.totals.lower !== lit.lower || a.totals.rounded !== lit.rounded) mismatches++;
    }
  }
  equal("grid cases compared with the second transcription", cases, 7 * 7 * 7 * 5 * 4);
  equal("every column agrees with the second transcription", mismatches, 0);
}

/* ------------------------------------- 4. the page's claims, exhaustively */

{
  /* Standard quotas add to the seat count, and the lower quotas leave
   * fewer seats missing than there are states. */
  let cases = 0;
  let sumOk = 0;
  let lowerOk = 0;
  for (let x = 0; x <= 12; x++) for (let y = 0; y <= 12; y++) for (let z = 0; z <= 12; z++) {
    const pops = [x, y, z];
    if (x + y + z === 0) continue;
    for (let seats = 1; seats <= 12; seats++) {
      cases++;
      const a = C.analyze({ seats, populations: pops, divisor: 7.77 });
      if (approx(a.totals.standard, seats)) sumOk++;
      const missing = seats - a.totals.lower;
      if (missing >= 0 && missing < 3) lowerOk++;
    }
  }
  equal("standard-quota cases tried", cases, (13 ** 3 - 1) * 12);
  equal("the standard quotas always add to the seat count", sumOk, cases);
  equal("fewer seats are left after rounding down than there are states", lowerOk, cases);

  /* The rounded total only grows as the divisor falls. */
  let monoCases = 0;
  let monoOk = 0;
  const ladder = [1000, 100, 20, 10, 5, 2, 1];
  for (let x = 0; x <= 9; x += 3) for (let y = 0; y <= 9; y += 3) for (let z = 0; z <= 9; z += 3) {
    const pops = [x, y, z];
    if (x + y + z === 0) continue;
    monoCases++;
    const totals = ladder.map((d) => literalTotals(pops, 5, d).rounded);
    if (totals.every((t, i) => i === 0 || t >= totals[i - 1])) monoOk++;
  }
  equal("monotonicity cases tried", monoCases, 63);
  equal("the rounded total never falls as the divisor falls", monoOk, monoCases);

  /* One seat at a time by population/(seats + 1/2) always fills the house,
   * never takes a seat away when the house grows, and never takes a seat
   * from a state whose population alone rises. */
  let fillOk = 0;
  let houseOk = 0;
  let popOk = 0;
  let popCases = 0;
  for (let x = 0; x <= 6; x++) for (let y = 0; y <= 6; y++) for (let z = 0; z <= 6; z++) {
    const pops = [x, y, z];
    if (x + y + z === 0) continue;
    for (let seats = 1; seats <= 6; seats++) {
      const alloc = C.allocate({ seats, populations: pops });
      if (alloc.reduce((a, b) => a + b, 0) === seats) fillOk++;
      const bigger = C.allocate({ seats: seats + 1, populations: pops });
      if (bigger.every((n, i) => n >= alloc[i])) houseOk++;
      for (let i = 0; i < 3; i++) {
        popCases++;
        const grown = pops.slice();
        grown[i]++;
        if (C.allocate({ seats, populations: grown })[i] >= alloc[i]) popOk++;
      }
    }
  }
  equal("one-at-a-time allocation always fills the house", fillOk, (7 ** 3 - 1) * 6);
  equal("a bigger house never takes a seat away", houseOk, (7 ** 3 - 1) * 6);
  equal("a lone population rise never costs that state a seat", popOk, popCases);

  /* "Modify the divisor until the rounded quotas add up": exactly the
   * cases whose fitting interval (low, high] is non-empty. */
  let intervalCases = 0;
  let intervalExists = 0;
  let intervalMatches = 0;
  let emptyOk = 0;
  for (let x = 0; x <= 6; x++) for (let y = 0; y <= 6; y++) for (let z = 0; z <= 6; z++) {
    const pops = [x, y, z];
    if (x + y + z === 0) continue;
    for (let seats = 1; seats <= 6; seats++) {
      intervalCases++;
      const iv = C.divisorInterval({ seats, populations: pops });
      if (iv.exists) {
        intervalExists++;
        const mid = (iv.low + iv.high) / 2;
        if (literalTotals(pops, seats, mid).rounded === seats &&
            pops.every((p, i) => literalTotals(pops, seats, mid).rows[i].rounded === iv.allocation[i])) {
          intervalMatches++;
        }
      } else if (iv.low >= iv.high - 1e-12) {
        emptyOk++;
      }
    }
  }
  equal("interval cases tried", intervalCases, (7 ** 3 - 1) * 6);
  check("some cases have no fitting divisor at all", intervalExists < intervalCases, `${intervalExists} of ${intervalCases}`);
  equal("every non-empty interval rounds to its allocation at its midpoint", intervalMatches, intervalExists);
  equal("every empty interval really is empty (low meets or passes high)", emptyOk, intervalCases - intervalExists);
}

/* ------------------------------- 5. the cases where the claim needs care */

{
  /* Two equal states, one seat: each quota crosses 1/2 at divisor 2, so the
   * rounded total jumps from 0 to 2 and steps over the seat count. */
  const tie = { seats: 1, populations: [1, 1] };
  const iv = C.divisorInterval(tie);
  check("two equal states and one seat have no fitting divisor", !iv.exists && iv.low === 2 && iv.high === 2);
  equal("above the jump the rounded total is 0", literalTotals([1, 1], 1, 2.01).rounded, 0);
  equal("at the jump it is already 2", literalTotals([1, 1], 1, 2).rounded, 2);
  let exactHundredths = 0;
  for (let d = 1; d <= 1000; d += 0.01) {
    if (Math.floor(1 / d + 0.5) * 2 === 1) exactHundredths++;
  }
  equal("no hundredth divisor gives one seat to two equal states", exactHundredths, 0);

  /* A fitting interval between two hundredths cannot be dialled in:
   * populations 19, 35, 18 with 38 seats fit only for divisors in
   * (1.891891…, 1.894736…], which contains no hundredth. */
  const narrow = { seats: 38, populations: [19, 35, 18] };
  const niv = C.divisorInterval(narrow);
  check("the narrow case does have a fitting interval of real divisors", niv.exists && niv.low > 1.89 && niv.high < 1.90, `${niv.low} ${niv.high}`);
  equal("at divisor 1.89 the rounded total is 39", C.analyze(C.setDivisor(narrow, 1.89)).totals.rounded, 39);
  equal("at divisor 1.90 the rounded total is 37", C.analyze(C.setDivisor(narrow, 1.90)).totals.rounded, 37);
  let narrowExact = 0;
  for (let cents = 100; cents <= 100000; cents++) {
    if (literalTotals(narrow.populations, 38, cents / 100).rounded === 38) narrowExact++;
  }
  equal("no hundredth divisor fits the narrow case", narrowExact, 0);

  /* A fitting interval below the divisor control's range is also out of
   * reach: populations 1 and 2 with 22 seats fit only below divisor 0.14. */
  const lowIv = C.divisorInterval({ seats: 22, populations: [1, 2] });
  check("a fitting interval can lie below the control's minimum of 1", lowIv.exists && lowIv.high < 1);
  equal("at the lowest allowed divisor the total is far from 22", C.analyze(C.setDivisor({ seats: 22, populations: [1, 2] }, 1)).totals.rounded, 3);

  /* With nobody at all there is no standard divisor to start from and no
   * divisor makes the rounded quotas add up. */
  const none = { seats: 5, populations: [0, 0], divisor: 10 };
  const na = C.analyze(none);
  equal("with zero population every quota is 0", na.rows.map((r) => r.standard + r.modified + r.rounded), [0, 0]);
  check("with zero population no divisor fits", !na.exact && !C.divisorInterval(none).exists && C.result(none) === null);
  equal("with zero population the one-at-a-time rule gives no seats", C.allocate(none), [0, 0]);
}

done("webster");
