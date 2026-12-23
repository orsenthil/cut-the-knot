"use strict";

/*
 * Secant, Normal, Tangent, the geometry behind Alexander Bogomolny's applet
 * SecantNormalTangent
 * (cut-the-knot.org/Curriculum/Geometry/SecantNormalTangent.shtml).
 *
 * A circle with centre O goes through three points P, Q and S. PQ is a secant,
 * and SN is the perpendicular dropped from S to it. The line SN is tangent to
 * the circle at S exactly when the radius OS is parallel to PQ, which happens
 * at the two ends of the diameter parallel to PQ. At the end nearer P the
 * angle PQS equals the angle SQT (QT a diameter); at the end nearer Q the
 * angle QPS equals SPT (PT a diameter). The key identity: the difference of
 * those two angles is exactly the angle by which OS misses being parallel.
 *
 * The applet decides it is "finished" when the two angles differ by less than
 * 0.01 radian. When PQ is itself a diameter T coincides with the other end of
 * PQ and that test passes wherever S is, so here OS must also be parallel to
 * PQ within the same 0.01 radian. Everywhere else the two tests agree.
 *
 * Coordinates are the applet's 640 x 426 canvas; the page shows the part VIEW
 * of it, around the opening circle, so that the picture is not tiny on a
 * phone, and points stay inside that part. The position is plain data.
 * No DOM, no storage. One global: SecantNormalTangentCore.
 */
