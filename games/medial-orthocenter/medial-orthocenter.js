"use strict";

/*
 * The page for Equal Circles, Medial Triangle and Orthocenter: drawing and
 * input only. The geometry is in medial-orthocenter-core.js.
 *
 * One SVG holds the triangle ABC with three draggable corners, the three
 * equal circles about them (radius from the slider, the applet's scrollbar),
 * the dashed lines through the midpoints, and the six points where circles
 * meet lines. The two layers the applet calls "statement" and "hint" and the
 * names are the three tick boxes. Every shape is made once and only moved
 * with .set(), so a corner keeps keyboard focus while it is dragged.
 */

(function () {
  const C = MedialOrthocenterCore;
  const statusEl = document.getElementById("status");
  const boxes = {
    showNames: document.getElementById("names"),
    showStatement: document.getElementById("statement"),
    showHint: document.getElementById("hint"),
  };
  const slider = document.getElementById("radius");
  const radiusOut = document.getElementById("radius-out");
  const newBtn = document.getElementById("newBtn");

  let state = C.start({});

  /** The line under the picture. An explored illustration ends as "done". */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  const board = Geom.board(document.getElementById("board"));
  const mids = board.layer("medial");
  const sidesL = board.layer("sides");
  const rings = board.layer("rings");
  const tri = board.layer("triangle");
  const around = board.layer("around");
  const hintL = board.layer("hint");
  const stmtL = board.layer("statement");
  const dots = board.layer("dots");
  const labels = board.layer("labels");
  const tops = board.layer("handles");

  const g0 = C.compute(state);
  const O = g0.A;

  const medialLines = [0, 1, 2].map(() => board.line(O, g0.B, "medial-line", mids));
  const sideLines = [0, 1, 2].map(() => board.line(O, g0.B, "side-line", sidesL));
  const ringShapes = ["a", "b", "c"].map((k) => board.circle(O, 1, "ring ring-" + k, rings));
  const triangle = board.polygon([g0.A, g0.B, g0.C], "tri-abc", tri);
  const circleAround = board.circle(O, 1, "circle-h", around);
  const altitudeH = [0, 1, 2].map(() => board.segment(O, g0.B, "altitude", hintL));
  const radiiH = [0, 1, 2, 3, 4, 5].map(() => board.segment(O, g0.B, "radius-mark", hintL));
  const altitudeS = [0, 1, 2].map(() => board.segment(O, g0.B, "altitude", stmtL));
  const spokes = [0, 1, 2, 3, 4, 5].map(() => board.segment(O, g0.B, "spoke", stmtL));
  const sixDots = [0, 1, 2, 3, 4, 5].map(() => board.point(O, "cut-dot", 4, dots));
  const dotH = board.point(O, "h-dot", 4.5, dots);
  const dotM = [0, 1, 2].map(() => board.point(O, "mid-dot", 3.5, dots));

  const NAMES = ["A", "B", "C", "H", "Ma", "Mb", "Mc", "U", "U′", "V", "V′", "W", "W′"];
  const offset = {
    A: [-5, -12], B: [-17, 18], C: [8, 18], H: [8, -8], Ma: [-4, 16], Mb: [8, -4], Mc: [-24, -4],
    "U": [6, -8], "U′": [6, -8], "V": [6, -8], "V′": [6, -8], "W": [6, -8], "W′": [6, -8],
  };
  const nameShapes = {};
  for (const n of NAMES) {
    const text = n;
    nameShapes[n] = board.label(O, text, "point-label", offset[n][0], offset[n][1], labels);
  }

  const describe = (p) => `at ${Math.round(p.x)} across, ${Math.round(p.y)} down in the drawing`;
  const onMove = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const handles = Object.fromEntries(["A", "B", "C"].map((name) => [name,
    board.handle(name, state[name], {
      r: 10, step: 5, shift: 5, layer: tops, clamp: C.clampPoint, describe, onMove,
      label: `Corner ${name} of triangle ABC. Drag it, or focus it and use the arrow keys to move it.`,
    })]));

  function render() {
    const g = C.compute(state);
    const ok = g.hOk;
    const medials = [[g.Mb, g.Mc], [g.Mc, g.Ma], [g.Ma, g.Mb]];
    const sides = [[g.A, g.B], [g.B, g.C], [g.C, g.A]];
    const centres = [g.A, g.B, g.C];
    for (let i = 0; i < 3; i++) {
      medialLines[i].set(medials[i][0], medials[i][1]);
      sideLines[i].set(sides[i][0], sides[i][1]);
      ringShapes[i].show(state.radius > 0).set(centres[i], Math.max(state.radius, 0.01));
    }
    triangle.set([g.A, g.B, g.C]);

    circleAround.show(!!g.circle && ok).set(g.circle ? g.circle.c : g.A, g.circle ? g.circle.r : 1);

    const pts = C.points(g);
    for (let i = 0; i < 6; i++) {
      const q = pts[i];
      sixDots[i].show(!!q).set(q ? q.p : g.A);
    }
    // Hint: the altitudes, and the equal radii from each corner to its two points.
    const feet = [g.Ha, g.Hb, g.Hc];
    for (let i = 0; i < 3; i++) {
      altitudeH[i].show(state.showHint && !state.showStatement).set(centres[i], feet[i]);
      altitudeS[i].show(state.showStatement).set(centres[i], feet[i]);
    }
    const cornerOf = (name) => (name[0] === "U" ? g.A : name[0] === "V" ? g.B : g.C);
    for (let i = 0; i < 6; i++) {
      const q = pts[i];
      radiiH[i].show(state.showHint && !!q).set(q ? cornerOf(q.name) : g.A, q ? q.p : g.A);
      spokes[i].show(state.showStatement && ok && !!g.circle && !!q).set(ok ? g.H : g.A, q ? q.p : g.A);
    }
    const showH = (state.showStatement || state.showHint) && ok;
    dotH.show(showH).set(ok ? g.H : g.A);
    const mp = [g.Ma, g.Mb, g.Mc];
    for (let i = 0; i < 3; i++) dotM[i].show(!(state.showStatement || state.showHint)).set(mp[i]);

    const at = { A: g.A, B: g.B, C: g.C, H: g.H, Ma: g.Ma, Mb: g.Mb, Mc: g.Mc };
    pts.forEach((q) => { at[q.name] = q.p; });
    for (const n of NAMES) {
      let p = at[n];
      let on = state.showNames && !!p;
      if (n === "H") on = on && showH;
      if (/^M/.test(n)) on = on && !(state.showStatement || state.showHint);
      nameShapes[n].show(on);
      if (p) nameShapes[n].set(p);
    }
    for (const name of ["A", "B", "C"]) handles[name].set(state[name]);

    boxes.showHint.disabled = !g.hasCircle;
    boxes.showStatement.disabled = !g.hasCircle;
    for (const k of C.OPTION_KEYS) boxes[k].checked = state[k];
    slider.value = String(state.radius);
    radiusOut.textContent = String(state.radius);
    slider.setAttribute("aria-valuetext", `radius ${state.radius}`);

    say(C.describe(g), state.explored ? "done" : null);

    // The picture, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({
        A: state.A, B: state.B, C: state.C, radius: state.radius,
        H: ok ? g.H : null,
        points: pts.map((q) => ({ name: q.name, x: q.p.x, y: q.p.y })),
        circle: g.circle ? { x: g.circle.c.x, y: g.circle.c.y, r: g.circle.r } : null,
        options: {
          showNames: state.showNames, showStatement: state.showStatement, showHint: state.showHint,
        },
      });
    }
  }

  for (const key of C.OPTION_KEYS) {
    boxes[key].addEventListener("change", () => {
      state = C.setOption(state, key, boxes[key].checked);
      render();
    });
  }
  slider.addEventListener("input", () => {
    state = C.setRadius(state, Number(slider.value));
    render();
  });
  newBtn.addEventListener("click", () => {
    state = C.start({});
    render();
  });

  board.onTheme(render);
  render();
})();
