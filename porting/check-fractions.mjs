#!/usr/bin/env node
"use strict";

/*
 * Logic test for fractions/fractions-core.js.
 *
 *   node porting/check-fractions.mjs
 *
 * (1) the opening position, the mouse rules and the end of an exploration;
 * (2) a second, literal transcription of the applet's Reset and
 *     DrawFractions/DrawMovingLines, compared with the core over every whole
 *     mouse position for twelve board sizes; (3) the two
 *     pages' claims: equivalent fractions light together, 3/5 = 6/10 = 9/15,
 *     2/6 = 1/3, and the addition, multiplication and division formulas.
 *     The "equal fractions light up" claim is checked exhaustively; the test
 *     also records that a four-unit window can light two *unequal* fractions.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("fractions/fractions-core.js", "FractionsCore");

/* ---------------------------------------- a second, independent transcription */
/* Straight from the bytecode: m_N = 16, m_WW = 8, m_Rect.width = 35 * m_N,
   m_Rect.x = (width - 35*m_N)/2, row heights and box positions in Java ints.
   The string-width function is deliberately arbitrary: the applet subtracts
   boxWidth/2 from the box's left edge and adds it back for the text, so no
   font metric can change the centre it tests against the mouse. */
const idiv = (a, b) => Math.trunc(a / b);
class Applet {
  constructor(width = 640, height = 450, n = 16, ascent = 12) {
    this.n = n;
    this.ascent = ascent;
    this.h = idiv(height, n);
    this.rect = { x: idiv(width - 35 * n, 2), y: 0, width: 35 * n, height };
    this.WW = 8;
    this.mouseX = 0;
    this.dragOn = false;
    this.rects = [];
    for (let row = 0; row < n; row++) {
      this.rects[row] = [];
      for (let j = 0; j < row + 2; j++) {
        const box = Math.max(this.stringWidth(String(j)), this.stringWidth(String(row + 1)));
        this.rects[row][j] = {
          x: this.rect.x + idiv(35 * n * j, row + 1) - idiv(box, 2),
          y: this.rect.y + this.h * row + idiv(this.h, 2) - (2 * ascent + 2),
          width: box,
          height: 2 * (ascent + 1),
        };
      }
    }
  }
  stringWidth(s) { return s.length * 7; }
  mouse(x, on = true) { this.mouseX = x; this.dragOn = on; }
  /* DrawFractions' highlight test, in the applet's own order. */
  drawFractions() {
    const lit = [];
    if (!this.dragOn) return lit;
    for (let row = 0; row < this.n; row++) {
      for (let j = 0; j < row + 2; j++) {
        const r = this.rects[row][j];
        const sx = r.x + idiv(r.width, 2);
        if (sx - idiv(this.WW, 2) + 2 >= this.mouseX) continue;
        if (sx + idiv(this.WW, 2) - 2 <= this.mouseX) continue;
        lit.push({ row, num: j, den: row + 1, x: sx,
          barY: this.rect.y + this.h * row + idiv(this.h, 2) });
      }
    }
    return lit;
  }
  /* DrawMovingLines: the lines are m_WW to either side of the mouse. */
  drawMovingLines() {
    if (!this.dragOn) return [];
    return [
      { x: this.mouseX - this.WW, y1: this.rect.y, y2: this.rect.y + this.rect.height },
      { x: this.mouseX + this.WW, y1: this.rect.y, y2: this.rect.y + this.rect.height },
    ];
  }
}
const asRows = (cells) => cells.map((c) => [c.row, c.num, c.den, c.x, c.barY]);

/* ------------------------------------------------------------ 1. the rules */

{
  const s = C.start();
  equal("the applet opens with N=16 and a 640 by 450 board",
    [s.n, s.width, s.height, C.WW, C.CELL], [16, 640, 450, 8, 35]);
  equal("no mouse event yet: cursor at the centre, nothing lit",
    [s.cursor, s.active, C.selectedCells(s).length, C.guides(s).length], [320, false, 0, 0]);
  check("an untouched picture is not done", C.result(s) === null);
  const g = C.layout(s);
  equal("16 rows, from 0/1 ... 1/1 to 0/16 ... 16/16",
    [g.rows.length, g.rows[0].length, g.rows[15].length,
      g.rows[0][0].key, g.rows[0][1].key, g.rows[15][16].key],
    [16, 2, 17, "0/1", "1/1", "1/1"]);
  equal("the row segment is 35*N wide and starts at (width-35*N)/2",
    [g.track, g.origin, g.rowH, g.rows[15][16].x], [560, 40, 28, 600]);

  const moved = C.moveTo(s, 376);
  check("mouseMoved turns the highlight on and leaves the start unchanged",
    moved.active && !s.active && moved.moves === 1 && s.moves === 0);
  const released = C.setActive(moved, false);
  equal("mouseReleased hides both the highlight and the moving lines",
    [C.selectedCells(released).length, C.guides(released).length], [0, 0]);
  equal("the cursor is stored exactly where the pointer is, as the applet stores getX()",
    [C.moveTo(s, -50).cursor, C.moveTo(s, 9999).cursor], [-50, 9999]);
  let explored = C.moveTo(s, 376);
  explored = C.moveTo(explored, 376 + 35);
  equal("an exploration ends with done, never win or lose", C.result(explored), "done");
  let noEquality = C.moveTo(s, 1);
  noEquality = C.moveTo(noEquality, 3);
  check("moving without seeing equality is not done", C.result(noEquality) === null);
}

