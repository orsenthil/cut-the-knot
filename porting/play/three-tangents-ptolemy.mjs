// Three Tangents Ptolemy: illustration configurations. There is no win or loss;
// screenshots show the opening state, extra proof lines + internal tangency on
// arc AB, keyboard handle movement, reset, and a collinear degenerate state.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-tangents-ptolemy
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 560) * box.width, y: box.y + (y / 500) * box.height });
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

  // Turn on extra proof lines and drag S inside (ABC) toward the bottom (arc AB).
  await show("extraBox", true);
  await drag([352.5, 124.4], [280, 320]);
  log("extra+internal-AB:", await text("#status"));
  await shot("internal-extra");

  if (!first) return; // the dark run only needs the screenshots above

  // Toggle names off and back on.
  await show("nameBox", false);
  await show("nameBox", true);

  // Drag S outside on arc AB.
  await drag([280, 320], [280, 420]);
  log("external-AB:", await text("#status"));

  // Keyboard alone: two moves on S handle, keeping focus.
  await page.locator("#board circle.center-handle").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores initial layout and default checkboxes.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");

  // Collinear A, B, C: status explains cleanly.
  await drag([388.25, 312.5], [400, 250]);
  await drag([171.85, 312.5], [140, 250]);
  await drag([178.54, 176.96], [270, 250]);
  log("collinear:", await text("#status"));
  await shot("collinear");
};
