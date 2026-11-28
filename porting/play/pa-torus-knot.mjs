// Knots on a Torus: open the picture, try every option at both ends, drag and
// keyboard-move the two view handles, and press Reset. It is an illustration,
// so the "loss" scene is simply the state where nothing is shown at all.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs pa-torus-knot
export default async ({ page, first, log, shot, text }) => {
  const setRange = (id, value) => page.evaluate(([selector, v]) => {
    const el = document.getElementById(selector);
    el.value = String(v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, [id, value]);
  const isDone = () => page.evaluate(() => document.getElementById("status").classList.contains("done"));
  const focus = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  const at = async (x, y) => {
    await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
    const box = await page.locator("#board").boundingBox();
    return [box.x + (box.width * x) / 380, box.y + (box.height * y) / 250];
  };
  const drag = async (handle, toX) => {
    await page.evaluate(() => document.getElementById("board").scrollIntoView({ block: "center" }));
    const dot = await handle.boundingBox();
    const [bx, by] = await at(toX, 230);
    if (!dot) throw new Error("no camera handle to drag");
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(bx, by, { steps: 6 });
    await page.mouse.up();
  };
  const spin = page.locator('#board [aria-label^="Turn the view."]');
  const tilt = page.locator('#board [aria-label^="Tilt the view."]');

  log("initial:", await text("#status"));
  await shot("initial");

  // Every option at its largest value, with all four parts shown.
  await setRange("uRange", 20);
  await setRange("zRange", 20);
  await setRange("discrRange", 300);
  await page.check("#colorTorus");
  log("all options at maximum:", await text("#status"));
  await shot("max-options");
  if (!(await isDone())) throw new Error("exploring the picture did not mark it done");

  // Now drive every option to the other end.
  await setRange("uRange", 0);
  await setRange("zRange", 0);
  await setRange("discrRange", 2);
  log("all options at minimum:", await text("#status"));
  await shot("min-options");
  await setRange("uRange", 5);
  await setRange("zRange", 4);
  await setRange("discrRange", 120);

  if (!first) return; // the dark run has its screenshots already

  // Drag both camera handles with the pointer; the curve stays the same.
  await drag(spin, 170);
  log("after turning the view:", await text("#status"));
  if (!(await text("#status")).includes("View turned")) throw new Error("turning the view did not change the status");
  await drag(tilt, 310);
  log("after tilting the view:", await text("#status"));
  if (!(await text("#status")).includes("View tilted")) throw new Error("tilting the view did not change the status");
  await shot("view-dragged");

  // Keyboard alone: two arrows on each handle must keep focus on that handle.
  await spin.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowLeft");
  log("spin focus after arrows:", await focus());
  if (!(await focus()).startsWith("Turn the view.")) throw new Error("spin handle lost keyboard focus");
  await tilt.focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  log("tilt focus after arrows:", await focus());
  if (!(await focus()).startsWith("Tilt the view.")) throw new Error("tilt handle lost keyboard focus");

  // Press every checkbox in player order, in both directions. Colour is
  // disabled while the torus is hidden, exactly as in the applet.
  await page.uncheck("#colorTorus");
  await page.uncheck("#showTube");
  await page.uncheck("#showKnot");
  log("only the wire grid:", await text("#status"));
  await page.uncheck("#showTorus");
  log("nothing shown:", await text("#status"));
  if (await page.isEnabled("#colorTorus")) throw new Error("colour should be disabled with no torus");
  await shot("nothing");
  await page.check("#showTorus");
  await page.check("#colorTorus");
  await page.check("#showTube");
  await page.check("#showKnot");
  log("everything back:", await text("#status"));
  await page.click("#resetBtn");
  log("after Reset:", await text("#status"));
  await shot("reset");
};
