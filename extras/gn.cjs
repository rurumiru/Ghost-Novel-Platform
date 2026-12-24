const {
  db,
  ghost,
  run,
  get,
  all,
  check,
  str,
  int,
  post,
  origin,
  role,
  atomic,
} = require("./store.cjs");
const crypto = require("node:crypto"),
  path = require("node:path");
const defs = require("./weights.json");
const snapshot = !!process.env.GN_PRIVATE;
const local =
  !snapshot &&
  process.env.GN_DEV === "1" &&
  process.env.NODE_ENV === "development" &&
  origin === "http://127.0.0.1:2368";
const roles = {
  author: "Автор блога",
  reader: "Читатель",
  plus: "Читатель Plus",
  translator: "Переводчик",
  editor: "Редактор",
  proofreader: "Корректор",
  beta_reader: "Бета-ридер",
  qc: "Контроль качества",
  lead: "Руководитель",
};
db.exec(
  "CREATE TABLE IF NOT EXISTS options(k TEXT PRIMARY KEY,v TEXT);CREATE TABLE IF NOT EXISTS bios(uid TEXT PRIMARY KEY,about TEXT);CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor TEXT,action TEXT,at INTEGER);CREATE TABLE IF NOT EXISTS incidents(id INTEGER PRIMARY KEY,actor TEXT,chapter TEXT,kind TEXT,at INTEGER);CREATE INDEX IF NOT EXISTS incidents_actor ON incidents(actor,at);CREATE TABLE IF NOT EXISTS ratings(uid TEXT,book TEXT,stars INTEGER,at INTEGER,PRIMARY KEY(uid,book));CREATE TABLE IF NOT EXISTS baseline(kind,item,score,monthly,trend,points,components,PRIMARY KEY(kind,item));CREATE TABLE IF NOT EXISTS markers(uid TEXT,item TEXT,at INTEGER,PRIMARY KEY(uid,item));",
);
db.exec(
  "CREATE TABLE IF NOT EXISTS activity(uid,item,at,PRIMARY KEY(uid,item)); CREATE TABLE IF NOT EXISTS traces(code PRIMARY KEY, actor, chapter, at); CREATE INDEX IF NOT EXISTS traces_at ON traces(at); CREATE TABLE IF NOT EXISTS restrictions(actor PRIMARY KEY,untilMs);",
);
db.exec(
  "CREATE TABLE IF NOT EXISTS authors(name TEXT PRIMARY KEY,about TEXT,uid TEXT);CREATE TABLE IF NOT EXISTS blog_images(id INTEGER PRIMARY KEY,image TEXT);CREATE INDEX IF NOT EXISTS variants_user ON variants(uid);",
);
const defaults = {
  hero: "",
  notice: "",
  openApplications: true,
  publicProfiles: true,
  shield: snapshot ? "strong" : "basic",
  maxReads: 60,
  copyLimit: 3,
  quoteLimit: 30,
  watermark: true,
  blogs: true,
  messages: true,
  reviews: true,
  plusCost: 299,
  graceDays: 3,
  remindDays: 3,
  plusPremium: false,
  weights: Object.fromEntries(Object.entries(defs).map(([k, v]) => [k, v[0]])),
};
const settings = () => ({
  ...defaults,
  ...JSON.parse(get("SELECT v FROM options WHERE k='site'")?.v || "{}"),
});
function admin(u, op, d) {
  check(u.admin);
  if (op === "configure") {
    const next = settings();
    if (d.series) {
      const p = post(d.series, "book");
      check(["off", "basic", "strong", "max", "inherit"].includes(d.shield));
      if (d.shield === "inherit")
        run("DELETE FROM options WHERE k=?", p.series);
      else
        run("INSERT OR REPLACE INTO options VALUES(?,?)", p.series, d.shield);
    } else {
      for (const [k, v] of Object.entries(d)) {
        if (k === "hero" || k === "notice") {
          if (k === "hero" && v) post(v, "book");
          check(typeof v === "string" && v.length <= 250);
          next[k] = v;
        } else if (k === "weights") {
          for (const [id, n] of Object.entries(v))
            if (Object.hasOwn(defs, id)) {
              check(
                Number.isFinite(+n) && n >= 0 && n <= 100000,
                "Проверьте вес",
                400,
              );
              next.weights[id] = +n;
            }
        } else if (k === "shield") {
          check(["off", "basic", "strong", "max"].includes(v));
          next.shield = v;
        } else if (typeof defaults[k] === "boolean") next[k] = v === true;
        else if (typeof defaults[k] === "number")
          next[k] = int(v, k === "graceDays" ? 0 : 1, 100000);
      }
      run(
        "INSERT OR REPLACE INTO options VALUES('site',?)",
        JSON.stringify(next),
      );
    }
    run(
      "INSERT INTO audit(actor,action,at) VALUES(?,?,?)",
      u.uid,
      "Настройки · " + Object.keys(d).join(", "),
      Date.now(),
    );
  }
  return {
    recent: all(
      "SELECT i.actor,i.kind,i.at,i.chapter,r.untilMs FROM incidents i LEFT JOIN restrictions r USING(actor) WHERE i.kind!='read' ORDER BY i.at DESC LIMIT 25",
    ),
    config: settings(),
    defs,
    overrides: all("SELECT k,v FROM options WHERE k!='site'").map((x) => ({
      ...x,
      book: require("./team.cjs").bookFor(x.k)?.id,
    })),
    log: all("SELECT * FROM audit ORDER BY id DESC LIMIT 25"),
    events: all(
      "SELECT kind,count(*) n FROM incidents WHERE at>? GROUP BY kind",
      Date.now() - 86400000,
    ),
    uptime: Math.round(process.uptime()),
    memory: Math.round(process.memoryUsage().rss / 1048576),
    members: ghost.prepare("SELECT count(*) n FROM members").get().n,
    chapters: get("SELECT count(*) n FROM gates").n,
  };
}
function dev(req, res, d) {
  check(
    local &&
      ["127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress) &&
      !req.headers["x-forwarded-for"] &&
      !req.headers.forwarded,
  );
  if (d.role === "exit") {
    res.clearCookie("gn_demo", { path: "/ghost/api/admin/er" });
    return;
  }
  check(Object.hasOwn(roles, d.role));
  const uid = "demo-" + d.role;
  atomic(() => {
    const created = run(
      "INSERT OR IGNORE INTO people(uid,name,coins,untilMs) VALUES(?,?,500,?)",
      uid,
      roles[d.role] + " · DEV",
      d.role === "plus" ? Date.now() + 30 * 86400000 : 0,
    );
    if (created.changes)
      run(
        "INSERT INTO ledger(uid,delta,reason,ref,at,balance) VALUES(?,500,'Демо',?,?,500)",
        uid,
        uid,
        Date.now(),
      );
    if (!["reader", "plus", "author"].includes(d.role)) {
      const list = ghost
        .prepare(
          "SELECT t.tag_id id FROM posts p JOIN posts_tags t ON p.id=t.post_id AND t.sort_order=0 WHERE p.slug IN ('novel-14','novel-18')",
        )
        .all();
      for (const x of list)
        run("INSERT OR REPLACE INTO team VALUES(?,?,?,1)", x.id, uid, d.role);
    }
  });
  res.cookie("gn_demo", d.role, {
    secure: origin.startsWith("https:"),
    httpOnly: true,
    sameSite: "strict",
    path: "/ghost/api/admin/er",
    maxAge: 86400000,
  });
}
function identity(req) {
  if (
    !local ||
    req.headers["x-forwarded-for"] ||
    req.headers.forwarded ||
    !["127.0.0.1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress)
  )
    return;
  const id = req.headers.cookie?.match(/(?:^|; *)gn_demo=(\w+)/)?.[1];
  if (
    Object.hasOwn(roles, id) &&
    get("select 1 from people where uid=?", "demo-" + id)
  )
    return { uid: "demo-" + id, admin: false, dev: id };
}
const keys = new Map();
function actor(u) {
  return crypto
    .createHash("sha256")
    .update(u.uid || "guest" + u.device)
    .digest("hex")
    .slice(0, 12);
}
function device(req, res) {
  const current = req.headers.cookie?.match(
    /(?:^|; *)gn_device=([0-9a-f]{32})/,
  )?.[1];
  if (current) return current;
  const id = crypto.randomBytes(16).toString("hex");
  res.cookie("gn_device", id, {
    secure: origin.startsWith("https:"),
    httpOnly: true,
    sameSite: "strict",
    path: "/ghost/api/admin/er",
    maxAge: 2592000000,
  });
  return id;
}
function note(u, c, kind) {
  check(
    !get(
      "SELECT 1 FROM restrictions WHERE actor=? AND untilMs>?",
      actor(u),
      Date.now(),
    ),
    "Чтение временно ограничено администрацией",
    429,
  );
  const now = Date.now(),
    a = actor(u),
    config = settings();
  const count = (type, ms) =>
    get(
      "SELECT count(*) n FROM incidents WHERE actor=? AND kind=? AND at>?",
      a,
      type,
      now - ms,
    ).n;
  check(count("block", 600000) === 0, "Чтение приостановлено на 10 минут", 429);
  if (kind === "quote")
    check(
      count("quote", 3600000) < config.quoteLimit,
      "Исчерпан лимит цитат",
      429,
    );
  run(
    "INSERT INTO incidents(actor,chapter,kind,at) VALUES(?,?,?,?)",
    a,
    c.id,
    kind,
    now,
  );
  if (
    count("read", 60000) > config.maxReads ||
    count("copy", 120000) >= config.copyLimit
  ) {
    run(
      "INSERT INTO incidents(actor,chapter,kind,at) VALUES(?,?,'block',?)",
      a,
      c.id,
      now,
    );
    check(false, "Превышен лимит. Сделайте перерыв на 10 минут.", 429);
  }
}
function protect(u, c, html) {
  const cfg = settings(),
    level = get("SELECT v FROM options WHERE k=?", c.series)?.v || cfg.shield;
  if (level === "off" || u.admin || role(u, c.series)) return { html };
  note(u, c, "read");
  const meta = {
    level,
    watermark: cfg.watermark ? "Ghost Novels · " + actor(u).slice(0, 8) : "",
  };
  if (level === "basic") return { html, ...meta };
  const index = require("./shield/index.json"),
    variant = index.variants[crypto.randomInt(index.variants.length)];
  const { fonts, map } = require("./shield/" + variant + ".json");
  const $ = require("./ghost-dep.cjs")("cheerio").load(
    html,
    null,
    false,
  );
  $.root()
    .find("*")
    .contents()
    .each((_, t) => {
      if (t.type === "text")
        t.data = Array.from(t.data, (ch) =>
          map[ch]
            ? String.fromCodePoint(map[ch][crypto.randomInt(map[ch].length)])
            : ch,
        ).join("");
    });
  if (cfg.watermark) {
    const code = crypto.randomBytes(12).toString("hex");
    run("INSERT INTO traces VALUES(?,?,?,?)", code, actor(u), c.id, Date.now());
    const stamp = encodeTrace(code);
    $("p").each((i, p) => {
      if (i % 8 === 0) $(p).append(stamp);
    });
  }
  const key = crypto.randomBytes(32),
    iv = crypto.randomBytes(12),
    token = crypto.randomBytes(24).toString("hex");
  const aes = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([
    aes.update($.html(), "utf8"),
    aes.final(),
    aes.getAuthTag(),
  ]).toString("base64");
  for (const [k, v] of keys) if (v.until < Date.now()) keys.delete(k);
  keys.set(token, {
    actor: actor(u),
    device: u.device,
    id: c.id,
    key,
    until: Date.now() + 120000,
  });
  return {
    ...meta,
    token,
    iv: iv.toString("base64"),
    data,
    fonts: { serif: fonts.serif, sans: fonts.sans },
  };
}
const signs = "\u200b\u200c\u200d\u2060";
const prefix = "\u2060\u200b\u2060\u200d";
function encodeTrace(code) {
  return (
    prefix +
    Array.from(
      code,
      (h) => signs[parseInt(h, 16) >> 2] + signs[parseInt(h, 16) & 3],
    ).join("")
  );
}
function policy(u, op, d) {
  check(u.admin);
  if (op === "trace") {
    const strPart = str(d.text, 500000).split(prefix)[1]?.slice(0, 48) || "";
    const code = Array.from(
      strPart.matchAll(/([\u200b-\u200d\u2060])([\u200b-\u200d\u2060])/gu),
      (m) => (signs.indexOf(m[1]) * 4 + signs.indexOf(m[2])).toString(16),
    ).join("");
    const result = get(
      "SELECT actor,chapter,at FROM traces WHERE code=?",
      code,
    );
    check(result, "Метка не найдена", 404);
    return { ...result, title: post(result.chapter, "chapter", true).title };
  }
  check(/^[0-9a-f]{12}$/.test(d.actor));
  const hours = int(d.hours, 0, 720);
  run(
    "INSERT OR REPLACE INTO restrictions VALUES(?,?)",
    d.actor,
    Date.now() + hours * 3600000,
  );
  run(
    "INSERT INTO audit(actor,action,at) VALUES(?,?,?)",
    u.uid,
    "Shield · " + d.actor + " · " + hours + " ч.",
    Date.now(),
  );
}
function shield(u, op, d) {
  const c = post(d.chapter);
  const gate = get("SELECT * FROM gates WHERE chapter=?", c.id);
  check(gate && require("./economy.cjs").access(u, c, gate) !== "locked");
  if (op === "copy") {
    note(u, c, "copy");
    return {};
  }
  if (op === "quote") {
    check(u.uid);
    note(u, c, "quote");
    const $ = require("./ghost-dep.cjs")("cheerio").load(gate.body);
    return {
      text: $("p")
        .eq(int(d.index, 0, 5000))
        .text()
        .slice(0, 340),
    };
  }
  const ticket = keys.get(d.token);
  check(
    ticket &&
      ticket.until > Date.now() &&
      ticket.actor === actor(u) &&
      ticket.device === u.device &&
      ticket.id === c.id,
    "Срок ключа истёк. Обновите главу.",
    403,
  );
  keys.delete(d.token);
  return { key: ticket.key.toString("base64") };
}
function catalog() {
  const rows = ghost
    .prepare(
      "SELECT p.id,p.title,p.slug,p.published_at,p.visibility,t.slug series,group_concat(k.name,char(31)) labels FROM posts p JOIN posts_tags pt ON pt.post_id=p.id AND pt.sort_order=0 JOIN tags t ON t.id=pt.tag_id JOIN posts_tags kt ON kt.post_id=p.id JOIN tags k ON k.id=kt.tag_id WHERE p.status='published' AND p.type='post' GROUP BY p.id HAVING sum(k.slug='hash-chapter')>0 ORDER BY p.published_at DESC,p.id DESC",
    )
    .all();
  return rows.map((p) => ({
    id: p.id,
    title: p.title,
    link: "/" + p.slug + "/",
    series: p.series,
    time:
      typeof p.published_at === "number"
        ? p.published_at
        : Date.parse(p.published_at.replace(" ", "T") + "Z"),
    tags: p.labels.split("\x1f").filter((t) => /^(Порядок |Том )/.test(t)),
    access: String(p.visibility === "public"),
    chapter: true,
  }));
}
module.exports = {
  policy,
  settings,
  dev,
  identity,
  admin,
  protect,
  shield,
  device,
  catalog,
  local,
  roles,
  snapshot,
};
