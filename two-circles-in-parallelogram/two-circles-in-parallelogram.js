"use strict";

/*
 * The page for Two Circles in a Parallelogram: drawing and input only; all
 * geometry lives in two-circles-in-parallelogram-core.js. Corners A, B, C, D
 * reshape the parallelogram (dragging one reflects the opposite corner), and
 * centres O and Q slide on their angle bisectors, growing or shrinking the
 * two circles inscribed in the opposite corners. The yellow dots S and T are
 * where each circle last meets the diagonal AC; when they coincide the
 * applet draws the line of centres and enables the hint, which here does
 * the same. There is no win or loss: exploring the picture counts as a
 * finished play, and meeting the dots is the picture's goal.
 */

(function () {
  const Core = TwoCirclesInParallelogramCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBtn = document.getElementById("namesBtn");
  const hintBtn = document.getElementById("hintBtn");
  const resetBtn = document.getElementById("resetBtn");

  const layers = {
    circles: board.layer("circles"),
    figure: board.layer("figure"),
    centreline: board.layer("centreline"),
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
  const circleO = board.circle(state.A, 1, "circle-o", layers.circles);
  const circleQ = board.circle(state.A, 1, "circle-q", layers.circles);
  const fill = board.polygon([state.A, state.B, state.C, state.D], "para-fill", layers.figure);
  const sides = [0, 1, 2, 3].map(() => board.segment(state.A, state.B, "side", layers.figure));
  const diagonal = board.segment(state.A, state.C, "diagonal", layers.figure);
  const centreLine = board.segment(state.A, state.C, "centre-line", layers.centreline);
  const hintAO = board.segment(state.A, state.A, "hint-line", layers.hint);
  const hintCQ = board.segment(state.C, state.C, "hint-line", layers.hint);
  const dotS = board.point(state.A, "yellow-dot", 4, layers.dots);
  const dotT = board.point(state.A, "yellow-dot", 4, layers.dots);

  const offsets = {
    A: [-16, 19], B: [8, 19], C: [8, -10], D: [-17, -10], O: [-16, 20], Q: [8, 20],
  };
  const labels = {};
  for (const name of Object.keys(offsets)) {
    const [dx, dy] = offsets[name];
    labels[name] = board.label(state.A, name, "point-label", dx, dy, layers.labels);
  }

  function handlePoint(q) {
    return !!q && Number.isFinite(q.x) && Number.isFinite(q.y) &&
      q.x >= -20 && q.x <= Core.WIDTH + 20 && q.y >= -20 && q.y <= Core.HEIGHT + 20;
  }

  const cornerLabel = (name) =>
    "Point " + name + ", a corner of the parallelogram. Drag it, or focus it and use the arrow keys.";
  const handles = {};
  for (const name of ["A", "B", "C", "D"]) {
    handles[name] = board.handle(name, state[name], {
      r: 11, step: 3, shift: 12, layer: layers.handles,
      cls: "geom-handle corner-handle",
      label: cornerLabel(name),
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => Core.clampPoint(q),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }
  for (const name of ["O", "Q"]) {
    handles[name] = board.handle(name, state.A, {
      r: 11, step: 1, shift: 6, layer: layers.handles,
      cls: "geom-handle centre-handle",
      label: "Point " + name + ", the centre of a circle in a corner. " +
        "Drag it along the corner bisector, or focus it and use the arrow keys.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y) + ".",
      clamp: (q) => {
        const got = Core.centreFromPoint(state, name, q);
        return got ? got.centre : q;
      },
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function draw(g) {
    circleO.set(g.O || state.A, g.O ? g.rO : 1).show(!!g.O);
    circleQ.set(g.Q || state.A, g.Q ? g.rQ : 1).show(!!g.Q);

    fill.set([state.A, state.B, state.C, state.D]);
    [[state.A, state.B], [state.B, state.C], [state.C, state.D], [state.D, state.A]]
      .forEach((pair, i) => sides[i].set(pair[0], pair[1]));
    diagonal.set(state.A, state.C);

    // The applet draws the centre line only once the dots coincide.
    centreLine.set(g.O || state.A, g.Q || state.A).show(g.coincident && !!g.O && !!g.Q);
    hintAO.set(state.A, g.O || state.A).show(g.showHint && !!g.O);
    hintCQ.set(state.C, g.Q || state.C).show(g.showHint && !!g.Q);

    dotS.set(g.S || state.A, g.coincident ? 6 : 4).show(!!g.S && handlePoint(g.S));
    dotT.set(g.T || state.A, 4).show(!!g.T && !g.coincident && handlePoint(g.T));

    const spots = { A: state.A, B: state.B, C: state.C, D: state.D, O: g.O, Q: g.Q };
    for (const name of Object.keys(offsets)) {
      labels[name].set(spots[name] || state.A).show(state.showNames && handlePoint(spots[name]));
    }
    handles.A.set(state.A);
    handles.B.set(state.B);
    handles.C.set(state.C);
    handles.D.set(state.D);
    if (g.O) handles.O.set(g.O).show(true); else handles.O.show(false);
    if (g.Q) handles.Q.set(g.Q).show(true); else handles.Q.show(false);
  }

  function statusText(g) {
    if (!g.O || !g.Q || !g.S || !g.T) {
      return "A centre has reached its corner, so a yellow dot has gone missing. Drag O or Q away from the corner.";
    }
    if (g.coincident) {
      return g.showHint
        ? "The yellow dots coincide — the circles touch at that dot, on the line of centres. The dashed lines are the two bisectors."
        : "The yellow dots coincide: the circles touch at that dot, on the line of centres. Press Hint to see the two bisectors.";
    }
    if (state.moves === 0) {
      return "Drag O or Q to grow or shrink its circle. Can you make the two yellow dots meet on the diagonal?";
    }
    return "The yellow dots are " + g.distST.toFixed(1) + " apart. Keep dragging O or Q until they meet.";
  }

  /** Redraw, speak the picture, update the buttons and save the position. */
  function render(note) {
    const g = Core.compute(state);
    draw(g);
    namesBtn.setAttribute("aria-pressed", String(state.showNames));
    hintBtn.setAttribute("aria-pressed", String(g.showHint));
    hintBtn.disabled = !g.hintEnabled;
    hintBtn.textContent = state.hintWanted && g.hintEnabled ? "Hide hint" : "Show hint";
    say(note || statusText(g), Core.result(state));
    if (window.Track) window.Track.state(state);
  }

  function apply(m, note) {
    const next = Core.move(state, m);
    if (!next) {
      render("The hint is only there once the two yellow dots coincide.");
      return false;
    }
    state = next;
    render(note);
    return true;
  }

  namesBtn.addEventListener("click", () => apply({ type: "names" },
    state.showNames ? "Point names are now hidden." : "Point names are now shown."));
  hintBtn.addEventListener("click", () => apply({ type: "hint" },
    state.hintWanted
      ? "Hint hidden. The circles still touch where the dots met."
      : "Hint shown: the dashed lines are the bisectors the centres sit on."));
  resetBtn.addEventListener("click", () => apply({ type: "reset" },
    "Back to the opening parallelogram, with the centres at their starting spots."));

  document.addEventListener("keydown", (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") apply({ type: "reset" },
      "Back to the opening parallelogram, with the centres at their starting spots.");
    else if (k === "n") apply({ type: "names" });
    else if (k === "h") apply({ type: "hint" });
  });

  // Colours come from the site's tokens, so a theme flip needs no redraw of
  // colours; the hook keeps the saved position in sync.
  board.onTheme(() => draw(Core.compute(state)));
  render();
})();
