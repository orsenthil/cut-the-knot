#!/usr/bin/env node
"use strict";

/*
 * Logic test for slanted-rack/slanted-rack-core.js.
 *
 *   node porting/check-slanted-rack.mjs
 *
 * 1. The core against a second transcription of the applet (Reset, SetPercent,
 *    GetInCorner, Compute and its helpers, mouseDragged's pushing, and the
 *    CTKGeometry intersection formulas), literal from the bytecode: every N,
 *    every wall angle, 27 sizes, and dragged floors.
 * 2. The claims of the cut-the-knot page, on every sampled pile that keeps the
 *    pattern, including Nathan Bowler's relations between the angles.
 * 3. The conditions: ideal piles built with no collision handling, to see
 *    which kinds of overlap spoil the pattern.
 */

import { loadCore, check, equal, done, rng } from "./lib/load-core.mjs";

const C = loadCore("slanted-rack/slanted-rack-core.js", "SlantedRackCore");

/* ------------------------------------------- 1. the applet, written again */

/* `tol` = 0 is the applet to the letter: circles that touch count as crossing,
   whatever rounding says. With tol > 0 touching is never crossing, the one
   change the port makes. */
const P=(x,y)=>({x,y});
const D=(p,q)=>Math.sqrt((p.x-q.x)*(p.x-q.x)+(p.y-q.y)*(p.y-q.y));
const C_=(p,R)=>({x:p.x,y:p.y,R});
const L=(a,b)=>({a,b});
function inter4(p0,p1,p2,p3){const d4=p0.y-p1.y,d6=p1.x-p0.x,d8=p0.x*p1.y-p0.y*p1.x,d10=p2.y-p3.y,d12=p3.x-p2.x,d14=p2.x*p3.y-p2.y*p3.x;
 const d16=d6*d14-d12*d8,d18=d8*d10-d14*d4,d20=d4*d12-d10*d6;if(Math.abs(d20)<1)return P(NaN,NaN);return P(d16/d20,d18/d20);}
function lineX(l,c,u,v){ // u=primary other coordinate
 const k=(l.a[u]-l.b[u])/(l.a[v]-l.b[v]),m=l.b[u]-k*l.b[v],A=k*k+1,B=k*(m-c[u])-c[v],Cc=c[v]*c[v]+(m-c[u])*(m-c[u])-c.R*c.R,disc=B*B-A*Cc;
 if(!(disc>=0))return null;const s=Math.sqrt(disc),t1=(-B+s)/A,t2=(-B-s)/A;
 return [{[u]:k*t1+m,[v]:t1},{[u]:k*t2+m,[v]:t2}];}
function interLC(l,c){if(Math.abs(l.a.y-l.b.y)>1)return lineX(l,c,"x","y");if(Math.abs(l.a.x-l.b.x)>1)return lineX(l,c,"y","x");return null;}
function circ(c0,c1,u,v){const k=-(c0[v]-c1[v])/(c0[u]-c1[u]),m=(c0[u]*c0[u]-c1[u]*c1[u]+c0[v]*c0[v]-c1[v]*c1[v]-c0.R*c0.R+c1.R*c1.R)/2/(c0[u]-c1[u]);
 const e=m-c0[u],A=k*k+1,B=k*e-c0[v],Cc=e*e+c0[v]*c0[v]-c0.R*c0.R,disc=B*B-A*Cc;if(!(disc>=0))return null;const s=Math.sqrt(disc),t1=(-B+s)/A,t2=(-B-s)/A;
 return [{[u]:k*t1+m,[v]:t1},{[u]:k*t2+m,[v]:t2}];}
