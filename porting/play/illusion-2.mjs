// Illusion 2: every option at both extremes, both boxes both ways, keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs illusion-2
export default async ({ page, first, log, shot, idle, text }) => {
  const setRange = (id, value) => page.evaluate(([sel, v]) => {
    const el = document.querySelector(sel);
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [id, value]);

  await idle("#board .wedge");
  log("start:", await text("#status"));
  await shot("start");

  // Every slider at its smallest, then at its largest.
  await setRange("#distRange", 1);
  await setRange("#angleRange", 15);
  await setRange("#widthRange", 5);
  log("smallest settings:", await text("#status"));
  await shot("smallest");

  await setRange("#distRange", 45);
  await setRange("#angleRange", 87);
  await setRange("#widthRange", 44);
  log("largest settings:", await text("#status"));
  await shot("largest");

  // Both checkboxes on, then off again.
  await page.check("#fgrBox");
  log("White/Black ticked:", await text("#status"));
  await shot("swapped");
  await page.uncheck("#fgrBox");
  await page.check("#dirBox");
  log("Same direction ticked:", await text("#status"));
  await shot("same-direction");
  await page.uncheck("#dirBox");
  log("both boxes off:", await text("#status"));

  if (!first) return; // the dark run only needs the pictures

  // Keyboard only: two arrow presses on the slant slider, focus must stay.
  await page.focus("#angleRange");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.id || "");
  log("focus after two arrow keys:", focused);
  log("after keyboard:", await text("#status"));

  // Keyboard on the Same direction box: Space toggles it.
  await page.focus("#dirBox");
  await page.keyboard.press("Space");
  log("after Space on Same direction:", await text("#status"));
  await page.keyboard.press("Space");

  // Every option back to the start through the button.
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
