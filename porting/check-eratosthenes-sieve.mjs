#!/usr/bin/env node
"use strict";

/*
 * Logic test for eratosthenes-sieve/eratosthenes-sieve-core.js.
 *
 *   node porting/check-eratosthenes-sieve.mjs
 *
 * Every size the number box allows (5 to 1000) is played to the end and
 * compared, step by step, with a second literal transcription of the applet's
 * Reset, SetM, FinishPrimes and button handler. The marked numbers are then
 * checked against trial division, and each statement of the applet's page and
 * of this page's maths section is tested over the whole range.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("eratosthenes-sieve/eratosthenes-sieve-core.js", "EratosthenesSieveCore");

const isPrime = (k) => {
  if (k < 2) return false;
  for (let d = 2; d < k; d++) if (k % d === 0) return false;
  return true;
};
const PRIMES = [];
for (let k = 1; k <= 1000; k++) if (isPrime(k)) PRIMES.push(k);

/* ------------------------------------------------- the applet, a second time */

class Applet {
  constructor(N) { this.N = N; this.Reset(); }
  Reset() {
    let s = Math.trunc(Math.sqrt(this.N));
    const side = s * s === this.N ? s : s + 1;
    this.NX = side;
    this.NY = side;
    while (this.NX * this.NY > this.N) this.NY--;
    while (this.NX * this.NY < this.N) this.NY++;
    this.Sign = new Int32Array(this.N);
    this.Sign[0] = 2;
    this.label = " 2";
    this.enabled = true;
  }
  SetM(m) {
    this.Sign[m - 1] = 1;
    let i = 2 * m - 1;
    while (i < this.N) { this.Sign[i] = 2; i += m; }
    for (let j = m; j < this.N; j++) if (this.Sign[j] === 0) return j + 1;
    return 0;
  }
  FinishPrimes() {
    for (let i = 1; i < this.N; i++) if (this.Sign[i] === 0) this.Sign[i] = 1;
  }
  press() {
    const next = this.SetM(parseInt(this.label.trim(), 10));
    this.label = " " + next;
    if (next > Math.trunc(Math.sqrt(this.N))) {
      this.enabled = false;
      this.FinishPrimes();
    } else {
      this.enabled = true;
    }
  }
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({});
  equal("a new sieve is for 100 with 2 on the button", s, { n: 100, used: [], next: 2, finished: false });
  check("a new sieve is not over", C.result(s) === null);
  equal("only 1 is crossed out at the start", C.signs(s), [2].concat(new Array(99).fill(0)));
  equal("the one move is the step", C.legalMoves(s), ["step"]);
  check("any other move is refused", C.move(s, "back") === null);
  const t = C.move(s, "step");
  check("a step does not change the old position", s.used.length === 0 && s.next === 2);
  equal("after one step", t, { n: 100, used: [2], next: 3, finished: false });
  equal("the first step crosses 49 new numbers", [C.lastStep(t).fresh.length, C.lastStep(t).again], [49, 0]);
  let u = s;
  while (!u.finished) u = C.move(u, "step");
  equal("100 takes 2, 3, 5, 7 and stops showing 11", [u.used, u.next], [[2, 3, 5, 7], 11]);
  check("a finished sieve is done", C.result(u) === "done");
  check("the button is off when finished", C.move(u, "step") === null && C.legalMoves(u).length === 0);
  equal("the number box range", [C.clampN(1), C.clampN(5000), C.clampN("250"), C.clampN(""), C.clampN("x")],
    [5, 1000, 250, 100, 100]);
  equal("the spin arrows move by 100 within the range",
    [C.spin(100, 1), C.spin(100, -1), C.spin(5, 1), C.spin(105, -1), C.spin(1000, 1), C.spin(905, 1)],
    [200, 5, 105, 5, 1000, 1000]);
}

/* ------------------- 2. every size, against the applet and trial division */

