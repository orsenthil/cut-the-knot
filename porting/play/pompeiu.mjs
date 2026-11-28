// Pompeiu: drag P off and then onto the circumcircle, show every overlay,
// move with the keyboard, then press every control in both directions.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pompeiu
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const boardPoint = async (p) => {
    const svg = await page.locator("#board").boundingBox();
    if (!svg) throw new Error("no board");
    return { x: svg.x + (p.x / 400) * svg.width, y: svg.y + (p.y / 250) * svg.height };
  };
  const drag = async (name, target) => {
    const dot = await handle(name).boundingBox();
    const to = await boardPoint(target);
    if (!dot) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Pompeiu's triangle")) throw new Error("no opening explanation");

  // Off the circle: AP, BP and CP are the sides of a genuine triangle.
  await drag("P", { x: 305, y: 52 });
  const off = await text("#status");
  log("P off the circle:", off);
  if (!off.includes("off the circle") || !off.includes("PP' = BP")) throw new Error("no Pompeiu triangle reported");

  // On the fixed circumcircle (centre 200,105, radius 62.5): van Schooten.
  await drag("P", { x: 231.25, y: 159.13 });
  const on = await text("#status");
  log("P on the circle:", on);
  if (!on.includes("on the circumcircle") || !on.includes("van Schooten")) throw new Error("no van Schooten equality reported");
  await shot("van-schooten");
  if (!first) return; // the dark run has taken its screenshot

  // Both hints on, with the names still visible.
  await page.click("#hint1Btn");
  await page.click("#hint2Btn");
  const hints = await text("#status");
  log("both hints on:", hints);
  const arcs = await page.locator("#board .hint-arc:not([style*='display: none'])").count();
  const marks = await page.locator("#board .mark-label:not([style*='display: none'])").count();
  log("visible angle arcs and side marks:", arcs, marks);
  if (arcs !== 8 || marks !== 5) throw new Error(`hints did not draw: ${arcs} arcs, ${marks} marks`);
  await shot("hints");

  // Keyboard-only movement must keep focus on P after the redraw.
  await handle("P").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point P.")) throw new Error("keyboard focus left P");
  const keyed = await text("#status");
  log("after keyboard moves:", keyed);
  if (!keyed.includes("off the circle")) throw new Error("arrow keys did not move P off the circle");

  // Press every control in both directions, in the order a player would.
  await page.click("#hint1Btn");
  await page.click("#hint1Btn");
  if ((await page.getAttribute("#hint1Btn", "aria-pressed")) !== "true") throw new Error("hint 1 lost its state");
  await page.click("#hint2Btn");
  await page.click("#hint2Btn");
  if ((await page.getAttribute("#hint2Btn", "aria-pressed")) !== "true") throw new Error("hint 2 lost its state");
  await page.click("#namesBtn");
  log("names off:", await text("#status"));
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false") throw new Error("names did not switch off");
  const hidden = await page.locator("#board .point-label:not([style*='display: none'])").count();
  if (hidden !== 0) throw new Error(`point labels still visible: ${hidden}`);
  await page.click("#namesBtn");
  log("names on again:", await text("#status"));
  const shown = await page.locator("#board .point-label:not([style*='display: none'])").count();
  if (shown < 6) throw new Error(`point labels did not come back: ${shown}`);

  // Move a corner too: the drawn circle stays fixed, as in the applet.
  await drag("A", { x: 290, y: 60 });
  const corner = await text("#status");
  log("after moving corner A:", corner);
  if (!corner.includes("AP ")) throw new Error("corner drag did not redraw the lengths");

  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after New picture:", reset);
  if (!reset.includes("fresh picture")) throw new Error("reset did not restore the picture");
  const pressed = await Promise.all(["names", "hint1", "hint2"].map((n) =>
    page.getAttribute(`#${n}Btn`, "aria-pressed")));
  log("checkbox states after reset:", pressed.join(", "));
  if (pressed.join(",") !== "true,true,true") throw new Error("reset changed a checkbox");
  const cls = await page.getAttribute("#status", "class");
  if (!cls || !cls.includes("done")) throw new Error("the record never saw a finished play");
};
