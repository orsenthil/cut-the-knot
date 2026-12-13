// Shimmer Illusion: an illustration, so there is nothing to win. The scenario
// sets every option to its largest value and then its smallest, takes the
// outlines on and off, presses Reset, and drives one slider with the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs simmer
export default async ({ page, first, log, shot, text }) => {
  const setRange = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, String(value));
  };
  const max = (id) => page.locator(`#${id}`).getAttribute("max");
  const min = (id) => page.locator(`#${id}`).getAttribute("min");
  const value = (id) => page.locator(`#${id}`).inputValue();
  const ids = ["nLines", "lineWidth", "dist", "nToSkip"];

  log("initial status:", await text("#status"));
  await shot("initial");

  // Every slider to its largest value.
  for (const id of ids) await setRange(id, await max(id));
  log("at maximum:", await text("#status"));
  await shot("max");

  // The densest drawing: everything large except Shrink, which is 1.
  await setRange("nToSkip", 1);
  log("densest:", await text("#status"));
  await shot("densest");

  // Every slider to its smallest value.
  for (const id of ids) await setRange(id, await min(id));
  log("at minimum:", await text("#status"));
  await shot("min");

  // Back to the applet's starting values for the outlines.
  await page.click("#reset");
  await page.check("#squares");
  log("outlines on, Outline enabled:", !(await page.locator("#sqWidth").isDisabled()));
  await setRange("sqWidth", 7);
  log("outlines at maximum:", await text("#status"));
  await shot("outlines-max");
  await setRange("sqWidth", 0);
  log("outlines at minimum:", await text("#status"));
  await shot("outlines-min");
  await page.uncheck("#squares");
  log("outlines off, Outline disabled:", await page.locator("#sqWidth").isDisabled());

  if (!first) return; // the dark run only needs the screenshots

  // Keyboard only: two arrows and Home on one slider, and the focus must stay
  // on it.
  await page.locator("#dist").focus();
  const before = await value("dist");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const after = await value("dist");
  await page.keyboard.press("Home");
  const home = await value("dist");
  const focused = await page.evaluate(() => (document.activeElement && document.activeElement.id) || "");
  log(`keyboard on Spacing: ${before} -> ${after} -> Home ${home}; focus on ${focused}`);
  if (Number(after) !== Number(before) + 2 || home !== "0" || focused !== "dist") {
    throw new Error("keyboard did not move the Spacing slider, or focus left it");
  }

  // Reset brings every control back to the applet's starting values.
  await page.click("#reset");
  const back = {};
  for (const id of [...ids, "sqWidth"]) back[id] = await value(id);
  log("after Reset:", JSON.stringify(back), "|", await text("#status"));
  if (back.nLines !== "12" || back.lineWidth !== "5" || back.dist !== "10" || back.nToSkip !== "2") {
    throw new Error(`Reset did not restore the defaults: ${JSON.stringify(back)}`);
  }
  await shot("reset");

  // The picture is really drawn, not an empty <svg>.
  const drawn = await page.locator("#board path").count();
  log("paths in the picture after Reset:", drawn);
  if (drawn < 3) throw new Error("the board drew almost nothing");
};
