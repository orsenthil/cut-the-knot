// Tremas: step through every level, cycle the colours, show the triangle way.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs tremas
export default async ({ page, first, log, shot, text }) => {
  await page.check("#triChk");
  await page.fill("#stepRange", "9");
  log("at the last step:", await text("#status"));
  await shot("last");
  if (!first) return;

  await page.click("#nextBtn"); // wraps to step 1, next colours
  log("after wrapping:", await text("#status"), await page.inputValue("#paletteSel"));
  await page.selectOption("#paletteSel", "2");
  for (let i = 0; i < 4; i++) await page.click("#nextBtn");
  await page.click("#prevBtn");
  log("colours, step 4:", await text("#status"));
  await page.click("#squareCv");
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await page.focus("#stepRange");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("keyboard on slider, focus kept:", await page.evaluate(() => document.activeElement.id), await text("#status"));
  await shot("keys");
  await page.fill("#stepRange", "9");
  await shot("big");
};