function interCC(a,b){if(a===null||b===null)throw new Error("NPE");if(Math.abs(a.x-b.x)>1)return circ(a,b,"x","y");if(Math.abs(a.y-b.y)>1)return circ(a,b,"y","x");const q=P(a.x,a.y);return [q,q];}
function applet(N,Angle,Percent,drag,tol=0){
 const W=600,H=498,h=Math.trunc(H/3),l3=Math.trunc(Math.trunc((W-2*h)/2)/(N+1)),l4=Math.trunc((W-l3*(N+1))/2)+1;
 const P1=P(l4,H*0.9),P2=P(W-l4,P1.y),a=Angle*Math.PI/180;
 const LineL=L(P1,P(P1.x+300*Math.cos(a),P1.y-300*Math.sin(a))),LineR=L(P2,P(P2.x+300*Math.cos(a),P2.y-300*Math.sin(a))),LineH=L(P1,P2);
 const M=4*N-3;
 const distPL=(p,l)=>{const dx=l.b.x-l.a.x,dy=l.b.y-l.a.y;return Math.abs((p.x-l.a.x)*dy-(p.y-l.a.y)*dx)/Math.hypot(dx,dy)};
 const s=distPL(P1,LineR)/2/N,s5=distPL(P1,LineR)/2/(N+1)+0.5;let Radius=s5+(s-s5)*Percent/100;
 function corner(wall,corner_,other){const c=C_(corner_,300),l8=interLC(wall,c);const q=D(l8[0],corner_)<1?l8[1]:l8[0];
  const l9=P(corner_.x+(corner_.x>other.x?300:-300),corner_.y),m=P((q.x+l9.x)/2,(q.y+l9.y)/2);
  return inter4(corner_,m,P(corner_.x,corner_.y-Radius),P(corner_.x+300,corner_.y-Radius));}
 const B=[];B[0]=corner(LineL,P1,P2);B[N-1]=corner(LineR,P2,P1);let shrunk=0;
 while(D(B[0],B[N-1])<2*Radius*(N-1)){Radius-=1;shrunk++;B[0]=corner(LineL,P1,P2);B[N-1]=corner(LineR,P2,P1);}
 const par=(p,q,r)=>P(p.x+100*(q.x-r.x),p.y+100*(q.y-r.y));
 const LL=L(B[0],par(B[0],LineL.a,LineL.b)),RR=L(B[N-1],par(B[N-1],LineR.a,LineR.b));
 for(let i=1;i<N-1;i++)B[i]=P(B[0].x+(P2.x-P1.x)/N*i,P1.y-Radius);
 if(drag)drag(B,Radius);
 const Circle=Array.from({length:M},()=>Array(N).fill(null));
 const TL=(line,c)=>{if(c===null)throw new Error("NPE");const r=interLC(line,C_(c,2*Radius));if(r===null)throw new Error("NPE");return C_(r[0].y<r[1].y?r[0]:r[1],Radius);};
 const T2=(c1,c2)=>{if(c1===null||c2===null)throw new Error("NPE");const r=interCC(C_(c1,2*Radius),C_(c2,2*Radius));if(r===null){if(tol&&D(c1,c2)<4*Radius+tol)return C_(P((c1.x+c2.x)/2,(c1.y+c2.y)/2),Radius);return null;}return C_(r[0].y<r[1].y?r[0]:r[1],Radius);};
 const ov=(a,b)=>{const r=interCC(a,b);return tol?D(a,b)<a.R+b.R-tol:r!==null;};
 const CAL=(c,hit,line)=>ov(c,hit)?TL(line,hit):c;
 const CCL=(c,sup,wall,line)=>{if(c===null)throw new Error("NPE");return (tol?distPL(c,wall)<c.R-tol:interLC(wall,c)!==null)?TL(line,sup):c;};
 const CC=(c,hit,b)=>ov(c,hit)?T2(hit,b):c;
 const CD=(c,low,x,y)=>ov(c,low)?(Math.abs(low.x-x.x)>Math.abs(low.x-y.x)?T2(low,x):T2(low,y)):c;
 let aborted=false;
 try{
  for(let i=0;i<N;i++)Circle[0][i]=C_(B[i],Radius);
  for(let r=1;r<M;r+=2){
   for(let k=0;k<N-1;k++){const S=Circle;
    S[r][k]=T2(S[r-1][k],S[r-1][k+1]);
    if(k>0){S[r][k]=CC(S[r][k],S[r][k-1],S[r-1][k+1]);
     if(k<N-2)S[r][k]=CC(S[r][k],S[r-1][k+2],S[r-1][k]);
     if(k<N&&r>1)S[r][k]=CD(S[r][k],S[r-2][k],S[r-1][k],S[r-1][k+1]);
    }else S[r][k]=CCL(S[r][k],S[r-1][k+1],LineL,LL);
    if(k<N-1&&r>1)S[r][k]=CD(S[r][k],S[r-2][k],S[r-1][k],S[r-1][k+1]);
   }
   const S=Circle,t=r+1;
   S[t][0]=TL(LL,S[r][0]);const save=P(S[t][0].x,S[t][0].y);
   S[t][0]=CC(S[t][0],S[r-1][0],S[r][0]);
   if(D(save,S[t][0])>0.001&&Angle>90)S[t][0]=TL(LL,S[r-1][0]);
   for(let k=1;k<N-1;k++){
    S[t][k]=T2(S[r][k-1],S[r][k]);
    S[t][k]=CC(S[t][k],S[t][k-1],S[r][k]);
    if(k<N-1&&r>1)S[r][k]=CD(S[r][k],S[r-2][k],S[r-1][k-1],S[r-1][k]);
   }
   S[t][N-1]=TL(RR,S[r][N-2]);
   S[t][N-1]=CAL(S[t][N-1],S[t][N-2],RR);
   S[t][N-1]=CAL(S[t][N-1],S[r-1][N-1],RR);
  }
 }catch(e){if(e.message!=="NPE")throw e;aborted=true;}
 // what Draw() shows: row-major until the first missing circle
 const rows=[];outer:for(let j=0;j<M;j++){const row=[];rows.push(row);for(let k=0;k<(j%2?N-1:N);k++){if(!Circle[j][k]){break outer;}row.push(Circle[j][k]);}}
 if(rows.length&&!rows[rows.length-1].length)rows.pop();
 return {rows,Radius,B,aborted,shrunk,P1,P2};
}

