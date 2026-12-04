// Secant Angle: A outside, on, inside; tangents; switches; keyboard.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs secant-angle
export default async ({ page, first, log, shot, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}"]`);
  const drag = async (name, target) => {
    await page.locator("#board").scrollIntoViewIfNeeded();
    const box = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + (target.x / 400) * box.width, box.y + (target.y / 320) * box.height, { steps: 12 });
    await page.mouse.up();
  };
  // A fixed opening, so that the screenshots can be compared.
  await page.addInitScript(() => { Math.random = () => 0.5; });
  await page.reload();
  log("opening:", await text("#status"));
  await shot("outside");

  await drag("A", { x: 215, y: 190 });
  log("A dragged inside:", await text("#status"));
  await shot("inside");

  await page.click("#diameterBtn");
  log("touch with C across:", await text("#status"));
  await shot("diameter");

  await page.click("#onBtn");
  log("A on circle:", await text("#status"));
  await shot("on");
  if (!first) return;

  await page.click("#tangentBtn");
  log("make AB touch from on:", await text("#status"));
  await drag("A", { x: 12, y: 308 });
  log("A in the corner:", await text("#status"));
  await drag("B", { x: 40, y: 80 });
  log("B dragged:", await text("#status"));
  await drag("C", { x: 330, y: 290 });
  log("C dragged:", await text("#status"));
  await shot("corner");
  await drag("A", { x: 295, y: 160 });
  log("A snaps to the circle:", await text("#status"));
  await drag("A", { x: 200, y: 160 });
  log("A at centre:", await text("#status"));

  for (const name of ["A", "B", "C"]) {
    await handle(name).focus();
    const before = await handle(name).getAttribute("cx") + "," + await handle(name).getAttribute("cy");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowDown");
    const after = await handle(name).getAttribute("cx") + "," + await handle(name).getAttribute("cy");
    const focus = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
    log(`keys on ${name}: ${before} -> ${after}; focus ${focus.slice(0, 8)}`);
    if (!focus.startsWith(`Point ${name}`)) throw new Error("keyboard focus left " + name);
  }
  await handle("A").focus();
  for (let i = 0; i < 20; i++) await page.keyboard.press("Shift+ArrowRight");
  log("A walked right with the keys:", await text("#status"));

  for (const id of ["#namesBox", "#arcsBox", "#anglesBox"]) await page.click(id);
  await shot("plain");
  for (const id of ["#namesBox", "#arcsBox", "#anglesBox"]) await page.click(id);
  for (const id of ["#tangentBtn", "#tangentBtn", "#diameterBtn", "#onBtn", "#onBtn", "#newBtn"]) await page.click(id);
  log("after every button:", await text("#status"));
  await shot("new");
  const live = await page.evaluate(() => localStorage.getItem("coolmaths-profile-v1") || "");
  log("stored record length:", String(live.length));
};
