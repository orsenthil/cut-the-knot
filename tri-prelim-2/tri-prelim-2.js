"use strict";

/*
 * The page for TriPrelim2: drawing and input only; the mathematics is in
 * tri-prelim-2-core.js. An SVG holds a triangle with three draggable corners,
 * a point P gliding on AC, and a cevian point M that starts at the centroid
 * and appears only while "Show cevians" is on. Eight segments, each parallel
 * to AB or to a median, join the constructed points in a ring; the last one
 * drawn, r3-s2, always comes out parallel to AB.
 */

(function () {
  const Core = TriPrelim2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const ceviansBtn = document.getElementById("ceviansBtn");
  const newBtn = document.getElementById("newBtn");
  const view = board.viewBox;

  let state = Core.start({ width: view.width, height: view.height });

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });

  /** The weights of A that keep P inside the board (P = u A + (1-u) C). */
  function weightRange() {
    const a = state.A, c = state.C;
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) return start >= min && start <= max;
      let t0 = (min - start) / delta, t1 = (max - start) / delta;
      if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
      lo = Math.max(lo, t0);
      hi = Math.min(hi, t1);
      return true;
    };
    if (!slab(c.x, a.x - c.x, view.x + 8, view.x + view.width - 8)) return [0, 1];
    if (!slab(c.y, a.y - c.y, view.y + 8, view.y + view.height - 8)) return [0, 1];
    if (!(hi > lo)) return [0, 1];
    return [Math.max(lo, -1), Math.min(hi, 2)];
  }

  /* ------------------------------------------------------------- the objects */

  const triangleLayer = board.layer("triangle");
  const parallelLayer = board.layer("parallels");
  const cevianLayer = board.layer("cevians");
  const labelLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const tri = [
    board.segment(state.A, state.B, "tri-side", triangleLayer),
    board.segment(state.B, state.C, "tri-side", triangleLayer),
    board.segment(state.C, state.A, "tri-side", triangleLayer),
  ];

  /* The eight drawn pieces of the ring, in the applet's three colours. */
  const accentSegs = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "line accent", parallelLayer));
  const inkSegs = [0, 1].map(() => board.segment(state.A, state.B, "line ink", parallelLayer));
  const mutedSegs = [0, 1].map(() => board.segment(state.A, state.B, "line muted", parallelLayer));
  const closingSeg = board.segment(state.A, state.B, "line closing", parallelLayer);

  /* DrawCevians: six side segments, three cevians, three spokes. */
  const sideSegs = [0, 1, 2, 3, 4, 5].map(() => board.segment(state.A, state.B, "cevian side", cevianLayer));
  const cevianSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian ray", cevianLayer));
  const spokeSegs = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian spoke", cevianLayer));

  const labels = {
    A: board.label(state.A, "A", "glabel", -22, 26, labelLayer),
    B: board.label(state.B, "B", "glabel", -22, -12, labelLayer),
    C: board.label(state.C, "C", "glabel", 12, 2, labelLayer),
    P: board.label(state.A, "P", "glabel p-label", 10, -8, labelLayer),
    M: board.label(state.M, "M", "glabel m-label", 10, 20, labelLayer),
  };

  function setPair(seg, pair) {
    if (pair && pair[0] && pair[1]) {
      seg.set(pair[0], pair[1]);
      seg.show(true);
    } else {
      seg.show(false);
    }
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);

    tri[0].set(state.A, state.B);
    tri[1].set(state.B, state.C);
    tri[2].set(state.C, state.A);

    m.segments.accent.forEach((pair, i) => setPair(accentSegs[i], pair));
    m.segments.ink.forEach((pair, i) => setPair(inkSegs[i], pair));
    m.segments.muted.forEach((pair, i) => setPair(mutedSegs[i], pair));
    setPair(closingSeg, m.closing);

    const cev = m.cevians;
    sideSegs.forEach((seg, i) => setPair(seg, cev && cev.sides[i]));
    cevianSegs.forEach((seg, i) => setPair(seg, cev && cev.cevians[i]));
    spokeSegs.forEach((seg, i) => setPair(seg, cev && cev.spokes[i]));

    labels.A.set(state.A);
    labels.B.set(state.B);
    labels.C.set(state.C);
    labels.P.set(Core.pointP(state));
    labels.M.set(state.M);
    labels.M.show(state.showCevians);

    hA.set(state.A);
    hB.set(state.B);
    hC.set(state.C);
    hP.set(Core.pointP(state));
    hM.set(state.M);
    hM.show(state.showCevians);

    if (!m.closing) {
      say("Move the points apart: two of the drawn lines are parallel.");
    } else if (state.showCevians) {
      say(m.atCentroid
        ? "M sits at the centroid, so the three cevians are the medians and meet at M. Drag M anywhere: they still meet there."
        : "The three cevians still meet at M, wherever you drag it.");
    } else {
      say(`Last side and AB: ${m.angleToBase.toFixed(2)}°. Drag P along AC, or a corner.`);
    }

    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C,
        P: Core.pointP(state), u: state.u, M: state.M,
        showCevians: state.showCevians,
      });
    }
  }

  /* ------------------------------------------------------------- the handles */

  function moveVertex(name, p) {
    state = Core.withVertex(state, name, inside(p));
    render();
  }

  const hA = board.handle("A", state.A, {
    r: 13, step: 4, shift: 16, layer: handlesLayer,
    label: "Corner A. Drag it, or use the arrow keys.",
    clamp: inside,
    onMove: (p) => moveVertex("A", p),
  });
  const hB = board.handle("B", state.B, {
    r: 13, step: 4, shift: 16, layer: handlesLayer,
    label: "Corner B. Drag it, or use the arrow keys.",
    clamp: inside,
    onMove: (p) => moveVertex("B", p),
  });
  const hC = board.handle("C", state.C, {
    r: 13, step: 4, shift: 16, layer: handlesLayer,
    label: "Corner C. Drag it, or use the arrow keys.",
    clamp: inside,
    onMove: (p) => moveVertex("C", p),
  });

  const clampP = (p) => {
    const [lo, hi] = weightRange();
    const u = Geom.clamp(Core.withP(state, p).u, lo, hi);
    return Geom.lerp(state.C, state.A, u);
  };
  const hP = board.handle("P", Core.pointP(state), {
    r: 12, step: 4, shift: 16, cls: "geom-handle p-handle", layer: handlesLayer,
    label: "Point P on side AC",
    describe: (p) => `Now at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: clampP,
    onMove: (p) => { state = Core.withP(state, p); render(); },
  });

  const hM = board.handle("M", state.M, {
    r: 12, step: 4, shift: 16, cls: "geom-handle m-handle", layer: handlesLayer,
    label: "Cevian point M",
    describe: (p) => `Now at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    clamp: inside,
    onMove: (p) => { state = Core.withM(state, p); render(); },
  });

  /* ------------------------------------------------------------- the buttons */

  function showCeviansButton() {
    ceviansBtn.setAttribute("aria-pressed", String(state.showCevians));
    ceviansBtn.textContent = state.showCevians ? "Hide cevians" : "Show cevians";
  }

  ceviansBtn.addEventListener("click", () => {
    state = Core.toggleCevians(state);
    showCeviansButton();
    render();
    if (state.showCevians) hM.node.focus();
  });

  function newPicture() {
    state = Core.start({ width: view.width, height: view.height });
    showCeviansButton();
    render();
    hA.node.focus();
  }
  newBtn.addEventListener("click", newPicture);

  document.addEventListener("keydown", (e) => {
    if ((e.key === "r" || e.key === "R") && e.target === document.body) newPicture();
  });

  showCeviansButton();
  render();
})();
