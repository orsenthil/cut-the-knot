"use strict";

/*
 * The page for OrthoBisector: drawing and input only; the geometry is in
 * ortho-bisector-core.js. An SVG holds the right triangle, the two points D
 * and E on its legs, the perpendiculars DK and CL, and the points K and L on
 * the hypotenuse. Four handles keep the legs equal as in the applet; the
 * toggles reveal the proof's hint and its claim, and Animate performs the
 * applet's quarter turn of triangle ACE onto CFB.
 */

(function () {
  const Core = OrthoBisectorCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const statementBtn = document.getElementById("statementBtn");
  const animateBtn = document.getElementById("animateBtn");

  const clamp = Geom.clamp;
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "—");

  let state = Core.start();
  let showNames = true;   // the second applet embedded on the page uses ShowNames=1
  let showHint = false;
  let showStatement = false;
  let anim = null;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const rotatingLayer = board.layer("rotating");
  const handlesLayer = board.layer("handles");

  /* All objects are created once; render() only feeds them new coordinates. */
  const sides = [
    board.segment(state.A, state.B, "tri-side", shapes),
    board.segment(state.B, state.C, "tri-side", shapes),
    board.segment(state.C, state.A, "tri-side", shapes),
  ];
  const hintSides = [
    board.segment(state.C, state.A, "hint-side", shapes),
    board.segment(state.A, state.A, "hint-side", shapes),
  ];
  const perps = [
    board.segment(state.D, state.A, "perp-line", shapes),
    board.segment(state.C, state.A, "perp-line", shapes),
    board.segment(state.A, state.E, "perp-line", shapes),
  ];
  const cDot = board.point(state.C, "point-dot pivot-dot", 5, marks);
  const kDot = board.point(state.A, "point-dot", 4.5, marks);
  const lDot = board.point(state.A, "point-dot", 4.5, marks);
  const fDot = board.point(state.A, "point-dot hint-dot", 4.5, marks);
  const rightX = board.rightAngle(state.A, state.C, state.A, 10, "right-mark", marks);
  const rightY = board.rightAngle(state.A, state.C, state.A, 10, "right-mark", marks);

  /* LineID(2,4,4) marks CD, CE and CF; LineID(3,4,4) marks KL and LB. */
  const legTicks = [];
  for (const pair of [[state.C, state.D], [state.C, state.E], [state.C, state.A]]) {
    legTicks.push([
      board.segment(pair[0], pair[1], "tick-leg", marks),
      board.segment(pair[0], pair[1], "tick-leg", marks),
    ]);
  }
  const statementTicks = [];
  for (let i = 0; i < 2; i++) {
    const row = [];
    for (let j = 0; j < 3; j++) row.push(board.segment(state.A, state.B, "tick-statement", marks));
    statementTicks.push(row);
  }
  const labels = [
    board.label(state.A, "A", "glabel", -18, -8, marks),
    board.label(state.B, "B", "glabel", 8, -8, marks),
    board.label(state.C, "C", "glabel", -18, 22, marks),
    board.label(state.D, "D", "glabel", -18, 22, marks),
    board.label(state.E, "E", "glabel", 8, -8, marks),
    board.label(state.A, "K", "glabel good-label", -18, -8, marks),
    board.label(state.A, "L", "glabel good-label", 8, -8, marks),
    board.label(state.A, "F", "glabel hint-label", -18, 22, marks),
  ];
  const turnShape = board.polygon([state.C, state.C, state.C], "rotating", rotatingLayer);

  /** Ends of a short tick across pq, shifted `offset` units along pq. */
  function tickEnds(p, q, offset, half) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const mx = (p.x + q.x) / 2 + ux * offset;
    const my = (p.y + q.y) / 2 + uy * offset;
    return [
      { x: mx - uy * half, y: my + ux * half },
      { x: mx + uy * half, y: my - ux * half },
    ];
  }
  function setTicks(row, p, q, offsets) {
    for (let i = 0; i < row.length; i++) {
      const e = tickEnds(p, q, offsets[i], 6);
      row[i].set(e[0], e[1]);
    }
  }

  /**
   * Shows a line under the picture. "done" means the whole proof has been
   * revealed; there is no win or loss in this illustration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    /* The applet's panel enables Animate only while "hint" is checked. */
    animateBtn.disabled = !showHint;
    const m = Core.measurements(state);
    const { A, B, C, D, E, F, K, L, X, Y } = m;

    sides[0].set(A, B);
    sides[1].set(B, C);
    sides[2].set(C, A);
    cDot.set(C);

    hintSides[0].set(C, F);
    hintSides[1].set(F, B);
    for (const s of hintSides) s.show(showHint && !m.noDraw);

    if (!m.noDraw) {
      perps[0].set(D, K);
      perps[1].set(C, L);
      perps[2].set(A, E);
    }
    for (const s of perps) s.show(!m.noDraw);

    kDot.show(!m.noDraw);
    lDot.show(!m.noDraw);
    fDot.show(showHint && !m.noDraw);
    if (!m.noDraw) {
      kDot.set(K);
      lDot.set(L);
      fDot.set(F);
      rightX.set(X, D, A, 10);
      rightY.set(Y, C, A, 10);
      setTicks(legTicks[0], C, D, [-4, 4]);
      setTicks(legTicks[1], C, E, [-4, 4]);
      setTicks(legTicks[2], C, F, [-4, 4]);
      setTicks(statementTicks[0], K, L, [-6, 0, 6]);
      setTicks(statementTicks[1], L, B, [-6, 0, 6]);
    }
    rightX.show(showHint && !m.noDraw);
    rightY.show(showHint && !m.noDraw);
    for (const row of legTicks) for (const t of row) t.show(showHint && !m.noDraw);
    for (const row of statementTicks) for (const t of row) t.show(showStatement && !m.noDraw);

    const places = [A, B, C, D, E, K, L, F];
    for (let i = 0; i < labels.length; i++) {
      const at = places[i];
      const visible = Boolean(at) && showNames && (i < 5 || (!m.noDraw && (i < 7 || showHint)));
      labels[i].show(visible);
      if (at) labels[i].set(at);
    }

    turnShape.show(Boolean(anim));
    if (anim) turnShape.set(Core.rotate(anim.vertices, anim.angle, anim.step, Core.MSTEP));

    for (const h of [hA, hB, hD, hE]) h.set(state[h.name]);

    if (m.noDraw) {
      say("Keep D between A and C, and E between C and B, to draw the construction.", null);
    } else if (anim && anim.done) {
      say("A quarter turn about C takes triangle ACE onto CFB.", "done");
    } else if (anim) {
      say("Turning triangle ACE a quarter turn about C ...", null);
    } else if (showHint && showStatement) {
      say(`CD = CE = ${fmt(m.CD)} and KL = BL = ${fmt(m.KL)}: the quarter turn makes BF parallel to both perpendiculars.`, "done");
    } else if (showStatement) {
      say(`The marked pieces match: KL = BL = ${fmt(m.KL)}.`, null);
    } else if (showHint) {
      say(`CD = CE = ${fmt(m.CD)}; the quarter turn sends E to F, so BF is perpendicular to AE.`, null);
    } else {
      say(`CD = CE = ${fmt(m.CD)}. Drag a point, or open Hint and Statement to see why KL = BL.`, null);
    }
    if (window.Track) window.Track.state(state);
  }

  function resetAnim() {
    anim = null;
  }

  /* The handles hold the applet's Fix(1)/Fix(2) coordinates. The extra margin
   * keeps F and the labels inside the drawing while it is being dragged. */
  const Cc = state.C;
  const hA = board.handle("A", state.A, {
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => ({ x: Cc.x, y: clamp(p.y, Cc.y - 180, Cc.y - 20) }),
    label: "Point A. Drag up or down, or focus and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => { resetAnim(); state = Core.move(state, "A", p); render(); },
  });
  const hB = board.handle("B", state.B, {
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => ({ x: clamp(p.x, Cc.x + 20, Cc.x + 180), y: Cc.y }),
    label: "Point B. Drag left or right, or focus and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => { resetAnim(); state = Core.move(state, "B", p); render(); },
  });
  const hD = board.handle("D", state.D, {
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => ({ x: Cc.x, y: clamp(p.y, Math.max(Cc.y - 150, state.A.y + 6), Cc.y - 6) }),
    label: "Point D on leg AC. Drag up or down, or focus and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => { resetAnim(); state = Core.move(state, "D", p); render(); },
  });
  const hE = board.handle("E", state.E, {
    r: 9, step: 3, shift: 12, layer: handlesLayer,
    clamp: (p) => ({ x: clamp(p.x, Cc.x + 6, Math.min(Cc.x + 150, state.B.x - 6)), y: Cc.y }),
    label: "Point E on leg BC. Drag left or right, or focus and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => { resetAnim(); state = Core.move(state, "E", p); render(); },
  });

  /* OrthoBisectorCanvas.Animate: 50 frames, 20 ms apart, alternating turns. */
  let forth = true;
  let timer = null;
  function animate() {
    if (!showHint || (anim && !anim.done)) return;
    const m = Core.measurements(state);
    if (m.noDraw) return;
    const vertices = forth ? [m.C, m.E, m.A] : [m.C, m.F, m.B];
    const angle = forth ? Core.QUARTER : -Core.QUARTER;
    forth = !forth;
    if (timer) { window.clearInterval(timer); timer = null; }
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    anim = { vertices, angle, step: reduce ? Core.MSTEP : 0, done: reduce };
    if (reduce) { render(); return; }
    timer = window.setInterval(() => {
      if (!anim || anim.done) { window.clearInterval(timer); return; }
      anim.step++;
      if (anim.step >= Core.MSTEP) { anim.done = true; window.clearInterval(timer); }
      render();
    }, 20);
  }

  function newDiagram() {
    resetAnim();
    if (timer) { window.clearInterval(timer); timer = null; }
    state = Core.start();
    render();
    hA.node.focus();
  }
  /* The button's own aria-pressed is the single source of truth for toggles. */
  function setCurrent(btn) { return btn.getAttribute("aria-pressed") === "true"; }
  function flip(btn) {
    btn.setAttribute("aria-pressed", String(!setCurrent(btn)));
    showNames = setCurrent(namesBtn);
    showHint = setCurrent(hintBtn);
    showStatement = setCurrent(statementBtn);
    render();
  }

  newBtn.addEventListener("click", newDiagram);
  namesBtn.addEventListener("click", () => flip(namesBtn));
  hintBtn.addEventListener("click", () => flip(hintBtn));
  statementBtn.addEventListener("click", () => flip(statementBtn));
  animateBtn.addEventListener("click", animate);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") { e.preventDefault(); newDiagram(); }
    else if (k === "n") { e.preventDefault(); flip(namesBtn); }
    else if (k === "h") { e.preventDefault(); flip(hintBtn); }
    else if (k === "s") { e.preventDefault(); flip(statementBtn); }
    else if (k === "a") { e.preventDefault(); if (showHint) animate(); }
  });

  board.onTheme(render);
  render();
})();
