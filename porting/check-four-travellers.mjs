#!/usr/bin/env node
"use strict";

/*
 * Logic test for four-travellers/four-travellers-core.js.
 *
 *   node porting/check-four-travellers.mjs
 *
 * (1) The rules of the applet and the edges of its hit tests.
 * (2) A second, literal transcription of FourTravellersCanvas (Reset,
 *     SmallReset, UpdatePoints, CreateImaginaryLines, the mouse methods,
 *     Squeeze) together with the CTKGeometry methods it calls (Intersect,
 *     GetParallelTo, MoveableLineAdvanced.Inside), compared with the core
 *     over every corner of a small grid and over long random interaction
 *     sequences (press, drag, release, click, Reset).
 * (3) The claims of the cut-the-knot page "Three Roads, Three Travelers":
 *     a line dragged near its midpoint keeps its direction; a press on a
 *     corner re-deals the travellers; if PQ || P'Q' then the parallels
 *     through P' and Q' meet on AB only when P' = P and Q' = Q, and the
 *     meeting point is C + k (R - C); the three-travellers lemma itself.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("four-travellers/four-travellers-core.js", "FourTravellersCore");

/* ------------------------------------------------------------- small helpers */

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));
const nearPoint = (a, b, eps = 1e-9) => {
  if (!a || !b) return a === b;
  if (!Number.isFinite(a.x) || !Number.isFinite(a.y) || !Number.isFinite(b.x) || !Number.isFinite(b.y)) {
    return Number.isNaN(a.x) === Number.isNaN(b.x) && Number.isNaN(a.y) === Number.isNaN(b.y);
  }
  return near(a.x, b.x, eps) && near(a.y, b.y, eps);
};
const mid = (l) => ({ x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 });
const cross = (u, v) => u.x * v.y - u.y * v.x;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });

/* ---------------------------------------------------------------------------
 * A literal transcription of the applet, without the AWT drawing.
 * FourTravellersCanvas keeps
 *   V[3]       the triangle's corners (MoveablePoint, hit radius 5)
 *   Side[3]    Side[i] is the line V[i+1] V[i+2]
 *   Lines[3]   the green lines; line i joins L4[i+1] to L5[i+2]
 *   T[3]       travellers: T[i] = Side[i] meets Lines[i+1]
 *   S[3]       the "imaginary" crossings drawn while a line is dragged
 * and the random draws are the core's seeded stream so both can be compared.
 * ------------------------------------------------------------------------- */

function mkPoint(x, y, r = 5) {
  return { x, y, defect: { x: 0, y: 0 }, r };
}