/* ----------------------------- 2. the same answers as the applet's own method */

{
  let differences = 0, positions = 0, lines = 0;
  const widths = [640, 641, 700];
  for (const width of widths) {
    for (const n of [4, 8, 16, 20]) {
      const height = 450;
      const a = new Applet(width, height, n);
      for (let x = -30; x <= width + 30; x++) {
        a.mouse(x);
        let s = C.start({ n, width, height });
        s = C.moveTo(s, x);
        const theirs = a.drawFractions();
        const mine = C.selectedCells(s);
        positions++;
        if (JSON.stringify(asRows(theirs)) !== JSON.stringify(asRows(mine))) differences++;
        const gLines = C.guides(s);
        lines++;
        if (JSON.stringify(gLines) !== JSON.stringify(a.drawMovingLines())) differences++;
      }
    }
  }
  check(`every mouse position on 12 boards agrees with the applet (${positions}, ${lines})`,
    differences === 0, `${differences} differences`);

  /* No font metric can move the centre: boxWidth/2 is added back. */
  let boxDiff = 0;
  for (const box of [1, 2, 7, 13, 14, 27]) {
    for (let d = 1; d <= 16; d++) {
      for (let j = 0; j <= d; j++) {
        const left = 40 + idiv(560 * j, d) - idiv(box, 2);
        if (left + idiv(box, 2) !== 40 + idiv(560 * j, d)) boxDiff++;
      }
    }
  }
  check("the box width cancels, whatever the font metrics say", boxDiff === 0);

  /* The strict four-unit window: lit at cursor-1, cursor, cursor+1 only. */
  let windowDiff = 0;
  for (const c of C.layout(C.start()).rows.flat()) {
    for (const dx of [-3, -2, -1, 0, 1, 2, 3]) {
      const s = C.moveTo(C.start(), c.x + dx);
      const lit = C.selectedCells(s).some((u) => u.row === c.row && u.num === c.num);
      if (lit !== (Math.abs(dx) < 2)) windowDiff++;
    }
  }
  check("the window lights exactly the three whole pixels round a fraction", windowDiff === 0);
}

/* ------------------------------------------------- 3. the pages' claims */

