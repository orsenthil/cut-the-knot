// Memory Wheel: slide the window all the way round the ring, then set both
// options to their largest values (a long string that gets cut off).
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs memory-wheel
export default async ({ page, first, log, shot, text }) => {
  await page.selectOption("#nInput", "4");
  await page.selectOption("#radixInput", "2");
  log("ring of 16:", await text("#status"));
  for (let i = 0; i < 16; i++) await page.click("#nextBtn");
  log("after a full turn:", await text("#status"));
  await shot("win");
  if (!first) { await page.selectOption("#nInput", "15"); await page.selectOption("#radixInput", "15"); await shot("loss"); return; }

  // Keyboard: arrows move the window while a button has focus.
  await page.focus("#nextBtn");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  log("two arrow presses:", await text("#status"));
  await page.fill("#posRange", "5");
  log("slider to 5:", await text("#status"));

  await page.selectOption("#nInput", "15");
  await page.selectOption("#radixInput", "15");
  log("largest options:", await text("#status"));
  await page.click("#prevBtn");
  log("back from the start of the cut string:", await text("#status"));
  await shot("loss");
  await page.click("#newBtn");
};
