// Sieve of Eratosthenes: sieve 100 to the end, check the size controls at both
// ends of their range, then work a large grid from the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs eratosthenes-sieve
export default async ({ page, first, log, shot, text }) => {
  const sideways = () => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth);

  log("initial:", await text("#status"));
  await page.click("#stepBtn");
  await page.click("#stepBtn");
  log("after two steps:", await text("#status"));
  await shot("midway");
  await page.click("#stepBtn");
  await page.click("#stepBtn");
  log("finished:", await text("#status"));
  log("button:", await text("#stepBtn"), "disabled:", await page.isDisabled("#stepBtn"));
  await shot("finished");
  if (!first) return;

  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await page.click("#downBtn");
  log("-100 from 100:", await page.inputValue("#sizeInput"), "down off:", await page.isDisabled("#downBtn"));
  await page.click("#stepBtn");
  log("N=5 after one step:", await text("#status"));
  await shot("smallest");
  await page.click("#upBtn");
  log("+100 from 5:", await page.inputValue("#sizeInput"));
  await page.fill("#sizeInput", "99999");
  await page.press("#sizeInput", "Enter");
  log("typed 99999:", await page.inputValue("#sizeInput"), "up off:", await page.isDisabled("#upBtn"));
  await page.fill("#sizeInput", "1");
  await page.press("#sizeInput", "Tab");
  log("typed 1:", await page.inputValue("#sizeInput"));
  await page.fill("#sizeInput", "1000");
  await page.press("#sizeInput", "Enter");

  // Keyboard alone, on the largest grid.
  await page.focus("#stepBtn");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  log("keyboard, focus on:", await page.evaluate(() => document.activeElement.id), await text("#status"));
  log("sideways page scroll:", await sideways());
  await shot("largest");
  for (let i = 0; i < 9; i++) await page.keyboard.press("Enter");
  log("1000 finished:", await text("#status"));
  log("focus after the button turned off:", await page.evaluate(() => document.activeElement.id));
  log("sideways page scroll:", await sideways());
  await shot("largest-finished");
};
