// Pascal's mystic hexagon: drag points, reveal the Pascal line, extend the
// sides, then shuffle and reset the hexagon while sweeping both checkboxes.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pascal-hexagon
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const expect = (value, phrase) => {
    if (!value.includes(phrase)) throw new Error(`status did not say "${phrase}": ${value}`);
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);

  // Move two points; each drag keeps them on the fixed circle.
  await drag("A", { x: 285, y: 175 });
  await drag("D", { x: 205, y: 280 });
  const explored = await text("#status");
  log("after two drags:", explored);
  expect(explored, "J, K and L lie on one straight line");
  await shot("hexagon");
  if (!first) return; // the dark run has taken the same screenshot

  // Keyboard-only movement: focus must survive the redraw after each arrow key.
  await handle("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point B.")) throw new Error("keyboard focus left the point");

  // Press every control, both directions, with every option at its largest.
  await page.check("#addonsCb");
  const lineOn = await text("#status");
  log("line of colinearity on:", lineOn);
  expect(lineOn, "line of colinearity");
  await page.check("#extendCb");
  const longOn = await text("#status");
  log("extend lines on:", longOn);
  expect(longOn, "six sides now run right across the board");
  await shot("all-controls");

  await page.click("#permuteBtn");
  const shuffled = await text("#status");
  log("after Permute:", shuffled);
  expect(shuffled, "shuffled hexagon order");

  await page.uncheck("#addonsCb");
  log("line hidden again:", await text("#status"));
  await page.uncheck("#extendCb");
  const shortAgain = await text("#status");
  log("short sides again:", shortAgain);
  expect(shortAgain, "back to short segments");
  await page.check("#addonsCb");
  await page.check("#extendCb");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  expect(reset, "Back to the order A-B-C-D-E-F");
  const pressed = await page.isChecked("#addonsCb") && await page.isChecked("#extendCb");
  if (!pressed) throw new Error("Reset should not switch off the player's options");
  await shot("after-reset");
};
