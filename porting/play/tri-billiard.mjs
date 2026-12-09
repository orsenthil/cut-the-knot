// Tri Billiard: a demo. Look at the default six-leg path, press every control,
// keyboard-move a corner and the start dot, set the legs to their largest, and
// make an obtuse triangle. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tri-billiard
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#status"));
  await shot("default");
  if (!first) return; // the dark run only needs the screenshot above

  await page.check("#orthicBox");
  await page.check("#altBox");
  await page.check("#stopBox");
  log("all boxes on:", await text("#status"));

  // keyboard: move a corner and the start dot; focus must stay put
  for (const sel of ["#board .vertex-handle >> nth=2", "#board .start-handle"]) {
    const h = page.locator(sel);
    await h.focus();
    await page.keyboard.press("Shift+ArrowRight");
    await page.keyboard.press("ArrowDown");
    const stay = await h.evaluate((el) => document.activeElement === el);
    if (!stay) throw new Error("lost focus on " + sel);
  }
  log("after keyboard moves:", await text("#status"));

  // legs: largest, then below the smallest, then back
  await page.locator("#nInput").fill("100");
  await page.locator("#nInput").dispatchEvent("change");
  log("100 legs:", await text("#status"));
  await shot("max-legs");
  await page.click("#nDecBtn");
  await page.click("#nIncBtn");
  await page.locator("#nInput").fill("0");
  await page.locator("#nInput").dispatchEvent("change");
  log("0 legs becomes:", await page.locator("#nInput").inputValue());
  await page.locator("#nInput").fill("500");
  await page.locator("#nInput").dispatchEvent("change");
  log("500 legs becomes:", await page.locator("#nInput").inputValue());

  // an obtuse triangle: pull corner C down and to the right with the keyboard
  const c = page.locator("#board .vertex-handle >> nth=2");
  await c.focus();
  for (let i = 0; i < 6; i++) await page.keyboard.press("Shift+ArrowDown");
  for (let i = 0; i < 12; i++) await page.keyboard.press("Shift+ArrowRight");
  log("obtuse?", await text("#status"));
  await shot("obtuse");

  await page.uncheck("#stopBox");
  await page.uncheck("#orthicBox");
  await page.uncheck("#altBox");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
