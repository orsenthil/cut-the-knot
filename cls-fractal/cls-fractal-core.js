"use strict";

/*
 * Growing fractal curves with an L-system, from Bogomolny's applet
 * CLSFractal (Jim Graham's 1995 example, as used for the fractal curves on
 * the "Fractal Curves and Dimension" page).
 *
 * An L-system rewrites a string all at once: scan the old string left to
 * right, and wherever a rule's left-hand side (pred) matches, write its
 * right-hand side (succ) instead; a character no rule matches carries over
 * unchanged. The first rule in the list that matches at a position wins.
 * Rules may carry left/right context strings, but matching checks the
 * predecessor alone: the contexts are stored and never consulted, exactly
 * as the applet's matches() method behaved. One full pass is one
 * generation; the axiom is generation 0.
 *
 * The string is then read by a turtle: F draws one step forward, f steps
 * forward without drawing, + and - turn by the turn angle ([[ and ]] push
 * and pop the turtle's state for a branch, and every other character is
 * ignored. Bounds for scaling are taken over the endpoints of drawn steps
 * only.
 *
 * Guards where the original would hang or crash: an empty pred never
 * matches (it would otherwise rewrite without advancing), and a ] with an
 * empty stack is ignored (the original threw). Neither case arises in the
 * page's own curves.
 *
 * No document, no window, no storage: one global, ClsFractalCore. A state
 * is plain data ({presetId, generation, turnDeg}) so it can be saved as it
 * is; the string and the drawing are recomputed from it whenever wanted.
 */
