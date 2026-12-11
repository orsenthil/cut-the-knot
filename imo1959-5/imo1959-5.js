"use strict";

/*
 * The page for Squares in Circles: drawing and input only; the geometry lives
 * in imo1959-5-core.js.
 *
 * The stage is a 600×560 SVG. A, B and M are draggable handles (M slides along
 * AB); six checkboxes switch on the applet's statements (1), (2), (3) and the
 * extra circle, the hints and the point names. Everything is drawn once and
 * then moved on each redraw, so a handle keeps keyboard focus while it moves.
 * All colours are classes styled from the site's tokens.
 */

(function () {
  const Core = IMO1959Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");

  const BOXES = {
    statement1: document.getElementById("s1Box"),
    statement2: document.getElementById("s2Box"),
    statement3: document.getElementById("s3Box"),
    extra: document.getElementById("extraBox"),
    hint: document.getElementById("hintBox"),
    names: document.getElementById("namesBox"),
  };

  const TITLE = {
    A: "A", B: "B", C: "C", D: "D", E: "E", F: "F", M: "M", N: "N",
    P: "P", Q: "Q", T: "T", S: "S", U: "U",
    PP: "P′", QQ: "Q′", P0: "P₀", Q0: "Q₀",
  };
  const SUB = { PP: "′", QQ: "′", P0: "0", Q0: "0" };
  const BASE_NAME = { PP: "P", QQ: "Q", P0: "P", Q0: "Q" };

  let state = Core.start();

  /* ------------------------------------------------------------- layers */

  const baseLayer = board.layer("base");
  const squareLayer = board.layer("squares");
  const circleLayer = board.layer("circumcircles");
  const lineLayer = board.layer("statements");
  const hintLayer = board.layer("hints");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");
  const nameLayer = board.layer("names");

  const base = board.segment(state.A, state.B, "base", baseLayer);
  const square1 = board.polygon([state.A, state.M, state.M, state.M], "square", squareLayer);
  const square2 = board.polygon([state.M, state.B, state.B, state.B], "square", squareLayer);
  const circumA = board.circle(state.A, 1, "circum", circleLayer);
  const circumB = board.circle(state.A, 1, "circum", circleLayer);

  /* Statements and their hints. */
  const stmtAF = board.line(state.A, state.B, "stmt", lineLayer);
  const stmtBC = board.line(state.A, state.B, "stmt", lineLayer);
  const stmtMN = board.line(state.A, state.B, "stmt", lineLayer);
  const stmtPQ = board.line(state.A, state.B, "stmt", lineLayer);
  const circT = board.circle(state.A, 1, "stmt-circle", lineLayer);

  const hintAB1 = board.circle(state.A, 1, "hint-circle", hintLayer);
  const hintAB2 = board.circle(state.A, 1, "hint-circle", hintLayer);
  const hintNA = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintNB = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintArcA = board.angleArc(state.A, state.B, state.M, 20, "hint-arc", hintLayer);
  const hintArcB = board.angleArc(state.A, state.B, state.M, 26, "hint-arc", hintLayer);
  const hintPP0 = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintQQ0 = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintAP = board.line(state.A, state.B, "hint-line", hintLayer);
  const hintBQ = board.line(state.A, state.B, "hint-line", hintLayer);
  const hintUA = board.segment(state.A, state.B, "hint-line faint", hintLayer);
  const hintUB = board.segment(state.A, state.B, "hint-line faint", hintLayer);
  const hintUM = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintMP = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintMQ = board.segment(state.A, state.B, "hint-line", hintLayer);
  const hintPQ = board.segment(state.A, state.B, "hint-line", hintLayer);

  /* Named points, each a dot and a label. */
  const DOT_CLASS = {
    C: "pt", D: "pt", E: "pt", F: "pt", N: "pt key",
    P: "pt centre", Q: "pt centre", T: "pt centre", S: "pt centre", U: "pt centre",
    PP: "pt soft", QQ: "pt soft", P0: "pt soft", Q0: "pt soft",
  };
  const dots = {};
  for (const key of Object.keys(DOT_CLASS)) {
    dots[key] = board.point(state.A, DOT_CLASS[key], key === "N" ? 5 : 4, dotLayer);
  }

  function makeLabel(key) {
    const node = board.el("text", { "text-anchor": "middle", "dominant-baseline": "central" },
      "pt-label", nameLayer);
    node.appendChild(document.createTextNode(BASE_NAME[key] || TITLE[key]));
    if (SUB[key]) board.el("tspan", { dy: "0.28em" }, "sub", node, SUB[key]);
    return node;
  }
  const labels = {};
  for (const key of Object.keys(TITLE)) labels[key] = makeLabel(key);

  /* ------------------------------------------------------------ handles */

  const handles = {};
  for (const key of Core.HANDLES) {
    handles[key] = board.handle(key, state[key], {
      r: 11, step: 5, shift: 20, layer: handleLayer,
      cls: "geom-handle",
      label: key === "M"
        ? "Point M, on the line AB. Drag it, or use the arrow keys to slide it"
        : `Point ${key} of the base. Drag it, or use the arrow keys to move it`,
      describe: (p) => `At ${Math.round(p.x)} across, ${Math.round(p.y)} down`,
      clamp: (q) => ({ x: q.x, y: Core.BASE_Y }),
      onMove: (p, name) => {
        state = Core.withPoint(state, name, p);
        render();
      },
    });
  }

  /* --------------------------------------------------------------- draw */

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  /**
   * Put a label near `at`, trying rings and turns around `prefer` and taking
   * the spot that collides least with the dots and labels already placed.
   */
  function place(node, at, prefer, taken) {
    let best = null, bestCost = Infinity;
    for (const far of [18, 26, 34]) {
      for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
        const a = prefer + turn;
        const q = {
          x: clamp(at.x + far * Math.cos(a), 16, Core.VIEW.width - 16),
          y: clamp(at.y + far * Math.sin(a), 14, Core.VIEW.height - 14),
        };
        const cost = taken.reduce((sum, o) =>
          sum + Math.max(0, 30 - Math.abs(o.x - q.x)) * Math.max(0, 20 - Math.abs(o.y - q.y)), 0);
        if (cost < bestCost) { best = q; bestCost = cost; }
        if (!cost) break;
      }
      if (!bestCost) break;
    }
    taken.push(best);
    node.setAttribute("x", best.x);
    node.setAttribute("y", best.y);
  }

  /** Which named points the applet shows for this position. */
  function shown() {
    const on = { C: true, D: true, E: true, F: true, N: true };
    if (state.statement2) on.S = true;
    if (state.statement3) { on.P = true; on.Q = true; on.T = true; }
    if (state.statement3 && state.hint) { on.PP = true; on.QQ = true; on.P0 = true; on.Q0 = true; }
    if (state.extra) on.U = true;
    return on;
  }

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function describe(d) {
    if (!d.N || Core.dist(d.N, d.M) < 1) {
      return "M is on top of N here. Move M away from A or B to see the second crossing.";
    }
    if (!state.statement1 && !state.statement2 && !state.statement3 && !state.extra) {
      return "Drag A, B or M to change the picture, then tick a statement to see what it adds.";
    }
    const out = [];
    if (state.statement1) out.push("N is where the lines AF and BC meet.");
    if (state.statement2) out.push("MN passes through S, the bottom of the circle on AB.");
    if (state.statement3) out.push("T, the midpoint of PQ, stays a quarter of AB above AB.");
    if (state.extra) out.push("The circle on PQ as diameter passes through M and U.");
    return out.join(" ");
  }

  function render() {
    const d = Core.compute(state);
    const degenerate = !d.N || Core.dist(d.N, d.M) < 0.5;

    base.set(state.A, state.B);
    square1.set([d.A, d.M, d.C, d.D]);
    square2.set([d.M, d.B, d.E, d.F]);
    circumA.set(d.circleA, d.circleA.r);
    circumB.set(d.circleB, d.circleB.r);

    // (1): N lies on AF and BC; hint: the circle on AB.
    stmtAF.show(state.statement1);
    stmtBC.show(state.statement1);
    if (state.statement1) { stmtAF.set(d.A, d.F); stmtBC.set(d.B, d.C); }
    hintAB1.show(state.statement1 && state.hint);
    if (state.statement1 && state.hint) hintAB1.set(d.circle, d.circle.r);

    // (2): the line MN; hint: NA, NB and the two 45° angles at N.
    const showMN = state.statement2 && !degenerate;
    stmtMN.show(showMN);
    if (showMN) stmtMN.set(d.M, d.N);
    const angleHint = state.statement2 && state.hint && !degenerate;
    hintAB2.show(state.statement2 && state.hint);
    if (state.statement2 && state.hint) hintAB2.set(d.circle, d.circle.r);
    hintNA.show(angleHint);
    hintNB.show(angleHint);
    hintArcA.show(angleHint);
    hintArcB.show(angleHint);
    if (angleHint) {
      hintNA.set(d.N, d.A);
      hintNB.set(d.N, d.B);
      hintArcA.set(d.N, d.A, d.M, 20);
      hintArcB.set(d.N, d.M, d.B, 26);
    }

    // (3): the line PQ; hint: the projections and the diagonals.
    stmtPQ.show(state.statement3);
    if (state.statement3) stmtPQ.set(d.P, d.Q);
    const projHint = state.statement3 && state.hint;
    hintPP0.show(projHint);
    hintQQ0.show(projHint);
    hintAP.show(projHint);
    hintBQ.show(projHint);
    if (projHint) {
      hintPP0.set(d.P, d.P0);
      hintQQ0.set(d.Q, d.Q0);
      hintAP.set(d.A, d.PP);
      hintBQ.set(d.B, d.QQ);
    }

    // extra: the circle on PQ as diameter; hint: U joins A, B and M, and MP, MQ.
    circT.show(state.extra);
    if (state.extra) circT.set(d.circleT, d.circleT.r);
    const extraHint = state.extra && state.hint;
    hintUA.show(extraHint);
    hintUB.show(extraHint);
    hintUM.show(extraHint);
    hintMP.show(extraHint);
    hintMQ.show(extraHint);
    hintPQ.show(extraHint);
    if (extraHint) {
      hintUA.set(d.U, d.A);
      hintUB.set(d.U, d.B);
      hintUM.set(d.U, d.M);
      hintMP.set(d.M, d.P);
      hintMQ.set(d.M, d.Q);
      hintPQ.set(d.P, d.Q);
    }

    // Dots and names.
    const on = shown();
    for (const key of Object.keys(dots)) {
      const p = d[key];
      const visible = !!p && !!on[key];
      dots[key].show(visible);
      if (visible) dots[key].set(p);
    }
    const taken = [];
    for (const key of Core.HANDLES) taken.push(state[key]);
    for (const key of Object.keys(dots)) if (on[key] && d[key]) taken.push(d[key]);
    const centre = { x: (state.A.x + state.B.x) / 2, y: Core.BASE_Y };
    for (const key of Object.keys(labels)) {
      const p = d[key];
      const visible = state.names && !!p && (on[key] || key === "A" || key === "B" || key === "M");
      labels[key].style.display = visible ? "" : "none";
      if (!visible) continue;
      const prefer = key === "M" ? Math.PI / 2 : key === "S" ? Math.PI / 2
        : Math.atan2(p.y - centre.y, p.x - centre.x);
      place(labels[key], p, prefer, taken);
    }

    for (const key of Core.HANDLES) handles[key].set(state[key]);
    for (const key of Object.keys(BOXES)) BOXES[key].checked = state[key];

    say(describe(d), state.explored ? "done" : null);

    // The position, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, M: state.M,
        statement1: state.statement1, statement2: state.statement2,
        statement3: state.statement3, extra: state.extra,
        hint: state.hint, names: state.names,
        explored: state.explored, moves: state.moves,
      });
    }
  }

  for (const key of Object.keys(BOXES)) {
    BOXES[key].addEventListener("change", () => {
      state = Core.withOption(state, key, BOXES[key].checked);
      render();
    });
  }
  resetBtn.addEventListener("click", () => {
    const explored = state.explored, moves = state.moves;
    state = Core.start();
    state.explored = explored;
    state.moves = moves;
    render();
  });

  board.onTheme(render);
  render();
})();
