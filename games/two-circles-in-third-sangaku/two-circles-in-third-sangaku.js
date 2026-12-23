"use strict";

/*
 * The page for Two Circles In Third Sangaku: drawing and input only; the
 * rules are in two-circles-in-third-sangaku-core.js. The SVG holds the big
 * circle C, its chord L through E and F, the point X on the chord, and the
 * two circles tangent to the chord at X and to C above and below. Three
 * focusable handles move V (the centre), E (an end of the chord) and X
 * (the sliding point); the core keeps X on the chord, as the applet did.
 */

(function () {
  const Core = TwoCirclesInThirdSangakuCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 8, view.x + view.width - 8),
    y: Geom.clamp(p.y, view.y + 8, view.y + view.height - 8),
  });
  const fmt = (v) => (Number.isFinite(v) ? (Math.round(v * 10) / 10).toFixed(1) : "—");
  const ratio3 = (v) => (Number.isFinite(v) ? v.toFixed(3) : "—");
  const finitePt = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);

  let state = Core.start({ width: view.width, height: view.height });

  /* z-order: guides below the shapes, names below the handles. */
  const guidesLayer = board.layer("guides");
  const shapesLayer = board.layer("shapes");
  const marksLayer = board.layer("marks");
  const labelsLayer = board.layer("labels");
  const handlesLayer = board.layer("handles");

  const bigCircle = board.circle(state.V, 10, "big-circle", shapesLayer);
  const upperCircle = board.circle(state.X, 5, "small-circle-a", shapesLayer);
  const lowerCircle = board.circle(state.X, 5, "small-circle-b", shapesLayer);
  const chord = board.line(state.E, state.derived.F, "chord", guidesLayer);
  const pqBar = board.segment(state.derived.P, state.derived.Q, "diameter-line", guidesLayer);
  const rsBar = board.segment(state.derived.Rp, state.derived.Sp, "diameter-line", guidesLayer);
  const rnBar = board.segment(state.derived.Rp, state.derived.N, "aux-line", guidesLayer);
  const msBar = board.segment(state.derived.M, state.derived.Sp, "aux-line", guidesLayer);
  const hintM = board.rightAngle(state.derived.M, state.derived.Rp, state.derived.Sp, 12, "right-angle", marksLayer);
  const hintN = board.rightAngle(state.derived.N, state.derived.Rp, state.derived.Sp, 12, "right-angle", marksLayer);
  const dots = {
    M: board.point(state.derived.M, "dot", 4.5, marksLayer),
    N: board.point(state.derived.N, "dot", 4.5, marksLayer),
    P: board.point(state.derived.P, "dot", 4.5, marksLayer),
    Q: board.point(state.derived.Q, "dot", 4.5, marksLayer),
    Rp: board.point(state.derived.Rp, "dot", 4.5, marksLayer),
    Sp: board.point(state.derived.Sp, "dot", 4.5, marksLayer),
    W: board.point(state.derived.W, "dot", 4.5, marksLayer),
    T: board.point(state.derived.T, "dot-accent", 5, marksLayer),
    F: board.point(state.derived.F, "dot-muted", 4, marksLayer),
  };
  const labelDefs = [
    { key: "V", text: "V", dx: 10, dy: -8, point: () => state.V },
    { key: "E", text: "E", dx: -16, dy: 16, point: () => state.E },
    { key: "X", text: "X", dx: 10, dy: 18, point: () => state.X },
    { key: "Rp", text: "R", dx: -16, dy: -6, point: () => state.derived.Rp },
    { key: "Sp", text: "S", dx: 10, dy: 16, point: () => state.derived.Sp },
    { key: "M", text: "M", dx: -18, dy: -8, point: () => state.derived.M, near: ["Rp", "P", "T"] },
    { key: "P", text: "P", dx: -16, dy: -8, point: () => state.derived.P, near: ["Rp", "T"] },
    { key: "N", text: "N", dx: 10, dy: 14, point: () => state.derived.N, near: ["Sp", "Q", "T"] },
    { key: "Q", text: "Q", dx: 10, dy: 14, point: () => state.derived.Q, near: ["Sp", "T"] },
    { key: "W", text: "W", dx: -18, dy: 16, point: () => state.derived.W, near: ["X"] },
    { key: "T", text: "T", dx: 10, dy: -8, point: () => state.derived.T, near: ["X"] },
  ];
  const labels = labelDefs.map((o) => ({
    ...o,
    node: board.label(o.point(), o.text, "glabel", o.dx, o.dy, labelsLayer),
  }));
  const pointOf = (key) => {
    const def = labelDefs.find((d) => d.key === key);
    return def ? def.point() : null;
  };

  /**
   * Shows the line under the diagram. `kind` is "done" once the player has
   * checked the ratio: that is how the shared record sees an explored
   * illustration. A demonstration has no win or loss.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measure(state);
    const der = state.derived;
    const valid = state.valid && der && der.upper && der.lower;
    const tooClose = Math.hypot(state.V.x - state.E.x, state.V.y - state.E.y) < 1;

    bigCircle.show(!tooClose);
    if (!tooClose) bigCircle.set(state.V, m.R);
    upperCircle.show(valid);
    lowerCircle.show(valid);
    if (valid) {
      upperCircle.set(der.upper, der.upper.radius);
      lowerCircle.set(der.lower, der.lower.radius);
    }
    chord.show(valid);
    pqBar.show(valid);
    rsBar.show(valid);
    rnBar.show(valid);
    msBar.show(valid);
    if (valid) {
      chord.set(state.E, der.F);
      pqBar.set(der.P, der.Q);
      rsBar.set(der.Rp, der.Sp);
      rnBar.set(der.Rp, der.N);
      msBar.set(der.M, der.Sp);
    }
    for (const [key, dot] of Object.entries(dots)) {
      const p = key === "F" ? der.F : der[key];
      const on = valid && finitePt(p);
      dot.show(on);
      if (on) dot.set(p);
    }
    const showHintMarks = valid && state.showHint && finitePt(der.M) && finitePt(der.N);
    hintM.show(showHintMarks);
    hintN.show(showHintMarks);
    if (showHintMarks) {
      hintM.set(der.M, der.Rp, der.Sp, 12);
      hintN.set(der.N, der.Rp, der.Sp, 12);
    }

    // Names, suppressing a label that would sit on top of a neighbour,
    // as the applet's ShowNames does with its 5-pixel tests.
    const placed = [];
    for (const o of labels) {
      const p = o.point();
      let on = state.showNames && valid && finitePt(p);
      if (on && o.near) {
        for (const other of o.near) {
          const q = pointOf(other);
          if (finitePt(q) && Math.hypot(p.x - q.x, p.y - q.y) <= 10) { on = false; break; }
        }
      }
      if (on && placed.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= 10)) on = false;
      o.node.show(on);
      if (on) { o.node.set(p); placed.push(p); }
    }

    handles.V.set(state.V);
    handles.E.set(state.E);
    handles.X.set(state.X);

    if (tooClose) {
      say("Move E away from the centre V; the big circle needs a radius.", null);
    } else if (!valid) {
      say("X has slid outside the big circle, so no small circles fit here. Drag X back onto the chord inside the circle.", null);
    } else if (state.checked && m.holds) {
      say(`Checked: upper radius a = ${fmt(m.a)}, lower radius b = ${fmt(m.b)}, so a/b = ${ratio3(m.ratio)} = (R − d)/(R + d). Slide X along the chord: the ratio stays ${ratio3(m.ratio)}.`, "done");
    } else {
      say(`Upper radius a = ${fmt(m.a)}, lower radius b = ${fmt(m.b)}; a/b = ${ratio3(m.ratio)} and (R − d)/(R + d) = ${ratio3(m.predicted)}.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const handleOptions = {
    r: 10, step: 4, shift: 16, layer: handlesLayer, clamp: inside,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
  };
  function setPoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    render();
  }
  const handles = {
    V: board.handle("V", state.V, {
      ...handleOptions,
      label: "Centre V of the big circle. Drag, or focus and use the arrow keys to move it.",
      onMove: (p) => setPoint("V", p),
    }),
    E: board.handle("E", state.E, {
      ...handleOptions,
      label: "End E of the chord. Drag, or focus and use the arrow keys to move the chord; X follows it.",
      onMove: (p) => setPoint("E", p),
    }),
    X: board.handle("X", state.X, {
      ...handleOptions,
      label: "Point X where the two small circles touch the chord. Drag, or focus and use the arrow keys to slide it along the chord.",
      onMove: (p) => setPoint("X", p),
    }),
  };

  function newGame() {
    state = Core.start({
      width: view.width, height: view.height,
      showNames: state.showNames, showHint: state.showHint,
    });
    render();
  }

  function toggle(kind, btn, onText, offText) {
    state = { ...state, [kind]: !state[kind] };
    const on = state[kind];
    btn.setAttribute("aria-pressed", String(on));
    btn.textContent = on ? onText : offText;
    render();
  }

  function check() {
    state = Core.checkClaim(state);
    render();
    if (!state.checked) say("The radii are not measurable here; move X back inside the circle and check again.", null);
  }

  newBtn.addEventListener("click", newGame);
  namesBtn.addEventListener("click", () => toggle("showNames", namesBtn, "Hide names", "Show names"));
  hintBtn.addEventListener("click", () => toggle("showHint", hintBtn, "Hide hint angles", "Show hint angles"));
  checkBtn.addEventListener("click", check);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") newGame();
    else if (k === "n") namesBtn.click();
    else if (k === "h") hintBtn.click();
    else if (k === "c") check();
  });

  board.onTheme(render);
  render();
})();
