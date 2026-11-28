// Poles and Polars: explore the construction, then sweep every control both ways.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs poles-polars
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => {
    const stem = name === "O" ? "Centre O." : name === "R" ? "Radius point R." : `Point ${name}.`;
    return page.locator(`#board [aria-label^="${stem}"]`);
  };
  const client = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const drag = async (name, target) => {
    const at = await handle(name).evaluate((el) => ({
      x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")),
    }));
    if (!Number.isFinite(at.x)) throw new Error(`no handle for ${name}`);
    const from = await client(at.x, at.y);
    const to = await client(target.x, target.y);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    await idle();
  };
  const checked = (id) => page.evaluate((sel) => document.getElementById(sel).checked, id);
  const statusClass = () => page.getAttribute("#status", "class");

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!/tangents at A, B, C and D meet at A′/.test(opening) ||
      !/meet at P/.test(opening)) throw new Error("the opening picture did not describe the construction");

  // An illustration cannot be won: the first change marks it explored.
  await drag("A", { x: 300, y: 78 });
  const explored = await text("#status");
  log("after dragging A:", explored, "| status class:", await statusClass());
  if (!(await statusClass()).includes("done")) throw new Error("exploring did not mark the play done");
  await shot("explore");

  // Drag the circle itself, then resize it: the four dots stay on the circle.
  await drag("O", { x: 250, y: 190 });
  await drag("R", { x: 210, y: 190 });
  const resized = await text("#status");
  log("after moving O and R:", resized);
  if (!/tangents at A, B, C and D/.test(resized)) throw new Error("moving O or R broke the picture");
  await drag("C", { x: 150, y: 240 });
  await drag("D", { x: 390, y: 110 });
  log("after dragging C and D:", await text("#status"));

  // Keyboard-only movement must leave focus on the same handle after redraw.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point A.")) throw new Error("keyboard focus left the board");
  await shot("keyboard");

  // Every checkbox, off and then on again, in the order a player presses them.
  const options = ["showNames", "showInscribed", "extendLines", "magicAxis"];
  for (const id of options) {
    if (!(await checked(id))) throw new Error(`${id} did not start on`);
    await page.click(`#${id}`);
    if (await checked(id)) throw new Error(`${id} did not switch off`);
  }
  const none = await text("#status");
  log("all details hidden:", none);
  if (!/tangents at A, B, C and D/.test(none)) throw new Error("hiding the details lost the construction");
  for (const id of options) {
    await page.click(`#${id}`);
    if (!(await checked(id))) throw new Error(`${id} did not switch back on`);
  }
  const all = await text("#status");
  log("all details shown:", all);
  if (!/L and N/.test(all) || !/polar axis/.test(all)) throw new Error("the axis and L, N did not come back");
  if (!first) return; // the dark run has taken its screenshot above

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!/Back to the starting quadrilateral/.test(reset)) throw new Error("Reset did not restore the picture");
  for (const id of options) {
    if (!(await checked(id))) throw new Error(`${id} lost its setting after Reset`);
  }

  // The most crowded view: every line and every label, with two dots dragged
  // a long way round the circle. The status says what the construction did.
  await drag("B", { x: 245, y: 320 });
  await drag("D", { x: 410, y: 120 });
  const crowded = await text("#status");
  log("all options at their largest:", crowded);
  if (!/A′C′ and B′D′ meet at P/.test(crowded)) throw new Error("the crowded picture lost P");
  await shot("all-options");
};
