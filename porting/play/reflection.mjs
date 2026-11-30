// Reflection: create shapes, drag every handle, move two with the keyboard,
// sweep both option ranges in both directions, and finish with the demo's
// "explored" status. Run with: NODE_PATH=$(npm root -g) node porting/play.mjs reflection
export default async ({ page, log, shot, idle, text }) => {
  const boardSelector = "#board";

  const clientPoint = async (p) => {
    const box = await page.locator(boardSelector).boundingBox();
    if (!box) throw new Error("no SVG board");
    return { x: box.x + (p.x / 400) * box.width, y: box.y + (p.y / 280) * box.height };
  };

  const handle = (prefix) => page.locator(
    `#board .geom-handle[aria-label^="${prefix}"]`);

  const dragTo = async (prefix, target) => {
    const h = handle(prefix);
    const box = await h.boundingBox();
    if (!box) throw new Error(`no visible handle for ${prefix}`);
    const to = await clientPoint(target);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 6 });
    await page.mouse.up();
  };

  const setNumber = async (selector, value) => {
    const input = page.locator(selector);
    await input.fill(String(value));
    await input.press("Tab"); // commit the change, as a player would
  };

  await idle("#board .geom-handle");
  log("opening:", await text("#status"));
  if (!(await text("#status")).includes("Add polygon"))
    throw new Error("the opening did not invite a polygon");
  await shot("opening");

  // The main action: a five-corner polygon and its image in the one mirror.
  await page.click("#addBtn");
  let status = await text("#status");
  log("after Add:", status);
  if (!status.includes("5 corners")) throw new Error("Add did not use five corners");
  await shot("one-mirror");

  // The drag-controls button, both ways.
  await page.click("#handlesBtn");
  if ((await page.getAttribute("#handlesBtn", "aria-pressed")) !== "false")
    throw new Error("drag controls did not switch off");
  log("drag controls off:", await text("#status"));
  await page.click("#handlesBtn");
  if ((await page.getAttribute("#handlesBtn", "aria-pressed")) !== "true")
    throw new Error("drag controls did not switch back on");

  // Vertex count down, then a second polygon with three corners.
  await setNumber("#vertexCount", 3);
  log("vertex count to 3:", await text("#status"));
  await page.click("#addBtn");
  if (!(await text("#status")).includes("3 corners"))
    throw new Error("the second polygon did not use three corners");

  // Mirror count up, then drag every visible handle once.
  await setNumber("#axisCount", 2);
  if (!(await text("#status")).includes("Number of mirror lines: 2"))
    throw new Error("the mirror count did not follow the spinner");
  await shot("two-mirrors");

  const labels = await page.$$eval("#board .geom-handle", (nodes) =>
    nodes.filter((n) => n.style.display !== "none")
      .map((n) => n.getAttribute("aria-label")));
  log("visible handles:", labels.length);
  if (labels.length !== 14) throw new Error(`expected 14 handles, found ${labels.length}`);
  for (const label of labels) {
    const prefix = label.split(". at board position")[0];
    const at = await page.$eval(`#board .geom-handle[aria-label^="${prefix}"]`,
      (n) => ({ x: Number(n.getAttribute("cx")), y: Number(n.getAttribute("cy")) }));
    await dragTo(prefix, {
      x: Math.max(4, Math.min(396, at.x + 11)),
      y: Math.max(4, Math.min(276, at.y - 9)),
    });
  }
  log("after dragging every handle:", await text("#status"));
  if (!(await text("#status")).includes("mirror lines")) throw new Error("dragging broke the status");
  await shot("dragged");

  // Two keyboard-only moves on a vertex; focus must survive the redraw.
  const vertex = "Polygon 1, vertex 1";
  await handle(vertex).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith(vertex)) throw new Error("keyboard focus left the vertex");

  // Straighten the mirrors, which is the applet's click-to-squeeze action.
  await page.click("#squeezeBtn");
  log("after Straighten mirrors:", await text("#status"));
  if (!(await text("#status")).includes("edges of the board"))
    throw new Error("squeeze was not announced");

  // Every option to its maximum and back down to its minimum.
  await page.click("#handlesBtn"); // hide 40+ dots so the maximum stays legible
  await setNumber("#vertexCount", 20);
  await setNumber("#axisCount", 20);
  await page.click("#addBtn");
  log("at both maxima:", await text("#status"));
  if (!(await text("#status")).includes("20 corners"))
    throw new Error("the 20-corner polygon was not added");
  await shot("max-options");

  await setNumber("#axisCount", 1);
  await setNumber("#vertexCount", 3);
  log("at both minima:", await text("#status"));
  await shot("min-options");
  await page.click("#handlesBtn"); // show the dots again
  await page.click("#addBtn");
  log("added at the minimum:", await text("#status"));

  // Remove last must work twice in a row and then disable itself.
  await page.click("#removeBtn");
  log("after first Remove:", await text("#status"));
  await page.click("#removeBtn");
  log("after second Remove:", await text("#status"));
  if ((await text("#status")).includes("3 corners"))
    throw new Error("Remove did not report the change");

  await page.click("#resetBtn");
  status = await text("#status");
  log("after Reset:", status);
  if (!status.includes("opening picture")) throw new Error("Reset did not restore the picture");
  if (!(await page.locator("#status").getAttribute("class")).includes("done"))
    throw new Error("the demo was not marked explored");
  await shot("explored");
};
