// How Fast Is Quasi-Polynomial?: the default (n = 256, c = 2), then the
// largest size and power, the smallest, and Reset.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quasi-polynomial
export default async ({ page, first, log, shot, text }) => {
  const set = async (sel, v) => { await page.fill(sel, String(v)); await page.dispatchEvent(sel, "input"); };
  log("start:", await text("#status"), "| class:", await page.getAttribute("#status", "class"));
  await shot("start");
  if (!first) return;
  await set("#logn", 12); await set("#c", 3);
  log("largest:", await text("#status"));
  await shot("largest");
  await set("#logn", 1); await set("#c", 1);
  log("smallest:", await text("#status"));
  await page.focus("#logn"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
  log("keyboard:", await text("#nOut"));
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
};
