"use strict";

/*
 * Square In Chair: drawing and input. The geometry is in
 * square-in-chair-core.js.
 *
 * One SVG board holds the applet's two drawings: the triangle you can drag
 * (corners A, B, C, or the whole of it, by its inside or the middle dot) with
 * the dashed square CRMS, and its copy with the two dashed rafters AK and BF,
 * drawn as far from the right edge as the triangle is from the left. When the
 * triangle reaches the middle the two lie on each other.
 */

(function () {
  const Core = SquareInChairCore;
  const svg = document.getElementById("board");
  const board = Geom.board(svg);
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const togetherBtn = document.getElementById("togetherBtn");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  /** The shared status line. "done" is how a demo's finished play is recorded. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const O = { x: 0, y: 0 };
  const squareLayer = board.layer("square");
  const copyLayer = board.layer("copy");
  const mainLayer = board.layer("main");
  const dashLayer = board.layer("dashes");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const inner = board.polygon([O], "inner", squareLayer);

  /** The triangle and its three squares, as one set of shapes. */
  function chair(cls, layer) {
    const poly = () => board.polygon([O], cls, layer);
    const parts = [poly(), poly(), poly(), poly()];
    return (f, at) => {
      parts[0].set([f.A, f.F, f.X, f.C].map(at));
      parts[1].set([f.C, f.E, f.K, f.B].map(at));
      parts[2].set([f.B, f.P, f.Q, f.A].map(at));
      parts[3].set([f.A, f.B, f.C].map(at));
    };
  }
  const drawCopy = chair("copy-line", copyLayer);
  const body = board.polygon([O], "body", mainLayer);
  const drawMain = chair("line", mainLayer);

  const dashMR = board.segment(O, O, "square-side", dashLayer);
  const dashMS = board.segment(O, O, "square-side", dashLayer);
  const rafterAK = board.segment(O, O, "rafter", dashLayer);
  const rafterBF = board.segment(O, O, "rafter", dashLayer);

  const dotM = board.point(O, "dot-m", 3.5, dotLayer);
  const meetR = board.point(O, "meet", 7, dotLayer);
  const meetS = board.point(O, "meet", 7, dotLayer);

  const label = (text, cls) => board.label(O, text, cls || "name", 0, 0, labelLayer);
  const mainNames = ["A", "B", "C", "M", "R", "S", "F", "K"].map((n) => [n, label(n)]);
  const copyNames = ["A", "B", "C", "F", "K", "R", "S"].map((n) => [n, label(n, "name copy-name")]);

  /** Put a letter just outside its point, seen from the triangle's centre. */
  function place(text, at, from) {
    const dx = at.x - from.x, dy = at.y - from.y, d = Math.hypot(dx, dy) || 1;
    text.set({ x: at.x + (dx / d) * 19, y: at.y + (dy / d) * 19 });
  }

  const round = (v) => Math.round(v * 100) / 100;
  const short = (v) => String(Math.round(v * 10) / 10);

  function describe(f, together) {
    const letters = namesBox.checked ? "" : " (Tick Show names to see the letters.)";
    if (f.flat) {
      return f.c < Core.SHORT
        ? "All three corners are in one spot, so there is no triangle. Drag A or B away."
        : "The triangle is flat: one of its short sides has no length, so there is no square. Drag C round to open it up.";
    }
    if (together) {
      return "The two drawings lie on each other. The dashed lines AK and BF cross the two short sides exactly at R and S, " +
        "two corners of the dashed square CRMS, whose fourth corner M is on the long side. " +
        "CS = " + short(Core.dist(f.C, f.crossS)) + ", CR = " + short(Core.dist(f.C, f.crossR)) +
        ", and ab/(a+b) = " + short(f.side) + "." + letters;
    }
    const gap = Math.abs(f.shift);
    const way = f.shift > 0 ? "right" : "left";
    return (gap <= 30 ? "Nearly there. " : "") +
      "The copy is " + (gap < 10 ? gap.toFixed(1) : String(Math.round(gap))) + " units to the " + way +
      " of your triangle. Slide the whole triangle " + way +
      ", towards the middle, until the two drawings meet." + letters;
  }

  function render() {
    const f = Core.figure(state);
    const together = f.shift === 0;
    const same = (p) => p;
    const moved = (p) => ({ x: p.x + f.shift, y: p.y });

    drawMain(f, same);
    drawCopy(f, moved);
    body.set([f.A, f.B, f.C]);
    inner.set([f.C, f.R, f.M, f.S]);
    inner.show(together && !f.flat);
    dashMR.set(f.M, f.R);
    dashMS.set(f.M, f.S);
    rafterAK.set(moved(f.A), moved(f.K));
    rafterBF.set(moved(f.B), moved(f.F));
    dotM.set(f.M);
    meetR.set(f.R).show(together && !f.flat);
    meetS.set(f.S).show(together && !f.flat);

    for (const [n, text] of mainNames) {
      place(text, f[n], f.centroid);
      text.show(namesBox.checked);
    }
    for (const [n, text] of copyNames) {
      place(text, moved(f[n]), moved(f.centroid));
      text.show(namesBox.checked && !together);
    }

    handles.A.set(f.A);
    handles.B.set(f.B);
    handles.C.set(f.C);
    handles.move.set(f.centroid);

    togetherBtn.disabled = together;
    say(describe(f, together), together && !f.flat ? "done" : null);

    // Plain data, in board units, for the player's record and the tutor.
    if (window.Track) {
      const pt = (p) => ({ x: round(p.x), y: round(p.y) });
      window.Track.state({
        A: pt(f.A), B: pt(f.B), C: pt(f.C),
        names: namesBox.checked,
        a: round(f.a), b: round(f.b),
        side: round(f.side),
        shift: round(f.shift),
        together,
        flat: f.flat,
      });
    }
  }

  function take(next) {
    if (!next) return;
    state = next;
    render();
  }

  const slideTo = (p) => {
    const g = Core.centroid(state);
    take(Core.translate(state, p.x - g.x, p.y - g.y));
  };

  function corner(name, hint) {
    return board.handle(name, state[name], {
      r: 7, step: 3, shift: 15, layer: handleLayer,
      label: "Corner " + name + ". " + hint,
      onMove: (p) => take(Core.dragVertex(state, name, p)),
    });
  }

  const handles = {
    A: corner("A", "Drag it, or use the arrow keys, to reshape the triangle."),
    B: corner("B", "Drag it, or use the arrow keys, to reshape the triangle."),
    C: corner("C", "It slides on a circle, so its angle stays a right angle."),
    move: board.handle("whole triangle", Core.centroid(state), {
      r: 5, step: 3, shift: 15, layer: handleLayer, cls: "geom-handle mover",
      label: "The whole triangle. Drag it, or use the arrow keys, to slide it without changing its shape.",
      onMove: slideTo,
    }),
  };

  /* As in the applet, the triangle can also be picked up by its inside. */
  let grip = null;
  body.node.addEventListener("pointerdown", (e) => {
    const p = board.toLocal(e.clientX, e.clientY);
    const g = Core.centroid(state);
    grip = { id: e.pointerId, x: g.x - p.x, y: g.y - p.y };
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  svg.addEventListener("pointermove", (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    const p = board.toLocal(e.clientX, e.clientY);
    slideTo({ x: p.x + grip.x, y: p.y + grip.y });
  });
  const drop = () => { grip = null; };
  svg.addEventListener("pointerup", drop);
  svg.addEventListener("pointercancel", drop);
  svg.addEventListener("lostpointercapture", drop);

  namesBox.addEventListener("change", render);
  togetherBtn.addEventListener("click", () => take(Core.bringTogether(state)));
  resetBtn.addEventListener("click", () => take(Core.start()));

  board.onTheme(render);
  render();
})();
