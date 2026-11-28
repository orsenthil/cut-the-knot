"use strict";

/*
 * NBalls At Bottom — Alexander Bogomolny's "A Circle-Stacking Theorem" applet.
 *
 * N equal balls rest in a rack. Each ball above rests in the gap between two
 * below it, so its centre is the apex of an equilateral triangle on their
 * centres (the two lower centres are 2r apart when the row is snug). The core
 * keeps the bottom centres as plain points, rebuilds the triangular pyramid
 * from them, and reports where the single top ball lands. There is no win or
 * loss: this is an illustration.
 *
 * The code follows NBallsAtBottomCanvas: init/Reset lay out the rack,
 * SetPercent sets the radius, mouseDragged/PushLeftFrom/PushRightFrom move the
 * bottom balls, Compute/DownTangentToTwo stack the upper layers, and
 * ShowHint/ShowStatement decide which guides the page draws. No DOM, no
 * storage, one global (NBallsAtBottomCore).
 */
const NBallsAtBottomCore = (() => {
  const N_MIN = 3;
  const N_MAX = 10;
  const PERCENT_MIN = 0;
  const PERCENT_MAX = 105;
  const WIDTH = 400;
  const HEIGHT = 340;

  const clampInt = (v, lo, hi) => {
    const n = Math.round(Number(v));
    return Math.max(lo, Math.min(hi, Number.isFinite(n) ? n : lo));
  };

  /** Applet init(): P1 = (W/20 + 1, 0.9H), P2 = (W - P1.x, P1.y). */
  function rack(width, height) {
    const s4 = width / 20 + 1;
    return { left: s4, right: width - s4, baseY: 0.9 * height, width, height };
  }

  /** Applet SetPercent(): radius = small + (small - big) * percent / 100. */
  function radiusFor(n, percent, left, right) {
    const w = right - left;
    const big = w / (2 * n);
    const small = w / (2 * (n + 1));
    return small + (small - big) * percent / 100;
  }

  /** Applet Reset(): the bottom centres, with the last one against the right wall. */
  function initialBalls(n, left, right, baseY, r) {
    const w = right - left;
    const balls = [];
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? left + r
        : i === n - 1 ? right - r
          : left + r + (w / n) * i;
      balls.push({ x, y: baseY - r });
    }
    return balls;
  }

  /** The position a new diagram starts from (applet defaults: N=4, Percent=50). */
  function start(options) {
    const o = options || {};
    const n = clampInt(o.n === undefined ? 4 : o.n, N_MIN, N_MAX);
    const percent = clampInt(o.percent === undefined ? 50 : o.percent, PERCENT_MIN, PERCENT_MAX);
    const r = rack(o.width === undefined ? WIDTH : o.width, o.height === undefined ? HEIGHT : o.height);
    const radius = radiusFor(n, percent, r.left, r.right);
    return {
      n, percent, width: r.width, height: r.height,
      left: r.left, right: r.right, baseY: r.baseY,
      radius,
      balls: initialBalls(n, r.left, r.right, r.baseY, radius),
      hint: o.hint === true,
      statement: o.statement === true,
      showNames: o.showNames === true,
    };
  }

  /** Applet Panel.actionPerformed(): change N and call Reset(). */
  function setN(state, n) {
    const next = start({
      n, percent: state.percent, width: state.width, height: state.height,
      hint: state.hint, statement: state.statement, showNames: state.showNames,
    });
    return next;
  }

  /** Applet Reset() with the current options: undo all dragging. */
  function reset(state) {
    return setN(state, state.n);
  }

  /** Applet PushLeftFrom(i, stop): push balls i-1, i-2, ... left. */
  function pushLeft(balls, i, stop, r) {
    let k = i;
    while (k > stop) {
      if (balls[k].x - balls[k - 1].x < 2 * r) {
        balls[k - 1] = { x: balls[k].x - 2 * r, y: balls[k - 1].y };
      }
      k--;
    }
  }

  /** Applet PushRightFrom(i, stop): push balls i+1, i+2, ... right. */
  function pushRight(balls, i, stop, r) {
    let k = i;
    while (k < stop) {
      if (balls[k + 1].x - balls[k].x < 2 * r) {
        balls[k + 1] = { x: balls[k].x + 2 * r, y: balls[k + 1].y };
      }
      k++;
    }
  }

  /*
   * Applet UpgradeForRadius(), run before SetPercent(): use the OLD radius to
   * put the end balls against the walls and separate the row, then adopt the
   * new radius. Keeping that order is deliberate — it is what the Java does.
   */
  function upgradeForRadius(state, percent) {
    const r = state.radius;
    const balls = state.balls.map((p) => ({ x: p.x, y: state.baseY - r }));
    balls[0] = { x: state.left + r, y: balls[0].y };
    balls[state.n - 1] = { x: state.right - r, y: balls[state.n - 1].y };
    for (let i = state.n - 2; i >= 0; i--) pushRight(balls, i, state.n - 2, r);
    for (let i = state.n - 1; i >= 0; i--) pushLeft(balls, i, 0, r);
    return {
      ...state,
      balls,
      percent,
      radius: radiusFor(state.n, percent, state.left, state.right),
    };
  }

  /** Applet scrollbar: 0..105; radius goes DOWN as the value goes UP. */
  function setPercent(state, percent) {
    return upgradeForRadius(state, clampInt(percent, PERCENT_MIN, PERCENT_MAX));
  }

  /** Applet mouseDragged(): move one bottom ball horizontally, pushing neighbours. */
  function moveBall(state, index, x) {
    const i = clampInt(index, 0, state.n - 1);
    const r = state.radius;
    const balls = state.balls.map((p) => ({ x: p.x, y: p.y }));
    let next = Number(x);
    if (!Number.isFinite(next)) return state;
    if (next < state.left + 2 * r * i + r) {
      next = balls[i].x + 3;
      balls[i] = { x: next, y: balls[i].y }; // StopDragging
      return { ...state, balls };
    }
    if (state.right - next < 2 * r * (state.n - 1 - i) + r) {
      next = balls[i].x - 3;
      balls[i] = { x: next, y: balls[i].y }; // StopDragging
      return { ...state, balls };
    }
    balls[i] = { x: next, y: balls[i].y };
    pushLeft(balls, i, 1, r);
    pushRight(balls, i, state.n - 2, r);
    return { ...state, balls };
  }

  /** Applet itemStateChanged(): the three checkboxes. */
  function setFlag(state, name, on) {
    const key = name === "names" ? "showNames" : name;
    if (key !== "hint" && key !== "statement" && key !== "showNames") return state;
    return { ...state, [key]: on === true };
  }

  /*
   * The upper ball tangent to two lower balls: intersect the two circles of
   * radius 2r about their centres and take the intersection ABOVE them (the
   * one the bytecode picks when its y is smaller). Null if the gap is too
   * wide for a ball to bridge — the applet has no value to draw there.
   */
  function downTangent(a, b, r) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.hypot(dx, dy);
    if (!d) return { x: a.x, y: a.y, r };
    /* GeoSDoub.Intersect's degenerate branch when both differences are <= 1. */
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) return { x: a.x, y: a.y, r };
    if (d > 4 * r) return null;
    const h = Math.sqrt(Math.max(0, 4 * r * r - d * d / 4)),
      mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      p = { x: mid.x - (dy * h) / d, y: mid.y + (dx * h) / d },
      q = { x: mid.x + (dy * h) / d, y: mid.y - (dx * h) / d };
    /* GeoSDoub.Intersect returns its plus-square-root point first: the one
       with the larger y on the x-branch, or larger x on the y-branch. The
       applet then takes that point only when it lies above the first centre. */
    let first = p, second = q;
    if (Math.abs(dx) > 1 ? p.y < q.y : p.x < q.x) { first = q; second = p; }
    const chosen = first.y < a.y ? first : second;
    return { x: chosen.x, y: chosen.y, r };
  }

  /** Applet Compute(): layer 0 is the rack row; layer k sits in layer k-1's gaps. */
  function stack(state) {
    let row = state.balls.map((p) => ({ x: p.x, y: p.y, r: state.radius }));
    const layers = [row];
    for (let k = 1; k < state.n; k++) {
      const next = [];
      for (let j = 0; j + 1 < row.length; j++) {
        const c = downTangent(row[j], row[j + 1], state.radius);
        next.push(c);
      }
      layers.push(next);
      if (next.some((c) => c === null)) break;
      row = next;
    }
    return layers;
  }

  /** The page's exact claim, measured on whatever row the player has made. */
  function theorem(state) {
    const layers = stack(state);
    if (!layers[state.n - 1]) return { possible: false, offset: null, equal: false };
    const top = layers[state.n - 1][0];
    const left = layers[0][0];
    const right = layers[0][state.n - 1];
    if (!top || !left || !right) return { possible: false, offset: null, equal: false };
    const midX = (left.x + right.x) / 2;
    const offset = top.x - midX;
    return {
      possible: true,
      top: { x: top.x, y: top.y },
      left: { x: left.x, y: left.y },
      right: { x: right.x, y: right.y },
      midX,
      offset,
      distLeft: Math.hypot(top.x - left.x, top.y - left.y),
      distRight: Math.hypot(top.x - right.x, top.y - right.y),
      equal: Math.abs(offset) < 1e-9,
    };
  }

  /** Heavy broken lines of ShowHint(): the first and last ball of each layer. */
  function brokenLines(state) {
    const layers = stack(state);
    const left = [], right = [];
    for (let k = 0; k < layers.length; k++) {
      const row = layers[k];
      if (row[0]) left.push(row[0]);
      if (row[row.length - 1]) right.push(row[row.length - 1]);
    }
    return { left, right };
  }

  /** The page's snug rack: N balls of radius W/(2N), just touching, no slider. */
  function snug(state) {
    const r = (state.right - state.left) / (2 * state.n);
    const balls = [];
    for (let i = 0; i < state.n; i++) {
      balls.push({ x: state.left + r + 2 * r * i, y: state.baseY - r });
    }
    return { ...state, radius: r, balls };
  }

  /** Plain, serialisable position for Track.state() and the tutor. */
  function position(state) {
    return {
      n: state.n,
      percent: state.percent,
      radius: state.radius,
      balls: state.balls.map((p) => ({ x: p.x, y: p.y })),
      hint: state.hint,
      statement: state.statement,
      showNames: state.showNames,
    };
  }

  return {
    N_MIN, N_MAX, PERCENT_MIN, PERCENT_MAX, WIDTH, HEIGHT,
    start, setN, reset, setPercent, moveBall, setFlag,
    radiusFor, rack, initialBalls, stack, downTangent,
    theorem, brokenLines, snug, position,
  };
})();
