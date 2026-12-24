"use strict";
// Keep the extension's synchronous read interface inside short SQLite transactions.
// A dedicated worker owns the MySQL connection. All writes still use Ghost Admin.
const {
  Worker,
  isMainThread,
  MessageChannel,
  workerData,
  receiveMessageOnPort,
} = require("node:worker_threads");
if (!isMainThread) {
  const mysql = require("./ghost-dep.cjs")("mysql2/promise");
  const pool = mysql.createPool({
    host: process.env.GN_MYSQL_HOST,
    port: Number(process.env.GN_MYSQL_PORT || 3306),
    user: process.env.GN_MYSQL_USER,
    password: process.env.GN_MYSQL_PASSWORD,
    database: process.env.GN_MYSQL_DATABASE,
    serverPublicKey:process.env.GN_DOCKER==="1"?require("node:fs").readFileSync(process.env.GN_DATA+"/db-public.pem","utf8"):undefined,
    connectionLimit: 2,
    charset: "utf8mb4",
    dateStrings: true,
    connectTimeout: 4000,
  });
  workerData.on("message", async ({ sql, params, notify, result }) => {
    try {
      const [rows] = await pool.execute({ sql, timeout: 6000 }, params);
      result.postMessage({ rows });
    } catch (err) {
      result.postMessage({ error: err.code || "query failed" });
    } finally {
      result.close();
      Atomics.store(notify, 0, 1);
      Atomics.notify(notify, 0);
    }
  });
} else {
  for (const key of [
    "GN_MYSQL_HOST",
    "GN_MYSQL_USER",
    "GN_MYSQL_PASSWORD",
    "GN_MYSQL_DATABASE",
  ])
    if (!process.env[key]) throw Error(key + " required");
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(__filename, {
    workerData: port2,
    transferList: [port2],
  });
  worker.on("error", (e) => {
    console.error("MySQL reader failed", e.code);
    process.exit(1);
  });
  module.exports = {
    prepare(query) {
      if (!/^\s*SELECT\s/i.test(query))
        throw Error("Read-only Ghost connection");
      const sql = query
        .replace(
          "group_concat(k.name,char(31))",
          "GROUP_CONCAT(k.name ORDER BY kt.sort_order SEPARATOR 0x1f)",
        )
        .replace("GROUP BY p.id HAVING", "GROUP BY p.id,t.slug HAVING")
        .replace(
          "DISTINCT p.id,p.title,p.slug,t.tag_id series",
          "DISTINCT p.id,p.title,p.slug,t.tag_id series,p.published_at",
        );
      function all(...params) {
        const notify = new Int32Array(new SharedArrayBuffer(4));
        const channel = new MessageChannel();
        port1.postMessage({ sql, params, notify, result: channel.port2 }, [
          channel.port2,
        ]);
        Atomics.wait(notify, 0, 0, 9500);
        const answer = receiveMessageOnPort(channel.port1)?.message;
        channel.port1.close();
        if (!answer?.rows)
          throw Error("Ghost MySQL: " + (answer?.error || "timeout"));
        return answer.rows;
      }
      return { all, get: (...args) => all(...args)[0] };
    },
  };
}
