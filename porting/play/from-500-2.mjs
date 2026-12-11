// From 500_2: a demo illustration, so "playing" means exploring it.
// Drag the three points to a parallel configuration and back, show the names,
// then use the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs from-500-2
export default async ({ page, first, log, shot, idle, text }) => {
  await idle("#board .geom-handle");

  // Board point -> screen pixels, through the SVG's own transform.
  const at = (p) => page.evaluate(({ x, y }) => {
    const svg = document.getElementById("board");
    const q = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y };
  }, p);

  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, target) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const to = await at(target);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 14 });
    await page.mouse.up();
  };

  log("on opening:", await text("#status"));

  // A big circle with AB horizontal, so X at the top of the circle is exactly
  // the spot where the tangent at X is parallel to AB.
  await drag("A", { x: 96.6, y: 112.4 });
  await drag("B", { x: 303.4, y: 112.4 });
  await drag("X", { x: 200, y: 40 });
  const parallel = await text("#status");
  log("X at the top of the circle:", parallel);
  if (!/parallel/i.test(parallel)) throw new Error("the parallel case was not reached");
  await shot("parallel");

  // Off that spot the lines meet again.
  await drag("X", { x: 230, y: 62 });
  const concurrent = await text("#status");
  log("X moved off it:", concurrent);
  if (!/meet at P/i.test(concurrent)) throw new Error("the concurrent case was not reached");

  // The Show names checkbox, on and off: the crossing points' labels appear.
  const visibleNames = () => page.locator("#board text:visible").count();
  const before = await visibleNames();
  await page.click("#namesBox");
  const withNames = await visibleNames();
  log("names on:", await page.locator("#namesBox").isChecked(), `${before} -> ${withNames} labels`);
  if (!(withNames > before)) throw new Error("Show names showed no extra labels");
  await shot("names");
  await page.click("#namesBox");
  log("names off:", await page.locator("#namesBox").isChecked(), await visibleNames());

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard alone: focus stays on the moved point.
  await handle("X").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point X")) throw new Error("keyboard focus left point X");
  log("status after keyboard:", await text("#status"));

  // Drag one point to a corner of the board and back.
  await drag("B", { x: 12, y: 12 });
  log("B in the corner:", await text("#status"));
  await drag("B", { x: 220, y: 240 });
  log("B back:", await text("#status"));
  await page.click("#resetBtn");
  log("after a second Reset:", await text("#status"));
};