const SecantNormalTangentCore = (() => {
  const WIDTH = 640;
  const HEIGHT = 426;
  const VIEW = { x: 40, y: 80, width: 460, height: 360 };
  const MARGIN = 16;           // dragged points stay this far inside the view
  const MIN_DIST = 2;          // the applet recomputes nothing closer than this
  const MIN_CROSS = 1;         // twice the triangle's area; below it, no circle
  const ANGLE_TOL = 0.01;      // radians, the applet's finishing test
  const TURN = 0.015;          // one arrow press round the circle, radians
  const BIG_TURN = 0.15;       // with Shift
  const MAX_SNAP = 24;
  const POINTS = ["P", "Q", "S"];
  const MODES = ["circle", "adjust"];
  // init(): integer divisions of the canvas size.
  const START = {
    P: { x: Math.floor((WIDTH * 6) / 11), y: Math.floor(HEIGHT / 2) + Math.floor(HEIGHT / 10) },
    Q: { x: Math.floor(WIDTH / 2), y: Math.floor((HEIGHT * 3) / 5) + Math.floor(HEIGHT / 5) },
    S: { x: Math.floor((WIDTH * 3) / 8), y: Math.floor((HEIGHT * 2) / 5) },
  };

  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const dot = (a, b) => a.x * b.x + a.y * b.y;
  const cross = (a, b) => a.x * b.y - a.y * b.x;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const finite = (p) => !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const copy = (p) => ({ x: p.x, y: p.y });
  const clampPoint = (p) => ({
    x: clamp(p.x, VIEW.x + MARGIN, VIEW.x + VIEW.width - MARGIN),
    y: clamp(p.y, VIEW.y + MARGIN, VIEW.y + VIEW.height - MARGIN),
  });
  const onBoard = (p) => p.x >= VIEW.x && p.x <= VIEW.x + VIEW.width &&
    p.y >= VIEW.y && p.y <= VIEW.y + VIEW.height;
  const tooClose = (P, Q, S) => dist(P, Q) < MIN_DIST || dist(S, P) < MIN_DIST || dist(S, Q) < MIN_DIST;

  /** Angle at v between the rays to a and b, radians in [0, PI]. */
  function angleAt(v, a, b) {
    const u = sub(a, v), w = sub(b, v);
    return Math.atan2(Math.abs(cross(u, w)), dot(u, w));
  }

  /** Foot of the perpendicular from p to the line through a and b. */
  function foot(p, a, b) {
    const d = sub(b, a);
    const t = dot(sub(p, a), d) / dot(d, d);
    return { x: a.x + d.x * t, y: a.y + d.y * t };
  }

  /** The circle through S, P and Q, or null when they are (nearly) in line. */
  function circle(S, P, Q) {
    if (tooClose(P, Q, S)) return null;
    const a = sub(P, S), b = sub(Q, S);
    const c = cross(a, b);
    if (Math.abs(c) < MIN_CROSS) return null;
    const a2 = dot(a, a), b2 = dot(b, b);
    const O = { x: S.x + (a2 * b.y - b2 * a.y) / (2 * c), y: S.y + (b2 * a.x - a2 * b.x) / (2 * c) };
    const R = (dist(O, S) + dist(O, P) + dist(O, Q)) / 3;
    return { O, R };
  }

  /** The two ends of the diameter parallel to PQ: where SN touches the circle. */
  function spots(P, Q, O, R) {
    const len = dist(P, Q);
    const u = { x: (P.x - Q.x) / len, y: (P.y - Q.y) / len };
    return [
      { near: "P", x: O.x + R * u.x, y: O.y + R * u.y },
      { near: "Q", x: O.x - R * u.x, y: O.y - R * u.y },
    ];
  }

  /** Everything the picture and the status need at a position. */
  function compute(state) {
    const { P, Q, S } = state;
    if (tooClose(P, Q, S)) return { valid: false, finished: false, reason: "tooClose" };
    const N = foot(S, P, Q);
    const c = circle(S, P, Q);
    if (!c) return { valid: false, finished: false, reason: "collinear", N };
    const { O, R } = c;
    const dSP = dist(S, P), dSQ = dist(S, Q);
    const nearer = Math.abs(dSP - dSQ) < 1e-9 ? "equal" : dSP < dSQ ? "P" : "Q";
    // The applet's two tries: first from Q (diameter QT), then from P.
    const tries = ["Q", "P"].map((name) => {
      const from = name === "Q" ? Q : P;
      const other = name === "Q" ? P : Q;
      const T = { x: 2 * O.x - from.x, y: 2 * O.y - from.y };
      const withPQ = angleAt(from, other, S);
      const withDiameter = angleAt(from, S, T);
      return { from: name, T, withPQ, withDiameter, equal: Math.abs(withPQ - withDiameter) < ANGLE_TOL };
    });
    const OS = sub(S, O), PQ = sub(P, Q);
    const gap = Math.atan2(Math.abs(cross(OS, PQ)), Math.abs(dot(OS, PQ)));
    const parallel = gap < ANGLE_TOL + 1e-9;
    const finished = parallel && (tries[0].equal || tries[1].equal);
    // The vertex of the marked angles: the far point of the secant from S.
    let pick = nearer === "Q" ? tries[1] : tries[0];
    if (!pick.equal) pick = tries[0].equal ? tries[0] : tries[1].equal ? tries[1] : pick;
    // The angle PQO: zero when PQ is a diameter.
    const lean = angleAt(Q, P, O);
    return {
      valid: true, reason: null, O, R, N, nearer, finished, gap,
      from: pick.from, other: pick.from === "Q" ? "P" : "Q", T: pick.T,
      withPQ: pick.withPQ, withDiameter: pick.withDiameter,
      atS: angleAt(S, O, pick.from === "Q" ? Q : P),
      isDiameter: lean < ANGLE_TOL,
      spots: spots(P, Q, O, R),
      distanceSN: dist(S, N),
      tries,
    };
  }

  function start() {
    return {
      P: copy(START.P), Q: copy(START.Q), S: copy(START.S),
      mode: "circle",       // "Move S on circle" starts selected
      names: true,          // the applet starts with names off; shown here
      moves: 0,
    };
  }

  const moved = (state, changes) => ({ state: { ...state, ...changes, moves: state.moves + 1 } });
  const refuse = (reason) => ({ state: null, reason });

  /** Try a move: { state } on success, { state: null, reason } otherwise. */
  function attempt(state, m) {
    if (!state || !m) return refuse("unknown");
    if (m.type === "reset") return { state: { ...start(), mode: state.mode, names: state.names } };
    if (m.type === "mode") {
      return MODES.includes(m.mode) ? { state: { ...state, mode: m.mode } } : refuse("unknown");
    }
    if (m.type === "names") {
      return typeof m.value === "boolean" ? { state: { ...state, names: m.value } } : refuse("unknown");
    }
    if (m.type === "point") {
      if (!POINTS.includes(m.name) || !finite(m.to)) return refuse("unknown");
      if (m.name === "S" && state.mode === "circle") {
        const c = circle(state.S, state.P, state.Q);
        if (!c) return refuse("noCircle");
        const d = dist(m.to, c.O);
        if (d < 1e-9) return refuse("centre");
        let S = {
          x: c.O.x + ((m.to.x - c.O.x) * c.R) / d,
          y: c.O.y + ((m.to.y - c.O.y) * c.R) / d,
        };
        const snap = clamp(Number(m.snap) || 0, 0, MAX_SNAP);
        if (snap > 0) {
          for (const spot of spots(state.P, state.Q, c.O, c.R)) {
            if (dist(S, spot) <= snap) S = { x: spot.x, y: spot.y };
          }
        }
        if (tooClose(state.P, state.Q, S)) return refuse("tooClose");
        if (!onBoard(S)) return refuse("offBoard");
        return moved(state, { S });
      }
      const to = clampPoint(m.to);
      const next = { P: state.P, Q: state.Q, S: state.S, [m.name]: to };
      if (tooClose(next.P, next.Q, next.S)) return refuse("tooClose");
      return moved(state, { [m.name]: to });
    }
    if (m.type === "turn") {
      // S one step round the fixed circle; +1 is clockwise on the screen.
      if (state.mode !== "circle" || (m.dir !== 1 && m.dir !== -1)) return refuse("unknown");
      const c = circle(state.S, state.P, state.Q);
      if (!c) return refuse("noCircle");
      const step = m.big ? BIG_TURN : TURN;
      let a = Math.atan2(state.S.y - c.O.y, state.S.x - c.O.x);
      for (let i = 0; i < 500; i++) {
        a += m.dir * step;
        const S = { x: c.O.x + c.R * Math.cos(a), y: c.O.y + c.R * Math.sin(a) };
        if (tooClose(state.P, state.Q, S)) continue; // hop over P or Q
        if (!onBoard(S)) return refuse("offBoard");
        return moved(state, { S });
      }
      return refuse("tooClose");
    }
    return refuse("unknown");
  }

  const move = (state, m) => attempt(state, m).state;

  /** A picture has no loss; it is done when SN touches the circle. */
  const result = (state) => (compute(state).finished ? "done" : null);

  return {
    WIDTH, HEIGHT, VIEW, MARGIN, MIN_DIST, MIN_CROSS, ANGLE_TOL, TURN, BIG_TURN, MAX_SNAP, START,
    dist, angleAt, foot, circle, spots, compute, start, attempt, move, result,
  };
})();
