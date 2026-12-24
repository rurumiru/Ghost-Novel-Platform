"use strict";
// Optional sidecar for self-hosted, same-origin Ghost 6 / SQLite or MySQL 8.
const path = require("node:path"),
  fs = require("node:fs");
function create() {
  for (const key of ["GN_GHOST_ROOT", "GN_DATA", "GN_ORIGIN"])
    if (!process.env[key]) throw Error(key + " is required");
  const { GN_DATA, GN_GHOST_ROOT, GN_ORIGIN } = process.env;
  const url = new URL(GN_ORIGIN);
  if (
    url.origin !== GN_ORIGIN ||
    !(
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname))
    )
  )
    throw Error(
      "Expected an HTTPS origin or local HTTP with no trailing slash",
    );
  if (!path.isAbsolute(GN_DATA) || !path.isAbsolute(GN_GHOST_ROOT))
    throw Error("Use absolute paths");
  if (
    !process.env.GN_MYSQL_HOST &&
    !fs.existsSync(path.join(GN_DATA, "ghost-dev.db"))
  )
    throw Error("Ghost SQLite database missing");
  if (!/^6\./.test(require(path.join(GN_GHOST_ROOT, "package.json")).version))
    throw Error("Only Ghost 6 supported");
  process.env.GN_DEV = "0";
  const app = require("./ghost-dep.cjs")("express")();
  app.disable("x-powered-by");
  app.use("/ghost/api/admin/er", require("./router.cjs"));
  return app;
}
if (require.main === module) {
  const port = Number(process.env.GN_PORT || 2373);
  if (!Number.isInteger(port) || port < 1024 || port > 65535)
    throw Error("Invalid GN_PORT");
  create().listen(
    port,
    process.env.GN_DOCKER === "1" ? "0.0.0.0" : "127.0.0.1",
    () => console.log("Ghost Novels API listening on port " + port),
  );
}
module.exports = create;
