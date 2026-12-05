"use strict";

/*
 * Slanted Rack: drawing and input only; the stacking is in
 * slanted-rack-core.js. The board is an SVG in the applet's own coordinates,
 * with the view following the lean of the rack. The N-2 floor bottles that the
 * applet lets you drag are Geom handles (made once, so focus survives a
 * redraw); since they get small when N is large, a press anywhere along the
 * floor also picks up the nearest one.
 */

(function () {
  const Core = SlantedRackCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const nSel = document.getElementById("nSel");
  const angleRange = document.getElementById("angleRange");
  const angleOut = document.getElementById("angleOut");
  const sizeRange = document.getElementById("sizeRange");
  const sizeOut = document.getElementById("sizeOut");
  const statementBox = document.getElementById("statementBox");
  const radiiBox = document.getElementById("radiiBox");
  const resetBtn = document.getElementById("resetBtn");

  const VIEW_W = 390;

  let state = Core.start({});

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const rackLayer = board.layer("rack");
  const bottleLayer = board.layer("bottles");
  const lineLayer = board.layer("lines");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");

  const handles = [];
  for (let i = 1; i <= Core.N_MAX - 2; i++) {
    const h = board.handle("Floor bottle " + (i + 1), { x: 0, y: 0 }, {
      r: 10,
      step: 1,
      shift: 5,
      layer: handleLayer,
      label: "Floor bottle " + (i + 1) + ". Drag it, or focus it and use the left and right arrow keys.",
      clamp: (q) => {
        const f = Core.frame(state);
        const [lo, hi] = Core.limits(state, i);
        return { x: Math.max(lo, Math.min(hi, q.x)), y: f.floor - f.radius };
      },
      onMove: (p) => drag(i, p.x),
    });
    handles.push(h);
  }

  function drag(i, x) {
    const next = Core.moveBall(state, i, x);
    if (!next) return;
    state = next;
    render();
  }

  /* A press near the floor, but not on a handle, takes the nearest bottle. */
  let held = null;
  svg.addEventListener("pointerdown", (e) => {
    if (e.target.classList.contains("geom-handle")) return;
    const f = Core.frame(state);
    const p = board.toLocal(e.clientX, e.clientY);
    if (p.y < f.floor - 2 * f.radius - 12 || p.y > f.floor + 24) return;
    const row = Core.bottom(state);
    let best = null;
    for (let i = 1; i <= state.n - 2; i++) {
      const d = Math.abs(row[i].x - p.x);
      if (d < 2 * f.radius + 10 && (best === null || d < Math.abs(row[best].x - p.x))) best = i;
    }
    if (best === null) return;
    held = { i: best, offset: row[best].x - p.x };
    svg.setPointerCapture(e.pointerId);
    handles[best - 1].node.focus();
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (held) drag(held.i, board.toLocal(e.clientX, e.clientY).x + held.offset);
  });
  const release = () => { held = null; };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", release);

  const num = (v) => (Math.round(v * 10) / 10).toString();

  /** How the middle layer lies, in words. */
  function midWords(q) {
    if (q.midTilt === null) return "";
    const straight = q.midBend < 1e-6;
    if (!straight) {
      return "is not a straight line (a centre is off by " + widths(q.midBend) + ")";
    }
    const t = q.midTilt;
    if (Math.abs(t) < 1e-6) return "is a straight, level line";
    return "is a straight line tilted " + num(Math.abs(t)) + "°, " +
      (t > 0 ? "rising" : "falling") + " to the right";
  }

  /** "… of a bottle’s width", as a share, never rounded down to nothing. */
  function widths(v) {
    const ratio = v / (2 * Core.frame(state).radius);
    if (ratio >= 1) return num(ratio) + " bottle widths";
    return (ratio < 0.001 ? "less than 0.1%" : num(100 * ratio) + "%") + " of a bottle’s width";
  }

  function report(pile, q) {
    const n = state.n, mid = 2 * n - 1, top = pile.layers;
    if (q.holds) {
      return "The pattern holds through all " + top + " layers. Layer " + top +
        " is level again, a copy of the floor layer" +
        (state.angle === 90 ? "" : " slid along the walls") +
        ". Layer " + mid + " " + midWords(q) + ".";
    }
    let text = "The pattern breaks at layer " + q.brokenAt + " (red, dashed from there up). ";
    if (!pile.complete) {
      text += "The drawing stops in layer " + (pile.stopped.row + 1) + " of " + top +
        ": the next bottle has nowhere to go.";
    } else {
      text += "All " + top + " layers are drawn, but layer " + top + " " +
        (q.topSpread < 1e-6
          ? "happens to be level."
          : "is not level: its centres differ in height by " + widths(q.topSpread) + ".");
    }
    if (q.midTilt !== null) text += " Layer " + mid + " " + midWords(q) + ".";
    if (q.overlaps && q.through) text += " Some bottles overlap and some go through a wall, so this is not a real stack.";
    else if (q.overlaps) text += " Some bottles overlap, so this is not a real stack.";
    else if (q.through) text += " Some bottles go through a wall, so this is not a real stack.";
    return text;
  }

  /* The view stretches upwards when a pile outgrows the usual frame. */
  function drawRack(f, rows) {
    const top = (p) => ({ x: p.x + f.up.x * f.wallLength, y: p.y + f.up.y * f.wallLength });
    const cx = (f.p1.x + f.p2.x + f.up.x * f.wallLength) / 2;
    const left = cx - VIEW_W / 2;
    let high = 30;
    for (const row of rows) for (const c of row) high = Math.min(high, c.y - f.radius - 4);
    svg.setAttribute("viewBox", left + " " + high + " " + VIEW_W + " " + (474 - high));
    board.clear(rackLayer);
    board.segment({ x: left, y: f.floor }, { x: left + VIEW_W, y: f.floor }, "floor", rackLayer);
    const a = top(f.p1), b = top(f.p2);
    for (const [p, q] of [[f.p1, f.p2], [f.p1, a], [f.p2, b], [a, b]]) board.segment(p, q, "wall", rackLayer);
  }

  function render() {
    const f = Core.frame(state);
    const pile = Core.build(state);
    const q = Core.inspect(state, pile);
    const n = state.n, r = f.radius, rows = pile.rows;
    drawRack(f, rows);
    board.clear(bottleLayer);
    board.clear(lineLayer);
    board.clear(dotLayer);

    rows.forEach((row, j) => {
      const broken = q.brokenAt !== null && j + 1 >= q.brokenAt;
      for (const c of row) board.circle(c, r, broken ? "bottle broken" : "bottle", bottleLayer);
    });

    const link = (a, b, cls) => { if (a && b) board.segment(a, b, cls, lineLayer); };

    if (state.radii) {
      for (let j = 1; j < rows.length; j += 2) {
        const under = rows[j - 1], row = rows[j], over = rows[j + 1] || [];
        for (let k = 0; k < n - 1; k++) {
          link(row[k], under[k], "radius");
          link(row[k], under[k + 1], "radius");
        }
        for (let k = 0; k < n; k++) {
          if (k > 0) link(over[k], row[k - 1], "radius");
          if (k < n - 1) link(over[k], row[k], "radius");
        }
      }
    }

    if (state.statement) {
      const level = (row) => {
        if (!row) return;
        for (let k = 0; k < n - 1; k++) link(row[k], row[k + 1], "claim");
      };
      /* As the applet does it: the other lines appear only if the first
         bottle of the top layer was reached. */
      const top = rows[pile.layers - 1];
      if (top && top[0]) {
        link(top[0], rows[0][0], "side");
        if (top[n - 1]) {
          link(top[n - 1], rows[0][n - 1], "side");
          level(top);
          level(rows[2 * n - 2]);
        }
      }
      level(rows[0]);
      for (const j of [0, 2 * n - 2, pile.layers - 1]) {
        const c = rows[j] && rows[j][n - 1];
        if (c) board.label(c, String(j + 1), "layer-no", r + 7, 4, lineLayer);
      }
    }

    rows.forEach((row, j) => {
      row.forEach((c, k) => {
        if (j === 0 && k > 0 && k < n - 1) return; // the draggable ones
        board.point(c, j % 2 ? "dot odd" : "dot", Math.min(3, r / 3), dotLayer);
      });
    });

    const floor = Core.bottom(state);
    handles.forEach((h, index) => {
      const i = index + 1;
      const shown = i <= n - 2;
      h.show(shown);
      if (shown) {
        h.node.setAttribute("r", r);
        h.set(floor[i]);
      }
    });

    nSel.value = String(n);
    angleRange.value = String(state.angle);
    angleOut.textContent = state.angle + "°";
    sizeRange.value = String(state.size);
    sizeOut.textContent = state.size + "%";
    angleRange.setAttribute("aria-valuetext", state.angle + " degrees");
    statementBox.checked = state.statement;
    radiiBox.checked = state.radii;

    let text = report(pile, q);
    const done = Core.result(state) === "done";
    if (done) text += " You have seen the claim hold in a slanted rack.";
    else if (q.holds && !state.statement) text += " Tick “Show the statement” to draw the lines.";
    else if (q.holds && state.angle === 90) text += " Now try leaning the walls.";
    say(text, done ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function setOptions(changes) {
    state = Core.withOptions(state, changes);
    render();
  }

  for (let n = Core.N_MIN; n <= Core.N_MAX; n++) {
    const o = document.createElement("option");
    o.value = String(n);
    o.textContent = String(n);
    nSel.appendChild(o);
  }
  nSel.addEventListener("change", () => setOptions({ n: Number(nSel.value) }));
  angleRange.addEventListener("input", () => setOptions({ angle: Number(angleRange.value) }));
  sizeRange.addEventListener("input", () => setOptions({ size: Number(sizeRange.value) }));
  document.getElementById("angleDown").addEventListener("click", () => setOptions({ angle: state.angle - Core.ANGLE_STEP }));
  document.getElementById("angleUp").addEventListener("click", () => setOptions({ angle: state.angle + Core.ANGLE_STEP }));
  statementBox.addEventListener("change", () => setOptions({ statement: statementBox.checked }));
  radiiBox.addEventListener("change", () => setOptions({ radii: radiiBox.checked }));
  resetBtn.addEventListener("click", () => { state = Core.start({}); render(); });

  board.onTheme(render);
  render();
})();
