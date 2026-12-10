// Watt's linkage: trace the middle point's path, then pull the rods apart in
// "Set points" mode. Nothing can be won, so the two shots are configurations.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs watt
export default async ({ page, first, log, shot, idle, text }) => {
  const boardPoint = (x, y) => page.evaluate(([px, py]) => {
    const m = document.getElementById("board").getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const handleAt = (prefix) => page.evaluate((prefix) => {
    const h = [...document.querySelectorAll("circle[tabindex]")]
      .find((n) => (n.getAttribute("aria-label") || "").startsWith(prefix));
    if (!h) return null;
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, prefix);
  const top = () => page.evaluate(() => window.scrollTo(0, 0));
  const drag = async (prefix, to) => {
    await top();
    const handle = await page.evaluate((prefix) => {
      const h = [...document.querySelectorAll("circle[tabindex]")]
        .find((n) => (n.getAttribute("aria-label") || "").startsWith(prefix));
      const r = h.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, prefix);
    if (!handle) throw new Error("handle is not visible: " + prefix);
    await page.mouse.move(handle.x, handle.y);
    await page.mouse.down();
    const target = await boardPoint(to.x, to.y);
    await page.mouse.move(target.x, target.y, { steps: 12 });
    await page.mouse.up();
    await idle();
  };

  log("on opening:", await text("#status"));

  // Trace C while hinge D swings round its circle.
  await page.click("#trace");
  const s0 = await handleAt("hinge D.");
  for (const t of [0.35, 0.7, 1.05, 1.4, 1.75]) {
    const d0 = await handleAt("hinge D.");
    await drag("hinge D.", { x: d0.x + 60 * Math.cos(t), y: d0.y + 60 * Math.sin(t) });
  }
  log("after tracing:", await text("#status"));
  await top();
  await shot("traced");
  if (!first) return; // the dark run only needs the screenshot above

  // Keyboard alone must move a handle without taking focus away from it.
  await page.locator('[aria-label^="hinge B."]').focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("after two arrow keys, focus is on:", focused);
  if (!focused.startsWith("hinge B.")) throw new Error("keyboard focus left hinge B");

  // Every box both ways, and both buttons.
  await page.click("#trace");
  await page.click("#trace");
  await page.click("#showNames");
  await page.click("#showNames");
  await page.click("#clearBtn");
  log("after clear trace:", await text("#status"));
  await page.click("#resetBtn");
  log("after reset:", await text("#status"));

  // Set points: rods may change length; trace is switched off and locked.
  await page.click("#setPoints");
  const b0 = await handleAt("hinge B.");
  await drag("hinge B.", { x: b0.x - 40, y: b0.y - 30 });
  const a0 = await handleAt("pivot A.");
  await drag("pivot A.", { x: a0.x - 25, y: a0.y + 15 });
  log("set points:", await text("#status"));
  await top();
  await shot("set-points");

  await page.click("#setPoints");
  await page.click("#resetBtn");
  log("final reset:", await text("#status"));
};
