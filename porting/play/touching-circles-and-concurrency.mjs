// Touching Circles and Concurrency: play through initial state, snapping to
// tangency, enabling extra (Euler line), premises view, obtuse triangle,
// keyboard handle move, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs touching-circles-and-concurrency
export default async ({ page, first, log, shot, text }) => {
  const show = async (id, on) => {
    const cb = page.locator("#" + id);
    if ((await cb.isChecked()) !== on) await cb.click();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Snap circles to tangency -> all three touch, AA', BB', CC' concur at P, extra enabled.
  await page.click("#snapBtn");
  log("snapped:", await text("#status"));
  await shot("snapped");

  // Enable extra -> HaA', HbB', HcC' concur at K on the Euler line.
  await show("extraBox", true);
  log("extra:", await text("#status"));
  await shot("extra");

  if (!first) return; // the dark run only needs the screenshots above

  // Toggle premises -> shows dashed altitudes and disables extra.
  await show("premisesBox", true);
  log("premises:", await text("#status"), "| extra disabled:", await page.locator("#extraBox").isDisabled());
  await show("premisesBox", false);

  // Keyboard move on a vertex handle.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"));

  // Drag corner A to make triangle obtuse.
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const aPos = await page.locator("#board circle.vertex-handle").first().evaluate((el) => ({
    x: Number(el.getAttribute("cx")),
    y: Number(el.getAttribute("cy")),
  }));
  const from = at(aPos.x, aPos.y);
  const to = at(190, 210);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
  log("obtuse:", await text("#status"));
  await shot("obtuse");

  // Reset restores initial state.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
};
