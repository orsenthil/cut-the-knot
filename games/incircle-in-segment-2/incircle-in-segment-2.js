"use strict";

/*
 * The page for Incircle In Segment 2: drawing and input only. Every number in
 * the picture comes from incircle-in-segment-2-core.js. M is a handle on the
 * big circle and C a handle inside it; the blue chord, the green inverted
 * line and the green circle are redrawn from the core on every move. The Hint
 * box adds the applet's extra construction for the second inversion. Shapes
 * are created once and only updated, so keyboard focus stays on a handle.
 */

(function () {
  const Core = IncircleInSegment2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const hintChk = document.getElementById("hintChk");
  const resetBtn = document.getElementById("resetBtn");
  const newBtn = document.getElementById("newBtn");

  const baseLayer = board.layer("base");
  const lineLayer = board.layer("lines");
  const circleLayer = board.layer("circles");
  const imageLayer = board.layer("images");
  const hintLayer = board.layer("hint");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  let state = Core.start({});

  /** The shared status line. A demo has no win or loss to announce. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const outer = board.circle(Core.CENTER, Core.RADIUS, "outer-circle", baseLayer);
  const centre = board.point(Core.CENTER, "centre-dot", 3, baseLayer);
  const chord = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "chord", lineLayer);
  const invLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "inv-line", lineLayer);
  const moving = board.circle({ x: 0, y: 0 }, 1, "moving-circle", circleLayer);
  const imgLine = board.line({ x: 0, y: 0 }, { x: 1, y: 0 }, "image-line", imageLayer);
  const imgCircle = board.circle({ x: 0, y: 0 }, 1, "image-circle", imageLayer);
  const hintCircle = board.circle({ x: 0, y: 0 }, 1, "hint-circle", hintLayer);
  const hintFromM = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "hint-line", hintLayer);
  const hintToCentre = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "hint-line", hintLayer);

  const labelM = board.label({ x: 0, y: 0 }, "M", "point-label", 8, 16, labelLayer);
  const labelC = board.label({ x: 0, y: 0 }, "C", "point-label", 8, -8, labelLayer);

  function clampM(q) {
    return Core.clampToBoard(q);
  }

  function clampC(q) {
    return Core.adjustC(q, Core.CENTER, Core.RADIUS);
  }

  const handles = {
    M: board.handle("M", { x: 0, y: 0 }, {
      r: 9, step: 3, shift: 12, layer: handleLayer,
      label: "Point M. Drag it, or focus it and use the arrow keys, to move the centre of inversion.",
      clamp: clampM,
      onMove: (p) => {
        state = Core.move(state, { type: "point", name: "M", x: p.x, y: p.y });
        render();
      },
    }),
    C: board.handle("C", { x: 0, y: 0 }, {
      r: 9, step: 3, shift: 12, cls: "geom-handle c-handle", layer: handleLayer,
      label: "Point C. Drag it, or focus it and use the arrow keys, to move it inside the big circle.",
      clamp: clampC,
      onMove: (p) => {
        state = Core.move(state, { type: "point", name: "C", x: p.x, y: p.y });
        render();
      },
    }),
  };

  function render() {
    const h = Core.handles(state);
    const g = Core.geometry(state);
    const ok = !g.degenerate;

    chord.show(ok).set(h.M, ok ? g.L3 : h.M);
    invLine.show(ok).set(ok ? g.line.p : h.M, ok ? g.line.q : h.M);
    moving.show(ok).set(ok ? g.moving.center : h.M, ok ? g.moving.radius : 1);

    const imgOk = ok && !!g.imgCircle;
    imgLine.show(ok && !!g.L5).set(ok && g.L5 ? g.imgLine.p : h.M,
      ok && g.L5 ? { x: g.imgLine.p.x + g.imgLine.dir.x, y: g.imgLine.p.y + g.imgLine.dir.y } : h.M);
    imgCircle.show(imgOk).set(imgOk ? g.imgCircle.center : h.M, imgOk ? g.imgCircle.radius : 1);

    const hintOk = ok && state.hint;
    const hintCircleOk = hintOk && !!g.hintCircle;
    hintCircle.show(hintCircleOk).set(hintCircleOk ? g.hintCircle.center : h.M, hintCircleOk ? g.hintCircle.radius : 1);
    hintFromM.show(hintOk && !!g.L5).set(h.M, hintOk && g.L5 ? g.L5 : h.M);
    hintToCentre.show(hintOk && !!g.L12 && !!g.imgCircle).set(
      hintOk && g.L12 ? g.L12 : h.M,
      hintOk && g.imgCircle ? g.imgCircle.center : h.M);

    labelM.set(h.M);
    labelC.set(h.C);
    handles.M.set(h.M);
    handles.C.set(h.C);

    say(Core.describe(state));
    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  hintChk.addEventListener("change", () => {
    state = Core.move(state, { type: "hint", value: hintChk.checked });
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "reset" });
    render();
  });
  newBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "new" });
    render();
  });

  board.onTheme(() => render());
  render();
})();
