const express = require("./ghost-dep.cjs")("express");
const sanitize = require("sanitize-html");
const {
  run,
  get,
  all,
  atomic,
  check,
  str,
  int,
  post,
  origin,
  account,
  notify,
  person,
  role,
  ghost,
} = require("./store.cjs");
const money = require("./economy.cjs"),
  team = require("./team.cjs");
const router = express.Router();
const chapterDrafts = require("./chapter-drafts.cjs");
const gn = require("./gn.cjs");
require("./store.cjs").db.exec(
  "CREATE TABLE IF NOT EXISTS profile_art(uid TEXT PRIMARY KEY REFERENCES people(uid),cover TEXT NOT NULL,avatar TEXT NOT NULL)",
);
const covers = [
  "ink-mountains",
  "maple",
  "blood-moon",
  "ink-blade",
  "ink-rogue",
  "sakura",
  "starry-night",
  "aurora",
  "arcane",
  "elven-forest",
  "night-watch",
];

if (gn.local) require("./journal.cjs")();
router.get("/health", (_req, res) => {
  const ready =
    ghost.prepare("SELECT count(*) n FROM posts").get().n >= 0 &&
    get("select count(*) n from migrations").n > 0;
  res.status(ready ? 200 : 503).json({ ready });
});
router.get("/fonts/:file", (req, res) => {
  if (!/^[a-f0-9]{16}\.woff2$/.test(req.params.file))
    return res.sendStatus(404);
  res.sendFile(require("path").join(__dirname, "shield", req.params.file));
});

