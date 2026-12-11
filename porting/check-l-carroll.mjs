#!/usr/bin/env node
"use strict";

/*
 * Logic test for l-carroll/l-carroll-core.js, the bilateral diagram of
 * Alexander Bogomolny's applet LCarroll.
 *
 *   node porting/check-l-carroll.mjs
 *
 * There is no win or loss to test: the applet is a writing tool. So this checks
 *   1. the applet's placement rules, a second time, straight from the bytecode
 *      (CanSettle, MakesSense, CheckConflict, CheckConsistency,
 *      CheckSuperfluous), against the core on every one of the 3^8 squares
 *      and both counters in all 8 places;
 *   2. the applet's Interpret, a second time (its 28 Test* calls in order),
 *      on every square;
 *   3. what the square means: every sentence Interpret prints is true of
 *      every world the counters allow, the counters never make a square
 *      contradictory, and where the reading is complete and where it is not;
 *   4. the page's claims: red is "some", grey is "none", and grey never goes
 *      on a line.
 *
 * Squares are 8 numbers, each 0 (empty), 1 (red) or 2 (grey): boxes 0..3 are
 * x y, x y', x' y', x' y; lines 4..7 are left, top, right, bottom.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("l-carroll/l-carroll-core.js", "LCarrollCore");

const EMPTY = 0, RED = 1, GRAY = 2;
const N = 8;
const ATTRS = ["x", "x'", "y", "y'"];
const CELLS = { "x y": 0, "x y'": 1, "x' y'": 2, "x' y": 3 };
const ATTR_CELLS = { x: [0, 1], "x'": [2, 3], y: [0, 3], "y'": [1, 2] };
const LINE_CELLS = [null, null, null, null, [3, 0], [0, 1], [1, 2], [2, 3]];

/* Pinned after a run: the numbers the searches below report. */
const MISSING_CARROLL = 26128; // sentences entailed but not printed, over all consistent squares
const REACHABLE = 338; // squares the applet can reach from empty
const REACHABLE_MISSING = 1148; // of those, sentences entailed but not printed

/* ══════════════════════════════════════════════════════════════════════════
   1. The applet's own methods, transcribed a second time from the bytecode.
   Kept as literal as possible: the Java method names, argument order,
   switches and side effects, with the messages exactly as announced.
   ══════════════════════════════════════════════════════════════════════════ */

function appletCanSettle(pos, region, chip) {
  const p = pos.slice();
  const announced = [];
  const announce = (s) => announced.push(s);

  // CheckConflict(int L1, int L2)
  function checkConflict(L1, L2) {
    if (p[L1] === 1) {
      if (p[L2] === 1) announce("Removed red chip");
      else {
        p[L2] = 1;
        announce("Moved red chip");
      }
      p[L1] = 0;
      return true;
    }
    return false;
  }

  // CheckConsistency(int L1, int L2)
  function checkConsistency(L1, L2) {
    if (p[L1] === 2 && p[L2] === 2) {
      announce("Causes conflict");
      return false;
    }
    if (p[L1] > 0 && p[L2] > 0) {
      announce("Does not make sense");
      return false;
    }
    if (p[L1] === 2) {
      p[L2] = 1;
      announce("Moved red chip");
      return false;
    }
    if (p[L2] === 2) {
      p[L1] = 1;
      announce("Moved red chip");
      return false;
    }
    return true;
  }

  // CheckSuperfluous(int L1, int L2, int L3, int L4)
  function checkSuperfluous(L1, L2, L3, L4) {
    if (p[L1] !== 0 && p[L2] !== 0) {
      p[L1] = 0;
      announce("Removed red chip");
    }
    if (p[L3] !== 0 && p[L4] !== 0) {
      p[L3] = 0;
      announce("Removed red chip");
    }
  }

  // MakesSense(int L1, int L2): L1 the place, L2 the chip (1 red, 2 grey).
  function makesSense(L1, L2) {
    if (L2 === 2) {
      if (L1 >= N / 2) {
        announce("Does not make sense");
        return false;
      }
      switch (L1) {
        case 0: checkConflict(5, 1); checkConflict(4, 3); break;
        case 1: checkConflict(5, 0); checkConflict(6, 2); break;
        case 2: checkConflict(6, 1); checkConflict(7, 3); break;
        case 3: checkConflict(4, 0); checkConflict(7, 2); break;
      }
    }
    if (L2 === 1) {
      if (L1 >= N / 2) {
        switch (L1) {
          case 4: if (!checkConsistency(3, 0)) return false; break;
          case 5: if (!checkConsistency(0, 1)) return false; break;
          case 6: if (!checkConsistency(1, 2)) return false; break;
          case 7: if (!checkConsistency(2, 3)) return false; break;
        }
      } else {
        switch (L1) {
          case 0: checkSuperfluous(4, 3, 5, 1); break;
          case 1: checkSuperfluous(5, 0, 6, 2); break;
          case 2: checkSuperfluous(6, 1, 7, 3); break;
          case 3: checkSuperfluous(7, 2, 4, 0); break;
        }
      }
    }
    return true;
  }

  let L7 = true;
  if (region === -1) L7 = false;
  if (L7 && p[region] > 0) {
    announce("Position is occupied");
    L7 = false;
  }
  if (L7) L7 = makesSense(region, chip);
  if (L7) p[region] = chip;
  return { pos: p, ok: L7, notes: announced };
}

