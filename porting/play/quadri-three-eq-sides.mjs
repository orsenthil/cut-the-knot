// QuadriThreeEqSides: two configurations of the illustration. There is no win
// or loss in the applet, so the scenario visits the 60-degree moment and then a
// dead end where the equal-side construction cannot be completed.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs quadri-three-eq-sides
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const client = (p) => page.evaluate((pt) => {
    const svg = document.getElementById("board");
    const q = new DOMPoint(pt.x, pt.y).matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y };
  }, p);
  const dragTo = async (name, target) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for ${name}`);
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const to = await client(target);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 16 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // The algebraic 60-degree configuration: E = (200,125), AE = BE = 80,
  // CE = 55, DE = 25. Moving A or B fixes the opposite corner as in FixCD;
  // place D next so C is brought back inside the drawing, then settle C.
  await dragTo("A", { x: 120, y: 125 });
  await dragTo("B", { x: 240, y: 55.718 });
  await dragTo("D", { x: 187.5, y: 146.65 });
  await dragTo("C", { x: 255, y: 125 });
  await page.click("#names");
  await page.click("#premise");
  log("at the 60-degree moment:", await text("#status"));
  await shot("finished");

  // Reset, then pull C right next to B: the two construction circles no
  // longer meet, so the applet keeps the old D and stops drawing.
  await page.click("#resetBtn");
  await dragTo("D", { x: 105, y: 95 });
  await dragTo("C", { x: 252, y: 208.333 });
  log("dead end:", await text("#status"));
  await shot("dead-end");

  if (!first) return; // the dark run only needs the two screenshots above

  // Two keyboard-only moves: the focus must stay on C after each redraw.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in both directions, in the order a player would.
  await page.click("#names");
  await page.click("#names");
  await page.click("#premise");
  await page.click("#premise");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
