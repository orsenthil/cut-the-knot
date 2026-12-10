"use strict";

/*
 * The page for Two Touching Circles: drawing and input only. The geometry is
 * in two-touching-circles-core.js. An SVG board holds the two touching
 * circles, the line through A (aimed by a fourth, unnamed dot), the segments
 * PB and CQ, and the full lines BP and CQ behind them. P, Q, A and the aiming
 * dot are focusable Geom handles, so a pointer or the arrow keys can move
 * them. The three checkboxes reproduce the switches for names, the statement
 * lines and the hint marks.
 */

(function () {
  const Core = TwoTouchingCirclesCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    statement: board.layer("statement"),
    circles: board.layer("circles"),
    cross: board.layer("cross"),
    centre: board.layer("centre"),
    radii: board.layer("radii"),
    hint: board.layer("hint"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();
  let geometry = Core.compute(state);

  /** Status line; "done" is how a demo tells the player's record it was explored. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Objects are made once and re-set on every redraw, so a handle keeps its
     keyboard focus while the rest of the picture changes. */
  const statementLines = [
    board.line(state.P, geometry.B, "statement-line", layers.statement),
    board.line(state.Q, geometry.C, "statement-line", layers.statement),
  ];
  const circles = [
    board.circle(state.P, geometry.r1, "touch-circle", layers.circles),
    board.circle(state.Q, geometry.r2, "touch-circle second-circle", layers.circles),
  ];
  const crossLine = board.line(state.A, state.aim, "cross-line", layers.cross);
  const centreSeg = board.segment(state.P, state.Q, "centre-line", layers.centre);
  const radiusSegs = [
    board.segment(state.P, geometry.B, "radius-line", layers.radii),
    board.segment(state.Q, geometry.C, "radius-line", layers.radii),
  ];
  const angleArcs = [
    board.angleArc(state.P, geometry.B, state.A, 18, "hint-angle", layers.hint),
    board.angleArc(state.P, geometry.B, state.A, 24, "hint-angle", layers.hint),
    board.angleArc(geometry.B, state.A, state.P, 18, "hint-angle", layers.hint),
    board.angleArc(geometry.B, state.A, state.P, 24, "hint-angle", layers.hint),
    board.angleArc(state.Q, geometry.C, state.A, 18, "hint-angle", layers.hint),
    board.angleArc(state.Q, geometry.C, state.A, 24, "hint-angle", layers.hint),
    board.angleArc(geometry.C, state.A, state.Q, 18, "hint-angle", layers.hint),
    board.angleArc(geometry.C, state.A, state.Q, 24, "hint-angle", layers.hint),
  ];
  const ticks = [];
  for (let i = 0; i < 6; i++) ticks.push(board.segment(state.P, state.Q, "hint-tick", layers.hint));
  const touchDots = [
    board.point(geometry.B, "touch-dot", 4.5, layers.dots),
    board.point(geometry.C, "touch-dot", 4.5, layers.dots),
  ];

  const labelOffsets = { P: [-26, -12], Q: [-16, 20], A: [10, -10], B: [10, 18], C: [10, -10] };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state[name] || state.P, name, "geom-label point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handleNotes = {
    P: "Centre P moved.",
    Q: "Centre Q moved.",
    A: "Touching point A moved along PQ.",
    aim: "The line through A swings round.",
  };
  const clampToBoard = (q) => Core.clampPoint(q);

  /** Keep A on line PQ and inside the board: clamp its parameter, not its x/y. */
  function clampTouch(q) {
    const P = state.P, Q = state.Q;
    const proj = Core.foot(q, P, Q);
    const dx = Q.x - P.x, dy = Q.y - P.y;
    const len2 = dx * dx + dy * dy;
    if (len2 < 1e-12) return clampToBoard(proj);
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) return;
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) { const t = a; a = b; b = t; }
      lo = Math.max(lo, a); hi = Math.min(hi, b);
    };
    slab(P.x, dx, 10, Core.WIDTH - 10);
    slab(P.y, dy, 10, Core.HEIGHT - 10);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return clampToBoard(proj);
    const t = Core.clamp(((proj.x - P.x) * dx + (proj.y - P.y) * dy) / len2, lo, hi);
    return { x: P.x + dx * t, y: P.y + dy * t };
  }

  const handleLabels = {
    P: "Centre P of the first circle. Drag it, or focus it and use the arrow keys to move it.",
    Q: "Centre Q of the second circle. Drag it, or focus it and use the arrow keys to move it.",
    A: "Touching point A, on the line between P and Q. Drag it, or focus it and use the arrow keys to slide it along that line.",
    aim: "A point that aims the line through A. Drag it, or focus it and use the arrow keys to swing the line round.",
  };
  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: name === "A" ? 10 : 9,
      step: 3,
      shift: 8,
      cls: name === "aim" ? "geom-handle aim-handle" : name === "A" ? "geom-handle touch-handle" : "geom-handle",
      layer: layers.handles,
      label: handleLabels[name],
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: name === "A" ? clampTouch : clampToBoard,
      onMove: (p, which) => apply({ type: "point", name: which, point: p }, handleNotes[which]),
    });
  }

  function statusText(g) {
    if (!g.valid) {
      return g.reason === "aim"
        ? "The aiming dot sits on A, so the line through A has no direction. Drag it away from A."
        : "A is too close to a centre to draw B and C. Drag A away from P and Q along the line between them.";
    }
    if (!g.parallel) {
      return "BP and CQ are not parallel here. A has to sit on the line joining the centres P and Q — drag A back onto it.";
    }
    if (!g.between) {
      return "A is outside the segment PQ, so the circles overlap instead of just touching. BP and CQ are still parallel. Drag A between P and Q to make them touch at A only.";
    }
    if (state.showHint) {
      return "PA = PB and QA = QC, and the marked angles match in pairs. Those equal angles make BP parallel to CQ.";
    }
    if (state.showStatement) {
      return "The two full lines through BP and CQ stay parallel, whatever the line through A. Drag A, P, Q, or the aiming dot.";
    }
    return "BP and CQ stay parallel, whatever the line through A. Drag the dots to test it, or tick Show hint to see why.";
  }

  function show(shape, on) { shape.show(on); return shape; }

  /** Small perpendicular tick across segment pq at fraction f, or null if short. */
  function tickEnds(p, q, f) {
    const len = Core.dist(p, q);
    if (len < 16) return null;
    const c = { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f };
    const ux = -(q.y - p.y) / len, uy = (q.x - p.x) / len, h = 5;
    return [{ x: c.x + ux * h, y: c.y + uy * h }, { x: c.x - ux * h, y: c.y - uy * h }];
  }

  function setTick(shape, p, q, f, on) {
    const ends = on ? tickEnds(p, q, f) : null;
    if (!ends) { shape.show(false); return; }
    shape.set(ends[0], ends[1]).show(true);
  }

  function arcRadius(vertex, p, q, cap) {
    const len = Math.min(Core.dist(vertex, p), Core.dist(vertex, q));
    return Core.clamp(len * 0.45, 8, cap);
  }

  function draw(g) {
    for (const name of Core.HANDLES) handles[name].set(state[name]);

    circles[0].set(state.P, g.r1).show(true);
    circles[1].set(state.Q, g.r2).show(true);

    const seg = Core.centreSegment(state);
    if (seg) centreSeg.set(seg[0], seg[1]).show(true);
    else centreSeg.show(false);

    labels.P.set(state.P).show(state.showNames);
    labels.Q.set(state.Q).show(state.showNames);
    labels.A.set(state.A).show(state.showNames);

    const hideHint = () => {
      for (const shape of angleArcs) shape.show(false);
      for (const shape of ticks) shape.show(false);
    };

    if (!g.valid) {
      show(crossLine, false);
      for (const shape of statementLines) shape.show(false);
      for (const shape of radiusSegs) shape.show(false);
      for (const shape of touchDots) shape.show(false);
      hideHint();
      labels.B.show(false);
      labels.C.show(false);
      return;
    }

    crossLine.set(state.A, state.aim).show(true);
    statementLines[0].set(state.P, g.B).show(state.showStatement);
    statementLines[1].set(state.Q, g.C).show(state.showStatement);
    radiusSegs[0].set(state.P, g.B).show(true);
    radiusSegs[1].set(state.Q, g.C).show(true);
    touchDots[0].set(g.B).show(true);
    touchDots[1].set(g.C).show(true);

    const on = state.showHint;
    const rP = arcRadius(state.P, g.B, state.A, 17);
    const rB = arcRadius(g.B, state.A, state.P, 11);
    const rQ = arcRadius(state.Q, g.C, state.A, 17);
    const rC = arcRadius(g.C, state.A, state.Q, 11);
    angleArcs[0].set(state.P, g.B, state.A, rP).show(on);
    angleArcs[1].set(state.P, g.B, state.A, rP + 5).show(on);
    angleArcs[2].set(g.B, state.A, state.P, rB).show(on);
    angleArcs[3].set(g.B, state.A, state.P, rB + 5).show(on);
    angleArcs[4].set(state.Q, g.C, state.A, rQ).show(on);
    angleArcs[5].set(state.Q, g.C, state.A, rQ + 5).show(on);
    angleArcs[6].set(g.C, state.A, state.Q, rC).show(on);
    angleArcs[7].set(g.C, state.A, state.Q, rC + 5).show(on);
    setTick(ticks[0], state.P, g.B, 0.5, on);
    setTick(ticks[1], state.P, state.A, 0.5, on);
    setTick(ticks[2], state.Q, g.C, 0.44, on);
    setTick(ticks[3], state.Q, g.C, 0.56, on);
    setTick(ticks[4], state.Q, state.A, 0.44, on);
    setTick(ticks[5], state.Q, state.A, 0.56, on);

    labels.B.set(g.B).show(state.showNames);
    labels.C.set(g.C).show(state.showNames);
  }

  /** Redraw, speak the result and save the position for the player's record. */
  function render(note) {
    geometry = Core.compute(state);
    draw(geometry);
    say((note ? note + " " : "") + statusText(geometry), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; an illegal one leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      say("That spot is not allowed.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  const checkboxes = {
    showNames: document.getElementById("namesBox"),
    showStatement: document.getElementById("statementBox"),
    showHint: document.getElementById("hintBox"),
  };
  for (const key of Object.keys(checkboxes)) {
    const box = checkboxes[key];
    box.checked = state[key];
    box.addEventListener("change", () => {
      apply({ type: "option", key, value: box.checked },
        box.checked ? "Showing " + box.dataset.label + "." : "Hid " + box.dataset.label + ".");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening picture.");
  });

  // Classes use CSS tokens, so a theme flip needs no new colours; redraw anyway
  // to keep the picture in step with the site's themechange event.
  board.onTheme(() => draw(Core.compute(state)));

  render();
})();
