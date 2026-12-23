"use strict";

/*
 * The page for Nine Point Circle Simple: drawing and input only. The geometry
 * and the four checkbox rules are in nine-point-circle-simple-core.js. The SVG
 * holds the draggable corners A, B, C, the circumcircle, the nine-point circle,
 * the orthocenter/circumcenter line, the optional altitudes and bisectors, and
 * the optional Nikolin hint for the selected corner. Geom handles give mouse,
 * touch and arrow-key movement; the buttons are the panel's checkboxes plus a
 * web-page Reset. There is no win or loss: this is a picture to explore.
 */

(function () {
  const Core = NinePointCircleSimpleCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const buttons = {
    altitudes: document.getElementById("altBtn"),
    bisectors: document.getElementById("bisBtn"),
    hint: document.getElementById("hintBtn"),
    showNames: document.getElementById("namesBtn"),
  };
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();
  let geometry = Core.compute(state);

  /* Back to front: circles, guides, triangle, hint, dots, labels, handles. */
  const layers = {
    circles: board.layer("circles"),
    guides: board.layer("guides"),
    triangle: board.layer("triangle"),
    hint: board.layer("hint"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const here = { x: 180, y: 120 };
  const circumCircle = board.circle(here, 1, "circum-circle", layers.circles);
  const nineCircle = board.circle(here, 1, "nine-circle", layers.circles);
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", layers.triangle);
  const euler = board.segment(here, here, "euler", layers.guides);
  const bisectors = Array.from({ length: 3 }, () =>
    board.segment(here, here, "bisector", layers.guides));
  const altitudes = Array.from({ length: 3 }, () =>
    board.line(here, here, "altitude", layers.guides));
  const hintRays = Array.from({ length: 3 }, () =>
    board.segment(here, here, "hint-ray", layers.hint));
  const hintLines = Array.from({ length: 5 }, () =>
    board.segment(here, here, "hint-line", layers.hint));
  const hintExtended = board.line(here, here, "hint-line", layers.hint);

  const dotClasses = {
    Ha: "foot-dot", Hb: "foot-dot", Hc: "foot-dot",
    Ma: "side-dot", Mb: "side-dot", Mc: "side-dot",
    Sa: "vertex-dot", Sb: "vertex-dot", Sc: "vertex-dot",
    Ka: "reflection-dot", Kb: "reflection-dot", Kc: "reflection-dot",
    D: "reflection-dot", E: "reflection-dot", F: "reflection-dot",
    H: "ortho-dot", N: "center-dot", O: "center-dot",
  };
  const baseDots = ["H", "N", "O"];
  const altitudeDots = ["Ha", "Hb", "Hc"];
  const sideDots = ["Ma", "Mb", "Mc"];
  const dots = {};
  for (const key of Object.keys(dotClasses)) {
    const radius = baseDots.includes(key) ? 4.5 : 3.4;
    dots[key] = board.point(here, dotClasses[key], radius, layers.dots);
  }

  const subscript = (s) => s.replace(/a$/, "ₐ").replace(/b$/, "ᵦ").replace(/c$/, "꜀");
  const labelOffsets = {
    A: [-18, 18], B: [-18, 18], C: [9, 18],
    H: [8, -9], N: [8, -9], O: [8, -9],
    Ha: [7, 14], Hb: [7, 14], Hc: [7, 14],
    Ma: [7, 14], Mb: [7, -9], Mc: [-22, -9],
    Sa: [7, -9], Sb: [-25, -9], Sc: [7, -9],
    Ka: [7, -9], Kb: [-25, -9], Kc: [7, -9],
    D: [7, -9], E: [7, -9], F: [7, -9],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    labels[key] = board.label(here, subscript(key), "geom-label point-label",
      labelOffsets[key][0], labelOffsets[key][1], layers.labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 10, step: 3, shift: 12, cls: "geom-handle corner-handle", layer: layers.handles,
      label: "Corner " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (p) => ({
        x: Core.clamp(p.x, 8, state.width - 8),
        y: Core.clamp(p.y, 8, state.height - 8),
      }),
      onMove: (p, which) => apply({ type: "point", name: which, point: p },
        "Moved corner " + which + " to (" + Math.round(p.x) + ", " + Math.round(p.y) + ")."),
    });
    // Pointer-down selects the corner for the hint, as in the applet's
    // mousePressed. Geom captures the pointer on the SVG, so this must be a
    // pointerdown on the handle itself rather than a click on the root.
    // Keyboard users get the same with A/B/C below.
    handles[name].node.addEventListener("pointerdown", () => {
      apply({ type: "selected", name }, state.hint ? "Hint for corner " + name + "." : "");
    });
  }

  /** The shared status line. "done" marks an explored illustration, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(g) {
    if (g.degenerate) return "Move the corners apart: a flat triangle has no nine-point circle.";
    const parts = ["N is at (" + Math.round(g.N.x) + ", " + Math.round(g.N.y) + ") with radius "
      + g.r.toFixed(1) + "; the circumradius is " + g.R.toFixed(1)
      + ", so r is half of R and HN equals NO."];
    if (state.altitudes) parts.push("The three altitudes are drawn.");
    if (state.bisectors) parts.push("Lines from O to the side midpoints show the bisectors.");
    if (state.hint) {
      parts.push(state.selected
        ? "Hint for corner " + state.selected + ": N joined to its altitude foot, H-midpoint and side midpoint, with the antipode and reflected point drawn."
        : "Hint on: click a corner, or focus it and press A, B or C, to choose its proof step.");
    }
    if (state.showNames) parts.push("Names are shown.");
    return parts.join(" ");
  }

  function render() {
    geometry = Core.compute(state);
    const g = geometry;
    const live = !g.degenerate && Core.finite(g.circle) && Number.isFinite(g.circle.r)
      && g.circle.r < 4000 && Number.isFinite(g.R) && g.R < 8000;

    triangle.set([state.A, state.B, state.C]);
    for (const name of Core.NAMES) handles[name].set(state[name]);

    nineCircle.show(live);
    if (live) nineCircle.set(g.circle, g.circle.r);
    const showCircum = live && (state.bisectors || state.hint);
    circumCircle.show(showCircum);
    if (showCircum) circumCircle.set(g.O, g.R);

    euler.show(live);
    if (live) euler.set(g.O, g.H);

    const bisectorEnds = [g.Ma, g.Mb, g.Mc];
    for (let i = 0; i < bisectors.length; i++) {
      const ok = live && state.bisectors && Core.finite(bisectorEnds[i]);
      bisectors[i].show(ok);
      if (ok) bisectors[i].set(g.O, bisectorEnds[i]);
    }
    const altitudeEnds = [g.H, g.H, g.H];
    for (let i = 0; i < altitudes.length; i++) {
      const start = [g.A, g.B, g.C][i];
      const ok = live && state.altitudes && Core.finite(start) && Core.finite(altitudeEnds[i]);
      altitudes[i].show(ok);
      if (ok) altitudes[i].set(start, altitudeEnds[i]);
    }

    const hint = live && state.hint && g.hints[state.selected];
    for (let i = 0; i < hintRays.length; i++) {
      const piece = hint && hint.rays[i];
      const ok = Boolean(piece) && Core.finite(piece[0]) && Core.finite(piece[1]);
      hintRays[i].show(ok);
      if (ok) hintRays[i].set(piece[0], piece[1]);
    }
    for (let i = 0; i < hintLines.length; i++) {
      const piece = hint && hint.lines[i];
      const ok = Boolean(piece) && Core.finite(piece[0]) && Core.finite(piece[1]);
      hintLines[i].show(ok);
      if (ok) hintLines[i].set(piece[0], piece[1]);
    }
    const extended = hint && hint.extended;
    const showExtended = Boolean(extended) && extended.every(Core.finite);
    hintExtended.show(showExtended);
    if (showExtended) hintExtended.set(extended[0], extended[2]);

    const shown = new Set(baseDots);
    if (state.altitudes) for (const key of altitudeDots) shown.add(key);
    if (state.bisectors) for (const key of sideDots) shown.add(key);
    if (hint) for (const key of hint.dots) shown.add(key);
    const positions = { ...state, ...g.dots, A: state.A, B: state.B, C: state.C };
    for (const key of Object.keys(dots)) {
      const ok = live && shown.has(key) && Core.finite(positions[key]);
      dots[key].show(ok);
      if (ok) dots[key].set(positions[key]);
    }

    for (const key of Object.keys(labels)) {
      const ok = state.showNames && live && Core.finite(positions[key])
        && (["A", "B", "C", "H", "N", "O"].includes(key) || shown.has(key));
      labels[key].show(ok);
      if (ok) labels[key].set(positions[key]);
    }

    say(statusText(g), Core.result(state));
    // The position, for the player's record and the tutor, in board units.
    if (window.Track) window.Track.state(state);
  }

  /** Apply one core move; an illegal one leaves the picture as it was. */
  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) return false;
    state = next;
    render();
    syncControls();
    if (note) say(note + " " + statusText(geometry), Core.result(state));
    return true;
  }

  function syncControls() {
    for (const key of Core.OPTIONS) {
      buttons[key].setAttribute("aria-pressed", String(state[key]));
    }
    buttons.showNames.textContent = state.showNames ? "Hide names" : "Show names";
  }

  for (const key of Core.OPTIONS) {
    buttons[key].addEventListener("click", () => {
      const turningOn = !state[key];
      const note = {
        altitudes: turningOn ? "Altitudes drawn." : "Altitudes hidden.",
        bisectors: turningOn ? "Perpendicular bisectors drawn." : "Bisectors hidden.",
        hint: turningOn ? "Hint on: choose a corner to see its proof step." : "Hint hidden.",
        showNames: turningOn ? "Names shown." : "Names hidden.",
      }[key];
      apply({ type: "option", key, value: turningOn }, note);
    });
  }
  newBtn.addEventListener("click", () => apply({ type: "reset" }, "Back to the opening triangle."));

  // Keyboard shortcuts mirror the panel's buttons and the applet's corner
  // selection. The corner handles keep their own arrow-key movement.
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "a" || k === "b" || k === "c") {
      apply({ type: "selected", name: k.toUpperCase() },
        state.hint ? "Hint for corner " + k.toUpperCase() + "." : "");
    } else if (k === "1" || k === "2" || k === "3" || k === "n" || k === "r") {
      const key = { 1: "altitudes", 2: "bisectors", 3: "hint", n: "showNames" }[k];
      if (key) buttons[key].click();
      else newBtn.click();
    }
  });

  // Colours live in CSS classes, so a theme flip needs only a redraw.
  board.onTheme(render);
  syncControls();
  render();
})();