const ClsFractalCore = (() => {
  /* The six curves from the page, with their parameters: axiom, the single
   * rule F -> succ, turn angle in degrees, and the number of generations
   * the picture grows through. startAngle is 0 for all of them. */
  const PRESETS = [
    { id: "koch", name: "Koch curve", axiom: "F", succ: "F-F++F-F",
      turnDeg: 60, level: 5, defaultGeneration: 3 },
    { id: "rational", name: "Rational-dimension curve", axiom: "F",
      succ: "F-F+F+FF-F-F+F", turnDeg: 90, level: 4, defaultGeneration: 3 },
    { id: "dragon", name: "Dragon curve", axiom: "F", succ: "-F++FF--F+",
      turnDeg: 45, level: 5, defaultGeneration: 4 },
    { id: "fold", name: "Two-piece fold", axiom: "F", succ: "-F++F-",
      turnDeg: 45, level: 12, defaultGeneration: 6 },
    { id: "square-fold", name: "Square fold", axiom: "F",
      succ: "+F--F--F++F++F--F++F++F---", turnDeg: 45, level: 4,
      defaultGeneration: 3 },
    { id: "sierpinski", name: "Sierpinski curve", axiom: "F",
      succ: "FF-F-F-F", turnDeg: 120, level: 7, defaultGeneration: 3 },
  ];

  const TURN_MIN = 0;
  const TURN_MAX = 180;

  function presetById(id) {
    return PRESETS.find((p) => p.id === id) || PRESETS[0];
  }

  function rulesOf(preset) {
    return [{ pred: "F", succ: preset.succ, lContext: null, rContext: null }];
  }

  /** Does pred occur in str starting exactly at pos? An empty pred never
   * matches (see the header note). */
  function matchesAt(str, pos, pred) {
    if (!pred || pred.length === 0) return false;
    if (pos < 0 || pos + pred.length > str.length) return false;
    return str.slice(pos, pos + pred.length) === pred;
  }

  /** The first rule whose pred matches at pos, or null. Contexts in a rule
   * are deliberately not looked at. */
  function findRule(rules, str, pos) {
    for (const rule of rules) {
      if (matchesAt(str, pos, rule.pred)) return rule;
    }
    return null;
  }

  /** One generation: rewrite str in a single left-to-right pass. */
  function rewrite(str, rules) {
    let out = "";
    let i = 0;
    while (i < str.length) {
      const rule = findRule(rules, str, i);
      if (rule) {
        out += rule.succ;
        i += rule.pred.length;
      } else {
        out += str[i];
        i += 1;
      }
    }
    return out;
  }

  /** The string of generation n for a preset (n clamped to 0..level). */
  function stringAt(preset, n) {
    const p = presetById(typeof preset === "string" ? preset : preset && preset.id);
    let gen = Math.trunc(Number(n));
    if (!Number.isFinite(gen)) gen = 0;
    gen = Math.max(0, Math.min(p.level, gen));
    let s = p.axiom;
    const rules = rulesOf(p);
    for (let k = 0; k < gen; k++) s = rewrite(s, rules);
    return s;
  }

  /**
   * Walk a string with the turtle. One step has length 1, the turtle
   * starts at (0, 0) facing turnDeg-independent startAngleDeg.
   * Returns the drawn segments in unit coordinates, the bounds over their
   * endpoints, where the turtle ends, and the total drawn length.
   */
  function trace(str, startAngleDeg, turnDeg) {
    const turn = (Number(turnDeg) || 0) * Math.PI / 180;
    let angle = (Number(startAngleDeg) || 0) * Math.PI / 180;
    let x = 0;
    let y = 0;
    const stack = [];
    const segments = [];
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    function include(px, py) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    for (const ch of str) {
      if (ch === "+") {
        angle += turn;
      } else if (ch === "-") {
        angle -= turn;
      } else if (ch === "[") {
        stack.push({ x, y, angle });
      } else if (ch === "]") {
        if (stack.length) {
          const saved = stack.pop();
          x = saved.x;
          y = saved.y;
          angle = saved.angle;
        }
      } else if (ch === "f") {
        x += Math.cos(angle);
        y += Math.sin(angle);
      } else if (ch === "F") {
        const nx = x + Math.cos(angle);
        const ny = y + Math.sin(angle);
        include(x, y);
        include(nx, ny);
        segments.push({ x1: x, y1: y, x2: nx, y2: ny });
        x = nx;
        y = ny;
      }
      // every other character is ignored
    }
    if (!segments.length) {
      minX = 0;
      maxX = 0;
      minY = 0;
      maxY = 0;
    }
    return {
      segments,
      bounds: { minX, minY, maxX, maxY },
      end: { x, y },
      length: segments.length,
    };
  }

  /** Segments, bounds and end point of generation n of a preset. */
  function view(state) {
    const p = presetById(state.presetId);
    const str = stringAt(p, state.generation);
    const traced = trace(str, 0, state.turnDeg);
    return {
      string: str,
      segments: traced.segments,
      bounds: traced.bounds,
      end: traced.end,
      length: traced.length,
    };
  }

  /**
   * Similarity data for one application of the preset's rule: how many
   * drawn pieces the axiom becomes (pieces), how far the end of the
   * generator is from its start (span), and log(pieces)/log(span).
   */
  function similarity(preset) {
    const p = presetById(typeof preset === "string" ? preset : preset && preset.id);
    const traced = trace(stringAt(p, 1), 0, p.turnDeg);
    const pieces = traced.segments.length;
    const span = Math.hypot(traced.end.x, traced.end.y);
    return {
      pieces,
      span,
      dimension: span > 1 && pieces > 0 ? Math.log(pieces) / Math.log(span) : null,
    };
  }

  function clampTurn(deg) {
    const v = Math.trunc(Number(deg));
    if (!Number.isFinite(v)) return PRESETS[0].turnDeg;
    return Math.max(TURN_MIN, Math.min(TURN_MAX, v));
  }

  function clampGeneration(preset, gen) {
    const g = Math.trunc(Number(gen));
    if (!Number.isFinite(g)) return preset.defaultGeneration;
    return Math.max(0, Math.min(preset.level, g));
  }

  /** The starting position. Options: presetId, generation, turnDeg. */
  function start(options) {
    const o = options || {};
    const p = presetById(o.presetId);
    return {
      presetId: p.id,
      generation: clampGeneration(p, o.generation !== undefined ? o.generation : p.defaultGeneration),
      turnDeg: o.turnDeg !== undefined ? clampTurn(o.turnDeg) : p.turnDeg,
    };
  }

  function legalMoves(state) {
    void state;
    return ["next", "prev", "restart"];
  }

  /** The position after a move ("next", "prev", "restart"), or the same
   * state when the move would leave the allowed generations. */
  function move(state, m) {
    const p = presetById(state.presetId);
    if (m === "next") {
      if (state.generation >= p.level) return state;
      return { ...state, generation: state.generation + 1 };
    }
    if (m === "prev") {
      if (state.generation <= 0) return state;
      return { ...state, generation: state.generation - 1 };
    }
    if (m === "restart") {
      return { ...state, generation: 0 };
    }
    return state;
  }

  function setPreset(state, id) {
    const p = presetById(id);
    return {
      presetId: p.id,
      generation: clampGeneration(p, p.defaultGeneration),
      turnDeg: p.turnDeg,
    };
  }

  function setGeneration(state, gen) {
    const p = presetById(state.presetId);
    return { ...state, generation: clampGeneration(p, gen) };
  }

  function setTurn(state, deg) {
    return { ...state, turnDeg: clampTurn(deg) };
  }

  /** A demonstration has no win or loss; reaching the preset's last
   * generation is how a play ends. */
  function result(state) {
    const p = presetById(state.presetId);
    return state.generation >= p.level ? "done" : null;
  }

  return {
    PRESETS,
    TURN_MIN,
    TURN_MAX,
    presetById,
    rulesOf,
    matchesAt,
    findRule,
    rewrite,
    stringAt,
    trace,
    view,
    similarity,
    start,
    legalMoves,
    move,
    setPreset,
    setGeneration,
    setTurn,
    result,
  };
})();
