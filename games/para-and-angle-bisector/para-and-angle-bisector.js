"use strict";

/*
 * The page for Para And Angle Bisector: drawing and input only; all geometry
 * lives in para-and-angle-bisector-core.js. Five focusable handles A, B, C, D
 * and G stand on the parallelogram; G slides along line BC. The two circles,
 * the crossing F, the circumcentre E and (once E reaches the circle) the hint
 * with K, L, M are redrawn from the core's position. There is no win or loss:
 * exploring the picture counts as a finished play.
 */

(function () {
  const Core = ParaAndAngleBisectorCore;
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board("board");

  const layers = {
    circles: board.layer("circles"),
    guide: board.layer("guide"),
    figure: board.layer("figure"),
    hint: board.layer("hint"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  let state = Core.start();

  /** The status line. Its three classes are also how the record sees a result. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Every piece is made once and then moved by .set(), so a focused handle
     keeps focus through a redraw. */
  const circleBCD = board.circle(state.C, 1, "circle-bcd", layers.circles);
  const circleCFG = board.circle(state.C, 1, "circle-cfg", layers.circles);
  const fill = board.polygon([state.A, state.B, state.C, state.D], "para-fill", layers.figure);
  const sides = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "side", layers.figure));
  const guideBC = board.line(state.B, state.C, "guide-line", layers.guide);
  const guideAG = board.line(state.A, state.G, "bisector-line", layers.guide);
  const hintEB = board.segment(state.E || state.C, state.B, "hint-segment", layers.hint);
  const hintED = board.segment(state.E || state.C, state.D, "hint-segment", layers.hint);
  const simson = board.line(state.C, state.B, "simson-line", layers.hint);
  const rightK = board.rightAngle(state.C, state.B, state.D, 8, "hint-right", layers.hint);
  const rightL = board.rightAngle(state.C, state.B, state.D, 8, "hint-right", layers.hint);
  const rightM = board.rightAngle(state.C, state.B, state.D, 8, "hint-right", layers.hint);
  const arcAGB = board.angleArc(state.A, state.G, state.B, 22, "equal-arc", layers.hint);
  const arcDAG = board.angleArc(state.A, state.D, state.G, 30, "equal-arc", layers.hint);
  const arcHintB = board.angleArc(state.B, state.E || state.C, state.D, 18, "hint-arc", layers.hint);
  const arcHintD = board.angleArc(state.D, state.E || state.C, state.B, 18, "hint-arc", layers.hint);

  const dotF = board.point(state.C, "construct-dot", 4, layers.dots);
  const dotE = board.point(state.C, "center-dot", 5, layers.dots);
  const dotK = board.point(state.C, "hint-dot", 4, layers.dots);
  const dotL = board.point(state.C, "hint-dot", 4, layers.dots);
  const dotM = board.point(state.C, "hint-dot", 4, layers.dots);

  const offsets = {
    A: [-17, 18], B: [7, 18], C: [8, -9], D: [-18, -9], G: [8, -8],
    E: [8, -9], F: [-17, -9], K: [8, -8], L: [8, -8], M: [8, 17],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  function handlePoint(q) {
    return Number.isFinite(q.x) && Number.isFinite(q.y) &&
      q.x >= 0 && q.x <= Core.WIDTH && q.y >= 0 && q.y <= Core.HEIGHT;
  }

  const handles = {};
  for (const name of Core.HANDLES) {
    handles[name] = board.handle(name, state[name], {
      r: 11,
      step: 3,
      shift: 5,
      cls: "geom-handle " + (name === "G" ? "g-handle" : "corner-handle"),
      layer: layers.handles,
      label: "Point " + name + ". Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) +
        (name === "G" ? ", on the line through B and C" : "") + ".",
      clamp: (q) => (name === "G"
        ? Core.along(state.B, state.C, Core.coefFromPoint(q, state.B, state.C, state.coef))
        : Core.clampPoint(q)),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw(g) {
    circleBCD.set(g.circleBCD ? g.circleBCD.center : state.C,
      g.circleBCD ? g.circleBCD.radius : 1).show(!!g.circleBCD);
    circleCFG.set(g.E || state.C, g.circleCFG ? g.circleCFG.radius : 1).show(!!g.circleCFG);

    fill.set([state.A, state.B, state.C, state.D]);
    [[state.A, state.B], [state.B, state.C], [state.C, state.D], [state.D, state.A]]
      .forEach((pair, i) => sides[i].set(pair[0], pair[1]));
    guideBC.set(state.B, state.C);
    guideAG.set(state.A, state.G).show(handlePoint(g.A) && handlePoint(g.G));

    dotF.set(g.F || state.C).show(!!g.F && handlePoint(g.F));
    dotE.set(g.E || state.C).show(!!g.E && handlePoint(g.E));

    const hint = g.showHint && !!g.F && !!g.E;
    hintEB.set(g.E || state.C, state.B).show(hint);
    hintED.set(g.E || state.C, state.D).show(hint);
    simson.set(g.K, g.M).show(hint && !!g.L);
    rightK.set(g.K, state.C, state.G, 9).show(hint);
    rightL.set(g.L || state.C, state.C, g.F || state.G, 9).show(hint);
    rightM.set(g.M, state.B, state.D, 9).show(hint);
    arcAGB.set(state.A, state.G, state.B, 22).show(g.finished && handlePoint(state.A));
    arcDAG.set(state.A, state.D, state.G, 30).show(g.finished && handlePoint(state.A));
    arcHintB.set(state.B, g.E || state.C, state.D, 18).show(hint);
    arcHintD.set(state.D, g.E || state.C, state.B, 18).show(hint);
    dotK.set(g.K).show(hint);
    dotL.set(g.L || state.C).show(hint && !!g.L);
    dotM.set(g.M).show(hint);

    const spots = { A: state.A, B: state.B, C: state.C, D: state.D, G: state.G,
      E: g.E, F: g.F, K: g.K, L: g.L, M: g.M };
    for (const name of Object.keys(offsets)) {
      const p = spots[name];
      labels[name].set(p || state.A).show(handlePoint(p) &&
        (state.showNames ? ["K", "L", "M"].indexOf(name) < 0 : ["A", "B", "C", "D", "G"].indexOf(name) < 0) &&
        (name !== "K" && name !== "L" && name !== "M" || hint));
    }
    for (const name of Core.HANDLES) handles[name].set(state[name]);
  }

  function statusText(g) {
    if (!g.F || !g.E) {
      return "The line from A is parallel to the top side, so F has run off the picture. Drag G to bring it back.";
    }
    if (state.moves === 0) {
      return "Drag G along the line through B and C until E lands on the circle through B, C and D.";
    }
    if (g.finished) {
      const note = g.showHint
        ? " The hint shows the equal angles and the straight line through K, L and M."
        : " Press Hint for the reason.";
      return "E is on the circle through B, C and D: the line from A splits angle DAB into two equal parts." + note;
    }
    return "E is still off the circle through B, C and D; keep sliding G along BC until the two angles at A match.";
  }

  /** Redraw, speak the picture, update the buttons and save the position. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    hintBtn.setAttribute("aria-pressed", String(g.showHint));
    hintBtn.disabled = !g.finished;
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("The hint is only available once E is on the circle through B, C and D.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () => apply({ type: "names" },
    state.showNames ? "Point names are hidden." : "Point names are shown."));
  hintBtn.addEventListener("click", () => apply({ type: "hint" },
    state.hintWanted ? "Hint hidden: the two equal angles and the line through K, L and M are gone."
      : "Hint shown: E joins to B and D, the angles at A match, and K, L and M lie on one line."));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to the opening parallelogram; G is at its starting spot on BC."));

  // Colours come from the site's tokens, so a theme flip needs no new
  // colours; redrawing keeps focus and the saved position in sync.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
