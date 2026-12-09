// Triangle (triangular numbers): the start picture, every view at the largest
// N, the "<" and ">" buttons at both ends, and the N box with bad entries.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs triangle
export default async ({ page, first, log, shot, text }) => {
  log("start:", await text("#caption"));
  await shot("start");
  if (!first) return; // the dark run only needs the screenshot above

  await page.check("input[value=gauss]");
  log("gauss:", await text("#caption"), "|", await text("#status"));
  await shot("gauss");
  await page.waitForTimeout(1100);
  log("one second later:", await text("#caption"));
  await page.check("input[value=greeks]");
  log("greeks:", await text("#status"));
  await page.check("input[value=none]");

  log("more disabled at 10:", await page.isDisabled("#more"));
  log("'>' at 10:", await page.inputValue("#n"), await page.isDisabled("#more"));
  for (let i = 0; i < 12; i++) if (!(await page.isDisabled("#less"))) await page.click("#less");
  log("'<' down to:", await page.inputValue("#n"), await page.isDisabled("#less"));
  await page.fill("#n", "7"); await page.press("#n", "Enter");
  log("typed 7:", await page.inputValue("#n"), await text("#status"));
  await page.fill("#n", "11"); await page.press("#n", "Enter");
  log("typed 11:", await page.inputValue("#n"), await text("#status"));
  await page.fill("#n", "0"); await page.press("#n", "Enter");
  log("typed 0:", await page.inputValue("#n"), await text("#status"));
  await page.fill("#n", "10"); await page.press("#n", "Enter");
  await page.check("input[value=gauss]");
  await shot("gauss-10");
  await page.focus("#n"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("Enter");
  log("keyboard:", await page.inputValue("#n"), await page.evaluate(() => document.activeElement.id));
  await shot("end");
};
