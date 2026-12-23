"use strict";

/*
 * The page for Angle Bisectors in Ellipse II: drawing and input only; the
 * geometry is in angle-bisectors-in-ellpse-2-core.js. The SVG holds the
 * ellipse inside its dotted rectangle, the tangents at A and B, their meeting
 * point S, the foci E and F and the segment between them. The statement toggle
 * marks angles ASE and BSF with two ticks each; the hint toggle adds the
 * confocal outer ellipse through S, its tangent at S, and the two equal angles
 * that tangent makes with SA and SB, marked with three ticks. A and B slide
 * along the ellipse and the rectangle corners resize it; every element is
 * created once and only moved on a redraw, so a handle keeps its focus.
 */

(function () {
  const Core = AngleBisectorsInEllpse2Core;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const newBtn = document.getElementById("newBtn");
  const checkBtn = document.getElementById("checkBtn");
  const statementBtn = document.getElementById("statementBtn");
  const hintBtn = document.getElementById("hintBtn");
  const namesBtn = document.getElementById("namesBtn");
  const view = board.viewBox;

  const inside = (p) => ({
    x: Geom.clamp(p.x, view.x + 6, view.x + view.width - 6),
    y: Geom.clamp(p.y, view.y + 6, view.y + view.height - 6),
  });
  const finite = (p) => p && Number.isFinite(p.x) && Number.isFinite(p.y);
  const deg = Core.deg;

  let state = Core.start({ width: view.width, height: view.height });

  /* Layers, back to front. */
  const guides = board.layer("guides");
  const tangentsLayer = board.layer("tangents");
  const focals = board.layer("focals");
  const arcsLayer = board.layer("arcs");
  const marks = board.layer("marks");
  const labels = board.layer("labels");
  const handlesLayer = board.layer("handles");

  function makeEllipse(cls, layer) {
    const node = board.el("ellipse", {}, cls, layer);
    return {
      node,
      set: function (e) {
        node.setAttribute("cx", e.center.x);
        node.setAttribute("cy", e.center.y);
        node.setAttribute("rx", Math.abs(e.A));
        node.setAttribute("ry", Math.abs(e.B));
        return this;
      },
      show: function (on) { node.style.display = on ? "" : "none"; return this; },
    };
  }

  const innerEllipse = makeEllipse("ellipse", guides);
  const outerEllipse = makeEllipse("outer-ellipse", guides);
  const rectGuide = board.polygon(state.V, "rect-guide", guides);
  const tangentLines = [
    board.line(state.P[0], state.P[0], "tangent", tangentsLayer),
    board.line(state.P[0], state.P[0], "tangent", tangentsLayer),
  ];
  const outerTangent = board.line(state.P[0], state.P[0], "hint-tangent", tangentsLayer);
  const segSE = board.segment(state.P[0], state.P[0], "focal", focals);
  const segSF = board.segment(state.P[0], state.P[0], "focal", focals);
  const segEF = board.segment(state.P[0], state.P[0], "focal", focals);

  const statementArcA = board.angleArc(state.P[0], state.P[0], state.P[0], 20, "statement-arc", arcsLayer);
  const statementArcB = board.angleArc(state.P[0], state.P[0], state.P[0], 27, "statement-arc", arcsLayer);
  const hintArcA = board.angleArc(state.P[0], state.P[0], state.P[0], 24, "hint-arc", arcsLayer);
  const hintArcB = board.angleArc(state.P[0], state.P[0], state.P[0], 24, "hint-arc", arcsLayer);

  function makeTicks(n, cls) {
    const ticks = [];
    for (let i = 0; i < n; i++) ticks.push(board.segment(state.P[0], state.P[0], cls, arcsLayer));
    return ticks;
  }
  const statementTicksA = makeTicks(2, "tick statement-tick");
  const statementTicksB = makeTicks(2, "tick statement-tick");
  const hintTicksA = makeTicks(3, "tick hint-tick");
  const hintTicksB = makeTicks(3, "tick hint-tick");

  const sDot = board.point(state.P[0], "s-dot", 6, marks);
  const eDot = board.point(state.P[0], "focus-dot", 4, marks);
  const fDot = board.point(state.P[0], "focus-dot", 4, marks);

  const nameLabels = {
    A: board.label(state.P[0], "A", "pt-label", -10, 26, labels),
    B: board.label(state.P[0], "B", "pt-label", 10, -12, labels),
    S: board.label(state.P[0], "S", "pt-label", 10, -12, labels),
    E: board.label(state.P[0], "E", "pt-label", -16, 22, labels),
    F: board.label(state.P[0], "F", "pt-label", 8, 22, labels),
  };

  /**
   * The line under the game. "done" marks a finished check for the player's
   * record (assets/progress.js); an illustration has no win or loss.
   */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /** Short radial ticks crossing an angle arc, evenly spaced along the minor arc. */
  function setTicks(ticks, vertex, p, q, r, show) {
    let ux = p.x - vertex.x, uy = p.y - vertex.y;
    let vx = q.x - vertex.x, vy = q.y - vertex.y;
    const nu = Math.hypot(ux, uy), nv = Math.hypot(vx, vy);
    const ok = show && nu > 0 && nv > 0;
    ux /= nu; uy /= nu; vx /= nv; vy /= nv;
    ticks.forEach((tick, i) => {
      const t = (i + 1) / (ticks.length + 1);
      let dx = ux + (vx - ux) * t, dy = uy + (vy - uy) * t;
      const nd = Math.hypot(dx, dy);
      const good = ok && nd > 1e-9;
      tick.show(good);
      if (good) {
        dx /= nd; dy /= nd;
        tick.set(
          { x: vertex.x + dx * (r - 4), y: vertex.y + dy * (r - 4) },
          { x: vertex.x + dx * (r + 4), y: vertex.y + dy * (r + 4) },
        );
      }
    });
  }

  function render() {
    const c = Core.claims(state);
    const g = c.geometry;

    innerEllipse.set(g.ellipse).show(Math.abs(g.ellipse.A) > 0 && Math.abs(g.ellipse.B) > 0);
    rectGuide.set(state.V).show(true);
    outerEllipse.show(state.hint && Boolean(g.outer));
    if (g.outer) outerEllipse.set(g.outer);

    for (let i = 0; i < 2; i++) {
      const l = g.tangents[i];
      const ok = Boolean(l && finite(l.p) && finite(l.q));
      tangentLines[i].show(ok);
      if (ok) tangentLines[i].set(l.p, l.q);
    }
    const outerOk = Boolean(g.tangentOuter && finite(g.tangentOuter.p) && finite(g.tangentOuter.q));
    outerTangent.show(state.hint && outerOk);
    if (outerOk) outerTangent.set(g.tangentOuter.p, g.tangentOuter.q);

    const focalOk = Boolean(g.S && g.E && g.F);
    segSE.show(focalOk); segSF.show(focalOk); segEF.show(focalOk);
    if (focalOk) {
      segSE.set(g.S, g.E);
      segSF.set(g.S, g.F);
      segEF.set(g.E, g.F);
    }
    sDot.show(focalOk); eDot.show(focalOk); fDot.show(focalOk);
    if (focalOk) { sDot.set(g.S); eDot.set(g.E); fDot.set(g.F); }

    const stmtOk = focalOk && state.statement;
    statementArcA.show(stmtOk); statementArcB.show(stmtOk);
    if (stmtOk) {
      statementArcA.set(g.S, g.A, g.E, 20);
      statementArcB.set(g.S, g.B, g.F, 27);
    }
    setTicks(statementTicksA, g.S || state.P[0], g.A, g.E || state.P[0], 20, stmtOk);
    setTicks(statementTicksB, g.S || state.P[0], g.B, g.F || state.P[0], 27, stmtOk);

    const hintOk = state.hint && Boolean(g.hintRays && g.S);
    hintArcA.show(hintOk); hintArcB.show(hintOk);
    if (hintOk) {
      hintArcA.set(g.S, g.hintRays[0], g.A, 24);
      hintArcB.set(g.S, g.hintRays[1], g.B, 24);
    }
    setTicks(hintTicksA, g.S || state.P[0], g.hintRays ? g.hintRays[0] : state.P[0], g.A, 24, hintOk);
    setTicks(hintTicksB, g.S || state.P[0], g.hintRays ? g.hintRays[1] : state.P[0], g.B, 24, hintOk);

    nameLabels.A.set(g.A, "A").show(state.names);
    nameLabels.B.set(g.B, "B").show(state.names);
    nameLabels.S.set(g.S || g.A, "S").show(state.names && focalOk);
    nameLabels.E.set(g.E || g.A, "E").show(state.names && Boolean(g.E));
    nameLabels.F.set(g.F || g.A, "F").show(state.names && Boolean(g.F));

    handles.V.forEach((h, i) => h.set(state.V[i]));
    handles.A.set(g.A);
    handles.B.set(g.B);

    if (!g.S) {
      say(Core.describe(state));
    } else if (state.explored && c.statementEqual) {
      say(`Checked: angle ASE is ${deg(g.angles.ASE)} and angle BSF is ${deg(g.angles.BSF)}. They match.`, "done");
    } else {
      say(Core.describe(state));
    }

    if (window.Track) window.Track.state(state);
  }

  /* V0..V3 resize the ellipse; A and B slide along it. */
  const handles = { V: [] };
  [0, 1, 2, 3].forEach((i) => {
    const name = "V" + i;
    handles.V.push(board.handle(name, state.V[i], {
      r: 7, step: 3, shift: 9, cls: "geom-handle rect-handle", layer: handlesLayer,
      clamp: (p) => Core.clampCorner(inside(p), state, i),
      label: `Ellipse corner ${i + 1}. Drag it, or focus it and use the arrow keys, to resize the ellipse`,
      describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
      onMove: (p, who) => { state = Core.move(state, who, inside(p)); render(); },
    }));
  });
  handles.A = board.handle("A", state.P[0], {
    r: 10, step: 3, shift: 9, layer: handlesLayer,
    clamp: (p) => inside(p),
    label: "Point A on the ellipse. Drag along the ellipse, or focus it and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, who) => { state = Core.move(state, who, inside(p)); render(); },
  });
  handles.B = board.handle("B", state.P[1], {
    r: 10, step: 3, shift: 9, layer: handlesLayer,
    clamp: (p) => inside(p),
    label: "Point B on the ellipse. Drag along the ellipse, or focus it and use the arrow keys",
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p, who) => { state = Core.move(state, who, inside(p)); render(); },
  });

  function syncButtons() {
    statementBtn.setAttribute("aria-pressed", String(state.statement));
    statementBtn.textContent = state.statement ? "Hide statement" : "Show statement";
    hintBtn.setAttribute("aria-pressed", String(state.hint));
    hintBtn.textContent = state.hint ? "Hide hint" : "Show hint";
    namesBtn.setAttribute("aria-pressed", String(state.names));
    namesBtn.textContent = state.names ? "Hide names" : "Show names";
  }

  function reset(focus) {
    state = Core.start({ width: view.width, height: view.height });
    syncButtons();
    render();
    if (focus) handles.A.node.focus();
  }

  function checkAngles() {
    const c = Core.claims(state);
    if (c.valid && c.statementEqual) {
      state = { ...state, explored: true, statement: true };
      syncButtons();
      render();
      const g = c.geometry;
      say(`Checked: angle ASE is ${deg(g.angles.ASE)} and angle BSF is ${deg(g.angles.BSF)}. They match.`, "done");
    } else {
      state = { ...state, statement: true };
      syncButtons();
      render();
      say("There is no meeting point S to check yet. Drag A or B along the ellipse until the tangents meet.");
    }
  }

  function toggle(key) {
    state = { ...state, [key]: !state[key] };
    syncButtons();
    render();
  }

  newBtn.addEventListener("click", () => reset(true));
  checkBtn.addEventListener("click", checkAngles);
  statementBtn.addEventListener("click", () => toggle("statement"));
  hintBtn.addEventListener("click", () => toggle("hint"));
  namesBtn.addEventListener("click", () => toggle("names"));
  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLButtonElement) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "r") reset(true);
    else if (k === "c") checkAngles();
    else if (k === "s") toggle("statement");
    else if (k === "h") toggle("hint");
    else if (k === "n") toggle("names");
  });

  syncButtons();
  board.onTheme(render);
  render();
})();
