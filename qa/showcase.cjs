const { chromium } = require("playwright-core"),
  fs = require("fs"),
  assert = require("node:assert/strict");
(async () => {
  const baseURL = process.env.QA_SITE || "http://127.0.0.1:2368";
  const browser = await chromium.launch({
    channel: process.env.QA_BROWSER || "chrome",
    args: process.env.QA_TUNNEL
      ? [
          "--host-resolver-rules=MAP " +
            new URL(baseURL).hostname +
            " 127.0.0.1:23943",
        ]
      : [],
  });
  const out = process.env.QA_TUNNEL ? "tunnel-shots" : "shots";
  fs.mkdirSync(out, { recursive: true });
  try {
    const p = await browser.newPage({ baseURL });
    p.setDefaultTimeout(36000);
    p.on("requestfailed", (r) =>
      console.log("failed", r.url().split("?")[0], r.failure()?.errorText),
    );
    p.on("pageerror", (err) => console.log(err.message));
    const errors = [];
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("response", (r) => {
      if (r.status() >= 400 && r.url().startsWith(baseURL))
        errors.push(r.status() + " " + r.url().split("?")[0]);
    });
    for (const [name, path, selector] of [
      ["home", "/", "#hero .heroText"],
      ["catalog", "/#catalog", "#filters .card"],
      ["book", "/novel-14/", ".nv-title"],
      ["reader", "/novel-14-ch-33/", "#jump"],
      ["blogs", "/#blogs", ".nv-featured"],
      ["community", "/#community", "#nvTopics"],
      ["rating", "/#rating", ".nv-rank"],
    ]) {
      await p.goto(path, { waitUntil: "commit" });
      await p.waitForSelector(selector);
      console.log("rendered", name);
      await p.evaluate(async () => {
        await Promise.race([
          new Promise((res) => setTimeout(res, 12000)),
          document.fonts.ready,
        ]);
        await Promise.race([
          new Promise((res) => setTimeout(res, 14000)),
          Promise.all(
            [...document.querySelectorAll("main img")]
              .filter((x) => x.getBoundingClientRect().top < 1100)
              .map((x) => x.decode().catch(() => {})),
          ),
        ]);
      });
      console.log(
        name,
        await p
          .locator("main")
          .innerText()
          .then((x) => x.slice(0, 68).replaceAll("\n", " ")),
      );
      for (const width of [1440, 390, 320]) {
        await p.setViewportSize({ width, height: width > 400 ? 940 : 844 });
        await p.waitForTimeout(300);
        if (width !== 320)
          await p.screenshot({
            path: `${out}/${name}${width < 400 ? "-mobile" : ""}.png`,
          });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 2,
          ),
          name + " " + width,
        );
      }
      if (name === "catalog")
        console.log("books", await p.locator("#filters .card").count());
      await p.setViewportSize({ width: 1440, height: 940 });
    }
    console.log("errors", errors.slice(0, 8));
    assert(!errors.length);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
