"use strict";

/*
 * The page for Euler Lines in Siamese Triangles: drawing and input only; the
 * geometry is in euler-lines-core.js. A 400 by 360 SVG board holds a base
 * line and three lines through A, which cross it at B, C and D. Six dots can
 * be dragged (A, the two ends of the base line and the free end of each line
 * through A), and a whole line can be dragged to slide it. Tick boxes choose
 * what is drawn in the triangles. A demonstration: no win or loss.
 */

(function () {
  const Core = EulerLinesCore;
  const statusEl = document.getElementById("status");
  const parallelBtn = document.getElementById("parallelBtn");
  const resetBtn = document.getElementById("resetBtn");
  const boxes = [...document.querySelectorAll("input[data-option]")];
  const radios = [...document.querySelectorAll('input[name="triangles"]')];

  const board = Geom.board(document.getElementById("board"));
  const linesLayer = board.layer("lines");
  const drawLayer = board.layer("drawing");
  const hitLayer = board.layer("hits");
  const dotsLayer = board.layer("dots");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = Core.start();
  let note = "";

  /**
   * Shows a line under the board. "done" tells the player's record that an
   * exploration finished; there is no win or loss in this demonstration.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function change(next) {
    if (!next) return;
    state = next;
    note = "";
    render();
  }

  /* ---------------------------------------------- the four lines and dots */

  const NAMES = {
    A: "Point A",
    baseRight: "Right end of the base line",
    baseLeft: "Left end of the base line",
    endB: "End of the line AB",
    endC: "End of the line AC",
    endD: "End of the line AD",
  };

  const lineEls = {}, hitEls = {};
  for (const name of Object.keys(Core.LINES)) {
    const [p, q] = Core.LINES[name].map((k) => state.points[k]);
    lineEls[name] = board.line(p, q, "carrier", linesLayer);
    hitEls[name] = board.line(p, q, "line-hit", hitLayer);
  }

  const dots = {}, handles = {};
  for (const key of ["A", "endB", "endC", "endD", "baseLeft", "baseRight"]) {
    dots[key] = board.point(state.points[key], "end-dot", key === "A" ? 7 : 6, dotsLayer);
    handles[key] = board.handle(key, state.points[key], {
      r: 24,
      step: 4,
      shift: 20,
      cls: "geom-handle",
      label: NAMES[key] + ". Drag it, or use the arrow keys",
      layer: handlesLayer,
      clamp: (q) => ({
        x: Geom.clamp(q.x, Core.MARGIN, Core.WIDTH - Core.MARGIN),
        y: Geom.clamp(q.y, Core.MARGIN, Core.HEIGHT - Core.MARGIN),
      }),
      onMove: (p) => change(Core.movePoint(state, key, p)),
    });
  }

  /* Dragging a line itself slides it, taking both of its dots along. */
  let sliding = null;
  for (const name of Object.keys(hitEls)) {
    hitEls[name].node.addEventListener("pointerdown", (e) => {
      sliding = { name, at: board.toLocal(e.clientX, e.clientY) };
      board.root.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
  }
  board.root.addEventListener("pointermove", (e) => {
    if (!sliding) return;
    const to = board.toLocal(e.clientX, e.clientY);
    const next = Core.moveLine(state, sliding.name, to.x - sliding.at.x, to.y - sliding.at.y);
    sliding.at = to;
    change(next);
  });
  const stopSliding = () => { sliding = null; };
  board.root.addEventListener("pointerup", stopSliding);
  board.root.addEventListener("pointercancel", stopSliding);

  /* ------------------------------------------------------------- drawing */

  /* A side, altitude or median that runs far off the board is still right:
     the board clips it. Points absurdly far away are left out. */
  const drawable = (p) => p && Math.abs(p.x) < 1e5 && Math.abs(p.y) < 1e5;

  function segment(p, q, cls) {
    if (drawable(p) && drawable(q)) board.segment(p, q, cls, drawLayer);
  }

  function drawTriangle(t) {
    const [U, V, W] = t.corners;
    const c = t.centres;
    const o = state.options;
    if (c) {
      if (o.altitudes) {
        /* Each altitude from its corner through H to its foot, and the sides
           stretched out to reach the feet that fall beyond them. */
        c.feet.forEach((f, i) => {
          const corner = t.corners[i];
          segment(f, c.H, "altitude");
          segment(c.H, corner, "altitude");
          segment(f, t.corners[(i + 1) % 3], "extension");
          segment(f, t.corners[(i + 2) % 3], "extension");
        });
      }
      if (o.bisectors) c.mids.forEach((m) => segment(c.O, m, "bisector"));
      if (o.medians) c.mids.forEach((m, i) => segment(t.corners[i], m, "median"));
      if (o.euler && c.euler && drawable(c.H) && drawable(c.O)) {
        board.line(c.O, c.H, "euler euler-" + t.name, drawLayer);
      }
    }
    for (const [p, q] of [[U, V], [V, W], [W, U]]) {
      if (p && q && Geom.distance(p, q) > Core.MIN_SIDE) segment(p, q, "side");
    }
  }

  function drawCentres(t) {
    const c = t.centres;
    if (!c) return;
    const o = state.options;
    for (const [on, p, cls] of [[o.orthocenters, c.H, "ortho"], [o.circumcenters, c.O, "circum"],
      [o.centroids, c.G, "centroid"]]) {
      if (on && drawable(p)) board.point(p, "centre " + cls, 4.5, drawLayer);
    }
  }

  /* A letter, set a little way out from the middle of the board. */
  function letter(p, text) {
    const dx = p.x - Core.WIDTH / 2, dy = p.y - Core.HEIGHT / 2;
    const d = Math.hypot(dx, dy) || 1;
    const x = Geom.clamp(p.x + (dx / d) * 16 + (text === "A" ? 6 : 0), 10, Core.WIDTH - 10);
    const y = Geom.clamp(p.y + (dy / d) * 14 - (text === "A" ? 0 : 12), 16, Core.HEIGHT - 6);
    board.label({ x, y }, text, "point-label", 0, 6, labelsLayer);
  }

  const degrees = (a) => (a < 10 ? a.toFixed(1) : String(Math.round(a))) + "°";

  /* What the board shows, in words. */
  function describe(m) {
    if (!state.options.euler) {
      return "Tick Euler lines to see them, then slide the line AC by its lower dot.";
    }
    if (m.parallel) {
      const on = m.meet && m.meet.x >= 0 && m.meet.x <= Core.WIDTH && m.meet.y >= 0 && m.meet.y <= Core.HEIGHT;
      return "Both at once: the Euler line of ACD is parallel to AB, the Euler line of ABC is " +
        "parallel to AD, and the two lines meet on the line BD" + (on ? " (ringed)." : ", off the board.");
    }
    const one = (name, side, a) => a === null
      ? name + " has no Euler line (it is flat or equilateral)."
      : "Euler line of " + name + ": " + degrees(a) + " from parallel to " + side + ".";
    return one("ACD", "AB", m.acd) + " " + one("ABC", "AD", m.abc);
  }

  function render() {
    for (const name of Object.keys(Core.LINES)) {
      const [p, q] = Core.LINES[name].map((k) => state.points[k]);
      lineEls[name].set(p, q);
      hitEls[name].set(p, q);
    }
    for (const key of Core.POINTS) {
      dots[key].set(state.points[key]);
      handles[key].set(state.points[key]);
    }

    board.clear(drawLayer);
    board.clear(labelsLayer);
    const x = Core.crossings(state);
    const m = Core.measure(state);
    const shown = Core.triangles(state);

    if (state.options.euler && m.parallel) {
      segment(x.A, x.B, "match match-ACD");
      segment(x.A, x.D, "match match-ABC");
    }
    shown.forEach(drawTriangle);
    shown.forEach(drawCentres);
    if (state.options.euler && m.parallel && drawable(m.meet)) {
      board.circle(m.meet, 9, "meet-ring", drawLayer);
    }
    for (const key of ["B", "C", "D"]) {
      if (drawable(x[key])) board.point(x[key], "cross-dot", 3, drawLayer);
    }
    if (state.options.names) {
      for (const key of ["A", "B", "C", "D"]) {
        const p = x[key];
        if (p && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT) letter(p, key);
      }
    }

    for (const box of boxes) box.checked = state.options[box.dataset.option];
    for (const radio of radios) radio.checked = (radio.value === "two") === state.options.two;

    say((note ? note + " " : "") + describe(m), Core.result(state));

    if (window.Track) window.Track.state(state);
  }

  /* ------------------------------------------------------------ controls */

  for (const box of boxes) {
    box.addEventListener("change", () => change(Core.setOption(state, box.dataset.option, box.checked)));
  }
  for (const radio of radios) {
    radio.addEventListener("change", () => change(Core.setOption(state, "two", radio.value === "two")));
  }

  parallelBtn.addEventListener("click", () => {
    const found = Core.parallelC(state);
    const next = Core.makeParallel(state);
    if (next) {
      state = next;
      const { B, C, D } = Core.crossings(state);
      const off = C.x < 0 || C.x > Core.WIDTH || C.y < 0 || C.y > Core.HEIGHT;
      const between = Geom.dot({ x: B.x - C.x, y: B.y - C.y }, { x: D.x - C.x, y: D.y - C.y }) < 0;
      note = "Line AC has turned." + (between ? "" : " C is now outside the segment BD" +
        (off ? ", off the board." : "."));
    } else {
      state = Core.setOption(state, "euler", true);
      note = found.any
        ? "ABD is equilateral here, so every position of C works."
        : "No position of C works for these A, B and D. Move A and try again.";
    }
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = Core.start();
    note = "";
    render();
  });

  render();
})();
