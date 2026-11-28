// Pascal Lines: explore the circle, then sweep every control in both directions.
// Run with: export NODE_PATH=$(npm root -g) && node porting/play.mjs pascal-lines
export default async ({ page, first, log, shot, idle, text }) => {
  const handle = (name) => page.locator(`#board [aria-label^="Point ${name}."]`);
  const client = (x, y) => page.evaluate(([px, py]) => {
    const svg = document.getElementById("board");
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f };
  }, [x, y]);
  const drag = async (name, target) => {
    const at = await handle(name).evaluate((el) => ({
      x: Number(el.getAttribute("cx")), y: Number(el.getAttribute("cy")),
    }));
    if (!Number.isFinite(at.x)) throw new Error(`no handle for ${name}`);
    const from = await client(at.x, at.y);
    const to = await client(target.x, target.y);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 10 });
    await page.mouse.up();
    await idle();
  };
  const pressed = (id) => page.getAttribute(id, "aria-pressed");
  const checked = (id) => page.evaluate((sel) => document.getElementById(sel).checked, id);

  await idle("#board .geom-handle");
  const opening = await text("#status");
  log("opening:", opening);
  if (!/Steiner view: 1 Pascal line/.test(opening) || !/ABCDEF/.test(opening))
    throw new Error("the opening picture does not report Steiner's red hexagon");

  // An illustration has no win: the first change marks it explored.
  await drag("A", { x: 258, y: 88 });
  const explored = await text("#status");
  const statusClass = await page.getAttribute("#status", "class");
  log("after dragging A:", explored, "| status class:", statusClass);
  if (!statusClass || !statusClass.includes("done")) throw new Error("exploring did not mark the play done");
  await shot("explore");

  // Every colour on, then off again, in the order a player would press them.
  await page.click("#greenBtn");
  await page.click("#blueBtn");
  const three = await text("#status");
  log("all three colours:", three);
  if (!/3 Pascal lines/.test(three) || !/meet at the marked point/.test(three))
    throw new Error("the three Steiner lines did not report a meeting point");
  await page.click("#blueBtn");
  await page.click("#greenBtn");
  if ((await pressed("#greenBtn")) !== "false" || (await pressed("#blueBtn")) !== "false")
    throw new Error("a colour button did not switch back off");
  await page.click("#redBtn");
  if ((await pressed("#redBtn")) !== "false") throw new Error("red did not switch off");
  await page.click("#redBtn");
  if ((await pressed("#redBtn")) !== "true") throw new Error("red did not switch back on");

  // The two display boxes, both ways.
  await page.click("#showNames");
  if (!(await checked("showNames"))) throw new Error("Names did not switch on");
  await page.click("#showHexagon");
  if (await checked("showHexagon")) throw new Error("Hexagon did not switch off");
  await page.click("#showHexagon");
  await page.click("#showNames");
  if (!(await checked("showHexagon")) || (await checked("showNames")))
    throw new Error("the display boxes did not return to their old states");

  // The radio pair, both ways, and the status sentence that names each triple.
  await page.click("#kirkmanBtn");
  const kirkman = await text("#status");
  log("Kirkman:", kirkman);
  if (!/Kirkman view:/.test(kirkman) || (await pressed("#kirkmanBtn")) !== "true")
    throw new Error("Kirkman did not switch on");
  await page.click("#steinerBtn");
  if ((await pressed("#steinerBtn")) !== "true") throw new Error("Steiner did not switch back on");

  // Keyboard-only movement leaves focus on the same point after redraw.
  await handle("D").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Point D.")) throw new Error("keyboard focus left the board");

  // Shuffle, then restore the original letter order.
  await page.click("#permuteBtn");
  const shuffled = await text("#status");
  log("after Permute:", shuffled);
  if (!/Shuffled: the red hexagon is/.test(shuffled)) throw new Error("Permute did not report the new order");
  await page.click("#resetBtn");
  const reset = await text("#status");
  log("after Reset:", reset);
  if (!/Back to A B C D E F/.test(reset)) throw new Error("Reset did not restore the order");

  // Largest, most crowded view: all lines, labels and hexagons in Kirkman's
  // view, with two more dots dragged a long way round the circle.
  await drag("C", { x: 90, y: 210 });
  await drag("E", { x: 320, y: 240 });
  await page.click("#greenBtn");
  await page.click("#blueBtn");
  await page.click("#kirkmanBtn");
  await page.click("#showNames");
  await page.click("#permuteBtn");
  const crowded = await text("#status");
  log("all options at their largest:", crowded);
  if (!/Kirkman view: 3 Pascal lines/.test(crowded))
    throw new Error("the crowded Kirkman view lost its three lines");
  await shot("all-options");
};
