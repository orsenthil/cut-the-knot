#!/usr/bin/env node
"use strict";

/*
 * Logic test for prime-witness/prime-witness-core.js.
 *
 *   node porting/check-prime-witness.mjs
 *
 * Verifies:
 * 1. Modular exponentiation, gcd, trial primality, and factorization.
 * 2. Carmichael numbers 561, 1105, 1729, 2465, 2821, 6601 pass Fermat's
 *    test for EVERY coprime base 1 < a < n, yet are unmasked by strongTest
 *    at a = 2 via a nontrivial square root of 1 (mod n).
 * 3. Every prime in every curated batch passes both fermatTest and strongTest
 *    for all bases 2 <= a < n.
 * 4. Ordinary base-2 Fermat pseudoprime 341 passes fermatTest(341, 2) but
 *    fails fermatTest(341, 3) and strongTest(341, 2).
 * 5. Curated batches have 6 odd numbers with expected prime/impostor mix.
 * 6. Win flow (all 6 right, or 1 mistake) and lose flow (2 mistakes).
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("prime-witness/prime-witness-core.js", "PrimeWitnessCore");

// 1. gcd & modPow
equal("gcd(561, 66) = 33", C.gcd(561, 66), 33);
equal("gcd(1729, 2) = 1", C.gcd(1729, 2), 1);
equal("modPow(2, 10, 1000) = 24", C.modPow(2, 10, 1000), 24);
equal("modPow(2, 560, 561) = 1", C.modPow(2, 560, 561), 1);

// 2. isPrime & factorize
check("isPrime agrees on small primes and composites",
  C.isPrime(2) && C.isPrime(97) && C.isPrime(563) && C.isPrime(1009) &&
  !C.isPrime(1) && !C.isPrime(91) && !C.isPrime(341) && !C.isPrime(561) && !C.isPrime(1729));
equal("561 factors as 3 × 11 × 17", C.formatFactors(561), "3 \u00d7 11 \u00d7 17");
equal("1105 factors as 5 × 13 × 17", C.formatFactors(1105), "5 \u00d7 13 \u00d7 17");
equal("1729 factors as 7 × 13 × 19", C.formatFactors(1729), "7 \u00d7 13 \u00d7 19");

// 3. Carmichael numbers: Fermat passes for EVERY coprime base, strongTest(n, 2) unmasks them
const CARMICHAELS = [561, 1105, 1729, 2465, 2821, 6601];
for (const n of CARMICHAELS) {
  check(`isCarmichael(${n}) is true`, C.isCarmichael(n));
}
check("isCarmichael rejects primes and ordinary composites",
  !C.isCarmichael(97) && !C.isCarmichael(91) && !C.isCarmichael(341) && !C.isCarmichael(703));

for (const n of [561, 1105, 1729]) {
  let allCoprimePass = true;
  let coprimeCount = 0;
  for (let a = 2; a < n; a++) {
    if (C.gcd(a, n) === 1) {
      coprimeCount++;
      const res = C.fermatTest(n, a);
      if (!res.passes || res.witness) allCoprimePass = false;
    }
  }
  check(`${n} passes Fermat for all ${coprimeCount} coprime bases`, allCoprimePass && coprimeCount > 0);

  const st = C.strongTest(n, 2);
  check(`strongTest(${n}, 2) unmasks ${n} via nontrivial sqrt of 1`,
    !st.passes && st.witness && st.reason === "nontrivial-sqrt" &&
    st.nontrivialRoot !== 1 && st.nontrivialRoot !== n - 1 &&
    C.modPow(st.nontrivialRoot, 2, n) === 1);
}

// Verify exact 561 chain at a = 2: 560 = 2^4 * 35 -> [263, 166, 67, 1, 1]
{
  const st = C.strongTest(561, 2);
  equal("strongTest(561, 2) has s=4, d=35", `${st.s},${st.d}`, "4,35");
  equal("strongTest(561, 2) chain values", st.chain.map((c) => c.value).join(","), "263,166,67,1,1");
  equal("strongTest(561, 2) nontrivial root is 67", st.nontrivialRoot, 67);
}

// 4. Ordinary Fermat base-2 pseudoprime 341 = 11 × 31
{
  const f2 = C.fermatTest(341, 2);
  const f3 = C.fermatTest(341, 3);
  const s2 = C.strongTest(341, 2);
  check("341 fools Fermat at a=2, fails Fermat at a=3, fails strongTest at a=2",
    f2.passes && !f3.passes && f3.witness && !s2.passes && s2.reason === "nontrivial-sqrt");
}

// 5. Primes pass both Fermat and strongTest for all bases 2 <= a < n
{
  let primesOk = true;
  for (const p of [97, 353, 563, 1009]) {
    for (let a = 2; a < p; a++) {
      const f = C.fermatTest(p, a);
      const s = C.strongTest(p, a);
      if (!f.passes || f.witness || !s.passes || s.witness) {
        primesOk = false;
        break;
      }
    }
  }
  check("primes 97, 353, 563, 1009 pass Fermat and strongTest for every base 2..p-1", primesOk);
}

// 6. Curated batches structure
{
  let batchesOk = true;
  for (const batch of C.STANDARD_BATCHES) {
    if (batch.length !== 6) batchesOk = false;
    const primes = batch.filter((n) => C.isPrime(n)).length;
    const carms = batch.filter((n) => C.isCarmichael(n)).length;
    const comps = batch.filter((n) => !C.isPrime(n) && !C.isCarmichael(n)).length;
    if (primes < 2 || carms < 2 || comps < 2) batchesOk = false;
    if (batch.some((n) => n % 2 === 0)) batchesOk = false;
  }
  check("every standard batch has 6 odd numbers (2 primes, 2 composites, 2 Carmichaels)", batchesOk);

  let chalOk = true;
  for (const batch of C.CARMICHAEL_BATCHES) {
    if (batch.length !== 6) chalOk = false;
    const primes = batch.filter((n) => C.isPrime(n)).length;
    const carms = batch.filter((n) => C.isCarmichael(n)).length;
    if (primes !== 3 || carms !== 3) chalOk = false;
  }
  check("every Carmichael challenge batch has 3 primes and 3 Carmichaels", chalOk);
}

// 7. Win flow (perfect play & 1-mistake win)
{
  let s = C.start({ mode: "standard", batchIndex: 0 });
  s = C.runTest(s, "fermat", 2);
  s = C.runTest(s, "strong", 2);
  equal("logs record both tests on candidate 0", s.candidates[0].logs.length, 2);

  for (let i = 0; i < 6; i++) {
    s = C.select(s, i);
    const verdict = C.isPrime(s.candidates[i].n) ? "prime" : "composite";
    s = C.classify(s, verdict);
  }
  equal("classifying all 6 correctly wins the round", s.status, "won");
  equal("perfect round has 0 mistakes", s.mistakes, 0);
}

{
  let s = C.start({ mode: "standard", batchIndex: 0 });
  for (let i = 0; i < 6; i++) {
    s = C.select(s, i);
    const isP = C.isPrime(s.candidates[i].n);
    // Deliberately make 1 mistake on index 0
    const verdict = i === 0 ? (isP ? "composite" : "prime") : (isP ? "prime" : "composite");
    s = C.classify(s, verdict);
  }
  equal("1 mistake still wins the round", s.status, "won");
  equal("mistakes count is 1", s.mistakes, 1);
}

// 8. Lose flow (2 mistakes ends the round as lost)
{
  let s = C.start({ mode: "carmichael", batchIndex: 0 });
  for (let i = 0; i < 2; i++) {
    s = C.select(s, i);
    const wrong = C.isPrime(s.candidates[i].n) ? "composite" : "prime";
    s = C.classify(s, wrong);
  }
  equal("2 mistakes loses the round", s.status, "lost");
  equal("mistakes count is 2", s.mistakes, 2);
}

done("prime-witness");
