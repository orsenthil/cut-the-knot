// Three Tangents, Three Secants: a drawing, not a game. Drag C to a second
// configuration with the hint and statement overlays on, then (light run)
// use the keyboard, toggle every button, and drag C inside the circle.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs ttts

async function dragHandle(page, labelStart, dx, dy) {
  const handle = page.locator(`#board circle.geom-handle[aria-label^="${labelStart}"]`);
  const box = await handle.boundingBox();
  if (!box) throw new Error(`no handle found for ${labelStart}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 10 });
  await page.mouse.up();
}

export default async ({ page, first, log, shot, text }) => {
  log("opening:", await text("#status"));
  await shot("opening");

  // First configuration: drag C down and to the right, then reveal the
  // right angles and pick out the two equal halves.
  await dragHandle(page, "Point C", 55, 85);
  await page.click("#hintBtn");
  await page.click("#statementBtn");
  log("configuration one:", await text("#status"));
  await shot("config-one");
  if (!first) return; // the dark run only needs the screenshots above

  await page.click("#newBtn");
  log("after reset:", await text("#status"));

  // Keyboard only: slide P sideways and Q up and down, then check the
  // focus is still on the board handle afterwards.
  await page.locator('#board circle.geom-handle[aria-label^="Point P"]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown"); // P is fixed in y: the diameter stays level
  await page.locator('#board circle.geom-handle[aria-label^="Point Q"]').focus();
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  log("after keyboard moves:", await text("#status"));

  // Every remaining button, off and back on, in a player's order.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await page.click("#statementBtn");
  log("overlays toggled:", await text("#status"));

  // The dead end: drag C back towards the centre, inside the circle, where
  // the two tangents no longer exist.
  await page.click("#newBtn");
  await dragHandle(page, "Point C", -25, 80);
  log("C inside the circle:", await text("#status"));
  await shot("inside");
  await page.click("#newBtn");
  log("back at the start:", await text("#status"));
};
