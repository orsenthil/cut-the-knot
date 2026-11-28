// Napoleon's tessellation: two configurations of the same illustration.
// There is no win or loss, so the scenario shows the centre-dot lattice with
// one colour picked out, then a skewed triangle with the green links on.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs napoleon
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
  log("start readout:", await text("#readout"));

  // Configuration 1: pick two colours as the page suggests, and show their
  // hexagonal lattice plus the green centre links.
  await page.click("#tri2");
  await page.click("#lat1");
  await page.click("#nap");
  log("first (two colours, one black lattice, green links):", await text("#status"));
  log("first readout:", await text("#readout"));
  await shot("lattice");

  // Keyboard alone: two arrow keys on corner B, focus must stay on the board.
  await corner("B").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() =>
    document.activeElement && document.activeElement.getAttribute("aria-label"));
  log("focus after two arrow keys:", focused);
  if (!/Corner B/.test(focused || "")) throw new Error("focus left corner B after arrow keys");

  // Configuration 2: stretch one corner far away, switch colour and lattice.
  await drag("A", { x: 265, y: 245 });
  await page.click("#tri2");
  await page.click("#tri0");
  await page.click("#lat1");
  await page.click("#lat2");
  log("second (skewed triangle, other colour):", await text("#status"));
  log("second readout:", await text("#readout"));
  await shot("skewed");

  if (!first) return; // the dark run only needs the two screenshots

  // Every control in both directions, in the order a player would use them.
  for (const id of ["tri0", "tri1", "tri2", "lat0", "lat1", "lat2", "nap"]) {
    await page.click(`#${id}`);
    await page.click(`#${id}`);
  }
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  const readChecked = () => page.evaluate(() =>
    [...document.querySelectorAll(".controls input")].map((el) => (el.checked ? 1 : 0)).join(""));
  const afterReset = await readChecked();
  log("checkboxes after Reset:", afterReset);
  // Reset restores the triangle but keeps the boxes, as the applet's own
  // controls have no global reset; the centre sides must be back to 55.85.
  if (!/55\.85/.test(await text("#status"))) throw new Error("Reset did not restore the triangle");
  if (afterReset !== "0110011") throw new Error("Reset changed the player's boxes");
  for (const id of ["tri0", "lat1", "lat2", "nap"]) await page.click(`#${id}`);
  log("checkboxes after switching back:", await readChecked());
  if ((await readChecked()) !== "1110100") throw new Error("boxes did not switch back");
};
