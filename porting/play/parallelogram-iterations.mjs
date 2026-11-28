// Parallelogram Iterations: an illustration, so there is no win or loss.
// This scenario drags the three handles, sweeps the 0..200 spinner both ways,
// toggles the path view both ways and presses Reset. It also checks that two
// arrow-key moves leave focus on the board.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parallelogram-iterations
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator("#board [aria-label^='Corner " + name + ".']");
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Move all three draggable corners; C follows them and the picture is done.
  await drag("A", 24, -18);
  await drag("B", -18, 14);
  await drag("D", 16, 22);
  log("after three drags:", await text("#status"));

  await page.fill("#iterInput", "6");
  log("six copies:", await text("#status"));
  await page.click("#pathsBox");
  await page.fill("#iterInput", "200");
  log("largest setting, paths on:", await text("#status"));
  await shot("full-200");

  // Sweep the spinner back down and up again; the page must follow both ways.
  await page.fill("#iterInput", "0");
  log("back to zero:", await text("#status"));
  await page.fill("#iterInput", "7");
  log("up to seven:", await text("#status"));
  await shot("seven-copies");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on the moved handle.
  await handle("B").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every remaining control in both directions, as a player would.
  await page.click("#pathsBox");
  log("paths off:", await text("#status"));
  await page.click("#pathsBox");
  log("paths on again:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
