"use strict";

/*
 * Browser view of Sum Of Arctangents. The rules are in
 * sum-of-arctangents-core.js; this file draws a square grid with the three
 * corners A, B, C and takes input. Drag a corner (it snaps to the nearest grid
 * point when you let go), or focus the picture, press 1-3 (or A, B, C) to pick
 * a corner and the arrow keys to move it one step. A right angle gets a small
 * square and the status line says which corner it is at; the readout under the
 * picture gives the tangent of the angle at every corner.
 */

(function () {
  const Core = SumOfArctangentsCore;
  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const nInput = document.getElementById("nInput");
  const readoutEl = document.getElementById("readout");

  const SIZE = 400;   // logical drawing size; the canvas scales it
  const PAD = 26;     // room round the grid for labels
  const NAMES = Core.NAMES;

  let state = Core.start({});
  let selected = 0;
  let drag = null;    // { i, x, y } raw position in grid units while dragging
  let tokens = {};
  let lastRight = "";

  function refreshTokens() {
    const cs = getComputedStyle(document.documentElement);
    const get = (name) => cs.getPropertyValue(name).trim();
    tokens = {
      stage: get("--stage"), ink: get("--ink"), muted: get("--muted"), text: get("--text"),
      accent: get("--accent"), soft: get("--accent-soft"), border: get("--border"),
      good: get("--good"), highlight: get("--highlight"),
    };
  }

  /** The line under the game; this is a demo, so it never claims a win or a loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  // The grid is shown wide enough for every corner, even one left outside a
  // smaller grid after N was lowered (the applet keeps such corners).
  function extent() {
    let m = state.n;
    for (const p of state.pts) m = Math.max(m, p[0], p[1]);
    if (drag) m = Math.max(m, Math.ceil(drag.x), Math.ceil(drag.y));
    return m;
  }

  function geometry() {
    const m = extent();
    const side = (SIZE - 2 * PAD) / m;
    return {
      m, side,
      px: (gx) => PAD + gx * side,
      py: (gy) => SIZE - PAD - gy * side,
      gx: (x) => (x - PAD) / side,
      gy: (y) => (SIZE - PAD - y) / side,
    };
  }

  function position(i) {
    return drag && drag.i === i ? [drag.x, drag.y] : state.pts[i];
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(200, rect.width);
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssW * dpr);
    const k = (cssW / SIZE) * dpr;
    ctx.setTransform(k, 0, 0, k, 0, 0);

    const g = geometry();
    ctx.fillStyle = tokens.stage;
    ctx.fillRect(0, 0, SIZE, SIZE);

    // The grid: lines at every point, a heavier one every fifth.
    for (let i = 0; i <= g.m; i++) {
      ctx.strokeStyle = tokens.border;
      ctx.globalAlpha = i % 5 === 0 ? 1 : 0.45;
      ctx.lineWidth = i % 5 === 0 ? 1.2 : 0.7;
      ctx.beginPath();
      ctx.moveTo(g.px(i), g.py(0)); ctx.lineTo(g.px(i), g.py(g.m));
      ctx.moveTo(g.px(0), g.py(i)); ctx.lineTo(g.px(g.m), g.py(i));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (g.m > state.n) {
      // The part of the picture beyond the real N x N grid.
      ctx.strokeStyle = tokens.muted;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.2;
      ctx.strokeRect(g.px(0), g.py(state.n), state.n * g.side, state.n * g.side);
      ctx.setLineDash([]);
    }

    const P = [0, 1, 2].map((i) => { const p = position(i); return { x: g.px(p[0]), y: g.py(p[1]) }; });
    const right = Core.rightCorners(state);

    ctx.beginPath();
    ctx.moveTo(P[0].x, P[0].y); ctx.lineTo(P[1].x, P[1].y); ctx.lineTo(P[2].x, P[2].y); ctx.closePath();
    ctx.fillStyle = tokens.soft;
    ctx.fill();
    ctx.strokeStyle = tokens.ink;
    ctx.lineWidth = 2;
    ctx.lineJoin = "round";
    ctx.stroke();

    // A square at each right angle.
    for (const i of right) {
      const v = P[i], a = P[(i + 1) % 3], b = P[(i + 2) % 3];
      const la = Math.hypot(a.x - v.x, a.y - v.y), lb = Math.hypot(b.x - v.x, b.y - v.y);
      const s = Math.min(14, la / 2, lb / 2);
      const ua = { x: (a.x - v.x) / la * s, y: (a.y - v.y) / la * s };
      const ub = { x: (b.x - v.x) / lb * s, y: (b.y - v.y) / lb * s };
      ctx.beginPath();
      ctx.moveTo(v.x + ua.x, v.y + ua.y);
      ctx.lineTo(v.x + ua.x + ub.x, v.y + ua.y + ub.y);
      ctx.lineTo(v.x + ub.x, v.y + ub.y);
      ctx.strokeStyle = tokens.good;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // The corners and their names.
    const cx = (P[0].x + P[1].x + P[2].x) / 3, cy = (P[0].y + P[1].y + P[2].y) / 3;
    ctx.font = "600 15px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (let i = 0; i < 3; i++) {
      const p = P[i];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 6, 0, 2 * Math.PI);
      ctx.fillStyle = right.includes(i) ? tokens.good : tokens.accent;
      ctx.fill();
      if (i === selected) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, 2 * Math.PI);
        ctx.strokeStyle = tokens.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // Put the name on the side of the corner away from the triangle's middle.
      let dx = p.x - cx, dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      dx /= len; dy /= len;
      ctx.fillStyle = tokens.text;
      ctx.fillText(NAMES[i], p.x + dx * 17, p.y + dy * 17);
    }
  }

  function readout() {
    const rows = [];
    for (let i = 0; i < 3; i++) {
      const t = Core.tangent(state, i);
      const a = Core.angle(state, i);
      let text;
      if (!t || a === null) text = "no angle";
      else if (t.den === 0) text = "90° (a right angle)";
      else text = "tan = " + Core.fraction(t) + ", " + a.toFixed(2) + "°";
      rows.push("<li><strong>" + NAMES[i] + " (" + state.pts[i][0] + ", " + state.pts[i][1] + "):</strong> " + text + "</li>");
    }
    readoutEl.innerHTML = rows.join("");
  }

  function describe() {
    if (!Core.isTriangle(state)) {
      const same = state.pts.some((p, i) => state.pts.some((q, j) => i < j && p[0] === q[0] && p[1] === q[1]));
      return same
        ? "Two corners are on the same point, so there is no triangle. Drag one away."
        : "A, B and C are in a straight line, so there is no triangle.";
    }
    const right = Core.rightCorners(state);
    if (!right.length) return "No right angle yet. Move a corner.";
    const i = right[0];
    const s = Core.sides(state);
    const next = [s.ab, s.bc, s.ca];
    // The two sides meeting at corner i: A has AB and CA, B has AB and BC, C has BC and CA.
    const pair = [[next[0], next[2]], [next[0], next[1]], [next[1], next[2]]][i];
    return "Right angle at " + NAMES[i] + (pair[0] === pair[1] ? ", and the two sides next to it are equal." : ".");
  }

  function render(announce) {
    draw();
    readout();
    const text = describe();
    if (announce !== false || text !== lastRight) say(text);
    lastRight = text;
    canvas.setAttribute("aria-label",
      "Triangle ABC on a grid, corners at " + state.pts.map((p, i) => NAMES[i] + " (" + p[0] + ", " + p[1] + ")").join(", ") +
      ". " + text + " Drag a corner, or press 1 to 3 to choose one and the arrow keys to move it.");
    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ input */

  function toGrid(ev) {
    const rect = canvas.getBoundingClientRect();
    const g = geometry();
    const x = ((ev.clientX - rect.left) / rect.width) * SIZE;
    const y = ((ev.clientY - rect.top) / rect.height) * SIZE;
    return { x: Math.max(0, g.gx(x)), y: Math.max(0, g.gy(y)), g, sx: x, sy: y };
  }

  canvas.addEventListener("pointerdown", (ev) => {
    const q = toGrid(ev);
    let best = -1, bestD = 22 * 22; // grab radius in logical pixels
    for (let i = 0; i < 3; i++) {
      const p = state.pts[i];
      const d = (q.g.px(p[0]) - q.sx) ** 2 + (q.g.py(p[1]) - q.sy) ** 2;
      if (d <= bestD) { best = i; bestD = d; }
    }
    if (best < 0) return;
    selected = best;
    drag = { i: best, x: q.x, y: q.y };
    canvas.setPointerCapture(ev.pointerId);
    canvas.focus();
    ev.preventDefault();
    render(true);
  });

  canvas.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const q = toGrid(ev);
    const m = extent();
    drag.x = Math.min(q.x, Math.max(state.n, m));
    drag.y = Math.min(q.y, Math.max(state.n, m));
    // The position follows at the nearest grid point; the dot itself follows the pointer.
    const next = Core.move(state, { i: drag.i, x: Core.snap(drag.x), y: Core.snap(drag.y) });
    if (next) state = next;
    render(false);
  });

  function endDrag() {
    if (!drag) return;
    drag = null;
    render(true);
  }
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener("keydown", (ev) => {
    const names = { "1": 0, "2": 1, "3": 2, a: 0, b: 1, c: 2 };
    const k = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (k in names) { selected = names[k]; render(true); ev.preventDefault(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key];
    if (!d) return;
    ev.preventDefault();
    const p = state.pts[selected];
    const next = Core.move(state, { i: selected, x: p[0] + d[0], y: p[1] + d[1] });
    if (next) { state = next; render(true); }
  });

  nInput.addEventListener("change", () => {
    state = Core.setN(state, nInput.value);
    nInput.value = state.n;
    render(true);
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start({ n: nInput.value });
    nInput.value = state.n;
    selected = 0;
    render(true);
  });

  window.addEventListener("themechange", () => { refreshTokens(); draw(); });
  window.addEventListener("resize", draw);
  refreshTokens();
  render(true);
})();
