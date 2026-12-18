#!/usr/bin/env node
"use strict";

/*
 * Logic test for unforgeable-seal/unforgeable-seal-core.js.
 *
 *   node porting/check-unforgeable-seal.mjs
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("unforgeable-seal/unforgeable-seal-core.js", "UnforgeableSealCore");
const { ALICE, BOB, CASES, modPow } = C;

// 1-4: Key validity
equal("Alice modulus n_A = p*q", ALICE.p * ALICE.q, ALICE.n);
equal("Alice e_A * d_A === 1 (mod phi_A)", (ALICE.e * ALICE.d) % ALICE.phi, 1);
equal("Bob modulus n_B = p*q", BOB.p * BOB.q, BOB.n);
equal("Bob e_B * d_B === 1 (mod phi_B)", (BOB.e * BOB.d) % BOB.phi, 1);
check("Alice modulus is smaller than Bob modulus (n_A < n_B)", ALICE.n < BOB.n);

// 6-7: Exhaustive round-trips over every message
{
  let signOk = true;
  let doubleOk = true;
  for (let m = 0; m < ALICE.n; m++) {
    const s = modPow(m, ALICE.d, ALICE.n);
    if (modPow(s, ALICE.e, ALICE.n) !== m) signOk = false;
    const c = modPow(s, BOB.e, BOB.n);
    const sBack = modPow(c, BOB.d, BOB.n);
    if (sBack !== s || modPow(sBack, ALICE.e, ALICE.n) !== m) doubleOk = false;
  }
  check("Alice sign/verify round-trips for all 0 <= M < 143", signOk);
  check("Double-wrapping E_B(D_A(M)) round-trips for all 0 <= M < 143", doubleOk);
}

// 8: Bob encryption round-trip for all 0 <= M < 187
{
  let bobOk = true;
  for (let m = 0; m < BOB.n; m++) {
    if (modPow(modPow(m, BOB.e, BOB.n), BOB.d, BOB.n) !== m) bobOk = false;
  }
  check("Bob encrypt/decrypt round-trips for all 0 <= M < 187", bobOk);
}

// 9-13: Individual case verification
equal("there are 5 dispatches", CASES.length, 5);

{
  // Case 1: genuine signed
  const c1 = CASES[0];
  equal("Case 1 verifies to claimed M = 42", modPow(c1.packet, ALICE.e, ALICE.n), c1.claimed);
  equal("Case 1 expected verdict is accept", c1.expectedVerdict, "accept");
}

{
  // Case 2: tampered signed
  const c2 = CASES[1];
  const unpacked = modPow(c2.packet, ALICE.e, ALICE.n);
  check("Case 2 unpacks to 25, not claimed 95", unpacked === 25 && unpacked !== c2.claimed);
  equal("Case 2 expected verdict is reject", c2.expectedVerdict, "reject");
}

{
  // Case 3: double-locked genuine; order matters
  const c3 = CASES[2];
  const rightOrder = modPow(modPow(c3.packet, BOB.d, BOB.n), ALICE.e, ALICE.n);
  const wrongOrder = modPow(modPow(c3.packet, ALICE.e, ALICE.n), BOB.d, BOB.n);
  equal("Case 3 right order (d_B then e_A) recovers M = 58", rightOrder, c3.claimed);
  check("Case 3 wrong order (e_A then d_B) does not recover M", wrongOrder !== c3.claimed);
}

{
  // Case 4: forged double-locked
  const c4 = CASES[3];
  const unpacked = modPow(modPow(c4.packet, BOB.d, BOB.n), ALICE.e, ALICE.n);
  check("Case 4 forged double-locked packet does not match claimed M = 73", unpacked !== c4.claimed);
  equal("Case 4 expected verdict is reject", c4.expectedVerdict, "reject");
}

{
  // Case 5: multiplicative forgery identity
  const c5 = CASES[4];
  const { m1, s1, m2, s2 } = c5.multiParts;
  equal("Case 5 M3 = M1 * M2 mod n_A", (m1 * m2) % ALICE.n, c5.claimed);
  equal("Case 5 S3 = S1 * S2 mod n_A", (s1 * s2) % ALICE.n, c5.packet);
  equal("Case 5 multiplicative identity: S1*S2 mod n_A === (M1*M2)^d_A mod n_A",
    (s1 * s2) % ALICE.n, modPow((m1 * m2) % ALICE.n, ALICE.d, ALICE.n));
  equal("Case 5 raw RSA verification passes (S3^e_A mod n_A === M3)",
    modPow(c5.packet, ALICE.e, ALICE.n), c5.claimed);
  equal("Case 5 expected verdict is reject (multiplicative forgery)", c5.expectedVerdict, "reject");
}

// 21-24: State machine: applyKey, resetPacket, win path (0 mistakes), win path (1 mistake), lose path (2 mistakes)
{
  let st = C.start();
  st = C.applyKey(st, "alice_e");
  equal("applyKey transforms Case 1 packet to 42", st.current, 42);
  equal("applyKey records 1 step", st.steps.length, 1);
  st = C.resetPacket(st);
  equal("resetPacket restores initial packet", st.current, CASES[0].packet);
  equal("resetPacket clears steps", st.steps.length, 0);
}

{
  // Perfect win path
  let st = C.start();
  for (let i = 0; i < CASES.length; i++) {
    for (const k of CASES[i].expectedOrder) {
      st = C.applyKey(st, k);
    }
    st = C.judge(st, CASES[i].expectedVerdict);
  }
  equal("perfect play ends in won", st.status, "won");
  equal("perfect play has 5 correct and 0 mistakes", `${st.correct}/${st.mistakes}`, "5/0");
}

{
  // Win with 1 mistake allowed
  let st = C.start();
  st = C.judge(st, "reject"); // wrong on case 1 (mistake 1)
  equal("after 1 mistake game is still playing", st.status, "playing");
  for (let i = 1; i < CASES.length; i++) {
    st = C.judge(st, CASES[i].expectedVerdict);
  }
  equal("1 mistake across 5 dispatches still wins", st.status, "won");
  equal("1-mistake win has 4 correct and 1 mistake", `${st.correct}/${st.mistakes}`, "4/1");
}

{
  // Lose on 2nd mistake
  let st = C.start();
  st = C.judge(st, "reject"); // wrong on case 1 (mistake 1)
  st = C.judge(st, "accept"); // wrong on case 2 (mistake 2)
  equal("2 mistakes end in lost", st.status, "lost");
  const after = C.applyKey(st, "alice_e");
  equal("applyKey is a no-op after game ends", after, st);
  const afterJudge = C.judge(st, "accept");
  equal("judge is a no-op after game ends", afterJudge, st);
}

done("unforgeable-seal");
