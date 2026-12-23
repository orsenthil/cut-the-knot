/*
 * The Unforgeable Seal — core RSA signature & double-wrapping logic.
 *
 * Based on Martin Gardner's 1977 Scientific American column introducing RSA
 * ("A new kind of cipher that would take millions of years to break").
 *
 * Key ideas:
 * 1. Signing in reverse: Alice signs M with her PRIVATE exponent d_A:
 *      S = M^(d_A) mod n_A.
 *    Anyone can verify with Alice's PUBLIC exponent e_A:
 *      S^(e_A) mod n_A === M.
 * 2. Secrecy + signature (double-wrapping): Because n_A = 143 < 187 = n_B,
 *    Alice can sign M with d_A and then lock S with Bob's public e_B:
 *      C = (M^(d_A) mod n_A)^(e_B) mod n_B.
 *    Bob must peel the outer lock FIRST with d_B (mod n_B), then verify
 *    Alice's seal with e_A (mod n_A). Reversing the order scrambles it.
 * 3. Multiplicative forgery in textbook RSA: Without hashing,
 *      (M1^(d_A) * M2^(d_A)) mod n_A === (M1 * M2)^(d_A) mod n_A,
 *    so Mallory can forge a valid signature for M1*M2 from two past receipts.
 */
const UnforgeableSealCore = (function () {
  "use strict";

  function modPow(base, exp, mod) {
    let result = 1n;
    let b = ((BigInt(base) % BigInt(mod)) + BigInt(mod)) % BigInt(mod);
    let e = BigInt(exp);
    const m = BigInt(mod);
    while (e > 0n) {
      if (e & 1n) result = (result * b) % m;
      b = (b * b) % m;
      e >>= 1n;
    }
    return Number(result);
  }

  const ALICE = Object.freeze({
    name: "Alice",
    p: 11,
    q: 13,
    n: 143,
    phi: 120,
    e: 7,
    d: 103
  });

  const BOB = Object.freeze({
    name: "Bob",
    p: 11,
    q: 17,
    n: 187,
    phi: 160,
    e: 3,
    d: 107
  });

  const KEYS = Object.freeze({
    alice_e: Object.freeze({
      id: "alice_e",
      label: "Verify with Alice's public e_A",
      short: "e_A = 7 (mod 143)",
      exp: ALICE.e,
      mod: ALICE.n
    }),
    bob_d: Object.freeze({
      id: "bob_d",
      label: "Open with Bob's private d_B",
      short: "d_B = 107 (mod 187)",
      exp: BOB.d,
      mod: BOB.n
    })
  });

  const MAX_MISTAKES = 1;

  // Precompute all 5 dispatch packets directly from the RSA keys.
  const s1 = modPow(42, ALICE.d, ALICE.n); // 3
  const s2 = modPow(25, ALICE.d, ALICE.n); // 38 (claimed altered to 95)
  const s3 = modPow(58, ALICE.d, ALICE.n); // 137
  const c3 = modPow(s3, BOB.e, BOB.n);     // 103
  const s4Fake = modPow(73, 19, ALICE.n);  // 96 (wrong private exponent)
  const c4 = modPow(s4Fake, BOB.e, BOB.n); // 39
  const m5a = 7;
  const m5b = 9;
  const s5a = modPow(m5a, ALICE.d, ALICE.n); // 123
  const s5b = modPow(m5b, ALICE.d, ALICE.n); // 113
  const m5Prod = (m5a * m5b) % ALICE.n;      // 63
  const s5Prod = (s5a * s5b) % ALICE.n;      // 28

  const CASES = Object.freeze([
    Object.freeze({
      id: 1,
      title: "Dispatch 1: Wire Transfer",
      mode: "signed",
      modeLabel: "Signed",
      claimed: 42,
      messageText: "Transfer 42 gold bars",
      packet: s1,
      expectedVerdict: "accept",
      expectedOrder: Object.freeze(["alice_e"]),
      auditMemo: null,
      multiParts: null,
      explainRight: "Genuine! Alice's public key turned 3 into 3^7 mod 143 = 42, matching the contract.",
      explainWrong: "That was genuine: 3^7 mod 143 = 42 matches Alice's claimed message."
    }),
    Object.freeze({
      id: 2,
      title: "Dispatch 2: Payroll Order",
      mode: "signed",
      modeLabel: "Signed",
      claimed: 95,
      messageText: "Pay 95 gold bars",
      packet: s2,
      expectedVerdict: "reject",
      expectedOrder: Object.freeze(["alice_e"]),
      auditMemo: null,
      multiParts: null,
      explainRight: "Forgery caught! The seal unpacks to 25, not 95—Mallory tampered with the amount.",
      explainWrong: "Tampered! 38^7 mod 143 = 25, not 95. Alice never signed 95."
    }),
    Object.freeze({
      id: 3,
      title: "Dispatch 3: Secret Vault Code",
      mode: "signed-sealed",
      modeLabel: "Signed & Sealed",
      claimed: 58,
      messageText: "Vault code: 58",
      packet: c3,
      expectedVerdict: "accept",
      expectedOrder: Object.freeze(["bob_d", "alice_e"]),
      auditMemo: null,
      multiParts: null,
      explainRight: "Genuine! Bob's private key peeled the outer lock (103 -> 137), and Alice's public key verified 137 -> 58.",
      explainWrong: "That was genuine! Unlock with Bob's d_B first (103 -> 137), then verify with Alice's e_A (137 -> 58)."
    }),
    Object.freeze({
      id: 4,
      title: "Dispatch 4: Bearer Bond",
      mode: "signed-sealed",
      modeLabel: "Signed & Sealed",
      claimed: 73,
      messageText: "Authorize 73 gold bars",
      packet: c4,
      expectedVerdict: "reject",
      expectedOrder: Object.freeze(["bob_d", "alice_e"]),
      auditMemo: null,
      multiParts: null,
      explainRight: "Forgery caught! Opening Bob's lock gives 96, and Alice's public key turns 96 into 112, not 73.",
      explainWrong: "Forged! Even though it was sealed for Bob, unlocking gives 96 and 96^7 mod 143 = 112 != 73."
    }),
    Object.freeze({
      id: 5,
      title: "Dispatch 5: The Multiplicative Trick",
      mode: "signed",
      modeLabel: "Signed",
      claimed: m5Prod,
      messageText: "Release 63 gold bars",
      packet: s5Prod,
      expectedVerdict: "reject",
      expectedOrder: Object.freeze(["alice_e"]),
      auditMemo: "Audit log: Alice never issued 63. She only signed 7 (seal 123) and 9 (seal 113). Check 7 x 9 = 63 and (123 x 113) mod 143 = 28!",
      multiParts: Object.freeze({ m1: m5a, s1: s5a, m2: m5b, s2: s5b }),
      explainRight: "Sharp eye! Raw RSA verified 28^7 mod 143 = 63, yet Mallory forged it by multiplying Alice's seals for 7 and 9. That is why real RSA signs a hash.",
      explainWrong: "Fooled by textbook RSA! 28^7 mod 143 = 63 passes raw verification, but Mallory forged it by multiplying Alice's seals for 7 and 9 (123 x 113 mod 143 = 28)."
    })
  ]);

  function start(opts) {
    const startIndex = opts && Number.isInteger(opts.index) && opts.index >= 0 && opts.index < CASES.length
      ? opts.index
      : 0;
    return {
      index: startIndex,
      current: CASES[startIndex].packet,
      steps: [],
      mistakes: 0,
      correct: 0,
      history: [],
      lastFeedback: null,
      status: "playing"
    };
  }

  function applyKey(state, keyId) {
    if (!state || state.status !== "playing") return state;
    const key = KEYS[keyId];
    if (!key) return state;
    const to = modPow(state.current, key.exp, key.mod);
    const step = {
      keyId: key.id,
      short: key.short,
      from: state.current,
      to: to,
      exp: key.exp,
      mod: key.mod
    };
    return {
      index: state.index,
      current: to,
      steps: state.steps.concat([step]),
      mistakes: state.mistakes,
      correct: state.correct,
      history: state.history.slice(),
      lastFeedback: state.lastFeedback,
      status: state.status
    };
  }

  function resetPacket(state) {
    if (!state || state.status !== "playing") return state;
    const c = CASES[state.index];
    return {
      index: state.index,
      current: c.packet,
      steps: [],
      mistakes: state.mistakes,
      correct: state.correct,
      history: state.history.slice(),
      lastFeedback: state.lastFeedback,
      status: state.status
    };
  }

  function judge(state, verdict) {
    if (!state || state.status !== "playing") return state;
    if (verdict !== "accept" && verdict !== "reject") return state;

    const c = CASES[state.index];
    const right = verdict === c.expectedVerdict;
    const mistakes = state.mistakes + (right ? 0 : 1);
    const correct = state.correct + (right ? 1 : 0);
    const history = state.history.concat([{
      caseId: c.id,
      verdict: verdict,
      expectedVerdict: c.expectedVerdict,
      right: right
    }]);
    const lastFeedback = {
      caseId: c.id,
      verdict: verdict,
      right: right,
      message: right ? c.explainRight : c.explainWrong
    };

    if (mistakes > MAX_MISTAKES) {
      return {
        index: state.index,
        current: state.current,
        steps: state.steps.slice(),
        mistakes: mistakes,
        correct: correct,
        history: history,
        lastFeedback: lastFeedback,
        status: "lost"
      };
    }

    if (state.index + 1 >= CASES.length) {
      return {
        index: state.index,
        current: state.current,
        steps: state.steps.slice(),
        mistakes: mistakes,
        correct: correct,
        history: history,
        lastFeedback: lastFeedback,
        status: "won"
      };
    }

    const nextIndex = state.index + 1;
    return {
      index: nextIndex,
      current: CASES[nextIndex].packet,
      steps: [],
      mistakes: mistakes,
      correct: correct,
      history: history,
      lastFeedback: lastFeedback,
      status: "playing"
    };
  }

  return Object.freeze({
    modPow: modPow,
    ALICE: ALICE,
    BOB: BOB,
    KEYS: KEYS,
    CASES: CASES,
    MAX_MISTAKES: MAX_MISTAKES,
    start: start,
    applyKey: applyKey,
    resetPacket: resetPacket,
    judge: judge
  });
})();

if (typeof window !== "undefined") window.UnforgeableSealCore = UnforgeableSealCore;
