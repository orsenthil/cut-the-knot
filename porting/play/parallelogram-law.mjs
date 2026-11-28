// Parallelogram Law: drag both corners and the whole triangle, move with the
// keyboard, then reset. The two square totals must stay equal throughout.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs parallelogram-law
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Corner ${name}."]`);
  const drag = async (locator, from, to) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await locator.boundingBox();
    if (!dot || !svg) throw new Error("no draggable element on the board");
    const px = (p) => ({
      x: svg.x + (p.x / 500) * svg.width,
      y: svg.y + (p.y / 450) * svg.height,
    });
    const start = from ? px(from) : { x: dot.x + dot.width / 2, y: dot.y + dot.height / 2 };
    const end = px(to);
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(end.x, end.y, { steps: 10 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("They are equal.")) throw new Error("the opening picture did not balance");

  // Explore: move one corner, then another, then slide the whole triangle.
  await drag(handle("C"), null, { x: 400, y: 120 });
  const afterC = await text("#status");
  log("after dragging C:", afterC);
  if (!afterC.includes("They are equal.")) throw new Error("identity broke after dragging C");
  await shot("corner");
  if (!first) return;

  await drag(handle("B"), null, { x: 120, y: 300 });
  log("after dragging B:", await text("#status"));
  await drag(page.locator("#board .shape-hit"), { x: 250, y: 190 }, { x: 330, y: 250 });
  const afterShape = await text("#status");
  log("after moving the whole triangle:", afterShape);
  if (!afterShape.includes("They are equal.")) throw new Error("identity broke after a shape drag");
  await shot("shape");

  // Keyboard-only movement must leave focus on the moved corner.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // The shape outline is focusable too, and moves every corner together.
  await page.locator("#board .shape-hit").focus();
  await page.keyboard.press("ArrowUp");
  const shapeFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  if (!shapeFocus.startsWith("Blue parallelogram")) throw new Error("keyboard focus left the shape");
  log("after keyboard shape move:", await text("#status"));
  await shot("keyboard");

  // Press the only control in both directions: change the picture, then reset.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening parallelogram") || !reset.includes("They are equal."))
    throw new Error("Reset did not restore a balanced picture");
  const done = await page.getAttribute("#status", "class");
  if (!done || !done.includes("done")) throw new Error("exploration was not recorded as done");
};