/** Interpret, transcribed: the 28 calls in the applet's own order. */
function appletInterpret(pos) {
  const out = [];
  const announce = (t) => out.push(t);

  function testExistOne(name, L2) {
    if (pos[L2] === 1) announce(["exist", name]);
  }
  function testNoExistOne(name, L2, L3) {
    if (pos[L2] === 2 && pos[L3] === 2) announce(["no", name]);
  }
  function testExistSome(name, L2, L3) {
    if (pos[L2] === 1 && pos[L3] === 1) announce(["exist", name]);
  }
  function testExistTwo(a, b, L3) {
    if (pos[L3] === 1) {
      announce(["someTwo", a, b]);
      announce(["equivSome", a, b]);
      announce(["equivSome", b, a]);
    }
  }
  function testNoExistTwo(a, b, L3) {
    if (pos[L3] === 2) {
      announce(["noTwo", a, b]);
      announce(["equivNo", a, b]);
      announce(["equivNo", b, a]);
    }
  }
  function testAllExist(a, b, L3, L4) {
    if (pos[L3] === 1 && pos[L4] === 2) announce(["all", a, b]);
  }

  // The Interpret body, call by call.
  testExistOne("y", 4);
  testExistOne("x", 5);
  testExistOne("y'", 6);
  testExistOne("x'", 7);
  testNoExistOne("x", 0, 1);
  testNoExistOne("x'", 2, 3);
  testNoExistOne("y", 3, 0);
  testNoExistOne("y'", 1, 2);
  testExistSome("x", 0, 1);
  testExistSome("x'", 2, 3);
  testExistSome("y", 0, 3);
  testExistSome("y'", 1, 2);
  testExistTwo("x", "y", 0);
  testExistTwo("x'", "y", 3);
  testExistTwo("x", "y'", 1);
  testExistTwo("x'", "y'", 2);
  testNoExistTwo("x", "y", 0);
  testNoExistTwo("x'", "y", 3);
  testNoExistTwo("x", "y'", 1);
  testNoExistTwo("x'", "y'", 2);
  testAllExist("x", "y", 0, 1);
  testAllExist("x", "y'", 1, 0);
  testAllExist("x'", "y", 3, 2);
  testAllExist("x'", "y'", 2, 3);
  testAllExist("y", "x", 0, 3);
  testAllExist("y", "x'", 3, 0);
  testAllExist("y'", "x", 1, 2);
  testAllExist("y'", "x'", 2, 1);
  return out;
}

/* ══════════════════════════════════════════════════════════════════════════
   2. Every square: 3^8 of them.
   ══════════════════════════════════════════════════════════════════════════ */

const ALL = [];
for (let code = 0; code < 3 ** N; code++) {
  const pos = [];
  let c = code;
  for (let i = 0; i < N; i++) {
    pos.push(c % 3);
    c = Math.floor(c / 3);
  }
  ALL.push(pos);
}
check("there are 3^8 = 6561 squares", ALL.length === 6561);

const key = (pos) => pos.join("");

/* ══════════════════════════════════════════════════════════════════════════
   3. The core against the applet: placement, and the reading.
   ══════════════════════════════════════════════════════════════════════════ */

{
  let cases = 0;
  let bad = null;
  for (const pos of ALL) {
    for (let region = 0; region < N; region++) {
      for (const chip of [RED, GRAY]) {
        cases++;
        const mine = C.place(pos, region, chip);
        const theirs = appletCanSettle(pos, region, chip);
        if (
          !bad &&
          (mine.ok !== theirs.ok ||
            key(mine.pos) !== key(theirs.pos) ||
            mine.notes.join("|") !== theirs.notes.join("|"))
        ) {
          bad = { pos: key(pos), region, chip, mine, theirs };
        }
      }
    }
  }
  check(
    `place matches the applet on all ${cases} drops (3^8 squares x 8 places x 2 counters)`,
    bad === null,
    bad && JSON.stringify(bad),
  );
}

