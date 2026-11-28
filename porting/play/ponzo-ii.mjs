// Ponzo II: explore the illusion, sweep all four sliders to both ends, drag
// both handles, move them with the keyboard alone and press Reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs ponzo-ii
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.$eval(`#${id}`, (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const readout = (name) => text(`#val-${name}`);
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);

  const svgBox = async () => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await page.locator("#board").boundingBox();
    if (box && box.y < 170) {
      await page.evaluate((dy) => window.scrollBy(0, -dy), Math.ceil(170 - box.y));
    }
    return page.locator("#board").boundingBox();
  };
  const drag = async (prefix, target) => {
    const svg = await svgBox();
    const dot = await handle(prefix).boundingBox();
    if (!svg || !dot) throw new Error(`no handle for ${prefix}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 224) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");
  if (!first) return; // the dark run only needs the opening screenshot

  // Every scrollbar to its largest reachable value: nine circles, no pale
  // centre, the steepest lean and the thickest V lines.
  await setRange("opt-N", 9);
  await setRange("opt-r", 100);
  await setRange("opt-A", 40);
  await setRange("opt-E", 9);
  const max = await text("#status");
  log("all sliders at max:", max);
  if (!/9 circles, all on the same horizontal line at y = 112/.test(max) ||
      !/radius 18 and an inner spot of radius 0/.test(max) ||
      !/lean by 40 and have thickness 9/.test(max)) {
    throw new Error("the status did not follow the sliders to their maximum");
  }
  const maxValues = await Promise.all(["N", "r", "A", "E"].map(readout));
  if (maxValues.join(",") !== "9,100,40,9") throw new Error("a slider readout did not follow");
  const pathLength = await page.$eval("#board .v-strokes", (el) => (el.getAttribute("d") || "").length);
  if (pathLength < 100) throw new Error("the V strokes did not grow with N and E");
  await shot("max");

  // Every scrollbar to its smallest reachable value: three big circles,
  // the widest pale centres, upright thin chevrons.
  await setRange("opt-N", 3);
  await setRange("opt-r", 5);
  await setRange("opt-A", 0);
  await setRange("opt-E", 1);
  const min = await text("#status");
  log("all sliders at min:", min);
  if (!/3 circles, all on the same horizontal line at y = 112/.test(min) ||
      !/radius 50 and an inner spot of radius 48/.test(min) ||
      !/lean by 0 and have thickness 1/.test(min)) {
    throw new Error("the status did not follow the sliders to their minimum");
  }
  const minValues = await Promise.all(["N", "r", "A", "E"].map(readout));
  if (minValues.join(",") !== "3,5,0,1") throw new Error("a slider readout did not shrink");
  await shot("min");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  if ((await Promise.all(["N", "r", "A", "E"].map(readout))).join(",") !== "5,10,10,2")
    throw new Error("Reset did not restore the four sliders");
  if (!/Back to the opening picture/.test(await text("#status")))
    throw new Error("Reset did not speak");

  // Drag the blue apex handle: A = 112 - 31 - 51 = 30 at the opening.
  await drag("V lean handle.", { x: 33, y: 51 });
  const leaned = await text("#status");
  log("after dragging the lean handle:", leaned);
  if (!/V lean to 30/.test(leaned) || (await readout("A")) !== "30")
    throw new Error("the lean drag did not change the V shapes");
  await shot("leaned");

  // Drag the green ring handle: inner = round(0.4 * 31) = 12 for r = 60.
  await drag("Inner ring handle.", { x: 45, y: 112 });
  const ringed = await text("#status");
  log("after dragging the ring handle:", ringed);
  const ringNow = Number(await readout("r"));
  if (!new RegExp(`red ring to ${ringNow}`).test(ringed) || ringNow < 55 || ringNow > 65)
    throw new Error("the ring drag did not change the red ring");
  await shot("ringed");

  // Two keyboard-only moves on each handle; focus must survive the redraw.
  await handle("V lean handle.").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Shift+ArrowUp");
  let focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after lean keyboard moves:", focused);
  if (!focused.startsWith("V lean handle.")) throw new Error("keyboard focus left the lean handle");
  log("after lean keyboard moves:", await text("#status"));

  await handle("Inner ring handle.").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowRight");
  focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after ring keyboard moves:", focused);
  if (!focused.startsWith("Inner ring handle.")) throw new Error("keyboard focus left the ring handle");
  log("after ring keyboard moves:", await text("#status"));

  const beforeReset = (await page.getAttribute("#status", "class")) || "";
  if (!/\bdone\b/.test(beforeReset)) throw new Error("the picture never reported itself explored");
  await page.click("#resetBtn");
  if (!/Back to the opening picture/.test(await text("#status")))
    throw new Error("the second Reset did not speak");
  await shot("reset");
};
