// Three Circles through the Incenter: illustration configurations.
// There is no win or loss; the screenshots verify the four overlays, dragging
// corners, keyboard handles, reset, isosceles tangency, and collinearity.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs three-circles-through-incenter
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const at = async (x, y) => {
    const box = await board.boundingBox();
    return { x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height };
  };
  const drag = async (from, to) => {
    const a = await at(...from), b = await at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const cb = page.locator("#" + id);
    if ((await cb.isChecked()) !== on) await cb.click();
  };
  const checked = async () => Promise.all(
    ["statementBox", "premisesBox", "hintBox", "namesBox"]
      .map((id) => page.locator("#" + id).isChecked()));

  log("initial:", await text("#status"));
  await shot("start");

  // Configuration 1: turn on statement, hint and names to show AX = BY and
  // all three circles through the incenter.
  await show("statementBox", true);
  await show("hintBox", true);
  await show("namesBox", true);
  log("statement + hint + names:", await text("#status"));
  await shot("hint-names");

  if (!first) return; // the dark run only needs the screenshots above

  // Configuration 2: all four checkboxes on, corners dragged to a wider triangle.
  const handles = page.locator("#board circle.vertex-handle");
  const getPos = async (idx) => {
    const h = handles.nth(idx);
    return [Number(await h.getAttribute("cx")), Number(await h.getAttribute("cy"))];
  };
  await drag(await getPos(0), [140, 65]);
  await drag(await getPos(1), [120, 225]);
  await drag(await getPos(2), [310, 145]);
  await show("premisesBox", true);
  log("all options on:", await text("#status"));
  log("checkboxes:", (await checked()).join(","));
  await shot("all-options");

  // Keyboard alone: two moves on handle A, which must keep focus afterwards.
  await handles.first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Reset restores the applet's triangle and turns every checkbox off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  log("checkboxes after reset:", (await checked()).join(","));
  await shot("reset");

  // Collinear triangle: status reports the degenerate configuration plainly.
  await drag(await getPos(0), [100, 150]);
  await drag(await getPos(1), [200, 150]);
  await drag(await getPos(2), [300, 150]);
  log("collinear:", await text("#status"));
  await shot("collinear");
};
