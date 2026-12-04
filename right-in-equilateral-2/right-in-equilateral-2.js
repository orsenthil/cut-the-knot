"use strict";

/*
 * The page for Right Angle in an Equilateral Triangle II: drawing and input
 * only; the geometry is in right-in-equilateral-2-core.js. One SVG shows the
 * applet's figure: the triangle ABC, the small triangle BMP, the triangle ADE
 * and, with the hint ticked, the second small triangle CQN. P is the one point
 * that moves, by dragging or with the arrow keys.
 */
(() => {
  const Core = RightInEquilateral2Core;
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const hintCheck = document.getElementById("hintCheck");
  const board = Geom.board("board");

  let state = Core.start();
  const zero = { x: 0, y: 0 };
  const g0 = Core.compute(state);

  const fill = board.polygon([g0.A, g0.D, g0.E], "ade", "fill");

  /* Each line is [class, from, to]; the layer order follows the applet. */
  const lines = [
    ["hint-line", "C", "F"], ["hint-line", "Q", "F"], ["hint-line", "N", "F"],
    ["hint-line", "C", "N"], ["hint-line", "Q", "N"], ["hint-line", "D", "F"],
    ["median", "C", "P"],
    ["small", "M", "P"], ["small", "D", "P"], ["small", "M", "D"],
    ["small", "B", "D"], ["small", "M", "B"], ["small", "M", "C"],
    ["watch", "E", "A"], ["watch", "D", "A"], ["watch", "E", "D"],
    ["watch hint-only", "F", "A"], ["watch hint-only", "F", "D"],
    ["side", "A", "B"], ["side", "B", "C"], ["side", "C", "A"],
  ];
  const base = board.line(g0.A, g0.B, "base", "base");
  const segs = lines.map(([cls, from, to]) => ({ cls, from, to, seg: board.segment(zero, zero, cls, "lines") }));

  /* LineID.Mark: two small strokes across CE and PE, showing they are equal. */
  const ticks = ["C", "P"].map((end) => ({
    end,
    marks: [board.segment(zero, zero, "tick", "ticks"), board.segment(zero, zero, "tick", "ticks")],
  }));

  const points = {};
  const labels = {};
  const hintNames = ["N", "Q", "F"];
  for (const name of ["A", "B", "C", "M", "D", "E", "N", "Q", "F", "P"]) {
    const cls = "ABC".includes(name) ? "corner" : name === "P" ? "mover" : "made";
    points[name] = board.point(zero, cls, name === "P" ? 7 : 4.5, "points");
    labels[name] = board.label(zero, name, "name", 0, 0, "names");
  }

  /* The applet keeps P's offset from the pointer while dragging. */
  let grab = zero;
  const handle = board.handle("P", g0.P, {
    r: 30,
    step: Core.compute({ u: 1 }).lengths.AB / 50,
    shift: Core.compute({ u: 1 }).lengths.AB / 10,
    layer: "handle",
    label: "Point P",
    describe: () => `${where(state.u)} Drag it, or use the left and right arrow keys; hold Shift for bigger steps.`,
    clamp: (q) => Core.drag({ x: q.x + grab.x, y: q.y + grab.y }) || q,
    onMove: (p) => play({ type: "point", point: p }),
  });
  handle.node.addEventListener("pointerdown", (e) => {
    const q = board.toLocal(e.clientX, e.clientY);
    const p = Core.pointAt(state.u);
    grab = { x: p.x - q.x, y: p.y - q.y };
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    board.root.addEventListener(type, () => { grab = zero; });
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function where(u) {
    const percent = (x) => (x * 100 < 1 ? "less than 1%" : `${Math.round(x * 100)}%`);
    if (Math.abs(u) < 0.0005) return "P is on B.";
    if (Math.abs(u - 1) < 0.0005) return "P is on A.";
    if (u < 0) return `P is past B, by ${percent(-u)} of the length of AB.`;
    if (u > 1) return `P is past A, by ${percent(u - 1)} of the length of AB.`;
    return `P is ${percent(u)} of the way from B to A.`;
  }

  function statusText() {
    let text = where(state.u);
    if (Math.abs(state.u) < 0.0005) text += " The small triangle BMP has shrunk to a point.";
    if (state.showHint) {
      text += " The hint shows triangle CQN, a copy of BMP, with centre F. E is halfway from D to F.";
    } else {
      text += " Watch the shaded triangle ADE. Does its shape change?";
    }
    return text;
  }

  const VIEW_HEIGHT = board.viewBox.height;
  const inside = (p) => p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= VIEW_HEIGHT;

  /* Names sit on the far side of each point from the middle of the triangle. */
  function labelAt(p) {
    const dx = p.x - Core.WIDTH / 2, dy = p.y - Core.HEIGHT / 2;
    const len = Math.hypot(dx, dy);
    const v = len < 1 ? { x: 0.93, y: 0.37 } : { x: dx / len, y: dy / len };
    return { x: p.x + v.x * 19, y: p.y + v.y * 19 };
  }

  function draw() {
    const g = Core.compute(state);
    const hint = state.showHint;
    fill.set([g.A, g.D, g.E]);
    base.set(g.A, g.B);
    for (const { cls, from, to, seg } of segs) {
      seg.set(g[from], g[to]);
      let shown = true;
      if (cls.includes("hint")) shown = hint;
      // With the hint on, DF takes the place of DE (E lies on it).
      if (cls === "watch" && from === "E" && to === "D") shown = !hint;
      seg.show(shown);
    }
    for (const { end, marks } of ticks) {
      const a = g[end], b = g.E;
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const t = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      marks.forEach((mark, i) => {
        const c = { x: m.x + t.x * (i ? 3 : -3), y: m.y + t.y * (i ? 3 : -3) };
        mark.set({ x: c.x - t.y * 7, y: c.y + t.x * 7 }, { x: c.x + t.y * 7, y: c.y - t.x * 7 });
        mark.show(hint);
      });
    }
    const shown = Object.keys(points).filter((name) => hint || !hintNames.includes(name));
    for (const name of Object.keys(points)) {
      points[name].set(g[name]);
      points[name].show(shown.includes(name));
      labels[name].show(false);
    }
    if (state.showNames) {
      const done = new Set();
      for (const name of shown) {
        const p = g[name];
        if (done.has(name) || !inside(p)) continue;
        // Points that have met share one label, such as "C, M".
        const here = shown.filter((other) => Math.hypot(g[other].x - p.x, g[other].y - p.y) < 3);
        here.forEach((other) => done.add(other));
        const words = here.join(", ");
        const half = words.length * 5.5 + 3;
        const at = labelAt(p);
        const x = Math.max(half, Math.min(Core.WIDTH - half, at.x));
        let y = Math.max(13, Math.min(VIEW_HEIGHT - 13, at.y));
        let aside = 0;
        // Pushed back onto its own point by an edge: step out of the way.
        if (Math.hypot(x - p.x, y - p.y) < 15) {
          if (p.y < 20 || p.y > VIEW_HEIGHT - 20) aside = p.x < Core.WIDTH / 2 ? 19 : -19;
          else y = p.y + 21;
        }
        labels[name].set({ x: x + aside, y }, words);
        labels[name].show(true);
      }
    }
    handle.set(g.P);
  }

  function render() {
    draw();
    namesCheck.checked = state.showNames;
    hintCheck.checked = state.showHint;
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(Core.position(state));
  }

  function play(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  namesCheck.addEventListener("change", () => play({ type: "option", key: "showNames", value: namesCheck.checked }));
  hintCheck.addEventListener("change", () => play({ type: "option", key: "showHint", value: hintCheck.checked }));
  document.getElementById("resetBtn").addEventListener("click", () => play({ type: "reset" }));

  render();
})();