/* PushLeftFrom and PushRightFrom, as the applet writes them. */
function pushLeft(B, i, lo, R) {
  if (i <= lo) return;
  if (B[i].x - B[i - 1].x < 2 * R) { B[i - 1].x = B[i].x - 2 * R; pushLeft(B, i - 1, lo, R); }
}
function pushRight(B, i, hi, R) {
  if (i >= hi) return;
  if (B[i + 1].x - B[i].x < 2 * R) { B[i + 1].x = B[i].x + 2 * R; pushRight(B, i + 1, hi, R); }
}

/** Where the first n layers of two piles differ, or 0 if nowhere. */
function differs(applied, pile, upto) {
  for (let j = 0; j < upto; j++) {
    const a = applied.rows[j] || [], b = pile.rows[j] || [];
    if (a.length !== b.length || a.some((c, k) => Math.hypot(c.x - b[k].x, c.y - b[k].y) > 1e-5)) return j + 1;
  }
  return 0;
}

const SIZES = [];
for (let z = 0; z <= 100; z += 4) SIZES.push(z);
SIZES.push(99);
const ANGLES = [];
for (let a = 60; a <= 120; a += 0.5) ANGLES.push(a);

{
  let total = 0, early = [], later = 0, radius = [], literal = [];
  let broken = 0, completeBroken = 0, collide = 0, stopped = 0, finite = true;
  for (let n = 3; n <= 10; n++) {
    for (const angle of ANGLES) {
      for (const size of SIZES) {
        total++;
        const s = C.start({ n, angle, size });
        const pile = C.build(s), q = C.inspect(s, pile);
        finite = finite && pile.rows.every((r) => r.every((c) => Number.isFinite(c.x) && Number.isFinite(c.y)));
        const soft = applet(n, angle, size, null, 1e-7);
        const upto = Math.max(pile.rows.length, soft.rows.length);
        if (Math.abs(soft.Radius - C.frame(s).radius) > 1e-9) radius.push(`${n}/${angle}/${size}`);
        else {
          const d = differs(soft, pile, upto);
          if (d) { if (q.brokenAt === null || d < q.brokenAt) early.push([n, angle, size, d]); else later++; }
        }
        const hard = applet(n, angle, size, null, 0);
        if (differs(hard, pile, q.holds ? pile.layers : q.brokenAt - 1)) literal.push(`${angle}/${size}`);
        if (!q.holds) {
          broken++;
          if (!pile.complete) stopped++;
          else { completeBroken++; if (q.overlaps || q.through) collide++; }
        }
      }
    }
  }
  check("sweep size", total === 8 * 121 * 27, String(total));
  check("no NaN or infinity in any pile", finite);
  check("core = applet in every layer up to where the pattern breaks", early.length === 0, JSON.stringify(early.slice(0, 5)));
  check("after the break the two differ only in rare knife-edge cases", later < total / 500, String(later));
  equal("bottle radius differs only where the applet's rounding shrinks a snug fit", radius, ["4/90/100", "7/90/100"]);
  check("the applet to the letter agrees below the break, except for snug upright racks",
    literal.length <= 8 && literal.every((k) => k === "90/100"), JSON.stringify(literal));
  check("the page says the applet stops drawing when layers mix: it often draws on", completeBroken > stopped,
    `${completeBroken} complete, ${stopped} stopped`);
  check("some of those drawings overlap or cross a wall", collide > 0);
  console.log(`  ${total} settings: ${total - broken} keep the pattern; ${stopped} stop early; ${completeBroken} draw all layers anyway (${collide} with overlaps or wall crossings); ${later} differ from the applet after the break`);
}

