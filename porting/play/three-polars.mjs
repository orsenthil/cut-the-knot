// Three Polars (La Hire's Theorem): illustration configurations. There is no
// win or loss; the screenshots show the opening state, dragging B onto line CD
// (triggering La Hire's coincidence), dragging A inside the circle, toggling
// Show names, keyboard handles, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-polars
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Drag B from (80, 125) onto line CD (x = 89.375) so La Hire's coincidence lights up!
  await drag([80, 125], [89.4, 110]);
  log("aligned:", await text("#status"));
  await shot("aligned");

  if (!first) return; // dark run only needs the key screenshots above

  // Toggle Show names off and back on.
  const cb = page.locator("#nameBox");
  await cb.click();
  log("names off:", await cb.isChecked());
  await cb.click();
  log("names on:", await cb.isChecked());

  // Keyboard alone: two moves on point A handle, keeping focus.
  await page.locator("#board circle.handle-a").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Drag A inside the circle to verify the interior-point message.
  await drag([234, 196], [85, 200]);
  log("inside:", await text("#status"));
  await shot("inside");

  // Reset restores initial positions and checkbox.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| Show names =", await cb.isChecked());
  await shot("reset");
};
