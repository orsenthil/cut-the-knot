// Rendezvous: drag every handle, move two with the keyboard, sweep all three
// frames and both checkboxes, run the animation, make a rendezvous and a miss,
// and finish on the explored ("done") status.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs rendezvous
export default async ({ page, scheme, log, shot, idle, text }) => {
  const handle = (label) => page.locator(`#board [aria-label^="${label}"]`);
  // Board coordinates are the applet's canvas pixels; the SVG shows the
  // window x=120..320, y=60..210 of that canvas.
  const view = { x: 120, y: 60, w: 200, h: 150 };
  const drag = async (name, target) => {
    const svg = await page.locator("#board").boundingBox();
    const dot = await handle(name).boundingBox();
    if (!dot || !svg) throw new Error(`no handle for ${name}`);
    await page.mouse.move(dot.x + dot.width / 2, dot.y + dot.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      svg.x + ((target.x - view.x) / view.w) * svg.width,
      svg.y + ((target.y - view.y) / view.h) * svg.height,
      { steps: 8 },
    );
    await page.mouse.up();
  };
  const pressed = async (id) => (await page.getAttribute(`#${id}`, "aria-pressed")) === "true";
  const status = async () => text("#status");

  await idle("#board .geom-handle");
  log("opening:", await status());
  await shot("opening");

  // Show id's on and off, then back on for the screenshots.
  await page.click("#namesBtn");
  if (!(await pressed("namesBtn"))) throw new Error("Show id's did not press");
  log("names on:", await status());
  await shot("names");
  await page.click("#namesBtn");
  if (await pressed("namesBtn")) throw new Error("Show id's did not unpress");
  await page.click("#namesBtn");

  // Every frame in both directions, with the switch reported in words.
  for (const id of ["frame-one", "frame-two", "frame-one", "frame-stationary", "frame-two"]) {
    await page.click(`#${id}`);
    log(`${id}:`, await status());
    if (!(await pressed(id))) throw new Error(`${id} lost its pressed state`);
  }

  // Every draggable point: two velocity tips, two travellers, the crossing,
  // and the handle that slides the whole picture.
  await drag("Tip of velocity arrow 1", { x: 150, y: 185 });
  await drag("Tip of velocity arrow 2", { x: 275, y: 85 });
  log("after dragging both velocity tips:", await status());
  await shot("arrows");

  await drag("Traveller 1", { x: 135, y: 110 });
  await drag("Traveller 2", { x: 295, y: 185 });
  log("after dragging both travellers:", await status());
  await drag("Crossroads", { x: 205, y: 145 });
  log("after dragging the crossroads:", await status());
  await drag("Move the whole picture", { x: 145, y: 190 });
  log("after sliding the whole picture:", await status());
  await shot("dragged");

  // Two keyboard-only moves; focus must stay on the moved traveller.
  await handle("Traveller 2").focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowUp");
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") || "");
  log("focus after two arrow keys:", focused);
  if (!focused.startsWith("Traveller 2.")) throw new Error("keyboard focus left traveller 2");
  log("after keyboard moves:", await status());

  // Fix lines off -> on -> off: while on, the crossing and picture handles go.
  await page.click("#fixBtn");
  if (!(await pressed("fixBtn"))) throw new Error("Fix lines did not press");
  if (await handle("Crossroads").isVisible()) throw new Error("crossroads still draggable with Fix lines");
  log("fix lines on:", await status());
  await drag("Tip of velocity arrow 1", { x: 170, y: 190 });
  await page.click("#fixBtn");
  if (await pressed("fixBtn")) throw new Error("Fix lines did not unpress");
  log("fix lines off:", await status());

  // Run the animation, then stop it with the same button.
  await page.click("#animateBtn");
  log("animate label:", await text("#animateBtn"));
  await page.waitForTimeout(700);
  log("while running:", await status());
  await shot("running");
  await page.click("#animateBtn");
  log("after Stop:", await status());

  // Reset restores the opening picture, then we break the rendezvous.
  await page.click("#resetBtn");
  log("after Reset:", await status());
  await shot("reset");
  const opening = await page.evaluate(() => {
    const s = RendezvousCore.start();
    return { O: s.O, T1: s.T[1] };
  });
  await drag("Traveller 2", {
    x: opening.O.x + 1.5 * (opening.T1.x - opening.O.x),
    y: opening.O.y + 1.5 * (opening.T1.y - opening.O.y),
  });
  const miss = await status();
  log("after making a miss:", miss);
  if (!miss.includes("miss")) throw new Error("the miss was not announced");
  await shot("miss");

  await page.click("#animateBtn");
  await page.waitForTimeout(300);
  await page.click("#animateBtn");
  await page.click("#resetBtn");
  // A labelled button press leaves the descriptive status in place, so the
  // final words can be checked as well as the done marker.
  await page.click("#namesBtn");
  const end = await status();
  log("final:", end);
  if (!end.includes("Rendezvous")) throw new Error("the final picture did not show a rendezvous");
  const cls = await page.getAttribute("#status", "class");
  if (!cls || !cls.includes("done")) throw new Error("the explored status was not marked done");
  await shot("final");
};
