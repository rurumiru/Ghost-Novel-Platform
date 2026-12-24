const path = require("node:path");
const Database = require("./ghost-dep.cjs")("better-sqlite3");
const data =
  process.env.GN_DATA || path.join(__dirname, "../cms/package/content/data");
const db = new Database(path.join(data, "novels.db"));
const ghost = process.env.GN_MYSQL_HOST
  ? require("./mysql-reader.cjs")
  : new Database(path.join(data, "ghost-dev.db"), { readonly: true });
db.pragma("journal_mode = WAL");
db.exec("CREATE TABLE IF NOT EXISTS migrations(id INTEGER PRIMARY KEY)");
if (!db.prepare("SELECT 1 FROM migrations WHERE id=1").get())
  db.transaction(() =>
    db.exec(
      require("fs").readFileSync(path.join(__dirname, "schema.sql"), "utf8"),
    ),
  )();
const run = (s, ...args) => db.prepare(s).run(...args);
const get = (s, ...args) => db.prepare(s).get(...args);
const all = (s, ...args) => db.prepare(s).all(...args);
const atomic = (fn) => db.transaction(fn).immediate();
if (!get("SELECT 1 FROM migrations WHERE id=2"))
  atomic(() => {
    db.exec(`
  CREATE TABLE plus_reads(uid TEXT,chapter TEXT,period INTEGER,at INTEGER,PRIMARY KEY(uid,chapter,period));
  CREATE TABLE releases(chapter TEXT PRIMARY KEY);
  CREATE INDEX sync_item ON sync(kind,item);
  CREATE INDEX alerts_owner ON alerts(uid,id);
  CREATE INDEX ledger_owner ON ledger(uid,id);
  CREATE INDEX variants_segment ON variants(segment);
  INSERT INTO migrations VALUES(2);`);
    for (const p of ghost
      .prepare("SELECT id FROM posts WHERE status='published'")
      .all())
      run("INSERT OR IGNORE INTO releases VALUES(?)", p.id);
  });
function check(ok, msg = "Доступ запрещён", status = 403) {
  if (!ok) throw Object.assign(new Error(msg), { http: status });
}
function str(s, n = 5000) {
  check(
    typeof s === "string" && s.trim() && s.length <= n,
    "Проверьте текст и длину поля",
    400,
  );
  return s.trim();
}
function int(v, min = 1, max = 1000000) {
  const n = Number(v);
  check(
    Number.isSafeInteger(n) && n >= min && n <= max,
    "Недопустимое число",
    400,
  );
  return n;
}
const query = ghost.prepare(
  "SELECT p.id,p.title,p.slug,p.status,p.visibility,p.html,p.plaintext,p.updated_at,t.id series,t.name seriesName,kind.slug kind FROM posts p JOIN posts_tags pt ON pt.post_id=p.id AND pt.sort_order=0 JOIN tags t ON t.id=pt.tag_id JOIN posts_tags kt ON kt.post_id=p.id JOIN tags kind ON kind.id=kt.tag_id AND kind.slug IN ('hash-chapter','hash-book') WHERE p.id=? AND p.type='post'",
);
function post(id, kind = "chapter", draft = false) {
  const p = query.get(str(id, 32));
  check(
    p && p.kind === "hash-" + kind && (draft || p.status === "published"),
    "Запись недоступна",
    404,
  );
  return p;
}
const origin = process.env.GN_ORIGIN || "http://127.0.0.1:2368";
async function ghostApi(cookie, route, body) {
  const res = await fetch(origin + route, {
    headers: { cookie, origin, "Content-Type": "application/json" },
    method: body ? "PUT" : "GET",
    body: body && JSON.stringify(body),
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (body)
    check(
      res.ok,
      "Ghost отклонил изменения. Обновите страницу и проверьте запись.",
      409,
    );
  return res.ok && res.status !== 204 ? res.json() : null;
}
async function account(cookie) {
  const [member, staff] = await Promise.all([
    cookie.includes("ghost-members-ssr=")
      ? ghostApi(cookie, "/members/api/member/")
      : null,
    cookie.includes("ghost-admin-api-session=")
      ? ghostApi(cookie, "/ghost/api/admin/users/me/?include=roles")
      : null,
  ]);
  const user = staff?.users?.[0];
  const admin = !!user?.roles?.some((r) =>
    ["Owner", "Administrator"].includes(r.name),
  );
  const profile = member?.uuid
    ? ghost.prepare("SELECT id,name FROM members WHERE uuid=?").get(member.uuid)
    : null;
  const uid = user ? "staff-" + user.id : profile?.id || null;
  if (uid)
    run(
      "INSERT OR IGNORE INTO people(uid,name) VALUES(?,?)",
      uid,
      user?.name ||
        profile?.name?.slice(0, 40) ||
        (profile ? "Читатель " + uid.slice(-6) : user.name),
    );
  return { uid, admin, cookie, staff: user?.id };
}
const notify = (uid, text, href = "/#cabinet") =>
  run(
    "INSERT INTO alerts(uid,body,href,at) VALUES(?,?,?,?)",
    uid,
    text,
    href,
    Date.now(),
  );
const person = (id) => {
  const p = get("SELECT uid,name FROM people WHERE uid=?", str(id, 48));
  check(p, "Участник не найден", 404);
  return p;
};
const role = (u, series) =>
  u.admin
    ? "lead"
    : u.uid &&
      get(
        "SELECT role FROM team WHERE uid=? AND series=? AND accepted=1",
        u.uid,
        series,
      )?.role;
module.exports = {
  db,
  ghost,
  run,
  get,
  all,
  atomic,
  check,
  str,
  int,
  post,
  origin,
  ghostApi,
  account,
  notify,
  person,
  role,
};
