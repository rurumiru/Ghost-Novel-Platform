const { check, str } = require("./store.cjs");
const { load } = require("./ghost-dep.cjs")("cheerio");
const yauzl = require("yauzl");
function unzip(buf) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(buf, { lazyEntries: true }, (error, z) => {
      if (error) return reject(error);
      let size = 0;
      const files = new Map();
      z.on("error", reject)
        .on("end", () => resolve(files))
        .on("entry", (e) => {
          if ((size += e.uncompressedSize) > 8e6 || z.entryCount > 600) {
            z.close();
            return reject(new Error("archive size"));
          }
          if (!/\.(txt|md|x?html?|opf|xml)$/i.test(e.fileName))
            return z.readEntry();
          z.openReadStream(e, (error, s) => {
            if (error) return reject(error);
            const chunks = [];
            s.on("error", reject)
              .on("data", (x) => chunks.push(x))
              .on("end", () => {
                files.set(e.fileName, Buffer.concat(chunks).toString("utf8"));
                z.readEntry();
              });
          });
        });
      z.readEntry();
    });
  });
}
function text(html) {
  const $ = load(html);
  $("script,style,head,nav").remove();
  $("p,br,li,h1,h2,h3,div").after("\n");
  return $("body").text().trim();
}
module.exports = async (d) => {
  const name = str(d.name, 250),
    buf = Buffer.from(str(d.data, 1800000), "base64");
  let files = new Map([[name, buf.toString("utf8")]]);
  if (/\.(epub|docx|zip)$/i.test(name)) {
    try {
      files = await unzip(buf);
    } catch {
      check(false, "Архив повреждён или слишком велик", 400);
    }
    if (/\.docx$/i.test(name)) {
      const $ = load(files.get("word/document.xml") || "", { xmlMode: true });
      files = new Map([
        [
          name + ".txt",
          $("w\\:p")
            .map((_, p) => $(p).find("w\\:t").text())
            .get()
            .join("\n"),
        ],
      ]);
    }
    if (/\.epub$/i.test(name)) {
      const opf = [...files.keys()].find((k) => /\.opf$/i.test(k));
      check(opf, "Нет описания EPUB", 400);
      const $ = load(files.get(opf), { xmlMode: true }),
        path = require("node:path").posix,
        ordered = new Map();
      $("itemref").each((_, e) => {
        const href = $("item")
          .filter((_, it) => it.attribs.id === e.attribs.idref)
          .attr("href");
        if (href) {
          const key = path.join(path.dirname(opf), decodeURIComponent(href));
          if (files.has(key)) ordered.set(key, files.get(key));
        }
      });
      if (ordered.size) files = ordered;
    }
  }
  const list = [];
  for (let [file, body] of files) {
    if (!/\.(txt|md|x?html?)$/i.test(file)) continue;
    if (/\.md$/i.test(file)) body = (await import("marked")).marked.parse(body);
    if (!/\.txt$/i.test(file)) body = text(body);
    for (const part of body
      .replace(/\r/g, "")
      .split(/(?=^(?:Глава|Chapter)\s+\d+)/gim)) {
      const lines = part
        .trim()
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);
      if (!lines.length) continue;
      const title =
        lines.length > 1 && lines[0].length <= 150
          ? lines.shift()
          : file.split("/").pop().split(".")[0];
      list.push({ title, body: lines.join("\n") });
    }
  }
  check(list.length && list.length <= 150, "Выберите от 1 до 150 глав", 400);
  return list;
};
