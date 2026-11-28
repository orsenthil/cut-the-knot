// Pivot: explore the three-circle picture, press both controls in both
// directions, check keyboard focus and visit a degenerate side point.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pivot
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => {
    const prefix = ["A", "B", "C"].includes(name) ? "Corner " : "Side point ";
    return page.locator(`#board [aria-label^="${prefix}${name}."]`);
  };
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 250) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("all meet at one more point")) throw new Error("no opening theorem status");

  // A fresh triangle and a side point slid along its own side.
  await drag("C", { x: 330, y: 215 });
  await drag("B", { x: 305, y: 45 });
  await drag("E", { x: 265, y: 130 });
  const moved = await text("#status");
  log("after three drags:", moved);
  if (!moved.includes("all meet at one more point")) throw new Error("the circles stopped meeting");
  await shot("pivot");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Show and hide the common point with the mark toggle.
  await page.click("#markBtn");
  const marked = await text("#status");
  log("marked:", marked);
  if (!marked.includes("Marked the point") ||
      (await page.getAttribute("#markBtn", "aria-pressed")) !== "true")
    throw new Error("the mark toggle did not mark the point");

  // Two keyboard-only moves; focus must stay on the handle after redraw.
  await handle("D").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Side point D.")) throw new Error("keyboard focus left the side point");
  log("after keyboard moves:", await text("#status"));

  // Press every control in the other direction, then check that Reset keeps
  // the toggle's state, as the applet's own state survives a Reset.
  await page.click("#markBtn");
  log("hidden:", await text("#status"));
  if ((await page.getAttribute("#markBtn", "aria-pressed")) !== "false")
    throw new Error("the mark toggle did not unmark");
  await page.click("#newBtn");
  const fresh = await text("#status");
  log("new picture:", fresh);
  if (!fresh.includes("fresh triangle")) throw new Error("Reset did not start a fresh picture");
  await page.click("#markBtn");
  await page.click("#newBtn");
  const stillMarked = await page.getAttribute("#markBtn", "aria-pressed");
  log("mark state after Reset:", stillMarked);
  if (stillMarked !== "true") throw new Error("Reset lost the mark state");

  // Drag a side point past its endpoint: it sticks at the corner and one
  // circle is no longer defined; then bring it back and the theorem returns.
  await drag("F", { x: 390, y: 240 });
  const degenerate = await text("#status");
  log("side point at a corner:", degenerate);
  if (!degenerate.includes("reached a corner")) throw new Error("degenerate case not reported");
  await shot("degenerate");
  await drag("F", { x: 200, y: 62.5 });
  const restored = await text("#status");
  log("side point restored:", restored);
  if (!restored.includes("meet again")) throw new Error("the circles did not come back");
};
