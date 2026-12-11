#!/usr/bin/env node
"use strict";

/*
 * Logic test for lucky-sieve/lucky-sieve-core.js.
 *
 *   node porting/check-lucky-sieve.mjs
 *
 * The applet's table dimension runs 2..30, so N = 4..900: small enough to try
 * every size and every intermediate state.
 *
 * 1. The rules: start, one step, the end, clamping, and that step is pure.
 * 2. The page's claims: after removing every other number the first left-over
 *    after 1 is 3, then 7, then 9; 13 is lucky; the survivors are the lucky
 *    numbers (OEIS A000959) and twin pairs exist. Also that the table size
 *    changes how far you look, not which numbers are lucky.
 * 3. A second transcription of the applet's own Reset and RemoveMore, loop for
 *    loop from the bytecode, compared with the core after every step of every
 *    size.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("lucky-sieve/lucky-sieve-core.js", "LuckySieveCore");

/* ------------------------------------------------------------ 1. the rules */
{
  const s = C.start({});
  equal("defaults: size 10, N = 100, 1 lucky, all in play", [s.size, s.n, s.which[0], s.luckies.length, s.steps], [10, 100, 1, 100, 0]);
  equal("clamped to the applet's 2..30", [C.start({ size: 1 }).size, C.start({ size: 99 }).size, C.start({ size: 7.9 }).size], [2, 30, 7]);
  equal("N = size * size", C.start({ size: 30 }).n, 900);

  const first = C.step(s);
  equal("first step is m = 2", C.nextCandidate(s), 2);
  equal("after it the evens are crossed and 1 and 2 are marked", [first.which[0], first.which[1], first.which[3]], [1, 2, 2]);
  equal("the list is now the odds", first.luckies.slice(0, 4), [1, 3, 5, 7]);
  equal("the next candidate is 3", C.nextCandidate(first), 3);
  equal("step does not change the position it is given", [s.which[1], s.luckies.length, s.steps], [0, 100, 0]);
  check("not over until the sieve is", C.result(first) === null && C.result(C.finish(s)) === "done");
  const end = C.finish(s);
  check("finish leaves nothing in play and is idempotent", end.which.every((w) => w !== 0) && C.finish(end) === end);
  check("stepping past the end keeps the position", C.step(end).steps === end.steps);
  equal("each step marks exactly one new lucky number", [end.steps, C.luckyNumbers(end).length], [end.steps, end.steps]);
}

/* ------------------------------------------- 2. every case, where it is small */

// The lucky numbers up to 900, from the textbook process on a long list.
function luckyReference(limit) {
  let list = [];
  for (let i = 1; i <= 20000; i++) list.push(i);
  list = list.filter((x) => x % 2 === 1); // remove every other number
  for (let k = 1; k < list.length; k++) {
    const m = list[k];
    if (m > list.length) break;
    const next = [];
    list.forEach((x, i) => { if ((i + 1) % m !== 0) next.push(x); });
    list = next;
  }
  return list.filter((x) => x <= limit);
}

const A000959 = [1, 3, 7, 9, 13, 15, 21, 25, 31, 33, 37, 43, 49, 51, 63, 67, 69, 73, 75, 79, 87, 93, 99];