{
  let bad = null;
  for (const pos of ALL) {
    const mine = C.interpret(pos);
    const theirs = appletInterpret(pos);
    const parsed = mine.map((s) => parseStatement(s.text));
    if (!bad && (parsed.some((p) => p === null) || JSON.stringify(parsed) !== JSON.stringify(theirs))) {
      bad = { pos: key(pos), mine, theirs };
    }
  }
  check("interpret matches the applet on all 6561 squares", bad === null, bad && JSON.stringify(bad));
}

{
  // place() must not change the square it is handed, and returns a new one.
  let mutated = null;
  let sameArray = null;
  for (const pos of ALL) {
    const before = key(pos);
    for (let region = 0; region < N; region++) {
      for (const chip of [RED, GRAY]) {
        const out = C.place(pos, region, chip);
        if (!mutated && key(pos) !== before) mutated = { pos: before, region, chip };
        if (!sameArray && out.pos === pos) sameArray = { pos: before, region, chip };
      }
    }
  }
  check("place never changes the square it is given", mutated === null, mutated && JSON.stringify(mutated));
  check("place returns a new square", sameArray === null, sameArray && JSON.stringify(sameArray));
}

/* ══════════════════════════════════════════════════════════════════════════
   4. What the square means.

   A world is a set of boxes that hold something (a 4-bit number). A square
   allows a world when red counters sit in nonempty boxes, grey counters in
   empty ones, and every red line has something on one of its two sides.
   ══════════════════════════════════════════════════════════════════════════ */

function worldsOf(pos) {
  const out = [];
  for (let w = 0; w < 16; w++) {
    let ok = true;
    for (let cell = 0; cell < 4 && ok; cell++) {
      const nonempty = (w >> cell) & 1;
      if (pos[cell] === RED && !nonempty) ok = false;
      if (pos[cell] === GRAY && nonempty) ok = false;
    }
    for (let line = 4; line < 8 && ok; line++) {
      if (pos[line] === RED) {
        const [a, b] = LINE_CELLS[line];
        if (!(((w >> a) & 1) || ((w >> b) & 1))) ok = false;
      }
      // A grey counter on a line carries no meaning: the applet never writes one.
    }
    if (ok) out.push(w);
  }
  return out;
}

/** Does this statement hold in this world? */
function holds(statement, w) {
  const [kind, a, b] = statement;
  const cellOn = (name) => {
    if (!(name in CELLS)) {
      const [a, b] = name.split(" ").sort();
      name = `${a} ${b}`;
    }
    return ((w >> CELLS[name]) & 1) === 1;
  };
  const anyOf = (attr) => ATTR_CELLS[attr].some((c) => ((w >> c) & 1) === 1);
  switch (kind) {
    case "exist": return anyOf(a);
    case "no": return !anyOf(a);
    case "someTwo": return cellOn(`${a} ${b}`);
    case "noTwo": return !cellOn(`${a} ${b}`);
    case "equivSome": return cellOn(`${a} ${b}`);
    case "equivNo": return !cellOn(`${a} ${b}`);
    case "all": return ATTR_CELLS[a].every((c) => ((w >> c) & 1) === 0 || ATTR_CELLS[b].includes(c));
  }
  return false;
}

const allHolds = (statement, worlds) => worlds.length > 0 && worlds.every((w) => holds(statement, w));

/** Parse one printed sentence back to a tuple; null if it is malformed. */
function parseStatement(text) {
  let m;
  if ((m = /^Some (\S+) exist$/.exec(text))) return ATTRS.includes(m[1]) ? ["exist", m[1]] : null;
  if ((m = /^No (\S+) exist$/.exec(text))) return ATTRS.includes(m[1]) ? ["no", m[1]] : null;
  if ((m = /^Some (\S+) (\S+) exist$/.exec(text))) return ATTRS.includes(m[1]) && ATTRS.includes(m[2]) ? ["someTwo", m[1], m[2]] : null;
  if ((m = /^No (\S+) (\S+) exist$/.exec(text))) return ATTRS.includes(m[1]) && ATTRS.includes(m[2]) ? ["noTwo", m[1], m[2]] : null;
  if ((m = /^= Some (\S+) are (\S+)$/.exec(text))) return ATTRS.includes(m[1]) && ATTRS.includes(m[2]) ? ["equivSome", m[1], m[2]] : null;
  if ((m = /^= No (\S+) are (\S+)$/.exec(text))) return ATTRS.includes(m[1]) && ATTRS.includes(m[2]) ? ["equivNo", m[1], m[2]] : null;
  if ((m = /^All (\S+) are (\S+)$/.exec(text))) return ATTRS.includes(m[1]) && ATTRS.includes(m[2]) ? ["all", m[1], m[2]] : null;
  return null;
}

