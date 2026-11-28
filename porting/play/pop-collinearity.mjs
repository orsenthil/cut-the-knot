// PoPCollinearity: explore the construction, press every control in both
// directions, drive handles by pointer and keyboard, and visit both quirks.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pop-collinearity
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const clientOf = (p) => page.evaluate((q) => {
    const m = document.getElementById("board").getScreenCTM();
    const v = new DOMPoint(q.x, q.y).matrixTransform(m);
    return { x: v.x, y: v.y };
  }, p);
  const raw = (name) => page.evaluate((n) => {
    const nodes = [...document.querySelectorAll("#board .geom-handle")];
    const el = nodes.find((x) => (x.getAttribute("aria-label") || "").startsWith(`Point ${n}.`));
    return { x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")) };
  }, name);
  const drag = async (name, target) => {
    const dot = await handle(name).boundingBox();
    if (!dot) throw new Error(`no handle for ${name}`);
    const to = await clientOf(target);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };
  const pressed = async (key) => (await page.getAttribute(`#${key}Btn`, "aria-pressed")) === "true";
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  log("opening:", await status());
  if (!(await status()).includes("A, P and Q lie on one line"))
    throw new Error("the opening construction is not described");

  // Move P out of triangle ADE: the page says that still works.
  await drag("P", { x: 520, y: 140 });
  const outside = await status();
  log("P outside triangle ADE:", outside);
  if (!outside.includes("A, P and Q lie on one line")) throw new Error("outside P broke the line");
  const statusClass = await page.evaluate(() => document.getElementById("status").className);
  if (!statusClass.includes("done"))
    throw new Error("the picture was not marked explored");
  await shot("outside");

  // Every Show button, on then off; the status says what each one drew.
  for (const [id, words] of [
    ["premisesBtn", "parallel lines BC and DE"],
    ["statementBtn", "line through A, P and Q"],
    ["hintBtn", "circle through B, C and P"],
  ]) {
    await page.click(`#${id}`);
    if (!(await pressed(id.replace("Btn", "")))) throw new Error(`${id} did not switch on`);
    const on = await status();
    log(`${id} on:`, on);
    if (!on.includes(words)) throw new Error(`${id} did not add ${words}`);
    await page.click(`#${id}`);
    if (await pressed(id.replace("Btn", ""))) throw new Error(`${id} did not switch off`);
    log(`${id} off:`, await status());
  }
  await page.click("#namesBtn");
  if (await pressed("names")) throw new Error("Names did not switch off");
  log("names off:", await status());
  await page.click("#namesBtn");
  if (!(await pressed("names"))) throw new Error("Names did not switch back on");
  await shot("overlays");

  // Drag the two riders; both keep DE parallel to BC, as the applet forces.
  await drag("D", { x: 150, y: 330 });
  log("after dragging D:", await status());
  await drag("E", { x: 400, y: 320 });
  log("after dragging E:", await status());

  // Keyboard-only moves keep focus on the handle after every redraw.
  await handle("C").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.down("Shift");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.up("Shift");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after keyboard moves:", focused);
  if (!focused.startsWith("Point C.")) throw new Error("keyboard focus left the point");

  if (!first) return;

  // The page's claim and the applet's one-pixel branch, both in words.
  await page.click("#statementBtn");
  await drag("P", { x: 152.7, y: 108.6 });
  const quirk = await status();
  log("P a pixel from A:", quirk);
  if (!quirk.includes("almost coincide")) throw new Error("the coincident-centre quirk was not reported");
  await shot("quirk");

  // Move P onto line BC: the applet stops and keeps the last good picture.
  const Bp = await raw("B"), Cp = await raw("C");
  const onBC = { x: (Bp.x + Cp.x) / 2, y: (Bp.y + Cp.y) / 2 };
  log("dragging P onto BC at", JSON.stringify(onBC), "from", JSON.stringify(await raw("P")));
  await drag("P", onBC);
  log("P now at", JSON.stringify(await raw("P")));
  const impossible = await status();
  log("P on DE:", impossible);
  if (!impossible.includes("Move P off that line")) throw new Error("the degenerate line was not reported");

  await page.click("#resetBtn");
  const reset = await status();
  log("after Reset:", reset);
  if (!reset.includes("original triangle")) throw new Error("Reset did not restore the picture");
  if (!(await pressed("statement"))) throw new Error("Reset lost a Show choice");
  await shot("reset");
};
