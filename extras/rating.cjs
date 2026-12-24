const { ghost, get, all, run } = require("./store.cjs");
const { settings, catalog, snapshot } = require("./gn.cjs");
const day = 86400000;
function calculate() {
  const cfg = settings().weights,
    w = (k) => cfg["book." + k],
    u = (k) => cfg["user." + k],
    tr = (k) => cfg["trend." + k];
  const defs = require("./weights.json");
  const changed = (type) =>
    Object.entries(cfg).some(
      ([k, v]) => k.startsWith(type + ".") && defs[k]?.[0] !== v,
    );
  const base = new Map(
    all("SELECT * FROM baseline").map((x) => [
      x.item,
      { ...x, parts: JSON.parse(x.components || "{}") },
    ]),
  );
  if (
    snapshot &&
    base.size &&
    !changed("book") &&
    !changed("user") &&
    !changed("trend")
  ) {
    const list = [...base.values()];
    const sort = (a, b) => b.score - a.score;
    const rating = list
      .filter((b) => b.kind === "book" && !b.parts.x)
      .map((b) => ({
        book: b.item,
        n: b.parts.raw?.n_ratings || 0,
        score: +Number(b.score).toFixed(2),
        bayes: b.parts.raw?.bayes,
        trend: +Number(b.trend).toFixed(2),
        monthly: +Number(b.monthly).toFixed(2),
        readers: b.parts.raw?.readers || 0,
      }))
      .sort(sort);
    const ranks = list
      .filter((x) => x.kind === "user" && !x.parts.x)
      .map((x) => ({ uid: x.item, score: +x.score, monthly: +x.monthly }))
      .sort(sort);
    return { snapshot, rating, ranks };
  }
  const now = Date.now(),
    books = ghost
      .prepare(
        "SELECT p.id,t.slug FROM posts p JOIN posts_tags pt ON pt.post_id=p.id AND pt.sort_order=0 JOIN tags t ON t.id=pt.tag_id JOIN posts_tags kt ON kt.post_id=p.id JOIN tags k ON k.id=kt.tag_id WHERE k.slug='hash-book' AND p.status='published'",
      )
      .all();
  const data = new Map(),
    series = new Map(),
    chap = new Map();
  for (const x of books) {
    const b = {
      book: x.id,
      n: 0,
      total: 0,
      reviews: 0,
      readers: 0,
      reach: 0,
      engagement: 0,
      volume: 0,
      pace: 0,
      at: 0,
      fans: new Set(),
      seen: new Set(),
      a: 0,
      b: 0,
    };
    data.set(x.id, b);
    series.set(x.slug, b);
  }
  function event(b, k, at) {
    if (!b) return;
    const days = Math.max(0, (now - at) / day);
    if (days <= 7)
      b.a += tr(k) * 2 ** (-days / Math.max(0.01, tr("half_life")));
    else if (days <= 35) b.b += tr(k);
  }
  for (const c of catalog()) {
    const b = series.get(c.series);
    if (!b) continue;
    chap.set(c.id, b);
    b.volume++;
    b.at = Math.max(b.at, c.time);
    if (c.time >= now - 30 * day) b.pace++;
    event(b, "chapter", c.time);
  }
  let sum = 0,
    count = 0;
  for (const x of all(
    "SELECT uid,book,stars,at,1 review FROM reviews WHERE hidden=0 UNION ALL SELECT uid,book,stars,at,0 FROM ratings r WHERE NOT EXISTS (SELECT 1 FROM reviews v WHERE v.uid=r.uid AND v.book=r.book)",
  )) {
    const b = data.get(x.book);
    if (!b) continue;
    b.n++;
    count++;
    b.total += x.stars;
    sum += x.stars;
    b.reviews += x.review;
    event(b, "rating", x.at);
    if (x.review) event(b, "review", x.at);
  }
  for (const x of all("SELECT * FROM sync")) {
    const b = x.kind === "bookmarks" ? chap.get(x.item) : data.get(x.item),
      v = JSON.parse(x.value);
    if (!b || !v || v === "Брошено") continue;
    if (x.kind === "history") {
      b.seen.add(x.uid);
      event(b, "read", v.at);
    } else b.fans.add(x.uid);
  }
  for (const x of all(
    "SELECT chapter,count(*) n FROM reactions GROUP BY chapter",
  )) {
    const b = chap.get(x.chapter);
    if (b) b.engagement += x.n * 0.5;
  }
  for (const x of ghost
    .prepare(
      "SELECT post_id,count(*) n FROM comments WHERE status='published' GROUP BY post_id",
    )
    .all()) {
    const b = data.get(x.post_id) || chap.get(x.post_id);
    if (b) b.engagement += x.n;
  }
  for (const x of all("SELECT item,at FROM activity")) {
    const [k, item] = x.item.split(":");
    if (k === "shelf" || k === "like")
      event(data.get(item) || chap.get(item), k, x.at);
  }
  for (const x of all("SELECT * FROM markers")) {
    const b = data.get(x.item) || chap.get(x.item);
    if (b) {
      b.reach += 1 / Math.max(1, w("views_per_reader"));
      event(b, "view", x.at);
    }
  }
  const list = [...data.values()].filter((b) => b.volume);
  for (const b of list) {
    b.readers = b.fans.size;
    b.reach += b.seen.size;
  }
  const floor = {
    reviews: 3,
    readers: 10,
    reach: 20,
    engagement: 20,
    volume: 20,
    pace: 6,
  };
  for (const k in floor) {
    const arr = list.map((b) => b[k]).sort((a, b) => a - b),
      p = (arr.length - 1) * 0.95;
    floor[k] = Math.max(
      floor[k],
      arr[Math.floor(p)] + (p % 1) * (arr[Math.ceil(p)] - arr[Math.floor(p)]),
    );
  }
  const rating = list
    .map((b) => {
      const f = (k) => Math.min(1, Math.log1p(b[k]) / Math.log1p(floor[k]));
      const mean = count ? sum / count : 3.5,
        m = w("bayes_m");
      const bayes = (mean * m + b.total) / Math.max(0.000001, b.n + m);
      const factors = {
        stars: Math.max(0, (bayes - 1) / 4),
        reviews: f("reviews"),
        readers: f("readers"),
        reach: f("reach"),
        engagement: f("engagement"),
        completeness: 0.5 + 0.5 * f("volume"),
        freshness:
          2 **
          (-Math.max(0, now - b.at) / day / Math.max(0.01, w("half_life"))),
        pace: f("pace"),
      };
      const original = base.get(b.book);
      const values = original?.parts.f || factors;
      const entries = Object.entries(values).filter(([k]) => w(k) != null);
      const value =
        (100 * entries.reduce((a, [k, v]) => a + v * w(k), 0)) /
          Math.max(
            1,
            entries.reduce((a, [k]) => a + w(k), 0),
          ) -
        Math.min(
          w("report_penalty_max"),
          w("report_penalty") * (original?.parts.raw?.reports || 0),
        );
      const score =
        original && !changed("book") ? +original.score : Math.max(0, value);
      return {
        book: b.book,
        n: b.n,
        score: +score.toFixed(2),
        bayes: +bayes.toFixed(2),
        trend: +(
          original ? +original.trend : (b.a * b.a) / (b.a + b.b / 4 + 0.5)
        ).toFixed(2),
        monthly: original ? +original.monthly : undefined,
        readers: b.readers,
      };
    })
    .sort((a, b) => b.score - a.score);
  const stats = {};
  function add(id, k, n) {
    if (!stats[id]) stats[id] = {};
    stats[id][k] = (stats[id][k] || 0) + n;
  }
  const capped = (kind, key, query) => {
    for (const x of all(
      "SELECT uid,sum(min(n,?)) n FROM (SELECT uid,at/86400000 d,count(*) n FROM (" +
        query +
        ") GROUP BY uid,d) GROUP BY uid",
      u(key + "_cap"),
    ))
      add(x.uid, kind, x.n);
  };
  capped(
    "reading",
    "read",
    "SELECT a.uid,coalesce(t.at,0) at FROM scores a LEFT JOIN activity t USING(uid,item) WHERE a.item LIKE 'read:%'",
  );
  capped(
    "posts",
    "post",
    "SELECT uid,at FROM board WHERE status!='hidden' AND kind='blog'",
  );
  capped("ratings", "rating", "SELECT uid,at FROM reviews WHERE hidden=0");
  capped(
    "marks",
    "mark",
    "SELECT v.uid,coalesce(t.at,0) at FROM votes v LEFT JOIN activity t ON t.uid=v.uid AND t.item='vote:'||v.variant",
  );
  for (const x of ghost
    .prepare(
      "SELECT member_id uid,created_at,post_id FROM comments WHERE status='published'",
    )
    .all()) {
    const at = Date.parse(x.created_at.replace(" ", "T") + "Z");
    event(data.get(x.post_id) || chap.get(x.post_id), "comment", at);
    add(x.uid, "comments", 1);
  }
  for (const p of all("SELECT uid FROM reviews WHERE hidden=0")) {
    add(p.uid, "reviews", 1);
  }
  for (const p of all(
    "SELECT uid,kind,status FROM board WHERE status!='hidden'",
  )) {
    if (p.kind === "request") {
      add(p.uid, "requests", 1);
      if (p.status === "accepted") add(p.uid, "done", 1);
    }
  }
  for (const p of all("SELECT uid FROM fixes WHERE status='accepted'"))
    add(p.uid, "corrections", 1);

  for (const p of all(
    "SELECT uid,count(*) n FROM variants WHERE at>0 GROUP BY uid",
  ))
    add(p.uid, "variants", p.n);
  for (const p of all(
    "SELECT uid,count(*) n FROM variants v JOIN segments s ON s.chosen=v.id GROUP BY uid",
  ))
    add(p.uid, "leaders", p.n);
  for (const p of all(
    "SELECT v.uid,min(?,sum(t.score=1))-min(?,sum(t.score=-1)) n FROM votes t JOIN variants v ON v.id=t.variant LEFT JOIN activity a ON a.uid=t.uid AND a.item='vote:'||t.variant WHERE t.uid!=v.uid GROUP BY v.uid,t.uid,a.at/86400000",
    u("vote_cap"),
    u("vote_cap"),
  ))
    add(p.uid, "votes", p.n);
  const people = all("SELECT uid,points FROM people");
  const ranks = people
    .map((p) => {
      const x = base.get(p.uid),
        a = x?.parts.n || stats[p.uid] || {};
      const components = {
        variant: (a.variants || 0) ** u("variant_exp"),
        leader: (a.leaders || 0) ** u("variant_exp"),
        vote: Math.max(0, a.votes || 0),
        chapter: a.chapters,
        title: Math.log1p(a.titles || 0),
        review: a.reviews,
        review_like: a.review_likes,
        rating: a.ratings,
        mark: a.marks,
        comment: a.comments,
        comment_like: a.comment_likes,
        post: a.posts,
        karma: a.karma,
        read: a.reading,
        legacy: a.legacy,
        request: a.requests,
        request_done: a.done,
        request_vote: a.request_votes,
        correction: a.corrections,
        follower: a.followers,
      };
      const raw = Object.entries(components).reduce(
        (sum, [k, v]) => sum + u(k) * (v || 0),
        0,
      );
      const score =
        x && !changed("user")
          ? +x.score
          : Math.max(
              0,
              raw +
                (a.events || 0) -
                Object.values(x?.parts.pen || {}).reduce(
                  (a, b) => a + Number(b),
                  0,
                ),
            );

      return {
        uid: p.uid,
        score: +score.toFixed(2),
        monthly: x ? +x.monthly : undefined,
      };
    })
    .sort((a, b) => b.score - a.score);
  return { rating, ranks, snapshot };
}
module.exports = calculate;
