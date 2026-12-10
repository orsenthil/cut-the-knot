/*
 * run_game_logic actions and saved-position reader for the CLS fractal curves.
 * Both use the same core as the browser page (cls-fractal/); see _shared.ts.
 */
import { cores } from "../generated/cores.js";
import { num, type GameActions, type Json } from "./_shared.js";

const core = () => cores["cls-fractal"].ClsFractalCore;

type Preset = ReturnType<typeof core>["PRESETS"][number];

function presetIds(): string {
  return core().PRESETS.map((p: Preset) => p.id).join(", ");
}

/** A preset named by presetId, or a clear error: the core would otherwise
 * quietly fall back to the first preset for a name it does not know. */
function findPreset(raw: unknown) {
  const C = core();
  if (typeof raw !== "string") {
    throw new Error(`argument "presetId" must be a string naming a curve (${presetIds()}); got ${JSON.stringify(raw)}`);
  }
  const preset = C.PRESETS.find((p: Preset) => p.id === raw);
  if (!preset) {
    throw new Error(`argument "presetId" must be one of ${presetIds()}; got ${JSON.stringify(raw)}`);
  }
  return preset;
}

/** Rebuild a state ({presetId, generation, turnDeg}) through the core,
 * after checking the values are in the ranges the page offers. */
function readState(source: Json) {
  const C = core();
  const preset = source.presetId === undefined || source.presetId === null
    ? C.presetById("koch")
    : findPreset(source.presetId);
  const generation = num(source, "generation", preset.defaultGeneration);
  if (!Number.isInteger(generation) || generation < 0 || generation > preset.level) {
    throw new Error(`argument "generation" must be an integer 0..${preset.level} for ${preset.id}; got ${generation}`);
  }
  const turnDeg = num(source, "turnDeg", preset.turnDeg);
  if (!Number.isInteger(turnDeg) || turnDeg < C.TURN_MIN || turnDeg > C.TURN_MAX) {
    throw new Error(`argument "turnDeg" must be an integer ${C.TURN_MIN}..${C.TURN_MAX}; got ${turnDeg}`);
  }
  return C.start({ presetId: preset.id, generation, turnDeg });
}

/** What the core's turtle says about one rebuilt state. */
function summarise(here: ReturnType<typeof readState>) {
  const C = core();
  const preset = C.presetById(here.presetId);
  const v = C.view(here);
  const span = Math.hypot(v.end.x, v.end.y);
  const customTurn = here.turnDeg !== preset.turnDeg;
  return {
    preset,
    view: v,
    span,
    customTurn,
    finished: C.result(here) === "done",
    note:
      `${preset.name} at stage ${here.generation} of ${preset.level} has ${v.length} drawn ` +
      `unit steps spanning ${span.toFixed(4)} end to end` +
      (customTurn
        ? `, but the turn is ${here.turnDeg}° rather than this curve's own ${preset.turnDeg}°, so the span is for this bent version.`
        : ".") +
      (C.result(here) === "done" ? " This is the last stage for this curve." : ""),
  };
}

export function actions(): GameActions {
  return {
    grow_stage: {
      describe:
        "Grow one named fractal curve to a stage and report its L-system string (in full when short), segment count, end point and span. Every F is replaced at once by the same pattern, and + and - turn the turtle by turnDeg (default the curve's own angle).",
      args: '{ "presetId": "koch", "generation": 4 }',
      run: (args) => {
        const C = core();
        const here = readState(args);
        const { preset, view: v, span, customTurn, finished, note } = summarise(here);
        const short = v.string.length <= 1000;
        return {
          presetId: preset.id,
          name: preset.name,
          axiom: preset.axiom,
          rule: preset.succ,
          generation: here.generation,
          maxGeneration: preset.level,
          turnDeg: here.turnDeg,
          canonicalTurnDeg: preset.turnDeg,
          customTurn,
          segments: v.length,
          stringLength: v.string.length,
          stringTruncated: !short,
          ...(short ? { string: v.string } : { stringPreview: `${v.string.slice(0, 120)}…` }),
          end: v.end,
          span,
          lengthToSpan: span > 0 ? v.length / span : null,
          bounds: v.bounds,
          finished,
          result: C.result(here),
          note,
        };
      },
    },
    similarity_dimension: {
      describe:
        "For one preset (or all six when presetId is omitted), count the pieces in one generator and how far it spans, then give log(pieces)/log(span): the similarity dimension from the page's Look for the math.",
      args: '{ "presetId": "koch" }',
      run: (args) => {
        const C = core();
        const presets = args.presetId === undefined || args.presetId === null
          ? C.PRESETS
          : [findPreset(args.presetId)];
        return {
          presets: presets.map((preset: Preset) => {
            const sim = C.similarity(preset.id);
            return {
              presetId: preset.id,
              name: preset.name,
              axiom: preset.axiom,
              rule: `F -> ${preset.succ}`,
              turnDeg: preset.turnDeg,
              pieces: sim.pieces,
              span: sim.span,
              dimension: sim.dimension,
            };
          }),
          note:
            "dimension = log(pieces)/log(span) for one application of the rule at the curve's own turn. " +
            "Where a curve retraces its own edges (the Sierpinski and square-fold curves do) counting drawn steps " +
            "overcounts the picture, so a value above 2 cannot be the dimension of a plane curve.",
        };
      },
    },
  };
}

/** The position saved by the page with Track.state ({presetId, generation,
 * turnDeg, segments}), rebuilt with the core and re-measured. */
export function position(state: Json, stateVersion: number): unknown {
  if (stateVersion !== 1) throw new Error(`unsupported cls-fractal state version ${stateVersion}`);
  const C = core();
  const here = readState(state);
  const { preset, view: v, span, customTurn, finished, note } = summarise(here);
  const savedSegments =
    typeof state.segments === "number" && Number.isFinite(state.segments) ? state.segments : null;
  return {
    presetId: here.presetId,
    name: preset.name,
    generation: here.generation,
    maxGeneration: preset.level,
    turnDeg: here.turnDeg,
    canonicalTurnDeg: preset.turnDeg,
    customTurn,
    axiom: preset.axiom,
    rule: preset.succ,
    segments: v.length,
    savedSegments,
    segmentsMatchSaved: savedSegments === null ? null : savedSegments === v.length,
    stringLength: v.string.length,
    end: v.end,
    span,
    lengthToSpan: span > 0 ? v.length / span : null,
    bounds: v.bounds,
    finished,
    result: C.result(here),
    note,
  };
}
