// Necker: two configurations of the same wireframe, one per reading.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs necker
export default async ({ page, first, log, shot, text }) => {
  // The shared button style fades over 150ms; let it settle before a picture.
  const settle = () => page.waitForTimeout(250);
  await page.click('[data-mode="0"]');
  await settle();
  log("configuration 0:", await text("#status"));
  await shot("mode-0");

  if (first) {
    // The old applet's radio buttons are digits here too: press one with the
    // keyboard, then walk the inspection dot with an arrow key.
    await page.keyboard.press("2");
    log("keyboard shortcut:", await text("#status"));
    await page.locator(".peek-handle").focus();
    await page.keyboard.press("ArrowRight");
    log("after arrow key:", await text("#status"));
    await page.click("#resetBtn");
    log("after reset:", await text("#status"));
  }

  await page.click('[data-mode="2"]');
  await settle();
  log("configuration 2:", await text("#status"));
  await shot("mode-2");
};
