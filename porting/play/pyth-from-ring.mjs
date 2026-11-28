// PythFromRing: explore the sweep, then press and sweep every control both
// ways (a demo has no win or loss). Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs pyth-from-ring
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board [aria-label^="Turn the tangent."]');
  const value = (id) => page.evaluate((x) => document.getElementById(x).value, id);
  const hasDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const setRange = async (id, v) => {
    await page.locator("#" + id).evaluate((e, val) => {
      e.value = val;
      e.dispatchEvent(new Event("input", { bubbles: true }));
    }, String(v));
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await hasDone()) throw new Error("a fresh picture is already marked done");

  // First exploration: turn through a right angle with the real slider.
  await setRange("SInput", 90);
  const turned = await text("#status");
  log("turned 90 degrees:", turned);
  if (!turned.includes("Turned 90°") || !turned.includes("ring piece")) {
    throw new Error("the turn did not update the picture");
  }
  if (!(await hasDone())) throw new Error("exploration did not mark the illustration done");
  await shot("explored");
  if (!first) return; // both themes have their exploration screenshot now

  // Pointer drag of the Geom handle to a new angle on the small circle.
  const svg = await page.locator("#board").boundingBox();
  const dot = await handle().boundingBox();
  if (!dot || !svg) throw new Error("no turn handle on the board");
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + (143 / 500) * svg.width, svg.y + (135 / 370) * svg.height, { steps: 10 });
  await page.mouse.up();
  const dragged = await text("#status");
  log("after dragging the tangent:", dragged);
  if (!dragged.includes("You turned the tangent")) throw new Error("dragging the handle did nothing");

  // Two keyboard-only moves must keep focus on the handle after each redraw.
  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Turn the tangent.")) throw new Error("keyboard focus left the handle");
  log("after keyboard moves:", await text("#status"));

  // Every option in the player's order, at its largest value first.
  await setRange("AInput", 205);
  await setRange("BInput", 185);
  await setRange("SInput", 370);
  log("all options at maximum:", await text("#status"));
  if ((await value("AInput")) !== "205" || (await value("BInput")) !== "185" ||
      (await value("SInput")) !== "370") throw new Error("the maximum settings were lost");
  await shot("max");

  // Shift+arrow jumps on each native slider, in both directions.
  await page.locator("#AInput").focus();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.up("Shift");
  log("A jumped down:", await text("#status"));
  if ((await value("AInput")) !== "200") throw new Error("Shift+ArrowLeft did not jump A");
  await page.locator("#BInput").focus();
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.up("Shift");
  if ((await value("BInput")) !== "185") throw new Error("Shift+ArrowRight should clamp B at 185");
  log("B clamped at its maximum:", await text("#status"));

  // Now sweep everything down to the opposite ends.
  await setRange("SInput", 0);
  await setRange("BInput", 0);
  await setRange("AInput", 0);
  log("all options at minimum:", await text("#status"));
  if ((await value("AInput")) !== "0" || (await value("BInput")) !== "0" ||
      (await value("SInput")) !== "0") throw new Error("the minimum settings were lost");

  // And back up again, then the only button.
  await setRange("AInput", 50);
  await setRange("BInput", 100);
  await setRange("SInput", 360);
  log("back to a full turn:", await text("#status"));
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening circles")) throw new Error("Reset did not restore the opening picture");
  if (await hasDone()) throw new Error("Reset did not clear the finished marker");
};
