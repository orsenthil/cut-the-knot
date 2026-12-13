"use strict";

/*
 * The page for Three Circles And Ceva: drawing and input only; the
 * mathematics is in three-circles-and-ceva-core.js. The SVG holds three
 * circles, the triangle of their centres, the crossings D, E, F of each pair's
 * internal tangents, the three lines from a centre to the opposite crossing,
 * and (when the three lines meet) their meeting point K. Six dots can be
 * dragged: the three centres and one point on each circle that sets its radius.
 */

(function () {
  const Core = ThreeCirclesAndCevaCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const tangentsBtn = document.getElementById("tangentsBtn");
  const meetingBtn = document.getElementById("meetingBtn");

  const view = board.viewBox;
  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 12, view.x + view.width - 12),
    y: Geom.clamp(p.y, view.y + 12, view.y + view.height - 12),
  });
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(3) : "\u2014");

  let state = Core.start();

  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const marks = board.layer("marks");
  const handlesLayer = board.layer("handles");

  const names = ["A", "B", "C"];
  const edgeKeys = ["A2", "B2", "C2"];
  const subs = ["a", "b", "c"];

  const sides = [0, 1, 2].map(() => board.segment(state.A, state.B, "tri-side", guides));
  const radiusLines = [0, 1, 2].map((i) =>
    board.segment(state[names[i]], state[edgeKeys[i]], "radius-line", guides));
  const circles = [0, 1, 2].map((i) =>
    board.circle(state[names[i]], 1, "cell-circle circle-" + subs[i], shapes));
  const cevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian", shapes));
  const tangentEls = [0, 1, 2].map(() =>
    [0, 1].map(() => board.line(state.A, state.B, "tangent-line", guides)));

  const crossingDots = [0, 1, 2].map(() => board.point(state.A, "crossing-dot", 4.5, marks));
  const crossingLabels = ["D", "E", "F"].map((t) =>
    board.label(state.A, t, "glabel side-label", 8, -9, marks));
  const meetingDot = board.point(state.A, "meeting-dot", 6, marks);
  const meetingLabel = board.label(state.A, "K", "glabel meeting-label", 10, -10, marks);
  const centreLabels = [0, 1, 2].map((i) =>
    board.label(state[names[i]], names[i], "glabel", -16, 22, marks));

  const centreHandles = [0, 1, 2].map((i) => board.handle(names[i], state[names[i]], {
    r: 14, step: 4, shift: 16, layer: handlesLayer, clamp: inside,
    label: `Centre of circle ${names[i]}. Drag it, or focus it and use the arrow keys.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, name) => { state = Core.withPoint(state, name, p); render(); },
  }));
  const edgeHandles = [0, 1, 2].map((i) => board.handle(edgeKeys[i], state[edgeKeys[i]], {
    r: 12, step: 3, shift: 12, cls: "geom-handle edge-handle", layer: handlesLayer, clamp: inside,
    label: `A point on circle ${names[i]}. Drag it to change the circle's size, or use the arrow keys.`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, name) => { state = Core.withPoint(state, name, p); render(); },
  }));

  /** Shows a line under the picture; an illustration has no win or loss. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const m = Core.measurements(state);
    const z = m.circles;
    const c = m.cevians;
    const pts = c ? [c.D, c.E, c.F] : [null, null, null];

    for (let i = 0; i < 3; i++) {
      sides[i].set(state[names[i]], state[names[(i + 1) % 3]]);
      radiusLines[i].set(state[names[i]], state[edgeKeys[i]]);
      circles[i].set(z[i].c, z[i].r);
    }

    for (let p = 0; p < 3; p++) {
      const lines = m.tangents[p];
      for (let q = 0; q < 2; q++) {
        const on = Boolean(state.showTangents && lines);
        tangentEls[p][q].show(on);
        if (on) tangentEls[p][q].set(lines[q].a, lines[q].b);
      }
    }

    cevians.forEach((el, i) => {
      el.show(Boolean(c));
      if (c) el.set(state[names[i]], pts[i]);
    });
    crossingDots.forEach((dot, i) => {
      dot.show(Boolean(pts[i]));
      crossingLabels[i].show(Boolean(pts[i]));
      if (pts[i]) { dot.set(pts[i]); crossingLabels[i].set(pts[i]); }
    });

    const showK = Boolean(c && c.K) && state.showMeeting;
    meetingDot.show(showK);
    meetingLabel.show(showK);
    if (showK) { meetingDot.set(c.K); meetingLabel.set(c.K); }

    tangentsBtn.setAttribute("aria-pressed", String(state.showTangents));
    tangentsBtn.textContent = state.showTangents ? "Hide tangent lines" : "Show tangent lines";
    meetingBtn.setAttribute("aria-pressed", String(state.showMeeting));
    meetingBtn.textContent = state.showMeeting ? "Hide meeting point" : "Show meeting point";

    if (!m.separated) {
      say("The circles touch or overlap. Move them apart so every pair lies outside the other, and the tangents come back.");
    } else if (m.ratios && m.product !== null) {
      const r = m.ratios.measured;
      say(`Radii ${fmt(z[0].r)}, ${fmt(z[1].r)}, ${fmt(z[2].r)}. ` +
        `BD/DC = ${fmt(r.BD_DC)}, CE/EA = ${fmt(r.CE_EA)}, AF/FB = ${fmt(r.AF_FB)}; ` +
        `their product is ${fmt(m.product)}.`);
    } else {
      say("One circle has no size: drag its dot away from its centre.");
    }

    for (const h of centreHandles.concat(edgeHandles)) h.set(state[h.name]);

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  function reset() {
    state = Core.start();
    render();
    centreHandles[0].node.focus();
  }

  function toggleTangents() {
    state = Core.withOption(state, "showTangents", !state.showTangents);
    render();
  }

  function toggleMeeting() {
    state = Core.withOption(state, "showMeeting", !state.showMeeting);
    render();
  }

  newBtn.addEventListener("click", reset);
  tangentsBtn.addEventListener("click", toggleTangents);
  meetingBtn.addEventListener("click", toggleMeeting);
  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "t" || e.key === "T") toggleTangents();
    if (e.key === "m" || e.key === "M") toggleMeeting();
  });

  board.onTheme(render);
  render();
})();
