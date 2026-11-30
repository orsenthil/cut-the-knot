// Revolving Circles: explore the illusion. Sweep every old scrollbar both
// ways, press every checkbox, drag all three SVG handles, move one with the
// keyboard alone, then reset and finish with the "explored" status.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs revolving-circles
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => name === "C"
    ? page.locator("#board .centre-handle")
    : page.locator(`#board [aria-label^="${name === "I" ? "Inner" : "Outer"} ring handle."]`);

  const drag = async (name, target) => {
    // Clicking the controls below the board scrolls the page, and the sticky
    // header covers a board scrolled to the top. Centre it in the viewport.
    await page.locator("#board").evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }));
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 9 },
    );
    await page.mouse.up();
  };

  const slider = async (id, value) => {
    await page.locator(`#${id}`).evaluate((el, v) => {
      el.value = String(v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, value);
  };
  const pressed = async (id) => (await page.getAttribute(`#${id}`, "aria-pressed")) === "true";

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  await shot("opening");

  // The four applet checkboxes, each pressed on and off; a "shade" box must
  // be disabled while its ring is hidden, just as in the Java panel.
  await page.click("#innerBtn");
  if (await pressed("innerBtn") || !(await page.locator("#innerLightBtn").isDisabled()))
    throw new Error("hiding the inner ring did not disable its shade box");
  log("inner ring off:", await text("#status"));
  await page.click("#outerBtn");
  log("both rings off:", await text("#status"));
  if (!(await text("#status")).includes("Both rings are hidden"))
    throw new Error("the hidden picture was not announced");
  if (first) await shot("both-hidden");
  await page.click("#innerBtn");
  await page.click("#outerBtn");
  for (const id of ["innerLightBtn", "outerLightBtn"]) {
    await page.click(`#${id}`);
    if (!(await pressed(id))) throw new Error(`${id} did not press`);
    log(`${id} on:`, await text("#status"));
    await page.click(`#${id}`);
    if (await pressed(id)) throw new Error(`${id} lost its pressed state`);
  }

  // The extra guide-circle button, on then off.
  await page.click("#guidesBtn");
  if (!(await pressed("guidesBtn"))) throw new Error("the guide button did not press");
  log("guides on:", await text("#status"));
  if (first) await shot("guides");
  await page.click("#guidesBtn");

  // Every slider from its minimum to its maximum and back, with an
  // out-of-range request at each end to check the applet's clamp.
  for (const [id, min, max, home] of [
    ["ni", 20, 45, 30], ["ne", 20, 65, 40], ["shade", 4, 11, 4],
    ["dr", 0, 38, 20], ["df", 30, 75, 40],
  ]) {
    await slider(id, min - 50);
    if ((await page.locator(`#${id}`).inputValue()) !== String(min))
      throw new Error(`${id} did not clamp to its minimum`);
    await slider(id, max + 50);
    if ((await page.locator(`#${id}`).inputValue()) !== String(max))
      throw new Error(`${id} did not clamp to its maximum`);
    log(`${id} swept ${min} to ${max}:`, await text("#status"));
    await slider(id, home);
  }
  await shot("max-settings");

  // Drag every handle: centre dot, inner radius and outer radius.
  await drag("C", { x: 130, y: 170 });
  log("centre dragged:", await text("#status"));
  await drag("I", { x: 210, y: 170 });
  log("inner ring dragged:", await text("#status"));
  await drag("E", { x: 250, y: 170 });
  log("outer ring dragged:", await text("#status"));
  await shot("handles");

  // Two keyboard-only moves; focus must remain on the moved handle after
  // both the move and the redraw.
  await handle("I").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() =>
    document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Inner ring handle.")) throw new Error("keyboard focus left the inner handle");
  log("after keyboard moves:", await text("#status"));

  await drag("C", { x: 175, y: 135 });
  await drag("I", { x: 280, y: 135 });
  await drag("E", { x: 320, y: 135 });
  log("all handles dragged again:", await text("#status"));
  if (first) await shot("rearranged");

  // Reset restores the opening picture but keeps the exploration recorded.
  await page.click("#resetBtn");
  const ending = await text("#status");
  log("after Reset:", ending);
  if (!(await page.locator("#status.done").count())) throw new Error("the illustration was not marked explored");
  if (!ending.includes("seem to turn")) throw new Error("the explored hint was missing");
  await shot("explored");
};
