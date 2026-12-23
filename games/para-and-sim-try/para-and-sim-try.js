"use strict";

/*
 * The page for Para And Sim Try: drawing and input only; the geometry lives in
 * para-and-sim-try-core.js. The stage is the applet's 450 by 380 canvas as an
 * SVG: parallelogram ABCD in ink, the two given similar triangles in accent
 * and green, the constructed triangle PDQ in gold. Five focusable Geom handles
 * reproduce the applet's five draggable dots; the five checkboxes reproduce
 * its Show names / premise / statement / hint 1 / hint 2 switches. Nothing can
 * be won or lost: the picture is explored after the first change.
 */

(function () {
  const Core = ParaAndSimTryCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const boxes = {
    names: document.getElementById("namesBox"),
    premise: document.getElementById("premiseBox"),
    statement: document.getElementById("statementBox"),
    hint1: document.getElementById("hint1Box"),
    hint2: document.getElementById("hint2Box"),
  };

  let state = Core.start({});

  /**
   * Shows the line under the board. `kind` is "win", "lose", "done" or nothing;
   * those classes tell the player's record that a play has ended. This is an
   * illustration, so only "done" is ever used here.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Paint order: guides, parallelogram, given triangles, the constructed
   * triangle, angle marks, labels, small computed dots and draggable dots. */
  const guides = board.layer("guides");
  const base = board.layer("base");
  const given = board.layer("given");
  const result = board.layer("result");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const para = board.polygon([state.A, state.B, state.C, state.D], "para-edge", base);
  const pab = board.polygon([state.A, state.B, state.A], "tri-pab", given);
  const bcq = board.polygon([state.B, state.C, state.Q], "tri-bcq", given);
  const pdq = board.polygon([state.A, state.B, state.A], "tri-pdq", result);
  const pDot = board.point(state.A, "p-dot", 7, marks);
  const klm = board.polygon([state.A, state.B, state.C], "tri-klm", guides);
  const diagBD = board.segment(state.B, state.D, "mid-guide", guides);
  const diagAC = board.segment(state.A, state.C, "mid-guide", guides);
  const midDots = ["K", "L", "M"].map(() => board.point(state.A, "mid-dot", 5, marks));

  // The applet's five Show... checkboxes mark these exact angles.
  const g0 = Core.compute(state);
  const premiseArcs = [
    board.angleArc(state.A, state.A, state.B, 20, "angle-arc premise-arc", marks),
    board.angleArc(state.C, state.B, state.Q, 20, "angle-arc premise-arc", marks),
    board.angleArc(state.B, state.A, g0.P, 27, "angle-arc premise-arc", marks),
    board.angleArc(state.Q, state.B, state.C, 27, "angle-arc premise-arc", marks),
  ];
  const statementArcs = [
    board.angleArc(state.D, g0.P, state.Q, 22, "angle-arc statement-arc", marks),
    board.angleArc(state.Q, g0.P, state.D, 30, "angle-arc statement-arc", marks),
  ];
  const hint1Arcs = [
    board.angleArc(state.C, state.D, state.B, 23, "angle-arc hint-arc", marks),
    board.angleArc(state.A, state.B, state.D, 23, "angle-arc hint-arc", marks),
  ];
  const hint2Arcs = [
    board.angleArc(state.A, state.B, state.C, 24, "angle-arc hint-arc", marks),
    board.angleArc(state.C, state.A, state.B, 24, "angle-arc hint-arc", marks),
  ];

  const pointOffsets = {
    A: [-18, -11], B: [7, -11], C: [7, 22], D: [-20, 22],
    Q: [7, -10], P: [-20, -12], K: [-20, 22], L: [-22, 22], M: [7, -12],
  };
  const pointLabels = {};
  for (const name of Object.keys(pointOffsets)) {
    const [dx, dy] = pointOffsets[name];
    pointLabels[name] = board.label(state.A, name, "pt-label", dx, dy, labels);
  }

  const clamp = (p) => Core.clampPoint(p) || state.A;
  const spoken = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down`;
  const inside = (p) => Core.finite(p) && p.x >= 0 && p.x <= Core.WIDTH && p.y >= 0 && p.y <= Core.HEIGHT;

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 13, step: 3, shift: 5, cls: "geom-handle", layer: tops,
      label: `Point ${name}. Drag it, or focus it and use the arrow keys to move it.`,
      describe: spoken,
      clamp: clamp,
      onMove: (p, which) => {
        state = Core.move(state, { type: "point", name: which, point: p });
        render();
      },
    });
  }

  function draw() {
    const g = Core.compute(state);
    const P = g.P, good = Core.finite(P);
    const show = state.show;

    para.set([state.A, state.B, state.C, state.D]);
    pab.set([P, state.A, state.B]).show(good);
    bcq.set([state.B, state.C, state.Q]);
    pdq.set([P, state.D, state.Q]).show(good);
    pDot.set(P).show(good && inside(P));

    klm.set([g.K, g.L, g.M]).show(good && show.hint2);
    diagBD.set(state.B, state.D).show(show.hint2);
    diagAC.set(state.A, state.C).show(show.hint2);
    ["K", "L", "M"].forEach((name, i) => {
      midDots[i].set(g[name]).show(good && show.hint2 && inside(g[name]));
    });

    premiseArcs[0].set(state.A, P, state.B, 20).show(good && show.premise);
    premiseArcs[1].set(state.C, state.B, state.Q, 20).show(good && show.premise);
    premiseArcs[2].set(state.B, state.A, P, 27).show(good && show.premise);
    premiseArcs[3].set(state.Q, state.B, state.C, 27).show(good && show.premise);
    statementArcs[0].set(state.D, P, state.Q, 22).show(good && show.statement);
    statementArcs[1].set(state.Q, P, state.D, 30).show(good && show.statement);
    hint1Arcs[0].set(state.C, state.D, state.B, 23).show(show.hint1);
    hint1Arcs[1].set(state.A, state.B, state.D, 23).show(show.hint1);
    hint2Arcs[0].set(g.K, g.L, g.M, 24).show(good && show.hint2);
    hint2Arcs[1].set(g.M, g.K, g.L, 24).show(good && show.hint2);

    for (const name of Core.HANDLES) {
      handles[name].set(state[name]);
      pointLabels[name].set(state[name]).show(show.names);
    }
    // The applet hides Q's name when Q is within ten pixels of B or C.
    const qHidden = Core.dist(state.Q, state.B) <= 10 || Core.dist(state.Q, state.C) <= 10;
    pointLabels.Q.show(show.names && !qHidden);
    pointLabels.P.set(P).show(show.names && good && inside(P));
    pointLabels.K.set(g.K).show(show.names && show.hint2 && good && inside(g.K));
    pointLabels.L.set(g.L).show(show.names && show.hint2 && good && inside(g.L));
    pointLabels.M.set(g.M).show(show.names && show.hint2 && good && inside(g.M));
  }

  function statusText() {
    const g = Core.compute(state);
    if (!Core.finite(g.P)) {
      return "The two construction lines are nearly parallel, so P has run off the board. Move A, B or Q to bring it back.";
    }
    const bits = ["Triangle PDQ keeps the same shape as PAB and BCQ. Drag A, B, C, D or Q to check."];
    if (state.show.names) bits.push("Names are shown.");
    if (state.show.premise) bits.push("Premise: the matching angles of the two given triangles are marked.");
    if (state.show.statement) bits.push("Statement: the equal angles of the third triangle are marked.");
    if (state.show.hint1) bits.push("Hint 1: the parallelogram's equal angles at A and C are marked.");
    if (state.show.hint2) bits.push("Hint 2: triangle K L M joins the midpoints K, L and M.");
    return bits.join(" ");
  }

  const switchText = {
    names: (on) => `Names ${on ? "shown" : "hidden"}.`,
    premise: (on) => `Premise ${on ? "on: the given triangles' matching angles are marked" : "off"}.`,
    statement: (on) => `Statement ${on ? "on: the third triangle's equal angles are marked" : "off"}.`,
    hint1: (on) => `Hint 1 ${on ? "on: the parallelogram's equal angles are marked" : "off"}.`,
    hint2: (on) => `Hint 2 ${on ? "on: the midpoint triangle K L M is drawn" : "off"}.`,
  };

  /** Redraw, speak what is on screen and save the position for the record. */
  function render(note) {
    draw();
    for (const key of Core.OPTIONS) boxes[key].checked = state.show[key];
    say(note || statusText(), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  for (const key of Core.OPTIONS) {
    boxes[key].addEventListener("change", () => {
      state = Core.move(state, { type: "option", key, value: boxes[key].checked });
      render(switchText[key](state.show[key]));
    });
  }
  newBtn.addEventListener("click", () => {
    state = Core.move(state, { type: "reset" });
    render("The figure is back at its starting spots; your switches are unchanged.");
  });

  // Classes read the site's theme tokens; redrawing keeps everything in sync.
  board.onTheme(() => draw());
  render();
})();
