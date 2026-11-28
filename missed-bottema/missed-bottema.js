"use strict";

/*
 * The page for Missed Bottema: drawing and input only. The geometry lives in
 * missed-bottema-core.js. The SVG shows the triangle ABC, the three equilateral
 * triangles on its sides, the centre M' of the one on AB, and the two segments
 * from M' to A' and B'. Dragging A, B or C recomputes everything; the two
 * buttons mirror the applet's "names" and "hint" checkboxes.
 */

(function () {
  const Core = MissedBottemaCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const checkBtn = document.getElementById("checkBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const round = (v) => Math.round(v * 10) / 10;

  let state = Core.start();
  let confirmed = false;

  const flankLayer = board.layer("flanks");
  const answerLayer = board.layer("answer");
  const markLayer = board.layer("marks");
  const hintLayer = board.layer("hint");
  const handleLayer = board.layer("handles");

  /* Every object is made once; a redraw only changes its geometry. */
  const flanks = [
    board.polygon([state.A, state.B, state.C], "flank flank-a", flankLayer),
    board.polygon([state.A, state.B, state.C], "flank flank-b", flankLayer),
    board.polygon([state.A, state.B, state.C], "flank flank-c", flankLayer),
  ];
  const outline = board.polygon([state.A, state.B, state.C], "triangle-outline", flankLayer);
  const arms = [
    board.segment(state.A, state.B, "answer-arm", answerLayer),
    board.segment(state.A, state.B, "answer-arm", answerLayer),
  ];
  const dots = [
    board.point(state.A, "apex-dot", 5, markLayer),
    board.point(state.A, "apex-dot", 5, markLayer),
    board.point(state.A, "apex-dot", 5, markLayer),
    board.point(state.A, "centre-dot", 6, markLayer),
  ];
  const labels = [
    board.label(state.A, "A", "glabel", -18, 22, markLayer),
    board.label(state.B, "B", "glabel", 8, 22, markLayer),
    board.label(state.C, "C", "glabel", 6, -10, markLayer),
    board.label(state.A, "A'", "glabel prime", 8, -10, markLayer),
    board.label(state.A, "B'", "glabel prime", -30, -10, markLayer),
    board.label(state.A, "C'", "glabel prime", 8, -8, markLayer),
    board.label(state.A, "M'", "glabel centre-label", 8, -10, markLayer),
  ];
  /* LineID(2,4,4) puts evenly spaced cross-strokes on a segment: 3 on the
   * equal arms, 1 on the rays through A and 2 on the rays through B. */
  const ticks = Array.from({ length: 20 }, () =>
    board.segment(state.A, state.B, "hint-tick", hintLayer));
  const arcs = [
    board.angleArc(state.A, state.B, state.C, 20, "hint-arc", hintLayer),
    board.angleArc(state.A, state.B, state.C, 25, "hint-arc", hintLayer),
  ];

  function setTicks(from, index, p, q, count) {
    const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const ux = (q.x - p.x) / len, uy = (q.y - p.y) / len;
    const nx = -uy, ny = ux;
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    for (let i = 0; i < count; i++) {
      const t = (i - (count - 1) / 2) * 4; // the applet's Dw = 4
      const c = { x: mid.x + ux * t, y: mid.y + uy * t };
      from[index + i].set({ x: c.x - nx * 4, y: c.y - ny * 4 },
        { x: c.x + nx * 4, y: c.y + ny * 4 }); // the applet's Dh = 4
    }
  }

  /** Status text is how the player's record sees a finished illustration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const f = Core.figure(state);
    const hidden = f.noDraw;
    /* When Compute refuses to draw, keep every shape at a real point so a
     * redraw cannot hand a null to the SVG helpers. */
    const ap = f.Ap || f.A, bp = f.Bp || f.B, cp = f.Cp || f.C, mp = f.Mp || f.A;

    flanks[0].set([f.A, bp, f.C]);
    flanks[1].set([ap, f.B, f.C]);
    flanks[2].set([f.A, f.B, cp]);
    outline.set([f.A, f.B, f.C]);
    arms[0].set(mp, ap);
    arms[1].set(mp, bp);
    const spots = [ap, bp, cp, mp];
    for (let i = 0; i < dots.length; i++) dots[i].set(spots[i]);

    for (const shape of [...flanks, outline, ...arms, ...dots]) shape.show(!hidden);

    const words = ["A", "B", "C", "A'", "B'", "C'", "M'"];
    const at = [f.A, f.B, f.C, spots[0], spots[1], spots[2], spots[3]];
    for (let i = 0; i < labels.length; i++) {
      labels[i].set(at[i], words[i]);
      labels[i].show(!hidden && (i < 3 || state.showNames));
    }

    const marks = Core.hint(state);
    let tickIndex = 0;
    for (const m of marks) {
      setTicks(ticks, tickIndex, m.p, m.q, m.n);
      tickIndex += m.n;
    }
    for (let i = 0; i < ticks.length; i++) ticks[i].show(!hidden && state.showHint && i < tickIndex);
    for (const arc of arcs) arc.set(mp, ap, bp, arc === arcs[0] ? 20 : 25);
    for (const arc of arcs) arc.show(!hidden && state.showHint);

    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    hintBtn.setAttribute("aria-pressed", String(state.showHint));

    if (hidden) {
      say("Move the three points so that every side is longer than a short step.");
    } else if (confirmed) {
      say(`Checked: A' and B' are both ${round(Core.distance(f.Ap, f.Mp))} from M', and the angle between them is 120°.`, "done");
    } else if (state.showHint) {
      say(`The matching tick marks show the equal arms; the arc at M' is ${round(Core.angleAt(f.Mp, f.Ap, f.Bp))}°.`);
    } else {
      say(`A'M' = ${round(Core.distance(f.Ap, f.Mp))} and B'M' = ${round(Core.distance(f.Bp, f.Mp))}. Drag a point: the angle at M' stays 120°.`);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function movePoint(name, p) {
    state = Core.withPoint(state, name, inside(p));
    confirmed = false;
    render();
  }

  const clampPoint = (p) => inside(p);
  for (const name of ["A", "B", "C"]) {
    board.handle(name, state[name], {
      r: 9, step: 4, shift: 16, layer: handleLayer, clamp: clampPoint,
      label: `Point ${name}. Drag, or focus it and use the arrow keys to move it.`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p) => movePoint(name, p),
    });
  }

  function toggle(name, btn, onText, offText) {
    state = Core.withOption(state, name, !state[name]);
    btn.textContent = state[name] ? onText : offText;
    render();
  }

  function reset() {
    const keep = { showNames: state.showNames, showHint: state.showHint };
    state = Core.start(keep);
    confirmed = false;
    render();
    document.querySelector('#board [aria-label^="Point C."]').focus();
  }

  function checkClaims() {
    const f = Core.figure(state);
    const all = Core.claims(state);
    confirmed = !f.noDraw && Object.values(all).every(Boolean);
    render();
    if (!confirmed) say("Move the points farther apart, then check again.");
  }

  newBtn.addEventListener("click", reset);
  namesBtn.addEventListener("click", () => toggle("showNames", namesBtn, "Hide names", "Show names"));
  hintBtn.addEventListener("click", () => toggle("showHint", hintBtn, "Hide hint", "Show hint"));
  checkBtn.addEventListener("click", checkClaims);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key === "r") reset();
    if (key === "n") toggle("showNames", namesBtn, "Hide names", "Show names");
    if (key === "h") toggle("showHint", hintBtn, "Hide hint", "Show hint");
    if (key === "c") checkClaims();
  });

  board.onTheme(render);
  render();
})();
