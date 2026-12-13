// Tucker Circles: an illustration, so two configurations stand in for a win
// and a loss. Drag P along AB, then pull C out to make the triangle obtuse;
// the status line must keep reporting the closing hexagon and its circle.
// Both checkboxes are switched on and off, a keyboard nudge keeps focus on
// the moved dot, and Reset restores the applet's first picture.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tucker-circles

export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name === "P" ? "Point P" : "Corner " + name}"]`);
  const drag = async (name, fx, fy) => {
    const board = await page.locator("#board").boundingBox();
    const box = await handle(name).boundingBox();
    if (!box || !board) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(board.x + board.width * fx, board.y + board.height * fy, { steps: 12 });
    await page.mouse.up();
  };

  log("start:", await text("#status"));
  await shot("start");

  // First configuration: P near the middle of AB, with the Tucker circle on.
  await drag("P", 0.5, 0.62);
  await page.check("#circleBox");
  log("configuration 1:", await text("#status"));
  await shot("configuration-1");

  // Second configuration: an obtuse triangle, with the orthic triangle on.
  await drag("C", 0.88, 0.55);
  await page.check("#pedalBox");
  log("configuration 2:", await text("#status"));
  await shot("configuration-2");

  if (first) {
    // Both options in both directions.
    await page.uncheck("#circleBox");
    log("circle off:", await text("#status"));
    await page.uncheck("#pedalBox");
    log("both off:", await text("#status"));
    await shot("options-off");
    await page.check("#pedalBox");
    await page.check("#circleBox");
    log("both on again:", await text("#status"));
    await shot("options-on");

    // Keyboard only: focus must stay on P after two arrow keys.
    await handle("P").focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowUp");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log("focus after two arrow keys:", focused);
    log("status after keyboard:", await text("#status"));
    await shot("keyboard");

    await page.click("#resetBtn");
    log("after Reset:", await text("#status"));
    await shot("reset");
  }

  await shot("final");
};
