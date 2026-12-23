"use strict";

/*
 * The page for Pantogram: drawing and input only; the geometry is in
 * pantogram-core.js. An SVG shows the jointed pantograph: A is the fixed
 * pivot, five round joints are draggable, and the four bars keep BE parallel
 * to AF and BD parallel to CF. Dragging with the trace on leaves the two
 * pencil paths behind, one an exact scaled copy of the other.
 */

(function () {
  const Core = PantogramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const traceBtn = document.getElementById("traceBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const M = 22; // keep handles this far from the board's edge
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + M, view.x + view.width - M),
    y: Geom.clamp(p.y, view.y + M, view.y + view.height - M),
  });

  /**
   * Clamp a target to the part of the line from->to that is on the board and
   * between the parameters lo and hi. D and E slide on such rails.
   */
  function railClamp(target, from, to, lo, hi) {
    const dx = to.x - from.x, dy = to.y - from.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-9) return inside(target);
    let t = ((target.x - from.x) * dx + (target.y - from.y) * dy) / len2;
    // The parameter interval where from + t*(dx,dy) is inside the board.
    let t0 = -Infinity, t1 = Infinity;
    const slab = (p, d, min, max) => {
      if (Math.abs(d) < 1e-12) return p >= min && p <= max;
      const a = (min - p) / d, b = (max - p) / d;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
      return true;
    };
    const ok = slab(from.x, dx, view.x + M, view.x + view.width - M) &&
      slab(from.y, dy, view.y + M, view.y + view.height - M);
    if (ok && t1 >= t0) t = Geom.clamp(t, Math.max(lo, t0), Math.min(hi, t1));
    else t = Geom.clamp(t, lo, hi);
    return { x: from.x + dx * t, y: from.y + dy * t };
  }

  const clampFor = (name, p) => {
    if (name === "D") return railClamp(p, state.A, state.F, -3, 3);
    if (name === "E") return railClamp(p, state.F, state.C, -3, 3);
    return inside(p);
  };

  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(3) : "—");

  let state = Core.start({ width: view.width, height: view.height });
  let showNames = true;
  let traceOn = false;
  let checked = false;
  const trailB = [];
  const trailC = [];
  const TRAIL_MAX = 260;

  const rails = board.layer("rails");
  const shapes = board.layer("shapes");
  const traces = board.layer("traces");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");

  /* Objects are made once; only their geometry changes on a redraw. */
  const railAF = board.line(state.A, state.F, "rail", rails);
  const railCF = board.line(state.C, state.F, "rail", rails);
  const trailBLine = board.el("polyline", { class: "trace trace-b" }, null, traces);
  const trailCLine = board.el("polyline", { class: "trace trace-c" }, null, traces);
  const bars = Core.bars.map(() => board.segment(state.A, state.F, "bar", shapes));
  const fixedRing = board.point(state.A, "pivot-ring", 9, marks);
  const fixedDot = board.point(state.A, "pivot-dot", 4, marks);
  const labels = {};
  for (const name of ["A", "B", "C", "D", "E", "F"]) {
    labels[name] = board.label(state[name], name, "glabel", 0, 0, labelsLayer);
  }

  /**
   * Shows the status line. `kind` is "done" when the claims have been checked,
   * or nothing while the player is exploring; the shared record reads the
   * class (nothing here can be won or lost).
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function drawTrail(line, points) {
    line.setAttribute("points", points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" "));
  }

  function render() {
    const m = Core.measurements(state);
    const claims = Core.claims(state);

    Core.bars.forEach(([p, q], i) => bars[i].set(state[p], state[q]));
    railAF.set(state.A, state.F);
    railCF.set(state.C, state.F);
    fixedRing.set(state.A);
    fixedDot.set(state.A);
    for (const name of ["B", "C", "D", "E", "F"]) handles[name].set(state[name]);

    const off = {
      A: [-24, 18], B: [-22, 24], C: [14, 20], D: [-24, -10], E: [14, -10], F: [12, -12],
    };
    for (const name of ["A", "B", "C", "D", "E", "F"]) {
      labels[name].set(state[name], name, off[name][0], off[name][1]);
      labels[name].show(showNames);
    }

    drawTrail(trailBLine, trailB);
    drawTrail(trailCLine, trailC);

    const ratio = m.AB / m.AC;
    if (!claims.all) {
      say(`The bars are folded: AD/AF = ${fmt(m.AD / m.AF)} but AB/AC = ${fmt(ratio)}. Drag D or E back.`, null);
    } else if (checked) {
      say(`All the ratios agree: C is an exact copy of B, scaled by ${fmt(m.ADF)} about A.`, "done");
    } else {
      say(`AD/AF = ${fmt(m.AD / m.AF)}, EF/CF = ${fmt(m.EF / m.CF)}, AB/AC = ${fmt(ratio)}. Drag a joint, or check the claims.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function move(name, target) {
    const next = Core.drag(state, name, clampFor(name, target));
    if (!next) { render(); return; } // refused: snap the joint back where it was
    state = next;
    checked = false;
    if (traceOn && (name === "B" || name === "C")) {
      trailB.push({ ...state.B });
      trailC.push({ ...state.C });
      if (trailB.length > TRAIL_MAX) { trailB.shift(); trailC.shift(); }
    }
    render();
  }

  const handleOpts = (name, label, step) => ({
    r: 13, step, shift: step * 4, layer: handlesLayer,
    label,
    clamp: (p) => clampFor(name, p),
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => move(name, p),
  });

  const hB = board.handle("B", state.B, handleOpts("B", "Pencil B. Drag it, or use the arrow keys, and watch C", 4));
  const hC = board.handle("C", state.C, handleOpts("C", "Pencil C. Drag it, or use the arrow keys, and watch B", 4));
  const hD = board.handle("D", state.D, handleOpts("D", "Joint D, sliding on the rail through A and F", 3));
  const hE = board.handle("E", state.E, handleOpts("E", "Joint E, sliding on the rail through C and F", 3));
  const hF = board.handle("F", state.F, handleOpts("F", "Joint F, where the two rails meet", 4));
  const handles = { B: hB, C: hC, D: hD, E: hE, F: hF };

  function reset() {
    state = Core.start({ width: view.width, height: view.height });
    trailB.length = 0;
    trailC.length = 0;
    checked = false;
    for (const name of ["B", "C", "D", "E", "F"]) handles[name].set(state[name]);
    render();
  }

  function toggleNames() {
    showNames = !showNames;
    namesBtn.setAttribute("aria-pressed", String(showNames));
    namesBtn.textContent = showNames ? "Hide names" : "Show names";
    render();
  }

  function toggleTrace() {
    traceOn = !traceOn;
    traceBtn.setAttribute("aria-pressed", String(traceOn));
    traceBtn.textContent = traceOn ? "Trace off" : "Trace on";
    if (!traceOn) { trailB.length = 0; trailC.length = 0; }
    render();
  }

  function checkClaims() {
    checked = Core.claims(state).all;
    render();
  }

  newBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", toggleNames);
  traceBtn.addEventListener("click", toggleTrace);
  checkBtn.addEventListener("click", checkClaims);

  board.onTheme(render);
  render();
})();
