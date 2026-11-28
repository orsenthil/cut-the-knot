// Moebius: reproduce the two pictures on the applet's page, then try the
// keyboard and the rotation controls.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs moebius
export default async ({ page, first, log, shot, idle, text }) => {
  const set = async (selector, value) => {
    await page.locator(selector).fill(String(value));
    await page.locator(selector).press("Tab");
    await idle();
  };

  // First configuration: one half turn, M = 3, middle layer removed.
  await set("#mInput", 3);
  await page.click("#middleBtn");
  await idle();
  log("one half turn, M = 3, middle layer removed:", await text("#status"));
  await shot("one-half-middle-removed");

  if (!first) return; // the dark run only needs the screenshot above

  // Second configuration: two half turns, M = 3, middle layer removed.
  await page.click("#newBtn");
  await set("#halfInput", 2);
  await set("#mInput", 3);
  await page.click("#middleBtn");
  await idle();
  log("two half turns, M = 3, middle layer removed:", await text("#status"));
  await shot("two-halves-middle-removed");

  // Solid with generators and transparent colour, as in the applet's options.
  await page.click("#solidRadio");
  await page.click("#generatorsBox");
  await page.click("#transparentBox");
  log("solid options:", await text("#status"));

  // The Turn handle can be moved with the keyboard alone and keeps focus.
  await page.focus("#board .geom-handle");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  log("after two arrow keys:", await text("#status"),
    "| focus:", await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("aria-label")));

  // Spin starts the rotation; a left click on the picture stops it again.
  await page.click("#spinBtn");
  await idle();
  log("spin pressed:", await page.locator("#spinBtn").textContent());
  await page.locator("#board").click({ position: { x: 170, y: 200 } });
  await idle();
  log("after clicking the board:", await page.locator("#spinBtn").textContent());

  // Right-click a patch, then bring it back with the keyboard-accessible picker.
  await page.locator('#board .face[data-face="2"]').click({ button: "right" });
  await idle();
  log("after hiding a patch:", await text("#status"));
  await page.click("#togglePatchBtn");
  log("after toggling the chosen patch:", await text("#status"));
  await shot("explored");

  // Every option at its largest value: the board must still fit the phone.
  await page.click("#newBtn");
  await set("#halfInput", 10);
  await set("#nInput", 200);
  await set("#mInput", 10);
  await set("#lengthInput", 3);
  await page.click("#solidRadio");
  await page.click("#generatorsBox");
  await page.click("#transparentBox");
  await idle();
  log("all options at maximum:", await text("#status"));
  await shot("maximum-options");
};