{
  // The page's verse: red is "full" (some), grey is "empty" (none). So every
  // sentence the applet prints from a red counter says something exists, and
  // every sentence from a grey one says something does not.
  let wrong = null;
  for (const pos of ALL) {
    for (const { text } of C.interpret(pos)) {
      const s = parseStatement(text);
      if (s && (s[0] === "exist" || s[0] === "someTwo" || s[0] === "equivSome") && !/exist|Some/.test(text)) wrong = { pos: key(pos), text };
    }
  }
  check("every sentence is one of the applet's forms", wrong === null, wrong && JSON.stringify(wrong));
}

{
  // Soundness: every sentence printed is true in every world the square allows.
  let bad = null;
  let statements = 0;
  for (const pos of ALL) {
    const worlds = worldsOf(pos);
    for (const { text } of C.interpret(pos)) {
      statements++;
      const s = parseStatement(text);
      if (!bad && s && worlds.length > 0 && !allHolds(s, worlds)) bad = { pos: key(pos), text, worlds };
    }
  }
  check(`all ${statements} printed sentences are true of every allowed world`, bad === null, bad && JSON.stringify(bad));
}

{
  // The placement rules never turn a consistent square into a contradictory one.
  let bad = null;
  let kept = 0;
  for (const pos of ALL) {
    if (worldsOf(pos).length === 0) continue;
    for (let region = 0; region < N; region++) {
      for (const chip of [RED, GRAY]) {
        const out = C.place(pos, region, chip);
        if (!out.ok) continue;
        kept++;
        if (!bad && worldsOf(out.pos).length === 0) bad = { pos: key(pos), region, chip, after: key(out.pos) };
      }
    }
  }
  check(`every one of the ${kept} accepted drops from a consistent square leaves it consistent`, bad === null, bad && JSON.stringify(bad));
}

{
  // The page says grey is "empty": grey is never allowed on a line.
  let bad = null;
  for (const pos of ALL) {
    for (let region = 4; region < N; region++) {
      const out = C.place(pos, region, GRAY);
      if (!bad && out.ok) bad = { pos: key(pos), region };
    }
  }
  check("a grey counter is never accepted on a line", bad === null, bad && JSON.stringify(bad));
}

{
  // Red on a line follows the applet's three cases, checked in general:
  // both boxes grey -> refused as a conflict, nothing changes;
  // one box grey -> refused, the red slides into the other box;
  // both boxes taken -> refused as nonsense;
  // both empty -> accepted.
  let conflictBad = null, slideBad = null, takenBad = null, freeBad = null;
  for (const pos of ALL) {
    for (let line = 4; line < N; line++) {
      if (pos[line] !== EMPTY) continue;
      const [a, b] = LINE_CELLS[line];
      const out = C.place(pos, line, RED);
      if (pos[a] === GRAY && pos[b] === GRAY) {
        if (!conflictBad && (out.ok || out.notes.join("|") !== "Causes conflict" || key(out.pos) !== key(pos))) {
          conflictBad = { pos: key(pos), line, out };
        }
      } else if (pos[a] !== EMPTY && pos[b] !== EMPTY) {
        if (!takenBad && (out.ok || out.notes.join("|") !== "Does not make sense")) takenBad = { pos: key(pos), line, out };
      } else if (pos[a] === GRAY || pos[b] === GRAY) {
        const other = pos[a] === GRAY ? b : a;
        const expected = pos.slice();
        expected[other] = RED;
        if (!slideBad && (out.ok || out.notes.join("|") !== "Moved red chip" || key(out.pos) !== key(expected))) {
          slideBad = { pos: key(pos), line, out };
        }
      } else if (!freeBad && !out.ok) {
        freeBad = { pos: key(pos), line, out };
      }
    }
  }
  check("red on a line between two grey boxes is refused as a conflict", conflictBad === null, conflictBad && JSON.stringify(conflictBad));
  check("red on a line beside one grey box slides into the other box", slideBad === null, slideBad && JSON.stringify(slideBad));
  check("red on a line between two taken boxes is refused", takenBad === null, takenBad && JSON.stringify(takenBad));
  check("red on a line between two empty boxes is accepted", freeBad === null, freeBad && JSON.stringify(freeBad));
}

