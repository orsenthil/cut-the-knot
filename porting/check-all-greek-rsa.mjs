#!/usr/bin/env node
"use strict";

/*
 * Logic checks for all-greek-rsa (It's All Greek to Me).
 * Run with: node porting/check-all-greek-rsa.mjs
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = join(HERE, "..");
const src = readFileSync(join(REPO, "all-greek-rsa", "all-greek-rsa-core.js"), "utf8");
const Core = new Function(`${src}; return AllGreekRsaCore;`)();

let passed = 0;
let failed = 0;

function check(name, cond, detail = "") {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ` (${detail})` : ""}`);
  }
}

// 1. Gardner's 1977 key parameters
check(
  "Gardner key math",
  Core.GARDNER.p * Core.GARDNER.q === 2773 &&
    (Core.GARDNER.p - 1) * (Core.GARDNER.q - 1) === 2668 &&
    Core.modInverse(17, 2668) === 157 &&
    (17 * 157) % 2668 === 1,
);

// 2. Exact encoding of "ITS ALL GREEK TO ME"
const gardnerPlain = Core.encodeText("ITS ALL GREEK TO ME", 2);
const expectedPlain = [920, 1900, 112, 1200, 718, 505, 1100, 2015, 13, 500];
const expectedFormatted = "0920,1900,0112,1200,0718,0505,1100,2015,0013,0500";
check(
  "Gardner plaintext blocks",
  JSON.stringify(gardnerPlain) === JSON.stringify(expectedPlain) &&
    gardnerPlain.map((b) => Core.formatBlock(b, 4)).join(",") === expectedFormatted,
  gardnerPlain.join(","),
);

// 3. Exact ciphertext blocks for Gardner's message
const gardnerCipher = Core.encryptBlocks(gardnerPlain, 17, 2773);
const expectedCipher = [948, 2342, 1084, 1444, 2663, 2390, 778, 774, 219, 1655];
check(
  "Gardner ciphertext blocks",
  JSON.stringify(gardnerCipher) === JSON.stringify(expectedCipher),
  gardnerCipher.join(","),
);

// 4. Round-trip decryption of Gardner's message
const gardnerRestored = Core.decryptBlocks(gardnerCipher, 157, 2773);
check(
  "Gardner round-trip decrypt",
  JSON.stringify(gardnerRestored) === JSON.stringify(gardnerPlain) &&
    Core.decodeBlocks(gardnerRestored, 2) === "ITS ALL GREEK TO ME",
);

// 5. Exhaustive check over all 27*27 = 729 2-letter blocks under (2773, 17, 157)
let all729Ok = true;
for (let a = 0; a <= 26; a++) {
  for (let b = 0; b <= 26; b++) {
    const m = a * 100 + b;
    const c = Core.modPow(m, 17, 2773);
    const back = Core.modPow(c, 157, 2773);
    if (m >= 2773 || back !== m) {
      all729Ok = false;
      break;
    }
  }
}
check("All 729 two-letter blocks round-trip under (2773, 17, 157)", all729Ok);

// 6. Maximum block "ZZ" = 2626 and minimum block "  " = 0000
check(
  "Boundary blocks ZZ and double-space",
  Core.encodeText("ZZ", 2)[0] === 2626 &&
    Core.decodeBlocks(Core.decryptBlocks(Core.encryptBlocks([2626], 17, 2773), 157, 2773), 2) === "ZZ" &&
    Core.encodeText("  ", 2)[0] === 0 &&
    Core.modPow(Core.modPow(0, 17, 2773), 157, 2773) === 0,
);

// 7. Odd-length custom text padding
const oddBlocks = Core.encodeText("A", 2);
check(
  "Odd-length message padded with trailing space",
  oddBlocks.length === 1 &&
    oddBlocks[0] === 100 &&
    Core.decodeBlocks(Core.decryptBlocks(Core.encryptBlocks(oddBlocks, 17, 2773), 157, 2773), 2) === "A",
);

// 8. Sanitization and custom text round-trip
const customClean = Core.sanitizeText("Hello, RSA-1977!");
const customBlocks = Core.encodeText(customClean, 2);
const customBack = Core.decodeBlocks(Core.decryptBlocks(Core.encryptBlocks(customBlocks, 17, 2773), 157, 2773), 2);
check("Custom text sanitize and round-trip", customClean === "HELLO RSA" && customBack === "HELLO RSA");

// 9. modInverse edge cases
check(
  "modInverse returns null when not coprime and exact inverse when coprime",
  Core.modInverse(4, 12) === null &&
    Core.modInverse(3, 352) === 235 &&
    Core.modInverse(5, 616) === 493,
);

// 10. All Decrypt mission puzzles valid and round-trip
let decryptPuzzlesOk = true;
for (const pz of Core.DECRYPT_PUZZLES) {
  const plain = Core.encodeText(pz.message, pz.blockLetters);
  const cipher = Core.encryptBlocks(plain, pz.e, pz.n);
  const back = Core.decodeBlocks(Core.decryptBlocks(cipher, pz.d, pz.n), pz.blockLetters);
  if (
    pz.p * pz.q !== pz.n ||
    (pz.p - 1) * (pz.q - 1) !== pz.phi ||
    (pz.e * pz.d) % pz.phi !== 1 ||
    plain.some((m) => m >= pz.n) ||
    back !== pz.message
  ) {
    decryptPuzzlesOk = false;
  }
}
check("All Decrypt mission puzzles valid and round-trip", decryptPuzzlesOk);

// 11. All Eve (Crack) mission puzzles valid, prime-factored, blocks < n, round-trip
let crackPuzzlesOk = true;
for (const pz of Core.CRACK_PUZZLES) {
  const plain = Core.encodeText(pz.message, pz.blockLetters);
  const cipher = Core.encryptBlocks(plain, pz.e, pz.n);
  const back = Core.decodeBlocks(Core.decryptBlocks(cipher, pz.d, pz.n), pz.blockLetters);
  if (
    !Core.isPrime(pz.p) ||
    !Core.isPrime(pz.q) ||
    pz.p * pz.q !== pz.n ||
    (pz.p - 1) * (pz.q - 1) !== pz.phi ||
    Core.modInverse(pz.e, pz.phi) !== pz.d ||
    plain.some((m) => m >= pz.n) ||
    back !== pz.message
  ) {
    crackPuzzlesOk = false;
  }
}
check("All Eve mission keys valid and round-trip", crackPuzzlesOk);

// 12. checkFactorGuess accepts either order and rejects invalid/composite guesses
const fOk1 = Core.checkFactorGuess(391, 3, 17, 23);
const fOk2 = Core.checkFactorGuess(391, 3, 23, 17);
const fBadProd = Core.checkFactorGuess(391, 3, 15, 23);
const fBadOne = Core.checkFactorGuess(391, 3, 1, 391);
const fBadComp = Core.checkFactorGuess(36, 5, 6, 6);
check(
  "checkFactorGuess validation",
  fOk1.ok && fOk1.d === 235 && fOk2.ok && fOk2.p === 17 && fOk2.q === 23 && !fBadProd.ok && !fBadOne.ok && !fBadComp.ok,
);

// 13. Mission 1 (encrypt) flow: cannot verify before locking all, wins once locked and verified
let s1 = Core.start({ mission: "encrypt" });
const s1Early = Core.verifyEncrypt(s1);
s1 = Core.lockBlock(s1, 0);
const s1Partial = Core.verifyEncrypt(s1);
s1 = Core.lockAll(s1);
s1 = Core.verifyEncrypt(s1);
check(
  "Mission 1 encrypt win flow",
  s1Early.outcome === null && s1Partial.outcome === null && s1.verified === true && s1.outcome === "win",
);

// 14. Mission 2 (decrypt) win flow (case-insensitive)
let s2 = Core.start({ mission: "decrypt", puzzleIndex: 0 });
s2 = Core.unlockAll(s2);
const r2Win = Core.submitAnswer(s2, "  secret   key ");
check("Mission 2 decrypt win flow", r2Win.ok && r2Win.state.outcome === "win");

// 15. Mission 2 (decrypt) lose flow after 3 wrong guesses
let s2Lose = Core.start({ mission: "decrypt", puzzleIndex: 1 });
s2Lose = Core.submitAnswer(s2Lose, "WRONG ONE").state;
s2Lose = Core.submitAnswer(s2Lose, "WRONG TWO").state;
const s2BeforeFinal = s2Lose.outcome;
s2Lose = Core.submitAnswer(s2Lose, "WRONG THREE").state;
check("Mission 2 decrypt lose after 3 wrong guesses", s2BeforeFinal === null && s2Lose.triesLeft === 0 && s2Lose.outcome === "lose");

// 16. Mission 3 (Eve) blocks stay locked until factored
let s3 = Core.start({ mission: "crack", puzzleIndex: 0 });
const s3Blocked = Core.unlockBlock(s3, 0);
check("Mission 3 blocks cannot be unlocked before factoring", s3Blocked.unlocked.every((u) => !u));

// 17. Mission 3 (Eve) full crack -> unlock -> win flow
const r3Factor = Core.submitFactors(s3, 23, 17);
let s3Cracked = Core.unlockAll(r3Factor.state);
const r3Win = Core.submitAnswer(s3Cracked, "prime");
check(
  "Mission 3 Eve crack and decode win flow",
  r3Factor.ok && r3Factor.state.foundPhi === 352 && r3Factor.state.foundD === 235 && r3Win.ok && r3Win.state.outcome === "win",
);

// 18. Mission 3 (Eve) lose flow after 3 wrong factor attempts
let s3Lose = Core.start({ mission: "crack", puzzleIndex: 1 });
s3Lose = Core.submitFactors(s3Lose, 11, 13).state;
s3Lose = Core.submitFactors(s3Lose, 19, 31).state;
s3Lose = Core.submitFactors(s3Lose, 7, 97).state;
check("Mission 3 Eve lose after 3 wrong factor guesses", s3Lose.triesLeft === 0 && s3Lose.outcome === "lose");

console.log(`${passed} checks passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
