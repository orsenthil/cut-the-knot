"use strict";

/*
 * The page for Ellipse Descrates: drawing and input only; the geometry is in
 * ellipse-descrates-core.js. An SVG holds the ellipse between its two
 * auxiliary circles, the points A and B read off those circles, their
 * midpoint M, and — when conjugate diameters are switched on — the quarter
 * turn that produces Q. Everything is created once and only moved on a
 * redraw, so a handle keeps keyboard focus while the construction follows it.
 */

(function () {
  const Core = EllipseDescratesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const checkBtn = document.getElementById("checkBtn");
  const namesBtn = document.getElementById("namesBtn");
  const conjBtn = document.getElementById("conjBtn");
  const view = board.viewBox;

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  const finite = (p) => Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y);

  let state = Core.start({ width: view.width, height: view.height });

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const radiiLayer = board.layer("radii");
  const diametersLayer = board.layer("diameters");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const ellipseNode = board.el("ellipse", {}, "ellipse", guides);
  const ellipse = {
    node: ellipseNode,
    set: function (e) {
      ellipseNode.setAttribute("cx", e.center.x);
      ellipseNode.setAttribute("cy", e.center.y);
      ellipseNode.setAttribute("rx", Math.abs(e.A));
      ellipseNode.setAttribute("ry", Math.abs(e.B));
      return ellipse;
    },
    show: function (on) {
      ellipseNode.style.display = on ? "" : "none";
      return ellipse;
    },
  };
  const rectGuide = board.polygon(state.V, "rect-guide", guides);

  const initial = Core.compute(state);
  const bigCircle = board.circle(initial.bigCircle.center,
    Math.abs(initial.bigCircle.radius), "aux-circle major", guides);
  const smallCircle = board.circle(initial.smallCircle.center,
    Math.abs(initial.smallCircle.radius), "aux-circle minor", guides);

  const radiusSpanSeg = board.segment(initial.radiusSpan[0], initial.radiusSpan[1], "radius-span", radiiLayer);
  const pToPb = board.segment(initial.P, initial.Pb, "construction", radiiLayer);
  const pToPs = board.segment(initial.P, initial.Ps, "construction", radiiLayer);
  const pToM = board.segment(initial.P, initial.M, "construction", radiiLayer);

  const conjugateSpanSeg = board.segment(initial.conjugateSpan[0], initial.conjugateSpan[1],
    "conjugate-span", diametersLayer);
  const qToQb = board.segment(initial.Q, initial.Qb, "construction conjugate-part", diametersLayer);
  const qToQs = board.segment(initial.Q, initial.Qs, "construction conjugate-part", diametersLayer);
  const ppLine = board.segment(initial.P, initial.Pp, "diameter", diametersLayer);
  const qqLine = board.segment(initial.Q, initial.Qp, "diameter", diametersLayer);

  const dotPb = board.point(initial.Pb, "aux-dot", 4, marks);
  const dotPs = board.point(initial.Ps, "aux-dot", 4, marks);
  const dotO = board.point(initial.ellipse.center, "center-dot", 4, marks);
  const dotM = board.point(initial.M, "m-dot", 5, marks);
  const dotQb = board.point(initial.Qb, "aux-dot conjugate-dot", 4, marks);
  const dotQs = board.point(initial.Qs, "aux-dot conjugate-dot", 4, marks);
  const dotQ = board.point(initial.Q, "q-dot", 5, marks);
  const dotPp = board.point(initial.Pp, "aux-dot conjugate-dot", 4, marks);
  const dotQp = board.point(initial.Qp, "aux-dot conjugate-dot", 4, marks);

  const nameList = [
    ["P", initial.P], ["O", initial.ellipse.center], ["A", initial.Pb],
    ["B", initial.Ps], ["M", initial.M], ["P'", initial.Pp],
    ["Q'", initial.Qp], ["Q", initial.Q], ["A'", initial.Qb], ["B'", initial.Qs],
  ];
  const labelOffsets = { P: [10, 20], A: [-16, -8], M: [8, -14] };
  const labels = nameList.map(([text, p]) => {
    const [dx, dy] = labelOffsets[text] || [8, -8];
    return board.label(p, text, "point-label", dx, dy, labelsLayer);
  });

  /**
   * #status is how the player's record sees an explored illustration. There is
   * no win or loss here: "done" means the player has checked the claims.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setSegment(node, a, b) {
    const ok = finite(a) && finite(b);
    node.show(ok);
    if (ok) node.set(a, b);
    return ok;
  }

  function setSpan(node, span) {
    if (!span) { node.show(false); return false; }
    return setSegment(node, span[0], span[1]);
  }

  function setDot(node, p) {
    const ok = finite(p);
    node.show(ok);
    if (ok) node.set(p);
    return ok;
  }

  function render() {
    const g = Core.compute(state);
    const c = Core.claims(state);

    ellipse.set(g.ellipse).show(true);
    rectGuide.set(state.V).show(true);
    bigCircle.set(g.bigCircle.center, Math.abs(g.bigCircle.radius)).show(true);
    smallCircle.set(g.smallCircle.center, Math.abs(g.smallCircle.radius)).show(true);

    setSpan(radiusSpanSeg, g.radiusSpan);
    setSegment(pToPb, g.P, g.Pb);
    setSegment(pToPs, g.P, g.Ps);
    setSegment(pToM, g.P, g.M);

    const showConj = state.conjugate && finite(g.Q);
    setSpan(conjugateSpanSeg, showConj ? g.conjugateSpan : null);
    setSegment(qToQb, showConj ? g.Q : null, showConj ? g.Qb : null);
    setSegment(qToQs, showConj ? g.Q : null, showConj ? g.Qs : null);
    setSegment(ppLine, showConj ? g.P : null, showConj ? g.Pp : null);
    setSegment(qqLine, showConj ? g.Q : null, showConj ? g.Qp : null);

    setDot(dotPb, g.Pb);
    setDot(dotPs, g.Ps);
    dotO.set(g.ellipse.center).show(true);
    setDot(dotM, g.M);
    setDot(dotQb, showConj ? g.Qb : null);
    setDot(dotQs, showConj ? g.Qs : null);
    setDot(dotQ, showConj ? g.Q : null);
    setDot(dotPp, showConj ? g.Pp : null);
    setDot(dotQp, showConj ? g.Qp : null);

    const spots = [g.P, g.ellipse.center, g.Pb, g.Ps, g.M,
      g.Pp, g.Qp, g.Q, g.Qb, g.Qs];
    labels.forEach((label, i) => {
      const ok = state.names && finite(spots[i]) && (i < 5 || showConj);
      label.show(ok);
      if (ok) label.set(spots[i]);
    });

    handles.V.forEach((h, i) => h.set(state.V[i]));
    handles.P.set(state.P);

    say(Core.describe(state),
      state.explored && Core.allClaims(c) ? "done" : null);
    if (window.Track) window.Track.state(Core.position(state));
  }

  /* V0..V3 reshape the ellipse (P rides along it); P slides along the ellipse. */
  const handles = { V: [], P: null };
  [0, 1, 2, 3].forEach((i) => {
    const name = "V" + i;
    handles.V.push(board.handle(name, state.V[i], {
      r: 7, step: 3, shift: 9, cls: "geom-handle rect-handle", layer: handlesLayer,
      clamp: (p) => Core.clampCorner(inside(p), state),
      label: `Ellipse corner ${i + 1}. Drag, or focus and use the arrow keys, to resize the ellipse.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => {
        state = Core.move(state, who, inside(p));
        render();
      },
    }));
  });
  handles.P = board.handle("P", state.P, {
    r: 8, step: 3, shift: 9, layer: handlesLayer,
    clamp: (p) => inside(p),
    label: "Point P on the ellipse. Drag along the oval, or focus and use the arrow keys.",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, who) => {
      state = Core.move(state, who, inside(p));
      render();
    },
  });

  function syncToggles() {
    namesBtn.setAttribute("aria-pressed", String(state.names));
    namesBtn.textContent = state.names ? "Hide names" : "Show names";
    conjBtn.setAttribute("aria-pressed", String(state.conjugate));
    conjBtn.textContent = state.conjugate ? "Hide conjugate diameters" : "Show conjugate diameters";
  }

  function reset() {
    state = Core.start({
      width: view.width, height: view.height,
      names: state.names, conjugate: state.conjugate,
    });
    syncToggles();
    render();
    handles.P.node.focus();
  }

  function check() {
    const c = Core.claims(state);
    if (Core.allClaims(c)) {
      state = { ...state, explored: true };
      render();
      say("M is the midpoint of AB, OM = (a+b)/2 and MP = |a-b|/2 here too.", "done");
    } else {
      say("Move P back onto the oval and try Check the claims again.", null);
    }
  }

  function toggleNames() {
    state = { ...state, names: !state.names };
    syncToggles();
    render();
  }

  function toggleConjugate() {
    state = { ...state, conjugate: !state.conjugate };
    syncToggles();
    render();
  }

  resetBtn.addEventListener("click", reset);
  checkBtn.addEventListener("click", check);
  namesBtn.addEventListener("click", toggleNames);
  conjBtn.addEventListener("click", toggleConjugate);
  document.addEventListener("keydown", (e) => {
    const t = e.target;
    if (t instanceof HTMLButtonElement || t instanceof HTMLInputElement ||
        t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "c" || e.key === "C") check();
    if (e.key === "n" || e.key === "N") toggleNames();
    if (e.key === "d" || e.key === "D") toggleConjugate();
  });

  board.onTheme(render);
  syncToggles();
  render();
})();
