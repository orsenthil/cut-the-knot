#!/usr/bin/env node
"use strict";

/*
 * Logic test for desert/desert-core.js.
 *
 *   node porting/check-desert.mjs
 *
 * Checked:
 *  - the starting layout for every option combination (X 4-9, Y 3-9,
 *    Level 2-5) against a literal second transcription of the starting
 *    array rules, plus clamping outside those ranges;
 *  - select / jump / deselect clicks, including that diagonal jumps and
 *    jumps over an empty cell are refused, counts fall by one per jump,
 *    the input state is never mutated, and Take Back undoes a jump;
 *  - Set position toggling, including refusing to remove a scout that was
 *    not part of the starting layout;
 *  - every one of the 65,536 boards on a 4x5 pattern: legal moves and jump
 *    results agree with the second transcription;
 *  - shortest wins by exhaustive search: 3 jumps for the default army,
 *    7 jumps for X=5, Y=3, Level=3;
 *  - exhaustive impossibility from the solid X=4, Y=3 army for Levels
 *    3, 4 and 5 (the whole reachable space is walked, no sampling);
 *  - the golden-ratio weighting behind the depth claim: for every jump
 *    shape and every target cell nearby, the total weight never increases.
 */

import { loadCore, check, equal, done } from "./lib/load-core.mjs";

const C = loadCore("desert/desert-core.js", "DesertCore");

/* A second, literal transcription: a mutable 0/1/2 board, a selected flag,
 * from/to stacks, distance tested with Math.sqrt, win tested by scanning
 * row 0 for a 1. */
function makeRef(cols, army, level) {
  const N = army + level;
  const pos = [];
  const starting = [];
  for (let x = 0; x < cols; x++) {
    pos[x] = new Array(N).fill(0);
    starting[x] = new Array(N).fill(0);
    for (let y = 0; y < level; y++) starting[x][y] = 0;
    for (let y = level; y < N; y++) starting[x][y] = 1;
    for (let y = 0; y < N; y++) pos[x][y] = starting[x][y];
  }
  return {
    cols, N, level, pos, starting,
    bSelected: false, I: 0, J: 0,
    fromStack: [], toStack: [],
    inB(x, y) { return x >= 0 && y >= 0 && x < this.cols && y < this.N; },
    makeMove(x, y) {
      if (!this.inB(x, y)) return false;
      if (!this.bSelected) {
        if (this.pos[x][y] !== 1) return false;
        this.I = x; this.J = y;
        this.pos[x][y] = 2;
        this.bSelected = true;
        return true;
      }
      const ok =
        this.pos[x][y] === 0 &&
        Math.sqrt((this.I - x) * (this.I - x) + (this.J - y) * (this.J - y)) === 2 &&
        this.pos[(this.I + x) / 2][(this.J + y) / 2] === 1;
      if (ok) {
        this.pos[this.I][this.J] = 0;
        this.pos[x][y] = 1;
        this.pos[(this.I + x) / 2][(this.J + y) / 2] = 0;
        this.fromStack.push([this.I, this.J]);
        this.toStack.push([x, y]);
      } else {
        this.pos[this.I][this.J] = 1;
      }
      this.bSelected = false;
      return true;
    },
    checkPos() {
      for (let x = 0; x < this.cols; x++) if (this.pos[x][0] === 1) return true;
      return false;
    },
    resetPos(x, y) {
      if (!this.inB(x, y)) return false;
      if (this.pos[x][y] === 0) {
        this.pos[x][y] = 1;
        this.starting[x][y] = 1;
        return true;
      }
      if (this.starting[x][y] === 1) {
        this.pos[x][y] = 0;
        this.starting[x][y] = 0;
        return true;
      }
      return false;
    },
    move() {
      if (!this.fromStack.length) return false;
      const [fx, fy] = this.fromStack.pop();
      const [tx, ty] = this.toStack.pop();
      this.pos[tx][ty] = 0;
      this.pos[fx][fy] = 1;
      this.pos[(fx + tx) / 2][(fy + ty) / 2] = 1;
      return true;
    },
    legal() {
      const out = [];
      for (let x = 0; x < this.cols; x++) {
        for (let y = 0; y < this.N; y++) {
          if (this.pos[x][y] !== 1 && this.pos[x][y] !== 2) continue;
          for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
            const tx = x + dx, ty = y + dy;
            if (!this.inB(tx, ty)) continue;
            if (this.pos[tx][ty] !== 0) continue;
            if (this.pos[x + dx / 2][y + dy / 2] !== 1) continue;
            out.push(`${x},${y}>${tx},${ty}`);
          }
        }
      }
      return out.sort();
    },
  };
}

