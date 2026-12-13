// Möbius Strip Viewer: every option in both directions, the keyboard and a
// pointer drag on the canvas, a removed patch brought back, a touch drag, and
// the reset button, with a screenshot of each.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs view-p
export default async ({ page, first, log, shot, idle, text }) => {
  const sig = () => page.evaluate(() => document.getElementById("board").toDataURL());
  const settle = async () => { await page.waitForTimeout(120); };
  const option = async (selector) => page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el.type === "checkbox" || el.type === "radio" ? el.checked : el.value;
  }, selector);
  const setNumber = async (id, value) => {
    await page.fill(`#${id}`, String(value));
    await page.dispatchEvent(`#${id}`, "change");
    await settle();
  };

  await idle();
  log("start:", await text("#status"));
  await shot("start");

  // Every option, up and back down to where it was.
  for (const [id, up, down] of [["halfTurns", 2, 1], ["patchesN", 50, 25], ["patchesM", 3, 1]]) {
    for (const value of [up, down]) {
      await setNumber(id, value);
      const now = await option(`#${id}`);
      log(`${id} ${value}:`, now, "|", await text("#status"));
      if (first && Number(now) !== value) throw new Error(`#${id} did not take ${value}`);
    }
  }
  for (const value of [120, 50]) {
    await page.fill("#length", String(value));
    await page.dispatchEvent("#length", "input");
    await settle();
    log("width", value, "->", await text("#lengthOut"));
    if (first && (await text("#lengthOut")) !== (value / 100).toFixed(2)) throw new Error("width did not follow");
  }

  // Frame only -> Solid enables the two checkboxes; back to Frame disables them.
  await page.check('input[name="mode"][value="solid"]');
  await settle();
  log("solid:  generators", await option("#generators"), "transparent", await option("#transparent"));
  if (first && ((await page.isDisabled("#generators")) || (await page.isDisabled("#transparent")))) {
    throw new Error("the two checkboxes should be enabled in Solid");
  }
  await shot("solid");
  for (const id of ["generators", "transparent"]) {
    for (const on of [true, false]) {
      await page.setChecked(`#${id}`, on);
      await settle();
      log(`${id} ${on}:`, await option(`#${id}`), "|", await text("#status"));
      if (first && (await option(`#${id}`)) !== on) throw new Error(`#${id} did not toggle`);
      await shot(`${id}-${on ? "on" : "off"}`);
    }
  }
  await page.check('input[name="mode"][value="frame"]');
  await settle();
  log("frame again:  generators disabled?", await page.isDisabled("#generators"));
  if (first && !(await page.isDisabled("#generators"))) throw new Error("Generators should be disabled in Frame only");

  // Every option at its largest at once: 200 along, 10 across, 10 half turns,
  // the widest strip, solid with the generators on.
  await page.check('input[name="mode"][value="solid"]');
  await page.setChecked("#generators", true);
  await setNumber("halfTurns", 10);
  await setNumber("patchesN", 200);
  await setNumber("patchesM", 10);
  await page.fill("#length", "300");
  await page.dispatchEvent("#length", "input");
  await settle();
  log("everything at its largest:", await text("#status"));
  await shot("max");
  await page.click("#resetBtn");
  await settle();

  // Keyboard: focus the canvas and turn it with the arrow keys.
  await page.focus("#board");
  const beforeKeys = await sig();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowDown"]) await page.keyboard.press(key);
  await settle();
  const afterKeys = await sig();
  const stillFocused = await page.evaluate(() => document.activeElement?.id);
  log("keyboard arrows changed the picture:", beforeKeys !== afterKeys, "| focus:", stillFocused);
  if (first && beforeKeys === afterKeys) throw new Error("the arrow keys did not turn the band");
  if (first && stillFocused !== "board") throw new Error("the canvas lost the focus after the arrow keys");
  await shot("keyboard");

  // Pointer drag: it spins on after the release (the applet's inertia), and a
  // click stops it.
  const box = await page.locator("#board").boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + 60, cy + 20, { steps: 6 });
  await page.mouse.up();
  const spinA = await sig();
  await page.waitForTimeout(200);
  const spinB = await sig();
  log("after the drag it keeps spinning:", spinA !== spinB);
  if (first && spinA === spinB) throw new Error("the drag spin stopped at once");
  await page.mouse.click(cx, cy);
  await settle();
  const stoppedA = await sig();
  await page.waitForTimeout(200);
  const stoppedB = await sig();
  log("a click stops it:", stoppedA === stoppedB);
  if (first && stoppedA !== stoppedB) throw new Error("the click did not stop the spin");
  await shot("dragged");

  // Zoom with the + and - keys.
  const beforeZoom = await sig();
  await page.keyboard.press("+");
  await settle();
  const afterZoom = await sig();
  await page.keyboard.press("-");
  await settle();
  log("zoom with + and -:", beforeZoom !== afterZoom);
  if (first && beforeZoom === afterZoom) throw new Error("+ did not zoom");

  // A right click removes a patch and another brings it back. Try points
  // until one is over the band.
  let removedAt = null;
  for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20], [40, 20], [-40, -20], [60, 0], [-60, 40]]) {
    await page.mouse.click(cx + dx, cy + dy, { button: "right" });
    await settle();
    const status = await text("#status");
    if (/removed/.test(status)) {
      removedAt = [dx, dy];
      log("right click removed a patch at", removedAt, "|", status);
      break;
    }
  }
  if (first && !removedAt) throw new Error("a right click never removed a patch");
  if (removedAt) {
    await shot("removed");
    await page.mouse.click(cx + removedAt[0], cy + removedAt[1], { button: "right" });
    await settle();
    log("right click again:", await text("#status"));
    if (first && /removed/.test(await text("#status"))) throw new Error("the second right click did not bring it back");
  }

  // Touch: a synthetic finger drag has to turn the band too.
  const beforeTouch = await sig();
  await page.evaluate(() => {
    const canvas = document.getElementById("board");
    const rect = canvas.getBoundingClientRect();
    const at = (dx, dy) => ({
      clientX: rect.left + rect.width / 2 + dx,
      clientY: rect.top + rect.height / 2 + dy,
      pointerId: 7, pointerType: "touch", isPrimary: true, bubbles: true,
    });
    canvas.dispatchEvent(new PointerEvent("pointerdown", { ...at(0, 0), button: 0, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent("pointermove", { ...at(30, 10), button: 0, buttons: 1 }));
    canvas.dispatchEvent(new PointerEvent("pointerup", { ...at(30, 10), button: 0, buttons: 0 }));
  });
  await settle();
  const afterTouch = await sig();
  log("a touch drag changed the picture:", beforeTouch !== afterTouch);
  if (first && beforeTouch === afterTouch) throw new Error("the touch drag did not turn the band");
  await page.mouse.click(cx, cy);
  await settle();
  await shot("touch");

  // Reset puts every option back.
  await page.click("#resetBtn");
  await settle();
  const back = await page.evaluate(() => ({
    h: document.getElementById("halfTurns").value,
    n: document.getElementById("patchesN").value,
    m: document.getElementById("patchesM").value,
    l: document.getElementById("length").value,
    frame: document.querySelector('input[name="mode"]:checked').value,
  }));
  log("reset:", JSON.stringify(back), "|", await text("#status"));
  if (first && JSON.stringify(back) !== JSON.stringify({ h: "1", n: "25", m: "1", l: "50", frame: "frame" })) {
    throw new Error("Reset did not restore the applet's defaults");
  }
  await shot("reset");
};
