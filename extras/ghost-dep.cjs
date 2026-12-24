const path = require("node:path");
const ghostRoot =
  process.env.GN_GHOST_ROOT || path.resolve(__dirname, "../cms/package");
const dependency = require("node:module").createRequire(
  path.join(ghostRoot, "package.json"),
);
module.exports = dependency;