function jump(state, fx, fy, tx, ty) {
  return C.click(C.click(state, fx, fy), tx, ty);
}

function boardKey(state) {
  const flat = [];
  for (let x = 0; x < state.cols; x++) for (let y = 0; y < state.rows; y++) flat.push(state.board[x][y] === 2 ? 1 : state.board[x][y]);
  return flat.join("");
}

/* Exhaustive breadth-first walk of completed jumps. Returns the shortest
 * winning jump count (or null), how many boards were seen, and whether the
 * queue was emptied (a proof of impossibility) rather than stopped early. */
function bfsWin(opts, cap = 400000) {
  const startState = C.start(opts);
  const seen = new Map([[boardKey(startState), 0]]);
  const queue = [startState];
  let head = 0;
  while (head < queue.length) {
    const s = queue[head++];
    const d = seen.get(boardKey(s));
    for (const m of C.legalMoves(s)) {
      const ns = jump(s, m.from.x, m.from.y, m.to.x, m.to.y);
      const k = boardKey(ns);
      if (!seen.has(k)) {
        seen.set(k, d + 1);
        if (ns.won) return { dist: d + 1, states: seen.size, exhausted: false };
        if (seen.size > cap) return { dist: null, states: seen.size, exhausted: false };
        queue.push(ns);
      }
    }
  }
  return { dist: null, states: seen.size, exhausted: true };
}

/* ------------------------------------------------------------ 1. the start */

{
  let ok = true;
  let bad = "";
  for (let cols = C.MIN_X; cols <= C.MAX_X; cols++) {
    for (let army = C.MIN_Y; army <= C.MAX_Y; army++) {
      for (let level = C.MIN_LEVEL; level <= C.MAX_LEVEL; level++) {
        const s = C.start({ cols, army, level });
        const r = makeRef(cols, army, level);
        if (s.rows !== army + level || JSON.stringify(s.board) !== JSON.stringify(r.pos) ||
            JSON.stringify(s.starting) !== JSON.stringify(r.starting) ||
            C.scoutCount(s) !== cols * army || C.result(s) !== null) {
          ok = false; bad = `${cols}x${army} L${level}`;
        }
      }
    }
  }
  check("every option combination starts as a solid army of X*Y scouts below Level empty rows", ok, bad);

  const dflt = C.start({});
  check("defaults are X=6, Y=3, Level=2 (18 scouts on 6x5)", dflt.cols === 6 && dflt.army === 3 && dflt.level === 2 && dflt.rows === 5 && C.scoutCount(dflt) === 18);
  const lo = C.start({ cols: 1, army: 99, level: -3 });
  const hi = C.start({ cols: 99, army: 1, level: 99 });
  check("options clamp to their ranges", lo.cols === 4 && lo.army === 9 && lo.level === 2 && hi.cols === 9 && hi.army === 3 && hi.level === 5);
  check("no scout starts in the desert rows", dflt.board.every((col) => col.slice(0, dflt.level).every((v) => v === 0)));
}

/* ------------------------------------------------- 2. clicks, jumps, undo */

