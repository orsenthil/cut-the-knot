// See-Saw Lemma demo: drag X and O, inspect all four overlays (Statement 1,
// Statement 2, Statement 3, Hint), toggle point names, move a handle with the
// keyboard alone, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs seesaw

export default async ({ page, first, log, shot, text }) => {
  const drag = async (prefix, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="${prefix}"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  // Drag X along the semicircle to tilt the see-saw the other way, and nudge O.
  await drag("Point X", 0.62, 0.42);
  await drag("Center O", 0.48, 0.76);
  log("after dragging X and O:", await text("#status"));
  await shot("dragged");

  // Switch through Statement 1, Statement 2, Statement 3, and Hint.
  await page.click('input[name="overlay"][value="statement1"]');
  log("statement 1:", await text("#status"));
  await shot("statement1");

  if (first) {
    await page.click('input[name="overlay"][value="statement2"]');
    log("statement 2:", await text("#status"));
    await shot("statement2");

    await page.click('input[name="overlay"][value="statement3"]');
    log("statement 3:", await text("#status"));
    await shot("statement3");

    await page.click('input[name="overlay"][value="hint"]');
    log("hint:", await text("#status"));
    await shot("hint");

    // Toggle Show names off and back on.
    await page.click("#namesCheck");
    log("names off:", await text("#status"));
    await page.click("#namesCheck");

    // Keyboard alone: focus X, move it, confirm focus remains on X.
    await page.locator('[aria-label^="Point X"]').focus();
    for (const key of ["ArrowLeft", "ArrowLeft", "ArrowUp", "ArrowRight"]) {
      await page.keyboard.press(key);
    }
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);

    // Reset restores the starting semicircle.
    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
  }

  await page.click('input[name="overlay"][value="statement3"]');
  await shot("final");
};
