// Squaring a Rectangle: drag all three points, move one with the keyboard,
// sweep the only option in both directions, try the collapsed picture and end
// with the explored ("done") status.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rectangle-to-square
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 420) * svg.width,
      svg.y + (target.y / 300) * svg.height,
      { steps: 10 },
    );
    await page.mouse.up();
  };

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!opening.includes("Drag a blue point")) throw new Error("no opening prompt");
  await shot("opening");

  // First exploration: the record should now see the demo as done.
  await drag("P", { x: 95, y: 190 });
  const firstMove = await text("#status");
  log("after dragging P:", firstMove);
  if (!firstMove.includes("AB × BC")) throw new Error("the construction was not reported");
  if (!(await page.locator("#status.done").count())) throw new Error("the demo was not marked done");

  // The applet's only checkbox, on and later off again.
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "true")
    throw new Error("Show names did not press");
  log("names on:", await text("#status"));
  await shot("names");

  // Drag every handle in turn: the whole baseline follows each drag.
  await drag("Q", { x: 255, y: 210 });
  await drag("R", { x: 330, y: 210 });
  await drag("P", { x: 75, y: 210 });
  const moved = await text("#status");
  log("after dragging Q, R and P:", moved);
  if (!moved.includes("Point names are shown")) throw new Error("names were lost after drags");
  await shot("moved");

  // Two keyboard-only moves; focus must stay on the moved dot.
  await handle("Q").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point Q.")) throw new Error("keyboard focus left point Q");
  log("after keyboard moves:", await text("#status"));

  if (!first) return; // the dark run has already exercised the controls

  // Sweep the option backwards and forwards.
  await page.click("#namesBtn");
  if ((await page.getAttribute("#namesBtn", "aria-pressed")) !== "false")
    throw new Error("Show names did not release");
  log("names off:", await text("#status"));
  await page.click("#namesBtn");
  if (!(await text("#status")).includes("Point names are shown"))
    throw new Error("Show names did not come back");
  log("names on again:", await text("#status"));

  // Reset restores the opening picture, then put two points closer than one
  // unit apart: the applet draws a square of side zero there.
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await drag("P", { x: 120, y: 160 });
  await drag("Q", { x: 120.4, y: 160 });
  await drag("R", { x: 121, y: 160 });
  const collapsed = await text("#status");
  log("collapsed picture:", collapsed);
  if (!collapsed.includes("BF = 0.00")) throw new Error("the short-side guard did not trigger");
  await shot("collapsed");

  // Leave the page in the ordinary explored state.
  await page.click("#resetBtn");
  const end = await text("#status");
  log("final status:", end);
  if (!(await page.locator("#status.done").count())) throw new Error("the final state is not done");
  if (!end.includes("AB × BC")) throw new Error("the final picture lost its construction");
};
