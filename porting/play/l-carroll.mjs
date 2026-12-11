// Lewis Carroll's bilateral diagram: write counters in boxes and on lines,
// read the square, refuse illegal counters, drag and use the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs l-carroll
export default async ({ page, first, log, shot, text }) => {
  const drag = async (from, to) => {
    const a = await page.locator(from).boundingBox();
    const b = await page.locator(to).boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 10 });
    await page.mouse.up();
  };

  // The counter choice both ways: grey, then red again.
  await page.click("#grayChip");
  await page.click("#redChip");

  // Write a red counter in box x y, then one on the top line, and read it back.
  await page.click("#region-0");
  await page.click("#region-5");
  log("after two reds:", await text("#status"));
  await page.click("#interpretBtn");
  log("interpret:", await text("#says"));

  // A grey counter in an occupied box is refused.
  await page.click("#grayChip");
  await page.click("#region-0");
  log("occupied:", await text("#status"));

  // Drag the red counter onto the bottom-right box.
  await drag(".chip-red", "#region-2");
  log("dragged red:", await text("#status"));

  // Drag the grey counter onto the left line: grey may not sit on a line.
  await drag(".chip-grey", "#region-4");
  log("grey on a line:", await text("#status"));

  // Keyboard: focus a line and press Enter while grey is selected - refused.
  await page.locator("#region-7").focus();
  await page.keyboard.press("Enter");
  log("keyboard line:", await text("#status"));
  await shot("written");

  // Reset clears the square and switches Interpret off.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"), "| interpret disabled:", await page.locator("#interpretBtn").isDisabled());

  // The red counter itself: arrow keys to the square, Enter to write it.
  await page.locator(".chip-red").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  log("keyboard drop:", await text("#status"));
  await page.click("#interpretBtn");
  log("interpret after keyboard:", await text("#says"));
  await shot("keyboard");

  if (!first) return;
};
