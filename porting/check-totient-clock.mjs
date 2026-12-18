#!/usr/bin/env node
"use strict";

/*
 * Logic test for totient-clock/totient-clock-core.js.
 *
 *   node porting/check-totient-clock.mjs
 *
 * Exhaustively checks over all preset composite moduli n = p * q:
 *  1. totient(p, q) equals |units(n)| and units + deadSpokes partition 0..n-1.
 *  2. Euler's theorem: a^phi(n) ≡ 1 (mod n) for every unit a.
 *  3. Every unit's power orbit terminates at 1, has no repeats, and its
 *     length divides phi(n); dead spokes produce an empty orbit.
 *  4. mapPowers(n, e) is a bijection (zero collisions) if and only if
 *     gcd(e, phi(n)) === 1, for every candidate exponent 2 <= e < phi(n).
 *  5. Game state transitions: checkPhi, tryExponent win/strike/lose,
 *     re-trying an already-tried bad exponent does not double-penalize,
 *     post-outcome moves are ignored, and selectSpoke works for units only.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("totient-clock/totient-clock-core.js", "TotientClockCore");

// 1. gcd & modPow fundamentals
equal("gcd(48, 18) === 6", C.gcd(48, 18), 6);
equal("gcd(17, 40) === 1", C.gcd(17, 40), 1);
equal("modPow(2, 10, 15) === 4", C.modPow(2, 10, 15), 4);
equal("modPow(7, 0, 15) === 1", C.modPow(7, 0, 15), 1);

// 2. Presets metadata & totient counts
equal("5 presets defined", C.PRESETS.length, 5);
{
  let phiOk = true;
  let partitionOk = true;
  for (const pr of C.PRESETS) {
    const live = C.units(pr.n);
    const dead = C.deadSpokes(pr.n);
    if (pr.p * pr.q !== pr.n || C.totient(pr.p, pr.q) !== pr.phi || live.length !== pr.phi) {
      phiOk = false;
    }
    const all = live.concat(dead).sort((a, b) => a - b);
    if (all.length !== pr.n || all.some((v, i) => v !== i)) {
      partitionOk = false;
    }
  }
  check("every preset satisfies n = p*q and |units(n)| = (p-1)(q-1) = phi", phiOk);
  check("units(n) and deadSpokes(n) partition 0..n-1 for every preset", partitionOk);
}

// 3. Exhaustive Euler's theorem check for all units of all preset moduli
{
  let eulerOk = true;
  let totalUnits = 0;
  for (const pr of C.PRESETS) {
    for (const a of C.units(pr.n)) {
      totalUnits++;
      if (C.modPow(a, pr.phi, pr.n) !== 1) eulerOk = false;
    }
  }
  check(`Euler's theorem a^phi(n) ≡ 1 (mod n) holds for all ${totalUnits} units across all presets`, eulerOk);
}

// 4. Exhaustive orbit check: ends at 1, unique elements, length divides phi(n)
{
  let orbitOk = true;
  let deadOrbitOk = true;
  for (const pr of C.PRESETS) {
    for (const a of C.units(pr.n)) {
      const seq = C.orbit(a, pr.n);
      const unique = new Set(seq);
      if (seq.length === 0 || seq[0] !== a || seq[seq.length - 1] !== 1) orbitOk = false;
      if (unique.size !== seq.length) orbitOk = false;
      if (pr.phi % seq.length !== 0) orbitOk = false;
      // Verify consecutive powers
      for (let i = 0; i < seq.length; i++) {
        if (seq[i] !== C.modPow(a, i + 1, pr.n)) orbitOk = false;
      }
    }
    for (const d of C.deadSpokes(pr.n)) {
      if (C.orbit(d, pr.n).length !== 0) deadOrbitOk = false;
    }
  }
  check("every live spoke orbit ends at 1, has distinct powers, and divides phi(n)", orbitOk);
  check("every dead spoke returns an empty orbit", deadOrbitOk);
}

// 5. Exhaustive bijection iff gcd(e, phi(n)) === 1 for all presets and all 2 <= e < phi(n)
{
  let iffOk = true;
  let pairCountOk = true;
  let collisionAuditOk = true;
  let testedPairs = 0;
  for (const pr of C.PRESETS) {
    for (let e = 2; e < pr.phi; e++) {
      testedPairs++;
      const m = C.mapPowers(pr.n, e);
      const coprime = C.gcd(e, pr.phi) === 1;
      if (m.bijection !== coprime) iffOk = false;
      if (m.pairs.length !== pr.phi) pairCountOk = false;
      if (!m.bijection) {
        if (m.collisions.length === 0) collisionAuditOk = false;
        for (const col of m.collisions) {
          if (col.sources.length < 2) collisionAuditOk = false;
          for (const s of col.sources) {
            if (C.modPow(s, e, pr.n) !== col.target) collisionAuditOk = false;
          }
        }
      } else if (m.collisions.length !== 0 || m.collisionSources.length !== 0) {
        collisionAuditOk = false;
      }
    }
  }
  check(`mapPowers(n, e) is a bijection iff gcd(e, phi(n)) === 1 (${testedPairs} (n, e) pairs)`, iffOk);
  check("mapPowers maps all phi(n) live spokes for every (n, e)", pairCountOk);
  check("every reported collision has >= 2 sources mapping to the same target", collisionAuditOk);
}

// 6. Specific concrete examples from the math section
{
  const m = C.mapPowers(15, 2);
  check("mod 15, e=2 collides 2 and 7 onto 4", !m.bijection && m.collisions.some((c) => c.target === 4 && c.sources.includes(2) && c.sources.includes(7)));
  equal("orbit(2, 15) has length 4", C.orbit(2, 15).join(","), "2,4,8,1");
}

// 7. Gameplay state machine: start, checkPhi, tryExponent win/loss/strikes
{
  const s0 = C.start({ presetIndex: 0, mode: "lock" });
  equal("start defaults to mod 15, lock mode, 0 strikes", `${s0.n}:${s0.phi}:${s0.mode}:${s0.strikes}`, "15:8:lock:0");

  const wrongPhi = C.checkPhi(s0, 10);
  check("checkPhi rejects wrong guess", !wrongPhi.correct && !wrongPhi.state.phiSolved);

  const rightPhi = C.checkPhi(wrongPhi.state, 8);
  check("checkPhi accepts phi(15) = 8", rightPhi.correct && rightPhi.state.phiSolved);

  // Win path on mod 15: e = 3 is coprime to 8
  const winRes = C.tryExponent(s0, 3);
  check("trying safe exponent e=3 on mod 15 wins immediately", winRes.valid && winRes.safe && winRes.outcome === "win" && winRes.state.strikes === 0);

  // Post-win move is ignored
  const afterWin = C.tryExponent(winRes.state, 2);
  check("exponent attempts after win are rejected", !afterWin.valid && afterWin.alreadyOver === true);

  // Loss path on mod 15: bad exponents are 2, 4, 6 (gcd with 8 > 1)
  const r1 = C.tryExponent(s0, 2);
  const r1Dup = C.tryExponent(r1.state, 2);
  check("re-trying same bad exponent does not add a second strike", r1.state.strikes === 1 && r1Dup.state.strikes === 1 && r1Dup.alreadyTried);

  const r2 = C.tryExponent(r1Dup.state, 4);
  const r3 = C.tryExponent(r2.state, 6);
  check("3 distinct bad exponents cause a loss", r2.state.strikes === 2 && r2.outcome === null && r3.state.strikes === 3 && r3.outcome === "lose");

  // Orbit spoke selection
  const spBad = C.selectSpoke(s0, 5);
  const spGood = C.selectSpoke(s0, 7);
  check("selectSpoke rejects dead spoke 5 and accepts live spoke 7", !spBad.valid && spGood.valid && spGood.state.selectedSpoke === 7 && spGood.orbit.length === 4);
}

done("totient-clock");