/* ------------------------------------------- 2. dragging the floor bottles */

const random = rng(20260);
function randomState(i, maxN = 10) {
  const n = 3 + Math.floor(random() * (maxN - 2));
  const angle = i % 4 === 0 ? 90 : 60 + Math.floor(random() * 121) / 2;
  let s = C.start({ n, angle, size: Math.floor(random() * 101) });
  if (i % 3) {
    for (let m = 0; m < n; m++) {
      const k = 1 + Math.floor(random() * (n - 2));
      const [lo, hi] = C.limits(s, k);
      s = C.moveBall(s, k, i % 3 === 1 ? lo + (hi - lo) * random() : s.balls[k - 1] + (random() - 0.5) * 8);
    }
  }
  return s;
}

{
  let pushes = true, apart = true, same = true, fixed = true;
  for (let i = 0; i < 3000; i++) {
    const s = randomState(i);
    const k = 1 + Math.floor(random() * (s.n - 2));
    const [lo, hi] = C.limits(s, k);
    const x = lo + (hi - lo) * random();
    const t = C.moveBall(s, k, x);
    const R = C.frame(s).radius;
    const B = C.bottom(s).map((p) => ({ x: p.x, y: p.y }));
    B[k].x = x;
    pushLeft(B, k, 1, R);
    pushRight(B, k, s.n - 2, R);
    const after = C.bottom(t);
    pushes = pushes && after.every((p, j) => Math.abs(p.x - B[j].x) < 1e-9);
    apart = apart && after.every((p, j) => j === 0 || p.x - after[j - 1].x >= 2 * R - 1e-7);
    fixed = fixed && after[0].x === C.bottom(s)[0].x && after[s.n - 1].x === C.bottom(s)[s.n - 1].x;
    if (i % 3 === 0) {
      const soft = applet(t.n, t.angle, t.size, (balls) => t.balls.forEach((v, j) => { balls[j + 1].x = v; }), 1e-7);
      const pile = C.build(t), q = C.inspect(t, pile);
      const d = differs(soft, pile, q.holds ? pile.layers : q.brokenAt - 1);
      same = same && !d;
    }
  }
  check("dragging pushes the neighbours exactly as the applet does", pushes);
  check("floor bottles never overlap after a drag", apart);
  check("the corner bottles never move", fixed);
  check("dragged floors: core = applet up to the break", same);

  const s = C.start({ n: 5 });
  const far = C.moveBall(s, 2, -1000), wide = C.moveBall(s, 2, 1000);
  check("a drag past either end stops at the limit",
    Math.abs(far.balls[1] - C.limits(s, 2)[0]) < 1e-9 && Math.abs(wide.balls[1] - C.limits(s, 2)[1]) < 1e-9);
  check("corner bottles and bad input cannot be dragged",
    C.moveBall(s, 0, 300) === null && C.moveBall(s, 4, 300) === null && C.moveBall(s, 1, NaN) === null);
  equal("options are kept in the applet's ranges",
    [C.start({ n: 2, angle: 10, size: -3 }), C.start({ n: 99, angle: 500, size: 500 }), C.start({ angle: 82.5 })]
      .map((t) => [t.n, t.angle, t.size]), [[3, 60, 0], [10, 120, 100], [3, 82.5, 50]]);
  const moved = C.moveBall(s, 2, s.balls[1] + 5);
  equal("showing lines keeps the floor", C.withOptions(moved, { radii: true }).balls, moved.balls);
  equal("changing the angle sets the floor anew", C.withOptions(moved, { angle: 80 }).balls, C.start({ n: 5, angle: 80 }).balls);
}

/* ------------------------------------------------- 3. the page's claims */

