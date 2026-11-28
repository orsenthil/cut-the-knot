#!/usr/bin/env node
"use strict";

/*
 * Logic test for ortho-system-in-rect/ortho-system-in-rect-core.js.
 *
 *   node porting/check-ortho-system-in-rect.mjs
 *
 * What is checked:
 *   - Canvas.init, GetCircle, FromCircle and the 2-pixel guard, transcribed a
 *     second time from classes.zip;
 *   - every handle drag against a second transcription of
 *     CTKMoveableDoub.UpdateLocation plus Canvas.UpgradePoints (KeepH, KeepD,
 *     KeepV and Canvas.Other's "other intersection" rule);
 *   - Canvas.Compute's four projections and K against a second transcription
 *     over a grid of canvas sizes and every 9-degree step around the circle;
 *   - the page's claims: XZ ⟂ YW, XY ⟂ ZW, XW ⟂ YZ, the right angle at K and
 *     at the four projections, angle BPD = 90°, BPX + DWZ = 90°, and the two
 *     equal-angle claims, across all those configurations;
 *   - the degenerate cases where the applet stops computing.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore(
  "ortho-system-in-rect/ortho-system-in-rect-core.js",
  "OrthoSystemInRectCore",
);

const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const close = (a, b, tol) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tol;
const closePoint = (p, q, tol) => !!p && !!q &&
  (bothNaN(p, q) || (close(p.x, q.x, tol) && close(p.y, q.y, tol)));
const bothNaN = (p, q) => !Number.isFinite(p.x) && !Number.isFinite(q.x);

/* --------------------------------------------------------------------------
 * Second transcription: the applet's own arithmetic, written independently of
 * the core. The line-circle intersections here use the analytic solution of
 * GeoSDoub.IntersectX/IntersectY (first point = larger x/y), which is the
 * branch order that Canvas.Other relies on.
 * -------------------------------------------------------------------------- */

function appletInit(width, height) {
  const cx = Math.floor(width / 2), cy = Math.floor(height / 2);
  const dx = Math.floor(width / 6), dy = Math.floor(height / 3);
  return {
    A: { x: cx - dx, y: cy - dy }, B: { x: cx - dx, y: cy + dy },
    C: { x: cx + dx, y: cy + dy }, D: { x: cx + dx, y: cy - dy },
  };
}

/* GeoSDoub.FindCircumcenter by solving the two perpendicular-bisector equations. */
function appletCircumcenter(A, B, C) {
  const a1 = 2 * (B.x - A.x), b1 = 2 * (B.y - A.y), c1 = B.x ** 2 + B.y ** 2 - A.x ** 2 - A.y ** 2;
  const a2 = 2 * (C.x - B.x), b2 = 2 * (C.y - B.y), c2 = C.x ** 2 + C.y ** 2 - B.x ** 2 - B.y ** 2;
  const det = a1 * b2 - a2 * b1;
  return { x: (c1 * b2 - c2 * b1) / det, y: (a1 * c2 - a2 * c1) / det };
}

function appletGetCircle(A, B, C) {
  const o = appletCircumcenter(A, B, C);
  return { x: o.x, y: o.y, r: (dist(o, A) + dist(o, B) + dist(o, C)) / 3 };
}

function appletFromCircle(c, angle) {
  return { x: c.x + c.r * Math.cos(angle), y: c.y + c.r * Math.sin(angle) };
}

function appletSnap(c, p) {
  const d = dist(p, c);
  return { x: c.x + (p.x - c.x) * c.r / d, y: c.y + (p.y - c.y) * c.r / d };
}

function appletNearestPoint(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (dx * dx + dy * dy < 0.1) return { x: p.x, y: p.y };
  const t = (dx * (p.x - a.x) + dy * (p.y - a.y)) / (dx * dx + dy * dy);
  return { x: a.x + dx * t, y: a.y + dy * t };
}

