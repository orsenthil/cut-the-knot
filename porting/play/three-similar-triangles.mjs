// Three Similar Triangles: illustration configurations. There is no win or
// loss; the screenshots show the opening state, Show hint on, dragging X to
// reshape the triangles, dragging B outside AC, keyboard handles, reset, and
// a flat (X on line) configuration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-similar-triangles
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 250) * box.height });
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

  // Turn on Show hint to reveal the 10 matching angle arcs and cyclic circle BXYZ.
  await show("hintBox", true);
  log("hint on:", await text("#status"));
  await shot("hint");

  if (!first) return; // the dark run only needs the screenshots above

  // Drag X to reshape all three triangles.
  await drag([126, 143], [88, 108]);
  log("reshaped X:", await text("#status"));
  await shot("reshaped");

  // Drag B to the left of A (outside AC): BCY flips below the line while Z stays on line ABC.
  await drag([166, 214], [120, 155]);
  log("line moved:", await text("#status"));

  // Toggle names off and back on.
  await show("namesBox", false);
  log("names off:", await text("#status"));
  await show("namesBox", true);

  // Keyboard alone: move handle A with ArrowRight and Shift+ArrowUp, keeping focus.
  await page.locator("#board circle.geom-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial points and checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Flat (degenerate) state: drag X onto line ABC.
  await drag([126, 143], [126, 214]);
  log("flat:", await text("#status"));
  await shot("flat");
};
