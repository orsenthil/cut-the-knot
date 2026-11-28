// PolygonToTriangle: shear a corner until one neighbour drops off, keep going
// to a triangle, move by keyboard, then press and sweep every control.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs polygon-to-triangle
import { loadCore } from "../lib/load-core.mjs";

const C = loadCore("polygon-to-triangle/polygon-to-triangle-core.js", "PolygonToTriangleCore");

export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (j) => page.locator(`#board [aria-label^="Corner V${j}."]`);
  const points = () => page.evaluate(() =>
    [...document.querySelectorAll("#board .geom-handle")]
      .filter((n) => n.style.display !== "none")
      .map((n) => ({ x: Number(n.getAttribute("cx")), y: Number(n.getAttribute("cy")) })));
  const dragTo = async (j, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(j).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for corner V${j}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + (target.x / 400) * svg.width,
      svg.y + (target.y / 380) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const inside = (p) => p && p.x > 12 && p.x < 388 && p.y > 12 && p.y < 368;
  const findTarget = (pts) => {
    for (let j = 0; j < pts.length; j++) {
      for (const t of C.earTargets({ points: pts }, j)) {
        if (inside(t.point)) return { j, target: t.point, side: t.side };
      }
    }
    return null;
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).includes("Drag a blue corner"))
    throw new Error("the opening status did not explain the drag");

  // A plain shear first: the ear keeps its area and no corner is removed.
  let pts = await points();
  if (pts.length !== 7) throw new Error(`expected seven corners, got ${pts.length}`);
  const n = pts.length;
  const dir = { x: pts[(n - 1) % n].x - pts[1].x, y: pts[(n - 1) % n].y - pts[1].y };
  await dragTo(0, { x: pts[0].x + dir.x * 0.3, y: pts[0].y + dir.y * 0.3 });
  const sheared = await text("#status");
  log("after a shear:", sheared);
  if (!sheared.includes("kept their area")) throw new Error("shear did not report the fixed area");
  if (!(await page.getAttribute("#status", "class")).includes("done"))
    throw new Error("exploration was not recorded as done");

  // Shear to the exact position that puts a neighbour on the new side.
  pts = await points();
  let aim = findTarget(pts);
  if (!aim) throw new Error("no on-board removal position for the opening polygon");
  await dragTo(aim.j, aim.target);
  const dropped = await text("#status");
  log(`after dropping corner ${aim.j}'s ${aim.side} neighbour:`, dropped);
  if (!dropped.includes("same area") || (await points()).length !== pts.length - 1)
    throw new Error("the corner did not drop off with the area preserved");
  await shot("sheared");
  if (!first) return; // the dark run has taken the screenshot of the shear

  // Keep going to the triangle the page promises.
  for (let guard = 0; guard < 45; guard++) {
    pts = await points();
    if (pts.length === 3) break;
    aim = findTarget(pts);
    if (!aim) throw new Error(`no removal position left with ${pts.length} corners`);
    await dragTo(aim.j, aim.target);
    if ((await points()).length !== pts.length - 1)
      throw new Error(`a shear did not remove a corner at ${pts.length} sides`);
  }
  const triangle = await text("#status");
  log("after reaching a triangle:", triangle);
  if (!triangle.includes("Three corners left") || (await points()).length !== 3)
    throw new Error("the polygon did not become a triangle");
  await shot("triangle");

  // Keyboard-only movement: the same SVG node is re-set, so focus survives.
  await handle(0).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  await handle(0).dispatchEvent("keyup", { key: "ArrowUp" }); // finish the keyboard shear
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Corner V0.")) throw new Error("keyboard focus left the corner");
  log("after keyboard moves:", await text("#status"));

  // Press every control, then sweep the side count in both directions.
  const startingN = Number(await page.inputValue("#nInput")); // still the applet's spinner value
  await page.click("#nUp");
  log("after More starting corners:", await text("#status"));
  if (Number(await page.inputValue("#nInput")) !== startingN + 1)
    throw new Error("nUp did not add a corner");
  await page.click("#nDown");
  log("after Fewer starting corners:", await text("#status"));
  if (Number(await page.inputValue("#nInput")) !== startingN)
    throw new Error("nDown did not remove a corner");
  for (const value of ["40", "2", "99", "7"]) {
    await page.fill("#nInput", value);
    await page.locator("#nInput").dispatchEvent("change");
    const shown = await page.inputValue("#nInput");
    log(`after typing ${value}:`, `${shown} corners — ${await text("#status")}`);
    if (shown !== (value === "2" ? "3" : value === "99" ? "40" : value))
      throw new Error(`the spinner failed to clamp ${value} to 3..40`);
    if (value === "40") {
      if ((await points()).length !== 40) throw new Error("the 40-gon was not drawn");
      await shot("forty-gon");
    }
  }

  await page.click("#zoomInBtn");
  const big = await text("#status");
  log("after Zoom in:", big);
  if (!big.includes("Zoomed in") || !big.includes("1.44")) throw new Error("Zoom in did not say what it did");
  await page.click("#zoomOutBtn");
  const small = await text("#status");
  log("after Zoom out:", small);
  if (!small.includes("Zoomed out")) throw new Error("Zoom out did not say what it did");
  await page.click("#resetBtn");
  const fresh = await text("#status");
  log("after Reset:", fresh);
  if (!fresh.includes("New 7-gon") || (await points()).length !== 7)
    throw new Error("Reset did not start a fresh polygon at the chosen size");
  await shot("reset");
};
