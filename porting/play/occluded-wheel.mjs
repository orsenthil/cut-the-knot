// Occluded Wheel: two configurations of the illusion. This is a demo, so
// there is no win or loss — the scenarios show a spider of thick spokes behind
// sparse pickets and then a bare, turning wheel, and exercise every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs occluded-wheel
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // 1. A spider: many thick spokes, a stopped wheel and widely spaced pickets.
  await setRange("spokes", 36);
  await setRange("spoke", 8);
  await setRange("rim", 2);
  await setRange("picketWidth", 6);
  await setRange("picketGap", 24);
  await setRange("fenceSpeed", 6);
  await setRange("wheelSpeed", 0);
  for (let i = 0; i < 3; i++) await page.click("#stepBtn");
  log("spider of spokes:", await text("#status"));
  await shot("spider");

  // 2. A clear wheel: transparent pickets, widest bars, a turning wheel.
  await setRange("transparency", 255);
  await setRange("picketWidth", 50);
  await setRange("picketGap", 50);
  await setRange("spokes", 20);
  await setRange("spoke", 1);
  await setRange("wheelSpeed", 7);
  await setRange("fenceSpeed", 0);
  await page.check("#opposite");
  await page.click("#toggleBtn");
  await page.waitForTimeout(240);
  await page.click("#toggleBtn");
  const clear = await text("#status");
  if (!/wheel turns 7/.test(clear) || !/fence is still/.test(clear)) {
    throw new Error("the wheel did not turn while the fence stood still: " + clear);
  }
  log("clear turning wheel:", clear);
  await shot("clear-wheel");

  if (!first) return; // the dark run only needs the two configurations above

  // Two moves with the keyboard alone; focus must stay on the same handle.
  const picket = () => page.locator('#board [aria-label^="Picket fence handle"]');
  const turn = () => page.locator('#board [aria-label^="Wheel turn handle"]');
  await picket().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  log("fence focus after two arrows:", await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || ""));
  log("after keyboard fence:", await text("#status"));
  await turn().focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  log("wheel focus after two arrows:", await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || ""));
  log("after keyboard wheel:", await text("#status"));
  await shot("keyboard");

  // Every button, and every option in both directions, including Max below Min.
  await page.click("#toggleBtn");
  await page.waitForTimeout(120);
  await page.click("#toggleBtn");
  await page.click("#stepBtn");
  for (const [id, lo, hi] of [
    ["rim", 0, 20], ["spoke", 1, 12], ["spokes", 4, 44], ["transparency", 0, 255],
    ["wheelSpeed", 0, 50], ["fenceSpeed", 0, 50], ["picketWidth", 1, 50], ["picketGap", 1, 50],
  ]) {
    await setRange(id, hi);
    await setRange(id, lo); // below the current value, and below the others' minima
    await setRange(id, hi);
  }
  await page.uncheck("#opposite");
  await page.check("#opposite");
  const largest = await text("#status");
  if (!/wheel turns 50/.test(largest) || !/fence slides 50 units right/.test(largest)) {
    throw new Error("the option sliders did not reach their largest values: " + largest);
  }
  log("every option at its largest:", largest);
  await shot("largest-options");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