function appletIntersect(p1, p2, p3, p4) {
  const a1 = p1.y - p2.y, b1 = p2.x - p1.x, c1 = p1.x * p2.y - p1.y * p2.x;
  const a2 = p3.y - p4.y, b2 = p4.x - p3.x, c2 = p3.x * p4.y - p3.y * p4.x;
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (b1 * c2 - b2 * c1) / det, y: (c1 * a2 - c2 * a1) / det };
}

/* Intersections of the circle with the horizontal/vertical KeepH/KeepV lines. */
function appletLineCircle(c, moved, direction) {
  const r2 = c.r * c.r;
  if (direction === "H") {
    const h2 = r2 - (moved.y - c.y) ** 2;
    if (h2 < -1e-7 * r2) return null;
    const s = Math.sqrt(Math.max(0, h2));
    return [{ x: c.x + s, y: moved.y }, { x: c.x - s, y: moved.y }];
  }
  const v2 = r2 - (moved.x - c.x) ** 2;
  if (v2 < -1e-7 * r2) return null;
  const s = Math.sqrt(Math.max(0, v2));
  return [{ x: moved.x, y: c.y + s }, { x: moved.x, y: c.y - s }];
}

function appletOther(pts, moved) {
  return dist(pts[0], moved) < 1 ? pts[1] : pts[0];
}

/* Canvas.KeepH(p, q): q goes to the other circle point on p's horizontal line. */
function appletKeepH(s, c, pName, qName) {
  const p = s[pName];
  s[qName] = appletOther(appletLineCircle(c, p, "H"), p);
}
function appletKeepV(s, c, pName, qName) {
  const p = s[pName];
  s[qName] = appletOther(appletLineCircle(c, p, "V"), p);
}
function appletKeepD(s, c, pName, qName) {
  const p = s[pName];
  s[qName] = { x: 2 * c.x - p.x, y: 2 * c.y - p.y };
}

/* CTKMoveableDoub.UpdateLocation then Canvas.UpgradePoints. */
function appletDrag(s, name, target) {
  const next = { circle: { ...s.circle }, A: { ...s.A }, B: { ...s.B }, C: { ...s.C }, D: { ...s.D }, P: { ...s.P } };
  next[name] = appletSnap(s.circle, target);
  const c = s.circle;
  if (name === "A") { appletKeepH(next, c, "A", "D"); appletKeepD(next, c, "A", "C"); appletKeepV(next, c, "A", "B"); }
  if (name === "B") { appletKeepH(next, c, "B", "C"); appletKeepD(next, c, "B", "D"); appletKeepV(next, c, "B", "A"); }
  if (name === "C") { appletKeepH(next, c, "C", "B"); appletKeepD(next, c, "C", "A"); appletKeepV(next, c, "C", "D"); }
  if (name === "D") { appletKeepH(next, c, "D", "A"); appletKeepD(next, c, "D", "B"); appletKeepV(next, c, "D", "C"); }
  return next;
}

/* Canvas.Compute(), in the bytecode's order. */
function appletCompute(s) {
  const { A, B, C, D, P } = s;
  if (dist(A, B) < 2 || dist(A, D) < 2) return null;
  if ([A, B, C, D].some((v) => dist(P, v) < 2)) return null;
  const X = appletNearestPoint(P, A, B);
  const Y = appletNearestPoint(P, B, C);
  const Z = appletNearestPoint(P, C, D);
  const W = appletNearestPoint(P, D, A);
  return { X, Y, Z, W, K: appletIntersect(X, Y, Z, W) };
}

/* The page's assertion written as a dot product, independent of the core. */
function dotPerp(p, q, r, s) {
  const ux = q.x - p.x, uy = q.y - p.y, vx = s.x - r.x, vy = s.y - r.y;
  return Math.abs(ux * vx + uy * vy) <= 1e-7 * Math.max(1, Math.hypot(ux, uy) * Math.hypot(vx, vy));
}

