// Lucky Sieve: every control, both ends of the dimension range, and keyboard steps.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs lucky-sieve
export default async ({ page, log, shot, text }) => {
  log("initial:", await text("#status"));
  await shot("start");

  // Keyboard only: focus the step button and press Enter twice.
  await page.locator("#stepBtn").focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  log("after two keyboard steps:", await text("#status"));

  // The smallest table the applet allows.
  await page.fill("#sizeInput", "2");
  await page.press("#sizeInput", "Enter");
  log("min size:", await text("#status"));
  await page.click("#stepBtn");
  await page.click("#stepBtn");
  log("min done:", await text("#status"), "| step disabled:", await page.locator("#stepBtn").isDisabled());
  await shot("min-done");

  // A value above the maximum clamps to 30, then finish the whole sieve.
  await page.fill("#sizeInput", "99");
  await page.press("#sizeInput", "Enter");
  log("clamped to:", await page.inputValue("#sizeInput"));
  await page.click("#finishBtn");
  log(
    "max done:",
    await text("#status"),
    "| ringed:",
    await page.locator(".cell.lucky").count(),
    "| crossed:",
    await page.locator(".cell.crossed").count(),
    "| step disabled:",
    await page.locator("#stepBtn").isDisabled(),
  );
  await shot("max-done");

  // Reset, one step, then finish; and a value below the minimum clamps to 2.
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));
  await page.click("#stepBtn");
  await page.click("#finishBtn");
  log("after finish:", await text("#status"));
  await page.fill("#sizeInput", "1");
  await page.press("#sizeInput", "Enter");
  log("clamped to:", await page.inputValue("#sizeInput"), "|", await text("#status"));
  await shot("reset");
};
