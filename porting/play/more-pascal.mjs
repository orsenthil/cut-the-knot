// More Pascal: a demonstration with no win or loss. Show two configurations,
// first a pushed Pascal with its p-points, then g-points, h-points, a C-line
// and a p-point pushed from the keyboard-accessible controls.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs more-pascal

export default async ({ page, first, log, shot, text }) => {
  log("opening:", await text("#status"));
  await shot("opening");

  // Configuration one: change two letters, push a Pascal, show its p-points.
  await page.click("#up-0");
  await page.click("#down-2");
  log("order:", await text("#order .tile .letter"));
  await page.click("#pushBtn");
  await page.check("#opt-pPointsOnPascals");
  log("configuration one:", await text("#status"));
  log("history:", await text("#history"));
  await shot("pascal-with-ppoints");

  if (!first) return; // the dark run only needs the first screenshot above

  // Configuration two: nudge a vertex with the arrow keys alone, then push a
  // different Pascal and reveal the Steiner and Kirkman points.
  const handle = page.locator('#board circle.geom-handle[aria-label^="Vertex b"]');
  await handle.focus();
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowRight");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after arrow keys:", focused);
  await page.click("#up-3");
  await page.click("#pushBtn");
  await page.check("#opt-gPoints");
  await page.check("#opt-gPointsFormed");
  await page.check("#opt-hPoints");
  await page.check("#opt-hPointsFormed");
  await page.check("#opt-allCLines");
  log("configuration two:", await text("#status"));
  await shot("steiner-kirkman");

  // The two click-to-push modes, using the select boxes so a keyboard can do
  // exactly what a mouse click on a line or point does in the applet.
  await page.check("#opt-pPointsOnCLines");
  await page.selectOption("#clineSelect", { index: 0 });
  await page.click("#pushCLine");
  log("after pushing a C-line:", await text("#status"));
  await page.check("#opt-pascalsThroughPPoint");
  await page.selectOption("#ppointSelect", { index: 0 });
  await page.click("#pushPPoint");
  log("after pushing a p-point:", await text("#status"));
  await shot("special-objects");

  // Undo in reverse order, then reset.
  for (let i = 0; i < 4; i++) await page.click("#popBtn");
  log("after four removes:", await text("#status"));
  await page.click("#newBtn");
  log("after reset:", await text("#status"));
  await shot("reset");
};
