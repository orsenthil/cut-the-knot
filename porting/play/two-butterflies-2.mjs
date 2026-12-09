// Two Butterflies 2: drag the circle-making points and a butterfly corner,
// then build the matching red butterfly and watch the dots line up.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-butterflies-2
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle named ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Move a circle-making point, a corner of each butterfly, and A itself:
  // both circles are rebuilt through A and B each time.
  await drag("Blue circle point BP", -26, 18);
  await drag("Red butterfly point 2", 20, -14);
  await drag("Blue butterfly point 3", -16, 10);
  await drag("A, where", 14, -10);
  log("after dragging:", await text("#status"));
  await shot("dragged");

  // Build the red butterfly through the blue dots: all four pairs line up.
  await page.click("#matchBtn");
  log("after Match:", await text("#status"));
  await shot("matched");

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard alone: Shift+arrows move a blue corner a long way and focus stays on it.
  await handle("Blue butterfly point 1").focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Reset (r) restores a fresh picture, the Reset button does the same, then
  // Match (m) lines the dots up again.
  await page.keyboard.press("r");
  log("after Reset shortcut:", await text("#status"));
  await page.click("#newBtn");
  log("after Reset button:", await text("#status"));
  await page.keyboard.press("m");
  log("after Match shortcut:", await text("#status"));
};
