"use strict";

/*
 * The page for Right Angle II: drawing and input only. The geometry and the
 * step logic live in right-angle-2-core.js. The SVG shows the two lines, the
 * folded steps and (optionally) the phantom polygon. O, A, B, C and D are
 * draggable; the controls set the angle m/n and advance the walk.
 */
(() => {
  const Core = RightAngle2Core;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    folds: board.layer("folds"),
    lines: board.layer("lines"),
    phantom: board.layer("phantom"),
    steps: board.layer("steps"),
    handles: board.layer("handles"),
    labels: board.layer("labels"),
  };

  // The two rays OA and OB.
  const rayA = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "ray", layers.lines);
  const rayB = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "ray", layers.lines);

  // A pool of segments for the real walk, the phantom walk and the fold lines.
  const stepSegs = [];
  const phantomSegs = [];
  const foldSegs = [];
  function ensure(pool, layer, cls, count) {
    while (pool.length < count) pool.push(board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, cls, layer));
  }
  function drawSegs(pool, pts, show) {
    const count = show && pts && pts.length > 1 ? pts.length - 1 : 0;
    for (let i = 0; i < pool.length; i++) {
      if (i < count) { pool[i].set(pts[i], pts[i + 1]); pool[i].show(true); }
      else pool[i].show(false);
    }
  }

  const dotNodes = {};
  for (const name of ["O", "A", "B", "C", "D"]) {
    dotNodes[name] = board.point({ x: 0, y: 0 }, "point-" + name.toLowerCase(), name === "O" ? 4 : 3, layers.handles);
  }
  const labels = {};
  for (const name of ["O", "A", "B", "C", "D"]) {
    labels[name] = board.label({ x: 0, y: 0 }, name, "point-label", 8, -8, layers.labels);
  }

  let state = Core.start({});

  const handleOpts = (name, desc) => ({
    r: 12,
    step: 3,
    shift: 6,
    layer: layers.handles,
    label: `Point ${name}. ${desc}`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: (q) => Core.clampPoint(q, state.width, state.height) || q,
    onMove: (p) => applyMove({ type: "point", name, point: p }),
  });

  const handles = {};
  handles.O = board.handle("O", state.O, handleOpts("O", "Drag it to move both lines; use arrow keys, hold Shift for bigger steps."));
  handles.A = board.handle("A", state.A, handleOpts("A", "Drag it to turn line OA."));
  handles.B = board.handle("B", state.B, handleOpts("B", "Drag it to turn line OB."));
  handles.C = board.handle("C", state.C, handleOpts("C", "Drag it along line OA to choose the first step."));
  handles.D = board.handle("D", state.D, handleOpts("D", "Drag it along line OB to choose the starting line."));

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function syncControls() {
    document.getElementById("mInput").value = String(state.m);
    document.getElementById("nInput").value = String(state.n);
    for (const name of Core.FLAG_NAMES) {
      const el = document.getElementById(name + "Check");
      if (el) el.checked = !!state.flags[name];
    }
  }

  function statusText() {
    const base = `The angle is ${state.angle.toFixed(4).replace(/\.?0+$/, "")} degrees (m = ${state.m}, n = ${state.n}). Steps: ${state.steps}.`;
    if (state.announce) return `${base} ${state.announce}`;
    return `${base} Drag A, B, O, C or D, or press a step button.`;
  }

  function draw() {
    rayA.set(state.O, state.A);
    rayB.set(state.O, state.B);

    const folds = state.folds || [];
    ensure(foldSegs, layers.folds, "fold-line", folds.length);
    for (let i = 0; i < foldSegs.length; i++) {
      if (i < folds.length && state.flags.folds) { foldSegs[i].set(folds[i][0], folds[i][1]); foldSegs[i].show(true); }
      else foldSegs[i].show(false);
    }

    ensure(stepSegs, layers.steps, "step-line", Math.max(0, state.V.length - 1));
    drawSegs(stepSegs, state.V, true);
    ensure(phantomSegs, layers.phantom, "phantom-line", Math.max(0, state.phantom.length - 1));
    drawSegs(phantomSegs, state.phantom, state.flags.phantomLines);

    for (const name of ["O", "A", "B", "C", "D"]) {
      dotNodes[name].set(state[name]);
      labels[name].set(state[name]);
      handles[name].set(state[name]);
    }
  }

  function render(note) {
    draw();
    syncControls();
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(Core.position(state));
  }

  function applyMove(m) {
    let next = state;
    let note = "";
    if (m.type === "point") {
      next = Core.movePoint(state, m.name, m.point);
      note = `Moved ${m.name}. The walk was cleared so the new starting step can be used.`;
      // Dragging a defining point makes the old walk inconsistent, like clearing.
      next = Core.reset(next);
    } else if (m.type === "angle") {
      next = Core.setAngle(state, m.m, m.n);
      note = `Set m = ${next.m}, n = ${next.n}. The angle is now ${next.angle.toFixed(4).replace(/\.?0+$/, "")} degrees and the walk was cleared.`;
    } else if (m.type === "step") {
      const r = Core.step(state);
      next = r.state;
      if (next.announce) note = `${next.announce} (${next.steps} steps.)`;
      else note = `Made a step. ${next.steps} step${next.steps === 1 ? "" : "s"} so far.`;
    } else if (m.type === "steps") {
      let cur = state;
      let moved = 0;
      for (let i = 0; i < m.count; i++) {
        const r = Core.step(cur);
        cur = r.state;
        if (!r.moved && !cur.announce) break;
        moved++;
        if (cur.announce) break;
      }
      next = cur;
      if (next.announce) note = `Made ${moved} step${moved === 1 ? "" : "s"}. ${next.announce} (${next.steps} steps.)`;
      else note = `Made ${moved} step${moved === 1 ? "" : "s"}. ${next.steps} steps so far.`;
    } else if (m.type === "toggle") {
      next = Core.toggle(state, m.name, m.value);
      const on = next.flags[m.name] ? "on" : "off";
      note = `Turned ${m.label} ${on}.`;
    } else if (m.type === "reset") {
      next = Core.reset(state);
      note = "Cleared the walk. The lines and angle stayed the same.";
    }
    if (!next) return;
    state = next;
    render(note);
  }

  document.getElementById("oneStepBtn").addEventListener("click", () => applyMove({ type: "step" }));
  document.getElementById("threeStepsBtn").addEventListener("click", () => applyMove({ type: "steps", count: 3 }));
  document.getElementById("tenStepsBtn").addEventListener("click", () => applyMove({ type: "steps", count: 10 }));
  document.getElementById("resetBtn").addEventListener("click", () => applyMove({ type: "reset" }));

  function readAngle() {
    const m = Core.clampInt(document.getElementById("mInput").value, Core.MIN_M, Core.MAX_M);
    const n = Core.clampInt(document.getElementById("nInput").value, Core.MIN_N, Core.MAX_N);
    applyMove({ type: "angle", m, n });
  }
  document.getElementById("mInput").addEventListener("change", readAngle);
  document.getElementById("nInput").addEventListener("change", readAngle);

  const flagLabels = {
    folds: "folds", phantomLines: "phantom lines", steps: "step marks",
    phantomSteps: "phantom step marks", distances: "distances", phantomDistances: "phantom distances",
  };
  for (const name of Core.FLAG_NAMES) {
    const el = document.getElementById(name + "Check");
    if (!el) continue;
    el.addEventListener("change", () => applyMove({ type: "toggle", name, value: el.checked, label: flagLabels[name] || name }));
  }

  board.onTheme(() => render());
  render("Drag the points or press One step. The angle is 60 degrees (m = 1, n = 3).");
})();
