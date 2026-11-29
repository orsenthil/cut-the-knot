// Radical Axis: explore the illustration, press every control and sweep each
// option both ways. There is no win or loss here; the picture counts as played
// once something has changed.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs radical-axis
export default async ({ page, first, log, shot, text }) => {
  const pos = (i) => page.evaluate((n) => {
    const h = document.querySelectorAll("#board .geom-handle")[n];
    return { x: Number(h.getAttribute("cx")), y: Number(h.getAttribute("cy")) };
  }, i);
  const pressed = (id) => page.getAttribute(`#${id}`, "aria-pressed");
  const status = async () => {
    const cls = await page.getAttribute("#status", "class");
    return `${await text("#status")} [${cls || "no result class"}]`;
  };

  log("starting status:", await text("#status"));
  await shot("start");

  // Two keyboard moves on C, checking the focus stays on the board handle.
  const cHandle = page.locator("#board .geom-handle").nth(1);
  await cHandle.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focus = await page.evaluate(() => {
    const el = document.activeElement;
    return el && el.getAttribute("role") === "button" && !!el.closest("#board");
  });
  log("keyboard moves kept focus on the board:", focus, "| C:", JSON.stringify(await pos(1)));
  log("after keyboard moves:", await status());

  // A pointer drag of O: the perpendiculars and MN redraw from the new centre.
  const box = await page.locator("#board").boundingBox();
  const before = await pos(0);
  const client = (p) => ({
    x: box.x + (p.x * box.width) / 560,
    y: box.y + (p.y * box.height) / 500,
  });
  const a = client(before), b = client({ x: before.x + 24, y: before.y + 12 });
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  log("after dragging O:", JSON.stringify(await pos(0)), "| status:", await status());

  // Every checkbox button, each pressed on and off again (both directions).
  for (const [id, label] of [
    ["namesBtn", "names"], ["hintBtn", "circles hint"], ["statementBtn", "statement marks"],
  ]) {
    await page.click(`#${id}`);
    log(`${label} on:`, await pressed(id), "|", await status());
    await shot(`${id}-on`);
    await page.click(`#${id}`);
    log(`${label} off:`, await pressed(id), "|", await status());
    if (first && id === "statementBtn") {
      // Leave all three on for the final wide-option screenshot.
      for (const other of ["namesBtn", "hintBtn", "statementBtn"]) {
        if ((await pressed(other)) === "false") await page.click(`#${other}`);
      }
      log("all options on:", await status());
      await shot("all-options");
    }
  }

  // Check the geometry from the handle positions alone, using the page's core.
  const geom = await page.evaluate(() => {
    const hs = [...document.querySelectorAll("#board .geom-handle")];
    const at = (i) => ({ x: Number(hs[i].getAttribute("cx")), y: Number(hs[i].getAttribute("cy")) });
    const s = RadicalAxisCore.start({ O: at(0), C: at(1), D: at(2) });
    const r = RadicalAxisCore.residuals(s);
    return { parallel: r.parallelCD, radicalM: r.radicalM, radicalN: r.radicalN };
  });
  log("MN vs CD (relative sine):", geom.parallel, "| radical powers:", geom.radicalM, geom.radicalN);

  await page.click("#resetBtn");
  log("after Reset:", await status());
  await shot("reset");
  if (!first) return; // the dark run only needs the final picture
};