{
  const ref = luckyReference(900);
  equal("the reference sieve gives A000959's first 23 terms up to 99", ref.filter((x) => x <= 99), A000959);

  let worst = "";
  for (let size = 2; size <= 30; size++) {
    const end = C.finish(C.start({ size }));
    const got = C.luckyNumbers(end);
    const want = ref.filter((x) => x <= size * size);
    if (JSON.stringify(got) !== JSON.stringify(want)) worst = `size ${size}: ${got} != ${want}`;
  }
  check("for every size 2..30 the survivors are exactly the lucky numbers up to N", worst === "", worst);

  // The page's own sentences, read off one table (N = 100).
  const s = C.start({ size: 10 });
  const ms = [];
  let cur = s;
  while (C.canStep(cur)) { ms.push(C.nextCandidate(cur)); cur = C.step(cur); }
  equal("the sieve steps are 2, 3, 7, 9, 13, 15, ...", ms.slice(0, 6), [2, 3, 7, 9, 13, 15]);

  // "Remove every other number. The first (after 1) left-over number is 3."
  const afterTwo = C.step(s);
  equal("after removing every other number, the first left-over after 1 is 3", afterTwo.luckies.find((x) => x > 1), 3);
  // "Mark 3 ... The first left-over number past three is 7."
  const afterThree = C.step(afterTwo);
  equal("after the 3 step, the first left-over past 3 is 7", afterThree.luckies.find((x) => x > 3), 7);
  // "Mark 7 ... The next number is 9."
  const afterSeven = C.step(afterThree);
  equal("after the 7 step, the next number is 9", afterSeven.luckies.find((x) => x > 7), 9);

  // "One may observe that 13 belongs to the sequence."
  check("13 is lucky in every table big enough to hold it", [4, 7, 10, 30].every((d) => C.luckyNumbers(C.finish(C.start({ size: d }))).includes(13)));

  // Distribution claims: no even number is lucky, and twin pairs exist.
  const all = C.luckyNumbers(C.finish(C.start({ size: 30 })));
  check("no even number is lucky", all.every((x) => x % 2 === 1));
  const twins = [];
  for (const p of all) if (all.includes(p + 2)) twins.push(p);
  equal("twin lucky pairs up to 100 (p, p + 2)", twins.filter((p) => p < 100), [1, 7, 13, 31, 49, 67, 73]);
  check("twin pairs keep appearing up to 900", twins.length >= 20, `${twins.length} pairs`);

  // "The table dimension only says how far to look": a prefix property.
  let prefix = true;
  let prev = [];
  for (let size = 2; size <= 30; size++) {
    const got = C.luckyNumbers(C.finish(C.start({ size })));
    if (JSON.stringify(got.slice(0, prev.length)) !== JSON.stringify(prev)) prefix = false;
    prev = got;
  }
  check("the lucky numbers up to N do not depend on the table size", prefix);
}

/* ----------------------------- 3. the same answers as the applet's own method */

// Reset() and RemoveMore(), transcribed from LuckySieveCanvas's bytecode:
// Which[] is 0 in play, 1 lucky, 2 crossed; Luckies is the Vector of numbers.
function appletStates(size) {
  const N = size * size;
  const Which = new Array(N);
  const Luckies = [];
  const states = [];
  const ms = [];
  // Reset(): fill, 1 is lucky, the Vector holds every number.
  for (let i = 0; i < N; i++) { Which[i] = 0; Luckies.push(i + 1); }
  Which[0] = 1;
  states.push({ which: Which.slice(), luckies: Luckies.slice() });
  for (;;) {
    // RemoveMore(): find the first unmarked from index 1.
    let m = 1, k = 0, i = 1;
    while (i < Luckies.length) {
      const num = Luckies[i];
      if (Which[num - 1] !== 0) { i += 1; continue; }
      m = num;
      k = num - 1;
      Which[num - 1] = 1;
      break;
    }
    if (k === 0) return { states, ms }; // NextStep.setEnabled(false); return
    ms.push(m);
    // cross out Luckies[k], Luckies[k + m], ...
    i = k;
    while (i < Luckies.length) {
      const num = Luckies[i];
      Which[num - 1] = 2;
      i += m;
    }
    Luckies.length = 0;
    for (i = 0; i < N; i += 1) if (Which[i] === 1 || Which[i] === 0) Luckies.push(i + 1);
    states.push({ which: Which.slice(), luckies: Luckies.slice() });
  }
}

{
  let bad = "";
  let badM = "";
  for (let size = 2; size <= 30; size++) {
    const applet = appletStates(size);
    const core = [{ which: C.start({ size }).which.slice(), luckies: C.start({ size }).luckies.slice() }];
    const ms = [];
    let s = C.start({ size });
    while (C.canStep(s)) { ms.push(C.nextCandidate(s)); s = C.step(s); core.push({ which: s.which.slice(), luckies: s.luckies.slice() }); }
    if (JSON.stringify(applet.states) !== JSON.stringify(core)) bad = `size ${size}`;
    if (JSON.stringify(applet.ms) !== JSON.stringify(ms)) badM = `size ${size}`;
  }
  check("every state matches Reset + RemoveMore, all sizes 2..30", bad === "", bad);
  check("the step numbers match too", badM === "", badM);
}

done("lucky-sieve");