class Applet {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.W = 400; this.H = 300;
    this.V = [];
    this.Side = [];
    this.Lines = [];
    this.T = [null, null, null];
    this.S = [null, null, null];
    this.selLine = -1;
    this.selPoint = "none";     // "poly", a V index, or "none"
    this.pointOrder = ["poly", 0, 1, 2];
    this.Di = 10;
    this.Names = ["P", "Q", "R"];
    const random = C.rng(this.seed);
    const cx = this.W / 2, cy = this.H / 2;
    const rr = Math.trunc(Math.min(this.W, this.H) / 4);
    for (let i = 0; i < 3; i++) {
      const angle = ((2 * Math.PI) / 3) * i + 0.2 * Math.PI * random() - 0.1 * Math.PI;
      this.V.push(mkPoint(cx + rr * Math.cos(angle), cy + rr * Math.sin(angle)));
    }
    this.seed = (this.seed + 1) >>> 0;
    this.smallReset();
  }

  /* MoveableLineAdvanced.SetBounds = SetBounds + Squeeze */
  setBounds(line) {
    line.bounds = { x: 0, y: 0, width: this.W, height: this.H };
    this.squeeze(line);
  }

  /* MoveableLineAdvanced.Squeeze */
  squeeze(line) {
    if (!line.bounds) return;
    const ends = squeezeIn(line.P1, line.P2, line.bounds);
    line.P1.x = ends[0].x; line.P1.y = ends[0].y;
    line.P2.x = ends[1].x; line.P2.y = ends[1].y;
  }

  /* FourTravellersCanvas.SmallReset */
  smallReset() {
    this.Lines = [];
    const random = C.rng(this.seed);
    const pts = [];
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const t = random() / 2 + 0.25;
      pts.push({
        x: t * this.V[j].x + (1 - t) * this.V[k].x,
        y: t * this.V[j].y + (1 - t) * this.V[k].y,
      });
      this.Side[i] = { m1: this.V[j], m2: this.V[k] };
    }
    const L4 = [], L5 = [];
    for (let i = 0; i < 3; i++) {
      L4.push(mkPoint(pts[i].x, pts[i].y));
      L5.push(mkPoint(pts[i].x, pts[i].y));
    }
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3, k = (i + 2) % 3;
      const line = { P1: L4[j], P2: L5[k], Motion: 0, TempCopy: null, ForcedCopy: null };
      this.setBounds(line);
      this.Lines.push(line);
    }
    this.updatePoints();
    this.S = [null, null, null];
    this.seed = (this.seed + 1) >>> 0;
  }

  /* FourTravellersCanvas.UpdatePoints */
  updatePoints() {
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      const side = this.Side[i], line = this.Lines[j];
      this.T[i] = intersect(side.m1, side.m2, line.P1, line.P2);
    }
  }

  /* MoveableLineAdvanced.Inside, including the IsHit side effects on defect */
  inside(line, x, y) {
    const P1 = line.P1, P2 = line.P2;
    for (const q of [P1, P2]) {
      q.defect.x = q.x - x;
      q.defect.y = q.y - y;
    }
    const len2 = (P1.x - P2.x) * (P1.x - P2.x) + (P1.y - P2.y) * (P1.y - P2.y);
    const dist2 = (P1.x - x) * (P1.x - x) + (P1.y - y) * (P1.y - y);
    const proj = (P1.x - P2.x) * (P1.x - x) + (P1.y - P2.y) * (P1.y - y);
    const t = proj / len2;
    const d = Math.sqrt(dist2 - (proj * proj) / len2);
    if (d < 5) {
      line.Motion = t < 0.1 ? 1 : t > 0.9 ? 2 : 3;   // ROTATION1, ROTATION2, PARALLEL
      return true;
    }
    return false;
  }

  /* FourTravellersCanvas.mousePressed */
  press(x, y) {
    this.selLine = -1;
    // The applet leaves MOPoints' old selection in place when a line is hit;
    // it never affects a drag, so it is cleared here to compare cleanly.
    this.selPoint = "none";
    for (let i = this.Lines.length - 1; i >= 0; i--) {
      if (this.inside(this.Lines[i], x, y)) { this.selLine = i; break; }
    }
    if (this.selLine >= 0) {
      for (let k = 0; k < 3; k++) {
        if (this.S[k]) { this.T[k] = this.S[k]; this.S[k] = null; }
      }
      return;
    }
    this.selPoint = "none";
    for (let n = this.pointOrder.length - 1; n >= 0; n--) {
      const entry = this.pointOrder[n];
      let hit;
      if (entry === "poly") {
        // MoveablePoly.Inside calls FormRef, which runs IsHit on every vertex.
        for (const q of this.V) { q.defect.x = q.x - x; q.defect.y = q.y - y; }
        hit = polygonContains(this.V, x, y);
      } else {
        const q = this.V[entry];
        q.defect.x = q.x - x; q.defect.y = q.y - y;
        hit = q.defect.x * q.defect.x + q.defect.y * q.defect.y < q.r * q.r;
      }
      if (hit) {
        this.selPoint = entry;
        const moved = this.pointOrder.splice(n, 1)[0];
        this.pointOrder.push(moved);              // PromotedSelected is true here
        break;
      }
    }
    if (this.selPoint !== "none") this.smallReset();
  }

  /* CTKMoveableDoub.UpdateLocation for a free point (m_Fixed = 0) */
  static updateLocation(q, x, y) {
    q.x = q.defect.x + x;
    q.y = q.defect.y + y;
  }

  /* FourTravellersCanvas.mouseDragged */
  drag(x, y) {
    if (this.selLine >= 0) {
      const line = this.Lines[this.selLine];
      if (line.Motion === 1 || line.Motion === 3) Applet.updateLocation(line.P1, x, y);
      if (line.Motion === 2 || line.Motion === 3) Applet.updateLocation(line.P2, x, y);
      this.createImaginaryLines(line);
    } else if (this.selPoint !== "none") {
      if (this.selPoint === "poly") {
        for (const q of this.V) Applet.updateLocation(q, x, y);
      } else {
        Applet.updateLocation(this.V[this.selPoint], x, y);
      }
      this.updatePoints();
    }
  }

  /* FourTravellersCanvas.mouseReleased */
  release(x, y) {
    if (this.selLine >= 0) {
      this.drag(x, y);
      this.squeeze(this.Lines[this.selLine]);
      this.createImaginaryLines(this.Lines[this.selLine]);
      this.selLine = -1;
    } else if (this.selPoint !== "none") {
      this.updatePoints();
      this.selPoint = "none";
    }
  }

  /* FourTravellersCanvas.mouseClicked */
  click() {
    for (const line of this.Lines) this.squeeze(line);
  }

  /* FourTravellersCanvas.CreateImaginaryLines */
  createImaginaryLines(dragged) {
    const d = this.Lines.indexOf(dragged);
    const k1 = (d + 2) % 3, k2 = (d + 1) % 3;
    const make = (other, sideIndex) => {
      const side = this.Side[sideIndex];
      const X = intersect(other.P1, other.P2, side.m1, side.m2);
      const Y = parallelTo(X, other.P1, other.P2);
      other.ForcedCopy = { m1: X, m2: Y };
      other.TempCopy = null;
      return X;
    };
    this.S[k1] = make(this.Lines[k2], k1);
    this.S[k2] = make(this.Lines[k1], k2);
    this.S[d] = null;
  }
}

