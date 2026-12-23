"use strict";

/*
 * The page for Trig Ceva: drawing and input only; the geometry is in
 * trig-ceva-core.js. Six handles ride on a circle marked like a regular
 * N-gon (10 to 36 sides). Handles 0, 2, 4 form the triangle ABC; 1, 3, 5
 * are where the cevians meet the circle again. Dragging or arrow keys step
 * a handle to the neighbouring mark, exactly where DiscreteCircle.Align
 * puts it. Three eyes at the top copy the applet's mouseTrackers: pupils
 * follow the pointer, and all three eyes open wide when Ceva's product
 * comes within 0.01 of 1.
 */

(function () {
  const Core = TrigCevaCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const fewerBtn = document.getElementById("fewerBtn");
  const moreBtn = document.getElementById("moreBtn");
  const nLabel = document.getElementById("nLabel");
  const hintBtn = document.getElementById("hintBtn");
  const newBtn = document.getElementById("newBtn");

  const CENTER = { x: 200, y: 182 };
  const R = 128;
  const LETTERS = ["A", "D", "B", "E", "C", "F"]; // applet indices 0..5
  const INDEX = { A: 0, D: 1, B: 2, E: 3, C: 4, F: 5 };
  const EYES = [
    { x: 54, y: 28, rx: 17, ry: 12 },
    { x: 346, y: 28, rx: 17, ry: 12 },
    { x: 200, y: 24, rx: 26, ry: 13 },
  ];

  let state = Core.start();
  let showHint = false;
  let pointer = { x: 200, y: -60 };

  const grade = () => 360 / state.n;
  const boardPoint = (k) => {
    const a = k * grade() * Core.DEG2RAD;
    return { x: CENTER.x + R * Math.cos(a), y: CENTER.y + R * Math.sin(a) };
  };
  const angleDeg = (p) => (Math.atan2(p.y - CENTER.y, p.x - CENTER.x) * 180) / Math.PI;

  /* Painted back to front: ticks, hint diagonals, ring, chords, labels. */
  const ticksLayer = board.layer("ticks");
  const hintLayer = board.layer("hint");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const ring = board.circle(CENTER, R, "ring", shapes);
  const triSides = [
    board.segment(boardPoint(0), boardPoint(2), "tri-side", shapes),
    board.segment(boardPoint(2), boardPoint(4), "tri-side", shapes),
    board.segment(boardPoint(4), boardPoint(0), "tri-side", shapes),
  ];
  const chords = [
    board.segment(boardPoint(0), boardPoint(1), "chord", shapes),
    board.segment(boardPoint(2), boardPoint(3), "chord", shapes),
    board.segment(boardPoint(4), boardPoint(5), "chord", shapes),
  ];
  const concurDot = board.point(boardPoint(0), "concur-dot", 5.5, marks);

  const eyeWhites = EYES.map((e) =>
    board.el("ellipse", { cx: e.x, cy: e.y, rx: e.rx, ry: e.ry }, "eye-white", marks));
  const eyeRims = EYES.map((e) =>
    board.el("ellipse", { cx: e.x, cy: e.y, rx: e.rx, ry: e.ry }, "eye-rim", marks));
  const pupils = EYES.map((e) => board.point(e, "eye-pupil", e.rx * 0.36, marks));

  const labels = LETTERS.map((letter, i) => {
    const cls = i % 2 === 0 ? "glabel" : "glabel foot-label";
    const lab = board.label(boardPoint(state.idx[i]), letter, cls, 0, 4, labelsLayer);
    lab.node.setAttribute("text-anchor", "middle");
    return lab;
  });

  let hintPath = null;
  function buildStatic() {
    board.clear(ticksLayer);
    board.clear(hintLayer);
    const tickLen = Math.max(3, R / 30);
    for (let k = 0; k < state.n; k++) {
      const a = (k * grade() * Math.PI) / 180;
      const inner = { x: CENTER.x + (R - tickLen) * Math.cos(a), y: CENTER.y + (R - tickLen) * Math.sin(a) };
      const outer = { x: CENTER.x + (R + tickLen) * Math.cos(a), y: CENTER.y + (R + tickLen) * Math.sin(a) };
      board.el("line", { x1: inner.x, y1: inner.y, x2: outer.x, y2: outer.y }, "tick", ticksLayer);
    }
    /* The applet's Hint draws every chord of the N-gon in light grey. */
    let d = "";
    const P = [];
    for (let k = 0; k < state.n; k++) P.push(boardPoint(k));
    for (let i = 0; i < state.n; i++) {
      for (let j = i + 1; j < state.n; j++) {
        d += `M ${P[i].x.toFixed(1)} ${P[i].y.toFixed(1)} L ${P[j].x.toFixed(1)} ${P[j].y.toFixed(1)} `;
      }
    }
    hintPath = board.el("path", { d: d }, "hint-diagonals", hintLayer);
    hintPath.style.display = showHint ? "" : "none";
  }

  /**
   * Shows a line under the picture. "done" marks the applet's eyes-open
   * moment (the three lines concurrent); nothing is won or lost here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const conc = Core.concurrent(state);
    const prod = Core.cevaProduct(state);
    const pts = state.idx.map(boardPoint);

    triSides[0].set(pts[0], pts[2]);
    triSides[1].set(pts[2], pts[4]);
    triSides[2].set(pts[4], pts[0]);
    chords[0].set(pts[0], pts[1]);
    chords[1].set(pts[2], pts[3]);
    chords[2].set(pts[4], pts[5]);

    const cross = Geom.lineIntersection(pts[0], pts[1], pts[2], pts[3]);
    if (conc && cross) {
      concurDot.set(cross);
      concurDot.show(true);
    } else {
      concurDot.show(false);
    }

    for (let i = 0; i < 6; i++) {
      const a = (state.idx[i] * grade() * Math.PI) / 180;
      labels[i].set({
        x: CENTER.x + (R + 17) * Math.cos(a),
        y: CENTER.y + (R + 17) * Math.sin(a),
      });
      handles[i].set(pts[i]);
    }

    for (let e = 0; e < EYES.length; e++) {
      const eye = EYES[e];
      const ry = conc ? eye.ry : eye.ry * 0.45;
      eyeWhites[e].setAttribute("ry", ry);
      eyeRims[e].setAttribute("ry", ry);
      const dx = pointer.x - eye.x;
      const dy = pointer.y - eye.y;
      const len = Math.hypot(dx, dy);
      const pupilR = eye.rx * 0.36;
      if (conc || len < 0.001) {
        pupils[e].set(eye);
      } else {
        const reach = Math.max(0, eye.rx - pupilR) * 0.8;
        pupils[e].set({ x: eye.x + (dx / len) * reach, y: eye.y + (dy / len) * reach * 0.6 });
      }
    }

    nLabel.textContent = `${state.n}-gon`;
    fewerBtn.disabled = state.n <= Core.MIN_N;
    moreBtn.disabled = state.n >= Core.MAX_N;

    if (conc) {
      say("The three lines meet in a single point — Ceva's product is 1. The eyes are wide open.", "done");
    } else if (Number.isFinite(prod)) {
      say(`Ceva's product is ${prod.toFixed(3)}, not 1, so the lines do not meet yet. Drag a point round the circle.`, null);
    } else {
      say("Two points are on the same spot, so an angle is undefined. Move one of them apart.", null);
    }
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  /* Dragging rides on the circle (the applet's RestrictToCircle projects
   * radially); the snap to a mark happens on every move. */
  function onCircle(q, name) {
    const dx = q.x - CENTER.x;
    const dy = q.y - CENTER.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-9) return boardPoint(state.idx[INDEX[name]]);
    return { x: CENTER.x + (dx / len) * R, y: CENTER.y + (dy / len) * R };
  }

  function moveHandle(letter, p) {
    state = Core.withIndex(state, INDEX[letter], Core.alignIndex(angleDeg(p), state.n));
    render();
  }

  const handles = LETTERS.map((letter, i) => {
    const isVertex = i % 2 === 0;
    return board.handle(letter, boardPoint(state.idx[i]), {
      r: isVertex ? 9 : 7.5,
      step: 6,
      shift: 30,
      cls: isVertex ? "geom-handle" : "geom-handle foot",
      layer: handlesLayer,
      clamp: (q) => onCircle(q, letter),
      label:
        `Point ${letter}${isVertex ? ", a corner of the triangle" : ", where a joining line meets the circle"}. ` +
        "Drag it round the circle, or focus it and use the arrow keys to step to the next mark",
      describe: (p) => `at ${Math.round(((angleDeg(p) % 360 + 360) % 360))} degrees`,
      onMove: (p) => moveHandle(letter, p),
    });
  });

  /* Arrow keys step one mark at a time (five with Shift), clockwise on
   * screen for Right/Down. Intercepted in the capture phase so the step
   * is exact at every size, even where an arrow points radially. */
  const dirs = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
  board.root.addEventListener("keydown", (e) => {
    const dir = dirs[e.key];
    if (!dir) return;
    const letter = LETTERS.find((L) => handles[INDEX[L]].node === e.target);
    if (!letter) return;
    e.preventDefault();
    e.stopPropagation();
    const i = INDEX[letter];
    const stepTicks = e.shiftKey ? 5 : 1;
    state = Core.withIndex(state, i, state.idx[i] + dir * stepTicks);
    render();
    handles[i].node.focus();
  }, true);

  board.root.addEventListener("pointermove", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    render();
  }, { passive: true });

  function setN(n) {
    state = Core.start({ n: Core.clampN(n) });
    buildStatic();
    render();
  }

  function reset() {
    state = Core.start({ n: state.n });
    render();
    handles[0].node.focus();
  }

  function toggleHint() {
    showHint = !showHint;
    hintBtn.setAttribute("aria-pressed", String(showHint));
    hintBtn.textContent = showHint ? "Hide diagonals" : "Show all diagonals";
    if (hintPath) hintPath.style.display = showHint ? "" : "none";
  }

  fewerBtn.addEventListener("click", () => setN(state.n - 1));
  moreBtn.addEventListener("click", () => setN(state.n + 1));
  hintBtn.addEventListener("click", toggleHint);
  newBtn.addEventListener("click", reset);

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") reset();
    else if (k === "h") toggleHint();
  });

  buildStatic();
  board.onTheme(render);
  render();
})();
