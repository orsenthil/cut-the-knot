// Toothpick Construction of a Square: illustration configurations.
// There is no win or loss; the screenshots show the opening state, sliding C
// with hint enabled, keyboard navigation on C, dragging C outside AB (including
// a NoDraw position), and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs toothpick-construction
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
    const cb = page.locator("#" + id);
    if ((await cb.isChecked()) !== on) await cb.click();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Turn on hint and slide C toward the middle of AB.
  await show("hintBox", true);
  await drag([182, 166.7], [220, 166.7]);
  log("hint+moved:", await text("#status"));
  await shot("hint");

  if (!first) return; // dark run only needs the two screenshots above

  // Toggle names off, then both on.
  await show("nameBox", false);
  log("names off:", await text("#status"));
  await show("nameBox", true);

  // Keyboard alone: two moves on handle C, keeping focus.
  const handle = page.locator("#board circle.point-handle");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Drag C past B (to x = 355, showing dashed red extensions for C and J).
  await drag([228, 166.7], [355, 166.7]);
  log("outside AB:", await text("#status"));
  await shot("outside");

  // Drag C right onto B (x = 266 -> NoDraw: GH and DI coincide).
  await drag([355, 166.7], [266, 166.7]);
  log("at B (NoDraw):", await text("#status"));
  await shot("nodraw");

  // Reset restores default C and checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");
};
