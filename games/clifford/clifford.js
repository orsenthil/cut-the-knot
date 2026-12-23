"use strict";

/*
 * Browser UI for Clifford's chain. All the geometry — the recursive chain
 * of circles and meeting points, with the applet's two display switches —
 * lives in clifford-core.js; this file only draws it and takes input.
 *
 * Seven lines, each with two draggable endpoints. Checkboxes in the applet
 * become toggle buttons here: Circles, Intersections, and one button per
 * line (keys 1-7 do the same). "New lines" deals seven fresh lines joining
 * opposite edges, keeping the current switch and line choices.
 */

(() => {
  const C = CliffordCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const view = board.viewBox;

  const circlesLayer = board.layer("circles");
  const linesLayer = board.layer("lines");
  const labelsLayer = board.layer("labels");
  const pointsLayer = board.layer("points");
  const handlesLayer = board.layer("handles");

  let state = C.start({});

  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Fixed pools, sized for seven lines: one object per subset at each level.
     Elements are created once, then moved, recoloured by level and shown or
     hidden, so handles keep focus across a redraw. */
  const comb = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); };
  const circlePools = {}, pointPools = {};
  for (let level = 3; level <= 7; level++) {
    circlePools[level] = [];
    pointPools[level] = [];
    for (let i = 0; i < comb(7, level); i++) {
      circlePools[level].push(board.circle({ x: 0, y: 0 }, 1, "chain-circle", circlesLayer));
      pointPools[level].push(board.point({ x: 0, y: 0 }, "chain-point", 5, pointsLayer));
    }
  }
  const drawLines = [];
  for (let i = 0; i < C.N_LINES; i++) {
    drawLines.push(board.line(state.points[2 * i], state.points[2 * i + 1], "chain-line", linesLayer));
  }
  const lineLabels = [];
  for (let i = 0; i < C.N_LINES; i++) {
    lineLabels.push(board.label(state.points[2 * i], String(i + 1), "line-label", 8, -8, labelsLayer));
  }

  const clampPoint = (p) => ({
    x: Geom.clamp(p.x, 3, C.WIDTH - 3),
    y: Geom.clamp(p.y, 1, C.HEIGHT - 3),
  });
  const handles = [];
  for (let i = 0; i < C.N_LINES; i++) {
    const pair = [];
    for (const [end, word] of [["a", "first"], ["b", "second"]]) {
      const idx = 2 * i + (end === "b" ? 1 : 0);
      pair.push(board.handle(`p${idx}`, state.points[idx], {
        r: 8, step: 4, shift: 20, layer: handlesLayer, clamp: clampPoint,
        label: `Line ${i + 1}, ${word} point. Drag it, or focus it and use the arrow keys to move it.`,
        describe: (p) => `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`,
        onMove: (p) => {
          state = C.withLinePoint(state, i, end, p);
          render();
        },
      }));
    }
    handles.push(pair);
  }

  const finiteCircle = (c) => Boolean(c) && Number.isFinite(c.x) && Number.isFinite(c.y) && Number.isFinite(c.r) && c.r >= 0;

  function render() {
    const a = C.analyse(state);
    const shownCount = a.shown.length;

    for (const level of Object.keys(circlePools)) {
      circlePools[level].forEach((o) => o.show(false));
      pointPools[level].forEach((o) => o.show(false));
    }
    const usedCircle = {}, usedPoint = {};
    for (const e of a.events) {
      const cls = `chain-circle cc${e.colorIndex} l${e.level}`;
      if (e.type === "circle") {
        const pool = circlePools[e.level];
        const i = usedCircle[e.level] || 0;
        usedCircle[e.level] = i + 1;
        if (!pool || i >= pool.length || !finiteCircle(e.circle)) continue;
        pool[i].node.setAttribute("class", cls);
        pool[i].set(e.circle, e.circle.r).show(true);
      } else {
        const pool = pointPools[e.level];
        const i = usedPoint[e.level] || 0;
        usedPoint[e.level] = i + 1;
        if (!pool || i >= pool.length || !Number.isFinite(e.point.x) || !Number.isFinite(e.point.y)) continue;
        pool[i].node.setAttribute("class", `chain-point cc${e.colorIndex} l${e.level}`);
        pool[i].set(e.point, 5).show(true);
      }
    }

    for (let i = 0; i < C.N_LINES; i++) {
      const on = Boolean(state.shown[i]);
      const A = state.points[2 * i], B = state.points[2 * i + 1];
      drawLines[i].show(on);
      if (on) drawLines[i].set(A, B);
      lineLabels[i].show(on);
      if (on) {
        // Near the first endpoint, as in the applet: midpoints of steep
        // lines all pile up in the middle of the board.
        const near = { x: A.x + (B.x - A.x) * 0.16, y: A.y + (B.y - A.y) * 0.16 };
        lineLabels[i].set(near);
      }
      handles[i][0].show(on);
      handles[i][1].show(on);
      if (on) {
        handles[i][0].set(A);
        handles[i][1].set(B);
      }
    }

    if (shownCount < 3) {
      say("Show at least three lines to start the chain.", "");
    } else if (!state.showCircles && !state.showCommon) {
      say(`${shownCount} lines shown. Turn on Circles, Intersections, or both to see what they make.`, "");
    } else if (!a.result || !Number.isFinite(a.result.x) || !Number.isFinite(a.result.r)) {
      if (state.showCircles && !state.showCommon && shownCount >= 4) {
        say("The grey circles are the circumcircles of every three shown lines. Turn on Intersections too — the higher circles are drawn through the meeting points.", "");
      } else {
        say("These lines are in a special position — two are parallel, or three meet in one point — so the next circle or point is not a finite one. Drag a dot to change them.", "");
      }
    } else if (shownCount === 3) {
      say(state.showCircles
        ? "Three lines make a triangle, and the grey circle passes through its three corners."
        : "Turn on Circles to draw the circle through the three corners where the lines cross.", "");
    } else if (shownCount === 4) {
      say(state.showCommon
        ? "The four grey circles all pass through the magenta dot: that is where they meet."
        : "Turn on Intersections to mark where the four grey circles meet.", "");
    } else if (shownCount === 5) {
      say(state.showCommon
        ? (state.showCircles
          ? "The five magenta dots — one from each set of four lines — all lie on the magenta circle."
          : "The five magenta meeting points are marked. Turn on Circles to see the circle through them.")
        : "Turn on Intersections too — the five-line circle is drawn through the meeting points.", "");
    } else if (shownCount === 6) {
      say(state.showCommon
        ? "The six magenta circles all pass through the one red dot."
        : "Turn on Intersections to mark where the six magenta circles meet.", "");
    } else {
      say(state.showCommon
        ? "The seven red dots all lie on the red circle."
        : "Turn on Intersections too — the seven-line circle is drawn through the red dots.", "");
    }

    if (window.Track) window.Track.state(state);
  }

  function syncButtons() {
    const circlesBtn = document.getElementById("circlesBtn");
    circlesBtn.setAttribute("aria-pressed", String(state.showCircles));
    circlesBtn.textContent = state.showCircles ? "Hide circles" : "Show circles";
    circlesBtn.setAttribute("aria-label", `${state.showCircles ? "Hide" : "Show"} the chain circles`);
    const commonBtn = document.getElementById("commonBtn");
    commonBtn.setAttribute("aria-pressed", String(state.showCommon));
    commonBtn.textContent = state.showCommon ? "Hide intersections" : "Show intersections";
    commonBtn.setAttribute("aria-label", `${state.showCommon ? "Hide" : "Show"} the meeting points`);
    for (let i = 0; i < C.N_LINES; i++) {
      const btn = document.getElementById(`line${i + 1}Btn`);
      btn.setAttribute("aria-pressed", String(state.shown[i]));
      btn.setAttribute("aria-label", `${state.shown[i] ? "Hide" : "Show"} line ${i + 1}`);
      btn.classList.toggle("off", !state.shown[i]);
    }
  }

  document.getElementById("newBtn").addEventListener("click", () => {
    state = C.start({
      points: C.newPoints(Math.random),
      shown: state.shown,
      showCircles: state.showCircles,
      showCommon: state.showCommon,
    });
    syncButtons();
    render();
  });
  document.getElementById("circlesBtn").addEventListener("click", () => {
    state = C.withFlag(state, "showCircles", !state.showCircles);
    syncButtons();
    render();
  });
  document.getElementById("commonBtn").addEventListener("click", () => {
    state = C.withFlag(state, "showCommon", !state.showCommon);
    syncButtons();
    render();
  });
  for (let i = 0; i < C.N_LINES; i++) {
    document.getElementById(`line${i + 1}Btn`).addEventListener("click", () => {
      state = C.withShown(state, i, !state.shown[i]);
      syncButtons();
      render();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (/^[1-7]$/.test(e.key)) {
      const i = Number(e.key) - 1;
      state = C.withShown(state, i, !state.shown[i]);
      syncButtons();
      render();
    }
  });

  board.onTheme(render);
  syncButtons();
  render();
})();
