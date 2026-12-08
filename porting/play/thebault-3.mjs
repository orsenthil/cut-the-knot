// Thebault 3: toggle every checkbox, drag the cevian and a corner, move with
// the keyboard, reach the degenerate figure, then reset. This is a demo, so
// there is no win or loss; the "done" path is the flat triangle.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs thebault-3
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));
  await shot("start");

  // Every option, both ways. All three on is the largest option setting.
  await page.check("#circlesBox");
  await page.check("#lineBox");
  await page.check("#namesBox");
  log("all options on:", await text("#status"));
  await shot("all-options");

  await page.uncheck("#circlesBox");
  await page.uncheck("#lineBox");
  await page.uncheck("#namesBox");
  log("all options off:", await text("#status"));
  await page.check("#circlesBox");
  await page.check("#lineBox");
  await page.check("#namesBox");

  // M slides only along the bottom side, and the centres follow it.
  await drag("M", -70, 90);
  log("M moved along the base:", await text("#status"));
  await shot("m-moved");

  // Two keyboard-only moves; focus must stay on the handle after each render.
  await handle("A").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));
  await shot("keyboard");

  // Drag A onto the base line at board coordinate y=240. The screen target is
  // mapped back through the SVG's own transform, so there is no pixel guessing.
  await page.click("#resetBtn");
  const target = await page.evaluate(() => {
    const svg = document.getElementById("board");
    const p = svg.createSVGPoint();
    p.x = 133; p.y = 240;
    const q = p.matrixTransform(svg.getScreenCTM());
    return { x: q.x, y: q.y };
  });
  const box = await handle("A").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 14 });
  await page.mouse.up();
  log("flat triangle:", await text("#status"));
  await shot("flat");

  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
