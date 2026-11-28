// Pythagorean Lune: explore the lunes, then press every control in both
// directions and move C with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pythagorean-lune
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = page.locator('#board [aria-label^="Point C."]');
  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("blue lunes cover") || !opening.includes("triangle covers"))
    throw new Error("the opening picture did not report the two areas");

  // Pointer drag: aim above the centre; the applet's circle constraint pulls
  // C onto the circle along the ray from the centre.
  const svg = await page.locator("#board").boundingBox();
  const dot = await handle.boundingBox();
  if (!svg || !dot) throw new Error("no C handle on the board");
  const target = { x: 250, y: 150 };
  await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
  await page.mouse.down();
  await page.mouse.move(svg.x + (target.x / 500) * svg.width,
    svg.y + (target.y / 400) * svg.height, { steps: 10 });
  await page.mouse.up();
  const dragged = await text("#status");
  log("after dragging C:", dragged);
  if (dragged === opening || !dragged.includes("square units"))
    throw new Error("dragging C did not update the picture");
  const done = await page.evaluate(() => document.getElementById("status").classList.contains("done"));
  if (!done) throw new Error("the illustration never recorded an exploration");
  await shot("explore");

  // Two keyboard-only moves, with Shift on one of them; focus must stay on C.
  await handle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point C.")) throw new Error("keyboard focus left C");
  log("after keyboard moves:", await text("#status"));

  // The equal-lunes button, then both states of the shading option.
  await page.click("#isoBtn");
  const equal = await text("#status");
  log("after Make lunes equal:", equal);
  if (!equal.includes("lunes are equal")) throw new Error("the isosceles case did not report equal lunes");
  await shot("equal");
  if (!first) return; // the dark run has taken its screenshot of this view

  await page.click("#shadeBox");
  const unshaded = await text("#status");
  log("after turning shading off:", unshaded);
  if (!unshaded.includes("Shading off")) throw new Error("the shading box did not turn off");
  const filled = await page.evaluate(() =>
    [...document.querySelectorAll("#board .lune-fill-leg")].filter((n) => n.style.display !== "none").length);
  if (filled !== 0) throw new Error("the fills were still shown with shading off");
  await page.click("#shadeBox");
  log("after turning shading back on:", await text("#status"));
  if (await page.isChecked("#shadeBox") !== true) throw new Error("the shading box did not turn back on");

  // Reset restores the opening picture, then press the other button once more.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening picture")) throw new Error("Reset did not restore the picture");
  await page.click("#isoBtn");
  await page.click("#resetBtn");
  log("after pressing both buttons again:", await text("#status"));
};
