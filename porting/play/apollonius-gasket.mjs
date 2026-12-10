// Apollonius Gasket: drag the three points, try Fill and the deepest
// Depth setting, move a point with the keyboard alone, drive Depth past
// both ends, and Reset. There is no win or loss in this illustration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs apollonius-gasket

async function dragHandle(page, labelStart, dx, dy) {
  const handle = page.locator(`#board circle.geom-handle[aria-label^="${labelStart}"]`);
  const box = await handle.boundingBox();
  if (!box) throw new Error(`no handle found for ${labelStart}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 8 });
  await page.mouse.up();
}

/* Set the Depth box directly and fire change (values outside a number
   input's min/max have to be driven this way to test the clamping). */
const setDepth = (page, n) => page.evaluate((v) => {
  const el = document.getElementById("depthInput");
  el.value = String(v);
  el.dispatchEvent(new Event("change", { bubbles: true }));
}, n);

export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");
  log("at the start:", await text("#status"));
  await shot("opening");

  // Move two of the three points with the pointer; the picture follows.
  await dragHandle(page, "Point A", -42, 18);
  await dragHandle(page, "Point C", 14, -30);
  log("after dragging A and C:", await text("#status"));
  await shot("moved");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard-only: focus point B and nudge it; focus must stay on B.
  await page.locator('#board circle.geom-handle[aria-label^="Point B"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Largest options: depth 10 with Fill on.
  await setDepth(page, 10);
  await page.check("#fillInput");
  log("at depth 10, filled:", await text("#status"));
  await shot("deepest");

  // Depth driven past both ends clamps to the 1..10 range.
  await setDepth(page, -5);
  log("depth driven below 1 clamps to:", await page.inputValue("#depthInput"));
  await setDepth(page, 99);
  log("depth driven above 10 clamps to:", await page.inputValue("#depthInput"));
  await page.uncheck("#fillInput");
  log("after Fill off:", await text("#status"));

  // Every button: Reset must not be switched off, and restores the start.
  const disabled = await page.locator("#newBtn").evaluateAll((els) => els.map((e) => e.disabled));
  log("reset button disabled:", JSON.stringify(disabled));
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  log("depth and fill after Reset:", await page.inputValue("#depthInput"),
    await page.isChecked("#fillInput"));
  await shot("reset");
};
