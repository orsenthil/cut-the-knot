// Poncelet Chain: explore an open chain, close one with a preset, then sweep
// every control in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poncelet-chain
export default async ({ page, first, log, shot, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`);
  const drag = async (label, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 600) * svg.width,
      svg.y + (target.y / 460) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setRatio = (value) => page.$eval("#ratio", (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  await page.waitForSelector("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Open chain")) throw new Error("the applet's open chain was not described");
  await shot("open");

  // Drag the red point round the big circle; the chain redraws from it.
  await drag("Red starting point", { x: 480, y: 230 });
  log("after dragging the red point:", await text("#status"));

  // Keyboard-only movement keeps focus on the same handle after the redraw.
  await handle("Red starting point").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Red starting point.")) throw new Error("keyboard focus left the red point");
  log("after keyboard moves:", await text("#status"));

  // The eyes-open moment: a concentric triangle closes for every red start.
  await page.click("#triBtn");
  const closed = await text("#status");
  log("triangle preset:", closed);
  if (!closed.includes("closes into a polygon") || !closed.includes("without breaking"))
    throw new Error("the closed polygon was not described");
  if (!await page.locator("#status").evaluate((el) => el.classList.contains("done")))
    throw new Error("exploration did not set the done class");
  await shot("closed");
  if (!first) return; // dark run has its screenshot of the closed chain

  // Move the red point on a closed pair: the polygon changes but stays whole.
  await drag("Red starting point", { x: 120, y: 230 });
  log("red point moved on the closing pair:", await text("#status"));
  await shot("porism");

  // Every preset, then Reset in the order a player would use them.
  await page.click("#squareBtn");
  log("square preset:", await text("#status"));
  await page.click("#hexBtn");
  log("hexagon preset:", await text("#status"));
  if (!(await text("#status")).includes("closes into a polygon"))
    throw new Error("hexagon did not close");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("New picture")) throw new Error("reset did not restore the opening picture");

  // Sweep the size control both ways, then back to its middle.
  await setRatio(95);
  log("size up:", await text("#status"));
  if (await page.textContent("#ratioValue") !== "95%") throw new Error("size readout did not follow the slider");
  await setRatio(20);
  log("size down:", await text("#status"));
  if (await page.textContent("#ratioValue") !== "20%") throw new Error("size readout did not follow the slider backward");
  await setRatio(50);
  log("size back:", await text("#status"));

  // Drag two more of the applet's five handles, including a circle centre.
  await drag("Small circle blue point", { x: 420, y: 230 });
  log("after resizing by hand:", await text("#status"));
  await drag("Big circle centre", { x: 290, y: 235 });
  log("after moving the big circle:", await text("#status"));
  await shot("explored");
};
