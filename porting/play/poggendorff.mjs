// Poggendorff Illusion II: explore the picture, press every control, sweep all
// three scrollbars to both ends, choose all four bars, drag the three dots and
// make keyboard-only moves, then reset. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs poggendorff
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.$eval(`#${id}`, (el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
  const handle = (name) => page.locator(`#board [aria-label^="${name}."]`);
  const drag = async (name, target) => {
    // Focusing a dot scrolls it under the sticky header. Put the board's top
    // 240px down the viewport so every drag target is clear of the header.
    await page.locator("#board").evaluate((el) => {
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 240);
    });
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!svg || !dot) throw new Error(`no dot for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!/Choice 2: the yellow bar/.test(await text("#status")))
    throw new Error("the opening status does not name bar 2");
  await shot("opening");
  if (!first) return; // the dark run only needs the opening screenshot

  // The three applet scrollbars, first to their maxima, then to their minima.
  await setRange("length", 100);
  await setRange("height", 100);
  await setRange("gap", 100);
  const big = await text("#status");
  log("length/height/gap max:", big);
  if (!/Length 100, thickness 100, gap 100/.test(big)) throw new Error("a slider readout did not follow");
  if ((await text("#lengthVal")) !== "100" || (await text("#heightVal")) !== "100" ||
      (await text("#gapVal")) !== "100") throw new Error("a slider output did not follow");
  await shot("max-controls");

  // Choose all four bars and back, the applet's four-checkbox group.
  for (const n of [1, 3, 4, 2]) {
    await page.click(`#n${n}`);
    const line = await text("#status");
    log(`choice ${n}:`, line);
    if (!new RegExp(`Choice ${n}:`).test(line)) throw new Error(`choice ${n} did not take`);
    if ((await page.getAttribute(`#n${n}`, "aria-pressed")) !== "true")
      throw new Error(`choice ${n} is not marked pressed`);
  }

  // Show guide on, then off: the dotted straight path appears and disappears.
  await page.click("#guideBtn");
  const guided = await text("#status");
  log("guide on:", guided);
  if ((await page.getAttribute("#guideBtn", "aria-pressed")) !== "true" ||
      !/dotted guide shows the straight line/.test(guided))
    throw new Error("Show guide did not turn on");
  if ((await page.locator("#board .guide-line").count()) !== 1)
    throw new Error("the guide line is missing from the board");
  await shot("guide");
  await page.click("#guideBtn");
  if ((await page.getAttribute("#guideBtn", "aria-pressed")) !== "false" ||
      !/Press Show guide/.test(await text("#status")))
    throw new Error("Show guide did not turn off");

  // Keyboard-only movement must leave focus on the dot that moved.
  await handle("White bar end").focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("White bar end.")) throw new Error("keyboard focus left the Length dot");
  const afterKeys = await text("#status");
  log("after keyboard moves:", afterKeys);
  if (!/Length (?!100\b)\d+/.test(afterKeys)) throw new Error("the arrow keys did not change Length");

  // Pointer dragging maps through the viewBox: each dot sets its own scrollbar.
  await drag("White bar end", { x: 200, y: 110 });
  const draggedLength = await text("#status");
  log("after dragging the Length dot:", draggedLength);
  if (!/Length 76\b/.test(draggedLength)) throw new Error("the Length dot did not set length 76");
  await drag("White bar lower corner", { x: 30, y: 60 });
  const draggedHeight = await text("#status");
  log("after dragging the Thickness dot:", draggedHeight);
  if (!/thickness \d+/.test(draggedHeight) || /Length 76, thickness 100/.test(draggedHeight))
    throw new Error("the Thickness dot did not change the thickness");
  await drag("Gap above the white bar", { x: 60, y: 16 });
  const draggedGap = await text("#status");
  log("after dragging the Gap dot:", draggedGap);
  if (!/gap \d+/.test(draggedGap) || /gap 100/.test(draggedGap))
    throw new Error("the Gap dot did not change the gap");
  await shot("dragged");

  // The other end of every scrollbar, and the other direction for the guide.
  await setRange("length", 10);
  await setRange("height", 10);
  await setRange("gap", 10);
  const small = await text("#status");
  log("length/height/gap min:", small);
  if (!/Length 10, thickness 10, gap 10/.test(small)) throw new Error("the sliders did not reach their minima");
  await shot("min-controls");

  const beforeReset = (await page.getAttribute("#status", "class")) || "";
  if (!/\bdone\b/.test(beforeReset)) throw new Error("the picture never reported itself explored");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if ((await text("#lengthVal")) !== "50" || (await text("#heightVal")) !== "30" ||
      (await text("#gapVal")) !== "30") throw new Error("Reset did not restore the scrollbars");
  if (!/Choice 2: the yellow bar/.test(reset)) throw new Error("Reset did not restore the opening picture");
  const resetClass = (await page.getAttribute("#status", "class")) || "";
  if (/\bdone\b/.test(resetClass)) throw new Error("Reset left the picture marked explored");
  await shot("reset");
};