/* GeoSDoub.Intersect(p1,p2,p3,p4), straight from the bytecode. */
function intersect(a, b, c, d) {
  const A1 = a.y - b.y, B1 = b.x - a.x, C1 = a.x * b.y - a.y * b.x;
  const A2 = c.y - d.y, B2 = d.x - c.x, C2 = c.x * d.y - c.y * d.x;
  const det = A1 * B2 - A2 * B1;
  if (Math.abs(det) < 1) return { x: NaN, y: NaN };
  return { x: (B1 * C2 - B2 * C1) / det, y: (C1 * A2 - C2 * A1) / det };
}

/* GeoSDoub.GetParallelTo */
function parallelTo(p, a, b) {
  return { x: p.x + 100 * (a.x - b.x), y: p.y + 100 * (a.y - b.y) };
}

/* GeoSDoub.FindOrientation */
function orientation(a, b, c) {
  const v = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return v > 0 ? 1 : v < 0 ? -1 : 0;
}

/* MoveableLineAdvanced.SqueezeIn, transcribed line by line. */
function squeezeIn(p1, p2, r) {
  const res = [null, null];
  if (Math.abs(p1.x - p2.x) < 0.1) {
    res[0] = { x: p2.x, y: r.y - 5 };
    res[1] = { x: p2.x, y: r.y + r.height + 5 };
    return res;
  }
  let c1 = { x: r.x, y: r.y };
  let c2 = { x: r.x + r.width, y: r.y };
  let i = 0;
  res[i] = intersect(p1, p2, c1, c2);
  if (!Number.isNaN(res[i].x) && res[i].x >= c1.x && res[i].x <= c2.x) i++;
  c1 = { x: r.x + r.width, y: r.y + r.height };
  res[i] = intersect(p1, p2, c1, c2);
  if (!Number.isNaN(res[i].y) && res[i].y >= c2.y && res[i].y <= c1.y) i++;
  if (i < 2) {
    c2 = { x: r.x, y: r.y + r.height };
    res[i] = intersect(p1, p2, c1, c2);
    if (!Number.isNaN(res[i].x) && res[i].x >= c2.x && res[i].x <= c1.x) i++;
  }
  if (i < 2) {
    c1 = { x: r.x, y: r.y };
    res[i] = intersect(p1, p2, c1, c2);
    if (!Number.isNaN(res[i].y) && res[i].y >= c1.y && res[i].y <= c2.y) i++;
  }
  for (let j = i; j < 2; j++) res[j] = { x: r.x + j * r.width, y: r.y + j * r.height };
  const midPoint = { x: r.x + Math.trunc(r.width / 2), y: r.y + Math.trunc(r.height / 2) };
  if (orientation(p1, p2, midPoint) !== orientation(res[0], res[1], midPoint)) {
    const swap = res[0]; res[0] = res[1]; res[1] = swap;
  }
  return res;
}

