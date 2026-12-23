"use strict";

/*
 * Reversed Walk, from Alexander Bogomolny's applet ReversedWalk.
 *
 * A blue walk starts at A and a red walk starts at B. Each blue step goes one
 * square right and one square up or down: a fair coin decides while there is
 * slack, and near the end the walk is forced toward B's row so that it arrives
 * exactly there on its last step. The red walk is built from B out of the same
 * steps: each new point is (first.x - 1, first.y - step), put in front, so read
 * from A it takes the blue walk's steps in the opposite order.
 *
 * The idea the code relies on: a sequence of fair +-1 steps, read backwards
 * with every sign flipped, is again a sequence of fair +-1 steps. The one
 * fix-up is parity: after N steps the height has changed by an amount with the
 * same parity as N, so the walk is shortened by one step when N and the height
 * difference disagree.
 *
 * This file is the logic and nothing else: no document, no window, no storage.
 * It defines one global, ReversedWalkCore, so the page loads it with a plain
 * <script> and porting/check-reversed-walk.mjs loads it in Node. The position
 * is plain data: grid indices, counts and arrays of points.
 */
const ReversedWalkCore = (() => {
  // The applet's grid: 20 columns across and 10 rows up (NX, NY). They only
  // set the size of a cell, not the range of the walk.
  const NX = 20;
  const NY = 10;

  /** The applet's a(double): Math.round, then to int. */
  function round(v) {
    return Math.round(v);
  }

  /** Cell size in board units from the origin O and the handles X and Y. */
  function stretch(origin, X, Y) {
    return { dx: round((X.x - origin.x) / NX), dy: round((origin.y - Y.y) / NY) };
  }

  /** Grid index to a point: x to the right, y upwards from O. */
  function toBoard(index, origin, dx, dy) {
    return { x: origin.x + index.x * dx, y: origin.y - index.y * dy };
  }

  /** A point back to the nearest grid index. */
  function toIndex(point, origin, dx, dy) {
    return { x: round((point.x - origin.x) / dx), y: round((origin.y - point.y) / dy) };
  }

  /**
   * How many steps the walk gets, and the row it must end on. The applet's
   * AddAWalk: NSteps = B.x - A.x, JGoal = B.y, and one step is dropped when
   * NSteps - (JGoal - A.y) is odd. Java's % keeps the sign of the left side,
   * so only a remainder of exactly 1 shortens the walk; the port does the same.
   */
  function plan(a, b) {
    let steps = b.x - a.x;
    const goal = b.y;
    const parityFixed = (steps - (goal - a.y)) % 2 === 1;
    if (parityFixed) steps -= 1;
    return { steps, goal, parityFixed };
  }

  /**
   * One up/down step: a fair coin while the goal is more than one step away,
   * otherwise straight toward the goal. `remaining` counts the steps left
   * including this one, so the walk always lands on the goal row exactly.
   */
  function nextStep(y, remaining, goal, random) {
    const dy = goal - y;
    if (Math.abs(dy) < remaining - 1) return random() < 0.5 ? 1 : -1;
    return dy < 0 ? -1 : 1;
  }

  /**
   * Both walks as grid points. `forward` runs from A, one square right per
   * step; `reverse` runs from B, each new point put in front of the last by
   * undoing the step: (first.x - 1, first.y - step). `stepList` is the blue
   * walk's up/down steps in order, so the red walk is its reverse with every
   * sign flipped.
   */
  function makeWalk(a, b, random = Math.random) {
    const p = plan(a, b);
    const forward = [{ x: a.x, y: a.y }];
    const reverse = [{ x: b.x, y: b.y }];
    const stepList = [];
    for (let i = 0; i < p.steps; i++) {
      const last = forward[forward.length - 1];
      const s = nextStep(last.y, p.steps - i, p.goal, random);
      forward.push({ x: last.x + 1, y: last.y + s });
      const first = reverse[0];
      reverse.unshift({ x: first.x - 1, y: first.y - s });
      stepList.push(s);
    }
    return { forward, reverse, stepList, steps: p.steps, goal: p.goal, parityFixed: p.parityFixed };
  }

  /** The applet's starting picture: A at (1,3), B at (18,4). */
  function start() {
    return { A: { x: 1, y: 3 }, B: { x: 18, y: 4 }, showNames: false };
  }

  return { NX, NY, round, stretch, toBoard, toIndex, plan, nextStep, makeWalk, start };
})();
