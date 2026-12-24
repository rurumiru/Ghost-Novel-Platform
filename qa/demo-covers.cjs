const { chromium } = require("playwright-core"),
  fs = require("fs"),
  { pathToFileURL } = require("url");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const page = await browser.newPage({
      viewport: { width: 520, height: 780 },
    });
    const data = require("../demo/posts.json"),
      backgrounds = [
        "night-watch.png",
        "0d69f13c5a808ec9b819.webp",
        "ink-blade",
        "starry-night",
        "arcane",
        "5a5083a1a24fd679caec.webp",
        "sakura",
        "blood-moon",
        "8f3e26b3e5d922daa00a.webp",
        "maple",
        "ink-rogue",
        "ink-mountains",
        "aurora",
        "elven-forest",
      ];
    const asset = pathToFileURL("theme/assets/").href + "/",
      demo = pathToFileURL("demo/images/").href + "/";
    await page.goto(pathToFileURL("theme/assets/base.css").href);
    for (const [i, p] of data
      .filter((x) => x.tags.includes("#book"))
      .entries()) {
      const background = backgrounds[i];
      await page.setContent(`<meta charset="utf-8"><link rel="stylesheet" href="${asset}base.css"><style>
*{box-sizing:border-box}body{margin:0;color:white;background:#09101c;overflow:hidden;font-family:"Golos Text"}
article{position:relative;display:flex;flex-direction:column;justify-content:space-between;width:520px;height:780px;padding:48px 45px;text-align:center;isolation:isolate}
.wall,.shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${[83, 68, 64, 68, 55, 72, 65, 58, 77, 50, 53, 60, 55, 58][i]}% center;z-index:-2}
.shade{z-index:-1;background:linear-gradient(#0508189e,transparent 28%,transparent 34%,#060814b0 61%,#060814ec)}
.line{position:absolute;inset:21px;border:1px solid #fff9;border-radius:4px}small{font-size:15px;letter-spacing:5px;font-weight:600}
h1{font:650 ${p.title.length > 28 ? 44 : 49}px/1.13 Literata;letter-spacing:-.03em;text-wrap:balance;margin:18px 0 30px;text-shadow:0 2px 14px #0006}
.author{text-transform:uppercase;letter-spacing:4px;font-size:19px;color:#fff9db}
div.hr{margin:auto;display:flex;align-items:center;gap:12px;width:62%;font-size:24px;color:#fff3cd}
.hr:before,.hr:after{content:"";flex:1;height:1px;background:currentColor}
</style><article><img class="wall" src="${background.includes(".") ? demo + background : asset + "preset-" + background + ".webp"}"><div class="shade"></div><div class="line"></div><small>GHOST NOVELS</small><section><div class="hr">✦</div><h1></h1><div class="author"></div></section></article>`);
      await page.locator("h1").evaluate((h, t) => (h.textContent = t), p.title);
      await page
        .locator(".author")
        .evaluate((h, t) => (h.textContent = t), p.tags[2].slice(7));
      await page.evaluate(async () => {
        await document.fonts.ready;
        await document.querySelector("img").decode();
      });
      if (
        await page
          .locator("h1")
          .evaluate((e) => e.scrollWidth > e.clientWidth + 1)
      )
        throw Error(p.slug + " overflow");
      p.feature_image = p.slug + ".jpg";
      await page.screenshot({
        path: "demo/images/" + p.feature_image,
        quality: 91,
      });
    }
    fs.writeFileSync("demo/posts.json", JSON.stringify(data, null, 2));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
