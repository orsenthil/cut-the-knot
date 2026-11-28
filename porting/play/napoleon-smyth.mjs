// Napoleon Smyth: two configurations of the same illustration.
// It has no win or loss, so the scenario shows the proof at the scrollbar's
// maximum 30 degrees (P, Q, R, S and the dashed CC'' visible), then a
// different triangle halfway through the turn.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon-smyth
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);

  /** Drag a corner to a point given in SVG viewBox units. */
  async function drag(name, at) {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const to = await page.evaluate((p) => {
      const svg = document.getElementById("board");
      const q = svg.createSVGPoint();
      q.x = p.x; q.y = p.y;
      const s = q.matrixTransform(svg.getScreenCTM());
      return { x: s.x, y: s.y };
    }, at);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
  }

  const setRange = (id, value) => page.locator(`#${id}`).evaluate((el, v) => {
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Configuration 1: the scrollbar's maximum, with a non-equilateral ABC.
  // At 30 degrees P, Q, R, S and the dashed C-C'' line should all appear.
  await setRange("turn", 30);
  await drag("C", { x: 455, y: 300 });
  log("first (30 degrees):", await text("#status"));
  await shot("napoleon-30");

  // Keyboard alone: two arrow moves; focus must stay on the moved corner.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  if (!/Corner B/.test(focused || "")) throw new Error("focus left corner B after arrow keys");

  // Configuration 2: reset, turn halfway (no P/Q/R/S), drag another corner.
  await page.click("#resetBtn");
  await setRange("turn", 15);
  await drag("A", { x: 340, y: 100 });
  log("second (15 degrees):", await text("#status"));
  await shot("napoleon-15");

  if (!first) return; // the dark run only needs the two screenshots

  // Every control, in both directions, in the order a player would use them.
  for (const value of [0, 30, 15, 30]) await setRange("turn", value);
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await setRange("turn", 30);
  await drag("A", { x: 300, y: 100 });
  log("after the second pass at 30 degrees:", await text("#status"));
};