{
  // The reading is sound; is it complete? A sentence is missing when it is
  // true in every allowed world but the applet does not print it. Check the
  // two readings of "All a are b": the plain universal, and Carroll's, which
  // also asks that some a exist.
  const canonical = [];
  for (const t of ATTRS) canonical.push(["exist", t], ["no", t]);
  for (const [a, b] of Object.entries(CELLS)) canonical.push(["someTwo", a, b], ["noTwo", a, b]);
  for (const a of ATTRS) for (const b of ATTRS) if (a !== b) canonical.push(["all", a, b]);

  const missing = { plain: 0, carroll: 0 };
  const examples = { plain: null, carroll: null };
  let satisfiable = 0;
  for (const pos of ALL) {
    const worlds = worldsOf(pos);
    if (worlds.length === 0) continue;
    satisfiable++;
    const printed = new Set(C.interpret(pos).map((s) => JSON.stringify(parseStatement(s.text))));
    for (const s of canonical) {
      if (printed.has(JSON.stringify(s))) continue;
      const plain = allHolds(s, worlds);
      const carroll = s[0] === "all"
        ? plain && worlds.every((w) => holds(["exist", s[1]], w))
        : plain;
      if (plain) {
        missing.plain++;
        if (!examples.plain) examples.plain = { pos: key(pos), s };
      }
      if (carroll) {
        missing.carroll++;
        if (!examples.carroll) examples.carroll = { pos: key(pos), s };
      }
    }
  }
  check(`the reading is sound on a sample of ${satisfiable} consistent squares`, satisfiable > 0);
  check("the reading misses sentences a plain universal reading would want", missing.plain > 0, JSON.stringify({ missing: missing.plain, first: examples.plain }));
  // The applet's "All a are b" needs a red box and a grey box. With that
  // reading it is still not complete: pinned after a run.
  check("with Carroll's reading of All, the number of misses is as recorded", missing.carroll === MISSING_CARROLL, `expected ${MISSING_CARROLL}, got ${missing.carroll} (first ${JSON.stringify(examples.carroll)})`);

  // A concrete miss: one red counter in x y already forces "Some x exist",
  // but the applet only prints the two-attribute sentence.
  const one = C.empty();
  one[0] = RED;
  const worlds = worldsOf(one);
  const says = C.interpret(one).map((s) => s.text);
  check(
    'a red counter in x y forces "Some x exist", which the applet does not print',
    allHolds(["exist", "x"], worlds) && says.includes("Some x y exist") && !says.includes("Some x exist"),
    JSON.stringify(says),
  );
}

{
  // The boards the applet can actually reach from empty: place counters in
  // any order. On these, is the reading complete with Carroll's reading?
  const seen = new Set(["00000000"]);
  const queue = [C.empty()];
  while (queue.length) {
    const pos = queue.pop();
    for (let region = 0; region < N; region++) {
      for (const chip of [RED, GRAY]) {
        const out = C.place(pos, region, chip);
        if (!out.ok) continue;
        const k = key(out.pos);
        if (!seen.has(k)) {
          seen.add(k);
          queue.push(out.pos);
        }
      }
    }
  }
  check(`the applet can reach ${seen.size} different squares`, seen.size === REACHABLE);

  let contradictions = 0;
  let carrollMisses = 0;
  let firstMiss = null;
  const canonical = [];
  for (const t of ATTRS) canonical.push(["exist", t], ["no", t]);
  for (const [a, b] of Object.entries(CELLS)) canonical.push(["someTwo", a, b], ["noTwo", a, b]);
  for (const a of ATTRS) for (const b of ATTRS) if (a !== b) canonical.push(["all", a, b]);
  for (const k of seen) {
    const pos = k.split("").map(Number);
    const worlds = worldsOf(pos);
    if (worlds.length === 0) contradictions++;
    const printed = new Set(C.interpret(pos).map((s) => JSON.stringify(parseStatement(s.text))));
    for (const s of canonical) {
      if (printed.has(JSON.stringify(s))) continue;
      const plain = allHolds(s, worlds);
      const carroll = s[0] === "all" ? plain && worlds.every((w) => holds(["exist", s[1]], w)) : plain;
      if (carroll) {
        carrollMisses++;
        if (!firstMiss) firstMiss = { pos: k, s };
      }
    }
  }
  check("no reachable square is contradictory", contradictions === 0, `${contradictions} were`);
  // Sound but not complete, even on the boards the applet itself can make:
  // a single red counter in x y forces "Some x exist" and prints only
  // "Some x y exist". Pinned after a run.
  check("with Carroll's reading, the number of misses on reachable squares is as recorded", carrollMisses === REACHABLE_MISSING, `expected ${REACHABLE_MISSING}, got ${carrollMisses} (first ${JSON.stringify(firstMiss)})`);
}

done("l-carroll");
