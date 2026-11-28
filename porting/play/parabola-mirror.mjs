// Parabola Mirror: explore the illustration, then restore the opening picture.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs parabola-mirror
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = () => page.locator('#board .geom-handle[aria-label^="Point P"]');
  const drag = async (x) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle().boundingBox();
    if (!dot || !svg) throw new Error("no point handle on the board");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(svg.x + (x / 450) * svg.width,
      svg.y + (150 / 420) * svg.height + (60 / 420) * svg.height, { steps: 8 });
    await page.mouse.up();
  };
  const setValue = async (value) => {
    await page.$eval("#slider", (el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).includes("right of the axis")) throw new Error("no opening ray reported");

  // Move P to the right: the incident and reflected rays follow it.
  await drag(400);
  const right = await text("#status");
  log("after dragging P right:", right);
  if (!right.includes("slider 175") || !right.includes("parallel to the axis"))
    throw new Error("dragging P did not move the rays");
  await shot("parabola-mirror");
  if (!first) return; // the dark run has taken its screenshot of this view

  // Show both guides and the tangent, and check each switch in both directions.
  await page.click("#axesBtn");
  log("axes on:", await text("#status"));
  if ((await page.getAttribute("#axesBtn", "aria-pressed")) !== "true" ||
      !(await text("#status")).includes("Axes shown")) throw new Error("axes did not switch on");
  await page.click("#tangentBtn");
  log("tangent on:", await text("#status"));
  if ((await page.getAttribute("#tangentBtn", "aria-pressed")) !== "true" ||
      !(await text("#status")).includes("Tangent shown")) throw new Error("tangent did not switch on");
  const arcCount = await page.locator("#board .angle-arc").count();
  log("angle arcs on the board:", arcCount);
  if (arcCount !== 12) throw new Error("the four arcs in three directions are missing");

  // Drag P to the other side of the axis.
  await drag(100);
  log("after dragging P left:", await text("#status"));
  if (!(await text("#status")).includes("left of the axis")) throw new Error("P did not cross the axis");

  // Keyboard-only movement must leave focus on P after the redraw.
  await handle().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P")) throw new Error("keyboard focus left the point");
  log("after keyboard moves:", await text("#status"));

  // The old scrollbar's extremes: P goes off the old canvas, the picture stays.
  await setValue(-250);
  log("minimum slider:", await text("#status"));
  if ((await text("#tValue")) !== "-250") throw new Error("slider minimum not applied");
  await setValue(0);
  log("at the vertex:", await text("#status"));
  if (!(await text("#status")).includes("flat there")) throw new Error("the flat tangent was not reported");
  await setValue(260);
  log("maximum slider:", await text("#status"));
  if ((await text("#tValue")) !== "260") throw new Error("slider maximum not applied");
  await shot("max");

  // Switch both guides off and back on, then reset to the applet's opening.
  await page.click("#axesBtn");
  if ((await page.getAttribute("#axesBtn", "aria-pressed")) !== "false") throw new Error("axes did not switch off");
  await page.click("#tangentBtn");
  if ((await page.getAttribute("#tangentBtn", "aria-pressed")) !== "false") throw new Error("tangent did not switch off");
  await page.click("#axesBtn");
  await page.click("#tangentBtn");
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  if (!(await text("#status")).includes("opening picture") || (await text("#tValue")) !== "120")
    throw new Error("Reset did not restore the picture");
};
