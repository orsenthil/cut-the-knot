// Three Circles in a Circular Segment: two illustration configurations plus
// keyboard handle movement, checkboxes, outside-AB regime, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-circles-in-circular-segment
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({
    x: box.x + (x / 400) * box.width,
    y: box.y + (y / 300) * box.height,
  });
  const drag = async (from, to) => {
    const a = at(...from);
    const b = at(...to);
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

  // Configuration 1: lower the chord AB, move C, and turn on both names and hint.
  await drag([100, 150], [115, 200]);
  await show("nameBox", true);
  await show("hintBox", true);
  log("lower chord + names + hint:", await text("#status"));
  await shot("names-hint");

  if (!first) return; // dark run only needs the two screenshots above

  // Configuration 2: drag C outside AB (far arc) so Q crosses AB and touches O externally.
  await drag([238.3, 57.6], [298, 132]);
  log("outside AB (far arc):", await text("#status"));
  await shot("outside-far");

  // Keyboard alone: focus handle C and press ArrowLeft twice; focus must stay on handle.
  await page.locator("#board circle.vertex-handle").nth(2).focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log(
    "keyboard:",
    await text("#status"),
    "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 28))
  );

  // Reset restores the starting triangle and turns both checkboxes off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");
};
