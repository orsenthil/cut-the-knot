"use strict";

/*
 * The page for Monge's three-circles theorem: drawing and input only. The
 * geometry is in monge-theorem-core.js. The SVG holds the three circles, one
 * selected tangent from each pair (plus the other tangent, faint), the
 * triangle A'B'C' they form, the bisectors through the circle centres, the
 * point I' where they meet, and the line through X, Y, Z. Six dots move with
 * mouse, touch or the arrow keys; the three checkboxes and Reset mirror the
 * applet's panel. This is an illustration: it is never won or lost.
 */

(function () {
  const Core = MongeTheoremCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const btn = (id) => document.getElementById(id);
  const namesBtn = btn("namesBtn"), lineBtn = btn("lineBtn"), hintBtn = btn("hintBtn");
  const resetBtn = btn("resetBtn");

  let state = Core.start();

  const circlesLayer = board.layer("circles");
  const guides = board.layer("guides");
  const tangentLayer = board.layer("tangents");
  const axisLayer = board.layer("axis");
  const marks = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  /* Every object is made once; a redraw only changes its geometry. */
  const circles = [0, 1, 2].map(() => board.circle(state.A, 1, "given-circle", circlesLayer));
  const radiusSpokes = [0, 1, 2].map(() =>
    board.segment(state.A, state.RA, "radius-spoke", guides));
  const centreSides = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "centre-side", guides));
  const otherTangents = [0, 1, 2].map(() =>
    board.line(state.A, state.B, "other-tangent", guides));
  const chosenTangents = [0, 1, 2].map(() =>
    board.line(state.A, state.B, "chosen-tangent", tangentLayer));
  const tangentSides = [0, 1, 2].map(() =>
    board.segment(state.A, state.B, "tangent-side", tangentLayer));
  const bisectors = [0, 1, 2].map(() =>
    board.line(state.A, state.B, "bisector", guides));
  const bisectorArcs = [0, 1, 2].map(() =>
    board.angleArc(state.A, state.B, state.C, 15, "bisector-arc", marks));
  const mongeLine = board.line(state.A, state.B, "monge-line", axisLayer);

  const keyPoints = ["A1", "B1", "C1", "X", "Y", "Z", "I"];
  const labelFor = { A1: "A'", B1: "B'", C1: "C'", X: "X", Y: "Y", Z: "Z", I: "I'" };
  const dotOffset = { A1: [-25, -13], B1: [-25, -13], C1: [-25, -13],
    X: [-19, 20], Y: [-19, 20], Z: [-19, 20], I: [-24, -13] };
  const dots = {}, labelEls = {};
  for (const key of keyPoints) {
    dots[key] = board.point(state.A, "special-dot", 5, marks);
    labelEls[key] = board.label(state.A, labelFor[key], "point-label",
      dotOffset[key][0], dotOffset[key][1], labelsLayer);
  }
  for (const key of ["A", "B", "C"]) {
    labelEls[key] = board.label(state.A, key, "point-label special-label", -24, -14, labelsLayer);
  }

  /** Clip a line to the viewBox; a Monge line can lie entirely off-board. */
  function clippedEnds(p, q) {
    const dx = q.x - p.x, dy = q.y - p.y;
    const v = board.viewBox;
    let lo = -Infinity, hi = Infinity;
    const slab = (start, delta, min, max) => {
      if (Math.abs(delta) < 1e-12) return start >= min && start <= max;
      let a = (min - start) / delta, b = (max - start) / delta;
      if (a > b) { const t = a; a = b; b = t; }
      lo = Math.max(lo, a); hi = Math.min(hi, b);
      return true;
    };
    if (!slab(p.x, dx, v.x, v.x + v.width) || !slab(p.y, dy, v.y, v.y + v.height)) return null;
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo > hi) return null;
    return [{ x: p.x + dx * lo, y: p.y + dy * lo }, { x: p.x + dx * hi, y: p.y + dy * hi }];
  }

  /** The shared status line: "done" is the record's finished marker, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function showPoint(key, on, at) {
    dots[key].show(on);
    labelEls[key].show(on && state.options.names);
    if (on && Core.finitePoint(at)) {
      dots[key].set(at);
      labelEls[key].set(at);
    }
  }

  function render() {
    const g = Core.geometry(state);
    const cs = g.circles;
    const o = state.options;

    for (let i = 0; i < 3; i++) {
      circles[i].set(cs[i].center, Math.max(cs[i].radius, 0.1));
      labelEls["ABC"[i]].set(cs[i].center);
      labelEls["ABC"[i]].show(o.names);
      radiusSpokes[i].show(o.hint);
      radiusSpokes[i].set(cs[i].center, state[["RA", "RB", "RC"][i]]);
    }

    const centrePairs = [[0, 1], [1, 2], [2, 0]];
    for (let i = 0; i < 3; i++) {
      const [u, v] = centrePairs[i];
      centreSides[i].show(o.hint);
      centreSides[i].set(cs[u].center, cs[v].center);

      const pair = g.pairs[i];
      const other = pair.lines && pair.lines.find((l) => l !== pair.one) || pair.lines && pair.lines[0];
      otherTangents[i].show(Boolean(other && Core.finitePoint(other.m_1)));
      if (other) otherTangents[i].set(other.m_1, other.m_2);
      chosenTangents[i].show(Boolean(pair.one && Core.finitePoint(pair.one.m_1)));
      if (pair.one) chosenTangents[i].set(pair.one.m_1, pair.one.m_2);
    }

    const corners = [g.A1, g.B1, g.C1];
    // The chosen tangent of pair 0 (AB) joins A'B', of pair 1 (BC) joins B'C',
    // and of pair 2 (CA) joins C'A'.
    const cornerPairs = [[0, 1], [1, 2], [2, 0]];
    for (let i = 0; i < 3; i++) {
      const a = corners[cornerPairs[i][0]], b = corners[cornerPairs[i][1]];
      tangentSides[i].show(Boolean(Core.finitePoint(a) && Core.finitePoint(b)));
      if (Core.finitePoint(a) && Core.finitePoint(b)) tangentSides[i].set(a, b);
    }

    for (let i = 0; i < 3; i++) {
      const corner = corners[i], centre = cs[i].center;
      bisectors[i].show(o.hint && Core.finitePoint(corner) && Core.finitePoint(g.I));
      if (Core.finitePoint(corner)) bisectors[i].set(centre, corner);
      const pair = [g.pairs[0], g.pairs[0], g.pairs[1]][i];
      const t = pair && pair.one;
      bisectorArcs[i].show(o.hint && Boolean(t && Core.finitePoint(corner)));
      if (t && Core.finitePoint(corner)) bisectorArcs[i].set(corner, t.m_1, centre, 15);
    }

    const finite = [g.X, g.Y, g.Z].filter((p) => Core.finitePoint(p));
    const ends = finite.length >= 2 ? clippedEnds(finite[0], finite[1]) : null;
    mongeLine.show(o.line && Boolean(ends));
    if (ends) mongeLine.set(ends[0], ends[1]);

    showPoint("A1", Core.finitePoint(g.A1), g.A1);
    showPoint("B1", Core.finitePoint(g.B1), g.B1);
    showPoint("C1", Core.finitePoint(g.C1), g.C1);
    showPoint("X", Core.finitePoint(g.X), g.X);
    showPoint("Y", Core.finitePoint(g.Y), g.Y);
    showPoint("Z", Core.finitePoint(g.Z), g.Z);
    showPoint("I", o.hint && Core.finitePoint(g.I), g.I);

    say(Core.describe(state), state.explored ? "done" : null);
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handles = {};
  const names = { A: "A", RA: "A", B: "B", RB: "B", C: "C", RC: "C" };
  for (const key of Core.legalMoves()) {
    handles[key] = board.handle(key, state[key], {
      r: 8, step: 4, shift: 16, layer: handlesLayer,
      cls: key.length === 1 ? "geom-handle centre-handle" : "geom-handle radius-handle",
      clamp: Core.clampPoint,
      label: `${key.length === 1 ? "Centre" : "Radius dot"} ${names[key]}. ` +
        "Drag it with a mouse or finger, or focus it and use the arrow keys.",
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => { state = Core.withPoint(state, key, p); render(); },
    });
  }

  function syncHandles() {
    for (const key of Core.legalMoves()) handles[key].set(state[key]);
  }

  function syncButtons() {
    for (const [id, name] of [["namesBtn", "names"], ["lineBtn", "line"], ["hintBtn", "hint"]]) {
      const on = state.options[name];
      btn(id).setAttribute("aria-pressed", String(on));
      btn(id).textContent = (on ? "Hide " : "Show ") + name;
    }
  }

  function reset() {
    state = Core.reset(state);
    syncHandles();
    syncButtons();
    render();
    handles.A.node.focus();
  }

  function toggle(name) {
    state = Core.setOption(state, name, !state.options[name]);
    syncButtons();
    render();
  }

  resetBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () => toggle("names"));
  lineBtn.addEventListener("click", () => toggle("line"));
  hintBtn.addEventListener("click", () => toggle("hint"));

  document.addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    else if (key === "n") toggle("names");
    else if (key === "l") toggle("line");
    else if (key === "h") toggle("hint");
  });

  board.onTheme(render);
  syncButtons();
  render();
})();
