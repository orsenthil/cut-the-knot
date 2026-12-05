// Hinged Squares is a demonstration: nothing is won or lost. The scenario drags
// each handle, moves with the keyboard alone, tries the degenerate pictures
// (P on C, A on O, all three together), pulls far past the edge of the board,
// and presses Reset, the only button. There are no options.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs sq-from-sq
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const statusClass = async () => (await page.locator("#status").getAttribute("class")) || "";
  const handle = (name) => page.locator(`#board .geom-handle[aria-label^="Point ${name}."]`);
  const at = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const q = new DOMPoint(px, py).matrixTransform(svg.getScreenCTM());
    return [q.x, q.y];
  }, [x, y]);
  const where = async (name) => [
    Number(await handle(name).getAttribute("cx")), Number(await handle(name).getAttribute("cy"))];
  const drag = async (name, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    await page.mouse.move(...(await at(...(await where(name)))));
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 10 });
    await page.mouse.up();
  };
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };

  await idle("#board .geom-handle");
  log("opening:", await status());
  await shoot("opening");

  await drag("A", 60, 150);
  log("after dragging A:", await status(), "| class:", await statusClass());
  if (!(await statusClass()).includes("done")) throw new Error("exploring did not mark it done");
  await shoot("explored");

  // Pull far past a corner of the board: the dot stops while all corners fit.
  await drag("P", 430, 300);
  log("P pulled to the far corner, stopped at", (await where("P")).join(","), "|", await status());
  await shoot("limit");
  if (!first) return;

  await drag("A", -55, 305);
  log("A pulled down left, stopped at", (await where("A")).join(","));
  await shoot("both-out");

  await page.click("#newBtn");
  log("after Reset:", await status(), "| class:", await statusClass());

  // The keyboard alone; focus must stay on the handle after the redraw.
  await handle("O").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement.getAttribute("aria-label") || "");
  log("O after the keys:", (await where("O")).join(","), "| focus:", focused);
  if (!focused.startsWith("Point O.")) throw new Error("focus left the handle");
  await shoot("keyboard");

  // Degenerate pictures. At the start C = (120, 25).
  await page.click("#newBtn");
  await drag("P", 120, 25);
  log("P on C:", (await where("P")).join(","), "|", await status());
  await shoot("p-on-c");

  await page.click("#newBtn");
  await drag("A", 200, 125);
  log("A on O:", await status());
  await shoot("a-on-o");

  // O is now hidden under A, so P is brought there too (A lies on top of O).
  await drag("P", 200, 125);
  log("all together:", await status());
  await shoot("all-together");

  await page.click("#newBtn");
  log("after Reset:", await status());

  // Hold an arrow against the edge: the dot stops and the status stays sound.
  await handle("A").focus();
  for (let i = 0; i < 40; i++) await page.keyboard.press("Shift+ArrowLeft");
  log("A held left, stopped at", (await where("A")).join(","), "|", await status());
  await shoot("edge");
};
