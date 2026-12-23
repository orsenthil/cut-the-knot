"use strict";

/*
 * The page for Weitzenbock: drawing and input only; the mathematics is in
 * weitzenbock-core.js. An SVG holds triangle ABC with an outward equilateral
 * triangle on each side, the Fermat point F, and dashed lines either from
 * the corners to F or from the corners to the opposite equilateral vertices
 * (the Fermat concurrence lines). A, B and C are draggable and focusable.
 */

(function () {
  const Core = WeitzenbockCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const fermatBtn = document.getElementById("fermatBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "—");

  let state = Core.start();
  let showNames = false;
  let showConcurrence = false;
  let checked = false;

  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  /* The objects are made once and only their geometry changes on a redraw. */
  const equis = [
    board.polygon([state.B, state.C, state.B], "equi equi-a", shapes),
    board.polygon([state.C, state.A, state.B], "equi equi-b", shapes),
    board.polygon([state.A, state.B, state.C], "equi equi-c", shapes),
  ];
  const sides = [
    board.segment(state.A, state.B, "tri-side", shapes),
    board.segment(state.B, state.C, "tri-side", shapes),
    board.segment(state.C, state.A, "tri-side", shapes),
  ];
  const toFermat = [
    board.segment(state.A, state.A, "to-fermat", marks),
    board.segment(state.B, state.B, "to-fermat", marks),
    board.segment(state.C, state.C, "to-fermat", marks),
  ];
  const toNapoleon = [
    board.segment(state.A, state.A, "to-napoleon", marks),
    board.segment(state.B, state.B, "to-napoleon", marks),
    board.segment(state.C, state.C, "to-napoleon", marks),
  ];
  const apexDots = [
    board.point(state.A, "apex-dot", 3.5, marks),
    board.point(state.A, "apex-dot", 3.5, marks),
    board.point(state.A, "apex-dot", 3.5, marks),
  ];
  const fermatDot = board.point(state.A, "fermat-dot", 5, marks);
  const fermatLabel = board.label(state.A, "F", "glabel fermat-label", 10, 20, marks);
  const labels = [
    board.label(state.A, "A", "glabel", -20, 24, marks),
    board.label(state.B, "B", "glabel", -20, 24, marks),
    board.label(state.C, "C", "glabel", 10, -12, marks),
  ];
  const apexLabels = [
    board.label(state.A, "A′", "glabel apex-label", 10, -10, marks),
    board.label(state.A, "B′", "glabel apex-label", 10, -10, marks),
    board.label(state.A, "C′", "glabel apex-label", -26, -8, marks),
  ];

  /**
   * Shows the status line. `kind` is "done" when the claims have been
   * checked for this triangle, or nothing while exploring; the shared
   * record reads the class.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const A = state.A, B = state.B, Cc = state.C;
    const n = m.napoleon;

    equis[0].set([B, Cc, n.Ap]);
    equis[1].set([Cc, A, n.Bp]);
    equis[2].set([A, B, n.Cp]);
    sides[0].set(A, B);
    sides[1].set(B, Cc);
    sides[2].set(Cc, A);

    const apexes = [n.Ap, n.Bp, n.Cp];
    const corners = [A, B, Cc];
    for (let i = 0; i < 3; i++) {
      apexDots[i].set(apexes[i]);
      apexLabels[i].set(apexes[i]);
      apexLabels[i].show(showNames && !m.moreThan120);
      toFermat[i].set(corners[i], m.fermat || corners[i]);
      toNapoleon[i].set(corners[i], apexes[i]);
      const showLines = Boolean(m.fermat) && !m.moreThan120;
      toFermat[i].show(showLines && !showConcurrence);
      toNapoleon[i].show(showLines && showConcurrence);
    }
    for (let i = 0; i < 3; i++) {
      labels[i].set(corners[i]);
      labels[i].show(showNames);
    }
    fermatDot.show(Boolean(m.fermat));
    fermatLabel.show(Boolean(m.fermat) && showNames);
    if (m.fermat) {
      fermatDot.set(m.fermat);
      fermatLabel.set(m.fermat);
    }

    if (m.degenerate) {
      say("Move the corners apart to make a triangle.", null);
    } else {
      const { a, b, c } = m.sides;
      const numbers =
        `a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)}; ` +
        `a²+b²+c² = ${fmt(m.sumSquares)}, 4√3S = ${fmt(m.weitzenbockRight)}.`;
      let tail;
      if (m.moreThan120) {
        tail = `The angle at ${m.obtuseVertex} is over 120°, so F is that corner.`;
      } else {
        tail = "The lines from the corners meet at F.";
      }
      if (checked) {
        say(`The claims hold for this triangle. ${numbers} ${tail}`, "done");
      } else {
        say(`${numbers} ${tail} Drag a corner, or press Check the claims.`, null);
      }
    }
    if (window.Track) window.Track.state(state);
  }

  function moveVertex(name, p) {
    state = Core.withPoint(state, name, inside(p));
    checked = false;
    render();
  }

  const clampVertex = (p) => inside(p);
  const handleOpts = (name) => ({
    r: 9, step: 3, shift: 12, layer: handlesLayer, clamp: clampVertex,
    label: `Corner ${name}. Drag, or focus and use the arrow keys to move it.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => moveVertex(name, p),
  });
  const hA = board.handle("A", state.A, handleOpts("A"));
  const hB = board.handle("B", state.B, handleOpts("B"));
  const hC = board.handle("C", state.C, handleOpts("C"));

  function syncToggles() {
    namesBtn.setAttribute("aria-pressed", String(showNames));
    fermatBtn.setAttribute("aria-pressed", String(showConcurrence));
  }

  function newGame() {
    state = Core.start();
    checked = false;
    showNames = false;
    showConcurrence = false;
    syncToggles();
    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    render();
    hA.node.focus();
  }

  function checkClaims() {
    const all = Core.claims(state);
    const pass = Object.values(all).every(Boolean);
    checked = pass;
    render();
    if (!pass) say("Move the corners apart to make a triangle, then check again.", null);
  }

  newBtn.addEventListener("click", newGame);
  namesBtn.addEventListener("click", () => {
    showNames = !showNames;
    syncToggles();
    render();
  });
  fermatBtn.addEventListener("click", () => {
    showConcurrence = !showConcurrence;
    syncToggles();
    render();
  });
  checkBtn.addEventListener("click", checkClaims);
  document.addEventListener("keydown", (e) => {
    if (e.key === "r" || e.key === "R") newGame();
    if (e.key === "c" || e.key === "C") checkClaims();
  });

  board.onTheme(render);
  syncToggles();
  render();
})();
