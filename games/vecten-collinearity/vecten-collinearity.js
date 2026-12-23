"use strict";

/*
 * The page for Vecten Collinearity: drawing and input only. The geometry is
 * in vecten-collinearity-core.js. The board holds one draggable triangle;
 * the squares on its sides, the nine-point circle and the lines joining
 * each vertex to the opposite square's centre can be switched on and off.
 * The two Vecten points, the nine-point centre and the line through them
 * are always drawn. Every shape is redrawn in place so a handle keeps its
 * keyboard focus.
 */

(function () {
  const Core = VectenCollinearityCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const outerChk = document.getElementById("outerChk");
  const innerChk = document.getElementById("innerChk");
  const nineChk = document.getElementById("nineChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const triLayer = board.layer("triangle");
  const outerLayer = board.layer("outer-squares");
  const innerLayer = board.layer("inner-squares");
  const nineLayer = board.layer("nine-point");
  const lineLayer = board.layer("lines");
  const centresLayer = board.layer("centres");
  const pointsLayer = board.layer("points");
  const handlesLayer = board.layer("handles");
  const labelsLayer = board.layer("labels");

  let state = Core.start({});

  /**
   * The shared status line. A picture has no win or loss, so this only
   * reports what the diagram shows; the kind argument is kept for the
   * shared pattern.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const tri = board.polygon([state.A, state.B, state.C], "tri", triLayer);
  const outerSquares = [0, 1, 2].map(() => board.polygon([state.A, state.B, state.C], "square-outer", outerLayer));
  const innerSquares = [0, 1, 2].map(() => board.polygon([state.A, state.B, state.C], "square-inner", innerLayer));
  const outerCevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian-outer", lineLayer));
  const innerCevians = [0, 1, 2].map(() => board.segment(state.A, state.B, "cevian-inner", lineLayer));
  const outerCentres = [0, 1, 2].map(() => board.point(state.A, "centre-outer", 3.5, centresLayer));
  const innerCentres = [0, 1, 2].map(() => board.point(state.A, "centre-inner", 3.5, centresLayer));
  const nineCircle = board.circle(state.A, 1, "nine-circle", nineLayer);
  const midDots = [0, 1, 2].map(() => board.point(state.A, "mid-dot", 3.5, nineLayer));
  const vectenLine = board.line(state.A, state.B, "vecten-line", lineLayer);
  const outerPt = board.point(state.A, "vecten-outer", 5.5, pointsLayer);
  const innerPt = board.point(state.A, "vecten-inner", 5.5, pointsLayer);
  const ninePt = board.point(state.A, "nine-centre", 5.5, pointsLayer);
  const labelA = board.label(state.A, "A", "point-label", -5, -14, labelsLayer);
  const labelB = board.label(state.B, "B", "point-label", -5, -14, labelsLayer);
  const labelC = board.label(state.C, "C", "point-label", -5, -14, labelsLayer);
  const labelOuter = board.label(state.A, "1st Vecten", "vecten-label", 10, -8, labelsLayer);
  const labelInner = board.label(state.A, "2nd Vecten", "vecten-label", 10, 18, labelsLayer);
  const labelNine = board.label(state.A, "9-point centre", "vecten-label", 10, 18, labelsLayer);

  const clampPoint = (q) => ({
    x: Geom.clamp(q.x, 16, Core.WIDTH - 16),
    y: Geom.clamp(q.y, 16, Core.HEIGHT - 16),
  });
  const handles = {};
  for (const name of ["A", "B", "C"]) {
    handles[name] = board.handle(name, state[name], {
      r: 10, step: 3, shift: 15, layer: handlesLayer,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      clamp: clampPoint,
      onMove: (point) => {
        state = Core.movePoint(state, name, point);
        render();
      },
    });
  }

  function drawSquares(squares, shapes, cevians, centres, shown) {
    for (let i = 0; i < 3; i++) {
      shapes[i].set(squares[i].vertices);
      shapes[i].show(shown);
      cevians[i].set(state[squares[i].opposite], squares[i].center);
      cevians[i].show(shown);
      centres[i].set(squares[i].center);
      centres[i].show(shown);
    }
  }

  function render() {
    const col = Core.collinearity(state);
    const nine = col.nine;

    tri.set([state.A, state.B, state.C]);
    drawSquares(Core.squares(state, "outer"), outerSquares, outerCevians, outerCentres, state.showOuter);
    drawSquares(Core.squares(state, "inner"), innerSquares, innerCevians, innerCentres, state.showInner);

    const nineShown = state.showNinePoint && !!nine;
    if (nine) nineCircle.set(nine.center, nine.radius);
    nineCircle.show(nineShown);
    const mids = nine ? [nine.midpoints.a, nine.midpoints.b, nine.midpoints.c] : [state.A, state.A, state.A];
    for (let i = 0; i < 3; i++) {
      midDots[i].set(mids[i]);
      midDots[i].show(nineShown);
    }

    // The line through the three points, drawn whenever two of them differ.
    const pts = [col.outer, col.inner, col.nineCenter].filter(Boolean);
    let lineShown = false;
    for (let i = 0; i < pts.length && !lineShown; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        if (Core.distance(pts[i], pts[j]) > 1e-7) {
          vectenLine.set(pts[i], pts[j]);
          vectenLine.show(true);
          lineShown = true;
          break;
        }
      }
    }
    if (!lineShown) vectenLine.show(false);

    if (col.outer) outerPt.set(col.outer);
    outerPt.show(!!col.outer);
    labelOuter.set(col.outer || state.A, col.outer ? "1st Vecten" : "", 12, -12);
    if (col.inner) innerPt.set(col.inner);
    innerPt.show(!!col.inner);
    labelInner.set(col.inner || state.A, col.inner ? "2nd Vecten" : "", 10, 18);
    if (col.nineCenter) ninePt.set(col.nineCenter);
    ninePt.show(!!col.nineCenter);
    labelNine.set(col.nineCenter || state.A, col.nineCenter ? "9-point centre" : "", 10, 18);

    labelA.set(state.A, "A", -5, -14);
    labelB.set(state.B, "B", -5, -14);
    labelC.set(state.C, "C", -5, -14);
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);

    if (Core.isDegenerate(state)) {
      say("The three points lie on one line, so there is no triangle: the squares collapse and there is no nine-point circle. Drag a point off the line.");
    } else if (!col.outer) {
      say("For this triangle the three outward lines do not meet in one finite point, so there is no first Vecten point. Nudge a point a little.");
    } else if (!col.inner) {
      say("For this triangle the three inward lines are parallel, or lie on top of each other, so there is no single second Vecten point. Nudge a point a little and it appears.");
    } else if (col.allCoincide) {
      say("This triangle is equilateral, so the first Vecten point, the second Vecten point and the nine-point centre are all the same point. Drag a point to pull them apart.");
    } else {
      say("The first Vecten point, the second Vecten point and the centre of the nine-point circle all lie on one straight line. Drag any point: they stay on the line.");
    }

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  outerChk.addEventListener("change", () => {
    state = Core.setShow(state, "showOuter", outerChk.checked);
    render();
  });
  innerChk.addEventListener("change", () => {
    state = Core.setShow(state, "showInner", innerChk.checked);
    render();
  });
  nineChk.addEventListener("change", () => {
    state = Core.setShow(state, "showNinePoint", nineChk.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.start({});
    outerChk.checked = false;
    innerChk.checked = false;
    nineChk.checked = false;
    render();
  });

  board.onTheme(() => render());
  render();
})();
