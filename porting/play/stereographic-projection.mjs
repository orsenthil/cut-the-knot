// Stereographic Projection: a drawing, not a game. Moves every slider to its
// largest value and back, turns the sphere solid, drags and zooms the view,
// presses every button, and turns the picture with the keyboard alone.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs stereographic-projection
export default async ({ page, first, log, shot, idle, text }) => {
  const set = async (id, v) => { await page.locator("#" + id).fill(String(v)); await idle(); };
  const readings = () => page.evaluate(() => ["dist", "radius", "h"].map((n) => document.getElementById(n + "Out").textContent).join(" / "));
  const focus = () => page.evaluate(() => document.activeElement && document.activeElement.id);

  await shot("start");
  log("opening:", await text("#status"));

  // The largest values, then a look at the phone-width layout.
  await set("dist", 90);
  await set("radius", 190);
  await set("h", 190);
  log("largest:", await readings(), "|", await text("#status"));
  await shot("largest");
  if (!first) return;

  // Below the smallest and above the largest the sliders stop at their ends.
  await set("dist", 0);
  await set("radius", 0);
  await set("h", -100);
  log("smallest:", await readings(), "|", await text("#status"));
  await page.locator("#solidBox").check();
  await shot("smallest-solid");

  // The circle of radius 2 about O, with the ball resting: the equator.
  await set("h", 0);
  await set("radius", 100);
  log("radius 2 about O:", await text("#status"));
  await shot("equator");

  // Mouse: turn, slide with shift, zoom with the buttons and the wheel.
  const box = await page.locator("#view").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy - 40, { steps: 8 });
  await page.mouse.up();
  await page.keyboard.down("Shift");
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 40, cy + 20, { steps: 6 });
  await page.mouse.up();
  await page.keyboard.up("Shift");
  await page.click("#zoomIn");
  await page.click("#zoomIn");
  await page.mouse.wheel(0, 200);
  await shot("turned");
  await page.click("#viewBtn");
  await page.click("#zoomOut");

  // Keyboard alone: arrows turn the picture, plus and minus zoom; focus stays on it.
  await page.evaluate(() => document.getElementById("view").focus());
  for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("+");
  await page.keyboard.press("-");
  await page.keyboard.press("Shift+ArrowRight");
  log("focus after arrow keys:", await focus());
  await page.keyboard.press("Home");

  // Every slider moved once marks the demo as explored.
  log("explored:", await page.evaluate(() => document.getElementById("status").className));

  await page.click("#resetBtn");
  log("after Reset:", await readings(), "| solid:", await page.isChecked("#solidBox"), "|", await text("#status"));
};
