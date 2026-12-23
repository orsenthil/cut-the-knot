"use strict";

/*
 * The page for Radical In Butterfly: drawing and input only. The construction
 * and all the claims live in radical-in-butterfly-core.js. Four focusable
 * handles ride on the circle; every line, reflected circle and label is redrawn
 * from the saved state. This is an illustration, so exploring it (making M the
 * midpoint of PQ with both overlays showing) ends it with "done".
 */

(function () {
  const Core = RadicalInButterflyCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const namesBox = document.getElementById("namesBox");
  const reflectionsBox = document.getElementById("reflectionsBox");
  const radicalsBox = document.getElementById("radicalsBox");
  const resetBtn = document.getElementById("resetBtn");

  let state = Core.start();

  const layers = {
    circle: board.layer("circle"),
    chords: board.layer("chords"),
    guides: board.layer("guides"),
    reflections: board.layer("reflections"),
    radicals: board.layer("radicals"),
    dots: board.layer("dots"),
    labels: board.layer("labels"),
    handles: board.layer("handles"),
  };

  /**
   * The status line also tells the player's record how the exploration ended.
   * "done" is the only result a demo can have; "win" and "lose" stay unused.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* Create each SVG object once; redraw with .set(...) so focus survives. */
  const mainCircle = board.circle(state.center, state.radius, "rib-circle", layers.circle);
  const chords = Core.NAMES.map((_, i) =>
    board.line(state[Core.NAMES[i]], state[Core.NAMES[(i + 1) % 4]], "rib-chord", layers.chords));
  const pqLine = board.line(state.center, state.center, "rib-pq", layers.chords);
  const guideA = board.line(state.center, state.center, "rib-guide", layers.guides);
  const guideB = board.line(state.center, state.center, "rib-guide", layers.guides);
  const reflectedCircle = board.circle(state.center, state.radius, "rib-reflected", layers.reflections);
  const reflectedA = board.line(state.center, state.center, "rib-reflect-line", layers.reflections);
  const reflectedB = board.line(state.center, state.center, "rib-reflect-line", layers.reflections);
  const secondCircle = board.circle(state.center, state.radius, "rib-radical-circle", layers.radicals);
  const thirdAxis = board.line(state.center, state.center, "rib-radical-axis", layers.radicals);

  const dots = {};
  for (const name of ["M", "P", "Q", "X", "Y", "Bp", "Cp"]) {
    dots[name] = board.point(state.center,
      "rib-dot" + (name === "Bp" || name === "Cp" ? " rib-dot-reflected" : ""),
      name === "M" ? 5 : 4.5, layers.dots);
  }

  const labelOffsets = {
    A: [-15, -11], B: [7, -9], C: [7, -11], D: [-16, 19],
    P: [-12, 18], Q: [5, 18], M: [7, -9], X: [-8, 19], Y: [6, 19],
    Bp: [7, 18], Cp: [7, -9],
  };
  const labels = {};
  for (const name of Object.keys(labelOffsets)) {
    const [dx, dy] = labelOffsets[name];
    labels[name] = board.label(state.center, name, "rib-label", dx, dy, layers.labels);
  }

  const handles = {};
  for (const name of Core.NAMES) {
    handles[name] = board.handle(name, state[name], {
      r: 10, step: 3, shift: 12, layer: layers.handles,
      label: "Point " + name + " on the circle. Drag it, or focus it and use the arrow keys to move it.",
      describe: (p) => "at board position " + Math.round(p.x) + ", " + Math.round(p.y),
      clamp: (p) => Core.onCircle(state, p),
      onMove: (p, which) => apply({ type: "point", name: which, point: p }),
    });
  }

  function visible(p) {
    return Boolean(p) && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x >= -4 && p.x <= Core.WIDTH + 4 && p.y >= -4 && p.y <= Core.HEIGHT + 4;
  }

  function putDot(name, p, on) {
    dots[name].show(Boolean(on && visible(p)));
    if (visible(p)) dots[name].set(p);
  }

  function putLabel(name, p, on) {
    labels[name].show(Boolean(on && visible(p)));
    if (visible(p)) labels[name].set(p);
  }

  /** Redraw everything from `state`, speak it, and save it for the tutor. */
  function render() {
    const g = Core.compute(state);
    const showNames = state.flags.names;
    const showReflections = state.flags.reflections;
    const showRadicals = state.flags.reflections && state.flags.radicals;

    mainCircle.set(state.center, state.radius);

    const ring = [state.A, state.B, state.C, state.D];
    /* AB, BC, CD, DA; PQ is drawn separately below. */
    chords.forEach((line, i) => {
      line.show(true);
      line.set(ring[i], ring[(i + 1) % 4]);
    });
    pqLine.show(g.chord && visible(g.P) && visible(g.Q));
    if (g.chord) pqLine.set(g.P, g.Q);
    guideA.show(g.defined && visible(g.M) && visible(state.A));
    guideB.show(g.defined && visible(g.M) && visible(state.B));
    if (g.defined) {
      guideA.set(g.M, state.A);
      guideB.set(g.M, state.B);
    }

    reflectedCircle.show(showReflections && Boolean(g.T));
    if (g.T) reflectedCircle.set(g.T.center, g.T.radius);
    const reflectLines = [reflectedA, reflectedB];
    [[g.Bp, state.B], [g.Cp, state.C]].forEach(([p, q], i) => {
      reflectLines[i].show(showReflections && g.defined && visible(p) && visible(q));
      if (g.defined && visible(p) && visible(q)) reflectLines[i].set(p, q);
    });
    secondCircle.show(showRadicals && Boolean(g.S));
    if (g.S) secondCircle.set(g.S.center, g.S.radius);
    thirdAxis.show(showRadicals && g.defined && visible(g.Bp) && visible(g.Cp));
    if (g.defined) thirdAxis.set(g.Bp, g.Cp);

    putDot("M", g.M, g.defined);
    putDot("P", g.P, g.chord);
    putDot("Q", g.Q, g.chord);
    putDot("X", g.X, g.defined);
    putDot("Y", g.Y, g.defined);
    putDot("Bp", g.Bp, showReflections && g.defined);
    putDot("Cp", g.Cp, showReflections && g.defined);

    for (const name of Core.NAMES) {
      handles[name].set(state[name]);
      putLabel(name, state[name], showNames);
    }
    putLabel("M", g.M, showNames && g.defined && d(state.B, g.M) > 10);
    putLabel("P", g.P, showNames && g.chord);
    putLabel("Q", g.Q, showNames && g.chord);
    putLabel("X", g.X, showNames && g.defined);
    putLabel("Y", g.Y, showNames && g.defined);
    putLabel("Bp", g.Bp, showNames && showReflections && g.defined);
    putLabel("Cp", g.Cp, showNames && showReflections && g.defined);

    namesBox.checked = state.flags.names;
    reflectionsBox.checked = state.flags.reflections;
    radicalsBox.checked = state.flags.radicals;
    /* The applet disables "radical axes" until reflections are showing. */
    radicalsBox.disabled = !state.flags.reflections;

    const r = g.residuals;
    if (!g.defined) {
      say("The four points need room, and the line through M must cross the circle. Drag a point to bring the picture back.", null);
    } else if (!g.claims.midpointPQ) {
      say("M is off the middle of PQ: MX and MY would not match. Drag A, B, C or D until M sits halfway along the chord.", null);
    } else if (g.finished && Core.result(state) === "done") {
      say(`Found it: M is the midpoint of PQ and of XY (MX = MY = ${fmt(r.xy / 2)}). The reflected circle meets T at P and Q.`, "done");
    } else if (!showRadicals) {
      say("M is halfway along PQ now. Tick reflections, then radical axes, to follow Ivan Guo's proof.", null);
    } else {
      say("M is halfway along PQ, but the proof is not complete yet. Drag a point or check the overlays.", null);
    }

    if (window.Track) window.Track.state(state);
  }

  function fmt(v) {
    return Number.isFinite(v) ? v.toFixed(2) : "—";
  }

  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);

  function apply(m) {
    const next = Core.move(state, m);
    if (!next) return;
    state = next;
    render();
  }

  namesBox.addEventListener("change", () =>
    apply({ type: "flag", name: "names", value: namesBox.checked }));
  reflectionsBox.addEventListener("change", () =>
    apply({ type: "flag", name: "reflections", value: reflectionsBox.checked }));
  radicalsBox.addEventListener("change", () => {
    if (radicalsBox.disabled) return;
    apply({ type: "flag", name: "radicals", value: radicalsBox.checked });
  });
  resetBtn.addEventListener("click", () => apply({ type: "reset" }));

  board.onTheme(() => render());
  render();
})();
