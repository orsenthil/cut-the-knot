"use strict";

/*
 * The page for NBalls At Bottom: drawing and input only; the geometry is in
 * n-balls-at-bottom-core.js. The rack is an SVG with one focusable handle per
 * bottom ball; handles are created once and only moved, so keyboard focus
 * survives a redraw. Upper layers, the hint's broken lines and the statement's
 * guides are shape pools that are resized in place on every render.
 */

(function () {
  const Core = NBallsAtBottomCore;
  const Geom = window.Geom;
  const statusEl = document.getElementById("status");
  const nInput = document.getElementById("nInput");
  const minusBtn = document.getElementById("minusBtn");
  const plusBtn = document.getElementById("plusBtn");
  const percentInput = document.getElementById("percentInput");
  const percentValue = document.getElementById("percentValue");
  const hintChk = document.getElementById("hintChk");
  const statementChk = document.getElementById("statementChk");
  const namesChk = document.getElementById("namesChk");
  const resetBtn = document.getElementById("resetBtn");
  const board = Geom.board(document.getElementById("board"));

  const rackLayer = board.layer("rack");
  const guideLayer = board.layer("guides");
  const ballLayer = board.layer("balls");
  const labelLayer = board.layer("labels");
  const dotLayer = board.layer("dots");
  const handleLayer = board.layer("handles");

  const floor = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "rack-line", rackLayer);
  const leftWall = board.segment({ x: 0, y: 0 }, { x: 0, y: 1 }, "rack-line", rackLayer);
  const rightWall = board.segment({ x: 1, y: 0 }, { x: 1, y: 1 }, "rack-line", rackLayer);
  /* Max balls in all layers together for N=10: 10+9+...+1 = 55. */
  const MAX_BALLS = 55;
  const MAX_LINKS = 45;
  const MAX_EDGES = 9;
  const circles = Array.from({ length: MAX_BALLS }, () =>
    board.circle({ x: 0, y: 0 }, 1, "ball", ballLayer));
  const links = Array.from({ length: MAX_LINKS }, () =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "touch-line", guideLayer));
  const heavy = Array.from({ length: MAX_EDGES * 2 }, () =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "heavy-line", guideLayer));
  const statement = Array.from({ length: 3 }, () =>
    board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "statement-line", guideLayer));
  const midLine = board.segment({ x: 0, y: 0 }, { x: 1, y: 0 }, "mid-line", guideLayer);
  const keyDots = Array.from({ length: 3 }, () =>
    board.point({ x: 0, y: 0 }, "key-dot", 2.6, dotLayer));
  const labels = Array.from({ length: Core.N_MAX }, () =>
    board.label({ x: 0, y: 0 }, "", "point-label", 0, -4, labelLayer));

  const handles = Array.from({ length: Core.N_MAX }, (_, i) =>
    board.handle("B" + (i + 1), { x: 0, y: 0 }, {
      r: 7, step: 2, shift: 10, cls: "geom-handle ball-handle", layer: handleLayer,
      label: "Ball " + (i + 1) + " in the bottom row. Drag it left or right, or focus it and use the arrow keys.",
      clamp: (q) => ({ x: Geom.clamp(q.x, state.left + state.radius, state.right - state.radius), y: state.baseY }),
      onMove: (p) => {
        state = Core.moveBall(state, i, p.x);
        render();
      },
    }));

  let state = Core.start({
    n: Number(nInput.value),
    percent: Number(percentInput.value),
    hint: hintChk.checked,
    statement: statementChk.checked,
    showNames: namesChk.checked,
  });

  /** The shared status line. A demo has no win or loss, so no kind is ever set. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const layers = Core.stack(state);
    const t = Core.theorem(state);
    const hint = state.hint;
    const topY = 10;

    floor.set({ x: state.left, y: state.baseY }, { x: state.right, y: state.baseY });
    leftWall.set({ x: state.left, y: topY }, { x: state.left, y: state.baseY });
    rightWall.set({ x: state.right, y: topY }, { x: state.right, y: state.baseY });

    let ci = 0, li = 0;
    for (let k = 0; k < layers.length; k++) {
      const row = layers[k];
      for (const c of row) {
        if (!c) continue;
        const shape = circles[ci++];
        if (!shape) continue;
        shape.set(c, c.r);
        shape.node.setAttribute("class", hint ? "ball hinted" : "ball");
        shape.show(true);
      }
      for (let j = 0; j + 1 < row.length; j++) {
        if (!row[j] || !row[j + 1] || !links[li]) continue;
        links[li].set(row[j], row[j + 1]);
        links[li].show(hint);
        li++;
      }
    }
    for (let i = li; i < links.length; i++) links[i].show(false);
    for (let i = ci; i < circles.length; i++) circles[i].show(false);

    const broken = Core.brokenLines(state);
    let ei = 0;
    for (let k = 0; k + 1 < broken.left.length; k++) {
      const a = broken.left[k], b = broken.left[k + 1];
      if (a && b) heavy[ei++].set(a, b);
    }
    for (let k = 0; k + 1 < broken.right.length; k++) {
      const a = broken.right[k], b = broken.right[k + 1];
      if (a && b) heavy[ei++].set(a, b);
    }
    for (let i = 0; i < heavy.length; i++) heavy[i].show(hint && i < ei);

    const first = layers[0][0], last = layers[0][state.n - 1];
    const apex = layers[state.n - 1] && layers[state.n - 1][0];
    const showStatement = state.statement;
    statement[0].set({ x: state.left, y: state.baseY }, first);
    statement[1].set(first, { x: state.right, y: state.baseY });
    statement[2].set(last, first);
    for (let i = 0; i < statement.length; i++) statement[i].show(showStatement);
    midLine.show(showStatement && !!apex);
    if (apex) midLine.set(apex, { x: t.midX, y: state.baseY });

    keyDots[0].set(first);
    keyDots[1].set(last);
    keyDots[2].show(!!apex);
    if (apex) keyDots[2].set(apex);

    for (let i = 0; i < labels.length; i++) {
      labels[i].show(i < state.n && state.showNames);
      if (i < state.n) labels[i].set(state.balls[i], "B" + (i + 1));
    }
    for (let i = 0; i < handles.length; i++) {
      handles[i].show(i < state.n);
      if (i < state.n) handles[i].set(state.balls[i]);
    }

    if (!t.possible) {
      say("A gap here is too wide for a ball to rest on the two below it. Move a bottom ball closer.");
    } else {
      const gap = Math.abs(t.distLeft - t.distRight);
      say("Top ball centre x = " + t.top.x.toFixed(1) +
        "; middle of the base = " + t.midX.toFixed(1) +
        ". Distances to the end balls differ by " + gap.toFixed(2) + ".");
    }

    // Plain, board-unit position for the player's record and the tutor.
    if (window.Track) window.Track.state(Core.position(state));
  }

  function setCount(n) {
    const clamped = Geom.clamp(Math.round(n), Core.N_MIN, Core.N_MAX);
    nInput.value = String(clamped);
    state = Core.setN(state, clamped);
    render();
  }

  function setPercent(p) {
    const clamped = Geom.clamp(Math.round(p), Core.PERCENT_MIN, Core.PERCENT_MAX);
    percentInput.value = String(clamped);
    percentValue.textContent = clamped + "%";
    state = Core.setPercent(state, clamped);
    render();
  }

  minusBtn.addEventListener("click", () => setCount(state.n - 1));
  plusBtn.addEventListener("click", () => setCount(state.n + 1));
  nInput.addEventListener("change", () => setCount(Number(nInput.value)));
  percentInput.addEventListener("input", () => setPercent(Number(percentInput.value)));
  hintChk.addEventListener("change", () => {
    state = Core.setFlag(state, "hint", hintChk.checked);
    render();
  });
  statementChk.addEventListener("change", () => {
    state = Core.setFlag(state, "statement", statementChk.checked);
    render();
  });
  namesChk.addEventListener("change", () => {
    state = Core.setFlag(state, "names", namesChk.checked);
    render();
  });
  resetBtn.addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(() => render());
  render();
})();
