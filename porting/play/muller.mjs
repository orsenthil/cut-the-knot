// Muller-Lyer illusion: a demo. Look at the start, tick the guide lines, push
// every slider to its largest value, flip the slant below zero, then press Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs muller
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, v) => page.$eval(id, (e, val) => {
    e.value = val;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  }, v);
  const bars = () => page.$$eval("#fig rect.bar", (r) => r.map((e) => [e.getAttribute("x"), e.getAttribute("width")]));

  log("opening:", await text("#status"));
  await shot("start");

  await page.check("#rulerBox");
  log("guide lines on:", await text("#status"), JSON.stringify(await bars()));
  await shot("guides");
  if (!first) return; // the dark run only needs the screenshots above

  // Every slider at its largest value.
  for (const [id, v] of [["#optL", 43], ["#optW", 18], ["#optH", 108], ["#optA", 80], ["#optB", 30]]) await setRange(id, v);
  log("all at maximum:", await text("#status"));
  await shot("max");

  // Each slider at its smallest, then the slant reversed.
  for (const [id, v] of [["#optL", 10], ["#optW", 0], ["#optH", 10], ["#optA", -90], ["#optB", 1]]) await setRange(id, v);
  log("all at minimum:", await text("#status"), "bars", JSON.stringify(await bars()));
  await shot("min");

  await setRange("#optL", 30); await setRange("#optH", 50); await setRange("#optA", -40); await setRange("#optB", 5); await setRange("#optW", 2);
  log("slant reversed:", await text("#status"));
  await shot("reversed");

  // Keyboard alone on the slant slider.
  await page.focus("#optA");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("keyboard slant:", await page.$eval("#optA", (e) => e.value), "focus on", await page.evaluate(() => document.activeElement.id));

  await page.click("#newBtn");
  await idle();
  log("after reset:", await text("#status"), await page.$eval("#optB", (e) => e.value));
  await shot("reset");
};