{
  const s = C.start();
  /* "Move the mouse slowly and watch equal fractions light up." Group every
     cell by the value it writes, then check both alignment and lighting at
     every whole mouse position, for all 16 rows. */
  const groups = new Map();
  for (const row of C.layout(s).rows) {
    for (const c of row) {
      if (!groups.has(c.key)) groups.set(c.key, []);
      groups.get(c.key).push(c);
    }
  }
  let skew = 0;
  for (const cells of groups.values()) {
    if (cells.some((c) => c.x !== cells[0].x)) skew++;
  }
  check(`all ${groups.size} equal-value groups share one column in the picture`, skew === 0);

  let unequalLighting = 0, brokenEquality = 0;
  for (let x = 0; x <= s.width; x++) {
    const lit = C.selectedCells(C.moveTo(s, x));
    const byKey = new Map();
    for (const c of lit) {
      if (!byKey.has(c.key)) byKey.set(c.key, []);
      byKey.get(c.key).push(c);
    }
    if (byKey.size > 1) unequalLighting++;
    for (const cells of byKey.values()) {
      if (cells.length > 1 && cells.some((c) => c.x !== cells[0].x)) brokenEquality++;
    }
    for (const cells of groups.values()) {
      const expected = Math.abs(x - cells[0].x) < 2;
      const got = lit.filter((c) => c.key === cells[0].key).length === cells.length;
      if (expected !== got) brokenEquality++;
    }
  }
  check("whenever one equivalent fraction lights, all of them light", brokenEquality === 0);
  check("the claim is not exclusive: a window can light unequal fractions too",
    unequalLighting > 0, `${unequalLighting} cursor positions`);
  const pair = C.summary(C.moveTo(s, 76));
  equal("1/15 and 1/16 are unequal but both light at cursor 76",
    pair.groups.map((grp) => grp.cells.map((c) => `${c.num}/${c.den}`).join("=")),
    ["1/15", "1/16"]);

  /* "3/5 = 6/10 = 9/15 = ...", and "2/6 = 1/3". */
  equal("the explanation's three examples are one value",
    [C.key(3, 5), C.key(6, 10), C.key(9, 15)], ["3/5", "3/5", "3/5"]);
  let endless = 0;
  for (let k = 1; k <= 100; k++) if (C.key(3 * k, 5 * k) !== "3/5") endless++;
  check("the dots really continue: 3k/5k is 3/5 for every k up to 100", endless === 0);
  equal("the reduction example 2/6 = 1/3", [C.key(2, 6), C.reduce(2, 6)], ["1/3", { num: 1, den: 3 }]);
  equal("five quarter-dollars is a dollar and a quarter",
    C.add({ num: 1, den: 4 }, { num: 1, den: 1 }), { num: 5, den: 4 });
  check("one and a half is three halves and six quarters",
    C.key(3, 2) === C.key(6, 4) && C.key(6, 4) === C.key(3, 2));
  const threeFifths = C.summary(C.moveTo(s, 376));
  equal("the three written examples light together",
    threeFifths.equalGroup.cells.map((c) => `${c.num}/${c.den}`), ["3/5", "6/10", "9/15"]);
  check("the status line says they are equal", C.describe(C.moveTo(s, 376)).includes("all the same size"));

  /* Reductions over the whole visible range: the value never changes. */
  let badReduce = 0;
  for (let p = 0; p <= 30; p++) {
    for (let q = 1; q <= 30; q++) {
      const r = C.reduce(p, q);
      if (r.num * q !== p * r.den || C.gcd(r.num, r.den) !== 1 || r.den <= 0) badReduce++;
    }
  }
  check("every fraction from 0/1 to 30/30 reduces exactly and fully", badReduce === 0);

  /* "1/5 + 2/5 = 3/5", "2/5 + 3/7 = 14/35 + 15/35 = 29/35". */
  equal("like units: 1/5 + 2/5 = 3/5", C.add({ num: 1, den: 5 }, { num: 2, den: 5 }),
    { num: 3, den: 5 });
  const twoFifths = { num: 2, den: 5 }, threeSevenths = { num: 3, den: 7 };
  equal("unlike units: 2/5 + 3/7 = 29/35",
    C.add(twoFifths, threeSevenths), { num: 29, den: 35 });
  check("the common-unit steps on the page are the same two fractions",
    C.key(14, 35) === "2/5" && C.key(15, 35) === "3/7" &&
    C.add({ num: 14, den: 35 }, { num: 15, den: 35 }).num === 29);

  /* "2/5 times 3/7 ... is 6 fifth-seventh ... 1/35th of the whole." */
  equal("2/5 times 3/7 = 6/35", C.mul(twoFifths, threeSevenths), { num: 6, den: 35 });

  /* "2/5 divided by 3/7 equals 14/15", with the written general rule. */
  equal("2/5 divided by 3/7 = 14/15", C.div(twoFifths, threeSevenths), { num: 14, den: 15 });
  let opsBad = 0;
  for (let p = 1; p <= 12; p++) {
    for (let q = 1; q <= 12; q++) {
      for (let r = 1; r <= 12; r++) {
        for (let s = 1; s <= 12; s++) {
          const a = { num: p, den: q }, b = { num: r, den: s };
          const sum = C.add(a, b), prod = C.mul(a, b), quot = C.div(a, b);
          if (sum.num * q * s !== (p * s + r * q) * sum.den) opsBad++;
          if (prod.num * q * s !== p * r * prod.den) opsBad++;
          if (quot.num * q * r !== p * s * quot.den) opsBad++;
          if (C.gcd(sum.num, sum.den) !== 1 || C.gcd(prod.num, prod.den) !== 1 ||
              C.gcd(quot.num, quot.den) !== 1) opsBad++;
        }
      }
    }
  }
  check("add, multiply and invert-the-divisor agree with the formulas for all 12^4 fractions",
    opsBad === 0, `${opsBad} mismatches`);

  /* A demonstration cannot end in a win or a loss, whatever the mouse does. */
  let badResult = 0;
  for (let x = -10; x <= 650; x++) {
    let t = C.moveTo(s, x);
    if (![null, "done"].includes(C.result(t))) badResult++;
    t = C.setActive(t, false);
    if (![null, "done"].includes(C.result(t))) badResult++;
  }
  check("no mouse position ever gives a win or a loss", badResult === 0);
}

done("fractions");
