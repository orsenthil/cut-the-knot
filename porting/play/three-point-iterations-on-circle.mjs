// Three Point Iterations on a Circle: illustration scenario.
// Shows the opening elliptic state, stepping iterations, dragging pivots to a
// converging hyperbolic configuration, display options, keyboard handles,
// clear, and reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-point-iterations-on-circle
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 10 });
    await page.mouse.up();
  };

  log("initial:", await text("#status"));
  await shot("start");

  // Step 10 iterations on the default (elliptic) interior layout
  await page.click("#step10Btn");
  log("elliptic 10 steps:", await text("#status"));
  await shot("elliptic");

  // Drag pivot P outside the circle -> reversing-hyperbolic, converges!
  // Default P is around (215.5, 173.7)
  await drag([215.5, 173.7], [345, 190]);
  await page.click("#last3Radio");
  await page.click("#step100Btn");
  log("exterior converging:", await text("#status"));
  await shot("converged");

  if (!first) return; // dark run only needs the key screenshots above

  // Toggle 6 last points and names off/on
  await page.click("#last6Radio");
  await page.click("#nameBox");
  log("6 last points, names off:", await text("#status"));
  await page.click("#nameBox");

  // Step 1 and 2 iterations
  await page.click("#step1Btn");
  await page.click("#step2Btn");
  log("after +1 and +2:", await text("#status"));

  // Keyboard alone on a pivot handle
  await page.locator("#board circle.pivot-handle").first().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 24)));

  // Clear sets N = 0 while keeping moved points
  await page.click("#clearBtn");
  log("cleared:", await text("#status"));

  // Reset restores initial layout and controls
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  await shot("reset");
};
