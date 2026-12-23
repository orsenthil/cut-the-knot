"use strict";

/*
 * Translate Circle: drawing and input only. The geometry lives in
 * translate-circle-core.js. One SVG board (640 x 420, like the applet's
 * canvas) shows the line L through the vector v, the circles C(O) and C(O'),
 * and, with "Show hint", the translated circle C(O'') and the solutions.
 *
 * Handles (all draggable, and focusable with the arrow keys):
 *   v tail / v head  move one end of the vector (turns or stretches it)
 *   v move           slides the whole vector
 *   O, O'            move a center alone, which changes its radius
 *   a dot on each circle (labelled "move O" / "move O'") slides the circle as a whole
 * The applet drags a circle or the vector as a whole by grabbing the shape;
 * the extra handles are so that this can be done from the keyboard too.
 */

(() => {
  const Core = TranslateCircleCore;
  const statusEl = document.getElementById("status");
  const hintBox = document.getElementById("hintBox");
  const namesBox = document.getElementById("namesBox");
  const resetBtn = document.getElementById("resetBtn");

  const board = Geom.board(document.getElementById("board"));
  let state = Core.start();

  const lineLayer = board.layer("line");
  const shapeLayer = board.layer("shapes");
  const hintLayer = board.layer("hint");
  const arrowLayer = board.layer("arrows");
  const nameLayer = board.layer("names");
  const handleLayer = board.layer("handles");

  const lineEl = board.line({ x: 0, y: 0 }, { x: 1, y: 1 }, "line-L", lineLayer);
  const circle1 = board.circle({ x: 0, y: 0 }, 1, "circ circ-1", shapeLayer);
  const circle3 = board.circle({ x: 0, y: 0 }, 1, "circ circ-3", shapeLayer);
  const circle2 = board.circle({ x: 0, y: 0 }, 1, "circ circ-2", hintLayer);
  const shift1 = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "shift-arrow", hintLayer);
  const shift1Head = board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "head head-hint", hintLayer);
  const dotO2 = board.point({ x: 0, y: 0 }, "dot dot-hint", 3.5, hintLayer);
  const chords = [0, 1].map(() => board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "chord", hintLayer));
  const imageDots = [0, 1].map(() => board.point({ x: 0, y: 0 }, "dot dot-sol", 4, hintLayer));
  const sourceDots = [0, 1].map(() => board.point({ x: 0, y: 0 }, "dot dot-sol", 4, hintLayer));
  const vecEl = board.segment({ x: 0, y: 0 }, { x: 1, y: 1 }, "vec", arrowLayer);
  const vecHead = board.polygon([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 0 }], "head head-vec", arrowLayer);

  const nameDefs = ["O", "O'", "O''", "P'", "P", "Q'", "Q"];
  const names = nameDefs.map((t) => board.label({ x: 0, y: 0 }, t, "pname", 7, -7, nameLayer));
  const [nO, nO3, nO2, nP1, nP, nQ1, nQ] = names;

  const mid = (s) => ({ x: (s.vs.x + s.ve.x) / 2, y: (s.vs.y + s.ve.y) / 2 });
  const round = (p) => "x " + Math.round(p.x) + ", y " + Math.round(p.y);

  function makeHandle(name, label, cls, onMove) {
    return board.handle(name, { x: 0, y: 0 }, {
      r: 11, step: 4, shift: 16, cls: "geom-handle " + cls, layer: handleLayer,
      label, describe: round, onMove,
    });
  }
  const hVs = makeHandle("vs", "Vector tail. Drag it, or focus it and use the arrow keys, to turn or stretch the vector.", "h-vec",
    (p) => { state = Core.withPoint(state, "vs", p); render(); });
  const hVe = makeHandle("ve", "Vector head. Drag it, or focus it and use the arrow keys, to turn or stretch the vector.", "h-vec",
    (p) => { state = Core.withPoint(state, "ve", p); render(); });
  const hVm = makeHandle("vm", "Move the whole vector. Drag it, or focus it and use the arrow keys.", "h-move",
    (p) => { const m = mid(state); state = Core.moveVector(state, p.x - m.x, p.y - m.y); render(); });
  const hC1 = makeHandle("c1", "Center O. Moving it changes the radius of circle O.", "h-c1",
    (p) => { state = Core.withPoint(state, "c1", p); render(); });
  const hC3 = makeHandle("c3", "Center O prime. Moving it changes the radius of circle O prime.", "h-c3",
    (p) => { state = Core.withPoint(state, "c3", p); render(); });
  const hR1 = makeHandle("r1", "Move the whole circle O. Drag it, or focus it and use the arrow keys.", "h-move",
    (p) => { state = Core.moveCircle(state, 1, p.x - state.r1.x, p.y - state.r1.y); render(); });
  const hR3 = makeHandle("r3", "Move the whole circle O prime. Drag it, or focus it and use the arrow keys.", "h-move",
    (p) => { state = Core.moveCircle(state, 3, p.x - state.r3.x, p.y - state.r3.y); render(); });

  /** A demo has no result: the status line only describes what is on screen. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function arrowHead(tail, head, size) {
    const dx = head.x - tail.x, dy = head.y - tail.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d;
    return [
      head,
      { x: head.x - ux * size - uy * size * 0.45, y: head.y - uy * size + ux * size * 0.45 },
      { x: head.x - ux * size + uy * size * 0.45, y: head.y - uy * size - ux * size * 0.45 },
    ];
  }

  function show(els, on) { els.forEach((e) => e.show(on)); }

  function describe() {
    const a = Math.round(Math.hypot(state.ve.x - state.vs.x, state.ve.y - state.vs.y));
    const total = Core.summary(state);
    let s = "Vector length a = " + a + ". ";
    if (total.count === Infinity) {
      s += "Infinitely many solutions: moved by v, circle O lands exactly on circle O'.";
    } else if (total.count === 0) {
      s += "No solutions: no segment of that length parallel to L joins the two circles.";
    } else {
      s += total.count + (total.count === 1 ? " solution" : " solutions") + " in all, counting both directions of the vector.";
    }
    if (state.showHint && total.count !== Infinity) {
      const sol = state.sol;
      const r3 = Core.radius3(state);
      const real = sol && sol.images
        ? sol.images.filter((p) => Math.abs(Math.hypot(p.x - state.c3.x, p.y - state.c3.y) - r3) < 1e-6 * Math.max(1, r3))
        : [];
      const here = real.length === 0 ? 0
        : Math.hypot(real[0].x - real[real.length - 1].x, real[0].y - real[real.length - 1].y) < 1e-6 ? 1 : 2;
      s += " The arrow's translated circle meets circle O' in " + (here === 0 ? "no points." : here + (here === 1 ? " point." : " points."));
      if (sol && sol.images && here === 0) {
        s += " (The two dots on the center are the applet's own habit when the centers nearly coincide.)";
      }
    }
    return s;
  }

  function render() {
    const s = state;
    const r1 = Core.radius1(s), r3 = Core.radius3(s);
    lineEl.set(s.vs, s.ve);
    circle1.set(s.c1, r1);
    circle3.set(s.c3, r3);
    vecEl.set(s.vs, s.ve);
    vecHead.set(arrowHead(s.vs, s.ve, 13));

    hVs.set(s.vs);
    hVe.set(s.ve);
    hVm.set(mid(s));
    hC1.set(s.c1);
    hC3.set(s.c3);
    hR1.set(s.r1);
    hR3.set(s.r3);

    const sol = s.sol;
    const hint = s.showHint && sol;
    show([circle2, shift1, shift1Head, dotO2], !!hint);
    show(chords.concat(imageDots, sourceDots), false);
    if (hint) {
      const o2 = { x: sol.circle2.x, y: sol.circle2.y };
      circle2.set(o2, sol.circle2.r);
      shift1.set(s.c1, o2);
      shift1Head.set(arrowHead(s.c1, o2, 10));
      dotO2.set(o2);
      if (sol.images) {
        sol.images.forEach((im, i) => {
          chords[i].set(sol.sources[i], im).show(true);
          imageDots[i].set(im).show(true);
          sourceDots[i].set(sol.sources[i]).show(true);
        });
      }
    }

    nO.show(s.showNames);
    nO3.show(s.showNames);
    nO.set(s.c1);
    nO3.set(s.c3);
    nO2.show(!!(s.showNames && hint));
    if (hint) nO2.set({ x: sol.circle2.x, y: sol.circle2.y });
    const solNames = [[nP1, nP], [nQ1, nQ]];
    solNames.forEach(([a, b], i) => {
      const on = !!(s.showNames && hint && sol.images);
      a.show(on);
      b.show(on);
      if (on) { a.set(sol.images[i]); b.set(sol.sources[i]); }
    });
    // With the hint off the hint-only names stay hidden, as in the applet.
    hintBox.checked = s.showHint;
    namesBox.checked = s.showNames;

    say(describe());
    if (window.Track) window.Track.state(state);
  }

  hintBox.addEventListener("change", () => { state = Core.withOptions(state, { showHint: hintBox.checked }); render(); });
  namesBox.addEventListener("change", () => { state = Core.withOptions(state, { showNames: namesBox.checked }); render(); });
  resetBtn.addEventListener("click", () => {
    const o = { showHint: state.showHint, showNames: state.showNames };
    state = Core.withOptions(Core.start(), o);
    render();
  });

  board.onTheme(render);
  render();
})();
