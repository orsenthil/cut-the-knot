"use strict";

/*
 * Browser UI for the Vecten–Nikolin hexagon. The construction and the
 * numbers live in vecten-nikolin-core.js; this file only draws them and
 * takes input.
 *
 * Drag any of the three corner handles A, B, C. On each side sits a
 * rectangle of height k times the side (k = 1: the three squares); the
 * dashed lines join each vertex to the two opposite rectangle corners
 * and meet the side lines in the six hexagon points. The four checkboxes
 * are the applet's own options: point names, and its Fact 1 (parallel
 * pairs), Fact 2 (the M-midpoint lines) and Fact 3 (the L-midpoint
 * lines). The slider is the applet's scrollbar, value/100 = k.
 */

(() => {
  const C = VectenNikolinCore;
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const kSlider = document.getElementById("kSlider");
  const kValue = document.getElementById("kValue");
  const toggles = {
    names: document.getElementById("namesCheck"),
    fact1: document.getElementById("fact1Check"),
    fact2: document.getElementById("fact2Check"),
    fact3: document.getElementById("fact3Check"),
  };

  const board = Geom.board(document.getElementById("board"));
  const rects = board.layer("rects");
  const guides = board.layer("guides");
  const facts = board.layer("facts");
  const hexLayer = board.layer("hex");
  const markers = board.layer("markers");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  let state = C.start();

  /** Write the status line. "win", "lose" and "done" are the record's signals. */
  function say(text, kind) {
    statusEl.textContent = text;
    for (const k of ["win", "lose", "done"]) statusEl.classList.remove(k);
    if (kind) statusEl.classList.add(kind);
  }

  /* Every object is made once and then moved with .set(), so a handle keeps
     keyboard focus across a redraw. */
  const rectPolys = [
    board.polygon([state.A, state.B, state.C], "rect-shape", rects),
    board.polygon([state.A, state.B, state.C], "rect-shape", rects),
    board.polygon([state.A, state.B, state.C], "rect-shape", rects),
  ];
  const tri = board.polygon([state.A, state.B, state.C], "tri-line", rects);
  const constructLines = Array.from({ length: 6 }, () =>
    board.segment(state.A, state.B, "construct-line", guides));
  const fact1Lines = Array.from({ length: 6 }, () =>
    board.segment(state.A, state.B, "fact1-line", facts));
  const fact2Lines = Array.from({ length: 3 }, () =>
    board.segment(state.A, state.B, "fact2-line", facts));
  const fact3Lines = Array.from({ length: 3 }, () =>
    board.segment(state.A, state.B, "fact3-line", facts));
  const hexagon = board.polygon([state.A, state.B], "hex-shape", hexLayer);

  const hexDots = Array.from({ length: 6 }, () =>
    board.point(state.A, "hex-dot", 4, markers));
  const mDots = Array.from({ length: 3 }, () =>
    board.point(state.A, "m-dot", 4.5, markers));
  const nDots = Array.from({ length: 3 }, () =>
    board.point(state.A, "n-dot", 4.5, markers));
  const lDots = Array.from({ length: 3 }, () =>
    board.point(state.A, "l-dot", 4.5, markers));

  const labelOffsets = {
    A: [-18, 20], B: [10, 20], C: [10, -10],
    Ab: [10, -8], Ac: [10, -8], Ba: [-24, 16], Bc: [-24, -6],
    Ca: [-24, 18], Cb: [10, 18],
    Xa: [-22, -6], Ya: [-8, 20], Xb: [10, 20], Yb: [10, -8],
    Xc: [10, -10], Yc: [-26, -10],
    Ma: [10, 16], Mb: [10, 16], Mc: [10, 16],
    Na: [10, -8], Nb: [10, -8], Nc: [10, -8],
    La: [-22, 16], Lb: [-22, 16], Lc: [-22, 16],
  };
  const labelObjs = {};
  for (const name of Object.keys(labelOffsets)) {
    const off = labelOffsets[name];
    const lab = board.label(state.A, name[0], "pt-label", off[0], off[1], labels);
    if (name.length > 1) {
      const t = document.createElementNS(Geom.NS, "tspan");
      t.setAttribute("dy", "3");
      t.setAttribute("class", "pt-sub");
      t.textContent = name.slice(1);
      lab.node.appendChild(t);
    }
    if (name.length === 1) lab.node.setAttribute("class", "pt-label vertex-label");
    labelObjs[name] = lab;
  }

  function placeLabel(name, p) {
    const lab = labelObjs[name];
    lab.show(Boolean(p));
    if (p) lab.set(p, undefined, labelOffsets[name][0], labelOffsets[name][1]);
  }

  const clamp = (p) => C.clampToBoard(p);
  const describe = (p) => `at x ${Math.round(p.x)}, y ${Math.round(p.y)} in the drawing`;
  const onMove = (p, name) => {
    state = C.moveVertex(state, name, p);
    render();
  };
  const handlesById = {
    A: board.handle("A", state.A, { r: 9, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Vertex A. Drag it, or focus it and use the arrow keys to move it." }),
    B: board.handle("B", state.B, { r: 9, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Vertex B. Drag it, or focus it and use the arrow keys to move it." }),
    C: board.handle("C", state.C, { r: 9, step: 5, layer: handlesLayer, clamp, describe, onMove,
      label: "Vertex C. Drag it, or focus it and use the arrow keys to move it." }),
  };

  function render() {
    const g = C.geometry(state);
    const o = state.options;

    for (const name of ["A", "B", "C"]) handlesById[name].set(state[name]);

    for (const name of Object.keys(labelObjs)) placeLabel(name, null);

    if (!g.valid) {
      for (const s of rectPolys) s.show(false);
      tri.show(false);
      for (const s of constructLines) s.show(false);
      for (const s of fact1Lines) s.show(false);
      for (const s of fact2Lines) s.show(false);
      for (const s of fact3Lines) s.show(false);
      hexagon.show(false);
      for (const d of hexDots) d.show(false);
      for (const d of mDots) d.show(false);
      for (const d of nDots) d.show(false);
      for (const d of lDots) d.show(false);
      for (const name of ["A", "B", "C"]) if (o.names) placeLabel(name, state[name]);
      say("A, B and C are on one straight line, so there is no triangle. Move a corner off the line.");
    } else {
      rectPolys[0].set(g.squares.onBC);
      rectPolys[1].set(g.squares.onCA);
      rectPolys[2].set(g.squares.onAB);
      tri.set([g.A, g.B, g.C]);

      for (let i = 0; i < 6; i++) {
        constructLines[i].set(g.constructionLines[i][0], g.constructionLines[i][1]);
        constructLines[i].show(true);
      }
      for (let i = 0; i < 6; i++) {
        if (g.hexValid) fact1Lines[i].set(g.fact1Lines[i][0], g.fact1Lines[i][1]);
        fact1Lines[i].show(g.hexValid && o.fact1);
      }

      const fact2Pairs = [[g.Na, g.Ma], [g.Nb, g.Mb], [g.Nc, g.Mc]];
      const fact3Pairs = [[g.Na, g.La], [g.Nb, g.Lb], [g.Nc, g.Lc]];
      for (let i = 0; i < 3; i++) {
        if (g.hexValid) fact2Lines[i].set(fact2Pairs[i][0], fact2Pairs[i][1]);
        fact2Lines[i].show(g.hexValid && o.fact2);
        if (g.hexValid) fact3Lines[i].set(fact3Pairs[i][0], fact3Pairs[i][1]);
        fact3Lines[i].show(g.hexValid && o.fact3);
      }

      hexagon.show(g.hexValid);
      if (g.hexValid) hexagon.set(g.hexagon);

      const hexOrder = [g.Xa, g.Ya, g.Xb, g.Yb, g.Xc, g.Yc];
      for (let i = 0; i < 6; i++) {
        if (g.hexValid) hexDots[i].set(hexOrder[i]);
        hexDots[i].show(g.hexValid);
      }
      const mPoints = [g.Ma, g.Mb, g.Mc];
      const nPoints = [g.Na, g.Nb, g.Nc];
      const lPoints = [g.La, g.Lb, g.Lc];
      for (let i = 0; i < 3; i++) {
        mDots[i].set(mPoints[i]);
        mDots[i].show(o.fact2);
        if (g.hexValid) {
          nDots[i].set(nPoints[i]);
          lDots[i].set(lPoints[i]);
        }
        nDots[i].show(g.hexValid && (o.fact2 || o.fact3));
        lDots[i].show(g.hexValid && o.fact3);
      }

      if (o.names) {
        const named = { A: g.A, B: g.B, C: g.C, Ab: g.Ab, Ac: g.Ac, Ba: g.Ba,
          Bc: g.Bc, Ca: g.Ca, Cb: g.Cb };
        for (const name in named) placeLabel(name, named[name]);
        if (g.hexValid) {
          const hexNames = { Xa: g.Xa, Ya: g.Ya, Xb: g.Xb, Yb: g.Yb, Xc: g.Xc, Yc: g.Yc };
          for (const name in hexNames) placeLabel(name, hexNames[name]);
          if (o.fact2) for (const name of ["Ma", "Mb", "Mc"]) placeLabel(name, g[name]);
          if (o.fact2 || o.fact3) for (const name of ["Na", "Nb", "Nc"]) placeLabel(name, g[name]);
          if (o.fact3) for (const name of ["La", "Lb", "Lc"]) placeLabel(name, g[name]);
        }
      }

      if (!g.hexValid) {
        say("One of the six joining lines is parallel to a side, so one hexagon point is missing. Drag a corner to bring it back.");
      } else {
        const factsOn = [];
        if (o.fact1) factsOn.push("Fact 1: XaYa is parallel to XbYc, and the same holds cyclically.");
        if (o.fact2) factsOn.push("Fact 2: NaMa, NbMb and NcMc meet in one point.");
        if (o.fact3) factsOn.push("Fact 3: NaLa, NbLb and NcLc meet in one point.");
        say(factsOn.length ? factsOn.join(" ")
          : "Drag A, B or C. The shaded hexagon joins the six points where the dashed lines meet the sides.");
      }
    }

    kSlider.value = String(Math.round(state.k * 100));
    kValue.textContent =
      state.k === 1 ? "1.00 — squares" :
      state.k === 0 ? "0.00 — flat on the sides" :
      `${state.k.toFixed(2)} — rectangles`;

    // The position, for the player's record and the tutor (board units).
    if (window.Track) {
      window.Track.state({ A: state.A, B: state.B, C: state.C, k: state.k, options: state.options });
    }
  }

  for (const name in toggles) {
    const box = toggles[name];
    box.checked = state.options[name];
    box.addEventListener("change", () => {
      state = C.setOption(state, name, box.checked);
      render();
    });
  }

  kSlider.addEventListener("input", () => {
    state = C.setRatio(state, Number(kSlider.value) / 100);
    render();
  });

  resetBtn.addEventListener("click", () => {
    state = C.start();
    for (const name in toggles) toggles[name].checked = state.options[name];
    render();
  });

  board.onTheme(render);
  render();
})();
