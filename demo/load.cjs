"use strict";
const GhostAdminAPI = require("@tryghost/admin-api"),
  path = require("node:path"),
  fs = require("node:fs");
const entries = require("./posts.json");
const file = (name) => path.join(__dirname, "images", path.basename(name));
(async () => {
  const used = new Set();
  for (const post of entries) {
    if (
      used.has(post.slug) ||
      !post.tags.includes("#gn-demo") ||
      !post.title ||
      !post.html
    )
      throw Error("Invalid demo post " + post.slug);
    used.add(post.slug);
    for (const name of [post.feature_image, post.og_image])
      if (name && !fs.existsSync(file(name)))
        throw Error("Missing file " + name);
  }
  if (process.argv.includes("--check"))
    return console.log(entries.length, "demo posts OK");
  const { GHOST_URL: url, GHOST_ADMIN_KEY: key } = process.env;
  if (!url || !key || !process.argv.includes("--publish"))
    throw Error(
      "Set GHOST_URL, GHOST_ADMIN_KEY and pass --publish to publish demo content.",
    );
  const origin = new URL(url);
  if (
    origin.origin !== url ||
    !(
      origin.protocol === "https:" ||
      ["localhost", "127.0.0.1"].includes(origin.hostname)
    )
  )
    throw Error(
      "Use an HTTPS site origin without a trailing slash, or localhost.",
    );
  const api = new GhostAdminAPI({ url, key, version: "v6.0" });
  const existing = new Map();
  for (let page = 1; page;) {
    const posts = await api.posts.browse({
      limit: 100,
      page,
      include: "tags",
      filter: "status:[draft,published,scheduled]",
    });
    for (const p of posts) existing.set(p.slug, p);
    page = posts.meta.pagination.next;
  }
  for (const p of entries) {
    const hit = existing.get(p.slug);
    if (hit && !hit.tags.some((t) => t.slug === "hash-gn-demo"))
      throw Error("Slug already used by another post: " + p.slug);
  }
  for (const original of entries) {
    if (existing.has(original.slug)) continue;
    const post = {
      ...original,
      status: "published",
      tags: original.tags.map((name) => ({ name })),
    };
    for (const key of ["feature_image", "og_image"])
      if (post[key])
        post[key] = (await api.images.upload({ file: file(post[key]) })).url;
    const saved = await api.posts.add(post, { source: "html" });
    console.log("Published", saved.slug);
  }
})().catch((err) => {
  console.error(err.message);
  process.exitCode = 1;
});
