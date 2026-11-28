// Newton Conics: two configurations of a construction, with screenshots.
// This is an illustration, so there is no win or loss to play through.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs newton-conics
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (prefix) => page.locator(`#board [aria-label^="${prefix}"]`);
  const drag = async (prefix, dx, dy) => {
    const box = await handle(prefix).boundingBox();
    if (!box) throw new Error(`no handle for ${prefix}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 14 });
    await page.mouse.up();
  };
  const setAngle = async (id, value) => {
    await page.fill(id, String(value));
    await page.locator(id).dispatchEvent("input");
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: the applet's default 30°/60° makes a conic through
  // A and B. Move P along the line, then fill the trail for the screenshot.
  await drag("Point P", 46, 0);
  await drag("Point P", -24, 0);
  await page.click("#namesBtn");
  await page.click("#anglesBtn");
  await page.click("#traceBtn");
  log("conic case:", await text("#status"));
  await shot("conic");

  // Second configuration: both turns become half turns, so the line through
  // the vertices corresponds to itself and every crossing stays on PQ.
  await setAngle("#angleA", 180);
  await setAngle("#angleB", 180);
  await drag("Middle of line PQ", 0, -22);
  await page.click("#traceBtn");
  log("half-turn case:", await text("#status"));
  await shot("line");

  if (!first) return; // the dark run only needs the two screenshots

  // Two keyboard-only moves: the focus must stay on the point that moved.
  await handle("Point P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in the order a player would, and change each angle
  // in both directions (below Min and above Max are clamped by the core).
  await page.click("#namesBtn");      // names off
  await page.click("#namesBtn");      // names on
  await page.click("#anglesBtn");     // arcs off
  await page.click("#anglesBtn");     // arcs on
  await setAngle("#angleA", -5);
  await setAngle("#angleB", 400);
  await setAngle("#angleA", 30);
  await setAngle("#angleB", 60);
  await page.click("#traceBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
};