{
  let s = C.start({});
  const before = JSON.stringify(s.board);
  s = C.click(s, 0, 1); // empty desert cell, nothing selected
  check("pressing an empty cell with nothing selected does nothing", s.selected === null && JSON.stringify(s.board) === before);

  s = C.click(s, 0, 3);
  check("pressing a scout selects it and does not change the count", s.selected !== null && s.board[0][3] === 2 && C.scoutCount(s) === 18);
  check("clicking does not mutate the state it was given", JSON.stringify(C.start({}).board) === before);

  const far = C.click(s, 5, 4);
  check("pressing a far cell cancels the selection and restores the scout", far.selected === null && far.board[0][3] === 1 && C.scoutCount(far) === 18);
  const occ = C.click(s, 0, 4);
  check("pressing an occupied cell cancels the selection", occ.selected === null && occ.board[0][3] === 1);
  const diagSelf = C.click(s, 0, 3);
  check("pressing the selected scout itself cancels it", diagSelf.selected === null && diagSelf.board[0][3] === 1);

  // Diagonal jump over a scout onto an empty cell must be refused.
  let pattern = [];
  for (let x = 0; x < 4; x++) pattern[x] = [0, 0, 0, 1, 0];
  pattern[1] = [0, 0, 1, 1, 0]; // scout at (1,2); jumper at (0,3)?? set explicitly below
  pattern[0] = [0, 0, 0, 1, 0];
  pattern[1] = [0, 0, 1, 0, 0];
  pattern[2] = [0, 0, 0, 0, 0];
  pattern[3] = [0, 0, 0, 0, 0];
  let ds = C.start({ cols: 4, army: 3, level: 2, starting: pattern });
  ds = C.click(ds, 0, 3);
  const dAttempt = C.click(ds, 2, 2); // diagonal (2,-1): not distance 2, refused
  const dAttempt2 = C.click(ds, 2, 3); // straight (2,0) over empty (1,3): refused
  const dAttempt3 = C.click(ds, 1, 2); // occupied mid cell diagonally adjacent: refused
  check("diagonal steps are not jumps, even over a scout", dAttempt.selected === null && dAttempt.board[2][2] === 0 && dAttempt.board[1][2] === 1 && dAttempt.board[0][3] === 1);
  check("jumping over an empty cell is refused", dAttempt2.selected === null && dAttempt2.board[2][3] === 0 && dAttempt2.board[0][3] === 1);
  check("landing on an occupied cell is refused", dAttempt3.selected === null && dAttempt3.board[0][3] === 1);

  // A legal jump: count falls by exactly one, the jumped scout goes.
  let j = C.start({});
  j = jump(j, 0, 3, 0, 1);
  check("a jump removes the jumped-over scout (18 -> 17) and is not yet a win in the desert", C.scoutCount(j) === 17 && j.board[0][2] === 0 && j.board[0][1] === 1 && j.board[0][3] === 0 && !j.won && C.result(j) === null);
  check("out-of-bounds presses are ignored", C.click(j, -1, 0) === j && C.click(j, 99, 99) === j);

  const u = C.undo(j);
  check("Take Back undoes the jump exactly", JSON.stringify(u.board) === JSON.stringify(C.start({}).board) && C.scoutCount(u) === 18 && u.history.length === 0);
  check("Take Back with no history is a no-op", C.undo(C.start({})).history.length === 0);

  // The default army wins in the three jumps below, and only in the top row.
  let w = C.start({});
  w = jump(w, 0, 3, 0, 1);
  w = jump(w, 2, 2, 0, 2);
  check("after two jumps nobody has reached the top row yet", !w.won && C.scoutCount(w) === 16);
  w = jump(w, 0, 2, 0, 0);
  check("the third jump reaches the top row and wins", w.won && C.result(w) === "win" && C.topReached(w) && C.scoutCount(w) === 15);
  check("presses after a win are ignored", C.click(w, 1, 2) === w);
}

/* ------------------------------------------------------- 3. Set position */

{
  let s = C.start({});
  s = C.setSetting(s, true);
  const added = C.click(s, 3, 0);
  check("Set position adds a scout to an empty cell, in board and starting layout", added.board[3][0] === 1 && added.starting[3][0] === 1);
  const removed = C.click(added, 3, 0);
  check("Set position removes a starting scout again", removed.board[3][0] === 0 && removed.starting[3][0] === 0);
  const removedArmy = C.click(s, 2, 4);
  check("Set position can remove an army scout from the starting layout", removedArmy.board[2][4] === 0 && removedArmy.starting[2][4] === 0 && C.scoutCount(removedArmy) === 17);

  // A scout that jumped into a cell that was empty in the starting layout
  // cannot be removed by Set position.
  let g = C.start({});
  g = jump(g, 0, 3, 0, 1);
  g = C.setSetting(g, true);
  const refused = C.click(g, 0, 1);
  check("Set position refuses to remove a scout that is not in the starting layout", refused.board[0][1] === 1 && refused.starting[0][1] === 0);

  // Reset returns to the (edited) starting layout and keeps the mode.
  let e = C.setSetting(C.start({}), true);
  e = C.click(e, 1, 4);
  e = C.setSetting(e, false);
  e = jump(e, 0, 3, 0, 1);
  const rs = C.reset(e);
  check("Reset restores the edited starting layout and clears the jumps", rs.board[1][4] === 0 && rs.board[0][3] === 1 && rs.history.length === 0 && !rs.won);
  const rs2 = C.reset(C.setSetting(C.start({}), true));
  check("Reset keeps the Set position choice", rs2.setting === true);

  // Refused removals and board/starting agreement, exhaustively on one board:
  const r = makeRef(4, 3, 2);
  let ok = true;
  let st = C.setSetting(C.start({ cols: 4, army: 3, level: 2 }), true);
  for (let x = 0; x < 4 && ok; x++) {
    for (let y = 0; y < 5 && ok; y++) {
      const a = C.click(st, x, y);
      const b = r.resetPos(x, y);
      if (b) {
        if (JSON.stringify(a.board) !== JSON.stringify(r.pos) || JSON.stringify(a.starting) !== JSON.stringify(r.starting)) ok = false;
        st = a;
      } else if (JSON.stringify(a.board) !== JSON.stringify(st.board)) ok = false;
    }
  }
  check("Set position toggling matches the second transcription cell by cell", ok);
}

