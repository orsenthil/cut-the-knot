"use strict";

/*
 * The page for Tangents and Diagonals: drawing and input only; the geometry
 * and the "eyes open" test live in tangents-and-diagonals-core.js. A 400 by 250
 * SVG board holds the circle, the four tangents, the two diagonals and the
 * points S and T. Drag any corner along the circle, or drag the circle itself
 * from inside it; a focused corner also moves with the arrow keys. The three
 * eyes follow the pointer and turn green when the applet's IsFinished test
 * passes. This is an illustration: there is nothing to win or lose.
 */

(function () {
  const Core = TangentsAndDiagonalsCore;
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");
  const eyesLayer = board.layer("eyes");

  let state = Core.start();
  let pointer = { x: Core.WIDTH / 2, y: Core.HEIGHT / 2 };
  let circleDrag = null;
  const grabs = { A: null, B: null, C: null, D: null };

  /**
   * Shows a line under the figure. `kind` is "win", "lose" or "done" when a
   * play ends; those classes are how the player's record learns the result.
   * This is a demo, so only the applet's finished position uses "done".
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const first = Core.compute(state);
  const at = first.hasS ? first.S : first.A;
  const circle = board.circle(state.O, state.R, "circ", shapes);
  const tans = {};
  for (const n of ["A", "B", "C", "D"]) {
    tans[n] = board.line(at, at, "tangent", shapes);
  }
  const diagAC = board.line(state.A, state.C, "diagonal", shapes);
  const diagBD = board.line(state.B, state.D, "diagonal", guides);
  const dotS = board.point(at, "special-dot", 4.5, dots);
  const dotT = board.point(at, "special-dot", 4.5, dots);

  const text = {};
  for (const n of ["A", "B", "C", "D", "S", "T"]) {
    text[n] = board.label(at, n, "point-label", 7, -7, labels);
  }

  // Three little eyes, as in the applet: they open together when IsFinished.
  const eyeSpots = [{ x: 54, y: 73 }, { x: 278, y: 73 }, { x: 166, y: 68 }];
  const eyes = eyeSpots.map((spot) => {
    const group = board.el("g", null, "eye-group", eyesLayer);
    const outline = board.el("ellipse", { cx: spot.x, cy: spot.y, rx: 10, ry: 5 }, "eye-outline", group);
    const pupil = board.el("circle", { cx: spot.x, cy: spot.y, r: 2 }, "eye-pupil", group);
    return { spot, group, outline, pupil };
  });

  function moveEyes() {
    for (const eye of eyes) {
      const dx = Geom.clamp((pointer.x - eye.spot.x) / 30, -3, 3);
      const dy = Geom.clamp((pointer.y - eye.spot.y) / 30, -2, 2);
      eye.pupil.setAttribute("cx", eye.spot.x + dx);
      eye.pupil.setAttribute("cy", eye.spot.y + dy);
    }
  }

  /**
   * Keep the grab offset from the pointer's first press: the applet's CTK
   * mover stores the same defect, so the corner follows the mouse without
   * jumping to it. Keyboard nudges have no offset.
   */
  function handle(name) {
    const h = board.handle(name, state[name], {
      r: 8,
      step: 2,
      shift: 10,
      cls: "geom-handle vertex-handle",
      label: "Point " + name + " on the circle. Drag it, or focus it and use the arrow keys.",
      layer: handlesLayer,
      onMove: (q) => {
        const g = grabs[name] || { x: 0, y: 0 };
        state = Core.movePoint(state, name, { x: q.x + g.x, y: q.y + g.y });
        render();
      },
    });
    h.node.addEventListener("pointerdown", (e) => {
      const q = board.toLocal(e.clientX, e.clientY);
      grabs[name] = { x: state[name].x - q.x, y: state[name].y - q.y };
    });
    h.node.addEventListener("keydown", () => { grabs[name] = null; });
    return h;
  }
  const handles = {};
  for (const n of ["A", "B", "C", "D"]) handles[n] = handle(n);

  function render() {
    const f = Core.compute(state);
    const { A, B, C, D, S, T } = f;

    circle.show(f.hasCircle);
    if (f.hasCircle) circle.set(f.O, f.R);
    for (const n of ["A", "B", "C", "D"]) {
      tans[n].show(f.hasCircle);
      if (f.hasCircle) tans[n].set(f[n], Core.tangentEnd(f[n], f.O));
    }
    diagAC.set(A, C);
    diagBD.set(B, D);

    dotS.show(f.hasS);
    dotT.show(f.hasT);
    if (f.hasS) dotS.set(S);
    if (f.hasT) dotT.set(T);

    const spots = {
      A: [A, -18, 14], B: [B, 9, -9], C: [C, -18, 18], D: [D, 10, -11],
      S: [S, 9, 14], T: [T, 9, 14],
    };
    for (const n of Object.keys(spots)) {
      const [p, dx, dy] = spots[n];
      const exists = "ABCD".includes(n) || (n === "S" ? f.hasS : f.hasT);
      text[n].show(state.showNames && exists).set(p, n, dx, dy);
    }
    for (const n of ["A", "B", "C", "D"]) handles[n].set(state[n]);

    const finished = Core.isFinished(f);
    for (const eye of eyes) {
      eye.group.setAttribute("class", finished ? "eye-group eye-open" : "eye-group");
    }
    moveEyes();
    namesBox.checked = state.showNames;

    say(Core.describe(f, state), finished ? "done" : undefined);
    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  // A press inside the circle but away from a corner drags the whole circle.
  board.root.addEventListener("pointerdown", (e) => {
    if (circleDrag || (e.target.closest && e.target.closest(".geom-handle"))) return;
    const q = board.toLocal(e.clientX, e.clientY);
    if (Geom.distance(q, state.O) >= state.R) return;
    circleDrag = { x: q.x - state.O.x, y: q.y - state.O.y };
    if (board.root.setPointerCapture) board.root.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  board.root.addEventListener("pointermove", (e) => {
    pointer = board.toLocal(e.clientX, e.clientY);
    if (circleDrag) {
      state = Core.dragCircle(state, { x: pointer.x - circleDrag.x, y: pointer.y - circleDrag.y });
      render();
    } else {
      moveEyes();
    }
  });
  const endCircle = () => { circleDrag = null; };
  board.root.addEventListener("pointerup", endCircle);
  board.root.addEventListener("pointercancel", endCircle);
  board.root.addEventListener("lostpointercapture", endCircle);

  namesBox.addEventListener("change", () => {
    state = Core.option(state, "showNames", namesBox.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    render();
  });

  board.onTheme(render);
  render();
})();