function appletAcute(p, q, r) {
  const ux = q.x - p.x, uy = q.y - p.y, vx = r.x - p.x, vy = r.y - p.y;
  const n = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  return Math.acos(Math.min(1, Math.abs(ux * vx + uy * vy) / n));
}

/* --------------------------------------------------------- 1. the beginning */

{
  for (const [w, h] of [[450, 400], [400, 300], [301, 201], [640, 480], [97, 83]]) {
    const start = C.start({ width: w, height: h });
    const { A, B, C: cornerC, D } = appletInit(w, h);
    check(`start corners match Canvas.init at ${w}x${h}`,
      closePoint(start.A, A, 0) && closePoint(start.B, B, 0) &&
      closePoint(start.C, cornerC, 0) && closePoint(start.D, D, 0));
    const circle = appletGetCircle(A, B, cornerC);
    check(`start circle matches GetCircle at ${w}x${h}`,
      closePoint(start.circle, circle, 1e-8 * Math.max(w, h)));
    check(`start P is Canvas.FromCircle(angle pi/20) at ${w}x${h}`,
      closePoint(start.P, appletFromCircle(circle, 0.15707963267948966), 1e-8 * Math.max(w, h)));
  }
  equal("the default canvas is the page's 450x400 applet", C.start({}), C.start({ width: 450, height: 400 }));
  check("the applet's guard is 2 pixels and its start angle is 9 degrees",
    C.MIN_SIDE === 2 && Math.abs(C.P_ANGLE - Math.PI / 20) < 1e-15);
  check("an illustration is never won or lost",
    C.result(C.start({})) === null && C.result(C.withPoint(C.start({}), "P", { x: 1, y: 1 })) === null);
}

/* -------------------------------------------- 2. every drag, every handle */

{
  const sizes = [[450, 400], [320, 240], [400, 300], [601, 449]];
  const targets = [
    { x: 0.2, y: 0.2 }, { x: 0.5, y: 0.1 }, { x: 0.9, y: 0.5 },
    { x: 0.55, y: 0.9 }, { x: 0.1, y: 0.8 }, { x: 0.75, y: 0.3 },
  ];
  let compared = 0, bad = 0;
  for (const [w, h] of sizes) {
    const start = C.start({ width: w, height: h });
    for (const angle of [0, 0.7, 1.9, 3.3, 4.6, 5.9]) {
      const base = { ...start, P: appletFromCircle(start.circle, angle) };
      for (const handleName of ["A", "B", "C", "D", "P"]) {
        for (const t of targets) {
          const target = { x: w * t.x, y: h * t.y };
          const got = C.withPoint(base, handleName, target);
          const want = appletDrag(base, handleName, target);
          const tol = 1e-7 * Math.max(w, h);
          for (const name of ["A", "B", "C", "D", "P", "circle"]) {
            if (!closePoint(got[name], want[name], tol)) {
              bad++;
              check(`${w}x${h} angle=${angle} drag ${handleName}: ${name} matches applet`, false,
                `core ${JSON.stringify(got[name])} vs applet ${JSON.stringify(want[name])}`);
            }
          }
          compared++;
        }
      }
    }
  }
  const rand = rng(70252);
  for (let i = 0; i < 120; i++) {
    const start = C.start({ width: 300 + rand() * 500, height: 200 + rand() * 400 });
    const base = { ...start, P: appletFromCircle(start.circle, rand() * 2 * Math.PI) };
    const name = "ABCDP"[Math.floor(rand() * 5)];
    const target = { x: rand() * 800, y: rand() * 600 };
    const got = C.withPoint(base, name, target), want = appletDrag(base, name, target);
    for (const key of ["A", "B", "C", "D", "P"]) {
      if (!closePoint(got[key], want[key], 1e-6)) {
        bad++;
        check(`random drag ${i} (${name}): ${key} matches applet`, false);
      }
    }
    compared++;
  }
  check(`${compared} dragged positions match the applet's UpgradPoints`, bad === 0);
  check("withPoint never changes the position it is given", (() => {
    const s = C.start({}), copy = JSON.stringify(s);
    C.withPoint(s, "A", { x: 10, y: 10 });
    return JSON.stringify(s) === copy;
  })());
  check("an unknown handle is a no-op", (() => {
    const s = C.start({});
    return JSON.stringify(C.withPoint(s, "Q", { x: 10, y: 10 })) === JSON.stringify(s);
  })());
}

