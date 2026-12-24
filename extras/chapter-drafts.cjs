"use strict";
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
  role,
} = require("./store.cjs");
db.exec(`CREATE TABLE IF NOT EXISTS chapter_drafts(
 id INTEGER PRIMARY KEY AUTOINCREMENT,book TEXT NOT NULL,writer TEXT NOT NULL,
 title TEXT NOT NULL,volume TEXT NOT NULL,ord INTEGER NOT NULL,body TEXT NOT NULL,
 rev INTEGER NOT NULL DEFAULT 1,at INTEGER NOT NULL,UNIQUE(book,ord))`);
if (!all("PRAGMA table_info(chapter_drafts)").some((c) => c.name === "html"))
  db.exec("ALTER TABLE chapter_drafts ADD COLUMN html TEXT");
const clean = (d) =>
  require("sanitize-html")(str(d.html, 600000), {
    allowedTags: [
      "p",
      "br",
      "b",
      "strong",
      "em",
      "i",
      "s",
      "u",
      "del",
      "strike",
      "blockquote",
      "ul",
      "ol",
      "li",
      "h2",
      "h3",
      "hr",
    ],
    allowedAttributes: {},
  });
const orderRows = ghost.prepare(`SELECT p.id,t.name FROM posts p
 JOIN posts_tags s ON s.post_id=p.id AND s.sort_order=0
 JOIN posts_tags x ON x.post_id=p.id JOIN tags k ON k.id=x.tag_id AND k.slug='hash-chapter'
 JOIN posts_tags y ON y.post_id=p.id JOIN tags t ON y.tag_id=t.id AND t.name LIKE 'Порядок %'
 WHERE s.tag_id=? AND p.status IN ('draft','published','scheduled')`);
module.exports = (u, op, d) => {
  check(u.uid);
  const b = post(d.book, "book"),
    r = role(u, b.series);
  const contribute =
    ["translator", "editor", "lead"].includes(r) ||
    (u.dev === "author" && ["novel-14", "novel-18"].includes(b.slug));
  if (op === "chapterShield") {
    check(u.staff);
    const p = post(d.chapter, "chapter", true);
    check(p.series === b.series);
    const gate = get("SELECT rev,body FROM gates WHERE chapter=?", p.id);
    if (!gate) return { protected: false };
    check(
      u.admin,
      "Текст в Shield доступен для редактирования администратору.",
    );
    if (d.body === undefined) return { protected: true, ...gate };
    const body = d.html
      ? clean(d)
      : str(d.body, 450000)
          .split(/\r?\n/)
          .filter((x) => x.trim())
          .map(
            (x) =>
              "<p>" +
              x
                .replaceAll("&", "&amp;")
                .replaceAll("<", "&lt;")
                .replaceAll(">", "&gt;") +
              "</p>",
          )
          .join("");
    check(
      run(
        "UPDATE gates SET body=?,rev=rev+1 WHERE chapter=? AND rev=?",
        body,
        p.id,
        int(d.rev, 0),
      ).changes,
      "Текст или настройки Shield изменились. Обновите страницу.",
      409,
    );
    return { protected: true };
  }
  check(contribute || u.admin);
  const used = orderRows
    .all(b.series)
    .map((row) => Number(row.name.slice(8)))
    .filter(Number.isSafeInteger);
  if (op === "chapterList") {
    const drafts = all(
      `SELECT d.id,d.title,d.volume,d.ord,d.rev,p.name FROM chapter_drafts d
   JOIN people p ON p.uid=d.writer WHERE d.book=? ORDER BY d.ord`,
      b.id,
    );
    return { drafts, used };
  }
  const existing = d.id
    ? get("SELECT * FROM chapter_drafts WHERE id=? AND book=?", int(d.id), b.id)
    : null;
  if (d.id)
    check(existing, "Черновик уже передан в редакцию. Обновите страницу.", 409);
  if (op === "chapterDraft") {
    check(existing);
    return existing;
  }
  if (existing)
    check(
      existing.rev === int(d.rev),
      "Черновик уже изменили. Скопируйте свои правки и обновите страницу.",
      409,
    );
  if (op === "chapterAdopt") {
    check(u.admin && existing);
    const saved = post(d.chapter, "chapter", true);
    check(
      saved.series === b.series &&
        saved.status === "draft" &&
        saved.title === existing.title,
    );
    check(
      ghost
        .prepare(
          "SELECT 1 FROM posts_tags x JOIN tags t ON t.id=x.tag_id WHERE x.post_id=? AND t.name=?",
        )
        .get(saved.id, `#gn-draft-${existing.id}-${existing.rev}`),
    );
    run("DELETE FROM chapter_drafts WHERE id=?", existing.id);
    return { ok: true };
  }
  check(op === "chapterSave");
  const ord = int(d.ord);
  check(
    !used.includes(ord) &&
      !get(
        "SELECT 1 FROM chapter_drafts WHERE book=? AND ord=? AND id<>?",
        b.id,
        ord,
        existing?.id || 0,
      ),
    "Этот номер уже занят.",
    409,
  );
  const args = [
    str(d.title, 150),
    str(d.volume, 100),
    ord,
    str(d.body, 450000),
    d.html ? clean(d) : null,
    Date.now(),
  ];
  if (existing) {
    run(
      "UPDATE chapter_drafts SET title=?,volume=?,ord=?,body=?,html=?,at=?,rev=rev+1 WHERE id=?",
      ...args,
      existing.id,
    );
    return { id: existing.id };
  }
  return {
    id: run(
      "INSERT INTO chapter_drafts(title,volume,ord,body,html,at,book,writer) VALUES(?,?,?,?,?,?,?,?)",
      ...args,
      b.id,
      u.uid,
    ).lastInsertRowid,
  };
};
