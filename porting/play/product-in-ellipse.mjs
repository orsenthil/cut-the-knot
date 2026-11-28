// Product In Ellipse: move T and the frame, sweep all three guides in both
// directions, and try the keyboard. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs product-in-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}."]`);
  const drag = async (label, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(label).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${label}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 450) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const products = (s) => {
    const m = s.match(/F₁P₁ × F₂P₂ = ([\d.]+) and F₂P₂ × F₂P′ = ([\d.]+)/);
    if (!m) throw new Error(`no products in status: ${s}`);
    return [Number(m[1]), Number(m[2])];
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  const [p1a, p2a] = products(opening);
  if (Math.abs(p1a - p2a) > 0.01) throw new Error("the two products start unequal");

  // Slide T around the oval: both products must stay equal to b² = 3136.
  await drag("Point T on the ellipse", { x: 345, y: 130 });
  const moved = await text("#status");
  log("after dragging T:", moved);
  const [p1b, p2b] = products(moved);
  if (Math.abs(p1b - p2b) > 0.01 || Math.abs(p1b - 3136) > 0.1)
    throw new Error("the product changed when T moved");
  if (!moved.includes("Both equal b²")) throw new Error("no constant reported");
  if (!await page.locator("#status.done").count()) throw new Error("exploration was not recorded");
  await shot("construction");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Every button, in both directions, with its pressed state and spoken result.
  for (const [id, hidden, shown] of [
    ["namesBtn", "Names hidden", "Names F, P, T and O are back"],
    ["hintBtn", "Hint hidden", "Hint shown"],
    ["circleBtn", "Major circle hidden", "Major circle shown"],
  ]) {
    await page.click(`#${id}`);
    const off = await text("#status");
    log(`${id} off:`, off);
    if (!off.includes(hidden) || await page.getAttribute(`#${id}`, "aria-pressed") !== "false")
      throw new Error(`${id} did not turn off`);
    await page.click(`#${id}`);
    const on = await text("#status");
    log(`${id} on:`, on);
    if (!on.includes(shown) || await page.getAttribute(`#${id}`, "aria-pressed") !== "true")
      throw new Error(`${id} did not come back`);
  }

  // Resize the oval by a corner; the centre stays put and the product is b².
  await drag("Ellipse frame, bottom-right corner", { x: 430, y: 400 });
  const resized = await text("#status");
  log("after resizing:", resized);
  const [p1c, p2c] = products(resized);
  if (Math.abs(p1c - p2c) > 0.05) throw new Error("the products differ after resizing");

  // The applet refuses a corner drag within 10 px of the centre.
  await drag("Ellipse frame, bottom-left corner", { x: 252, y: 224 });
  const guard = await text("#status");
  log("near the centre:", guard);
  if (!guard.includes("too close to the centre")) throw new Error("centre guard not reported");

  // Keyboard-only motion of T keeps focus on T and preserves the invariant.
  const tHandle = handle("Point T on the ellipse");
  await tHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point T on the ellipse.")) throw new Error("keyboard focus left T");
  const keyed = await text("#status");
  log("after keyboard moves:", keyed);
  const [p1d, p2d] = products(keyed);
  if (Math.abs(p1d - p2d) > 0.05) throw new Error("the products differ after keyboard moves");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening oval")) throw new Error("Reset did not restore the picture");
  const [p1e, p2e] = products(reset);
  if (Math.abs(p1e - p2e) > 0.01 || Math.abs(p1e - 3136) > 0.1)
    throw new Error("Reset did not restore the opening product");
};
