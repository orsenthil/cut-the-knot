"use strict";

/*
 * Morley Circles — the drawing and input; all geometry lives in
 * morley-circles-core.js.
 *
 * Three focusable corner handles sit in a 400x250 SVG. The core supplies the
 * six surrounding triangle centres, the Morley triangle, the chosen joining
 * lines and the optional equilateral "Napoleon" triangles; this file only
 * puts those numbers on the screen and reads the applet's options. Colours
 * are classes mapped to the site's tokens, so a theme flip needs no recompute.
 */

(function () {
  const Core = MorleyCirclesCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const denInput = document.getElementById("denInput");
  const numInput = document.getElementById("numInput");
  const fractionText = document.getElementById("fractionText");
  const inRadio = document.getElementById("inRadio");
  const circRadio = document.getElementById("circRadio");
  const extendChk = document.getElementById("extendChk");
  const triChk = document.getElementById("triChk");
  const napChk = document.getElementById("napChk");
  const circlesChk = document.getElementById("circlesChk");
  const modeRadios = Array.from(document.querySelectorAll('input[name="lineMode"]'));
  const napLabel = document.getElementById("napLabel");

  let state = Core.start({});

  /* Back to front: circles, optional triangles, lines, dots, frame, handles. */
  const circleLayer = board.layer("circles");
  const napoleonLayer = board.layer("napoleon");
  const morleyLayer = board.layer("morley");
  const lineLayer = board.layer("lines");
  const dotLayer = board.layer("dots");
  const frameLayer = board.layer("frame");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const CENTER_KEYS = ["QA", "OB", "QB", "OC", "QC", "OA"];
  const circles = CENTER_KEYS.map((key) => board.circle(Core.CENTER, 1,
    "center-circle " + (key[0] === "Q" ? "circle-q" : "circle-o"), circleLayer));
  const centerDots = CENTER_KEYS.map((key) => board.point(Core.CENTER,
    "center-dot " + (key[0] === "Q" ? "dot-q" : "dot-o"), 3.2, dotLayer));

  const morleyEdges = [0, 1, 2].map(() => board.segment(Core.CENTER, Core.CENTER, "morley-edge", morleyLayer));
  const spokes = [0, 1, 2].map(() => [0, 1].map(() =>
    board.segment(Core.CENTER, Core.CENTER, "spoke", morleyLayer)));
  const triangleEdges = [0, 1, 2].map(() =>
    board.segment(Core.CENTER, Core.CENTER, "tri-edge", frameLayer));
  const lineNear = [0, 1, 2].map(() => board.segment(Core.CENTER, Core.CENTER, "guide", lineLayer));
  const lineFar = [0, 1, 2].map(() => board.line(Core.CENTER, Core.CENTER, "guide-far", lineLayer));

  // Two Napoleon families: their three base sides and six apex sides.
  const napFamilies = [0, 1].map(() => ({
    base: [0, 1, 2].map(() => board.segment(Core.CENTER, Core.CENTER, "nap-base", napoleonLayer)),
    apex: [0, 1, 2, 3, 4, 5].map(() =>
      board.segment(Core.CENTER, Core.CENTER, "nap-apex", napoleonLayer)),
  }));

  const cornerLabels = ["A", "B", "C"].map((name, i) =>
    board.label(Core.CENTER, name, "point-label", -12, -10, labelLayer));
  const morleyLabels = ["A′", "B′", "C′"].map((name) =>
    board.label(Core.CENTER, name, "morley-label", 7, -5, labelLayer));

  const handles = ["A", "B", "C"].map((name, i) => board.handle(name, state.vertices[i], {
    step: 6, shift: 18, r: 8, layer: handleLayer, cls: "geom-handle",
    label: "Corner " + name + ". Drag it, or focus it and use the arrow keys, to move the triangle.",
    clamp: (p) => Core.clampPoint(p),
    onMove: (p) => {
      state = Core.moveVertex(state, i, p);
      render();
    },
  }));

  /** `#status` is how the player's record sees a finished exploration. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function setNapoleonEnabled() {
    // The old applet disabled the Napoleons box whenever Circumcentres was on.
    const enabled = state.which === 0;
    napChk.disabled = !enabled;
    napLabel.classList.toggle("disabled-label", !enabled);
  }

  function render() {
    const g = Core.geometry(state);
    const finite = (p) => Core.valid(p);
    const readable = g && g.drawable && g.morleys.every(finite);

    CENTER_KEYS.forEach((key, i) => {
      const cc = g && g.circles[key];
      const show = !!cc && state.showCircles && finite(cc.c) && Number.isFinite(cc.r);
      circles[i].show(show);
      centerDots[i].show(!!cc && finite(cc.c));
      if (cc && finite(cc.c)) {
        circles[i].set(cc.c, cc.r);
        centerDots[i].set(cc.c);
      }
    });

    for (let i = 0; i < 3; i++) {
      const next = g.vertices[(i + 1) % 3];
      triangleEdges[i].set(g.vertices[i], next);
      triangleEdges[i].show(true);
      cornerLabels[i].set(g.vertices[i], "ABC"[i], -12, -10);
      cornerLabels[i].show(true);
      handles[i].set(state.vertices[i]);
    }

    if (readable) {
      const M = g.morleys;
      for (let i = 0; i < 3; i++) {
        morleyEdges[i].set(M[i], M[(i + 1) % 3]);
        morleyEdges[i].show(true);
        spokes[i][0].set(M[i], g.vertices[i]);
        spokes[i][1].set(M[i], g.vertices[(i + 1) % 3]);
        spokes[i].forEach((s) => s.show(true));
        morleyLabels[i].set(M[i], ["A′", "B′", "C′"][i], 7, -5);
        morleyLabels[i].show(true);
      }
    } else {
      morleyEdges.forEach((s) => s.show(false));
      spokes.forEach((pair) => pair.forEach((s) => s.show(false)));
      morleyLabels.forEach((l) => l.show(false));
    }

    const lines = g && g.lines ? g.lines : [];
    for (let i = 0; i < 3; i++) {
      const ln = lines[i];
      const use = !!ln && finite(ln[0]) && finite(ln[1]);
      lineNear[i].show(use && !state.extendLines);
      lineFar[i].show(use && state.extendLines);
      if (use) {
        lineNear[i].set(ln[0], ln[1]);
        lineFar[i].set(ln[0], ln[1]);
      }
    }

    // DrawNapoleon is called unless both boxes are off on circumcentres.
    const callNapoleon = state.which !== 0 || state.showNapoleon || state.showTriangles;
    const showBase = state.showTriangles || (state.showNapoleon && state.which === 0);
    const showApex = state.showNapoleon;
    for (let f = 0; f < 2; f++) {
      const n = callNapoleon && g && g.drawable ? g.napoleons[f] : null;
      const base = n && n.base;
      for (let i = 0; i < 3; i++) {
        const s = napFamilies[f].base[i];
        const use = !!base && finite(base[i]) && finite(base[(i + 1) % 3]) && showBase;
        s.show(use);
        if (use) s.set(base[i], base[(i + 1) % 3]);
      }
      const apexPairs = [[n && n.apexBC, base && base[1]], [n && n.apexBC, base && base[2]],
        [n && n.apexCA, base && base[2]], [n && n.apexCA, base && base[0]],
        [n && n.apexAB, base && base[0]], [n && n.apexAB, base && base[1]]];
      for (let i = 0; i < 6; i++) {
        const s = napFamilies[f].apex[i];
        const [a, b] = apexPairs[i];
        const use = !!a && !!b && finite(a) && finite(b) && showApex;
        s.show(use);
        if (use) s.set(a, b);
      }
    }

    const value = String(state.denominator);
    const bottom = String(state.numerator);
    if (denInput.value !== value) denInput.value = value;
    if (numInput.value !== bottom) numInput.value = bottom;
    fractionText.textContent = "Angle slices: " + Core.fraction.label(state) + " of each corner";
    inRadio.checked = state.which === 0;
    circRadio.checked = state.which === 1;
    extendChk.checked = state.extendLines;
    triChk.checked = state.showTriangles;
    napChk.checked = state.showNapoleon;
    circlesChk.checked = state.showCircles;
    modeRadios.forEach((r, i) => { r.checked = Number(r.value) === state.whichLines; });
    setNapoleonEnabled();

    let message = Core.describe(state);
    if (g && Number.isFinite(g.area)) message += " Area: " + g.area.toFixed(1) + ".";
    say(message, state.explored ? "done" : null);

    // The position, in board units, for the player's record and the tutor.
    if (window.Track) {
      window.Track.state({
        vertices: state.vertices, denominator: state.denominator,
        numerator: state.numerator, which: state.which,
        extendLines: state.extendLines, showTriangles: state.showTriangles,
        showNapoleon: state.showNapoleon, showCircles: state.showCircles,
        whichLines: state.whichLines, explored: state.explored,
        morleys: g && g.morleys, circles: g && g.circles,
      });
    }
  }

  denInput.addEventListener("input", () => {
    state = Core.setFraction(state, Number(denInput.value), state.numerator);
    render();
  });
  numInput.addEventListener("input", () => {
    state = Core.setFraction(state, state.denominator, Number(numInput.value));
    render();
  });
  inRadio.addEventListener("change", () => {
    state = Core.setOption(state, "which", 0);
    render();
  });
  circRadio.addEventListener("change", () => {
    state = Core.setOption(state, "which", 1);
    render();
  });
  extendChk.addEventListener("change", () => {
    state = Core.setOption(state, "extendLines", extendChk.checked);
    render();
  });
  triChk.addEventListener("change", () => {
    state = Core.setOption(state, "showTriangles", triChk.checked);
    render();
  });
  napChk.addEventListener("change", () => {
    state = Core.setOption(state, "showNapoleon", napChk.checked);
    render();
  });
  circlesChk.addEventListener("change", () => {
    state = Core.setOption(state, "showCircles", circlesChk.checked);
    render();
  });
  modeRadios.forEach((radio) => radio.addEventListener("change", () => {
    if (radio.checked) {
      state = Core.setOption(state, "whichLines", Number(radio.value));
      render();
    }
  }));

  document.getElementById("thirdBtn").addEventListener("click", () => {
    state = Core.setFraction(state, 1, 3);
    render();
  });
  document.getElementById("resetBtn").addEventListener("click", () => {
    state = Core.reset(state);
    render();
  });

  board.onTheme(render);
  render();
})();
