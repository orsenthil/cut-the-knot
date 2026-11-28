// Peano Complete: explore the nine choices, both view boxes and every order.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs peano-complete
export default async ({ page, first, log, shot, idle, text }) => {
  log("start:", await text("#status"));
  await shot("start");

  // Every numbered switch, on then off (both directions), in player order.
  for (let i = 0; i < 9; i++) {
    await page.click(`.choice[data-index="${i}"]`);
    const pressed = await page.getAttribute(`.choice[data-index="${i}"]`, "aria-pressed");
    if (pressed !== "true") throw new Error(`switch ${i + 1} did not turn on`);
  }
  log("all nine switches on:", await text("#status"));
  await shot("all-on");

  for (let i = 8; i >= 0; i--) await page.click(`.choice[data-index="${i}"]`);
  const left = await page.$$eval(".choice", (bs) => bs.filter((b) => b.getAttribute("aria-pressed") === "true").length);
  log("all nine switches off again:", left, "on |", await text("#status"));
  if (first && left !== 0) throw new Error("switches did not all turn off");

  // Both view checkboxes, both ways. Maze at the finest grid is the stress case.
  await page.click("#mazeBox");
  await page.click("#curveBox");
  log("maze on, curve off:", await text("#status"));
  await shot("maze-only");
  await page.click("#curveBox");
  await page.click("#mazeBox");

  // Refine with the button to the last order, then wrap back to the first.
  await page.click("#newBtn");
  log("order 2:", await text("#status"));
  await shot("order-2");
  await page.click("#newBtn");
  log("order 3:", await text("#status"));
  await shot("order-3");
  await page.click("#newBtn");
  log("after the wrap:", await text("#status"));

  if (first) {
    // Keyboard only: focus the picture, refine it, and keep focus there.
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.focus("#board");
    await page.keyboard.press("Enter");
    const focused = await page.evaluate(() => document.activeElement && document.activeElement.id);
    log("after Enter on the board:", await text("#status"), "| focus:", focused);
    if (focused !== "board") throw new Error("focus left the board after Enter");
    await page.keyboard.press("Space");

    // Pointer on the picture, then the largest drawing (all boxes on,
    // maze on, finest grid). Refine until the button says "Start again".
    await page.click("#board");
    for (let i = 0; i < 9; i++) await page.click(`.choice[data-index="${i}"]`);
    await page.click("#mazeBox");
    for (let i = 0; i < 4 && (await text("#newBtn")) !== "Start again"; i++) {
      await page.click("#newBtn");
    }
    await idle();
    log("finest with every box and maze:", await text("#status"));
    await shot("finest-everything");
    const done = await page.getAttribute("#status", "class");
    log("status class:", done);
    await page.click("#mazeBox");
    await page.click("#newBtn");
    log("back to the start:", await text("#status"));
  }
};
