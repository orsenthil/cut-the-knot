// Nine Point Bradley: two configurations of the Fermat/centroid configuration.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs nine-point-bradley
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  const focusLabel = () => page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // First configuration: move two corners, then show the premises and the
  // final circle. The status must name the four patterns, not just a tint.
  await drag("B", -36, 22);
  await drag("C", 22, -14);
  await page.click("#showPremise");
  await page.click("#showStatement");
  log("with premises and statement:", await text("#status"));
  await shot("premises-statement");

  // Keyboard alone: two arrow presses must leave focus on the moved corner.
  await corner("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("focus after two arrow keys:", await focusLabel());
  log("status after keyboard:", await text("#status"));

  // Every checkbox, both directions, and Reset.
  await page.click("#showNames");
  await page.click("#showNames");
  await page.click("#showPremise");
  await page.click("#showPremise");
  await page.click("#showStatement");
  await page.click("#showStatement");
  await page.click("#newBtn");
  log("after reset:", await text("#status"));

  if (!first) return; // the dark run already has both screenshots

  // Second configuration: pull A in between the two left corners, making an
  // angle past 120 degrees. The applet's fixed turn now puts F outside, and
  // the status says so while the same four claims still hold.
  await drag("A", -214, -6);
  await page.click("#showStatement");
  log("second configuration:", await text("#status"));
  await shot("wide-angle");
  await corner("B").focus();
  log("focus at end:", await focusLabel());
};
