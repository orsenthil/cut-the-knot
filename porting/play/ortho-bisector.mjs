// OrthoBisector: two configurations of the right triangle, with the hint and
// the statement revealed, then a quarter turn. Run with:
// NODE_PATH=$(npm root -g) node porting/play.mjs ortho-bisector
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, dx, dy) => {
    const box = await handle(name).boundingBox();
    if (!box) throw new Error(`no handle for point ${name}`);
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 10 });
    await page.mouse.up();
  };
  /* Reset keeps the display toggles, so ask for a state, do not just click. */
  const setPressed = async (id, want) => {
    const now = await page.getAttribute(`#${id}`, "aria-pressed");
    if ((now === "true") !== want) await page.click(`#${id}`);
  };

  await idle("#board .geom-handle");
  log("start:", await text("#status"));

  // First configuration: short legs, D and E close to C, with the hint on.
  await drag("A", 0, 14);
  await drag("D", 0, 18);
  await setPressed("hintBtn", true);
  log("short legs and short CD/CE, hint on:", await text("#status"));
  await shot("short-legs");

  // Second configuration: taller triangle, D and E far from C, proof shown.
  await page.click("#newBtn");
  await drag("A", 0, -22);
  await drag("D", 0, -20);
  await setPressed("statementBtn", true);
  await setPressed("hintBtn", true);
  log("long legs and long CD/CE, both marks:", await text("#status"));
  await shot("long-legs");

  await page.click("#animateBtn");
  await idle(() => (document.getElementById("status")?.textContent || "").includes("takes triangle"));
  log("after the quarter turn:", await text("#status"));
  await shot("turned");

  if (!first) return; // the dark run only needs the screenshots above

  // Keyboard movement keeps focus on the same handle while the picture follows.
  await handle("D").focus();
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  log("status after keyboard:", await text("#status"));

  // Press every control in both directions, then reset.
  await page.click("#namesBtn");
  await page.click("#namesBtn");
  await page.click("#hintBtn");
  await page.click("#hintBtn");
  await page.click("#statementBtn");
  await page.click("#statementBtn");
  log("toggle states:", await page.evaluate(() =>
    [...document.querySelectorAll(".controls button[aria-pressed]")]
      .map((b) => `${b.id}=${b.getAttribute("aria-pressed")}`).join(" ")));
  log("all toggles back on:", await text("#status"));
  await page.click("#animateBtn");
  await idle(() => (document.getElementById("status")?.textContent || "").includes("takes triangle"));
  log("second turn:", await text("#status"));
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
};
