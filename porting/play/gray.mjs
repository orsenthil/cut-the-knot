// Gray Codes is a demo: walk the number of digits up to 15 and down to 2,
// toggle the highlight both ways, then reset. There is nothing to win or lose.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs gray
export default async ({ page, first, log, shot, text }) => {
  const digits = () => text("#digitsOut");
  const disabled = (sel) => page.locator(sel).isDisabled();
  // Clicking a control scrolls it into view; come back to the table for each shot.
  const top = () => page.evaluate(() => window.scrollTo(0, 0));

  log("initial:", await digits(), await text("#status"));
  await shot("initial");

  // Up to the maximum: the applet's spinner stops at 15.
  for (let i = 0; i < 20 && !(await disabled("#plus")); i++) await page.click("#plus");
  log("max:", await digits(), "plus disabled:", await disabled("#plus"), await text("#status"));
  await top();
  await shot("max");

  // Down to the minimum: and stops at 2.
  for (let i = 0; i < 20 && !(await disabled("#minus")); i++) await page.click("#minus");
  log("min:", await digits(), "minus disabled:", await disabled("#minus"), await text("#status"));
  await top();
  await shot("min");

  // The highlight, both ways.
  await page.click("#markBtn");
  log("highlight off:", await page.getAttribute("#markBtn", "aria-pressed"));
  await top();
  await shot("plain");
  await page.click("#markBtn");
  log("highlight on:", await page.getAttribute("#markBtn", "aria-pressed"));

  // A middle size, where the table is full.
  for (let i = 0; i < 4; i++) await page.click("#plus");
  log("middle:", await digits(), await text("#status"));
  await top();
  await shot("middle");

  if (!first) return;

  await page.click("#resetBtn");
  log("after reset:", await digits(), "highlight:", await page.getAttribute("#markBtn", "aria-pressed"));
  await top();
  await shot("reset");

  // Keyboard alone: focus the plus button and press Enter.
  await page.focus("#plus");
  await page.keyboard.press("Enter");
  log("keyboard plus:", await digits());
};
