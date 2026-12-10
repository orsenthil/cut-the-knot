// Clifford's Chain: an illustration with nothing to win or lose.
// Turn the guides on, grow the chain to seven lines, drag a dot,
// move dots with the keyboard, and press every button both ways.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs clifford
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Four lines (the opening layout) with both guides on: the four grey
  // circumcircles share the magenta meeting point.
  await page.click("#circlesBtn");
  await page.click("#commonBtn");
  log("four lines, circles and intersections on:", await text("#status"));
  await shot("four-lines");

  // The largest setting: all seven lines, both guides on.
  for (let i = 5; i <= 7; i++) await page.click(`#line${i}Btn`);
  log("seven lines, circles and intersections on:", await text("#status"));
  await shot("seven-lines");

  if (!first) return; // the dark run only needs the screenshots above

  // Drag line 2's second point with the mouse.
  const board = await page.locator("#board").boundingBox();
  const handle = await page.locator('[aria-label^="Line 2, second point"]').boundingBox();
  await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
  await page.mouse.down();
  await page.mouse.move(board.x + board.width * 0.45, board.y + board.height * 0.82, { steps: 10 });
  await page.mouse.up();
  log("after dragging line 2's second point:", await text("#status"));
  await shot("dragged");

  // Keyboard alone: focus stays on the handle after the redraws.
  const focusHandle = page.locator('[aria-label^="Line 4, first point"]');
  await focusHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  await page.keyboard.press("ArrowLeft");
  log("focus after keyboard moves:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("after keyboard moves:", await text("#status"));
  await shot("keyboard");

  // Every toggle in both directions, as a player would press them.
  for (const id of ["#circlesBtn", "#commonBtn"]) {
    await page.click(id);
    log(`${id} off:`, await text("#status"));
    await page.click(id);
    log(`${id} back on:`, await text("#status"));
  }
  for (let i = 1; i <= 7; i++) {
    await page.click(`#line${i}Btn`);
    await page.keyboard.press(String(i)); // the same toggle from the keyboard
  }
  log("after every line toggled twice:", await text("#status"));

  // Circles alone at seven lines: only the grey three-line circles remain,
  // and the status says to turn Intersections on as well.
  await page.click("#commonBtn");
  log("circles alone, seven lines:", await text("#status"));
  await shot("circles-alone");
  await page.click("#commonBtn");

  await page.click("#newBtn");
  log("after New lines:", await text("#status"));
  await shot("new-lines");
};
