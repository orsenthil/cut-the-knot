"use strict";

/*
 * The page for Ortho Circle Triad: drawing and input only; all the geometry is
 * in ortho-circle-triad-core.js. Three draggable corners set a triangle. The
 * three congruent circles are always shown; four buttons switch the same guide
 * layers as the applet's four checkboxes (names, altitudes, circumcircles and
 * triangles), and a fifth button checks the article's claims. There is no
 * win or loss: this is a mathematical illustration.
 */

(function () {
  const Core = OrthoCircleTriadCore;
  const board = Geom.board(document.getElementById("board"));
  const statusEl = document.getElementById("status");
  const view = board.viewBox;
  const options = Core.options();
  const maxRadius = 4 * Math.max(view.width, view.height);
  const fits = (c) => Boolean(c) && Number.isFinite(c.radius) && c.radius < maxRadius
    && Number.isFinite(c.center.x) && Number.isFinite(c.center.y);
  const fmt = (v) => (Number.isFinite(v) ? v.toFixed(2) : "—");

  let state = Core.start({ width: view.width, height: view.height });
  let checked = false;

  /* Painted back to front: circles, guides, triangle sides, dots, labels, handles. */
  const circleLayer = board.layer("circles");
  const guideLayer = board.layer("guides");
  const triLayer = board.layer("triangles");
  const dotLayer = board.layer("dots");
  const labelLayer = board.layer("labels");
  const handleLayer = board.layer("handles");

  const sides = [
    board.segment(state.A, state.B, "tri-side", triLayer),
    board.segment(state.B, state.C, "tri-side", triLayer),
    board.segment(state.C, state.A, "tri-side", triLayer),
  ];
  const triad = [0, 1, 2].map(() => board.circle(state.A, 1, "triad-circle", circleLayer));
  const reflectedCircles = [0, 1, 2].map(() =>
    board.circle(state.A, 1, "reflected-circle", circleLayer));
  const abcCircle = board.circle(state.A, 1, "abc-circle", circleLayer);
  const commonCircle = board.circle(state.A, 1, "common-circle", circleLayer);

  const altitudes = [0, 1, 2].map(() => board.line(state.A, state.B, "altitude", guideLayer));
  const centerRays = [0, 1, 2].map(() => board.line(state.A, state.B, "center-ray", guideLayer));
  const mirrorLines = [0, 1, 2].map(() => board.line(state.A, state.B, "mirror-line", guideLayer));
  const triadSides = [0, 1, 2, 3, 4, 5].map(() =>
    board.line(state.A, state.B, "triad-side", triLayer));

  const reflectedDots = [0, 1, 2, 3, 4, 5].map(() =>
    board.point(state.A, "reflected-dot", 3.6, dotLayer));
  const xyzDots = [0, 1, 2].map(() => board.point(state.A, "xyz-dot", 4, dotLayer));
  const hDot = board.point(state.A, "ortho-dot", 5, dotLayer);
  const oDot = board.point(state.A, "circum-dot", 5, dotLayer);

  /* One label per named point; visibility follows the four checkboxes. */
  const labelDefs = [
    ["A", (d) => d.A, -16, 21], ["B", (d) => d.B, -16, -9], ["C", (d) => d.C, 9, 6],
    ["H", (d) => d.H, 8, -8],
    ["A_b", (d) => d.reflected.Ab, 5, -7], ["A_c", (d) => d.reflected.Ac, 5, -7],
    ["B_a", (d) => d.reflected.Ba, 5, -7], ["B_c", (d) => d.reflected.Bc, 5, -7],
    ["C_a", (d) => d.reflected.Ca, 5, -7], ["C_b", (d) => d.reflected.Cb, 5, -7],
    ["O", (d) => d.O, 8, 16],
    ["X", (d) => d.X, 7, -8], ["Y", (d) => d.Y, 7, -8], ["Z", (d) => d.Z, 7, -8],
  ];
  const labels = labelDefs.map(([text, at, dx, dy]) =>
    board.label(state.A, text, "glabel", dx, dy, labelLayer));

  /** `done` is the only outcome class an illustration ever uses. */
  function say(text, kind) {
    statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  function render() {
    const d = Core.compute(state);
    const hideAll = [
      ...sides, ...triad, ...reflectedCircles, abcCircle, commonCircle,
      ...altitudes, ...centerRays, ...mirrorLines, ...triadSides,
      ...reflectedDots, ...xyzDots, hDot, oDot, ...labels,
    ];
    hideAll.forEach((obj) => obj.show(false));

    if (!d.valid) {
      say("Move the corners apart to make a triangle.", null);
      if (window.Track) window.Track.state(state);
      return;
    }

    const endPairs = [[d.A, d.B], [d.B, d.C], [d.C, d.A]];
    sides.forEach((seg, i) => {
      seg.set(endPairs[i][0], endPairs[i][1]);
      seg.show(true);
    });

    const trio = [d.circles.A, d.circles.B, d.circles.C];
    triad.forEach((c, i) => {
      c.show(fits(trio[i]));
      if (fits(trio[i])) c.set(trio[i].center, trio[i].radius);
    });

    const mirrors = [d.reflectedCircles.X, d.reflectedCircles.Y, d.reflectedCircles.Z];
    reflectedCircles.forEach((c, i) => {
      c.show(options.circumcircles && fits(mirrors[i]));
      if (fits(mirrors[i])) c.set(mirrors[i].center, mirrors[i].radius);
    });
    abcCircle.show(options.circumcircles && fits(d.abc));
    if (fits(d.abc)) abcCircle.set(d.abc.center, d.abc.radius);
    commonCircle.show(options.triangles && fits(d.circles.H));
    if (fits(d.circles.H)) commonCircle.set(d.circles.H.center, d.circles.H.radius);

    const vertices = [d.A, d.B, d.C];
    const feet = [d.feet.Ha, d.feet.Hb, d.feet.Hc];
    altitudes.forEach((line, i) => {
      line.show(options.altitudes);
      if (options.altitudes) line.set(vertices[i], feet[i]);
    });
    const centers = [d.O, d.X, d.Y, d.Z];
    centerRays.forEach((line, i) => {
      line.show(options.circumcircles && Core.finite(centers[i]));
      if (Core.finite(centers[i])) line.set(d.H, centers[i]);
    });
    mirrorLines.forEach((line, i) => {
      line.show(options.triangles && Core.finite(centers[i]));
      if (Core.finite(centers[i])) line.set(d.O, centers[i]);
    });

    const triSegments = [
      [d.A, d.reflected.Bc], [d.A, d.reflected.Cb],
      [d.B, d.reflected.Ac], [d.B, d.reflected.Ca],
      [d.C, d.reflected.Ba], [d.C, d.reflected.Ab],
    ];
    triadSides.forEach((seg, i) => {
      seg.show(options.triangles && Core.finite(triSegments[i][0]) && Core.finite(triSegments[i][1]));
      seg.set(triSegments[i][0], triSegments[i][1]);
    });

    const images = [d.reflected.Ab, d.reflected.Ac, d.reflected.Ba,
      d.reflected.Bc, d.reflected.Ca, d.reflected.Cb];
    reflectedDots.forEach((dot, i) => {
      dot.show(true);
      dot.set(images[i]);
    });
    [d.X, d.Y, d.Z].forEach((p, i) => {
      xyzDots[i].show((options.circumcircles || options.triangles) && Core.finite(p));
      if (Core.finite(p)) xyzDots[i].set(p);
    });
    hDot.show((options.altitudes || options.circumcircles) && Core.finite(d.H));
    if (Core.finite(d.H)) hDot.set(d.H);
    oDot.show(options.circumcircles || options.triangles);
    oDot.set(d.O);

    labelDefs.forEach(([text, at], i) => {
      const p = at(d);
      const vertex = i < 3;
      const ortho = i === 3;
      const reflected = i >= 4 && i < 10;
      const center = i >= 10;
      const on = options.names && (
        vertex ||
        (ortho && (options.altitudes || options.circumcircles)) ||
        reflected ||
        (center && (options.circumcircles || options.triangles))
      );
      labels[i].show(Boolean(on && Core.finite(p)));
      if (Core.finite(p)) labels[i].set(p);
    });

    if (checked) {
      const cl = Core.claims(state);
      const proof = cl.auxiliary
        ? cl.HOequalsHXHYHZ && cl.lengthIdentities && cl.congruentTriangles
        : true; // a right triangle has H at a corner, so X has no mirror line
      if (cl.headline && cl.radiusIsHO && proof) {
        say(`Confirmed: all three circles have radius ${fmt(trio[0].radius)} = |HO|.`, "done");
      } else {
        say("The circles have collapsed here. Drag a corner a little and check again.", null);
      }
    } else {
      say(`The three circles each have radius ${fmt(trio[0].radius)}. Drag a corner, or check the claims.`, null);
    }

    // The position, for the player's record and the tutor.
    if (window.Track) window.Track.state(state);
  }

  const clampVertex = (p) => ({
    x: Geom.clamp(p.x, view.x + 10, view.x + view.width - 10),
    y: Geom.clamp(p.y, view.y + 10, view.y + view.height - 10),
  });
  const vertexOptions = (name) => ({
    r: 9, step: 3, shift: 12, layer: handleLayer, clamp: clampVertex,
    label: `Corner ${name}. Drag, or focus and use the arrow keys to move it`,
    describe: (p) => `at ${Math.round(p.x)}, ${Math.round(p.y)}`,
    onMove: (p) => {
      state = Core.withPoint(state, name, p);
      checked = false;
      render();
    },
  });
  const hA = board.handle("A", state.A, vertexOptions("A"));
  const hB = board.handle("B", state.B, vertexOptions("B"));
  const hC = board.handle("C", state.C, vertexOptions("C"));

  function reset() {
    state = Core.start({ width: view.width, height: view.height });
    checked = false;
    hA.set(state.A); hB.set(state.B); hC.set(state.C);
    render();
    hA.node.focus();
  }
  function checkClaims() {
    checked = true;
    render();
  }

  document.getElementById("newBtn").addEventListener("click", reset);
  document.getElementById("checkBtn").addEventListener("click", checkClaims);

  const switches = [
    ["names", "namesBtn"], ["altitudes", "altitudesBtn"],
    ["circumcircles", "circumcirclesBtn"], ["triangles", "trianglesBtn"],
  ];
  switches.forEach(([key, id]) => {
    const btn = document.getElementById(id);
    if (!btn) return;
    const label = btn.dataset.label;
    const sync = () => {
      btn.setAttribute("aria-pressed", String(options[key]));
      btn.textContent = `${options[key] ? "Hide" : "Show"} ${label}`;
      btn.setAttribute("aria-label", `${options[key] ? "Hide" : "Show"} ${label} in the diagram`);
    };
    sync();
    btn.addEventListener("click", () => {
      options[key] = !options[key];
      sync();
      render();
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === "r" || e.key === "R") reset();
    if (e.key === "c" || e.key === "C") checkClaims();
  });

  board.onTheme(render);
  render();
})();
