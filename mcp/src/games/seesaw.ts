/*
 * run_game_logic actions and saved-position reader for The See-Saw Lemma
 * (SeeSaw). The core lives in seesaw/ and is copied into src/generated/cores/
 * at build time.
 */
import { cores } from "../generated/cores.js";
import { type GameActions, type Json } from "./_shared.js";

const core = () => cores["seesaw"].SeesawCore;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

export function actions(): GameActions {
  return {
    measure: {
      describe: "Compute the See-Saw Lemma figure for center O and semicircle point X: lengths AE, BF, XY, R, harmonic/geometric means, and concurrency at G.",
      args: '{ "O": {"x": 200, "y": 225}, "X": {"x": 170, "y": 130} }',
      run: (args) => {
        const C = core();
        const s = C.start();
        const O = args.O && typeof args.O === "object" ? args.O : s.O;
        const X = args.X && typeof args.X === "object" ? args.X : s.X;
        const g = C.compute({ O, X, options: s.options });
        if (!g.valid || g.R == null || g.AE == null || g.BF == null || g.XY == null || g.harmonicMean == null || g.geometricMean == null || g.GX == null || g.GY == null) {
          return { valid: false };
        }
        return {
          valid: true,
          R: r3(g.R),
          AE: r3(g.AE),
          BF: r3(g.BF),
          XY: r3(g.XY),
          harmonicMean: r3(g.harmonicMean),
          geometricMean: r3(g.geometricMean),
          GX: r3(g.GX),
          GY: r3(g.GY),
        };
      },
    },
  };
}

export function position(state: Json): unknown {
  const C = core();
  const base = C.start();
  const O = (state.O && typeof state.O === "object" ? state.O : base.O) as { x: number; y: number };
  const X = (state.X && typeof state.X === "object" ? state.X : base.X) as { x: number; y: number };
  const options = (state.options && typeof state.options === "object" ? state.options : base.options) as { names: boolean; overlay: string };
  const g = C.compute({ O, X, options });
  const ok = Boolean(g.valid && g.R != null && g.AE != null && g.BF != null && g.XY != null && g.harmonicMean != null && g.geometricMean != null);
  return {
    valid: ok,
    O,
    X,
    overlay: options.overlay ?? "none",
    R: ok ? r3(g.R!) : null,
    AE: ok ? r3(g.AE!) : null,
    BF: ok ? r3(g.BF!) : null,
    XY: ok ? r3(g.XY!) : null,
    harmonicMatches: ok ? Math.abs(g.XY! - g.harmonicMean!) < 1e-6 : false,
    geometricMatches: ok ? Math.abs(g.R! - g.geometricMean!) < 1e-6 : false,
    result: C.result(),
    finished: null,
  };
}
