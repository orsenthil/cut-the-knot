// Miquel's Point of a 4-line Via Spiral Similarity is a demonstration: four
// draggable points, three choices of picture and a Show Names box. Nothing is
// won or lost; exploring marks it done. The scenario drags, shows the largest
// settings, moves with the keyboard (focus kept), presses Reset, tries every
// choice both ways and builds the awkward pictures with the arrow keys.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs spiral-sim
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const handle = (n) => page.locator(`#board .geom-handle[aria-label^="Point ${n}."]`);
  const done = () => page.evaluate(() => document.getElementById("status").className);
  const pick = (v) => page.check(`input[name="which"][value="${v}"]`);
  const shoot = async (name) => {
    await page.evaluate(() => window.scrollTo(0, 0));
    await shot(name);
  };
  const at = async (x, y) => {
    const b = await page.locator("#board").boundingBox();
    return [b.x + (x / 600) * b.width, b.y + (y / 450) * b.height];
  };
  const drag = async (n, x, y) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const h = await handle(n).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(...(await at(x, y)), { steps: 10 });
    await page.mouse.up();
  };
  /* A general picture, whatever place Reset or the first load gave D. */
  const general = async () => {
    await drag("A", 130, 150);
    await drag("B", 250, 330);
    await drag("C", 420, 120);
    await drag("D", 470, 250);
  };

  await idle("#board .geom-handle");
  log("opening:", await status(), "| class:", await done());
  await shoot("opening");

  await general();
  log("after dragging:", await status());
  if (!(await done()).includes("done")) throw new Error("exploring did not mark the demo done");
  await shoot("dragged");

  await pick("both");
  await page.check("#namesCheck");
  log("both pictures, names on:", await status());
  await shoot("both");

  if (!first) return;

  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focus = await page.evaluate(() => document.activeElement.getAttribute("aria-label"));
  log("focus after the keys:", focus);
  if (!focus.startsWith("Point A.")) throw new Error("focus left the handle");
  log("after the keyboard:", await status());

  await pick("acbd");
  log("AC x BD:", await status());
  await shoot("acbd");
  await pick("abcd");
  log("AB x CD:", await status());
  await page.uncheck("#namesCheck");
  log("names off:", await page.isChecked("#namesCheck"));
  await page.check("#namesCheck");

  // Parallel AB and CD, then a translation: set exact positions by dragging.
  await pick("both");
  await drag("A", 120, 120);
  await drag("B", 300, 120);
  await drag("C", 150, 320);
  await drag("D", 480, 320);
  log("AB parallel to CD:", await status());
  await shoot("parallel");
  await drag("D", 330, 320);
  log("a translation:", await status());
  await shoot("translation");
  await drag("D", 330, 330);
  log("nearly a translation:", await status());
  await shoot("nearly");
  await drag("B", 120, 120);
  log("A and B together:", await status());
  await shoot("short");
  // P on top of A: AB level, CD upright through A. B is moved away first,
  // since it is lying on top of A.
  await drag("B", 450, 200);
  await drag("C", 300, 100);
  await drag("A", 300, 200);
  await drag("D", 300, 50);
  await pick("abcd");
  log("P on A:", await status());
  if (!/P sits on A/.test(await status())) throw new Error("P did not land on A");
  await shoot("p-on-a");
  await drag("C", 300, 200);
  log("A and C together:", await status());
  await shoot("a-on-c");
  // All four on one line.
  await drag("C", 40, 200);
  await drag("D", 560, 200);
  log("all on one line:", await status());
  if (!/on one line/.test(await status())) throw new Error("the points are not on one line");
  await shoot("line");

  await page.click("#newBtn");
  log("after Reset:", await status(), "| class:", await done(),
    "| names:", await page.isChecked("#namesCheck"));
  await shoot("reset");
};
