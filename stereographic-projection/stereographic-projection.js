"use strict";

/*
 * The page for Stereographic Projection: drawing and input only; the geometry
 * is in stereographic-projection-core.js. One <canvas> shows the applet's 3D
 * scene (the checkered plane, the sphere, the circle in the plane, the rays
 * from N, the circle on the sphere and the axis O-N) seen in perspective from
 * a camera that circles the scene. Drag to turn it, shift-drag (or the right
 * button) to slide it, the wheel or the buttons to zoom; the arrow keys, + and
 * - do the same from the keyboard. The sphere is drawn as a mesh sorted back
 * to front; the lines are cut into short pieces, and a piece that lies behind
 * the sphere is drawn before it (and left out when the sphere is opaque).
 */

(function () {
  const Core = StereographicProjectionCore;
  const canvas = document.getElementById("view");
  const ctx = canvas.getContext("2d");
  const statusEl = document.getElementById("status");
  const resetBtn = document.getElementById("resetBtn");
  const viewBtn = document.getElementById("viewBtn");
  const zoomIn = document.getElementById("zoomIn");
  const zoomOut = document.getElementById("zoomOut");
  const sliders = {};
  const outs = {};
  for (const name of Core.NAMES) {
    sliders[name] = document.getElementById(name);
    outs[name] = document.getElementById(name + "Out");
  }
  const clearBox = document.getElementById("clearBox");
  const solidBox = document.getElementById("solidBox");

  const W = canvas.width, H = canvas.height;
  const FOV = (45 * Math.PI) / 180;
  const PITCH_MIN = 0.05, PITCH_MAX = 1.5;
  const DEFAULT_VIEW = { yaw: 0.55, pitch: 0.5, zoom: 11, tx: 1.5, tz: 0 };

  let state = Core.start();
  let view = Object.assign({}, DEFAULT_VIEW);

  function say(text, kind) {
    if (statusEl.textContent !== text) statusEl.textContent = text;
    statusEl.classList.remove("win", "lose", "done");
    if (kind) statusEl.classList.add(kind);
  }

  /* ------------------------------------------------------------ colours */

  function rgb(name, fallback) {
    const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    let m = /^#([0-9a-f]{6})$/i.exec(raw);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4), 16)];
    m = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(raw);
    if (m) return m.slice(1).map((c) => parseInt(c + c, 16));
    m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/.exec(raw);
    return m ? [+m[1], +m[2], +m[3]] : fallback;
  }
  const css = (c, a) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a === undefined ? 1 : a})`;
  let pal = null;
  function palette() {
    pal = {
      a: rgb("--board-a", [233, 237, 243]), b: rgb("--board-b", [213, 220, 231]),
      accent: rgb("--accent", [91, 78, 232]), ink: rgb("--ink", [31, 36, 48]),
      muted: rgb("--muted", [93, 100, 114]), text: rgb("--text", [15, 17, 21]),
      plane: rgb("--bad", [194, 54, 43]), onSphere: rgb("--good", [21, 128, 61]),
      stage: rgb("--stage", [243, 245, 248]),
    };
  }

  /* ------------------------------------------------------------- camera */

  const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const norm = (a) => { const l = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / l, y: a.y / l, z: a.z / l }; };
  const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });

  let cam = null;
  function camera() {
    const target = { x: view.tx, y: 1, z: view.tz };
    const eye = {
      x: target.x + view.zoom * Math.cos(view.pitch) * Math.sin(view.yaw),
      y: target.y + view.zoom * Math.sin(view.pitch),
      z: target.z + view.zoom * Math.cos(view.pitch) * Math.cos(view.yaw),
    };
    const f = norm(sub(target, eye));
    const r = norm(cross(f, { x: 0, y: 1, z: 0 }));
    const u = cross(r, f);
    cam = { eye, f, r, u, k: H / 2 / Math.tan(FOV / 2) };
  }
  const NEAR = 0.3;
  /** Camera space: x right, y up, z ahead. */
  function toCam(p) {
    const d = sub(p, cam.eye);
    return { x: dot(d, cam.r), y: dot(d, cam.u), z: dot(d, cam.f) };
  }
  function screen(c) {
    return { x: W / 2 + (cam.k * c.x) / c.z, y: H / 2 - (cam.k * c.y) / c.z };
  }

  /** A polygon of camera-space points cut at the near plane. */
  function clipNear(poly) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      const ina = a.z > NEAR, inb = b.z > NEAR;
      if (ina) out.push(a);
      if (ina !== inb) {
        const t = (NEAR - a.z) / (b.z - a.z);
        out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), z: NEAR });
      }
    }
    return out;
  }

  function fillPoly(pts, fill, stroke) {
    const poly = clipNear(pts.map(toCam));
    if (poly.length < 3) return;
    ctx.beginPath();
    poly.forEach((c, i) => {
      const s = screen(c);
      if (i) ctx.lineTo(s.x, s.y); else ctx.moveTo(s.x, s.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 0.7; ctx.stroke(); }
  }

  /* ---------------------------------------------------- hiding behind the sphere */

  /** Is the point p hidden from the eye by the sphere (or inside it)? */
  function behindSphere(p, centre) {
    const d = sub(p, cam.eye);
    const len = Math.hypot(d.x, d.y, d.z);
    const u = { x: d.x / len, y: d.y / len, z: d.z / len };
    const oc = sub(cam.eye, centre);
    const b = dot(oc, u), c = dot(oc, oc) - 1;
    const disc = b * b - c;
    if (disc <= 0) return false;
    const t = -b - Math.sqrt(disc);
    return t > 0 && t < len - 0.03;
  }

  /** Short pieces of a segment, each tagged with where it lies. */
  function pieces(a, b, n, centre, out) {
    for (let i = 0; i < n; i++) {
      const p = { x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n, z: a.z + ((b.z - a.z) * i) / n };
      const q = { x: a.x + ((b.x - a.x) * (i + 1)) / n, y: a.y + ((b.y - a.y) * (i + 1)) / n, z: a.z + ((b.z - a.z) * (i + 1)) / n };
      const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 };
      if (mid.y < -1e-6) continue; // under the plane: the plane hides it
      out.push({ p, q, back: behindSphere(mid, centre) });
    }
  }

  function strokePieces(list, colour, width, dash) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash || []);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (const { p, q } of list) {
      const a = toCam(p), b = toCam(q);
      if (a.z <= NEAR || b.z <= NEAR) continue;
      const s = screen(a), t = screen(b);
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(t.x, t.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /* ------------------------------------------------------------ the scene */

  const LAT = 18, LON = 32;

  function sphereMesh(centre) {
    const quads = [];
    const v = (i, j) => {
      const th = (Math.PI * i) / LAT, ph = (2 * Math.PI * j) / LON;
      return {
        x: centre.x + Math.sin(th) * Math.cos(ph),
        y: Math.max(0, centre.y + Math.cos(th)), // a sunken sphere is cut off by the plane
        z: centre.z + Math.sin(th) * Math.sin(ph),
      };
    };
    for (let i = 0; i < LAT; i++) {
      for (let j = 0; j < LON; j++) {
        const pts = [v(i, j), v(i, j + 1), v(i + 1, j + 1), v(i + 1, j)];
        if (pts.every((p) => p.y <= 0)) continue;
        const mid = { x: 0, y: 0, z: 0 };
        for (const p of pts) { mid.x += p.x / 4; mid.y += p.y / 4; mid.z += p.z / 4; }
        const nrm = norm(sub(mid, centre));
        quads.push({ pts, nrm, depth: Math.hypot(mid.x - cam.eye.x, mid.y - cam.eye.y, mid.z - cam.eye.z) });
      }
    }
    quads.sort((a, b) => b.depth - a.depth);
    return quads;
  }

  function label(text, p, dx, dy) {
    const c = toCam(p);
    if (c.z <= NEAR) return;
    const s = screen(c);
    ctx.font = `600 ${Math.round(H / 20)}px ui-sans-serif, system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = css(pal.stage);
    ctx.fillStyle = css(pal.text);
    ctx.strokeText(text, s.x + dx, s.y + dy);
    ctx.fillText(text, s.x + dx, s.y + dy);
  }

  function dot3(p, colour, r) {
    const c = toCam(p);
    if (c.z <= NEAR) return;
    const s = screen(c);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r, 0, 2 * Math.PI);
    ctx.fillStyle = colour;
    ctx.fill();
  }

  function draw() {
    palette();
    camera();
    const scene = Core.compute(state);
    const centre = scene.centre;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = css(pal.stage);
    ctx.fillRect(0, 0, W, H);

    // The checkered plane: tiles never overlap, so any order will do.
    const half = Core.PLANE_HALF;
    for (let i = -half; i < half; i++) {
      for (let j = -half; j < half; j++) {
        fillPoly([
          { x: i, y: 0, z: j }, { x: i + 1, y: 0, z: j }, { x: i + 1, y: 0, z: j + 1 }, { x: i, y: 0, z: j + 1 },
        ], css((i + j) & 1 ? pal.b : pal.a));
      }
    }

    // The lines, cut into pieces and sorted into "behind the sphere" and the rest.
    const planeCircle = [], sphereCircle = [], rays = [], axis = [];
    const n = scene.plane.length;
    for (let i = 0; i < n; i++) {
      pieces(scene.plane[i], scene.plane[(i + 1) % n], 2, centre, planeCircle);
      pieces(scene.onSphere[i], scene.onSphere[(i + 1) % n], 2, centre, sphereCircle);
    }
    for (const r of scene.rays) pieces(r.from, r.to, 24, centre, rays);
    pieces(scene.axis.from, scene.axis.to, 24, centre, axis);
    const layers = [
      [rays, css(pal.muted, 0.8), 1.2], [axis, css(pal.ink, 0.9), 1.6, [6, 5]],
      [planeCircle, css(pal.plane), 3], [sphereCircle, css(pal.onSphere), 3.2],
    ];
    const solid = !state.transparent;
    for (const [list, colour, width, dash] of layers) {
      if (!solid) strokePieces(list.filter((x) => x.back), colour, width, dash);
    }

    // The sphere.
    const light = norm({ x: -0.4, y: 0.8, z: 0.45 });
    const base = pal.accent;
    for (const q of sphereMesh(centre)) {
      const shade = 0.55 + 0.55 * Math.max(0, dot(q.nrm, light));
      const body = [Math.min(255, base[0] * shade + 20), Math.min(255, base[1] * shade + 20), Math.min(255, base[2] * shade + 20)];
      fillPoly(q.pts, css(body, solid ? 1 : 0.3), solid ? css(body, 1) : null);
    }

    for (const [list, colour, width, dash] of layers) strokePieces(list.filter((x) => !x.back), colour, width, dash);

    // N, O and the foot of the sphere.
    dot3(scene.apex, css(pal.ink), 4.5);
    dot3({ x: 0, y: 0, z: 0 }, css(pal.ink), 4.5);
    label("N", scene.apex, 8, -8);
    label("O", { x: 0, y: 0, z: 0 }, 8, 18);
  }

  /* -------------------------------------------------------------- render */

  function render() {
    for (const name of Core.NAMES) {
      const L = Core.LIMITS[name];
      sliders[name].value = String(state[name]);
      const v = state[name] / L.div;
      outs[name].textContent = name === "dist" ? v.toFixed(1) : v.toFixed(2);
    }
    clearBox.checked = state.transparent;
    solidBox.checked = !state.transparent;
    draw();
    say(Core.describe(state), Core.explored(state) ? "done" : null);
    if (window.Track) window.Track.state(state);
  }

  /* --------------------------------------------------------------- input */

  for (const name of Core.NAMES) {
    sliders[name].addEventListener("input", () => {
      state = Core.withValue(state, name, sliders[name].value);
      render();
    });
  }
  clearBox.addEventListener("change", () => { state = Core.withTransparent(state, true); render(); });
  solidBox.addEventListener("change", () => { state = Core.withTransparent(state, false); render(); });

  function zoomBy(f) {
    view.zoom = Math.max(5, Math.min(60, view.zoom * f));
    draw();
  }
  function turn(dyaw, dpitch) {
    view.yaw += dyaw;
    view.pitch = Math.max(PITCH_MIN, Math.min(PITCH_MAX, view.pitch + dpitch));
    draw();
  }
  function slide(dx, dz) {
    // along the screen's right and (flattened) forward directions
    const right = { x: Math.cos(view.yaw), z: -Math.sin(view.yaw) };
    const ahead = { x: -Math.sin(view.yaw), z: -Math.cos(view.yaw) };
    view.tx += right.x * dx + ahead.x * dz;
    view.tz += right.z * dx + ahead.z * dz;
    draw();
  }
  zoomIn.addEventListener("click", () => zoomBy(1 / 1.25));
  zoomOut.addEventListener("click", () => zoomBy(1.25));
  viewBtn.addEventListener("click", () => { view = Object.assign({}, DEFAULT_VIEW); draw(); });
  resetBtn.addEventListener("click", () => {
    state = Core.start();
    view = Object.assign({}, DEFAULT_VIEW);
    render();
  });

  let drag = null;
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, pan: e.shiftKey || e.button === 2 };
    canvas.focus();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const rect = canvas.getBoundingClientRect();
    const sx = canvas.width / rect.width;
    const dx = (e.clientX - drag.x) * sx, dy = (e.clientY - drag.y) * sx;
    drag.x = e.clientX;
    drag.y = e.clientY;
    if (drag.pan) {
      const unit = (2 * view.zoom * Math.tan(FOV / 2)) / H;
      slide(-dx * unit, dy * unit);
    } else {
      turn(-dx * 0.01, dy * 0.01);
    }
  });
  const stop = () => { drag = null; };
  canvas.addEventListener("pointerup", stop);
  canvas.addEventListener("pointercancel", stop);
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    zoomBy(e.deltaY > 0 ? 1.1 : 1 / 1.1);
  }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const slideKeys = e.shiftKey;
    const step = 0.08;
    let used = true;
    if (e.key === "ArrowLeft") slideKeys ? slide(-0.5, 0) : turn(-step, 0);
    else if (e.key === "ArrowRight") slideKeys ? slide(0.5, 0) : turn(step, 0);
    else if (e.key === "ArrowUp") slideKeys ? slide(0, 0.5) : turn(0, step);
    else if (e.key === "ArrowDown") slideKeys ? slide(0, -0.5) : turn(0, -step);
    else if (e.key === "+" || e.key === "=") zoomBy(1 / 1.25);
    else if (e.key === "-" || e.key === "_") zoomBy(1.25);
    else if (e.key === "Home") { view = Object.assign({}, DEFAULT_VIEW); draw(); }
    else used = false;
    if (used) e.preventDefault();
  });

  window.addEventListener("themechange", draw);
  render();
})();
