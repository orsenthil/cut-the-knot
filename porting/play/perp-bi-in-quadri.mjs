// Perp Bi In Quadri: explore the two circle construction, press every control
// in both directions, and finish with the four corners back at the start.
// There is no win or loss, so the first change sets the "done" record state.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs perp-bi-in-quadri
export default async ({ page, first, log, shot, idle, text }) => {
  const status = () => text("#status");
  const pressed = (id) => page.locator(`#${id}`).getAttribute("aria-pressed");
  const handle = (name) => page.locator(`#board circle[aria-label^="Corner ${name}."]`);
  const drag = async (name, target) => {
    await idle(`#board circle[aria-label^="Corner ${name}."]`);
    const box = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!box || !dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + (target.x / 560) * box.width,
      box.y + (target.y / 500) * box.height, { steps: 10 });
    await page.mouse.up();
  };

  log("on load:", await status());

  // The dark run only needs the fully dressed, largest-value picture.
  if (!first) {
    await page.click("#internalBtn");
    await page.click("#namesBtn");
    await page.click("#anglesBtn");
    await page.click("#incircleBtn");
    await drag("C", { x: 520, y: 70 });
    log("explored picture:", await status());
    await shot("explored");
    return;
  }

  // Keyboard-only movement, then check that focus stayed on the moved point.
  const a = handle("A");
  await a.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("keyboard focus after three arrow moves:", focused.slice(0, 44));
  if (!focused.startsWith("Corner A.")) throw new Error("keyboard focus left corner A");
  const moved = await status();
  log("after keyboard moves:", moved);
  if (!moved.includes("External bisectors:")) throw new Error("the external view did not speak");

  // The Internal/External pair is a radio group, as in the applet: pressing
  // the selected one keeps it selected; pressing the other switches over.
  await page.click("#internalBtn");
  log("internalBtn:", await status());
  if ((await pressed("internalBtn")) !== "true") throw new Error("internal radio did not switch on");
  await page.click("#internalBtn");
  log("internalBtn pressed again:", await status());
  if ((await pressed("internalBtn")) !== "true") throw new Error("internal radio switched itself off");
  await page.click("#externalBtn");
  log("externalBtn:", await status());
  if ((await pressed("externalBtn")) !== "true" || (await pressed("internalBtn")) !== "false")
    throw new Error("the radio pair did not switch back");
  await page.click("#externalBtn");
  log("externalBtn pressed again:", await status());

  // The three checkboxes really toggle, both ways.
  for (const id of ["namesBtn", "anglesBtn", "incircleBtn"]) {
    for (let step = 0; step < 2; step++) {
      const before = await pressed(id);
      await page.click(`#${id}`);
      const after = await pressed(id);
      if (after === before) throw new Error(`${id} did not toggle`);
      log(`${id} ${after}:`, await status());
    }
  }

  // Leave every option on, move another corner, and reset: the corners go
  // home while the four choices stay as the player left them.
  for (const id of ["internalBtn", "namesBtn", "anglesBtn", "incircleBtn"]) {
    if ((await pressed(id)) !== "true") await page.click(`#${id}`);
  }
  await drag("B", { x: 500, y: 420 });
  log("after dragging B:", await status());
  await handle("C").focus();
  await page.keyboard.press("ArrowLeft");
  await page.click("#resetBtn");
  const afterReset = await page.evaluate(() => ({
    x: [...document.querySelectorAll("#board circle.geom-handle")].map((c) => Math.round(Number(c.getAttribute("cx")))),
    pressed: ["internalBtn", "namesBtn", "anglesBtn", "incircleBtn"]
      .map((id) => document.getElementById(id).getAttribute("aria-pressed")),
  }));
  log("after Reset, handle x and switches:", JSON.stringify(afterReset));
  if (afterReset.pressed.join(",") !== "true,true,true,true") throw new Error("Reset changed the choices");
  if (afterReset.x[0] !== 200 || afterReset.x[2] !== 400) throw new Error("Reset did not restore A and C");
  log("after Reset:", await status());
  await shot("explored");

  // Sweep the options back the other way; the status must keep describing
  // every state instead of going blank.
  await page.click("#externalBtn");
  for (const id of ["namesBtn", "anglesBtn", "incircleBtn"]) await page.click(`#${id}`);
  const plain = await status();
  if (!plain ||
      (await page.evaluate(() => ["internalBtn", "namesBtn", "anglesBtn", "incircleBtn"]
        .some((id) => document.getElementById(id).getAttribute("aria-pressed") === "true"))))
    throw new Error("the options did not sweep back off");
  log("options swept back off:", plain);
  await shot("plain");
};
