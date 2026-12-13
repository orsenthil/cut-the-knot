// Yiu's theorem demo: drag the three corners, switch the applet's one option
// on and off, move a corner with the keyboard alone, and reset. There is
// nothing to win (kind: demo), so the screenshots are the record.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs yiu

export default async ({ page, first, log, shot, text }) => {
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const handle = await page.locator(`[aria-label^="Vertex ${name}"]`).boundingBox();
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 10 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  // Move every corner, then move A back, so each direction is exercised.
  await drag("A", 0.78, 0.18);
  await drag("B", 0.28, 0.72);
  await drag("C", 0.62, 0.32);
  await drag("A", 0.18, 0.62);
  log("after dragging A, B, C and A back:", await text("#status"));
  await shot("dragged");

  // The applet's one option, both directions.
  await page.click("#calcCheck");
  log("calculations on:", await text("#status"));
  await shot("calculations-on");

  if (first) {
    await page.click("#calcCheck");
    log("calculations off again:", await text("#status"));

    // Keyboard alone: focus C, move it both ways, focus must stay on it.
    await page.locator('[aria-label^="Vertex C"]').focus();
    for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", "ArrowRight", "ArrowDown"]) {
      await page.keyboard.press(key);
    }
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
    log("focused after keyboard moves:", focused);
    log("after keyboard:", await text("#status"));
    await shot("keyboard");

    // Reset puts the starting triangle back.
    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
  }

  await page.click("#calcCheck");
  await shot("final");
};
