// Three Circles And Ceva: show two configurations of the illustration and press
// every control, in both directions, plus the keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-circles-and-ceva
export default async ({ page, first, log, shot, idle, text }) => {
  const centre = async (label) => {
    const box = await page.locator(`#board [aria-label^="${label}"]`).boundingBox();
    if (!box) throw new Error(`no handle labelled ${label}`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const drag = async (label, dx, dy) => {
    const { x, y } = await centre(label);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // First configuration: move a centre and a radius point, then show the tangents.
  await drag("Centre of circle A", -30, 20);
  await drag("A point on circle C", -10, 0);
  await page.click("#tangentsBtn");
  log("tangents shown:", await text("#status"));
  await shot("tangents");

  // Keyboard: the focused dot keeps the focus after two arrow keys.
  const edge = page.locator('#board [aria-label^="A point on circle B"]');
  await edge.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every control both ways, in the order a player would press them.
  await page.click("#meetingBtn");
  await page.click("#meetingBtn");
  await page.click("#tangentsBtn");
  await page.click("#tangentsBtn");
  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
  await page.keyboard.press("r");
  await page.keyboard.press("t");
  await page.keyboard.press("m");
  log("after keyboard r t m:", await text("#status"));
  await shot("keyboard");

  if (!first) return; // the dark run only needs the screenshots

  // The overlap branch: drag A onto B, then put it back.
  await drag("Centre of circle A", 120, 30);
  log("with overlapping circles:", await text("#status"));
  await page.click("#newBtn");
  log("after a second Reset:", await text("#status"));
};
