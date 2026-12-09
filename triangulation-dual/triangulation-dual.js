"use strict";

/*
 * Triangulation Dual: drawing and input only. The rules are in
 * triangulation-dual-core.js. One SVG board holds the polygon (corners are
 * focusable handles) with, above it in the stack, the diagonals the player
 * draws and, once n - 3 of them are in, the triangles, their dual tree and
 * the ears. Two modes, as in the applet: "Draw diagonals" (drag from one
 * corner to another, or pick a corner and then another with Enter or a tap)
 * and "Rearrange vertices" (drag a corner, or use the arrow keys on it).
 * There is nothing to win or lose: the applet is an illustration.
 */

(() => {
  const Core = TriangulationDualCore;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const nDecBtn = document.getElementById("nDecBtn");
  const nIncBtn = document.getElementById("nIncBtn");
  const popBtn = document.getElementById("popBtn");
  const resetBtn = document.getElementById("resetBtn");
  const drawRadio = document.getElementById("modeDraw");
  const moveRadio = document.getElementById("modeMove");

  const board = Geom.board(document.getElementById("board"));
  const MAX = Core.MAX_N;
  const W = Core.WIDTH;
  const H = Core.HEIGHT;

  let state = Core.start({});
  let pending = -1; // a corner chosen as the start of a diagonal
  let drag = null; // { from, x, y } while a diagonal is being dragged
  let alarm = null; // where something crosses, for the red ring
  let badIndex = -1; // a drawn diagonal that has fallen outside

  const triLayer = board.layer("triangles");
  const sideLayer = board.layer("sides");
  const diagLayer = board.layer("diagonals");
  const dualLayer = board.layer("dual");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const O = { x: 0, y: 0 };
  const triEls = Array.from({ length: MAX - 2 }, () => board.polygon([O, O, O], "tri", triLayer).show(false));
  const sideEls = Array.from({ length: MAX }, () => board.segment(O, O, "side", sideLayer));
  const diagEls = Array.from({ length: MAX - 3 }, () => board.segment(O, O, "diag", diagLayer).show(false));
  const dualEdgeEls = Array.from({ length: MAX - 3 }, () => board.segment(O, O, "dual-edge", dualLayer).show(false));
  const dualNodeEls = Array.from({ length: MAX - 2 }, () => board.point(O, "dual-node", 5, dualLayer).show(false));
  const labelEls = Array.from({ length: MAX }, (_, i) => board.label(O, String(i + 1), "corner-label", 0, 0, labelLayer));
  const rubber = board.segment(O, O, "rubber", markLayer).show(false);
  const alarmEl = board.circle(O, 9, "alarm", markLayer).show(false);

  const inDrawMode = () => drawRadio.checked;
  const clampPt = (q) => ({
    x: Math.max(10, Math.min(W - 10, Math.round(q.x))),
    y: Math.max(10, Math.min(H - 10, Math.round(q.y))),
  });

  const handles = Array.from({ length: MAX }, (_, i) =>
    board.handle(String(i + 1), { x: 0, y: 0 }, {
      r: 8,
      step: 3,
      shift: 12,
      cls: "geom-handle corner",
      layer: handleLayer,
      label: "Corner " + (i + 1),
      clamp: (q) => (inDrawMode() ? handles[i].point : clampPt(q)),
      onMove: (p) => {
        if (inDrawMode()) return;
        const q = clampPt(p);
        state = Core.withPoint(state, i, q);
        alarm = null;
        badIndex = -1;
        const t = Core.fullTest(state);
        render();
        if (!t.ok) {
          alarm = t.alarm;
          badIndex = t.bad;
          render();
          say(t.message + " Move the corner back, or take back a diagonal.");
        }
      },
    })
  );
  handles.forEach((h, i) => {
    h.node.addEventListener("keydown", (e) => {
      if (!inDrawMode()) return;
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        choose(i);
      } else if (e.key === "Escape" && pending >= 0) {
        e.preventDefault();
        pending = -1;
        render();
        say("Cancelled.");
      }
    });
  });

  /** The line under the board. It only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const corner = (i) => "corner " + (i + 1);

  function describe(T) {
    const n = state.n;
    if (T) {
      const leaves = T.ears.map((e) => e.tip + 1).sort((a, b) => a - b);
      return (
        "Triangulated: " + T.triangles.length + " triangles, so the dual tree has " + T.triangles.length +
        " nodes and " + T.dual.length + " edges. Its " + T.ears.length + " leaves are the ears, at corners " +
        leaves.join(", ") + "."
      );
    }
    if (Core.finished(state)) return "All " + (n - 3) + " diagonals are drawn, but the board is not valid. Fix it or take back a diagonal.";
    const need = n - 3 - state.drawn.length;
    return (
      (inDrawMode() ? "Draw " : "Draw (switch to Draw diagonals) ") + need + " more diagonal" + (need === 1 ? "" : "s") +
      " to cut the " + n + "-gon into " + (n - 2) + " triangles."
    );
  }

  function render() {
    const n = state.n;
    const T = Core.triangulate(state);
    const showLabels = n <= 20;

    for (let i = 0; i < MAX; i++) {
      const on = i < n;
      handles[i].show(on);
      sideEls[i].show(on);
      labelEls[i].show(on && showLabels);
      if (!on) continue;
      const p = state.pts[i];
      handles[i].set(p);
      handles[i].node.classList.toggle("is-pending", i === pending);
      handles[i].node.setAttribute("aria-label", "Corner " + (i + 1) + (i === pending ? ", chosen as the start of a diagonal" : ""));
      sideEls[i].set(p, state.pts[(i + 1) % n]);
      // number each corner just outside the polygon, away from the middle
      const dx = p.x - W / 2, dy = p.y - H / 2, len = Math.hypot(dx, dy) || 1;
      labelEls[i].set({ x: p.x + (dx / len) * 17, y: p.y + (dy / len) * 17 + 4 }, String(i + 1), 0, 0);
    }

    for (let k = 0; k < MAX - 3; k++) {
      const d = state.drawn[k];
      diagEls[k].show(!!d);
      if (d) {
        diagEls[k].set(state.pts[d[0]], state.pts[d[1]]);
        diagEls[k].node.setAttribute("class", k === badIndex ? "diag is-bad" : "diag");
      }
    }

    const centre = (t) => ({
      x: Math.round((state.pts[t[0]].x + state.pts[t[1]].x + state.pts[t[2]].x) / 3),
      y: Math.round((state.pts[t[0]].y + state.pts[t[1]].y + state.pts[t[2]].y) / 3),
    });
    for (let k = 0; k < MAX - 2; k++) {
      const t = T && T.triangles[k];
      triEls[k].show(!!t);
      dualNodeEls[k].show(!!t);
      if (!t) continue;
      const leaf = T.degree[k] <= 1;
      triEls[k].set(t.map((v) => state.pts[v]));
      triEls[k].node.setAttribute("class", leaf ? "tri is-ear" : "tri");
      dualNodeEls[k].set(centre(t));
      dualNodeEls[k].node.setAttribute("class", leaf ? "dual-node is-leaf" : "dual-node");
    }
    for (let k = 0; k < MAX - 3; k++) {
      const e = T && T.dual[k];
      dualEdgeEls[k].show(!!e);
      if (e) dualEdgeEls[k].set(centre(T.triangles[e[0]]), centre(T.triangles[e[1]]));
    }

    alarmEl.show(!!alarm);
    if (alarm) alarmEl.set(alarm, 9);
    if (drag) rubber.set(state.pts[drag.from], { x: drag.x, y: drag.y }).show(true);
    else rubber.show(false);

    nInput.value = String(n);
    nDecBtn.disabled = n <= Core.MIN_N;
    nIncBtn.disabled = n >= Core.MAX_N;
    popBtn.disabled = state.drawn.length === 0;

    say(describe(T));
    if (window.Track) window.Track.state(state);
  }

  /** Try to draw a diagonal; say why not when it is refused. */
  function attempt(a, b) {
    pending = -1;
    alarm = null;
    badIndex = -1;
    const r = Core.addDiagonal(state, a, b);
    if (r.state) {
      state = r.state;
      render();
      return;
    }
    alarm = r.alarm;
    render();
    say(r.message);
  }

  function choose(i) {
    if (pending < 0) {
      pending = i;
      render();
      say("Corner " + (i + 1) + " chosen. Now pick the other end of the diagonal (Escape cancels).");
    } else {
      attempt(pending, i);
    }
  }

  /* ---- drawing a diagonal by dragging from one corner to another ---- */

  const svg = board.root;
  svg.addEventListener("pointerdown", (e) => {
    if (!inDrawMode()) return;
    const q = board.toLocal(e.clientX, e.clientY);
    const from = Core.findNearest(state, q.x, q.y);
    if (from < 0) return;
    alarm = null;
    badIndex = -1;
    if (svg.setPointerCapture) svg.setPointerCapture(e.pointerId);
    drag = { from, x: q.x, y: q.y, moved: false, start: q };
    render();
    say("Drag to another corner and let go.");
  });
  svg.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const q = board.toLocal(e.clientX, e.clientY);
    drag.x = q.x;
    drag.y = q.y;
    if (Math.hypot(q.x - drag.start.x, q.y - drag.start.y) > 6) drag.moved = true;
    rubber.set(state.pts[drag.from], q).show(true);
  });
  const release = (e) => {
    if (!drag) return;
    const d = drag;
    drag = null;
    const q = board.toLocal(e.clientX, e.clientY);
    const to = Core.findNearest(state, q.x, q.y);
    if (!d.moved && to === d.from) {
      // a tap on a corner: choose it, or finish a diagonal started by an earlier tap
      if (pending >= 0 && pending !== to) attempt(pending, to);
      else if (pending === to) { pending = -1; render(); say("Cancelled."); }
      else choose(to);
      return;
    }
    attempt(pending >= 0 ? pending : d.from, to);
  };
  svg.addEventListener("pointerup", release);
  svg.addEventListener("pointercancel", () => { drag = null; render(); });

  /* ---- controls ---- */

  function setN(value) {
    const n = Core.clampN(value);
    pending = -1;
    alarm = null;
    badIndex = -1;
    state = Core.start({ n });
    render();
  }
  nDecBtn.addEventListener("click", () => setN(state.n - 1));
  nIncBtn.addEventListener("click", () => setN(state.n + 1));
  nInput.addEventListener("change", () => setN(nInput.value));

  resetBtn.addEventListener("click", () => {
    pending = -1;
    alarm = null;
    badIndex = -1;
    state = Core.reset(state, Math.random);
    render();
  });
  popBtn.addEventListener("click", () => {
    const next = Core.pop(state);
    if (!next) return;
    state = next;
    pending = -1;
    const t = Core.fullTest(state);
    alarm = t.alarm;
    badIndex = t.bad;
    render();
    if (!t.ok) say(t.message);
  });
  const onMode = () => {
    pending = -1;
    drag = null;
    svg.classList.toggle("mode-draw", inDrawMode());
    render();
  };
  drawRadio.addEventListener("change", onMode);
  moveRadio.addEventListener("change", onMode);
  svg.classList.add("mode-draw");

  board.onTheme(render);
  render();
})();
