"use strict";

/*
 * Tri Count — the page: drawing and input only. The rules are in
 * tri-count-core.js. The stage holds one SVG drawn with Geom: the polygon,
 * the segments drawn so far, a dashed rubber line while dragging, and the
 * points themselves. Points can be joined by dragging from one to another,
 * by tapping one and then the other, or from the keyboard (Tab to a point,
 * Enter to pick it or join it, arrow keys to move between points).
 *
 * Hit testing is "nearest point within a radius", like the applet's
 * FindNearest, so a crowded 40-corner board stays tappable.
 */

(function () {
  const Core = TriCountCore;
  const byId = (id) => document.getElementById(id);
  const statusEl = byId("status");
  const countEl = byId("count");
  const nIn = byId("nIn");
  const mIn = byId("mIn");
  const takeBtn = byId("takeBtn");
  const resetBtn = byId("resetBtn");

  const board = Geom.board(byId("board"));
  const svg = board.root;
  const sidesLayer = board.layer("sides");
  const segsLayer = board.layer("segments");
  const rubberLayer = board.layer("rubber");
  const pointsLayer = board.layer("points");

  /* The applet's four refusals, from TriCountCanvas.m_Results. */
  const REFUSAL = {
    same: Core.MESSAGES.same,
    crosses: Core.MESSAGES.crosses,
    side: Core.MESSAGES.side,
    finished: Core.MESSAGES.finished,
    missing: Core.MESSAGES.crosses,
  };

  let state = null;
  let pointNodes = [];
  let hitR = 20;
  let selected = null; // a point waiting for its partner
  let dragFrom = null; // the point the current press started on
  let dragging = false;

  const rubber = board.segment({ x: 0, y: 0 }, { x: 0, y: 0 }, "rubber", rubberLayer);
  rubber.show(false);

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* --------------------------------------------------------------- layout */

  function build() {
    const n = state.n;
    const total = state.points.length;

    let minDist = Infinity;
    for (let i = 0; i < total; i++) {
      for (let j = i + 1; j < total; j++) {
        const d = Math.hypot(state.points[i].x - state.points[j].x, state.points[i].y - state.points[j].y);
        if (d < minDist) minDist = d;
      }
    }
    const r = Math.max(3, Math.min(9, minDist * 0.26));
    hitR = Math.max(12, Math.min(30, minDist * 0.6));

    board.clear(sidesLayer);
    board.polygon(state.points.slice(0, n), "sides", sidesLayer);

    board.clear(pointsLayer);
    pointNodes = [];
    for (let i = 0; i < total; i++) {
      const p = state.points[i];
      const kind = i < n ? "Corner " + (i + 1) : "Inside dot " + (i - n + 1);
      const dot = board.el("circle", {
        cx: p.x, cy: p.y, r: r,
        tabindex: "0",
        role: "button",
        "aria-label": "Point " + (i + 1) + " of " + total + ", " + kind.toLowerCase() +
          ". Press Enter to pick it or join it to the picked point. Arrow keys move between points.",
      }, "pick", pointsLayer);
      dot.dataset.i = String(i);
      pointNodes.push(dot);
    }
  }

  function render() {
    board.clear(segsLayer);
    for (const [a, b] of state.segments) {
      board.segment(state.points[a], state.points[b], "seg", segsLayer);
    }
    for (let i = 0; i < pointNodes.length; i++) {
      pointNodes[i].classList.toggle("picked", i === selected);
    }
    const c = Core.counts(state);
    countEl.textContent = "Segments drawn: " + c.segments + " of " + c.maxSegments +
      " · triangles when full: " + c.triangles;
    takeBtn.disabled = state.segments.length === 0;
    svg.classList.toggle("done", Core.result(state) === "done");
    svg.setAttribute("aria-label",
      "A polygon with " + state.n + " corners and " + state.m + " dots inside. " +
      c.segments + " of " + c.maxSegments + " segments drawn.");

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function showRubber(to) {
    if (dragFrom === null || !to) {
      rubber.show(false);
      return;
    }
    rubber.set(state.points[dragFrom], to);
    rubber.show(true);
  }

  /* --------------------------------------------------------------- playing */

  function attempt(a, b) {
    const verdict = Core.classify(state, a, b);
    if (verdict !== "ok") {
      say(REFUSAL[verdict] || "That segment is not allowed.", "");
      render();
      return;
    }
    state = Core.add(state, a, b);
    const c = Core.counts(state);
    if (Core.result(state) === "done") {
      say(Core.MESSAGES.total(c.segments, c.triangles), "done");
    } else {
      say(Core.MESSAGES.count(c.segments), "");
    }
    render();
  }

  /** A tap, a click or a keypress on a point: pick it, or join it up. */
  function choose(i) {
    if (selected !== null && selected !== i) {
      attempt(selected, i);
      selected = null;
    } else {
      // Picking a point up or putting it down: clear any refusal still on
      // screen from the last attempt, so it does not look like a reply.
      selected = selected === i ? null : i;
      if (!Core.result(state)) say("", "");
    }
    render();
  }

  /** The nearest point to a board position, or null. Mirrors FindNearest. */
  function nearest(p) {
    if (!p) return null;
    let best = null;
    let bestD = hitR;
    for (let i = 0; i < state.points.length; i++) {
      const d = Math.hypot(state.points[i].x - p.x, state.points[i].y - p.y);
      if (d <= bestD) { bestD = d; best = i; }
    }
    return best;
  }

  svg.addEventListener("pointerdown", function (ev) {
    // A size still being typed commits on blur, and that rebuilds the board.
    // Get it over with before the gesture reads any coordinates.
    if (document.activeElement === nIn) nIn.blur();
    if (document.activeElement === mIn) mIn.blur();
    const i = nearest(board.toLocal(ev.clientX, ev.clientY));
    if (i === null) {
      selected = null;
      render();
      return;
    }
    dragFrom = i;
    dragging = true;
    try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* older browsers */ }
    const dot = pointNodes[i];
    if (dot && dot !== document.activeElement) dot.focus({ preventScroll: true });
    ev.preventDefault();
  });

  svg.addEventListener("pointermove", function (ev) {
    if (!dragging) return;
    showRubber(board.toLocal(ev.clientX, ev.clientY));
    ev.preventDefault();
  });

  function endDrag(ev) {
    showRubber(null);
    if (dragFrom === null) return;
    const from = dragFrom;
    dragFrom = null;
    dragging = false;
    const to = nearest(board.toLocal(ev.clientX, ev.clientY));
    if (to !== null && to !== from) {
      selected = null;
      attempt(from, to);
    } else if (to === from) {
      choose(from); // pressed and released on the same point: a tap
    }
    render();
  }

  svg.addEventListener("pointerup", endDrag);
  svg.addEventListener("pointercancel", function () {
    showRubber(null);
    dragFrom = null;
    dragging = false;
  });

  /* Keyboard: Enter or Space picks or joins; arrows move between points. */
  svg.addEventListener("keydown", function (ev) {
    const i = Number(ev.target.dataset && ev.target.dataset.i);
    if (!Number.isInteger(i) || !pointNodes[i]) return;
    if (ev.key === "Enter" || ev.key === " ") {
      ev.preventDefault();
      choose(i);
      return;
    }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
    if (!dir) return;
    ev.preventDefault();
    const from = state.points[i];
    let best = null;
    let bestScore = -Infinity;
    for (let j = 0; j < state.points.length; j++) {
      if (j === i) continue;
      const dx = state.points[j].x - from.x;
      const dy = state.points[j].y - from.y;
      const dist = Math.hypot(dx, dy);
      const along = (dx * dir[0] + dy * dir[1]) / dist;
      if (along <= 0.2) continue;
      const score = along - dist / 10000;
      if (score > bestScore) { bestScore = score; best = j; }
    }
    if (best !== null) pointNodes[best].focus({ preventScroll: true });
  });

  /* --------------------------------------------------------------- resets */

  function readInt(input, lo, hi, fallback) {
    let v = parseInt(input.value, 10);
    if (!Number.isFinite(v)) v = fallback;
    v = Math.max(lo, Math.min(hi, v));
    if (String(v) !== input.value) input.value = String(v);
    return v;
  }

  function newGame() {
    const n = readInt(nIn, Core.MIN_N, Core.MAX_N, Core.DEFAULT_N);
    const m = readInt(mIn, Core.MIN_M, Core.MAX_M, Core.DEFAULT_M);
    state = Core.start({ n: n, m: m });
    selected = null;
    dragFrom = null;
    dragging = false;
    showRubber(null);
    build();
    render();
    say("Join two points with a segment. How many segments do you think will fit?", "");
  }

  /** Rebuild only when the sizes really changed, so a stray change event
   *  from a number box cannot wipe a drawing in progress. */
  function resize() {
    const n = readInt(nIn, Core.MIN_N, Core.MAX_N, Core.DEFAULT_N);
    const m = readInt(mIn, Core.MIN_M, Core.MAX_M, Core.DEFAULT_M);
    if (state && n === state.n && m === state.m) return;
    newGame();
  }

  nIn.addEventListener("change", resize);
  mIn.addEventListener("change", resize);
  resetBtn.addEventListener("click", newGame);
  takeBtn.addEventListener("click", function () {
    const prev = Core.takeBack(state);
    if (!prev) return;
    state = prev;
    selected = null;
    say(Core.MESSAGES.count(state.segments.length), "");
    render();
  });

  newGame();
})();
