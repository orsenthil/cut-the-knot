// Pascal Iterations is an illustration, so there is no win or loss.
// This scenario drags all four points, sweeps Show names both ways, then
// brings P, Q and R onto one line so X returns to A. It also checks that two
// arrow-key moves leave focus on the board and presses Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pascal-iterations
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator("#board [aria-label^='Point " + name + ".']");

  // Board units to client pixels, through the SVG's own transform.
  const client = (p) => page.evaluate((q) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    const pt = new DOMPoint(q.x, q.y).matrixTransform(m);
    return { x: pt.x, y: pt.y };
  }, p);

  const dragTo = async (name, target) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const to = await client(target);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 14 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Explore: move A around the circle and P, Q, R anywhere on the board.
  await dragTo("A", { x: 440, y: 130 });
  await dragTo("P", { x: 110, y: 260 });
  await dragTo("Q", { x: 390, y: 110 });
  await dragTo("R", { x: 500, y: 390 });
  log("after four drags:", await text("#status"));
  await shot("explored");

  // The only option, in both directions.
  await page.click("#namesBox");
  log("names off:", await text("#status"));
  await shot("names-off");
  await page.click("#namesBox");
  log("names on again:", await text("#status"));

  // Put P, Q and R on one line: X should come back to A.
  await dragTo("P", { x: 30, y: 180 });
  await dragTo("Q", { x: 300, y: 180 });
  await dragTo("R", { x: 560, y: 180 });
  log("three points on one line:", await text("#status"));
  await shot("collinear");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard-only moves: focus must stay on the handle that was moved.
  await handle("R").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard nudge:", await text("#status"));
  await shot("keyboard-nudge");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
