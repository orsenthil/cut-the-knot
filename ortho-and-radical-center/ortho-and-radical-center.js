"use strict";

/*
 * The page for Ortho And Radical Center: drawing and input only. All the
 * geometry is in ortho-and-radical-center-core.js. The four vertices are
 * focusable Geom handles constrained to the given circle, as in the applet;
 * shapes are updated in place so the focus survives every redraw. The toggles
 * reproduce the applet's panel: names, statement (a right-angle mark), premise
 * (a larger O dot), hint (the two extra circles) and Fix/Free A, B.
 */

(function () {
  const Core = OrthoAndRadicalCenterCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("newBtn");
  const namesBtn = document.getElementById("namesBtn");
  const statementBtn = document.getElementById("statementBtn");
  const premiseBtn = document.getElementById("premiseBtn");
  const hintBtn = document.getElementById("hintBtn");
  const fixBtn = document.getElementById("fixBtn");
  const freeBtn = document.getElementById("freeBtn");
  const board = Geom.board(document.getElementById("board"));

  const hintLayer = board.layer("hint");
  const circleLayer = board.layer("circles");
  const lineLayer = board.layer("lines");
  const markLayer = board.layer("marks");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const NAMES = ["A", "B", "C", "D"];

  let state = Core.start({});
  let shown = Core.compute(state);
  let showNames = true;
  let showStatement = false;
  let showPremise = false;
  let showHint = false;

  const guide = board.circle({ x: 0, y: 0 }, 1, "circle-guide", circleLayer);
  const aux = [0, 1].map(() => board.circle({ x: 0, y: 0 }, 1, "circle-aux", circleLayer));
  const hints = [0, 1].map(() => board.circle({ x: 0, y: 0 }, 1, "circle-hint", hintLayer));
  const okLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-ok", lineLayer);
  const klmLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-klm", lineLayer);
  const cdLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-cd", lineLayer);
  const bdLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-bd", lineLayer);
  const acLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-ac", lineLayer);
  const abLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "line-ab", lineLayer);
  const rightAngle = board.rightAngle({ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 },
    12, "right-angle", markLayer);
  const kDot = board.point({ x: 0, y: 0 }, "dot derived", 4, markLayer);
  const lDot = board.point({ x: 0, y: 0 }, "dot derived", 4, markLayer);
  const mDot = board.point({ x: 0, y: 0 }, "dot derived", 4, markLayer);
  const oDot = board.point({ x: 0, y: 0 }, "dot centre", 4, markLayer);
  const fixedDots = [0, 1].map(() => board.point({ x: 0, y: 0 }, "dot fixed", 6, markLayer));
  const labels = NAMES.concat(["K", "L", "M", "O"]).map((name, i) =>
    board.label({ x: 0, y: 0 }, name, "point-label", 9, i < 2 ? -9 : -8, labelLayer));

  /**
   * A picture has no win or loss: `say` only writes to the live status line and
   * never adds a .win/.lose/.done class. Those classes are how the player's
   * record learns that a play ended.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** The handles stay on the guide circle exactly as the applet's gliders do. */
  const handles = NAMES.map((name) => board.handle(name, state.points[name], {
    r: 10, step: 3, shift: 5, layer: handleLayer,
    label: "Point " + name + ". Drag it around the circle, or focus it and use the arrow keys",
    describe: (p) => "at " + Math.round(p.x) + ", " + Math.round(p.y),
    onMove: (point) => {
      state = Core.movePoint(state, name, point);
      render();
    },
  }));

  /** Show a shape only when all of its coordinates are real numbers. */
  function finite(p) {
    return !!p && Number.isFinite(p.x) && Number.isFinite(p.y);
  }
  function place(shape, p, q, visible) {
    shape.show(!!visible && finite(p) && (!q || finite(q)));
    if (finite(p) && (!q || finite(q))) {
      if (q) shape.set(p, q); else shape.set(p);
    }
  }

  function render() {
    shown = Core.compute(state);
    const p = state.points;
    const { K, L, M } = shown;
    const drawn = !shown.skipped;

    guide.set(state.center, state.radius);
    place(aux[0], shown.circleC && shown.circleC.center, undefined, drawn);
    if (drawn && aux[0].node.style.display !== "none") {
      aux[0].set(shown.circleC.center, shown.circleC.radius);
    }
    place(aux[1], shown.circleD && shown.circleD.center, undefined, drawn);
    if (drawn && aux[1].node.style.display !== "none") {
      aux[1].set(shown.circleD.center, shown.circleD.radius);
    }

    okLine.show(drawn && finite(K));
    if (drawn && finite(K)) okLine.set(state.center, K);
    klmLine.show(drawn && finite(K) && finite(L) && finite(M));
    if (drawn && finite(K) && finite(L) && finite(M)) klmLine.set(M, L);
    cdLine.show(drawn && finite(M));
    if (drawn && finite(M)) cdLine.set(p.C, p.D);
    bdLine.show(drawn && finite(L));
    if (drawn && finite(L)) bdLine.set(p.B, p.D);
    acLine.show(drawn && finite(L));
    if (drawn && finite(L)) acLine.set(p.A, p.C);
    abLine.show(true);
    abLine.set(p.A, p.B);

    rightAngle.show(showStatement && drawn && finite(K) && finite(M));
    if (showStatement && drawn && finite(K) && finite(M)) {
      rightAngle.set(K, state.center, M, 12);
    }

    [K, L, M].forEach((point, i) => {
      const dot = [kDot, lDot, mDot][i];
      place(dot, point, undefined, drawn && finite(point));
      if (finite(point)) dot.set(point, showHint ? 6 : 4);
    });
    place(oDot, state.center, undefined, true);
    oDot.set(state.center, showPremise ? 7 : 4);

    handles.forEach((h, i) => {
      h.set(p[NAMES[i]]);
      h.show(!state.fixedAB || i > 1);
    });
    fixedDots.forEach((dot, i) => {
      place(dot, p[NAMES[i]], undefined, state.fixedAB);
    });

    const hintCircles = drawn && finite(K)
      ? [Core.circumcircle(p.A, K, p.B), Core.circumcircle(p.C, K, p.D)]
      : [];
    hints.forEach((h, i) => {
      const c = hintCircles[i];
      const ok = showHint && !!c && finite(c.center) && Number.isFinite(c.radius);
      h.show(!!ok);
      if (ok) h.set(c.center, c.radius);
    });

    const named = [
      p.A, p.B, p.C, p.D, K, L, M, state.center,
    ];
    labels.forEach((label, i) => {
      place(label, named[i], undefined, showNames && finite(named[i]));
    });

    if (!drawn) {
      say("Two points are too close together. Move a point away to see the construction.");
    } else if (!finite(K) || !finite(L) || !finite(M) || Core.dist(K, state.center) < 5) {
      say("The second crossing has collapsed onto O. Move a point to separate the circles.");
    } else {
      const angle = Core.rightAngleError(shown);
      const line = Core.collinearError(shown);
      say("KO meets KM at a right angle" +
        (angle < 1e-6 ? "" : " (nearly)") + ". L lies on KM" +
        (line < 1e-6 ? "." : " (nearly)."));
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state, shown));
  }

  function toggle(btn, value) {
    btn.setAttribute("aria-pressed", String(value));
    render();
  }

  resetBtn.addEventListener("click", () => {
    state = Core.start({ width: state.width, height: state.height });
    render();
  });
  namesBtn.addEventListener("click", () => { showNames = !showNames; toggle(namesBtn, showNames); });
  statementBtn.addEventListener("click", () => {
    showStatement = !showStatement; toggle(statementBtn, showStatement);
  });
  premiseBtn.addEventListener("click", () => {
    showPremise = !showPremise; toggle(premiseBtn, showPremise);
  });
  hintBtn.addEventListener("click", () => { showHint = !showHint; toggle(hintBtn, showHint); });
  fixBtn.addEventListener("click", () => {
    state = Core.setFixedAB(state, true); toggle(fixBtn, true); toggle(freeBtn, false);
  });
  freeBtn.addEventListener("click", () => {
    state = Core.setFixedAB(state, false); toggle(freeBtn, true); toggle(fixBtn, false);
  });

  board.onTheme(() => render());
  render();
})();
