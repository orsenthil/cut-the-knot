"use strict";

/*
 * The page for Symmedian and Antiparallel: drawing and input only; the
 * geometry is in sym-antiparallel-core.js. The SVG is the applet's 400 x 300
 * canvas with a margin. Four handles drag: the corners A, B, C and the point T,
 * which slides along the symmedian CS. The segment UV is always drawn through
 * T parallel to the tangent at C, and T is always its middle. The box "names"
 * letters the points, as the applet's "Show names" check box did.
 */

(function () {
  const Core = SymAntiparallelCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const namesBox = document.getElementById("namesBox");

  let state = Core.start();

  /** An illustration has no win or loss; "done" tells the record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const layers = {};
  for (const name of ["shade", "lines", "marks", "dots", "names", "handles"]) layers[name] = board.layer(name);

  const z = { x: 0, y: 0 };
  const times = (n, make) => Array.from({ length: n }, (_, i) => make(i));
  const shadeA = board.polygon([z, z, z], "shade shade-a", layers.shade);
  const shadeB = board.polygon([z, z, z], "shade shade-b", layers.shade);
  const sides = times(3, () => board.segment(z, z, "tri-side", layers.lines));
  const median = board.segment(z, z, "median", layers.lines);
  const symmedian = board.segment(z, z, "symmedian", layers.lines);
  const anti = board.segment(z, z, "anti", layers.lines);
  const toU = board.segment(z, z, "helper", layers.lines);
  const toV = board.segment(z, z, "helper", layers.lines);
  const ticks = times(2, () => board.segment(z, z, "tick", layers.marks));
  // angle marks: at A and V (two arcs, equal), at B and U (one arc, equal)
  const arcs = [
    { at: "A", p: "B", q: "C", n: 2 }, { at: "V", p: "U", q: "C", n: 2 },
    { at: "B", p: "A", q: "C", n: 1 }, { at: "U", p: "V", q: "C", n: 1 },
  ].map((a) => ({ ...a, shapes: times(a.n, () => board.angleArc(z, z, z, 20, "angle-arc", layers.marks)) }));

  const dots = {};
  for (const k of ["S", "M", "U", "V"]) dots[k] = board.point(z, "dot dot-" + k, 4.5, layers.dots);

  const view = board.viewBox;
  const letters = ["A", "B", "C", "T", "S", "M", "U", "V"].map((key) => ({
    key, label: board.label(z, key, "glabel", 0, 0, layers.names),
  }));

  const handles = {};
  const clampCorner = (q) => ({
    x: Geom.clamp(q.x, Core.EDGE, Core.WIDTH - Core.EDGE),
    y: Geom.clamp(q.y, Core.EDGE, Core.HEIGHT - Core.EDGE),
  });
  for (const n of Core.CORNERS) {
    handles[n] = board.handle(n, state[n], {
      layer: layers.handles, r: 15, step: 3, shift: 15,
      label: `Corner ${n} of the triangle. Drag it, or use the arrow keys`,
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
      clamp: clampCorner,
      onMove: (p) => { state = Core.withPoint(state, n, p); render(); },
    });
  }
  handles.T = board.handle("T", Core.compute(state).T, {
    layer: layers.handles, r: 15, step: 3, shift: 15, cls: "geom-handle geom-handle-t",
    label: "Point T on the symmedian. Drag it along the line, or use the arrow keys",
    describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down.`,
    clamp: (q) => Core.projectOnSymmedian(state, q).point,
    onMove: (p) => { state = Core.withT(state, p); render(); },
  });

  function placeLetters(pts) {
    const g = { x: (pts.A.x + pts.B.x + pts.C.x) / 3, y: (pts.A.y + pts.B.y + pts.C.y) / 3 };
    for (const { key, label } of letters) {
      const p = pts[key];
      if (!p) { label.show(false); continue; }
      const gap = key === "T" ? 22 : 24;
      let a = Math.atan2(p.y - g.y, p.x - g.x);
      if (key === "T" || key === "S" || key === "M") a = key === "T" ? a - 1.3 : Math.PI / 2;
      const q = Geom.pointOnCircle(p, gap, a);
      q.x = Geom.clamp(q.x, view.x + 10, view.x + view.width - 10);
      q.y = Geom.clamp(q.y, view.y + 12, view.y + view.height - 12);
      label.show(true);
      label.set(q);
    }
  }

  const fmt = (v) => (Math.round(v * 10) / 10).toFixed(1);

  function describe(m) {
    if (m.degenerate) return "The three corners are in one line, or as good as, so there is no circle and no symmedian. Pull one corner away.";
    const ut = Core.sq(m.U, m.T), tv = Core.sq(m.T, m.V);
    return `UV is parallel to the tangent at C, so it is antiparallel to AB. T is its middle: UT = ${fmt(Math.sqrt(ut))} and TV = ${fmt(Math.sqrt(tv))}. Slide T, or move the corners: they stay equal.`;
  }

  function render() {
    const s = state;
    const m = Core.compute(s);
    const { A, B, C } = s;

    [[A, B], [B, C], [C, A]].forEach((e, i) => sides[i].set(e[0], e[1]));
    median.set(C, m.M);
    symmedian.set(C, m.S);
    dots.S.set(m.S);
    dots.M.set(m.M);
    handles.T.set(m.T);
    for (const n of Core.CORNERS) handles[n].set(s[n]);

    const live = !m.degenerate;
    for (const l of [anti, toU, toV, ...ticks, dots.U, dots.V, shadeA, shadeB]) l.show(live);
    for (const a of arcs) for (const sh of a.shapes) sh.show(live);
    if (live) {
      anti.set(m.U, m.V);
      toU.set(C, m.U);
      toV.set(C, m.V);
      dots.U.set(m.U);
      dots.V.set(m.V);
      // one tick on each half of UV
      ticks.forEach((tk, i) => {
        const [p, q] = i === 0 ? [m.U, m.T] : [m.T, m.V];
        const mid = Core.midpoint(p, q), d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        const nx = (-(q.y - p.y) / d) * 8, ny = ((q.x - p.x) / d) * 8;
        tk.set({ x: mid.x - nx, y: mid.y - ny }, { x: mid.x + nx, y: mid.y + ny });
        tk.show(d > 20);
      });
      // the two equal angles at C: between CA and the symmedian, and between CB and the median
      if (m.sOnA) { shadeA.set([C, A, m.S]); shadeB.set([C, B, m.M]); }
      else { shadeA.set([C, A, m.M]); shadeB.set([C, B, m.S]); }
      const pts = { A, B, C, U: m.U, V: m.V };
      for (const a of arcs) {
        const room = Math.min(Core.sq(pts[a.at], pts[a.p]), Core.sq(pts[a.at], pts[a.q]));
        const base = Math.min(24, Math.sqrt(room) * 0.4);
        a.shapes.forEach((sh, k) => {
          sh.show(base > 8);
          sh.set(pts[a.at], pts[a.p], pts[a.q], base + 5 * k);
        });
      }
    }

    layers.names.style.display = s.names ? "" : "none";
    placeLetters({ A, B, C, T: m.T, S: m.S, M: m.M, U: live ? m.U : null, V: live ? m.V : null });
    namesBox.checked = s.names;

    say(describe(m), s.explored && live ? "done" : null);

    // The position, in the applet's canvas units, for the record and the tutor.
    if (window.Track) {
      window.Track.state({
        A, B, C, t: s.t, names: s.names, moves: s.moves, explored: s.explored,
        S: m.S, M: m.M, T: m.T, U: live ? m.U : null, V: live ? m.V : null,
        UT: live ? Math.sqrt(Core.sq(m.U, m.T)) : null, TV: live ? Math.sqrt(Core.sq(m.T, m.V)) : null,
      });
    }
  }

  namesBox.addEventListener("change", () => { state = Core.withNames(state, namesBox.checked); render(); });
  resetBtn.addEventListener("click", () => {
    state = { ...Core.start(), names: state.names, explored: state.explored };
    render();
  });

  board.onTheme(render);
  render();
})();
