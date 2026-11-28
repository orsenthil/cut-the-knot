// Projected Polygons: explore the construction, drag with mouse and keyboard,
// press the checkbox and Reset, and sweep both option ranges in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs projected-poly
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name} on the circle."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 500) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setRange = async (id, value) => {
    await page.locator(id).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (first && !opening.includes("side lengths do not change")) throw new Error("no opening description");

  // Exploration: move P and one of the A points. Both stay on the circle.
  await drag("P", { x: 380, y: 250 });
  await drag("A1", { x: 160, y: 25 });
  const moved = await text("#status");
  log("dragged P and A1:", moved);
  if (first && !moved.includes("You moved A")) throw new Error("drag was not reported");
  const done = await page.locator("#status.done").count();
  if (first && !done) throw new Error("exploration did not mark the play done");
  await shot("explore");
  if (!first) return; // the dark run has its screenshot of the explored picture

  // Keyboard-only moves: focus must survive a redraw on the same handle.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after three arrow keys:", focused);
  if (!focused.startsWith("P on the circle.")) throw new Error("keyboard focus left P");
  log("after keyboard moves:", await text("#status"));

  // The checkbox: on, then off, with the status saying which.
  await page.click("#opt-showAngles");
  const on = await text("#status");
  log("Show angles on:", on);
  if (!on.includes("Angle marks are on")) throw new Error("checkbox did not switch the marks on");
  await page.click("#opt-showAngles");
  const off = await text("#status");
  log("Show angles off:", off);
  if (!off.includes("Angle marks are off")) throw new Error("checkbox did not switch the marks off");

  // Both ranges, both directions: a value below min or above max must clamp.
  await setRange("#opt-angle", 9);
  if ((await page.locator("#opt-angle").inputValue()) !== "10") throw new Error("angle ignored its minimum");
  await setRange("#opt-angle", 171);
  if ((await page.locator("#opt-angle").inputValue()) !== "170") throw new Error("angle ignored its maximum");
  await setRange("#opt-n", 1);
  if ((await page.locator("#opt-n").inputValue()) !== "2") throw new Error("N ignored its minimum");
  await setRange("#opt-n", 21);
  if ((await page.locator("#opt-n").inputValue()) !== "20") throw new Error("N ignored its maximum");
  log("ranges swept to both ends:", await text("#status"));

  // Every control at its largest value: twenty points and all angle marks.
  await setRange("#opt-angle", 170);
  await setRange("#opt-n", 20);
  await page.click("#opt-showAngles");
  log("all options at maximum:", await text("#status"));
  if ((await page.locator("#board .a-handle").count()) !== 20) throw new Error("twenty A handles missing");
  await shot("max");

  // Every control at its smallest: two points, no angle marks.
  await setRange("#opt-angle", 10);
  await setRange("#opt-n", 2);
  await page.click("#opt-showAngles");
  log("all options at minimum:", await text("#status"));
  if ((await page.locator("#board .a-handle").count()) !== 2) throw new Error("two A handles missing");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Fresh points placed")) throw new Error("Reset did not replace the points");
  if ((await page.locator("#opt-angle").inputValue()) !== "10" ||
      (await page.locator("#opt-n").inputValue()) !== "2") throw new Error("Reset lost the controls");
};
