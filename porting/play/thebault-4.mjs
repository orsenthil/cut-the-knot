// Thebault 4: two illustration configurations. There is no win or loss; the
// screenshots show the five overlays, dragging a corner and keyboard handles.
// Run with: NODE_PATH=/home/linuxbrew/.linuxbrew/lib/node_modules node porting/play.mjs thebault-4
export default async ({ page, first, log, shot, text }) => {
  const board = page.locator("#board");
  const box = await board.boundingBox();
  const at = (x, y) => ({ x: box.x + (x / 400) * box.width, y: box.y + (y / 300) * box.height });
  const drag = async (from, to) => {
    const a = at(...from), b = at(...to);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 12 });
    await page.mouse.up();
  };
  const show = async (id, on) => {
    const box = page.locator("#" + id);
    if ((await box.isChecked()) !== on) await box.click();
  };
  const checked = async () => Promise.all(
    ["nameBox", "altitudeBox", "circleBox", "orthoBox", "circumBox"]
      .map((id) => page.locator("#" + id).isChecked()));

  log("initial:", await text("#status"));
  await shot("start");

  // Configuration 1: an obtuse triangle, with the point names and the
  // nine-point circle on. The status says which distance is the sum.
  await drag([160, 30], [70, 45]);
  await show("nameBox", true);
  await show("circleBox", true);
  log("names and circle:", await text("#status"));
  await shot("names-circle");

  if (!first) return; // the dark run only needs the screenshots above

  // Configuration 2: every option on (the largest setting) and the corners
  // pulled out towards the edges of the 400 by 300 board.
  await drag([40, 270], [22, 290]);
  await drag([360, 270], [382, 284]);
  await drag([70, 45], [205, 14]);
  for (const id of ["nameBox", "altitudeBox", "circleBox", "orthoBox", "circumBox"]) await show(id, true);
  log("all options on:", await text("#status"));
  log("checkboxes:", (await checked()).join(","));
  await shot("all-options-max");

  // Keyboard alone: two moves on a handle, which must keep focus afterwards.
  await page.locator("#board circle.vertex-handle").first().focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowDown");
  log("keyboard:", await text("#status"), "| focus =",
    await page.evaluate(() => document.activeElement.getAttribute("aria-label")?.slice(0, 32)));
  await shot("keyboard");

  // Every option in both directions; the status must still describe P.
  for (const id of ["nameBox", "altitudeBox", "circleBox", "orthoBox", "circumBox"]) await show(id, false);
  log("all options off:", await text("#status"));
  for (const id of ["nameBox", "altitudeBox", "circleBox", "orthoBox", "circumBox"]) await show(id, true);
  log("all options on again:", await text("#status"));

  // Reset restores the applet's triangle and turns every checkbox off.
  await page.click("#resetBtn");
  log("reset:", await text("#status"));
  log("checkboxes after reset:", (await checked()).join(","));
  await shot("reset");

  // A flat triangle has no Euler lines: the status says so plainly.
  await drag([160, 30], [160, 270]);
  log("flat triangle:", await text("#status"));
  await shot("flat");
};
