"use strict";

/*
 * The page for Segment Trisection: drawing and input only. The figure is
 * computed in segment-trisection-core.js.
 *
 * One SVG board in the applet's coordinates holds the triangle, the two
 * medians (to M_a and M_b), the lines TD and TH, the segment DH with its four
 * red-in-the-applet points, and four draggable handles. T comes last, so it
 * is on top where it meets a corner, as in the applet.
 */
(() => {
  const Core = SegmentTrisectionCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesCheck");
  const hintBox = document.getElementById("hintCheck");
  const board = Geom.board("board");
  const HANDLE_RADIUS = 24; // viewBox units: a fingertip on a phone

  let state = Core.start();

  const drawing = board.layer("drawing");
  const marks = board.layer("marks");
  const handleLayer = board.layer("handles");

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ---------------------------------------------------------- the words */

  const len = (v) => v.toFixed(1);

  function words() {
    const f = Core.figure(state);
    if (f.flat) return "A, B and C are in one line, so there is no triangle. Move a corner off the line.";
    const p = Core.pieces(state);
    if (f.end === "A") {
      return `T is at A. DH (${len(p.DH)}) lies along the line from A, so only the other line cuts it, ` +
        `at F, ${len(p.FH)} from H: one third.`;
    }
    if (f.end === "B") {
      return `T is at B. DH (${len(p.DH)}) lies along the line from B, so only the other line cuts it, ` +
        `at E, ${len(p.DE)} from D: one third.`;
    }
    const percent = Math.min(99, Math.max(1, Math.round(f.s * 100)));
    return `T is ${percent}% of the way from A to B. DH is ${len(p.DH)} long: ` +
      `DE = ${len(p.DE)}, EF = ${len(p.EF)}, FH = ${len(p.FH)}.`;
  }

  /* ---------------------------------------------------------- drawing */

  /**
   * The points' names, pushed away from the applet's centre for names. Points
   * that fall on one spot (T on a corner, say) share one label, "A = T = D".
   */
  function names(list) {
    const spots = [];
    for (const [at, letter, sub] of list) {
      if (!at) continue;
      let spot = spots.find((x) => Core.dist(x.at, at) < 1);
      if (!spot) spots.push(spot = { at, parts: [] });
      spot.parts.push({ letter, sub });
    }
    const centre = Core.nameCentre(state);
    const view = board.viewBox;
    for (const { at, parts } of spots) {
      const d = Core.dist(at, centre);
      const u = d < 0.5 ? { x: 0, y: 1 } : { x: (at.x - centre.x) / d, y: (at.y - centre.y) / d };
      const half = 6 + 14 * (parts.length - 1); // about half the label's width
      const x = Geom.clamp(at.x + u.x * (14 + (half - 6) * Math.abs(u.x)), view.x + half, view.x + view.width - half);
      const text = board.el("text", { x, y: at.y + u.y * 14 + 5 }, "name", marks);
      let low = false; // the last piece was a subscript
      const piece = (words, dy, cls) => {
        const span = document.createElementNS(Geom.NS, "tspan");
        if (dy) span.setAttribute("dy", dy);
        if (cls) span.setAttribute("class", cls);
        span.textContent = words;
        text.appendChild(span);
      };
      parts.forEach((part, i) => {
        piece((i ? " = " : "") + part.letter, low ? -4 : 0);
        low = !!part.sub;
        if (part.sub) piece(part.sub, 4, "sub");
      });
    }
  }

  /** `count` short strokes across the middle of pq: equal counts, equal lengths. */
  function ticks(p, q, count) {
    const d = Core.dist(p, q);
    if (d < 4 * count) return;
    const u = { x: (q.x - p.x) / d, y: (q.y - p.y) / d };
    const m = Core.mid(p, q);
    for (let i = 0; i < count; i++) {
      const k = 4 * (i - (count - 1) / 2);
      const x = m.x + u.x * k, y = m.y + u.y * k;
      board.segment({ x: x - u.y * 5, y: y + u.x * 5 }, { x: x + u.y * 5, y: y - u.x * 5 }, "tick", marks);
    }
  }

  /** `count` arcs in the angle at v: equal counts, equal angles. */
  function arcs(v, p, q, count) {
    const room = Math.min(Core.dist(v, p), Core.dist(v, q));
    if (room < 8) return;
    const first = Math.min(14, room * 0.5);
    for (let i = 0; i < count; i++) board.angleArc(v, p, q, first + 4 * i, "arc", marks);
  }

  function draw() {
    board.clear(drawing);
    board.clear(marks);
    const { A, B, C, T } = state;
    const f = Core.figure(state);
    board.polygon([A, B, C], "triangle", drawing);
    if (!f.flat) {
      board.segment(A, f.Ma, "median", drawing);
      board.segment(B, f.Mb, "median", drawing);
      board.segment(T, f.D, "parallel", drawing);
      board.segment(T, f.H, "parallel", drawing);
      board.segment(f.D, f.H, "cut", drawing);
      if (state.hint) {
        ticks(C, f.Mb, 2);
        ticks(A, f.Mb, 2);
        ticks(C, f.Ma, 3);
        ticks(B, f.Ma, 3);
        if (f.E) ticks(f.D, f.E, 1);
        if (f.E && f.F) ticks(f.E, f.F, 1);
        if (f.F) ticks(f.F, f.H, 1);
        arcs(T, A, f.D, 2);
        arcs(T, B, f.H, 3);
        arcs(B, A, f.Mb, 2);
        arcs(A, B, f.Ma, 3);
      }
      for (const p of [f.D, f.H, f.E, f.F]) if (p) board.point(p, "mark", 4, marks);
    }
    for (const p of [A, B, C]) board.point(p, "corner", 5, marks);
    board.point(T, "slider", 6, marks);
    if (state.names) {
      names([[A, "A"], [B, "B"], [C, "C"], [T, "T"],
        [f.D, "D"], [f.E, "E"], [f.F, "F"], [f.H, "H"], [f.G, "G"], [f.K, "K"], [f.L, "L"],
        [f.flat ? null : f.Ma, "M", "a"], [f.flat ? null : f.Mb, "M", "b"]]);
    }
  }

  function render() {
    draw();
    for (const key of Object.keys(handles)) handles[key].set(state[key]);
    namesBox.checked = state.names;
    hintBox.checked = state.hint;
    say(words());
    if (window.Track) window.Track.state(Core.position(state));
  }

  function apply(next) {
    if (!next) return;
    state = next;
    render();
  }

  /* ---------------------------------------------------------- input */

  const handles = {};
  // Added in this order so that, where handles overlap, T wins, then C, A, B.
  for (const key of ["B", "A", "C", "T"]) {
    handles[key] = board.handle(key, state[key], {
      r: HANDLE_RADIUS,
      step: 2,
      shift: 12,
      layer: handleLayer,
      label: key === "T" ? "Point T on side AB" : `Corner ${key}`,
      describe: () => (key === "T"
        ? "Drag it, or use the arrow keys, to slide it along AB."
        : "Drag it, or use the arrow keys, to move it."),
      clamp: (p) => (key === "T" ? Core.onBase(p, state.A, state.B) : Core.inside(p)),
      onMove: (p) => apply(key === "T" ? Core.moveT(state, p) : Core.moveCorner(state, key, p)),
    });
  }

  namesBox.addEventListener("change", () => apply(Core.setOption(state, "names", namesBox.checked)));
  hintBox.addEventListener("change", () => apply(Core.setOption(state, "hint", hintBox.checked)));
  document.getElementById("resetBtn").addEventListener("click", () => apply(Core.reset(state)));

  // A browser may restore ticked boxes on reload; the position starts clean.
  render();
})();
