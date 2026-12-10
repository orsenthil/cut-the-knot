// Cos Lattice: start (right angle at C), drag B into an obtuse triangle,
// move C with the keyboard, switch Demonstration on and off, push A to a
// corner, and Reset. There is no win or loss: a demonstration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs cos-lattice
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const toClient = (x, y) => ({
    x: box.x + (x / 560) * box.width,
    y: box.y + (y / 420) * box.height,
  });
  const drag = async (from, to) => {
    const a = toClient(from[0], from[1]);
    const b = toClient(to[0], to[1]);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 14 });
    await page.mouse.up();
  };

  // Configuration 1: the starting triangle, right-angled at C.
  log("start:", await text("#status"), "|", await text("#readout"));
  await shot("config1-start");

  // Configuration 2: pull B down until angle C becomes obtuse.
  await drag([224, 252], [224, 340]);
  log("obtuse:", await text("#status"), "|", await text("#readout"));
  await shot("config2-obtuse");

  // Configuration 3: Demonstration mode for the obtuse triangle.
  await page.click("#modeDemo");
  log("demo obtuse:", await text("#status"), "|", await text("#readout"));
  await shot("config3-demo-obtuse");

  if (!first) return;

  // The keyboard must move a point without taking focus off the board.
  await page.locator('circle[aria-label^="Point C"]').focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  log("keyboard:", await text("#status"), "| focus:",
    await page.evaluate(() => document.activeElement?.getAttribute("aria-label")?.slice(0, 24)));
  await shot("keyboard");

  // Push A towards a corner in Demonstration mode (largest/smallest steps).
  await drag([336, 168], [500, 56]);
  log("demo extreme A:", await text("#status"), "|", await text("#readout"));
  await shot("demo-extreme");

  // Switch both modes the other way, then Reset.
  await page.click("#modeTriangle");
  log("back to triangle:", await text("#status"));
  await shot("back-to-triangle");
  await page.click("#resetBtn");
  log("reset:", await text("#status"), "|", await text("#readout"));
  await shot("reset");
};