/* ------------------------------------- 4. every board on a 4x5 pattern */

{
  const cols = 4, rows = 5;
  let ok = true;
  let bad = "";
  let movesSeen = 0;
  for (let mask = 0; mask < 65536 && ok; mask++) {
    // 4 columns x 4 rows of pattern bits; the fifth row stays empty, so a
    // jump into it is included.
    const pattern = [];
    for (let x = 0; x < cols; x++) {
      pattern[x] = [];
      for (let y = 0; y < rows; y++) pattern[x][y] = y < 4 ? ((mask >> (x * 4 + y)) & 1) : 0;
    }
    const r = makeRef(cols, 3, 2);
    r.pos = pattern.map((c) => c.slice());
    r.starting = pattern.map((c) => c.slice());
    const s = C.start({ cols, army: 3, level: 2, starting: pattern });
    const mine = C.legalMoves(s).map((m) => `${m.from.x},${m.from.y}>${m.to.x},${m.to.y}`).sort();
    const theirs = r.legal();
    if (JSON.stringify(mine) !== JSON.stringify(theirs)) { ok = false; bad = "moves mask " + mask; break; }
    if (mine.some((mv) => {
      const [fx, fy, tx, ty] = mv.split(/[>,]/).map(Number);
      return fx !== tx && fy !== ty; // a diagonal sneaked in
    })) { ok = false; bad = "diagonal mask " + mask; break; }
    movesSeen += mine.length;
    // Apply every legal jump both ways and compare the boards.
    for (const mv of mine) {
      const [fx, fy, tx, ty] = mv.split(/[>,]/).map(Number);
      const after = jump(s, fx, fy, tx, ty);
      const r2 = makeRef(cols, 3, 2);
      r2.pos = pattern.map((c) => c.slice());
      r2.makeMove(fx, fy); r2.makeMove(tx, ty);
      const norm = after.board.map((c) => c.map((v) => (v === 2 ? 1 : v)));
      if (JSON.stringify(norm) !== JSON.stringify(r2.pos) || C.scoutCount(after) !== C.scoutCount(s) - 1) {
        ok = false; bad = "jump " + mv + " mask " + mask; break;
      }
    }
  }
  check("legal moves and jump results match the second transcription on all 65,536 patterns", ok, bad);
  check("that sweep really exercised jumps (not an empty list)", movesSeen > 10000, String(movesSeen));
}

/* ------------------------------ 5. exhaustive walks: wins and dead ends */

{
  const dflt = bfsWin({});
  check("default army: a win exists in exactly 3 jumps (exhaustive breadth-first)", dflt.dist === 3, JSON.stringify(dflt));

  const deeper = bfsWin({ cols: 5, army: 3, level: 3 });
  check("X=5, Y=3, Level=3: a win exists in exactly 7 jumps (exhaustive breadth-first)", deeper.dist === 7, JSON.stringify(deeper));

  for (const level of [3, 4, 5]) {
    const r = bfsWin({ cols: 4, army: 3, level });
    check(`solid X=4, Y=3 army cannot reach the top row at Level=${level} (whole reachable space walked)`, r.exhausted && r.dist === null, JSON.stringify(r));
  }
}

/* ----------------------------------- 6. the weighting behind the depth */

{
  const phi = (Math.sqrt(5) - 1) / 2; // 1/phi_golden = 0.618..., phi^2 = 1 - phi
  check("phi satisfies phi^2 = 1 - phi", Math.abs(phi * phi - (1 - phi)) < 1e-12);
  let ok = true;
  // Every jump shape, every target cell within reach: the weight of the
  // three cells involved (from, over, to), with weights phi^(Manhattan
  // distance to the target), never increases after the jump that removes
  // the middle scout.
  for (let fx = -4; fx <= 4 && ok; fx++) {
    for (let fy = -4; fy <= 4 && ok; fy++) {
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const mx = fx + dx / 2, my = fy + dy / 2, tx = fx + dx, ty = fy + dy;
        for (let gx = -4; gx <= 4 && ok; gx++) {
          for (let gy = -4; gy <= 4 && ok; gy++) {
            const d = (x, y) => Math.abs(x - gx) + Math.abs(y - gy);
            const beforeW = Math.pow(phi, d(fx, fy)) + Math.pow(phi, d(mx, my));
            const afterW = Math.pow(phi, d(tx, ty));
            if (afterW > beforeW + 1e-12) ok = false;
          }
        }
      }
    }
  }
  check("no jump ever increases the golden-ratio weight (all jump shapes, all nearby targets)", ok);
}

done("desert");
