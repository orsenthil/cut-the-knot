// Structural Constellation: a demo with nothing to win. Explore the sliders and the Truthful tick.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs structural-constellation
export default async ({ page, first, log, shot, text }) => {
  await shot("start");
  log("start:", await text("#status"));

  await page.fill("#sliders label:nth-child(6) input", "5");
  await page.fill("#sliders label:nth-child(1) input", "60");
  await page.check("#truthful");
  log("truthful:", await text("#status"));
  await shot("truthful");
  if (!first) return;

  // every slider to its largest value, then to its smallest
  for (let i = 1; i <= 6; i++) {
    const el = page.locator(`#sliders label:nth-child(${i}) input`);
    await el.fill(await el.getAttribute("max"));
  }
  await page.uncheck("#truthful");
  log("all maxima:", await text("#status"));
  await shot("maxima");
  for (let i = 1; i <= 6; i++) {
    const el = page.locator(`#sliders label:nth-child(${i}) input`);
    await el.fill(await el.getAttribute("min"));
  }
  log("all minima:", await text("#status"));
  await shot("minima");
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
};
