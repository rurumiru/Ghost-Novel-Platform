const {
  run,
  get,
  all,
  check,
  str,
  int,
  post,
  notify,
  role,
  person,
  ghost,
} = require("./store.cjs");
const { busy, publish } = require("./economy.cjs");
const roles = [
  "translator",
  "editor",
  "proofreader",
  "beta_reader",
  "qc",
  "lead",
];
function award(uid, item, n) {
  if (run("INSERT OR IGNORE INTO scores VALUES(?,?,?)", uid, item, n).changes) {
    run("UPDATE people SET points=points+? WHERE uid=?", n, uid);
    run("INSERT OR IGNORE INTO activity VALUES(?,?,?)", uid, item, Date.now());
  }
}
function segments(chapter, viewer = null) {
  const rows = all(
    "SELECT * FROM segments WHERE chapter=? ORDER BY ord",
    chapter,
  );
  const variants = all(
    "SELECT v.*, (SELECT score FROM votes WHERE variant=v.id AND uid=?) myVote,coalesce(p.name,'Редакция') name,coalesce((SELECT SUM(score) FROM votes WHERE variant=v.id),0) score FROM variants v JOIN segments s ON s.id=v.segment LEFT JOIN people p ON p.uid=v.uid WHERE s.chapter=? ORDER BY score DESC,v.id DESC",
    viewer,
    chapter,
  );
  const grouped = new Map();
  for (const v of variants) {
    if (!grouped.has(v.segment)) grouped.set(v.segment, []);
    grouped.get(v.segment).push(v);
  }
  return rows.map((s) => {
    const versions = grouped.get(s.id) || [];
    return {
      ...s,
      versions,
      best: versions.find((v) => v.id === s.chosen) || versions[0],
    };
  });
}
function bookFor(series) {
  return ghost
    .prepare(
      "SELECT p.id,p.title FROM posts p JOIN posts_tags t ON p.id=t.post_id JOIN posts_tags t2 ON p.id=t2.post_id JOIN tags g ON t2.tag_id=g.id WHERE t.tag_id=? AND t.sort_order=0 AND g.slug='hash-book' AND p.status='published'",
    )
    .get(series);
}
async function release(u, d) {
  const c = post(d.chapter, "chapter", true),
    rows = segments(c.id);
  check(u.admin && !busy.has(c.id));
  check(
    rows.length && rows.every((s) => s.best),
    "Нужен перевод каждого фрагмента",
    400,
  );
  const html = rows
    .map(
      (s) =>
        "<p>" +
        s.best.body
          .replaceAll("&", "&amp;")
          .replaceAll("<", "&lt;")
          .replaceAll(">", "&gt;") +
        "</p>",
    )
    .join("");
  const gate = get("SELECT * FROM gates WHERE chapter=?", c.id);
  busy.add(c.id);
  try {
    if (gate)
      run("UPDATE gates SET body=?,rev=rev+1 WHERE chapter=?", html, c.id);
    else await publish(u, c, html);
  } finally {
    busy.delete(c.id);
  }
}
function edit(u, op, d) {
  const uid = u.uid;
  if (op === "accept") {
    check(
      run(
        "UPDATE team SET accepted=1 WHERE uid=? AND series=? AND accepted=0",
        uid,
        str(d.series, 32),
      ).changes,
    );
    return;
  }
  const b = post(d.book, "book"),
    series = b.series,
    r = role(u, series);
  const lead = r === "lead",
    translate = lead || ["translator", "editor"].includes(r),
    review = lead || ["editor", "proofreader", "qc"].includes(r);
  check(r);
  if (op === "desk") {
    return {
      role: r,
      gates: u.admin
        ? Object.fromEntries(
            all("SELECT chapter,mode,rev,price,freeAt FROM gates").map((g) => [
              g.chapter,
              g,
            ]),
          )
        : undefined,
      translate,
      review,
      lead,
      team: all(
        "SELECT t.*,p.name FROM team t JOIN people p USING(uid) WHERE series=?",
        series,
      ),
      chapters: ghost
        .prepare(
          "SELECT p.id,p.title,p.status FROM posts p JOIN posts_tags t ON t.post_id=p.id AND t.sort_order=0 JOIN posts_tags k ON k.post_id=p.id JOIN tags g ON g.id=k.tag_id WHERE t.tag_id=? AND g.slug='hash-chapter' AND p.status IN ('draft','published','scheduled') ORDER BY p.created_at DESC",
        )
        .all(series),
      terms: all("SELECT * FROM terms WHERE series=? ORDER BY src", series),
    };
  }
  if (op === "invite" || op === "remove") {
    check(lead && d.uid !== uid);
    person(d.uid);
    if (op === "remove") {
      run("DELETE FROM team WHERE uid=? AND series=?", d.uid, series);
    } else {
      check(roles.includes(d.role) && (u.admin || d.role !== "lead"));
      run(
        "INSERT OR REPLACE INTO team(series,uid,role) VALUES(?,?,?)",
        series,
        d.uid,
        d.role,
      );
      notify(d.uid, "Приглашение в команду «" + b.title + "»", "/#team");
    }
    return;
  }
  if (op === "term") {
    check(translate || r === "proofreader");
    const src = str(d.src, 200);
    if (d.remove)
      run("DELETE FROM terms WHERE series=? AND src=?", series, src);
    else
      run(
        "INSERT OR REPLACE INTO terms VALUES(?,?,?)",
        series,
        src,
        str(d.dst, 500),
      );
    return;
  }
  const c = post(d.chapter, "chapter", true);
  check(c.series === series);
  if (op === "work") {
    const rows = segments(c.id, uid);
    if (r === "beta_reader")
      return {
        segments: rows.map((s) => ({
          ord: s.ord,
          approved: !!s.chosen,
          best: s.best && { body: s.best.body },
        })),
      };
    return {
      segments: rows,
      fixes: review
        ? all("SELECT * FROM fixes WHERE chapter=? AND status='open'", c.id)
        : [],
    };
  }
  if (op === "source") {
    check(translate);
    const lines = str(d.text, 500000)
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean);
    const count = get(
      "SELECT COUNT(*) n FROM segments WHERE chapter=?",
      c.id,
    ).n;
    check(
      count === d.count && count + lines.length <= 3000,
      "Обновите редактор или уменьшите размер главы",
      409,
    );
    for (const [i, t] of lines.entries())
      run(
        "INSERT INTO segments(chapter,ord,original) VALUES(?,?,?)",
        c.id,
        count + i + 1,
        str(t, 20000),
      );
    return;
  }
  if (op === "fixStatus") {
    check(review);
    const f = get(
      "SELECT * FROM fixes WHERE chapter=? AND id=? AND status='open'",
      c.id,
      int(d.id),
    );
    check(f);
    run(
      "UPDATE fixes SET status=? WHERE id=?",
      d.accept ? "accepted" : "rejected",
      f.id,
    );
    notify(
      f.uid,
      "Правка к «" + c.title + "» " + (d.accept ? "принята" : "отклонена"),
      "/" + c.slug + "/",
    );
    return;
  }
  const seg = get(
    "SELECT * FROM segments WHERE chapter=? AND id=?",
    c.id,
    int(d.segment),
  );
  check(seg);
  if (op === "choose" && Object.hasOwn(d, "previous"))
    check(
      seg.chosen === d.previous,
      "Другой редактор уже изменил выбор. Обновите главу.",
      409,
    );
  if (op === "version") {
    check(translate || r === "proofreader");
    run(
      "INSERT INTO variants(segment,uid,body,at) VALUES(?,?,?,?)",
      seg.id,
      uid,
      str(d.body, 20000),
      Date.now(),
    );
    award(uid, "segment:" + seg.id, 5);
    return;
  }
  const v = get(
    "SELECT * FROM variants WHERE segment=? AND id=?",
    seg.id,
    int(d.id),
  );
  check(v);
  if (op === "choose") {
    check(lead || r === "editor" || r === "proofreader");
    run("UPDATE segments SET chosen=? WHERE id=?", v.id, seg.id);
  } else {
    check(
      op === "vote" && translate && uid !== v.uid && [-1, 1].includes(d.score),
    );
    run("INSERT OR REPLACE INTO votes VALUES(?,?,?)", v.id, uid, d.score);
    run(
      "INSERT OR IGNORE INTO activity VALUES(?,?,?)",
      uid,
      "vote:" + v.id,
      Date.now(),
    );
  }
}
module.exports = { edit, release, bookFor, award };
