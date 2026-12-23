"use strict";

/*
 * The page for Two Altitudes One Midpoint: drawing and input only. The
 * geometry lives in two-altitudes-one-midpoint-core.js. An SVG board holds
 * triangle ABC with the two altitude lines AE and BD (drawn grey in the
 * applet) and the two thick segments ME and MD from the midpoint M of AB
 * to the feet. The applet's four switches are reproduced: "statement" puts
 * three ticks on ME and MD, "premises" puts two ticks on MA and MB with
 * right-angle marks at E and D, "hint" shows the circle with diameter AB,
 * and "names" labels the points. A, B and C are draggable Geom handles.
 */

(function () {
  const Core = TwoAltitudesOneMidpointCore;
  const statusEl = document.getElementById("status");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    marks: board.layer("marks"),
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

  /* The objects are made once and re-set on every redraw, so a handle keeps
     its keyboard focus while the rest of the picture changes. */
  const hintCircle = board.circle({ x: 180, y: 120 }, 40, "hintcircle", layers.circles);
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", layers.triangle);
  const altitudeA = board.segment(state.A, state.B, "altitude", layers.guides); // A to E
  const altitudeB = board.segment(state.B, state.A, "altitude", layers.guides); // B to D
  const equalE = board.segment(state.A, state.B, "equalseg", layers.marks); // M to E
  const equalD = board.segment(state.B, state.A, "equalseg", layers.marks); // M to D
  const rightE = board.rightAngle(state.A, state.B, state.C, 12, "rightmark", layers.marks);
  const rightD = board.rightAngle(state.A, state.B, state.C, 12, "rightmark", layers.marks);

  // The applet's LineID ticks: three on each of ME and MD for the statement,
  // two on each of MA and MB for the premises. Each tick is a short segment
  // across the marked segment, made once and re-set on every redraw.
  function tickPair(p, q, at, cls) {
    const seg = board.segment(p, q, cls, layers.marks);
    return { seg, at };
  }
  const statementTicks = [
    ...[0.35, 0.5, 0.65].map((t) => tickPair(state.M || state.A, state.A, t, "tick-statement")),
    ...[0.35, 0.5, 0.65].map((t) => tickPair(state.B, state.A, t, "tick-statement")),
  ];
  const premiseTicks = [
    ...[0.4, 0.6].map((t) => tickPair(state.A, state.B, t, "tick-premise")),
    ...[0.4, 0.6].map((t) => tickPair(state.B, state.A, t, "tick-premise")),
  ];

  /** Set one tick across segment p-q at fraction t of its length. */
  function setTick(tick, p, q) {
    const d = Core.sub(q, p);
    const len = Math.hypot(d.x, d.y);
    const c = Core.add(p, Core.mul(d, tick.at));
    if (!len) { tick.seg.set(c, c); return; }
    const half = 6;
    const px = (-d.y / len) * half, py = (d.x / len) * half;
    tick.seg.set({ x: c.x - px, y: c.y - py }, { x: c.x + px, y: c.y + py });
  }

  const footE = board.point(state.A, "footdot", 4, layers.dots);
  const footD = board.point(state.B, "footdot", 4, layers.dots);
  const midDot = board.point(state.A, "middledot", 4.5, layers.dots);

  const labelOffsets = {
    A: [-4, -12], B: [-6, 19], C: [9, 4], M: [-7, -11], E: [8, 15], D: [8, -9],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    labels[name] = board.label(state.A, name, "geom-label point-label",
      labelOffsets[name][0], labelOffsets[name][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 15,
      cls: "geom-handle corner-handle",
      layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q, which) => {
        const inside = {
          x: Math.max(6, Math.min(Core.WIDTH - 6, q.x)),
          y: Math.max(6, Math.min(Core.HEIGHT - 6, q.y)),
        };
        return Core.NAMES.some((other) => other !== which && Core.dist(inside, state[other]) < 12)
          ? state[which] : inside;
      },
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        "Moved corner " + which + " to (" + Math.round(p.x) + ", " + Math.round(p.y) + ")."),
    });
  }

  function statusText() {
    if (geometry.degenerate) {
      return "Put the three corners apart so they make a triangle.";
    }
    const md = Core.dist(geometry.M, geometry.D).toFixed(1);
    const me = Core.dist(geometry.M, geometry.E).toFixed(1);
    return `MD = ${md} and ME = ${me} — the two feet lie on the circle with diameter AB.`;
  }

  function show(shape, on) { shape.show(on); return shape; }
  function showLabel(name, on) { labels[name].show(on && state.showNames); }

  function draw() {
    geometry = Core.compute(state);
    triangle.set([state.A, state.B, state.C]);
    for (const name of Core.NAMES) handles[name].set(state[name]);

    if (geometry.degenerate) {
      for (const shape of [hintCircle, altitudeA, altitudeB, equalE, equalD,
        rightE, rightD, footE, footD, midDot,
        ...statementTicks.map((t) => t.seg), ...premiseTicks.map((t) => t.seg)]) show(shape, false);
      for (const name of Object.keys(labels)) showLabel(name, false);
      return;
    }

    const { M, E, D, radius } = geometry;
    hintCircle.set(M, radius).show(state.showHint);
    altitudeA.set(state.A, E).show(true);
    altitudeB.set(state.B, D).show(true);
    equalE.set(M, E).show(true);
    equalD.set(M, D).show(true);

    rightE.set(E, state.C, state.A, 12).show(state.showPremises);
    rightD.set(D, state.C, state.B, 12).show(state.showPremises);

    setTick(statementTicks[0], M, E); setTick(statementTicks[1], M, E); setTick(statementTicks[2], M, E);
    setTick(statementTicks[3], M, D); setTick(statementTicks[4], M, D); setTick(statementTicks[5], M, D);
    for (const tick of statementTicks) tick.seg.show(state.showStatement);

    setTick(premiseTicks[0], M, state.A); setTick(premiseTicks[1], M, state.A);
    setTick(premiseTicks[2], M, state.B); setTick(premiseTicks[3], M, state.B);
    for (const tick of premiseTicks) tick.seg.show(state.showPremises);

    footE.set(E).show(true);
    footD.set(D).show(true);
    midDot.set(M).show(true);

    const where = { A: state.A, B: state.B, C: state.C, M, E, D };
    for (const name of Object.keys(labels)) {
      labels[name].set(where[name]);
      showLabel(name, true);
    }
  }

  /** Redraw, speak the result and save the position for the player's record. */
  function render() {
    draw();
    say(statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; an illegal one leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      if (m && m.type === "point") handles[m.name].set(state[m.name]);
      say("That spot is too close to another corner.");
      return false;
    }
    state = next;
    render();
    if (note) say(note, Core.result(state));
    return true;
  }

  const checkboxes = {
    showStatement: document.getElementById("statementBox"),
    showPremises: document.getElementById("premisesBox"),
    showHint: document.getElementById("hintBox"),
    showNames: document.getElementById("namesBox"),
  };
  for (const key of Object.keys(checkboxes)) {
    checkboxes[key].checked = state[key];
    checkboxes[key].addEventListener("change", () => {
      apply({ type: "option", key: key, value: checkboxes[key].checked },
        checkboxes[key].checked ? "Showing " + checkboxes[key].dataset.label + "." : "Hid " + checkboxes[key].dataset.label + ".");
    });
  }
  document.getElementById("resetBtn").addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening triangle.");
  });

  // Colours are CSS classes, so a theme flip only needs a redraw of the SVG.
  board.onTheme(() => draw());

  render();
})();
