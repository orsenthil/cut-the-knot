// Two Butterflies: the opening pair, a dragged point, keyboard-only moves,
// then the Line up button (which builds the red chain through the first
// three blue dots, so the fourth pair lines up too), then New butterflies.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-butterflies
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (labelStart) => page.locator(`#board [aria-label^="${labelStart}"]`);
  const drag = async (labelStart, dx, dy) => {
    const box = await handle(labelStart).boundingBox();
    if (!box) throw new Error(`no handle starting ${labelStart}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle();
  log("start:", await text("#status"));
  await shot("opening");

  // Drag a blue point, then a chord end: the dots follow the sides.
  await drag("Blue point 1 on the circle", 26, -14);
  log("after dragging blue point 1:", await text("#status"));
  await drag("End B of the thick chord", -18, 10);
  log("after dragging end B:", await text("#status"));
  await shot("dragged");

  // Keyboard alone: focus must stay on the handle after each redraw.
  await handle("Red point 2 on the circle").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  log("status after keyboard moves:", await text("#status"));

  // The payoff: line up the first three dots; the fourth pair follows.
  await page.click("#lineUpBtn");
  log("after Line up the first three dots:", await text("#status"));
  await shot("lined-up");
  // Pressing it again (already lined up) must keep the done status.
  await page.click("#lineUpBtn");
  log("after pressing Line up again:", await text("#status"));

  if (!first) return; // the dark run only needs the screenshots above

  // A fresh pair, then the n / l keyboard shortcuts.
  await page.click("#newBtn");
  log("after New butterflies:", await text("#status"));
  await shot("new-pair");
  await page.keyboard.press("n");
  log("after the n shortcut:", await text("#status"));
  await page.keyboard.press("l");
  log("after the l shortcut:", await text("#status"));
  await shot("lined-up-again");
  await page.click("#newBtn");
  log("after New butterflies again:", await text("#status"));
};