{
  const bad = { applet: [], primes: [], grid: [], stop: [], square: [], root: [] };
  for (let n = C.MIN_N; n <= C.MAX_N; n++) {
    const a = new Applet(n);
    let s = C.start({ n });
    const g = C.grid(n);
    if (g.cols !== a.NX || g.rows !== a.NY || g.cols * g.rows < n || g.cols * (g.rows - 1) >= n) bad.grid.push(n);
    let guard = 0;
    while (guard++ < 40) {
      if (JSON.stringify(C.signs(s)) !== JSON.stringify(Array.from(a.Sign)) ||
          s.next !== Number(a.label.trim()) || s.finished === a.enabled) { bad.applet.push(n); break; }
      if (s.finished) break;
      a.press();
      s = C.move(s, "step");
      const last = C.lastStep(s);
      // Every number a step newly crosses is at least the square of its prime.
      if (last.fresh.some((k) => k < last.p * last.p)) bad.square.push(n);
    }
    const expected = PRIMES.filter((p) => p <= n);
    if (JSON.stringify(C.primes(s)) !== JSON.stringify(expected)) bad.primes.push(n);
    // The sieve uses exactly the primes up to the square root.
    if (JSON.stringify(s.used) !== JSON.stringify(PRIMES.filter((p) => p * p <= n))) bad.stop.push(n);
    if (!(s.next * s.next > n && isPrime(s.next))) bad.root.push(n);
  }
  equal("same states and button as the applet for every N", bad.applet, []);
  equal("the marked numbers are exactly the primes up to N, N included", bad.primes, []);
  equal("the grid matches the applet and just holds N numbers", bad.grid, []);
  equal("the sieve uses exactly the primes up to the square root of N", bad.stop, []);
  equal("a step never newly crosses a number below the prime squared", bad.square, []);
  equal("the button ends on the first prime past the square root", bad.root, []);
}

/* --------------------------------------------------- 3. the page's claims */

{
  let both = 0, smallest = 0, every = null;
  for (let A = 4; A <= 1000; A++) {
    if (isPrime(A)) continue;
    for (let a = 2; a * a <= A * A && a < A; a++) {
      if (A % a === 0 && a * a > A && (A / a) * (A / a) > A) both++;
    }
    const factors = PRIMES.filter((p) => p < A && A % p === 0);
    if (factors[0] * factors[0] > A) smallest++;
    if (every === null && factors.some((p) => p * p > A)) every = [A, factors];
  }
  equal("true: two factors of A cannot both exceed the square root of A", both, 0);
  equal("true: the smallest prime factor is at most the square root", smallest, 0);
  equal("FALSE on the old page: not every prime factor is that small (6 = 2 x 3)", every, [6, [2, 3]]);
  check("the same goes for 10 = 2 x 5", 10 % 5 === 0 && 5 * 5 > 10);

  // A prime-only claim: 1 is crossed out and never marked.
  check("1 is never a prime", C.signs(C.start({ n: 5 }))[0] === C.COMPOSITE);
}

/* ------------------------------------------- 4. numbers quoted on the page */

{
  const finish = (n) => {
    let s = C.start({ n });
    while (!s.finished) s = C.move(s, "step");
    return s;
  };
  equal("25 primes up to 100", C.primes(finish(100)).length, 25);
  equal("168 primes up to 1000", C.primes(finish(1000)).length, 168);
  equal("1000 takes 11 steps, ending on 31", [finish(1000).used.length, finish(1000).used.at(-1)], [11, 31]);
  equal("N from 5 to 8 takes one step", [5, 6, 7, 8, 9].map((n) => finish(n).used.length), [1, 1, 1, 1, 2]);
  let seven = C.start({ n: 100 });
  for (let i = 0; i < 4; i++) seven = C.move(seven, "step");
  equal("the step with 7 on 100 newly strikes 49, 77 and 91", C.lastStep(seven).fresh, [49, 77, 91]);
  equal("120 takes 4 steps and 121 takes 5", [finish(120).used.length, finish(121).used.length], [4, 5]);
  let strikes = 0;
  const s = finish(1000);
  for (const p of s.used) for (let k = 2 * p; k <= 1000; k += p) strikes++;
  equal("strikes made while sieving 1000", strikes, 1549);
  let trimmed = 0;
  for (const p of s.used) for (let k = p * p; k <= 1000; k += p) trimmed++;
  equal("strikes if each prime starts at its square", trimmed, 1411);
}

done("eratosthenes-sieve");
