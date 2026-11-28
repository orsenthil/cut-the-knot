// Mirror Sphere: two configurations — the opening path that keeps bouncing,
// then an eye high enough that the traced reflection returns to the body.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs mirror-sphere
export default async ({ page, first, log, shot, idle, text }) => {
  const eye = page.locator('#board [aria-label^="Eye"]');
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const setNumber = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  log("opening path:", await text("#status"));
  await shot("opening");

  // Configuration 1: raise the eye to 95% of the sphere's height. At this
  // height the red path reaches the body after two reflections.
  await setRange("height", 95);
  log("eye raised:", await text("#status"));
  log("height readout:", await text("#heightOut"));
  await shot("returning");

  // Keyboard alone: two arrow presses on the eye must keep focus on it.
  await eye.focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  if (!first) return; // dark run only needs the two screenshots above

  // Every button, and every option in both directions.
  await page.click("#newBtn");
  log("New spot:", await text("#status"));
  await shot("new-spot");
  await page.click("#resetBtn"); // back to a deterministic figure for the options
  log("after first Reset:", await text("#status"));

  await setNumber("maxIt", 1);
  log("one reflection:", await text("#status"));
  await setNumber("maxIt", 1000);
  log("1000 reflections:", await text("#status"));
  await setNumber("maxIt", 500);

  await page.uncheck("#normalsBox");
  log("radii hidden:", await page.locator("#board .normal:visible").count(), "visible");
  await page.check("#normalsBox");
  log("radii shown:", await page.locator("#board .normal:visible").count(), "visible");

  await setRange("height", -25);
  log("eye at canvas bottom:", await text("#status"));
  await setRange("height", 125);
  log("eye at canvas top:", await text("#status"));
  await shot("extremes");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
