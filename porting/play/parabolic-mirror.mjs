// Parabolic Mirror: the focus view, the old applet's off-focus dot, then every
// control at both ends of its range.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs parabolic-mirror
export default async ({ page, first, log, shot, idle, text }) => {
  const source = () => page.locator('#board [aria-label^="Light source."]');
  const hit = () => page.locator('#board [aria-label^="Point on the mirror."]');
  const drag = async (locator, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await locator.boundingBox();
    if (!dot || !svg) throw new Error("no handle found");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const setRays = async (n) => {
    await page.locator("#raysRange").evaluate((el, value) => {
      el.value = String(value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, n);
  };
  const visibleRays = () => page.locator("#board .ray-in").evaluateAll((nodes) =>
    nodes.filter((n) => n.style.display !== "none").length);

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("at the focus")) throw new Error("the source did not start at the focus");
  await shot("focus");

  // Move the source off the axis focus: the green ray tilts.
  await drag(source(), { x: 200, y: 110 });
  const moved = await text("#status");
  log("source dragged above the focus:", moved);
  if (!moved.includes("off straight up")) throw new Error("moving the source did not change the ray");

  // Restore the old Java applet's red dot: the mirror property visibly fails.
  await page.click("#originalBtn");
  const old = await text("#status");
  log("original spot:", old);
  if (!old.includes("old applet's red dot") || !old.includes("not parallel"))
    throw new Error("the old red dot was not shown");
  if (!(await page.getAttribute("#originalBtn", "aria-pressed") === null))
    throw new Error("unexpected pressed state on a plain button");
  await shot("original-spot");

  // Every control at its largest setting: 60 rays and the point near the rim.
  await setRays(60);
  await drag(hit(), { x: 380, y: 60 });
  const busy = await text("#status");
  log("60 rays, point near the rim:", busy, "visible incident rays:", await visibleRays());
  if (!busy.includes("60 ray settings")) throw new Error("the slider did not reach 60");
  if ((await visibleRays()) !== 118) throw new Error("60 rays did not draw 59 pairs");
  await shot("max-rays");
  if (!first) return; // the dark run only needs the screenshot of the full view

  // Keyboard-only movement must leave focus on the moved point after redraw.
  await hit().focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point on the mirror.")) throw new Error("keyboard focus left the point");
  await page.keyboard.press("Shift+ArrowRight");
  log("after a Shift+ArrowRight:", await text("#status"));

  // Every control in the other direction too, back to the focus.
  await setRays(0);
  log("0 rays:", await text("#status"), "visible incident rays:", await visibleRays());
  if ((await visibleRays()) !== 0) throw new Error("0 rays still drew something");
  await setRays(1);
  log("1 ray:", await text("#status"), "visible incident rays:", await visibleRays());
  if ((await visibleRays()) !== 0) throw new Error("1 ray should draw only the central one");
  await page.click("#focusBtn");
  const back = await text("#status");
  log("back at the focus:", back);
  if (!back.includes("straight up")) throw new Error("the focus button did not restore parallel rays");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Fresh picture") || !(await text("#rayCount")).includes("5"))
    throw new Error("reset did not restore the opening picture");
};
