// Mixtilinear Like: two configurations of the sangaku, then the keyboard, the
// check button and every toggle. There is no win or loss: checking the identity
// marks the illustration as explored.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs mixtilinear-like
export default async ({ page, first, log, shot, idle, text }) => {
  const prefixes = {
    O: "O, the centre", P: "P, the top",
    Q: "Q, where the upper", R: "R, where the lower",
  };
  const handle = (name) => page.locator(`#board [aria-label^="${prefixes[name]}"]`).first();
  const drag = async (name, dx, dy) => {
    const node = handle(name);
    const box = await node.boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Configuration 1: slide both chord feet down the diameter, Q further than R.
  await drag("Q", 0, 26);
  await drag("R", 0, 10);
  log("configuration 1:", await text("#status"));
  await shot("configuration-1");

  // Configuration 2: start over, raise the top P and move R towards O.
  await page.click("#newBtn");
  await drag("P", 0, -22);
  await drag("R", 0, -12);
  log("configuration 2:", await text("#status"));
  await shot("configuration-2");

  if (!first) return; // the dark run only needs the two screenshots above

  await handle("Q").focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  await page.click("#checkBtn");
  log("after Check the identity:", await text("#status"));
  await shot("checked");

  await page.click("#namesBtn");
  log("names hidden:", await text("#namesBtn"));
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  log("hint hidden:", await text("#hintBtn"));
  await page.click("#hintBtn");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};
