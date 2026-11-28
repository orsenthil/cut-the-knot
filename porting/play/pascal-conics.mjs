// Pascal Conics: explore the construction, press every control, sweep the
// toggle both ways and try keyboard dragging. Run with:
//   NODE_PATH=$(npm root -g) node porting/play.mjs pascal-conics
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
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  // A fresh illustration must not yet be marked as explored.
  if (await page.locator("#status.done").count() !== 0)
    throw new Error("fresh picture already marked done");

  // Drag the free point X; P stays fixed, Q slides on CD, R on BC, and F
  // lands back on the ellipse.
  await drag("Free point X", { x: 430, y: 170 });
  const moved = await text("#status");
  log("after dragging X:", moved);
  if (!moved.includes("P stays at") || !moved.includes("on the ellipse"))
    throw new Error("status does not describe the construction after dragging X");
  if (await page.locator("#status.done").count() !== 1)
    throw new Error("exploring the picture did not set .done");
  if (first) log("first run: the picture is now marked explored");

  // Move a point on the conic; the applet snaps it back to the ellipse.
  await drag("Point A on the ellipse", { x: 110, y: 285 });
  log("after dragging A:", await text("#status"));

  // Resize the ellipse by a frame corner, then press the centre guard.
  await drag("Ellipse frame, V1", { x: 450, y: 420 });
  log("after resizing the frame:", await text("#status"));
  await drag("Ellipse frame, V1", { x: 250, y: 220 });
  log("after a centre-guard drag:", await text("#status"));

  // Show names on, then off again.
  await page.click("#namesBtn");
  let labels = await page.locator("#board .point-label:visible").count();
  log("names shown:", labels, "pressed:", await page.getAttribute("#namesBtn", "aria-pressed"));
  if (labels < 9 || await page.getAttribute("#namesBtn", "aria-pressed") !== "true")
    throw new Error("Show names did not reveal the labels");
  await shot("named");
  await page.click("#namesBtn");
  labels = await page.locator("#board .point-label:visible").count();
  log("names hidden:", labels, "pressed:", await page.getAttribute("#namesBtn", "aria-pressed"));
  if (labels !== 0 || await page.getAttribute("#namesBtn", "aria-pressed") !== "false")
    throw new Error("Show names did not hide the labels again");

  // Two keyboard moves on X must leave focus on the same handle.
  const xHandle = handle("Free point X");
  await xHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Free point X.")) throw new Error("keyboard focus left X");
  const keyboardStatus = await text("#status");
  log("after keyboard moves:", keyboardStatus);
  if (!keyboardStatus.includes("F is")) throw new Error("keyboard moves did not rebuild F");

  // Reset restores the opening picture but keeps the chosen label view.
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!reset.includes("Back to the opening ellipse")) throw new Error("Reset did not restore the picture");
  await shot("reset");
};
