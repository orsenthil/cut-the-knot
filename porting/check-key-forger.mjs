#!/usr/bin/env node
"use strict";

/*
 * Logic test for key-forger/key-forger-core.js.
 *
 *   node porting/check-key-forger.mjs
 *
 * Verifies:
 *  - Puzzle parameters (p*q = n, (p-1)(q-1) = phi, gcd(e, phi) = 1).
 *  - extGcd Bézout identity and modInverse (including Gardner 1977: 17*157 ≡ 1 mod 2668).
 *  - RSA round-trip (M^e)^d mod n === M for all puzzles (exhaustive on small n).
 *  - Bézout invariant r = ce*e + cphi*phi at every step of exact and partial subtraction.
 *  - Negative coefficient normalization (Challenge n = 3233 -> -367 -> 2753).
 *  - Undo, direct key submission, strike limit loss, give up, and state serialization.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("key-forger/key-forger-core.js", "KeyForgerCore");

// 1. Curated puzzle count and parameter consistency
equal("five curated puzzles defined", C.PUZZLES.length, 5);

{
  let ok = true;
  for (const p of C.PUZZLES) {
    if (p.p * p.q !== p.n) ok = false;
    if ((p.p - 1) * (p.q - 1) !== p.phi) ok = false;
    if (C.extGcd(p.e, p.phi).g !== 1) ok = false;
  }
  check("all puzzle parameters satisfy n=p*q, phi=(p-1)(q-1), gcd(e,phi)=1", ok);
}

// 2. Gardner 1977 exact check
equal("Gardner 1977: modInverse(17, 2668) === 157", C.modInverse(17, 2668), 157);
equal("Gardner 1977: (17 * 157) mod 2668 === 1", (17 * 157) % 2668, 1);

// 3. extGcd Bézout identity and modInverse across all puzzles and non-coprime case
{
  let ok = true;
  for (const p of C.PUZZLES) {
    const { g, x, y } = C.extGcd(p.e, p.phi);
    if (g !== 1 || p.e * x + p.phi * y !== 1) ok = false;
    if (C.modInverse(p.e, p.phi) !== p.d) ok = false;
    if ((p.e * p.d) % p.phi !== 1) ok = false;
  }
  check("extGcd and modInverse match every curated puzzle", ok);
}

equal("modInverse returns null when gcd(e, phi) > 1", C.modInverse(6, 40), null);

// 4. RSA round-trip (M^e)^d mod n === M on sample messages for all puzzles
{
  let ok = true;
  for (const p of C.PUZZLES) {
    const v = C.verifyKey(p, p.d);
    if (!v.ok || v.decrypted !== p.sampleM) ok = false;
  }
  check("(M^e)^d mod n === M holds on sample messages for all 5 puzzles", ok);
}

// 5. Exhaustive RSA round-trip on small puzzles (n=55, 91, 187)
{
  let ok = true;
  for (let i = 0; i < 3; i++) {
    const p = C.PUZZLES[i];
    for (let m = 0; m < p.n; m++) {
      const c = C.modPow(m, p.e, p.n);
      const dec = C.modPow(c, p.d, p.n);
      if (dec !== m) {
        ok = false;
        break;
      }
    }
  }
  check("exhaustive (M^e)^d mod n === M for every M in 0..n-1 on first 3 puzzles", ok);
}

// 6. Broad RSA round-trip on Gardner 1977 (n=2773) and Challenge (n=3233)
{
  let ok = true;
  for (const idx of [3, 4]) {
    const p = C.PUZZLES[idx];
    for (let m = 0; m < p.n; m += 13) {
      const c = C.modPow(m, p.e, p.n);
      const dec = C.modPow(c, p.d, p.n);
      if (dec !== m) {
        ok = false;
        break;
      }
    }
  }
  check("(M^e)^d mod n === M across 200+ messages on Gardner 1977 and Challenge", ok);
}

// 7. Exact-quotient Euclid play on every puzzle preserves Bézout invariant at every step
{
  let invOk = true;
  let winOk = true;
  for (let idx = 0; idx < C.PUZZLES.length; idx++) {
    let s = C.start({ puzzleIndex: idx });
    const { e, phi, d } = s.puzzle;
    if (!C.verifyInvariant(s.rowA, e, phi) || !C.verifyInvariant(s.rowB, e, phi)) invOk = false;
    let guard = 0;
    while (s.status === "playing" && guard < 50) {
      const { maxQ } = C.getLargerSmaller(s);
      s = C.subtractStep(s, maxQ);
      if (!C.verifyInvariant(s.rowA, e, phi) || !C.verifyInvariant(s.rowB, e, phi)) invOk = false;
      guard++;
    }
    if (s.status !== "won" || s.forgedD !== d || !s.verification || !s.verification.ok) {
      winOk = false;
    }
  }
  check("Bézout invariant r = ce*e + cphi*phi holds at every step on all 5 puzzles", invOk);
  check("exact-quotient subtraction forges the exact secret key d on all 5 puzzles", winOk);
}

// 8. Gardner 1977 exact 2-step sequence
{
  let s = C.start({ puzzleId: "gardner-1977" });
  s = C.subtractStep(s, 156);
  equal("Gardner step 1 remainder is 16", s.rowA.r, 16);
  s = C.subtractStep(s, 1);
  equal("Gardner step 2 wins with d = 157 in 2 steps", `${s.status}:${s.forgedD}:${s.steps}`, "won:157:2");
}

// 9. Challenge (n=3233) produces negative coefficient -367 normalized to 2753
{
  let s = C.start({ puzzleId: "challenge" });
  s = C.subtractStep(s, 183); // 3120 - 183*17 = 9
  s = C.subtractStep(s, 1);   // 17 - 1*9 = 8
  s = C.subtractStep(s, 1);   // 9 - 1*8 = 1, ce = -367
  equal("Challenge final row has ce = -367", s.rowA.ce, -367);
  equal("Challenge normalizes -367 mod 3120 to d = 2753", `${s.status}:${s.forgedD}`, "won:2753");
}

// 10. Partial subtractions (x10, x1, x1, x1) on Starter preserve invariant and win
{
  let s = C.start({ puzzleId: "starter" });
  let invOk = true;
  for (const q of [10, 1, 1, 1]) {
    s = C.subtractStep(s, q);
    if (!C.verifyInvariant(s.rowA, s.puzzle.e, s.puzzle.phi) || !C.verifyInvariant(s.rowB, s.puzzle.e, s.puzzle.phi)) {
      invOk = false;
    }
  }
  check("partial subtractions (10, 1, 1, 1) keep Bézout invariant and win Starter", invOk && s.status === "won" && s.forgedD === 27 && s.steps === 4);
}

// 11. Undo restores exact previous state
{
  let s0 = C.start({ puzzleId: "medium" });
  let s1 = C.subtractStep(s0, 10);
  let s2 = C.undo(s1);
  equal("undo restores Row A remainder and step count", `${s2.rowA.r}:${s2.steps}`, `${s0.rowA.r}:0`);
}

// 12. Direct key submission: wrong key adds a strike, right key wins
{
  let s = C.start({ puzzleId: "starter" });
  s = C.submitKey(s, 10);
  equal("wrong direct key records 1 strike and stays playing", `${s.status}:${s.mistakes}`, "playing:1");
  s = C.submitKey(s, 27);
  equal("correct direct key wins immediately with verification", `${s.status}:${s.forgedD}:${s.verification.ok}`, "won:27:true");
}

// 13. Overshooting q > maxQ does not corrupt rows and 5 strikes trigger loss
{
  let s = C.start({ puzzleId: "starter" });
  for (let i = 0; i < 5; i++) {
    s = C.subtractStep(s, 999);
  }
  equal("5 invalid subtractions trigger loss without altering rows", `${s.status}:${s.mistakes}:${s.rowA.r}:${s.rowB.r}`, "lost:5:40:3");
}

// 14. Give up transitions cleanly to lost
{
  let s = C.start({ puzzleId: "gardner-1977" });
  s = C.giveUp(s);
  equal("giveUp sets status to lost", s.status, "lost");
}

// 15. serializeState returns compact snapshot
{
  const s = C.start({ puzzleId: "gardner-1977" });
  const snap = C.serializeState(s);
  check("serializeState captures puzzleId, rows, steps, mistakes, status", snap.puzzleId === "gardner-1977" && snap.rowA.r === 2668 && snap.rowB.r === 17 && snap.status === "playing");
}

done("key-forger");
