// Nians: explore the 1/7 triangle at N=3, then the median case at N=2,
// then the largest setting with both original options switched on.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nians
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board circle[role="button"][aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
    await idle();
  };
  const setN = async (value) => {
    await page.fill("#nInput", String(value));
    await page.locator("#nInput").press("Tab");
    await idle();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("thirds-opening");

  // First configuration: widen the skinny starting triangle at N = 3.
  await drag("B", -8, -34);
  await drag("C", -34, 30);
  log("N=3, dragged:", await text("#status"));
  await shot("thirds-dragged");

  // Second configuration: the medians, the grid fans and the coloured parallelograms.
  await setN(2);
  await page.click("#gridBox");
  await page.click("#colorBox");
  await drag("A", 40, 12);
  log("N=2, grid and colour:", await text("#status"));
  await shot("medians-grid-colour");

  // Largest option value, with both checkboxes still on.
  await setN(20);
  await drag("C", -18, -22);
  log("N=20, largest:", await text("#status"));
  await shot("max-options");

  if (!first) return; // the dark run only needs the same four screenshots

  // Keyboard-only moves keep focus on the handle after every redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after keyboard:", await text("#status"), "| focus:", focused);

  // Every option in both directions, then every button in player order.
  await setN(1);
  const belowMin = await page.inputValue("#nInput");
  await setN(25);
  const aboveMax = await page.inputValue("#nInput");
  await setN(3);
  await page.click("#gridBox");
  await page.click("#gridBox");
  await page.click("#colorBox");
  await page.click("#colorBox");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"),
    "| clamped low/high:", belowMin, aboveMax,
    "| grid:", await page.isChecked("#gridBox"),
    "| colour:", await page.isChecked("#colorBox"));
};