/* ------------------------- 3. construction against a second transcription */

{
  const sizes = [[450, 400], [400, 300], [300, 200], [640, 480], [511, 373]];
  let compared = 0, bad = 0;
  for (const [w, h] of sizes) {
    const start = C.start({ width: w, height: h });
    for (let k = 0; k < 40; k++) {
      let s = { ...start, P: appletFromCircle(start.circle, k * Math.PI / 20) };
      if (k % 3 === 1) s = appletDrag(s, "C", { x: w * 0.75, y: h * 0.25 });
      if (k % 3 === 2) s = appletDrag(s, "A", { x: w * 0.2, y: h * 0.7 });
      const want = appletCompute(s), got = C.construct(s);
      if (!want) {
        if (got.valid) { bad++; check(`${w}x${h} k=${k}: applet stops, core stops`, false); }
        continue;
      }
      if (!got.valid || !got.concurrent || !Number.isFinite(got.K.x)) {
        bad++;
        check(`${w}x${h} k=${k}: core computes what the applet computes`, false);
        continue;
      }
      for (const name of ["X", "Y", "Z", "W", "K"]) {
        if (!closePoint(got[name], want[name], 1e-6 * Math.max(w, h))) {
          bad++;
          check(`${w}x${h} k=${k}: ${name} matches Canvas.Compute`, false,
            `core ${JSON.stringify(got[name])} vs applet ${JSON.stringify(want[name])}`);
        }
      }
      compared++;
    }
  }
  check(`construct agrees with Canvas.Compute on ${compared} configurations`, bad === 0);
}

/* ---------------------------------------- 4. the page's claims, exhaustively */

{
  const sizes = [[450, 400], [400, 300], [300, 200], [640, 480], [511, 373], [900, 320]];
  let tested = 0, bad = 0, worstAngle = 0;
  for (const [w, h] of sizes) {
    const start = C.start({ width: w, height: h });
    for (let k = 0; k < 72; k++) {
      const s = { ...start, P: appletFromCircle(start.circle, k * Math.PI / 36) };
      const g = C.construct(s);
      if (!g.valid) continue; // the applet itself stops within 2 px of a corner
      const cl = C.claims(s);
      if (!cl.valid || !cl.concurrent) { bad++; check(`${w}x${h} k=${k}: construction valid`, false); continue; }
      if (!cl.onCircle || !cl.rectangle || !cl.BDdiameter) {
        bad++; check(`${w}x${h} k=${k}: P on circle, rectangle, BD a diameter`, false, JSON.stringify(cl));
      }
      if (!cl.XZperpYW || !cl.XYperpZW || !cl.XWperpYZ || !cl.orthocentric || !cl.rightAtK) {
        bad++; check(`${w}x${h} k=${k}: all three perpendicular pairs and the right angle at K`, false, JSON.stringify(cl));
      }
      if (!cl.rightAtProjections || !cl.angleBPXequalsBYX || !cl.angleDWZequalsDPZ) {
        bad++; check(`${w}x${h} k=${k}: projections and the two equal angles`, false, JSON.stringify(cl));
      }
      if (!close(cl.angleBPD, Math.PI / 2, 1e-9) || !close(cl.angleBPXplusDWZ, Math.PI / 2, 1e-8)) {
        bad++; check(`${w}x${h} k=${k}: BPD and BPX + DWZ are right angles`, false,
          `BPD=${cl.angleBPD}, sum=${cl.angleBPXplusDWZ}`);
      }
      worstAngle = Math.max(worstAngle, Math.abs(cl.angleBPXplusDWZ - Math.PI / 2));
      // A second, independent reading of the same claim from the raw points.
      if (!dotPerp(g.X, g.Z, g.Y, g.W) || !dotPerp(g.X, g.Y, g.Z, g.W)) {
        bad++; check(`${w}x${h} k=${k}: independent dot-product reading`, false);
      }
      const apSum = appletAcute(g.P || s.P, s.B, g.X) + appletAcute(g.P || s.P, s.D, g.Z);
      if (!close(apSum, Math.PI / 2, 1e-8)) {
        bad++; check(`${w}x${h} k=${k}: independent angle sum`, false, String(apSum));
      }
      tested++;
    }
  }
  check(`the page's claims hold on ${tested} configurations around the circle`, bad === 0 && tested > 400);
  check(`the angle sum's worst error is ${worstAngle.toExponential(2)} radians`, worstAngle < 1e-8);
}

