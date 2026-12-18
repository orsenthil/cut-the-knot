/*
 * run_game_logic actions and saved-position reader for It's All Greek to Me
 * (RSA Cryptography path). The core lives in all-greek-rsa/ and is copied into
 * src/generated/cores/ at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["all-greek-rsa"].AllGreekRsaCore;

export function actions(): GameActions {
  return {
    cipher: {
      describe: "Encode a plaintext string with Gardner's 1977 two-digit block code (space=00, A=01..Z=26) and encrypt/decrypt it under Gardner's key (n=2773, e=17, d=157).",
      args: '{ "text": "ITS ALL GREEK TO ME" }',
      run: (args) => {
        const C = core();
        const raw = typeof args.text === "string" ? args.text : "ITS ALL GREEK TO ME";
        const plain = C.encodeText(raw);
        const cipher = C.encryptBlocks(plain, C.GARDNER.e, C.GARDNER.n);
        const restored = C.decryptBlocks(cipher, C.GARDNER.d, C.GARDNER.n);
        return {
          key: C.GARDNER,
          plainBlocks: plain.map((b: number) => C.formatBlock(b)),
          cipherBlocks: cipher.map((b: number) => C.formatBlock(b)),
          decodedText: C.decodeBlocks(restored).trimEnd(),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const message = typeof state.message === "string" ? state.message : C.GARDNER.message;
  const blocks = C.encodeText(message);
  const outcome = state.outcome ?? null;
  return {
    mission: state.mission ?? "encrypt",
    puzzleIndex: state.puzzleIndex ?? 0,
    n: state.n ?? C.GARDNER.n,
    e: state.e ?? C.GARDNER.e,
    message,
    blockCount: blocks.length,
    lockedCount: state.lockedCount ?? 0,
    unlockedCount: state.unlockedCount ?? 0,
    cracked: Boolean(state.cracked),
    triesLeft: state.triesLeft ?? C.MAX_TRIES,
    outcome,
    finished: outcome === "win" || outcome === "lose",
  };
}
