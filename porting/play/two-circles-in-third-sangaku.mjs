// Two Circles In Third Sangaku: slide X along the chord (the ratio must not
// move), move the chord, use the keyboard, the check button and every toggle,
// then push X outside the circle.
// Run with: NODE_PATH=/home/senthil/.local/share/mise/installs/node/26.13.0/lib/node_modules node porting/play.mjs two-circles-in-third-sangaku
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`).first();
  const drag = async (label, dx, dy) => {
    const node = handle(label);
    const box = await node.boundingBox();
    if (!box) throw new Error(`no handle for ${label}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Slide X right along the chord: a and b change, a/b must not.
  await drag("Point X where the two small circles touch the chord", 90, 0);
  log("X slid right:", await text("#status"));
  await shot("x-slid-right");

  // Slide X back left past the centre.
  await drag("Point X where the two small circles touch the chord", -80, 0);
  log("X slid left:", await text("#status"));
  await shot("x-slid-left");

  if (!first) return; // the dark run only needs the two screenshots above

  await handle("Point X where the two small circles touch the chord").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  await page.click("#checkBtn");
  log("after Check the ratio:", await text("#status"));
  await shot("checked");

  await page.click("#namesBtn");
  log("names shown:", await text("#namesBtn"));
  await page.click("#hintBtn");
  await shot("names-and-hint");
  await page.click("#hintBtn");
  log("hint hidden:", await text("#hintBtn"));
  await page.click("#namesBtn");
  log("names hidden:", await text("#namesBtn"));

  // Move the chord down by dragging E; the ratio follows d.
  await drag("End E of the chord", 0, 40);
  log("chord moved down:", await text("#status"));
  await shot("chord-moved");

  // Push X outside the big circle: nothing should be drawn.
  await drag("Point X where the two small circles touch the chord", 260, 0);
  log("X outside:", await text("#status"));
  await shot("x-outside");

  await page.click("#newBtn");
  log("after Reset:", await text("#status"));
};
