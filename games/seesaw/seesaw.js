"use strict";

/*
 * Browser UI for the See-Saw Lemma. The geometric construction lives in
 * seesaw-core.js; this file only draws it and handles input.
 *
 * Drag O (the center of the semicircle) or X (the point of tangency on the
 * semicircle), or focus either handle and press the arrow keys. The controls
 * match SeeSawPanel: "Show names" toggles the point labels, and the radio
 * group selects Statement 1 (XY bisects angle EYF), Statement 2 (GX = GY),
 * Statement 3 (OE perpendicular to OF), Hint (AE = EX and BF = FX), or Plain.
 */

(() => {
  const C = SeesawCore;
  const statusEl = document.getElementById("status");
  const namesCheck = document.getElementById("namesCheck");
  const overlayInputs = Array.from(document.querySelectorAll('input[name="overlay"]'));
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const highlight = board.layer("highlight");
  const shapes = board.layer("shapes");
  const ticks = board.layer("ticks");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  let state = C.start();

  function say(text) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
  }

  /* Create every SVG element once and update with .set() so focus survives. */
  const baseline = board.line(state.O, { x: state.O.x + 1, y: state.O.y }, "baseline", guides);
  const semicircle = board.el("path", null, "semicircle", shapes);

  // Statement 1 & 3 auxiliary segments (drawn under the main lines, like the applet)
  const segYE = board.segment(state.O, state.X, "aux-line", highlight);
  const segYF = board.segment(state.O, state.X, "aux-line", highlight);
  const segOE = board.segment(state.O, state.X, "aux-line", highlight);
  const segOX = board.segment(state.O, state.X, "aux-line", highlight);
  const segOF = board.segment(state.O, state.X, "aux-line", highlight);

  // Angle arcs for Statement 1 (double arcs at Y for EYX and FYX)
  const arcEYX1 = board.angleArc(state.O, state.X, state.X, 16, "angle-arc", highlight);
  const arcEYX2 = board.angleArc(state.O, state.X, state.X, 20, "angle-arc", highlight);
  const arcFYX1 = board.angleArc(state.O, state.X, state.X, 16, "angle-arc", highlight);
  const arcFYX2 = board.angleArc(state.O, state.X, state.X, 20, "angle-arc", highlight);

  // Right-angle corner for Statement 3 at O between OE and OF
  const rightEOF = board.rightAngle(state.O, state.X, state.X, 10, "right-angle", highlight);

  // Main construction segments
  const segAB = board.segment(state.O, state.X, "main-line", shapes);
  const segEF = board.segment(state.O, state.X, "seesaw-line", shapes);
  const segAE = board.segment(state.O, state.X, "main-line", shapes);
  const segBF = board.segment(state.O, state.X, "main-line", shapes);
  const segAF = board.segment(state.O, state.X, "diag-line", shapes);
  const segBE = board.segment(state.O, state.X, "diag-line", shapes);
  const segXY = board.segment(state.O, state.X, "drop-line", shapes);

  // Tick-mark helper: a small group of parallel perpendicular ticks at midpoint
  function makeTickGroup(count) {
    const lines = Array.from({ length: count }, () =>
      board.segment(state.O, state.X, "tick-mark", ticks));
    return {
      set(p, q) {
        const dx = q.x - p.x, dy = q.y - p.y;
        const len = Math.hypot(dx, dy);
        if (len < 6) {
          this.show(false);
          return;
        }
        const ux = dx / len, uy = dy / len;
        const nx = -uy, ny = ux; // unit normal
        const mx = (p.x + q.x) / 2, my = (p.y + q.y) / 2;
        const spacing = 4;
        const halfLen = 5;
        const startOffset = -((count - 1) * spacing) / 2;
        for (let i = 0; i < count; i++) {
          const off = startOffset + i * spacing;
          const cx = mx + ux * off, cy = my + uy * off;
          lines[i].set(
            { x: cx - nx * halfLen, y: cy - ny * halfLen },
            { x: cx + nx * halfLen, y: cy + ny * halfLen }
          );
          lines[i].show(true);
        }
      },
      show(on) {
        for (const l of lines) l.show(on);
      },
    };
  }

  // Statement 2 ticks (2 ticks on GX and GY)
  const ticksGX = makeTickGroup(2);
  const ticksGY = makeTickGroup(2);
  // Hint ticks (2 ticks on AE, EX; 3 ticks on FX, FB)
  const ticksAE = makeTickGroup(2);
  const ticksEX = makeTickGroup(2);
  const ticksFX = makeTickGroup(3);
  const ticksFB = makeTickGroup(3);

  // Derived point markers
  const dotA = board.point(state.O, "end-dot", 4, markers);
  const dotB = board.point(state.O, "end-dot", 4, markers);
  const dotE = board.point(state.O, "wall-dot", 3.8, markers);
  const dotF = board.point(state.O, "wall-dot", 3.8, markers);
  const dotY = board.point(state.O, "wall-dot", 3.5, markers);
  const dotG = board.point(state.O, "g-dot", 4.6, markers);

  // Point labels
  const pointNames = ["O", "A", "B", "E", "F", "X", "Y", "G"];
  const textLabels = Object.fromEntries(pointNames.map((n) =>
    [n, board.label(state.O, n, "pt-label", 6, -6, labels)]));

  // Moveable handles O and X
  const describe = (p) => `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`;
  const onMove = (p, name) => {
    state = C.movePoint(state, name, p);
    render();
  };
  const handleOpts = (label) => ({
    r: 8.5, step: 4, shift: 12, layer: handles, clamp: C.clampToBoard, describe, onMove,
    label: `${label}. Drag it, or focus it and use the arrow keys to move it.`,
  });
  const handleO = board.handle("O", state.O, handleOpts("Center O"));
  const handleX = board.handle("X", state.X, handleOpts("Point X on the semicircle"));

  function hideAllDerived() {
    semicircle.style.display = "none";
    for (const s of [segYE, segYF, segOE, segOX, segOF, segAB, segEF, segAE, segBF, segAF, segBE, segXY]) {
      s.show(false);
    }
    for (const a of [arcEYX1, arcEYX2, arcFYX1, arcFYX2, rightEOF]) a.show(false);
    for (const t of [ticksGX, ticksGY, ticksAE, ticksEX, ticksFX, ticksFB]) t.show(false);
    for (const d of [dotA, dotB, dotE, dotF, dotY, dotG]) d.show(false);
    for (const n of ["A", "B", "E", "F", "Y", "G"]) textLabels[n].show(false);
  }

  function placeLabel(name, p, dx, dy) {
    const show = state.options.names && Boolean(p);
    textLabels[name].show(show);
    if (show) textLabels[name].set(p, name, dx, dy);
  }

  const deg = (rad) => ((rad * 180) / Math.PI).toFixed(1);
  const num = (v) => v.toFixed(1);

  function render() {
    const g = C.compute(state);
    const overlay = state.options.overlay;

    handleO.set(state.O);
    handleX.set(state.X);
    baseline.set(state.O, { x: state.O.x + 100, y: state.O.y });

    hideAllDerived();

    if (!g.valid) {
      placeLabel("O", state.O, -5, 20);
      placeLabel("X", state.X, 8, -10);
      say("Move X off the horizontal line through O so the tangent meets both vertical walls.");
    } else {
      const s = g.upper ? 1 : -1; // +1 when X is above O (standard upper semicircle)
      // Semicircle from B to A: sweep=0 arches upward (y-down SVG), sweep=1 arches downward
      const sweep = g.upper ? 0 : 1;
      semicircle.setAttribute("d",
        `M ${g.B.x} ${g.B.y} A ${g.R} ${g.R} 0 0 ${sweep} ${g.A.x} ${g.A.y}`);
      semicircle.style.display = "";

      segAB.set(g.A, g.B).show(true);
      segEF.set(g.E, g.F).show(true);
      segAE.set(g.A, g.E).show(true);
      segBF.set(g.B, g.F).show(true);
      segAF.set(g.A, g.F).show(true);
      segBE.set(g.B, g.E).show(true);
      segXY.set(g.X, g.Y).show(true);

      dotA.set(g.A).show(true);
      dotB.set(g.B).show(true);
      dotE.set(g.E).show(true);
      dotF.set(g.F).show(true);
      dotY.set(g.Y).show(true);
      dotG.set(g.G).show(true);

      // Overlays
      if (overlay === "statement1") {
        segYE.set(g.Y, g.E).show(true);
        segYF.set(g.Y, g.F).show(true);
        const rArc = Math.min(20, Math.max(10, g.XY * 0.35));
        arcEYX1.set(g.Y, g.E, g.X, rArc - 3.5).show(true);
        arcEYX2.set(g.Y, g.E, g.X, rArc).show(true);
        arcFYX1.set(g.Y, g.F, g.X, rArc - 3.5).show(true);
        arcFYX2.set(g.Y, g.F, g.X, rArc).show(true);
      } else if (overlay === "statement2") {
        ticksGX.set(g.G, g.X);
        ticksGY.set(g.G, g.Y);
      } else if (overlay === "statement3") {
        segOE.set(g.O, g.E).show(true);
        segOX.set(g.O, g.X).show(true);
        segOF.set(g.O, g.F).show(true);
        rightEOF.set(g.O, g.E, g.F, Math.min(11, Math.max(6, g.R * 0.14))).show(true);
      } else if (overlay === "hint") {
        ticksAE.set(g.A, g.E);
        ticksEX.set(g.E, g.X);
        ticksFX.set(g.F, g.X);
        ticksFB.set(g.F, g.B);
      }

      // Labels (flip vertically if X is dragged below AB)
      placeLabel("O", g.O, -5, s > 0 ? 20 : -13);
      placeLabel("A", g.A, -15, s > 0 ? 18 : -10);
      placeLabel("B", g.B, 7, s > 0 ? 18 : -10);
      placeLabel("E", g.E, -16, s > 0 ? -7 : 16);
      placeLabel("F", g.F, 8, s > 0 ? -7 : 16);
      placeLabel("X", g.X, -4, s > 0 ? -13 : 22);
      placeLabel("Y", g.Y, -4, s > 0 ? 18 : -10);
      placeLabel("G", g.G, 8, 4);

      if (overlay === "statement1") {
        say(`Statement 1: XY bisects ∠EYF — ∠EYX = ${deg(g.angleEYX)}° and ∠FYX = ${deg(g.angleFYX)}°.`);
      } else if (overlay === "statement2") {
        say(`Statement 2: G is the midpoint of XY — GX = ${num(g.GX)}, GY = ${num(g.GY)}, and XY = ${num(g.XY)} (harmonic mean of AE and BF).`);
      } else if (overlay === "statement3") {
        say(`Statement 3: OE is perpendicular to OF — ∠EOF = ${deg(g.angleEOF)}° and radius R = √(AE · BF) = ${num(g.R)}.`);
      } else if (overlay === "hint") {
        say(`Hint: tangents from an outside point match — AE = EX = ${num(g.AE)} and BF = FX = ${num(g.BF)}.`);
      } else {
        say("AF, BE and XY meet at G, the midpoint of XY. Pick a statement or hint below to inspect each property.");
      }
    }

    if (window.Track) {
      window.Track.state({ O: state.O, X: state.X, options: state.options });
    }
  }

  function syncControls() {
    namesCheck.checked = state.options.names;
    for (const input of overlayInputs) {
      input.checked = input.value === state.options.overlay;
    }
  }

  namesCheck.addEventListener("change", () => {
    state = C.setOption(state, "names", namesCheck.checked);
    render();
  });

  for (const input of overlayInputs) {
    input.addEventListener("change", () => {
      if (!input.checked) return;
      state = C.setOption(state, "overlay", input.value);
      render();
    });
  }

  resetBtn.addEventListener("click", () => {
    state = C.start({ names: state.options.names, overlay: state.options.overlay });
    syncControls();
    render();
  });

  syncControls();
  board.onTheme(render);
  render();
})();
