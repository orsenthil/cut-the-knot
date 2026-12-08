// Three Incircles in a Right Triangle: illustration configurations.
// There is no win or loss; the screenshots show dragging C along the Thales
// semicircle, toggling point names, keyboard control on the handle, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-incircles-in-right-triangle
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({
    x: box.x + (x / 400) * box.width,
    y: box.y + (y / 250) * box.height,
  });
  const drag = async (from, to) => {
    const a = at(...from);
    const b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Configuration 1: turn on names and drag C to the right side of the arc
  // (around 55 degrees) so ADC is larger than BDC.
  await page.locator("#nameBox").click();
  const startC = [200 + (400 / 3) * Math.cos(Math.PI * 0.6), 250 * 5 / 6 - (400 / 3) * Math.sin(Math.PI * 0.6)];
  const rightC = [200 + (400 / 3) * Math.cos(Math.PI * 0.3), 250 * 5 / 6 - (400 / 3) * Math.sin(Math.PI * 0.3)];
  await drag(startC, rightC);
  log("dragged right + names:", await text("#status"));
  await shot("names-right");

  if (!first) return; // dark mode run only needs the two key shots above

  // Configuration 2: drag C far to the left (near A) so ADC becomes tiny.
  const farLeftC = [200 + (400 / 3) * Math.cos(Math.PI * 0.85), 250 * 5 / 6 - (400 / 3) * Math.sin(Math.PI * 0.85)];
  await drag(rightC, farLeftC);
  log("near A:", await text("#status"));
  await shot("near-a");

  // Keyboard alone: focus handle C and move with arrow keys, verifying focus stays.
  const handle = page.locator("#board circle.vertex-handle");
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  log(
    "keyboard:",
    await text("#status"),
    "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32))
  );
  await shot("keyboard");

  // Reset restores the default triangle and turns names off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "| names =", await page.locator("#nameBox").isChecked());
  await shot("reset");
};
