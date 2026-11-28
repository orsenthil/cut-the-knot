// Para Carpets 1: drag M and the corners, turn both checkboxes on at phone
// width, then press every control in both directions and use the keyboard.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs para-carpets-1
export default async ({ page, first, log, shot, idle, text }) => {
  // The core names the handles Am/Bm/Cm/Dm; the applet (and the screen
  // reader) calls the corners A/B/C/D.
  const labelOf = { Am: "A", Bm: "B", Cm: "C", Dm: "D", M: "M" };
  const handle = (name) => page.locator(`#board [aria-label^="Point ${labelOf[name]}."]`);
  // A vertical SVG line has an empty bounding box, so Playwright's isVisible
  // says false even when it is drawn. Geom's show() toggles style.display.
  const shown = (sel) => page.locator(sel).first().evaluate((el) => el.style.display !== "none");
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Half the parallelogram")) throw new Error("the opening picture has no area report");
  if (!(await page.locator("#board .tri-red").first().isVisible())) throw new Error("the red triangles are not drawn");

  // Move M inside: the two sums are still half the parallelogram.
  await drag("M", { x: 205, y: 150 });
  const moved = await text("#status");
  log("after moving M:", moved);
  if (!moved.includes("Half the parallelogram")) throw new Error("the half-area report disappeared");
  if (!(await page.locator("#status.done").count())) throw new Error("exploration did not mark the play done");

  // Both options at their largest setting, with a slanted parallelogram:
  // this is the screenshot the gate cannot see on first load.
  await page.click("#namesBox");
  await page.click("#hintBox");
  await drag("Cm", { x: 330, y: 50 });
  await drag("Dm", { x: 170, y: 50 });
  await drag("M", { x: 220, y: 140 });
  log("with names and hint:", await text("#status"));
  if (!(await shown("#board .hint-line"))) throw new Error("the hint lines did not appear");
  if (!(await page.locator('#board text').first().isVisible())) throw new Error("point names did not appear");
  await shot("names-hint");
  if (!first) return; // the dark run has taken the same screenshot

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await handle("M").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point M.")) throw new Error("keyboard focus left M");
  log("after keyboard moves:", await text("#status"));

  // Press every control in both directions, in the order a player would.
  await page.click("#hintBox"); // hint off
  log("hint off:", await text("#status"));
  if (await shown("#board .hint-line")) throw new Error("the hint did not switch off");
  await page.click("#namesBox"); // names off
  log("names off:", await text("#status"));
  if (await page.locator('#board text').first().isVisible()) throw new Error("the names did not switch off");
  await page.click("#namesBox"); // names on again
  await page.click("#hintBox"); // hint on again
  log("both on again:", await text("#status"));

  // Reset keeps the two checkbox choices but restores the opening handles.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Half the parallelogram")) throw new Error("Reset did not restore the picture");
  if (!(await page.locator("#namesBox").isChecked()) || !(await page.locator("#hintBox").isChecked())) {
    throw new Error("Reset switched off a checkbox the status still asks for");
  }
  await page.click("#resetBtn");
  log("second Reset:", await text("#status"));
};
