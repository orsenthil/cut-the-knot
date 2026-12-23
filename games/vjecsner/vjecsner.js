"use strict";

/*
 * The page for Vjecsner's sliding trisection: drawing and input only. The
 * geometry is in vjecsner-core.js. A, B and M are draggable, focusable
 * handles: B is the corner of the angle, A sits on one side and M slides
 * freely. D (on the circle about A, on the ray from A through M) and C (the
 * second meeting of the circle about D with the line BM) follow them.
 * Sliding M onto C is the finish; then the 2 : 1 marks appear at B when the
 * split really is a trisection.
 */

(function () {
  const Core = VjecsnerCore;
  const statusEl = document.getElementById("status");
  const namesChk = document.getElementById("namesChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  let state = Core.start({});

  /**
   * The shared status line. "done" tells the player's record that a play has
   * ended (M and C have met); there is no win or loss in this picture.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const guides = board.layer("guides");
  const shapes = board.layer("shapes");
  const labels = board.layer("labels");
  const handles = board.layer("handles");

  const circleA = board.circle(state.A, 1, "circle-a", guides);
  const circleD = board.circle(state.B, 1, "circle-d", guides);
  const lineBA = board.line(state.B, state.A, "given-line", shapes);
  const lineBD = board.line(state.B, state.A, "given-line", shapes);
  const lineBM = board.line(state.B, state.M, "guide-line", shapes);
  const lineAM = board.line(state.A, state.M, "neusis-line", shapes);
  const segBC = board.segment(state.B, state.B, "target-line", shapes);
  const dotD = board.point(state.B, "dot-d", 5, shapes);
  const dotC = board.point(state.B, "dot-c", 6, shapes);
  const arc2 = board.angleArc(state.B, state.A, state.A, 24, "angle-mark", shapes);
  const arc1 = board.angleArc(state.B, state.A, state.A, 24, "angle-mark", shapes);

  const labelA = board.label(state.A, "A", "point-label", -14, -8, labels);
  const labelB = board.label(state.B, "B", "point-label", -14, 18, labels);
  const labelM = board.label(state.M, "M", "point-label", 10, -10, labels);
  const labelC = board.label(state.B, "C", "point-label", 10, 18, labels);
  const labelD = board.label(state.B, "D", "point-label", -16, -10, labels);
  const label2 = board.label(state.B, "2", "ratio-label", 0, 0, labels);
  const label1 = board.label(state.B, "1", "ratio-label", 0, 0, labels);

  /** Point at distance r from B along the bisector of the rays to p and q. */
  function bisectorPoint(B, p, q, r) {
    const unit = (t) => {
      const d = Core.dist(B, t);
      return d > 0 ? { x: (t.x - B.x) / d, y: (t.y - B.y) / d } : { x: 1, y: 0 };
    };
    const u = unit(p), w = unit(q);
    const mx = u.x + w.x, my = u.y + w.y;
    const len = Math.hypot(mx, my) || 1;
    return { x: B.x + (mx / len) * r, y: B.y + (my / len) * r };
  }

  function onMove(point, name) {
    const next = Core.move(state, { type: "point", name, point });
    if (next) state = next;
    render();
  }
  const handleOpts = (name, words) => ({
    r: 8, step: 1, shift: 5, layer: handles,
    label: "Point " + name + ". " + words + " Drag it, or focus it and use the arrow keys to move it.",
    clamp: (q) => Core.clampPoint(q),
    onMove,
  });
  const handleA = board.handle("A", state.A, handleOpts("A", "A is on one side of the angle at B."));
  const handleB = board.handle("B", state.B, handleOpts("B", "B is the corner of the angle."));
  const handleM = board.handle("M", state.M, handleOpts("M", "M is the sliding point; bring it onto C."));

  const INVALID_TEXT = {
    AM: "A and M are on top of each other, so the ray from A through M is not drawn. Move one of them.",
    BM: "B and M are on top of each other, so the second circle has no line to meet. Move one of them.",
    AB: "A and B are on top of each other, so the first circle has shrunk to a point. Move one of them.",
    DB: "D has landed on B, so the second circle has shrunk to a point. Move a point and the picture comes back.",
    invalid: "One of the points has gone missing. Press Reset picture.",
  };

  function render() {
    const g = Core.compute(state);
    const showNames = state.showNames;

    handleA.set(state.A);
    handleB.set(state.B);
    handleM.set(state.M);
    namesChk.checked = showNames;

    lineBA.set(state.B, state.A);
    lineAM.set(state.A, state.M);
    lineBM.set(state.B, state.M);
    circleA.set(state.A, g.rAB || 0);
    circleA.show(g.valid || g.reason === "AM" || g.reason === "BM");

    if (g.valid) {
      circleD.set(g.D, g.rDB).show(true);
      lineBD.set(g.B, g.D).show(true);
      segBC.set(g.B, g.C).show(true);
      dotD.set(g.D).show(true);
      dotC.set(g.C).show(true);
      dotC.node.classList.toggle("met", g.finished);
      labelC.set(g.C, showNames ? "C" : "", 10, 18);
      labelD.set(g.D, showNames ? "D" : "", -16, -10);

      if (g.trisects) {
        arc2.set(g.B, g.A, g.D, 24).show(true);
        arc1.set(g.B, g.D, g.M, 24).show(true);
        label2.set(bisectorPoint(g.B, g.A, g.D, 34), "2", -4, 5).show(true);
        label1.set(bisectorPoint(g.B, g.D, g.M, 34), "1", -4, 5).show(true);
      } else {
        arc2.show(false);
        arc1.show(false);
        label2.show(false);
        label1.show(false);
      }
    } else {
      circleD.show(false);
      lineBD.show(false);
      segBC.show(false);
      dotD.show(false);
      dotC.show(false);
      arc2.show(false);
      arc1.show(false);
      label2.show(false);
      label1.show(false);
      labelC.set(state.B, "", 10, 18);
      labelD.set(state.B, "", -16, -10);
    }

    labelA.set(state.A, showNames ? "A" : "", -14, -8);
    labelB.set(state.B, showNames ? "B" : "", -14, 18);
    labelM.set(state.M, showNames ? "M" : "", 10, -10);

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, M: state.M,
        C: g.valid ? g.C : null,
        D: g.valid ? g.D : null,
        gap: g.valid ? g.gap : null,
        finished: !!g.valid && g.finished,
        trisects: !!g.valid && g.trisects,
        angleDeg: g.valid ? Core.deg(g.angles.ABC) : null,
        thirdDeg: g.valid ? Core.deg(g.angles.DBC) : null,
      });
    }

    if (!g.valid) {
      say(INVALID_TEXT[g.reason] || INVALID_TEXT.invalid);
    } else if (g.trisects) {
      say(
        "M and C have met: BD cuts angle ABC (" + Core.deg(g.angles.ABC).toFixed(1) +
        "°) into " + Core.deg(g.angles.ABD).toFixed(1) + "° and " +
        Core.deg(g.angles.DBC).toFixed(1) + "°, a 2 : 1 split.",
        "done",
      );
    } else if (g.finished) {
      say(
        "M and C have met, but this meeting does not trisect the angle: " +
        "the ray BD is not splitting ABC in the ratio 2 : 1 here. " +
        "Slide M to the far meeting, past D, and try again.",
        "done",
      );
    } else {
      say(
        "C is " + g.gap.toFixed(1) + " units from M. Slide M onto the green point C" +
        (g.between ? "." : " — first past D, on the far side from A."),
      );
    }
  }

  namesChk.addEventListener("change", () => {
    const next = Core.move(state, { type: "option", key: "showNames", value: namesChk.checked });
    if (next) state = next;
    render();
  });
  resetBtn.addEventListener("click", () => {
    const next = Core.move(state, { type: "reset" });
    if (next) state = next;
    render();
  });

  board.onTheme(() => render());
  render();
})();
