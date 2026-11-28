// Orthologic Quadri: this is an illustration, not a game, so there is no win
// or loss to play through. Show two quadrilateral configurations with the
// construction marks on, then exercise the keyboard and every control.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs orthologic-quadri
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const ensureChecked = async (id, on) => {
    const box = page.locator(`#${id}`);
    if ((await box.isChecked()) !== on) await box.click();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: a skewed quadrilateral with the two right-angle
  // marks at T and the names visible.
  await drag("A", 28, 22);
  await drag("C", -34, -20);
  await ensureChecked("statement", true);
  log("first shape:", await text("#status"));
  await shot("first");

  // Second configuration: reset, move two other corners, show the altitude
  // right angles and the original sides AD and CD.
  await page.click("#resetBtn");
  await drag("B", -42, 40);
  await drag("D", 48, -26);
  await ensureChecked("statement", false);
  await ensureChecked("hint", true);
  log("second shape:", await text("#status"));
  await shot("second");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: focus must stay on the moved corner.
  await corner("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in a player's order, in both directions.
  await ensureChecked("names", false);
  await ensureChecked("names", true);
  await ensureChecked("hint", false);
  await ensureChecked("hint", true);
  await ensureChecked("statement", true);
  await ensureChecked("statement", false);
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