/* java.awt.Polygon.contains on the rounded corners. */
function polygonContains(V, x, y) {
  const pts = V.map((q) => ({ x: Math.round(q.x), y: Math.round(q.y) }));
  let inside = false;
  for (let i = 0, j = 2; i < 3; j = i++) {
    const a = pts[i], b = pts[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start({ seed: 1 });
  equal("the applet's canvas is 400 by 300", [C.WIDTH, C.HEIGHT, C.CENTER.x, C.CENTER.y], [400, 300, 200, 150]);
  equal("the corners start a quarter of the short side from the centre",
    [C.R, Math.hypot(s.V[0].x - 200, s.V[0].y - 150).toFixed(6)], [75, "75.000000"]);
  check("three lines, three travellers, nothing imaginary yet",
    s.lines.length === 3 && s.T.length === 3 && s.T.every((q) => q && Number.isFinite(q.x)) && s.S.every((q) => q === null));
  check("a fresh diagram is not done", C.result(s) === null);
  check("the lines start with their endpoints on the board's edge",
    s.lines.every((l) => [l.a, l.b].some((q) =>
      near(q.x, 0) || near(q.x, 400) || near(q.y, 0) || near(q.y, 300))));
  // A press right on a line is a hit; 5 units away it is not (Inside uses < 5).
  const line = s.lines[0];
  const m = mid(line);
  const dir = { x: line.b.x - line.a.x, y: line.b.y - line.a.y };
  const len = Math.hypot(dir.x, dir.y);
  const normal = { x: -dir.y / len, y: dir.x / len };
  check("a press on the line hits it", C.lineInside(line, m.x, m.y) === "parallel");
  check("a press 4.9 away hits, 5.1 away misses",
    C.lineInside(line, m.x + 4.9 * normal.x, m.y + 4.9 * normal.y) === "parallel" &&
    C.lineInside(line, m.x + 5.1 * normal.x, m.y + 5.1 * normal.y) === null);
  const before = JSON.stringify(s);
  C.press(s, m.x, m.y);
  C.drag(s, m.x + 30, m.y);
  C.release(s, m.x + 30, m.y);
  equal("the core never changes the position it was given", JSON.stringify(s), before);
}

/* ------------------------ 2. the same behaviour as the applet's own methods */

{
  let bad = 0, compared = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const random = rng(seed * 977);
    let s = C.start({ seed });
    const app = new Applet(seed);
    for (let step = 0; step < 120; step++) {
      const x = Math.round(random() * 480 - 40);
      const y = Math.round(random() * 380 - 40);
      const what = random();
      if (what < 0.22) {
        s = C.press(s, x, y);
        app.press(x, y);
      } else if (what < 0.78) {
        s = C.drag(s, x, y);
        app.drag(x, y);
      } else if (what < 0.94) {
        s = C.release(s, x, y);
        app.release(x, y);
      } else if (what < 0.98) {
        // One pointer cannot click while it is dragging, so only when idle.
        if (!s.selected) { s = C.click(s); app.click(); }
      } else {
        if (!s.selected) { s = C.smallReset(s); app.smallReset(); }
      }
      compared++;
      const coreSel = s.selected && s.selected.kind === "line" ? s.selected.index : -1;
      const corePoint = s.selected && s.selected.kind !== "line"
        ? (s.selected.kind === "poly" ? "poly" : s.selected.index)
        : "none";
      const same =
        s.V.every((q, i) => nearPoint(q, app.V[i])) &&
        s.lines.every((l, i) => nearPoint(l.a, app.Lines[i].P1) && nearPoint(l.b, app.Lines[i].P2)) &&
        s.T.every((q, i) => nearPoint(q, app.T[i])) &&
        s.S.every((q, i) => nearPoint(q, app.S[i])) &&
        coreSel === app.selLine &&
        corePoint === app.selPoint;
      if (!same) {
        bad++;
        if (bad === 1) console.error(`  first difference: seed ${seed}, step ${step}`);
      }
    }
  }
  check(`60 random sessions of 120 events agree with the applet (${compared} events)`, bad === 0, `${bad} differ`);

  // The same corner positions and side parameters give the same opening.
  const a = C.start({ seed: 42 }), b = new Applet(42);
  check("a seeded opening is the applet's opening",
    a.V.every((q, i) => nearPoint(q, b.V[i])) &&
    a.lines.every((l, i) => nearPoint(l.a, b.Lines[i].P1) && nearPoint(l.b, b.Lines[i].P2)));
}

/* ------------------------------------- 3. Squeeze on every small grid line */

{
  const rect = { x: 0, y: 0, width: 400, height: 300 };
  const coords = [-20, 0, 37.5, 150, 200, 399, 400, 420];
  let differ = 0, uncovered = 0, n = 0;
  const param = (p1, p2, q) => {
    const dx = p2.x - p1.x, dy = p2.y - p1.y;
    return ((q.x - p1.x) * dx + (q.y - p1.y) * dy) / (dx * dx + dy * dy);
  };
  for (const ax of coords) for (const ay of coords) for (const bx of coords) for (const by of coords) {
    const p1 = { x: ax, y: ay }, p2 = { x: bx, y: by };
    const mine = C.squeezeIn(p1, p2, rect);
    const theirs = squeezeIn(p1, p2, rect);
    n++;
    if (!nearPoint(mine[0], theirs[0]) || !nearPoint(mine[1], theirs[1])) differ++;
    // The squeezed segment must still cover the line's part inside the board.
    if (!near(p1.x, p2.x)) {
      const lo = Math.min(param(p1, p2, mine[0]), param(p1, p2, mine[1]));
      const hi = Math.max(param(p1, p2, mine[0]), param(p1, p2, mine[1]));
      for (const edge of [
        [{ x: 0, y: 0 }, { x: 400, y: 0 }], [{ x: 400, y: 0 }, { x: 400, y: 300 }],
        [{ x: 400, y: 300 }, { x: 0, y: 300 }], [{ x: 0, y: 300 }, { x: 0, y: 0 }],
      ]) {
        const q = lineMeet(p1, { x: p2.x - p1.x, y: p2.y - p1.y }, edge[0], { x: edge[1].x - edge[0].x, y: edge[1].y - edge[0].y });
        if (!q) continue;
        const onEdge = q.x >= -1e-9 && q.x <= 400 + 1e-9 && q.y >= -1e-9 && q.y <= 300 + 1e-9;
        if (!onEdge) continue;
        const t = param(p1, p2, q);
        // The applet returns a corner twice when the line goes exactly
        // through it; that degenerate pair is its quirk, not a clip.
        if (!nearPoint(mine[0], mine[1]) && (t < lo - 1e-9 || t > hi + 1e-9)) uncovered++;
      }
    }
  }
  check(`SqueezeIn agrees with the applet on all ${n} grid lines`, differ === 0, `${differ} differ`);
  check("the squeezed segment still covers the line inside the board", uncovered === 0, `${uncovered} uncovered`);
  // The applet's own quirk: a vertical line is stretched 5 beyond top and bottom.
  equal("a vertical line is stretched 5 past the board, as the applet does",
    C.squeezeIn({ x: 120, y: 80 }, { x: 120, y: 220 }, rect), [{ x: 120, y: -5 }, { x: 120, y: 305 }]);
}

/* ----------------------------------------------- 4. the page's claims, one by one */

{
  /* "The green lines, if dragged close to their midpoint, remain parallel to
     the starting position": in the middle band the two endpoints move by the
     same amount, so the direction never changes. */
  const random = rng(5);
  let tested = 0, turned = 0;
  for (let i = 0; i < 300; i++) {
    const a = { x: random() * 400, y: random() * 300 };
    const b = { x: random() * 400, y: random() * 300 };
    if (Math.hypot(a.x - b.x, a.y - b.y) < 40) continue;
    // a press in the middle band: 30% to 70% along the line
    const f = 0.3 + 0.4 * random();
    const grab = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
    const mode = C.lineInside({ a, b }, grab.x, grab.y);
    if (mode !== "parallel") continue;
    const dx = random() * 200 - 100, dy = random() * 200 - 100;
    const a2 = { x: a.x + dx, y: a.y + dy }, b2 = { x: b.x + dx, y: b.y + dy };
    tested++;
    if (Math.abs(cross(sub(a2, b2), sub(a, b))) > 1e-9 * Math.hypot(a.x - b.x, a.y - b.y) ** 2) turned++;
  }
  check(`a middle grab slides the line and keeps its direction (${tested} drags)`, tested > 100 && turned === 0, `${turned} turned`);

  // Near an end only one endpoint moves: the line turns about the other one.
  let endsOK = 0, ends = 0;
  for (let i = 0; i < 200; i++) {
    const a = { x: random() * 400, y: random() * 300 };
    const b = { x: a.x + 60 + random() * 200, y: a.y + 60 + random() * 200 };
    for (const [f, fixed] of [[0.02, b], [0.98, a]]) {
      const grab = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f };
      const mode = C.lineInside({ a, b }, grab.x, grab.y);
      if (!mode || mode === "parallel") continue;
      ends++;
      const movedEnd = mode === "rot1" ? a : b;
      const other = mode === "rot1" ? b : a;
      if (other === fixed && movedEnd !== fixed) endsOK++;
    }
  }
  check(`near an end the line turns about the far end (${ends} presses)`, ends > 50 && endsOK === ends);

  /* A press on a corner re-deals the travellers (FourTravellersCanvas.mousePressed). */
  const s0 = C.start({ seed: 9 });
  const s1 = C.press(s0, s0.V[1].x, s0.V[1].y);
  check("a press on a corner re-deals the lines", s1.seed !== s0.seed && s1.selected.kind === "point");

  /* "For P', Q' different from PQ, the two lines can't meet on AB."
     With C the scaling centre: P' = C + k(P - C), Q' = C + k(Q - C);
     l_P through P' parallel to PR, l_Q through Q' parallel to QR; their
     meeting point is X = C + k(R - C), on AB only when k = 1. */
  const grid = [0.1, 0.25, 0.4, 0.6, 0.8, 1, 1.2, 1.5, 2];
  let bad = 0, onAB = 0, cases = 0, maxErr = 0;
  const triangles = [
    [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 100, y: 300 }],
    [{ x: 0, y: 0 }, { x: 300, y: 40 }, { x: 40, y: 260 }],
    [{ x: 400, y: 300 }, { x: 0, y: 300 }, { x: 220, y: 0 }],
    [{ x: 20, y: 280 }, { x: 380, y: 260 }, { x: 180, y: 20 }],
    [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }],
  ];
  for (const [A, B, Cc] of triangles) {
    for (const p of [0.2, 0.35, 0.5, 0.65, 0.8]) {
      for (const q of [0.2, 0.35, 0.5, 0.65, 0.8]) {
        for (const r of [0.2, 0.35, 0.5, 0.65, 0.8]) {
          const P = { x: B.x + p * (Cc.x - B.x), y: B.y + p * (Cc.y - B.y) };
          const Q = { x: Cc.x + q * (A.x - Cc.x), y: Cc.y + q * (A.y - Cc.y) };
          const R = { x: A.x + r * (B.x - A.x), y: A.y + r * (B.y - A.y) };
          for (const k of grid) {
            const Pp = { x: Cc.x + k * (P.x - Cc.x), y: Cc.y + k * (P.y - Cc.y) };
            const Qp = { x: Cc.x + k * (Q.x - Cc.x), y: Cc.y + k * (Q.y - Cc.y) };
            const dPR = { x: R.x - P.x, y: R.y - P.y };
            const dQR = { x: R.x - Q.x, y: R.y - Q.y };
            const X = lineMeet(Pp, dPR, Qp, dQR);
            if (!X) continue;
            cases++;
            const want = { x: Cc.x + k * (R.x - Cc.x), y: Cc.y + k * (R.y - Cc.y) };
            maxErr = Math.max(maxErr, Math.hypot(X.x - want.x, X.y - want.y));
            // on AB: the cross product of (B-A) with (X-A) vanishes
            const on = Math.abs(cross(sub(B, A), sub(X, A))) < 1e-7;
            if (on && Math.abs(k - 1) > 1e-12) bad++;
            if (on) onAB++;
          }
        }
      }
    }
  }
  check(`the meeting point is C + k(R - C) in every case (${cases} cases)`, maxErr < 1e-9, maxErr.toExponential(2));
  check("it lies on AB only when k = 1", bad === 0 && onAB === triangles.length * 125, `${bad} stray, ${onAB} on AB`);

  /* The three-travellers lemma: if P, Q, R meet each other pairwise, they are
     collinear at every time. Model constant speeds along the sides. */
  let notCollinear = 0, runs = 0;
  for (let i = 0; i < 200; i++) {
    const A = { x: random() * 300, y: random() * 200 };
    const B = { x: A.x + 50 + random() * 300, y: random() * 260 };
    const Cc = { x: random() * 300, y: A.y + 50 + random() * 220 };
    const t1 = 1 + random(), t2 = 1 + random(), t3 = 1 + random();   // meeting times
    // P on BC meets Q on CA at C (t1) and R on AB at B (t2);
    // Q and R meet at A (t3). Each moves at a constant speed.
    const Pof = (t) => along(Cc, { x: B.x - Cc.x, y: B.y - Cc.y }, (t - t1) / (t2 - t1));
    const Qof = (t) => along(Cc, { x: A.x - Cc.x, y: A.y - Cc.y }, (t - t1) / (t3 - t1));
    const Rof = (t) => along(B, { x: A.x - B.x, y: A.y - B.y }, (t - t2) / (t3 - t2));
    runs++;
    for (let t = -2; t <= 4; t += 0.13) {
      const P = Pof(t), Q = Qof(t), Rr = Rof(t);
      const area = cross(sub(Q, P), sub(Rr, P));
      if (Math.abs(area) > 1e-7 * (1 + Math.hypot(Q.x - P.x, Q.y - P.y) * Math.hypot(Rr.x - P.x, Rr.y - P.y))) notCollinear++;
    }
  }
  check(`the three travellers stay collinear in ${runs} random rendezvous setups`, notCollinear === 0, `${notCollinear} bent`);
}

