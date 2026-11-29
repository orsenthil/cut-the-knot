// Radius of a Circle by Paper Folding: reach both tangencies and try every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs radius-by-paper-folding
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name === "X" ? "Point X" : "Centre O"}"]`);
  const client = (x, y) => page.evaluate(([a, b]) => {
    const svg = document.getElementById("board");
    const p = svg.createSVGPoint();
    p.x = a; p.y = b;
    const q = p.matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y };
  }, [x, y]);
  const drag = async (name, x, y) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const to = await client(x, y);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 14 });
    await page.mouse.up();
  };

  await page.waitForSelector("#board .geom-handle");
  log("opening:", await text("#status"));

  // The starting circle has radius 1/8 of a side. Its far fold is k≈0.6952;
  // dragging X there makes the flap NP equal to the radius.
  await drag("X", 280, 45 + 200 * (1 - 0.6951941016011038));
  log("after folding the far way:", await text("#status"));
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await shot("tangent-fold");

  // Reset and match the same diagram by moving the circle's centre instead.
  await page.click("#resetBtn");
  await drag("O", 80 + 200 * (1 - 1 / 6), 45 + 200 / 6);
  log("after tuning the radius:", await text("#status"));
  await shot("tangent-circle");

  if (!first) return; // the dark run only needs the two screenshots

  // Keyboard: two arrow keys (one with Shift) must keep focus on the board.
  await handle("X").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Shift+ArrowUp");
  log("focus after arrow keys:", await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || ""));
  log("status after keyboard:", await text("#status"));

  // Every button, in the order a player would use, both directions.
  await page.click("#hintBtn");
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await page.click("#namesBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));

  // Push both handles to their extremes; the diagram must stay finite.
  await drag("X", 280, 45);
  await drag("O", 80, 45);
  log("at the extremes:", await text("#status"));
  await page.click("#resetBtn");
  log("final:", await text("#status"));
};