const clock = () => {
  try {
    money.sweep();
    run("DELETE FROM incidents WHERE at<?", Date.now() - 30 * 86400000);
    run("DELETE FROM traces WHERE at<?", Date.now() - 90 * 86400000);
    atomic(() => {
      const fresh = ghost
        .prepare(
          "SELECT p.id,p.title,p.slug,t.tag_id series FROM posts p JOIN posts_tags t ON t.post_id=p.id AND t.sort_order=0 JOIN posts_tags k ON k.post_id=p.id JOIN tags g ON g.id=k.tag_id WHERE g.slug='hash-chapter' AND p.status='published'",
        )
        .all();
      const known = new Set(
        all("SELECT chapter FROM releases").map((x) => x.chapter),
      );
      for (const row of fresh) {
        if (known.has(row.id)) continue;
        run("INSERT OR IGNORE INTO releases VALUES(?)", row.id);
        const b = team.bookFor(row.series);
        if (!b) continue;
        for (const sub of all(
          "SELECT uid,value FROM sync WHERE kind='library' AND item=?",
          b.id,
        )) {
          if (["Читаю", "В планах", "Отложено"].includes(JSON.parse(sub.value)))
            notify(sub.uid, b.title + " · " + row.title, "/" + row.slug + "/");
        }
      }
    });
  } catch (err) {
    console.error("ER: Plus", err.message);
  }
};
setInterval(clock, 60000).unref();
function state(u, d) {
  const id = u.uid,
    me = id && money.describe(id);
  const gates = {};
  const cfg = gn.settings();
  if (
    id &&
    d.chapter &&
    typeof d.chapter === "string" &&
    ghost
      .prepare("SELECT 1 FROM posts WHERE id=? AND status='published'")
      .get(d.chapter)
  )
    run(
      "INSERT OR REPLACE INTO markers VALUES(?,?,?)",
      id,
      d.chapter,
      Date.now(),
    );
  for (const g of all("SELECT chapter,mode,rev,price,freeAt FROM gates")) {
    if (
      g.chapter !== d.chapter &&
      (g.mode === "free" || (g.freeAt && g.freeAt <= Date.now()))
    )
      continue;
    let c;
    try {
      c = post(g.chapter, "chapter", u.admin);
    } catch {
      continue;
    }
    const access = money.access(u, c, g);
    gates[c.id] = { ...g, access };
    if (d.chapter === c.id && access !== "locked") {
      if (access === "plus")
        run(
          "INSERT OR IGNORE INTO plus_reads SELECT uid,?,id,? FROM periods WHERE uid=? AND refunded=0 ORDER BY id DESC LIMIT 1",
          c.id,
          Date.now(),
          id,
        );
      const html = get("SELECT body FROM gates WHERE chapter=?", c.id).body;
      const clean = sanitize(html, {
        allowedTags: [
          ...sanitize.defaults.allowedTags,
          "img",
          "figure",
          "figcaption",
        ],
        allowedAttributes: {
          a: ["href", "title"],
          img: ["src", "alt", "width", "height"],
        },
      });
      Object.assign(gates[c.id], gn.protect(u, c, clean));
    }
  }
  const ranks = all(
    "SELECT uid,name,points,untilMs,renew,avatar FROM people LEFT JOIN profile_art USING(uid) ORDER BY points DESC,name",
  ).map((p) => ({
    uid: p.uid,
    name: p.name,
    avatar: p.avatar,
    points: p.points,
    plus: money.plus(p),
    level: Math.min(100, 1 + Math.floor(Math.sqrt(p.points / 10))),
  }));
  const rating = all(
    "SELECT book,round(avg(stars),2) score,count(*) n FROM reviews WHERE hidden=0 GROUP BY book ORDER BY score DESC,n DESC",
  );
  return {
    hero: cfg.hero,
    notice: cfg.notice,
    openApplications: cfg.openApplications,
    publicProfiles: cfg.publicProfiles,
    blogs: cfg.blogs,
    reviews: cfg.reviews,
    messages: cfg.messages,
    staff: !!u.staff,
    admin: u.admin,
    dev: u.dev,
    devRoles: gn.local ? gn.roles : null,
    snapshot: gn.snapshot,
    combineNews: !gn.snapshot && !gn.local,
    inboxOnly: process.env.GN_INBOX_ONLY === "1",
    plusCost: cfg.plusCost,
    plusPremium: cfg.plusPremium,
    graceDays: cfg.graceDays,
    news: !cfg.blogs
      ? []
      : all(
          "SELECT id,uid,kind,item,substr(body,1,200) body,at,image FROM board LEFT JOIN blog_images USING(id) WHERE kind IN ('blog','news','guide') AND status!='hidden' ORDER BY at DESC LIMIT 100",
        ),
    me: me && { ...me, plus: money.plus(me) },
    gates,
    ranks,
    rating,
    sync: id ? all("SELECT kind,item,value,rev FROM sync WHERE uid=?", id) : [],
    unread: id
      ? get("SELECT count(*) n FROM messages WHERE recipient=? AND seen=0", id)
          .n
      : 0,
    alerts: id
      ? all("SELECT * FROM alerts WHERE uid=? ORDER BY id DESC LIMIT 60", id)
      : [],
    teams: id
      ? all("SELECT * FROM team WHERE uid=?", id).map((t) => ({
          ...t,
          book: team.bookFor(t.series),
        }))
      : [],
  };
}
function sync(u, d) {
  const uid = u.uid;
  const { kind, item, value } = d;
  const p = post(item, kind === "bookmarks" ? "chapter" : "book");
  let v = value;
  if (kind === "library")
    check(
      ["", "Читаю", "В планах", "Прочитано", "Отложено", "Брошено"].includes(v),
    );
  else if (kind === "history") {
    const c = post(v?.id);
    check(
      c.series === p.series &&
        money.access(u, c, get("SELECT * FROM gates WHERE chapter=?", c.id)) !==
          "locked",
    );
    v = {
      id: c.id,
      percent: int(v.percent, 0, 100),
      at: Date.now(),
      y: int(Math.round(v.y), 0, 100000000),
    };
    team.award(uid, "read:" + c.id, 1);
  } else check(kind === "bookmarks" && typeof v === "boolean");
  const old = get(
    "SELECT rev FROM sync WHERE uid=? AND kind=? AND item=?",
    uid,
    kind,
    item,
  );
  check(
    (old?.rev || 0) === d.rev,
    "Данные уже изменены на другом устройстве. Обновите страницу.",
    409,
  );
  run(
    "INSERT OR REPLACE INTO sync VALUES(?,?,?,?,?)",
    uid,
    kind,
    item,
    JSON.stringify(v),
    d.rev + 1,
  );
  if (kind === "library" && v)
    run(
      "INSERT OR IGNORE INTO activity VALUES(?,?,?)",
      uid,
      "shelf:" + item,
      Date.now(),
    );
  return { rev: d.rev + 1 };
}
function handle(u, op, d) {
  const id = u.uid;
  if (
    [
      "chapterList",
      "chapterDraft",
      "chapterSave",
      "chapterAdopt",
      "chapterShield",
    ].includes(op)
  )
    return chapterDrafts(u, op, d);
  if (op === "ranking") return require("./rating.cjs")();
  if (op === "catalog") return gn.catalog();
  if (op === "configure" || op === "admin") return gn.admin(u, op, d);
  if (op === "trace" || op === "restrict") return gn.policy(u, op, d);
  if (op === "writer" || op === "editWriter") {
    const name = str(d.name, 190);
    check(
      ghost.prepare("SELECT 1 FROM tags WHERE name=?").get("Автор: " + name),
    );
    if (op === "editWriter") {
      check(u.admin);
      const uid = d.uid ? person(d.uid).uid : null;
      run(
        "INSERT OR REPLACE INTO authors VALUES(?,?,?)",
        name,
        d.about ? str(d.about, 3000) : "",
        uid,
      );
      run(
        "INSERT INTO audit(actor,action,at) VALUES(?,?,?)",
        id,
        "Карточка автора · " + name,
        Date.now(),
      );
    }
    return (
      get("SELECT * FROM authors WHERE name=?", name) || { name, about: "" }
    );
  }
  if (op === "contributors") {
    check(gn.settings().publicProfiles);
    const published = new Set();
    return all("SELECT uid,role,series FROM team WHERE accepted=1 ORDER BY uid")
      .filter((t) => {
        if (!published.has(t.series) && team.bookFor(t.series))
          published.add(t.series);
        return published.has(t.series);
      })
      .map(({ uid, role }) => ({ uid, role }));
  }
  if (op === "profile") {
    check(
      u.admin || id === d.uid || gn.settings().publicProfiles,
      "Публичные профили отключены",
    );
    const p = person(d.uid);
    return {
      ...p,
      ...get("SELECT cover,avatar FROM profile_art WHERE uid=?", p.uid),
      authors: all("SELECT name FROM authors WHERE uid=?", p.uid).map(
        (x) => x.name,
      ),
      entries: gn.settings().blogs
        ? all(
            "SELECT id,uid,item,at,kind,substr(body,1,200) body,image FROM board LEFT JOIN blog_images USING(id) WHERE uid=? AND kind IN ('blog','news','guide') AND status!='hidden' ORDER BY at DESC LIMIT 100",
            p.uid,
          )
        : [],
      reviews: gn.settings().reviews
        ? all(
            "SELECT book,stars,body,at FROM reviews WHERE uid=? AND hidden=0 ORDER BY at DESC LIMIT 100",
            p.uid,
          )
        : [],
      about: get("SELECT about FROM bios WHERE uid=?", p.uid)?.about || "",
      works: all(
        "SELECT role,series FROM team WHERE uid=? AND accepted=1",
        p.uid,
      ).map((t) => ({ ...t, book: team.bookFor(t.series) })),
      versions: get("SELECT count(*) n FROM variants WHERE uid=?", p.uid).n,
    };
  }
  if (op === "bio") {
    check(id);
    if (d.cover !== undefined || d.avatar !== undefined) {
      check(
        covers.includes(d.cover) &&
          [
            "initial",
            "portrait",
            "ghost",
            "blade",
            "rogue",
            "moon",
            "sky",
            "forest",
          ].includes(d.avatar),
        "Выберите оформление из списка",
        400,
      );
      run(
        "INSERT INTO profile_art VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET cover=excluded.cover,avatar=excluded.avatar",
        id,
        d.cover,
        d.avatar,
      );
    }
    run("UPDATE people SET name=? WHERE uid=?", str(d.name, 40), id);
    run(
      "INSERT OR REPLACE INTO bios VALUES(?,?)",
      id,
      d.about === "" ? "" : str(d.about, 1000),
    );
    return;
  }
  if (op === "blogs" || op === "blog") {
    check(gn.settings().blogs);
    if (op === "blogs")
      return all(
        "SELECT * FROM board LEFT JOIN blog_images USING(id) WHERE kind IN ('blog','news','guide') AND status!='hidden' ORDER BY at DESC",
      );
    check(id);
    const title = str(d.item, 150),
      body = str(d.body, 20000);
    if (d.id) {
      check(
        run(
          "UPDATE board SET item=?,body=? WHERE id=? AND kind='blog' AND uid=? AND status!='hidden'",
          title,
          body,
          int(d.id),
          id,
        ).changes,
      );
      return { id: d.id };
    }
    return {
      id: run(
        "INSERT INTO board(uid,kind,item,body,at) VALUES(?,'blog',?,?,?)",
        id,
        title,
        body,
        Date.now(),
      ).lastInsertRowid,
    };
  }
  if (["send", "thread", "inbox", "block"].includes(op))
    check(gn.settings().messages, "Сообщения отключены");
  if (op === "review") check(gn.settings().reviews, "Рецензии отключены");
  if (op === "state") return state(u, d);
  if (op === "reviews") {
    const b = post(d.book, "book");
    return all(
      "SELECT r.*,p.name FROM reviews r JOIN people p USING(uid) WHERE book=? AND hidden=0 ORDER BY at DESC",
      b.id,
    );
  }
  if (op === "reactions") {
    const c = post(d.chapter);
    return all(
      "SELECT kind,count(*) n,max(uid=?) mine FROM reactions WHERE chapter=? GROUP BY kind",
      id,
      c.id,
    );
  }
  if (op === "board") {
    const showBlogs = gn.settings().blogs;
    return all(
      "SELECT b.*,p.name FROM board b JOIN people p USING(uid) WHERE status!='hidden' AND (kind NOT IN ('report','apply') OR uid=? OR ?=1) ORDER BY id DESC LIMIT 150",
      id,
      Number(u.admin),
    ).filter((t) => showBlogs || !["blog", "guide", "news"].includes(t.kind));
  }
  check(id, "Войдите в аккаунт", 401);
  switch (op) {
    case "projects": {
      const allowed = new Set(
        all("SELECT series FROM team WHERE uid=? AND accepted=1", id).map(
          (t) => t.series,
        ),
      );
      return ghost
        .prepare(
          "SELECT DISTINCT p.id,p.title,p.slug,t.tag_id series FROM posts p JOIN posts_tags t ON p.id=t.post_id AND t.sort_order=0 JOIN posts_tags pt ON pt.post_id=p.id JOIN tags k ON k.id=pt.tag_id WHERE k.slug='hash-book' AND p.status='published' AND p.type='post' ORDER BY p.published_at DESC",
        )
        .all()
        .filter((b) => u.admin || allowed.has(b.series))
        .map((b) => ({ id: b.id, title: b.title, link: "/" + b.slug + "/" }));
    }
    case "sync":
      return sync(u, d);
    case "rename":
      run("UPDATE people SET name=? WHERE uid=?", str(d.name, 40), id);
      return;
    case "seen":
      run("UPDATE alerts SET seen=1 WHERE uid=?", id);
      return;
    case "inbox":
      return {
        blocked: all("SELECT other FROM blocked WHERE uid=?", id),
        threads: all(
          "SELECT t.*,m.sender,m.at,substr(m.body,1,120) preview FROM (SELECT CASE WHEN sender=? THEN recipient ELSE sender END other,max(id) latest,sum(CASE WHEN recipient=? AND seen=0 THEN 1 ELSE 0 END) unread FROM messages WHERE sender=? OR recipient=? GROUP BY other) t JOIN messages m ON m.id=t.latest ORDER BY latest DESC",
          id,
          id,
          id,
          id,
        ),
      };
    case "thread":
    case "send":
    case "block": {
      const other = person(d.other).uid;
      check(other !== id);
      if (op === "block") {
        if (d.block)
          run("INSERT OR IGNORE INTO blocked VALUES(?,?)", id, other);
        else run("DELETE FROM blocked WHERE uid=? AND other=?", id, other);
        return;
      }
      if (op === "send") {
        check(
          !get(
            "SELECT 1 FROM blocked WHERE (uid=? AND other=?) OR (uid=? AND other=?)",
            id,
            other,
            other,
            id,
          ),
          "Диалог заблокирован",
        );
        run(
          "INSERT INTO messages(sender,recipient,body,at) VALUES(?,?,?,?)",
          id,
          other,
          str(d.body),
          Date.now(),
        );
      }
      const rows = all(
        "SELECT * FROM messages WHERE ((sender=? AND recipient=?) OR (sender=? AND recipient=?)) AND id<? ORDER BY id DESC LIMIT 80",
        id,
        other,
        other,
        id,
        d.before ? int(d.before, 1, 1e12) : 1e12,
      );
      if (rows.length)
        run(
          "UPDATE messages SET seen=1 WHERE sender=? AND recipient=? AND id BETWEEN ? AND ?",
          other,
          id,
          rows.at(-1).id,
          rows[0].id,
        );
      return rows.reverse();
    }
    case "review": {
      const b = post(d.book, "book");
      check(
        !get(
          "SELECT 1 FROM reviews WHERE uid=? AND book=? AND hidden=1",
          id,
          b.id,
        ),
      );
      run(
        "INSERT OR REPLACE INTO reviews(uid,book,stars,body,at) VALUES(?,?,?,?,?)",
        id,
        b.id,
        int(d.stars, 1, 5),
        str(d.body),
        Date.now(),
      );
      team.award(id, "review:" + b.id, 3);
      return;
    }
    case "react":
    case "fix": {
      const c = post(d.chapter);
      check(
        money.access(u, c, get("SELECT * FROM gates WHERE chapter=?", c.id)) !==
          "locked",
      );
      if (op === "fix")
        run(
          "INSERT INTO fixes(chapter,uid,body) VALUES(?,?,?)",
          c.id,
          id,
          str(d.body),
        );
      else if (!d.kind)
        run("DELETE FROM reactions WHERE chapter=? AND uid=?", c.id, id);
      else {
        run(
          "INSERT OR IGNORE INTO activity VALUES(?,?,?)",
          id,
          "like:" + c.id,
          Date.now(),
        );
        check(["like", "love", "sad", "wow"].includes(d.kind));
        run("INSERT OR REPLACE INTO reactions VALUES(?,?,?)", id, c.id, d.kind);
      }
      return;
    }
    case "submit": {
      if (d.kind === "apply")
        check(gn.settings().openApplications, "Приём заявок закрыт");
      if (["blog", "guide", "news"].includes(d.kind))
        check(gn.settings().blogs);
      check(
        ["request", "apply", "report"].includes(d.kind) ||
          (u.admin && ["news", "blog", "guide"].includes(d.kind)),
      );
      run(
        "INSERT INTO board(uid,kind,item,body,at) VALUES(?,?,?,?,?)",
        id,
        d.kind,
        str(d.item, 150),
        str(d.body, 10000),
        Date.now(),
      );
      return;
    }
    case "moderate": {
      check(u.admin);
      if (d.book)
        run(
          "UPDATE reviews SET hidden=1 WHERE book=? AND uid=?",
          str(d.book, 32),
          str(d.uid, 48),
        );
      else {
        const row = get("SELECT * FROM board WHERE id=?", int(d.id));
        check(row && ["accepted", "closed", "hidden"].includes(d.status));
        run("UPDATE board SET status=? WHERE id=?", d.status, row.id);
        notify(
          row.uid,
          "Обновлён статус обращения «" + row.item + "»",
          "/#community",
        );
      }
      return;
    }
    case "desk":
    case "work":
    case "source":
    case "term":
    case "invite":
    case "remove":
    case "accept":
    case "version":
    case "choose":
    case "vote":
    case "fixStatus":
      return team.edit(u, op, d);
    default:
      return money.actions(u, op, d);
  }
}
router.use(express.json({ limit: "2mb" }));
router.post("/:op", async (req, res) => {
  res.set("Cache-Control", "private, no-store");
  try {
    check(
      req.get("origin") === origin &&
        req.get("host") === new URL(origin).host &&
        req.is("application/json"),
    );
    const u = gn.identity(req) || (await account(req.headers.cookie || "")),
      op = req.params.op,
      d = req.body;
    if (op === "state" || op === "buy" || op === "subscribe") money.sweep();
    u.device = gn.device(req, res);
    if (op === "session")
      return res.json({
        uid: u.uid || null,
        staff: !!u.staff,
        admin: !!u.admin,
        teams: u.uid
          ? get("SELECT count(*) n FROM team WHERE uid=?", u.uid).n
          : 0,
      });
    if (op === "dev") {
      gn.dev(req, res, d);
      return res.json({ ok: true });
    }
    if (["key", "copy", "quote"].includes(op))
      return res.json(gn.shield(u, op, d));
    if (op === "state") return res.json(state(u, d));
    let result;
    if (op === "gate") await money.gate(u, d);
    else if (op === "release") await team.release(u, d);
    else if (op === "import") {
      check(u.admin);
      result = await require("./import.cjs")(d);
    } else result = atomic(() => handle(u, op, d));
    res.json(result ?? { ok: true });
  } catch (err) {
    if (!err.http) console.error("ER", req.params.op, err.message);
    res
      .status(err.http || 500)
      .json({ error: err.http ? err.message : "Ошибка сервера ER" });
  }
});
module.exports = router;
