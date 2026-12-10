// Two Trapezoids: drag O1, O2, O3 to the positions that make all three
// circles coincide, then break the symmetry again; also every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs two-trapezoids
export default async ({ page, first, log, shot, text }) => {
  async function dragTo(name, x, y) {
    const box = await page.locator(`[aria-label^="Point ${name}."]`).boundingBox();
    const svg = await page.locator("#board").boundingBox();
    const sx = box.x + box.width / 2, sy = box.y + box.height / 2;
    const tx = svg.x + (x / 400) * svg.width;
    const ty = svg.y + (y / 300) * svg.height;
    await page.mouse.move(sx, sy);
    await page.mouse.down();
    await page.mouse.move(tx, ty, { steps: 20 });
    await page.mouse.up();
  }

  log("at the start:", await text("#status"));
  await shot("start");

  // Dragging O1, then O2, then O3 to these board positions makes the three
  // circles coincide (the points that follow are placed by the core).
  await dragTo("O1", 182.63, 74.69);
  await dragTo("O2", 160.12, 119.78);
  await dragTo("O3", 204.99, 176.86);
  log("after making the circles coincide:", await text("#status"));
  await shot("coincide");

  if (!first) return; // the dark run only needs the pictures above

  // A keyboard move must keep focus on the handle that was moved.
  const o3 = page.locator('[aria-label^="Point O3."]');
  await o3.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("after keyboard moves on O3:", await text("#status"));
  log("focus kept on O3:", await o3.evaluate((el) => document.activeElement === el));

  // Press every control in both directions, then reset.
  await page.click("#namesBox");
  log("names on:", await text("#status"));
  await shot("names");
  await page.click("#namesBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
