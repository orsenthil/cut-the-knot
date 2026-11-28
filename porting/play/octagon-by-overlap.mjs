// Octagon By Overlap: two configurations of the same parallelogram, one with
// the overlap regions painted and one with the applet's four grids. This is a
// demo, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs octagon-by-overlap
export default async ({ page, first, log, shot, idle, text }) => {
  const corner = (name) => page.locator(`#board [aria-label^="Corner ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await corner(name).boundingBox();
    if (!box) throw new Error(`no handle for corner ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  const frame = async (name) => {
    // Screenshots should show the drawing, not the controls a click scrolled to.
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      if (window.getSelection) window.getSelection().removeAllRanges();
    });
    await shot(name);
  };
  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: every shape and triangle overlay on, with the
  // corners moved so the four regions have visibly different sizes.
  await page.click("#allBtn");
  await drag("A", -42, 34);
  await drag("D", 52, -28);
  log("overlapping regions shown:", await text("#status"));
  await frame("overlaps");

  // Second configuration: reset, then paint the four grids and move the
  // other two corners. The octagon and its one-sixth area stay put.
  await page.click("#clearBtn");
  await page.click("#resetBtn");
  for (const key of ["names", "grid0", "grid1", "grid2", "grid3"]) await page.click(`#${key}`);
  await drag("C", -38, 40);
  await drag("B", 28, -26);
  log("four grids shown:", await text("#status"));
  await frame("grids");

  if (!first) return; // the dark run only needs the two screenshots above

  // Two keyboard-only moves: focus must stay on the moved corner.
  await corner("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every button in a player's order, in both directions.
  await page.click("#allBtn");
  await page.click("#clearBtn");
  await page.click("#allBtn");
  await page.click("#resetBtn");
  log("after Show all / Clear / Reset:", await text("#status"));
  const keys = ["names", "fill0", "fill1", "fill2", "fill3",
    "grid0", "grid1", "grid2", "grid3",
    "tri0", "tri1", "tri2", "tri3", "tri4", "tri5", "tri6", "tri7"];
  for (const key of keys) {
    await page.click(`#${key}`);
    await page.click(`#${key}`);
  }
  log("after every checkbox twice:", await text("#status"));
  await page.click("#clearBtn");
  log("after Clear overlays:", await text("#status"));
};
