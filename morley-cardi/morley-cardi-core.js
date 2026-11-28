"use strict";

/*
 * Morley Cardi — the five-cardioid theorem in Alexander Bogomolny's applet.
 *
 * Five points are dragged round a small control circle. Each point is a
 * "turn": a unit complex number t that picks out a tangent to a five-cusped
 * hypocycloid. Take any four turns; the applet builds the cardioid tangent to
 * those four directed lines. Its centre is the Morley penosculant point
 *     c = (t1 + t2 + t3 + t4) - 1/(t1 t2 t3 t4),
 * and the five centres obtained by leaving out one turn each lie on one circle.
 *
 * All coordinates here are plain numbers and plain objects: no document, no
 * window, no storage. One global, MorleyCardiCore, so the page loads this with
 * a plain <script> and the logic test loads it in Node. The geometry follows
 * the applet's own bytecode (DoubComplex, SymmetricFunctions, Hypocycloid,
 * CircularCardioid and GeoSDoub.FindCircumcenter), including its 50-point
 * cardioid sampling and its radius for the generating circle. The only change
 * is that the applet's random starting angles are replaced by five fixed,
 * evenly spread ones so a saved position is reproducible.
 */
const MorleyCardiCore = (() => {
  const TAU = 2 * Math.PI;
  const VIEW = { x: 0, y: 0, width: 400, height: 250 }; // applet's suggested 400x250
  const ORIGIN = { x: 200, y: 125 };                    // centre of the drawing canvas
  const SCALE = 50;                                     // min(width, height) / 5 in init()
  const CONTROL = { x: 70, y: 180, r: 50 };             // R = 50, A = 20 in init()
  const CUSPS = 5;                                      // m_nCusps; Hypocycloid gets CUSPS - 1
  const N = 5;                                          // five tangents, five cardioids
  const HYPO_SAMPLES = 64;                              // Hypocycloid.m_NPoints
  const CARDIOID_SAMPLES = 50;                          // CircularCardioid.m_NPoints
  const OMIT_LABELS = [
    "Show all 5 lines", "Omit 1st tangent", "Omit 2nd tangent",
    "Omit 3rd tangent", "Omit 4th tangent", "Omit 5th tangent",
  ];

  /* ------------------------------------------------------- complex numbers */

  const C = (x, y) => ({ x, y });
  const sum = (a, b) => C(a.x + b.x, a.y + b.y);
  const diff = (a, b) => C(a.x - b.x, a.y - b.y);
  const prod = (a, b) => C(a.x * b.x - a.y * b.y, a.x * b.y + a.y * b.x);
  const div = (a, b) => {
    const d = b.x * b.x + b.y * b.y;
    if (d <= 0.001) return C(Infinity, Infinity); // DoubComplex.Div's s_Eps guard
    return C((a.x * b.x + a.y * b.y) / d, (a.y * b.x - a.x * b.y) / d);
  };
  const inv = (a) => div(C(1, 0), a);
  const times = (a, k) => C(a.x * k, a.y * k);
  const pow = (a, n) => {
    let z = C(1, 0);
    for (let i = 0; i < n; i++) z = prod(z, a);
    return z;
  };
  const unit = (angle) => C(Math.cos(angle), Math.sin(angle));
  const abs = (a) => Math.hypot(a.x, a.y);
  const primary = (count, k) => unit((TAU * k) / count);
  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (a, b) => a.x * b.y - a.y * b.x;

  /* ------------------------------------------ the applet's geometry pieces */

  /** SymmetricFunctions.Compute / GetSymmFuncs on five numbers: e1..e5. */
  function symmetricFunctions(numbers) {
    const e = numbers.map(() => C(0, 0));
    for (let k = 0; k < numbers.length; k++) {
      if (k === 0) { e[0] = C(numbers[0].x, numbers[0].y); continue; }
      for (let j = k; j >= 0; j--) {
        e[j] = j === 0 ? sum(e[0], numbers[k]) : sum(e[j], prod(numbers[k], e[j - 1]));
      }
    }
    return e;
  }

  /** Hypocycloid.Compute(0, 1, 0, i) * SetScale, then the canvas centre. */
  function hypocycloidPoint(k) {
    const u = primary(HYPO_SAMPLES, k);
    const z = times(diff(times(u, CUSPS - 1), inv(pow(u, CUSPS - 1))), 1 / (CUSPS - 2));
    return toBoard(z);
  }

  function hypocycloidPath() {
    const out = [];
    for (let k = 0; k <= HYPO_SAMPLES; k++) out.push(hypocycloidPoint(k));
    return out;
  }

  /** CircularCardioid.DrawTangentAt: the directed tangent at a turn. */
  function tangentAt(t) {
    const onCurve = times(diff(times(t, CUSPS - 1), inv(pow(t, CUSPS - 1))), 1 / (CUSPS - 2));
    const w = times(div(t, sum(C(1, 0), pow(t, CUSPS))), SCALE);
    const anchor = sum(toBoard(onCurve), C(w.y, -w.x));
    return { p: anchor, dir: C(w.y, -w.x) };
  }

  /**
   * MorleyCardiCanvas.DrawCardioid: the five numbers are the four chosen turns
   * and -1/(their product). Only e1, e2, e3 are used by CircularCardioid.
   */
  function cardioidFor(four) {
    const p = four.reduce((a, b) => prod(a, b), C(1, 0));
    const numbers = [...four, times(inv(p), -1)];
    const e = symmetricFunctions(numbers);
    const centre = e[0];
    const b = times(e[1], -2 / 3);
    const c = times(e[2], 1 / 3);
    const point = (u) => sum(centre, sum(div(b, u), div(c, prod(u, u))));
    const generating = abs(b) > 1e-9 && abs(c) > 1e-9
      ? {
          centre: toBoard(centre),
          radius: dist(toBoard(centre), toBoard(point(div(c, b)))),
        }
      : null;
    return { centre, b, c, point, generating };
  }

  function cardioidPath(cardioid) {
    const out = [];
    for (let k = 0; k <= CARDIOID_SAMPLES; k++) {
      out.push(toBoard(cardioid.point(primary(CARDIOID_SAMPLES, k))));
    }
    return out;
  }

  /** GeoSDoub.FindCircumcenter, with a null for three collinear points. */
  function circumcenter(a, b, c) {
    const m1 = C((a.x + b.x) / 2, (a.y + b.y) / 2);
    const m2 = C((a.x + c.x) / 2, (a.y + c.y) / 2);
    const p1 = C(m1.x + a.y - b.y, m1.y - a.x + b.x);
    const p2 = C(m2.x + a.y - c.y, m2.y - a.x + c.x);
    const r = diff(m1, p1), s = diff(m2, p2);
    const den = cross(r, s);
    if (!Number.isFinite(den) || Math.abs(den) < 1e-10) return null;
    const q = diff(m2, m1);
    const t = cross(q, s) / den;
    return C(m1.x + r.x * t, m1.y + r.y * t);
  }

  function toBoard(z) {
    return C(ORIGIN.x + SCALE * z.x, ORIGIN.y + SCALE * z.y);
  }

  /* ------------------------------------------------------------- positions */

  /** The applet's five gliders, at evenly spaced angles instead of random. */
  function start(options) {
    const turns = [];
    for (let i = 0; i < N; i++) turns.push(unit(-Math.PI / 7 + (TAU * i) / N));
    const s = {
      turns,
      omit: null,
      showCircles: false,
      showCenters: false,
      showMorley: false,
      explored: false,
    };
    return options && options.explored ? { ...s, explored: true } : s;
  }

  /** Every button, checkbox, selector and glider the page offers. */
  function legalMoves(state) {
    const moves = [{ type: "reset" }];
    for (let i = 0; i < N; i++) moves.push({ type: "turn", index: i, angle: state.turns[i] && Math.atan2(state.turns[i].y, state.turns[i].x) });
    for (let k = 0; k <= N; k++) moves.push({ type: "omit", value: k === 0 ? null : k - 1 });
    for (const key of ["showCircles", "showCenters", "showMorley"]) {
      moves.push({ type: "toggle", key, value: !state[key] });
    }
    return moves;
  }

  /** Apply a move; return null for anything the applet would not accept. */
  function move(state, m) {
    if (!m || typeof m !== "object") return null;
    if (m.type === "reset") return start({});
    if (m.type === "turn") {
      if (!Number.isInteger(m.index) || m.index < 0 || m.index >= N || !Number.isFinite(m.angle)) return null;
      const turns = state.turns.map((t, i) => (i === m.index ? unit(m.angle) : C(t.x, t.y)));
      return { ...state, turns, explored: true };
    }
    if (m.type === "omit") {
      const value = m.value === null || m.value === undefined ? null : m.value;
      if (value !== null && (!Number.isInteger(value) || value < 0 || value >= N)) return null;
      // MorleyCardiPanel.selectedMWhich clears and disables the 5-point circle
      // checkbox as soon as one tangent is omitted.
      const showMorley = value === null ? state.showMorley : false;
      return { ...state, omit: value, showMorley, explored: true };
    }
    if (m.type === "toggle") {
      if (!["showCircles", "showCenters", "showMorley"].includes(m.key) || typeof m.value !== "boolean") return null;
      if (m.key === "showMorley" && m.value && state.omit !== null) return null;
      return { ...state, [m.key]: m.value, explored: true };
    }
    return null;
  }

  /** A demonstration: exploring it finishes it, with neither a win nor a loss. */
  function result(state) {
    return state.explored ? "done" : null;
  }

  function describe(state) {
    const lines = state.omit === null ? N : N - 1;
    const cardioids = state.omit === null ? N : 1;
    return `${lines} tangents, ${cardioids} ${cardioids === 1 ? "cardioid" : "cardioids"}. ` +
      `Drag the five dots on the small circle; the red tangents and blue curves follow.`;
  }

  /* ---------------------------------------------------- drawing and claims */

  /** Everything the page needs to draw, in board (viewBox) units. Every array
   * is indexed by turn number; a null means "this turn is omitted". */
  function geometry(state) {
    const included = (i) => state.omit === null || i !== state.omit;
    const cards = state.turns.map((_, j) => {
      if (state.omit === null || j === state.omit) {
        const four = state.turns.filter((_, i) => i !== j);
        const card = cardioidFor(four);
        return {
          centre: toBoard(card.centre),
          generating: card.generating,
          path: cardioidPath(card),
          card,
        };
      }
      return null;
    });
    const centres = cards.map((card) => (card ? card.centre : null));

    let morleyCircle = null;
    if (state.showMorley && state.omit === null && centres.every(Boolean)) {
      const centre = circumcenter(centres[0], centres[1], centres[2]);
      if (centre) morleyCircle = { centre, radius: dist(centre, centres[4]) };
    }
    return {
      control: CONTROL,
      hypocycloid: hypocycloidPath(),
      spokes: state.turns.map((t, i) => (included(i) ? { p: CONTROL, q: handlePoint(t) } : null)),
      lines: state.turns.map((t, i) => (included(i) ? tangentAt(t) : null)),
      cards,
      centres,
      morleyCircle,
      handles: state.turns.map(handlePoint),
    };
  }

  function handlePoint(t) {
    return C(CONTROL.x + CONTROL.r * t.x, CONTROL.y + CONTROL.r * t.y);
  }

  function angleFrom(p) {
    return Math.atan2(p.y - CONTROL.y, p.x - CONTROL.x);
  }

  /** The applet's CTKMoveableDoub.RestrictToCircle: keep a glider on the control circle. */
  function clampHandle(p) {
    const dx = p.x - CONTROL.x, dy = p.y - CONTROL.y;
    const d = Math.hypot(dx, dy) || 1;
    return C(CONTROL.x + (CONTROL.r * dx) / d, CONTROL.y + (CONTROL.r * dy) / d);
  }

  /**
   * The page's claims, checked without sampling. The cardioid for four turns
   * touches the tangent at each of those turns at u = t, and the five centres
   * are S - (1 + 1/P)t_j — a circle about S.
   */
  function claims(state) {
    const turns = state.turns;
    const p = turns.reduce((a, b) => prod(a, b), C(1, 0));
    const s = turns.reduce((a, b) => sum(a, b), C(0, 0));
    const k = sum(C(1, 0), inv(p));
    const centres = [];
    let centresOK = true;
    let ratiosOK = true;
    let tangenciesOK = true;
    for (let j = 0; j < N; j++) {
      const four = turns.filter((_, i) => i !== j);
      const card = cardioidFor(four);
      centres.push(card.centre);
      if (dist(card.centre, diff(s, prod(turns[j], k))) >= 1e-9) centresOK = false;
      if (Math.abs(abs(card.b) - 2 * abs(card.c)) >= 1e-9) ratiosOK = false;
      for (const t of four) {
        const line = tangentAt(t);
        const q = card.point(t);
        const v = diff(toBoard(q), line.p);
        const signed = Math.abs(cross(v, line.dir)) / abs(line.dir);
        if (Number.isFinite(signed) && signed > 1e-9) tangenciesOK = false;
      }
    }
    const centre = circumcenter(toBoard(centres[0]), toBoard(centres[1]), toBoard(centres[2]));
    let onCircle = false;
    if (centre) {
      const radius = dist(centre, toBoard(centres[4]));
      onCircle = centres.every((c) => Math.abs(dist(centre, toBoard(c)) - radius) < 1e-8);
    }
    return {
      centresOnCircle: onCircle,
      centreFormula: centresOK,
      tangentToFourLines: tangenciesOK && ratiosOK,
      measuredByCircumcenter: centre !== null,
    };
  }

  return {
    TAU, VIEW, ORIGIN, SCALE, CONTROL, CUSPS, N, HYPO_SAMPLES, CARDIOID_SAMPLES,
    OMIT_LABELS, C, sum, diff, prod, div, inv, times, pow, unit, abs, primary,
    dist, cross, symmetricFunctions, hypocycloidPoint, hypocycloidPath, tangentAt,
    cardioidFor, cardioidPath, circumcenter, toBoard, start, legalMoves, move,
    result, describe, geometry, handlePoint, angleFrom, clampHandle, claims,
  };
})();
