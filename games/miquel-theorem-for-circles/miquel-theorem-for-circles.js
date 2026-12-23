"use strict";

/*
 * Miquel Theorem For Circles — the drawing and input, with all the geometry
 * in miquel-theorem-for-circles-core.js.
 *
 * Six focusable, draggable points sit in a square board. Their six circles
 * are redrawn from the core on every move: the A0B1B2 family in red, the
 * B0A1A2 family in violet. The applet's two yellow dots mark V and W when
 * its CrossCircles test finds them. Geom keeps pointer coordinates in SVG
 * units and leaves keyboard focus on the handle being used.
 */

(function () {
  const Core = MiquelTheoremForCirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const meetBtn = document.getElementById("meetBtn");
  const namesBtn = document.getElementById("namesBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start({});
  let namesOn = true;

  /* Back to front: circles, meeting dots, names, then the handles. */
  const circlesLayer = board.layer("circles");
  const dotsLayer = board.layer("dots");
  const namesLayer = board.layer("names");
  const handlesLayer = board.layer("handles");

  const circlesA = [0, 1, 2].map(() => board.circle(Core.CENTER, 1, "circle-a", circlesLayer));
  const circlesB = [0, 1, 2].map(() => board.circle(Core.CENTER, 1, "circle-b", circlesLayer));
  const vDot = board.point(Core.CENTER, "meet-dot", 6, dotsLayer);
  const wDot = board.point(Core.CENTER, "meet-dot", 6, dotsLayer);

  const SUBSCRIPTS = ["₀", "₁", "₂"];
  const labels = [];
  for (const family of ["A", "B"]) {
    for (let i = 0; i < 3; i++) labels.push(board.label(Core.CENTER, family + SUBSCRIPTS[i],
      "point-label", 0, 0, namesLayer));
  }

  const handleOptions = {
    step: 6, shift: 18, r: 9, layer: handlesLayer,
    clamp: (p) => Core.clampPoint(p),
  };
  const handles = [];
  for (const family of ["A", "B"]) {
    for (let i = 0; i < 3; i++) {
      handles.push(board.handle(family + i, state[family][i], Object.assign({}, handleOptions, {
        cls: "geom-handle handle-" + family.toLowerCase(),
        label: "Point " + family + i + ". Drag it, or focus it and use the arrow keys, to move it.",
        onMove: (p) => {
          state = Core.movePoint(state, family, i, p);
          render();
        },
      })));
    }
  }

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const g = Core.geometry(state);

    for (let i = 0; i < 3; i++) {
      handles[i].set(state.A[i]);
      handles[3 + i].set(state.B[i]);
      for (const [key, shapes] of [["circlesA", circlesA], ["circlesB", circlesB]]) {
        const c = g && g[key][i];
        shapes[i].show(!!c);
        if (c) shapes[i].set(c.c, c.r);
      }
    }

    vDot.show(!!(g && g.V));
    if (g && g.V) vDot.set(g.V);
    wDot.show(!!(g && g.W));
    if (g && g.W) wDot.set(g.W);

    // A label sits just outside the centre, so it follows its point without
    // covering the meeting dots.
    for (let family = 0; family < 2; family++) {
      for (let i = 0; i < 3; i++) {
        const p = family === 0 ? state.A[i] : state.B[i];
        const dx = p.x < Core.CENTER.x ? -18 : 10;
        const dy = p.y < Core.CENTER.y ? -9 : 17;
        labels[family * 3 + i].set(p, (family === 0 ? "A" : "B") + SUBSCRIPTS[i], dx, dy);
      }
    }
    for (const label of labels) label.show(namesOn);

    say(Core.describe(state), state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, explored: state.explored, showNames: namesOn,
        circlesA: g && g.circlesA, circlesB: g && g.circlesB,
        V: g && g.V, W: g && g.W,
      });
    }
  }

  meetBtn.addEventListener("click", () => {
    state = Core.makeConcur(state);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });
  namesBtn.addEventListener("click", () => {
    namesOn = !namesOn;
    namesBtn.setAttribute("aria-pressed", String(namesOn));
    namesBtn.textContent = namesOn ? "Hide names" : "Show names";
    render();
  });

  // SVG colours are CSS classes, so a theme flip needs no recompute; redraw
  // anyway to keep the hook the shared Geom helper provides.
  board.onTheme(render);
  render();
})();