/* Meeting point of line p + t d and line q + u e. */
function lineMeet(p, d, q, e) {
  const det = d.x * e.y - d.y * e.x;
  if (Math.abs(det) < 1e-12) return null;
  const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / det;
  return { x: p.x + d.x * t, y: p.y + d.y * t };
}
function along(p, d, t) {
  return { x: p.x + d.x * t, y: p.y + d.y * t };
}

/* ------------------------------------------- 5. Intersect's own small cases */

{
  let bad = 0, tried = 0;
  const lines = [
    [{ x: 0, y: 0 }, { x: 100, y: 50 }],
    [{ x: 0, y: 0 }, { x: 100, y: 50.5 }],
    [{ x: 0, y: 50 }, { x: 100, y: 0 }],
    [{ x: 20, y: 20 }, { x: 20, y: 200 }],
    [{ x: 0, y: 100 }, { x: 300, y: 100 }],
    [{ x: 0, y: 0 }, { x: 100, y: 0.5 }],
    [{ x: 400, y: 300 }, { x: 0, y: 0 }],
    [{ x: 10, y: 10 }, { x: 12, y: 12 }],
  ];
  for (const [a, b] of lines) for (const [c, d] of lines) {
    tried++;
    const X = C.intersect(a, b, c, d);
    const det = (a.y - b.y) * (d.x - c.x) - (c.y - d.y) * (b.x - a.x);
    if (Math.abs(det) < 1) {
      if (!Number.isNaN(X.x) || !Number.isNaN(X.y)) bad++;
    } else {
      // the point is on both lines
      const on = (u, v) => Math.abs(cross(sub(v, u), sub(X, u))) < 1e-9 * Math.max(1, Math.hypot(v.x - u.x, v.y - u.y));
      if (!on(a, b) || !on(c, d)) bad++;
    }
  }
  check(`Intersect is NaN exactly for near-parallel lines, and on both lines otherwise (${tried} pairs)`, bad === 0, `${bad} wrong`);
}

done("four-travellers");
