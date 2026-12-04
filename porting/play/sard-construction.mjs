// SaRD Construction (a demonstration: nothing to win or lose). Drag the points,
// reach both ends of N, the two cases with no crossing point, and the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sard-construction
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board circle[role="button"][aria-label^="Point ${name}"]`);
  const centre = async (name) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const dragTo = async (name, to) => {
    const from = await centre(name);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  await page.click("#namesBox");
  await page.click("#hintBox");
  log("names and hint:", await text("#status"));
  await shot("names-hint");

  // Every option at its largest value.
  for (let i = 0; i < 19; i++) await page.click("#plusBtn");
  log("at N = 20:", await text("#status"));
  await page.click("#plusBtn");
  log("beyond 20:", await text("#nOut"), "|", await text("#status"));
  await shot("max-n");

  // The tip: a short AB keeps every copy on the board.
  const b = await centre("B");
  const board = await page.locator("#board").boundingBox();
  await dragTo("A", { x: b.x, y: b.y + (11 * board.height) / 350 });
  log("short AB:", await text("#status"));
  await shot("short-ab");

  for (let i = 0; i < 25; i++) await page.click("#minusBtn");
  log("below 1:", await text("#nOut"), "|", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  // A level with BC: no crossing point.
  const level = await centre("B");
  const a = await centre("A");
  await dragTo("A", { x: a.x + 40, y: level.y });
  log("A level:", await text("#status"));
  await shot("level");

  // Keyboard only: move A off the line again, then C down; focus stays on the handle.
  await handle("A").focus();
  await page.keyboard.press("Shift+ArrowDown");
  await handle("C").focus();
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after keyboard:", await text("#status"), "| focus:", focused);
  log("B followed C:", await handle("B").getAttribute("cy"), await handle("C").getAttribute("cy"));

  // B dragged onto C: nothing to divide.
  await dragTo("B", await centre("C"));
  log("B on C:", await text("#status"));

  // A above the segment, with N = 4.
  await page.click("#resetBtn");
  await page.click("#plusBtn");
  const mid = await centre("B");
  await dragTo("A", { x: mid.x + 30, y: mid.y - 45 });
  log("A above:", await text("#status"));
  await shot("a-above");

  await page.click("#hintBox");
  await page.click("#namesBox");
  log("boxes off:", await text("#status"));
  if (!first) return; // the dark run only needs the screenshots above
};
