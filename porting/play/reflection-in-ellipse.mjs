// Reflection In Ellipse: sweep all five Show boxes in both directions, drag
// every handle, move a handle twice with the keyboard without losing focus,
// then press Reset and leave the picture marked explored.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs reflection-in-ellipse
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="${name === "T" ? "Point T." : `Corner ${name}.`}"]`);

  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 500) * svg.width,
      svg.y + (target.y / 428) * svg.height,
      { steps: 12 },
    );
    await page.mouse.up();
  };

  const pressed = async (id) => await page.getAttribute(`#${id}`, "aria-pressed");
  const done = async () => await page.evaluate(() =>
    document.getElementById("status").classList.contains("done"));

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (await done()) throw new Error("a fresh picture must not be done yet");

  // Every checkbox the applet offers, in both directions.
  const buttons = ["namesBtn", "anglesBtn", "levelsBtn", "reflectionsBtn", "circleBtn"];
  for (const id of buttons) {
    const before = await pressed(id);
    await page.click(`#${id}`);
    const after = await pressed(id);
    if (before === after) throw new Error(`${id} did not change`);
    log(`${id}: ${before} -> ${after}`, await text("#status"));
  }
  await shot("all-boxes-changed");

  // Drag all five handles over the board, avoiding the exact centre lines.
  for (const [name, target] of [
    ["V0", { x: 100, y: 310 }],
    ["V1", { x: 410, y: 300 }],
    ["V2", { x: 420, y: 90 }],
    ["V3", { x: 90, y: 80 }],
    ["T", { x: 300, y: 100 }],
  ]) {
    await drag(name, target);
    log(`dragged ${name}:`, await text("#status"));
  }
  if (!(await done())) throw new Error("dragging did not mark the exploration done");
  await shot("dragged");

  // Keyboard-only moves must keep focus on the same handle.
  await handle("V1").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner V1.")) throw new Error("keyboard focus left corner V1");
  log("after keyboard moves:", await text("#status"));

  // Put every box back the other way and leave the theorem visible.
  for (const id of buttons) {
    await page.click(`#${id}`);
    log(`${id} back:`, await text("#status"));
  }
  for (const id of ["anglesBtn", "levelsBtn"]) {
    if ((await pressed(id)) !== "false") throw new Error(`${id} did not sweep off`);
  }
  for (const id of ["namesBtn", "reflectionsBtn", "circleBtn"]) {
    if ((await pressed(id)) !== "true") throw new Error(`${id} did not sweep back on`);
  }
  await shot("swept-back");

  // Reset restores the opening picture but keeps the choices.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("opening picture")) throw new Error("reset did not report the opening picture");
  if (!(await done())) throw new Error("reset lost the explored mark");
  const restored = await page.evaluate(() => {
    const v = ReflectionInEllipseCore.corners(ReflectionInEllipseCore.start({}));
    return { A: v.V1.x - v.V0.x, y: v.V0.y };
  });
  if (restored.A !== 250 || restored.y !== 267) throw new Error("reset did not restore the rectangle");
  await shot("reset");

  if (first) log("light run complete; dark run repeats the same scenario for screenshots");
};
