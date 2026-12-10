// Two Lines Two Circles demo: slide P and R along their fixed circles until
// the two dashed circles coalesce (the status line should say so, with the
// centre on XY), then break it again with the keyboard, switch to Adjust
// circles mode, and finally drag P onto X, where nothing can be drawn.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-lines-two-circles

export default async ({ page, first, log, shot, text }) => {
  const dragTo = async (id, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(id).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 12 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  await page.click("#namesCheck");
  await page.click("#hintCheck");
  log("names and hint on:", await text("#status"));
  await shot("names-hint");

  // The coalescence nearest the opening diagram: P to (229.3, 226.3) and
  // R to (333.7, 134.7) in board units, both on their opening circles.
  await dragTo("#handleP", 229.3 / 560, 226.3 / 400);
  log("after dragging P:", await text("#status"));
  await dragTo("#handleR", 333.7 / 560, 134.7 / 400);
  log("after dragging R (coalesced):", await text("#status"));
  await shot("coalesced");

  if (first) {
    // Keyboard alone: two arrow presses move P along its circle (breaking
    // the coincidence) and focus must stay on the P handle.
    await page.locator("#handleP").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.id || "");
    log("focused after keyboard moves:", focused);
    log("after keyboard:", await text("#status"));
    await shot("keyboard");

    // Adjust circles mode: P moves freely and its circle follows.
    await page.click("#modeAdjust");
    await dragTo("#handleP", 0.3, 0.7);
    log("after Adjust circles drag:", await text("#status"));
    await shot("adjust");

    // Back to Move points, then onto X itself: too close to draw anything.
    await page.click("#modeMove");
    await page.click("#resetBtn");
    log("after Reset:", await text("#status"));
    await dragTo("#handleP", 0.5, 0.6);
    log("after dragging P onto X:", await text("#status"));
    await shot("too-close");

    // Every option off and back on.
    await page.click("#resetBtn");
    for (const id of ["#namesCheck", "#hintCheck", "#modeAdjust"]) await page.click(id);
    log("options toggled:", await text("#status"));
    await shot("toggled");
    for (const id of ["#namesCheck", "#hintCheck", "#modeMove"]) await page.click(id);
    log("options restored:", await text("#status"));
  }

  await shot("final");
};
