// Three Concurrent Circles: illustration scenario showing the starting state,
// names/hint/midpoints overlays, dragging D between B and C (supplementary angle
// case), dragging vertically to move line BCD, keyboard control, reset, and a
// collapsed (NoDraw) configuration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-concurrent-circles
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const el = page.locator("#" + id);
    if ((await el.isChecked()) !== on) await el.click();
  };

  log("initial:", await text("#status"));
  log("midpoints disabled initially:", await page.locator("#midpointBox").isDisabled());
  await shot("start");

  // Turn on names, hint, and midpoints on the starting configuration.
  await show("nameBox", true);
  await show("hintBox", true);
  await show("midpointBox", true);
  log("all options on:", await text("#status"));
  await shot("hint-midpoints");

  if (!first) return; // dark run only needs the two screenshots above

  // Drag D between B (80) and C (200) to trigger the supplementary angle case.
  await drag([320, 240], [140, 220]);
  log("D between B and C (supplementary):", await text("#status"));
  await shot("supplementary");

  // Turning hint off must disable and uncheck midpoints.
  await show("hintBox", false);
  log("after hint off: midpoints disabled =", await page.locator("#midpointBox").isDisabled(),
    "checked =", await page.locator("#midpointBox").isChecked());

  // Keyboard alone on handle A; focus must stay on the handle.
  await page.locator("#board circle.handle-a").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 28)));

  // Reset restores initial points and turns all checkboxes off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Drag A onto the line y = 240 to trigger the collapsed (NoDraw) state.
  await drag([160, 60], [160, 240]);
  log("collapsed:", await text("#status"));
  await shot("collapsed");
};
