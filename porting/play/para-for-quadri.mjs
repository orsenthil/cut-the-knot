// ParaForQuadri (Siamese Triangles): turn every display option on and off and
// move a point with the mouse and the keyboard. This is an illustration, so
// there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs para-for-quadri
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name},"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };
  const visible = (selector) => page.evaluate(
    (sel) => [...document.querySelectorAll(sel)].filter((n) => n.style.display !== "none").length, selector);

  const boxes = [
    "#opt-orthocenters", "#opt-circumcenters", "#opt-centroids",
    "#opt-altitudes", "#opt-perp-bisectors", "#opt-medians",
    "#opt-parallels-h", "#opt-parallels-o", "#opt-parallels-g", "#opt-names",
  ];

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // Move a point with the mouse: the whole picture follows.
  await drag("A", 26, -16);
  log("after dragging A:", await text("#status"));

  // Every option on, and the radio the other way.
  for (const id of boxes) await page.click(id);
  await page.click("#opt-three");
  log("everything on:", await text("#status"),
    "| visible parallels:", await visible("#board .parallel-h"),
    await visible("#board .parallel-o"), await visible("#board .parallel-g"));
  await shot("everything");

  if (!first) return; // the dark run only needs the screenshot above

  // Two keyboard-only moves: focus must stay on the moved point.
  await handle("Q1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Every option off again, and the radio back.
  for (const id of boxes) await page.click(id);
  await page.click("#opt-two");
  log("everything off:", await text("#status"),
    "| visible parallels:", await visible("#board .parallel-h"));

  // A degenerate position: put Q2 on A, so two of the lines coincide.
  const aBox = await handle("A").boundingBox();
  const q2Box = await handle("Q2").boundingBox();
  await page.mouse.move(q2Box.x + q2Box.width / 2, q2Box.y + q2Box.height / 2);
  await page.mouse.down();
  await page.mouse.move(aBox.x + aBox.width / 2, aBox.y + aBox.height / 2, { steps: 10 });
  await page.mouse.up();
  log("with Q2 on A:", await text("#status"));

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