/** Angle from the horizontal of the line a -> b, in degrees, y pointing up. */
const lineAngle = (a, b) => (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI;
/** Difference of two line angles (lines, so modulo 180). */
const off = (u, v) => Math.abs(((((u - v) % 180) + 270) % 180) - 90);

{
  let holding = 0, tilted = 0, brokenUpright = 0;
  const worst = { top: 0, mid: 0, tilt: 0, copy: 0, gaps: 0, shift: 0, bounce: 0, floor: 0 };
  const up = (k, v) => { worst[k] = Math.max(worst[k], v); };
  for (let i = 0; i < 60000; i++) {
    const s = randomState(i);
    const pile = C.build(s), q = C.inspect(s, pile);
    if (!q.holds) { if (s.angle === 90) brokenUpright++; continue; }
    holding++;
    if (s.angle !== 90) tilted++;
    const { n, angle: a } = s, rows = pile.rows, f = C.frame(s);
    up("top", q.topSpread);
    up("mid", q.midBend);
    up("tilt", Math.abs(q.midTilt - (2 * a - 180)));
    const first = rows[0], top = rows[4 * n - 4], mid = rows[2 * n - 2];
    const t = (top[0].y - first[0].y) / f.up.y;
    first.forEach((p, k) => up("copy", Math.hypot(top[k].x - p.x - t * f.up.x, top[k].y - p.y - t * f.up.y)));
    for (let k = 1; k < n; k++) {
      up("gaps", Math.abs(Math.hypot(mid[k].x - mid[k - 1].x, mid[k].y - mid[k - 1].y) - (first[n - k].x - first[n - k - 1].x)));
    }
    /* b(m,k) is rows[2m-1][k-1]; layer 0 mirrors layer 2 under the floor. */
    const b = (m, k) => (m ? rows[2 * m - 1][k - 1] : { x: rows[1][k - 1].x, y: 2 * first[0].y - rows[1][k - 1].y });
    const l = (m, k) => lineAngle(b(m, k), rows[2 * m][k - 1]);
    const r = (m, k) => lineAngle(b(m, k), rows[2 * m][k]);
    for (let k = 1; k < n; k++) up("floor", off(l(0, k) + r(0, k), 0));
    for (let m = 0; m + 1 <= 2 * n - 2; m++) {
      for (let k = 1; k < n - 1; k++) up("shift", off(l(m + 1, k + 1), l(m, k)));
      for (let k = 2; k < n; k++) up("shift", off(r(m + 1, k - 1), r(m, k)));
      up("bounce", off(r(m + 1, n - 1), 2 * a - l(m, n - 1)));
      up("bounce", off(l(m + 1, 1), 2 * a - r(m, 1)));
    }
  }
  check("enough piles keep the pattern, tilted ones too", holding > 2000 && tilted > 1500, `${holding}, ${tilted}`);
  check("claim: layer 4N-3 is level", worst.top < 1e-6, String(worst.top));
  check("claim: layer 2N-1 is collinear", worst.mid < 1e-6, String(worst.mid));
  check("claim: layer 2N-1 lies at angle 2a, level only for upright walls", worst.tilt < 1e-6, String(worst.tilt));
  check("more than claimed: layer 4N-3 is the floor layer slid along the walls", worst.copy < 1e-6, String(worst.copy));
  check("layer 2N-1 has the floor gaps in reverse order", worst.gaps < 1e-6, String(worst.gaps));
  check("l(0,k) + r(0,k) = 0", worst.floor < 1e-6, String(worst.floor));
  check("l(m+1,k+1) = l(m,k) and r(m+1,k-1) = r(m,k)", worst.shift < 1e-5, String(worst.shift));
  check("r(m+1,N-1) = 2a - l(m,N-1) (the page prints l(m,N)) and l(m+1,1) = 2a - r(m,1)", worst.bounce < 1e-5, String(worst.bounce));
  check("upright walls do not guarantee the pattern", brokenUpright > 0, String(brokenUpright));
  console.log(`  ${holding} random piles keep the pattern (${tilted} tilted); ${brokenUpright} upright ones do not`);
}

{
  /* A wide floor gap in an upright rack. */
  const s = C.start({ n: 3, size: 3 });
  s.balls = [314.0003376087209];
  const q = C.inspect(s);
  check("a wine rack with a wide gap: layer 5 not level", !q.holds && q.topSpread > 1, JSON.stringify(q));
}

/* --------------------------------------------------- 4. which overlaps */

/** The pile the pattern asks for, with bottles free to pass through others. */
function ideal(s) {
  const f = C.frame(s), n = s.n, R = f.radius;
  const rows = [C.bottom(s).map((p) => ({ x: p.x, y: p.y, R }))];
  const higher = (r) => (r === null ? null : { ...(r[0].y < r[1].y ? r[0] : r[1]), R });
  const two = (a, b) => higher(interCC(C_(a, 2 * R), C_(b, 2 * R)));
  const side = (at, c) => higher(interLC(L(at, P(at.x + f.up.x * 300, at.y + f.up.y * 300)), C_(c, 2 * R)));
  for (let j = 1; j < 4 * n - 3; j++) {
    const u = rows[j - 1];
    const row = [];
    if (j % 2) for (let k = 0; k < n - 1; k++) row.push(two(u[k], u[k + 1]));
    else {
      row.push(side(f.cornerL, u[0]));
      for (let k = 1; k < n - 1; k++) row.push(two(u[k - 1], u[k]));
      row.push(side(f.cornerR, u[n - 2]));
    }
    if (row.some((p) => !p)) return null;
    rows.push(row);
  }
  return rows;
}

{
  let clean = 0, cleanOk = true, sameOnly = 0, twoOnly = 0;
  for (let i = 0; i < 8000; i++) {
    const s = randomState(i, 6);
    const rows = ideal(s);
    if (!rows) continue;
    const f = C.frame(s), R = f.radius;
    const kinds = new Set();
    rows.forEach((row, j) => row.forEach((c, k) => {
      for (let h = 0; h <= j; h++) {
        const others = h === j ? row.slice(0, k) : rows[h];
        if (others.some((o) => Math.hypot(c.x - o.x, c.y - o.y) < 2 * R - 1e-6)) kinds.add(Math.min(j - h, 3));
      }
      const left = (c.x - f.p1.x) * -f.up.y + (c.y - f.p1.y) * f.up.x;
      const right = -((c.x - f.p2.x) * -f.up.y + (c.y - f.p2.y) * f.up.x);
      if (left < R - 1e-6 || right < R - 1e-6) kinds.add("wall");
    }));
    if (!kinds.size) { clean++; cleanOk = cleanOk && C.inspect(s).holds; }
    if (kinds.size === 1 && kinds.has(0)) sameOnly++;
    if (kinds.size === 1 && kinds.has(2)) twoOnly++;
  }
  check("an ideal pile with no overlap is the pile drawn, and keeps the pattern", clean > 500 && cleanOk, String(clean));
  check("the page's layer separation misses a commoner failure: neighbours in one layer collide", sameOnly > 10 * twoOnly,
    `${sameOnly} same-layer only, ${twoOnly} two-layers only`);
  console.log(`  ideal piles: ${clean} clean, ${sameOnly} with only same-layer overlaps, ${twoOnly} with only two-layer overlaps`);
}

{
  const s = C.start({ n: 3, angle: 84, statement: true });
  check("the tip: 3 bottles at 84 degrees keeps the pattern and finishes the demo", C.result(s) === "done");
  const small = C.start({ n: 3, angle: 84, size: 0 });
  const [lo, hi] = C.limits(small, 1);
  check("the tip: at size 0 the pattern holds until the middle bottle goes to a side",
    !C.inspect(C.moveBall(small, 1, lo)).holds || !C.inspect(C.moveBall(small, 1, hi)).holds);

  /* The picture the page shows in place of the applet: 3 bottles at 82.5. */
  const shown = C.start({ n: 3, angle: 82.5 });
  const pile = C.build(shown), q = C.inspect(shown, pile), R = C.frame(shown).radius;
  let twoAway = 0;
  pile.rows.forEach((row, j) => row.forEach((c) => (pile.rows[j - 2] || []).forEach((o) => {
    if (Math.hypot(c.x - o.x, c.y - o.y) < 2 * R + 1e-5) twoAway++;
  })));
  check("at 82.5: complete, no overlap, no bottle touching two layers away", pile.complete && !q.overlaps && !q.through && twoAway === 0);
  check("at 82.5: layer 9 is not quite level (about 2.6% of a width) and layer 5 is bent",
    q.brokenAt === 3 && Math.abs((100 * q.topSpread) / (2 * R) - 2.6) < 0.05 && q.midBend > 0.5, JSON.stringify(q));
  const rows = ideal(shown);
  check("at 82.5 the pattern would overlap two neighbours in layer 3",
    Math.hypot(rows[2][0].x - rows[2][1].x, rows[2][0].y - rows[2][1].y) < 2 * R - 0.1);
  check("an upright rack alone does not finish the demo", C.result(C.start({ statement: true })) === null);
  check("without the statement shown it is not finished", C.result(C.start({ angle: 84 })) === null);
  const stuck = C.start({ n: 10, angle: 120 });
  const cut = C.build(stuck), seen = C.inspect(stuck, cut);
  check("a steep ten-bottle rack stops early and says where", !cut.complete && seen.brokenAt <= cut.stopped.row + 1 && seen.topSpread === null);
}

done("slanted-rack");