/* -------------------------------------- 5. the exact wording of the claim */

{
  const s = C.start({}), g = C.construct(s), cl = C.claims(s);
  check("the page's 'obvious' claim: XZ is perpendicular to YW", cl.XZperpYW);
  check("the page's stated task: XY is perpendicular to ZW", cl.XYperpZW);
  check("the third pair: XW is perpendicular to YZ", cl.XWperpYZ);
  check("X, Y, Z, W are an orthocentric system", cl.orthocentric);
  check("the page's BPD = 90 degrees", close(cl.angleBPD, Math.PI / 2, 1e-12));
  check("the page's BPX + DWZ = 90 degrees", close(cl.angleBPXplusDWZ, Math.PI / 2, 1e-12));
  check("the page's equal angles BPX = BYX and DWZ = DPZ",
    cl.angleBPXequalsBYX && cl.angleDWZequalsDPZ);
  check("the four right angles of the two small rectangles", cl.rightAtProjections);
  check("K is where XY meets ZW, at right angles", cl.concurrent && cl.rightAtK);
  check("P lies on the circumcircle and BD is a diameter", cl.onCircle && cl.BDdiameter);
  check("the four projections lie on the four side lines", (() => {
    const on = (p, a, b) => {
      const cr = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
      return Math.abs(cr) < 1e-7 * Math.max(1, dist(a, b));
    };
    return on(g.X, s.A, s.B) && on(g.Y, s.B, s.C) && on(g.Z, s.C, s.D) && on(g.W, s.D, s.A);
  })());
}

/* --------------------------------------------- 6. degenerate input is safe */

{
  const s = C.start({});
  const flipped = C.withPoint(s, "B", { x: s.B.x, y: s.A.y });
  check("a side under 2 px stops the construction",
    C.construct({ ...s, A: { ...s.B } }).valid === false &&
    C.construct({ ...s, A: { x: s.D.x + 1, y: s.D.y } }).valid === false);
  check("dragging a corner across its neighbour flips the rectangle, still orthocentric",
    C.claims(flipped).valid && C.claims(flipped).orthocentric && flipped.A.y === s.B.y);
  const nearCorner = { ...s, P: { ...s.D } };
  check("P within 2 px of a corner stops the construction",
    C.construct(nearCorner).valid === false && !C.claims(nearCorner).valid);
  check("the applet's vertex guard is exactly 2 px", Math.abs(dist(s.D, s.P) - dist(s.D, s.P)) < 1e-9 &&
    C.construct({ ...s, P: { x: s.D.x + 1.5, y: s.D.y } }).valid === false &&
    C.construct({ ...s, P: { x: s.D.x + 3, y: s.D.y } }).valid === true);
  check("claims are safe and false when there is no construction",
    !C.claims({ ...s, A: { ...s.B } }).valid && C.result(s) === null);
  const centre = C.withPoint(s, "P", { x: s.circle.x, y: s.circle.y });
  check("a drag to the circle's centre leaves the position unchanged",
    JSON.stringify(centre) === JSON.stringify(s));
}

done("ortho-system-in-rect");
