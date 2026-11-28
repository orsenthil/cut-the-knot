// Multifacet Cork: an illustration, so there is no win or loss. This scenario
// shows two configurations: the opening frame-only plug with 25 panels, and a
// see-through solid plug at the spinner's maximum with the slice moved. Every
// button is pressed in a player's order, the view handles are moved with the
// keyboard alone (focus must stay on the board), and both option extremes are
// visited. The status line says in words what each change did.
// Run with: NODE_PATH=$(npm root -g) node porting/play.mjs multifacet-cork
export default async ({ page, first, log, shot, text }) => {
  const focus = () => page.evaluate(() => {
    const el = document.activeElement;
    return el ? (el.getAttribute("aria-label") || el.id || el.tagName) : "";
  });

  log("opening:", await text("#status"));
  await shot("frame-25");
  if (!first) return; // the dark run only needs the first configuration

  // Configuration 2: every option pushed to its largest value.
  await page.locator("#nInput").evaluate((el) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("200 panels:", await text("#status"));
  await page.click("#solidBtn");
  log("solid:", await text("#status"));
  await page.click("#genBtn");
  log("generators on:", await text("#status"));
  await page.click("#alphaBtn");
  log("transparent:", await text("#status"));

  // Two keyboard moves on the view handles; the focus must stay on the board.
  await page.locator('[aria-label^="Turn the cork"]').focus();
  await page.keyboard.press("ArrowRight");
  const turnFocus = await focus();
  await page.keyboard.press("ArrowRight");
  const turnFocus2 = await focus();
  log("turned twice:", await text("#status"), "| focus:", turnFocus, turnFocus2);
  await page.locator('[aria-label^="Tilt the view"]').focus();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  log("tilted twice:", await text("#status"), "| focus:", await focus());
  await shot("solid-200");

  // Move the slice to both ends and back with the keyboard.
  await page.locator('[aria-label^="Move the slice"]').focus();
  for (let i = 0; i < 30; i++) await page.keyboard.press("ArrowLeft");
  log("slice at the left end:", await text("#status"));
  await shot("slice-left");
  for (let i = 0; i < 60; i++) await page.keyboard.press("ArrowRight");
  log("slice at the right end:", await text("#status"));

  // Press the remaining buttons, then visit the other ends of the options.
  await page.click("#alphaBtn");
  log("opaque again:", await text("#status"));
  await page.click("#genBtn");
  log("generators off:", await text("#status"));
  await page.click("#wireBtn");
  log("frame only again:", await text("#status"));
  const disabled = await page.evaluate(() => [
    document.getElementById("genBtn").disabled,
    document.getElementById("alphaBtn").disabled,
  ]);
  log("checkbox buttons in frame mode are disabled:", disabled);
  await page.click("#solidBtn");
  log("solid again:", await text("#status"));
  await page.click("#newBtn");
  log("reset:", await text("#status"));

  await page.locator("#nInput").evaluate((el) => {
    el.value = "5";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("5 panels, the minimum:", await text("#status"));
  await shot("frame-5");
  await page.locator("#nInput").evaluate((el) => {
    el.value = "200";
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  log("200 panels, the maximum again:", await text("#status"));
};
