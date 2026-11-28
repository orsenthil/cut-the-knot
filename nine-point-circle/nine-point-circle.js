"use strict";

/*
 * The page for Nine Point Circle: drawing and input only. The geometry is in
 * nine-point-circle-core.js. The SVG holds three draggable corners A, B, C,
 * their altitudes, the nine-point circle, one of the applet's three highlighted
 * rectangles and the nine named points. Geom handles give mouse, touch and
 * arrow-key movement; Reset, the three rectangle buttons and Show names are
 * the panel's controls. There is no win or loss: this is a picture to explore.
 */

(function () {
  const Core = NinePointCircleCore;
  const board = Geom.board("board");
  const statusEl = document.getElementById("status");
  const rectButtons = {
    Ar: document.getElementById("rectA"),
    Br: document.getElementById("rectB"),
    Cr: document.getElementById("rectC"),
  };
  const namesBtn = document.getElementById("namesBtn");
  const newBtn = document.getElementById("newBtn");

  let state = Core.start();
  let geometry = Core.compute(state);

  /* Painted back to front: circle, altitudes, rectangle sides + diagonals,
     triangle, dots, labels, then the focusable corner handles. */
  const layers = {
    circle: board.layer("circle"),
    altitudes: board.layer("altitudes"),
    rectangle: board.layer("rectangle"),
    triangle: board.layer("triangle"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  const here = { x: 180, y: 120 };
  const circle = board.circle(here, 1, "nine-circle", layers.circle);
  const triangle = board.polygon([state.A, state.B, state.C], "triangle", layers.triangle);
  const altitudeLines = Array.from({ length: 12 }, () =>
    board.segment(here, here, "altitude", layers.altitudes));

  const rectLines = {};
  for (const key of Core.RECTANGLES) {
    rectLines[key] = {
      sides: Array.from({ length: 4 }, () => board.segment(here, here, "rect-side", layers.rectangle)),
      diagonals: Array.from({ length: 2 }, () => board.segment(here, here, "rect-diagonal", layers.rectangle)),
    };
  }

  const dotClasses = {
    Ha: "foot-dot", Hb: "foot-dot", Hc: "foot-dot",
    Ma: "mid-dot", Mb: "mid-dot", Mc: "mid-dot",
    Hma: "vertex-mid-dot", Hmb: "vertex-mid-dot", Hmc: "vertex-mid-dot",
    H: "ortho-dot", N: "center-dot",
  };
  const dots = {};
  for (const key of Object.keys(dotClasses)) {
    dots[key] = board.point(here, dotClasses[key], key === "N" ? 5 : 3.6, layers.dots);
  }

  const labelOffsets = {
    A: [-18, 18], B: [-18, 18], C: [9, 18],
    H: [8, -9], N: [8, -9],
    Ha: [7, 14], Hb: [7, 14], Hc: [7, 14],
    Ma: [7, 14], Mb: [7, -9], Mc: [-22, -9],
    Hma: [7, -9], Hmb: [-25, -9], Hmc: [7, -9],
  };
  const labels = {};
  for (const key of Object.keys(labelOffsets)) {
    const text = key.length === 2
      ? key[0] + (key[1] === "a" ? "ₐ" : key[1] === "b" ? "ᵦ" : "c" === key[1] ? "꜀" : key[1])
      : key;
    labels[key] = board.label(here, text, "geom-label point-label",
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
  }

  /** The shared status line. "done" marks an explored illustration, never a win. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function statusText(g) {
    if (g.degenerate) return "Move the corners apart: a flat triangle has no nine-point circle.";
    const which = Core.RECTANGLES.find((key) => state[key]) || "none";
    const label = which === "none" ? "No rectangle" : "Rectangle " + which[0];
    return label + " is highlighted. The centre is at (" + Math.round(g.N.x) + ", "
      + Math.round(g.N.y) + ") with radius " + g.r.toFixed(1)
      + "; all nine marked points lie on that circle.";
  }

  function render() {
    geometry = Core.compute(state);
    const g = geometry;
    const live = !g.degenerate && Core.finite(g.circle) && Number.isFinite(g.circle.r)
      && g.circle.r < 4000;

    triangle.set([state.A, state.B, state.C]);
    for (const name of Core.NAMES) handles[name].set(state[name]);
    circle.show(live);
    if (live) circle.set(g.circle, g.circle.r);

    for (let i = 0; i < altitudeLines.length; i++) {
      const piece = g.altitudes[i];
      const ok = live && Core.finite(piece[0]) && Core.finite(piece[1]);
      altitudeLines[i].show(ok);
      if (ok) altitudeLines[i].set(piece[0], piece[1]);
    }

    for (const key of Core.RECTANGLES) {
      const on = live && state[key];
      const rect = g.rectangles[key];
      const all = [...rect.sides, ...rect.diagonals];
      const shapes = [...rectLines[key].sides, ...rectLines[key].diagonals];
      for (let i = 0; i < shapes.length; i++) {
        const ok = on && Core.finite(all[i][0]) && Core.finite(all[i][1]);
        shapes[i].show(ok);
        if (ok) shapes[i].set(all[i][0], all[i][1]);
      }
    }

    for (const key of Object.keys(dots)) {
      const p = g.dots[key];
      const ok = live && Core.finite(p);
      dots[key].show(ok);
      if (ok) dots[key].set(p);
    }

    const allLabels = { A: state.A, B: state.B, C: state.C, ...g.dots };
    for (const key of Object.keys(labels)) {
      labels[key].show(state.showNames && Core.finite(allLabels[key]));
      if (Core.finite(allLabels[key])) labels[key].set(allLabels[key]);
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
    if (note) say(note, Core.result(state));
    return true;
  }

  function syncControls() {
    for (const key of Core.RECTANGLES) {
      rectButtons[key].setAttribute("aria-pressed", String(state[key]));
    }
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    namesBtn.textContent = state.showNames ? "Hide names" : "Show names";
  }

  for (const key of Core.RECTANGLES) {
    rectButtons[key].addEventListener("click", () => {
      apply({ type: "rectangle", name: key, value: true },
        "Highlighting the rectangle for corner " + key[0] + ".");
      syncControls();
    });
  }
  namesBtn.addEventListener("click", () => {
    const turningOn = !state.showNames;
    apply({ type: "option", key: "showNames", value: turningOn },
      turningOn ? "Names shown: the nine points, H and N." : "Names hidden.");
    syncControls();
  });
  newBtn.addEventListener("click", () => {
    apply({ type: "reset" }, "Back to the opening triangle.");
    syncControls();
  });

  // Keyboard shortcuts mirror the panel's buttons; the corner handles keep
  // their own arrow-key movement and focus, as in Geom.
  document.addEventListener("keydown", (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    const k = e.key.toLowerCase();
    if (k === "1" || k === "2" || k === "3") {
      rectButtons[Core.RECTANGLES[Number(k) - 1]].click();
    } else if (k === "n") {
      namesBtn.click();
    } else if (k === "r") {
      newBtn.click();
    }
  });

  // Colours live in CSS classes, so a theme flip needs only a redraw.
  board.onTheme(render);
  syncControls();
  render();
})();
