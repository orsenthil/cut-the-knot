// Lean Napoleon's triangles: two configurations of the same illustration.
// There is no win or loss, so the scenario shows the proof overlays first,
// then a skewed triangle with only the Napoleon angles switched on.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs one-third-napoleon
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);

  /** Drag a handle to a point given in SVG viewBox units. */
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

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Configuration 1: the proof overlays, as the page's named applet shows them.
  await page.click("#premise");
  await page.click("#statement");
  log("first (names, premise, statement, hint):", await text("#status"));
  await shot("proof");

  // Keyboard alone: two arrow keys on corner B, focus must stay on the board.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  if (!/Corner B/.test(focused || "")) throw new Error("focus left corner B after arrow keys");

  // Configuration 2: stretch one corner, turn off the busy overlays and keep
  // only the three equal angles of the Napoleon triangle.
  await drag("A", { x: 372, y: 205 });
  await page.click("#names");
  await page.click("#premise");
  await page.click("#hint");
  log("second (skewed, angles only):", await text("#status"));
  await shot("skewed");

  if (!first) return; // the dark run only needs the two screenshots

  // Every checkbox in both directions, then Reset in the order a player uses.
  for (const id of ["names", "premise", "statement", "hint"]) {
    await page.click(`#${id}`);
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  const readChecked = () => page.evaluate(() =>
    [...document.querySelectorAll(".controls input")].map((el) => (el.checked ? 1 : 0)).join(""));
  const afterReset = await readChecked();
  log("checkboxes after Reset:", afterReset);
  // Reset restores the triangle but keeps the boxes, as in the sibling ports.
  if (!/165\.06, 165\.06, 165\.06/.test(await text("#status"))) throw new Error("Reset did not restore the triangle");
  if (afterReset !== "0010") throw new Error("Reset changed the player's boxes");
  for (const id of ["names", "premise", "statement", "hint"]) await page.click(`#${id}`);
  log("checkboxes after switching back:", await readChecked());
  if ((await readChecked()) !== "1101") throw new Error("boxes did not switch back");
};
