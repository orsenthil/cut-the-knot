// Orthologic Pedal: reshape the triangle and move P in two configurations.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthologic-pedal
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const h = handle(name);
    const box = await h.boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // First configuration: pull A upward and slide P. The red pedal triangle
  // changes shape, while the green lines still meet at the dot marked P'.
  await drag("A", 64, -30);
  await drag("P", -28, 34);
  log("pedal configuration:", await text("#status"));
  await shot("pedal");

  // Second configuration: both Show statements on and a moved vertex. The
  // twelve right-angle marks and the six equal-angle arcs should appear.
  await page.click("#rightCheck");
  await page.click("#isoCheck");
  await drag("B", 38, -24);
  await drag("C", -26, 22);
  log("statement configuration:", await text("#status"));
  await shot("statements");

  if (!first) return; // the dark run only needs the two screenshots above

  // Keyboard-only move: focus must stay on P after the recomputation.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // Every control in both directions, then Reset.
  await page.click("#rightCheck");
  await page.click("#rightCheck");
  await page.click("#isoCheck");
  await page.click("#namesCheck");
  log("all options shown:", await text("#status"));
  await shot("names");
  await page.click("#namesCheck");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
