// Three Isosceles Triangles: illustration configurations in light and dark
// themes. Shows the initial state, Show names + Show hint, dragging X and B,
// keyboard handle movement, Reset, and a flat/collapsed state.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-isosceles-triangles
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({
    x: box.x + (x / 400) * box.width,
    y: box.y + (y / 250) * box.height,
  });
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
  await shot("start");

  // Turn on Show names and Show hint, and adjust apex X slightly higher.
  await show("nameBox", true);
  await show("hintBox", true);
  await drag([116, 143], [116, 118]);
  log("names and hint:", await text("#status"));
  await shot("names-hint");

  if (!first) return; // dark run only needs the screenshots above

  // Drag B past C so triangle BCY flips below the line while Z stays on it.
  await drag([166, 214], [335, 165]);
  log("flipped ordering:", await text("#status"));
  await shot("flipped");

  // Keyboard alone on handle A: must keep focus afterwards.
  await page.locator("#board circle.geom-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores the initial points and clears both checkboxes.
  await page.click("#resetBtn");
  const boxes = await Promise.all(["nameBox", "hintBox"].map((id) => page.locator("#" + id).isChecked()));
  log("reset:", await text("#status"), "| boxes:", boxes.join(","));
  await shot("reset");

  // Drag X onto the base line: flat/collapsed state must be reported plainly.
  await drag([116, 143], [116, 214]);
  log("flat:", await text("#status"));
  await shot("flat");
};
