// Poncelet Theorem: drag corners in both modes, sweep the controls, and use
// the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs poncelet
export default async ({ page, first, log, shot, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label} "]`);
  const drag = async (label, target, offsetFraction = 0) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    const cx = dot.x + dot.width / 2;
    const cy = dot.y + dot.height / 2;
    // A ring handle has fill:none, so press on its stroke, not its centre.
    const off = (dot.width / 2) * offsetFraction;
    await page.mouse.move(cx + off, cy);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 360) * svg.width,
      svg.y + (target.y / 260) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setN = (value) => page.$eval("#n", (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  await page.waitForSelector("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("All 5 pairs")) throw new Error("the regular pentagons were not described");

  // Drag a corner of the first polygon with Auto update on.
  await drag("First polygon corner 2", { x: 250, y: 60 });
  const odd = await text("#status");
  log("after dragging (n=5):", odd);
  if (!odd.includes("4 of 5") || !odd.includes("equal lengths")) {
    throw new Error("the odd-sided theorem was not described");
  }
  if (!await page.locator("#status").evaluate((el) => el.classList.contains("done"))) {
    throw new Error("exploration did not set the done class");
  }
  await shot("odd");
  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard alone: focus a handle and move it round the circle.
  await handle("First polygon corner 3").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("First polygon corner 3 ")) throw new Error("keyboard focus left the handle");
  log("after keyboard moves:", await text("#status"));

  // Auto update off: dragging moves one corner of the other polygon.
  await page.uncheck("#auto");
  const modeOff = await text("#status");
  log("auto off:", modeOff);
  if (!modeOff.includes("Auto update is off")) throw new Error("the mode change was not described");
  await drag("First polygon corner 4", { x: 60, y: 60 });
  log("manual mode after dragging:", await text("#status"));
  await page.check("#auto");
  log("auto back on:", await text("#status"));

  // Drag a ring corner of the second polygon too.
  await drag("Second polygon corner 1", { x: 300, y: 200 }, 0.8);
  log("after dragging a second-polygon corner:", await text("#status"));

  // The ring handles are keyboard-reachable as well.
  await handle("Second polygon corner 1").focus();
  await page.keyboard.press("ArrowLeft");
  const ringFocus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("ring focus after an arrow key:", ringFocus);
  if (!ringFocus.startsWith("Second polygon corner 1 ")) throw new Error("keyboard focus left the ring handle");

  // N both ways: 6 (even, everything parallel again) and then the extremes.
  await setN(6);
  const even = await text("#status");
  log("N=6:", even);
  if (!even.includes("All 6 pairs")) throw new Error("the even-sided picture was not described");
  if ((await page.textContent("#nValue")) !== "6") throw new Error("N readout did not follow");
  await drag("First polygon corner 2", { x: 100, y: 40 });
  const evenMoved = await text("#status");
  log("N=6 after dragging:", evenMoved);
  if (!evenMoved.includes("All 6 pairs") || !evenMoved.includes("even number of sides")) {
    throw new Error("the even-sided theorem was not described");
  }
  await shot("even");
  await setN(3);
  log("N=3:", await text("#status"));
  await setN(34);
  log("N=34:", await text("#status"));
  await setN(5);
  log("N back to 5:", await text("#status"));
  if ((await page.textContent("#nValue")) !== "5") throw new Error("N readout did not follow backward");

  // Reset last, as a player would.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("All 5 pairs") || !reset.includes("regular")) {
    throw new Error("reset did not restore the regular pentagons");
  }
  await shot("reset");
};
