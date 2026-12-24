"use strict";
// Run inside the independent API container after importing the demo catalogue.
const { ghost, get, run, atomic } = require(process.cwd() + "/store.cjs");
require(process.cwd() + "/gn.cjs");
const chapters = require("./workshop.json");
const query = ghost.prepare(
  `SELECT p.id,t.tag_id series FROM posts p JOIN posts_tags t ON p.id=t.post_id AND t.sort_order=0 JOIN posts_tags x ON p.id=x.post_id JOIN tags g ON x.tag_id=g.id WHERE p.slug=? AND g.slug='hash-gn-demo' AND p.status='published'`,
);
try {
  const assets = new Map(
    [...Object.keys(chapters), "novel-14", "novel-18", "novel-25"].map(
      (slug) => [slug, query.get(slug)],
    ),
  );
  if ([...assets.values()].some((p) => !p))
    throw Error(
      "Import demo/posts.json first. One or more #gn-demo entries are missing.",
    );
  atomic(() => {
    const uid = "gn-demo-translator";
    const installed = get("SELECT 1 FROM people WHERE uid=?", uid);
    const at = Date.now();
    if (!installed)
      for (const [id, name, about] of [
        [
          uid,
          "Лина · Демо",
          "Перевожу городское фэнтези и собираю названия вымышленных улиц. В мастерской люблю работать с диалогами.",
        ],
        [
          "gn-demo-editor",
          "Марк · Демо",
          "Редактор демонстрационной библиотеки. Читаю приключенческие новеллы и проверяю хронологию событий.",
        ],
      ]) {
        run("INSERT INTO people(uid,name) VALUES(?,?)", id, name);
        run("INSERT INTO bios(uid,about) VALUES(?,?)", id, about);
      }
    for (const [slug, lines] of Object.entries(chapters)) {
      const { id, series } = assets.get(slug);
      run(
        "INSERT OR IGNORE INTO team VALUES(?,?,?,1)",
        series,
        uid,
        "translator",
      );
      run(
        "INSERT OR IGNORE INTO team VALUES(?,?,?,1)",
        series,
        "gn-demo-editor",
        "editor",
      );
      if (get("SELECT 1 FROM segments WHERE chapter=?", id)) continue;
      for (const [idx, [source, body]] of lines.entries()) {
        const seg = run(
          "INSERT INTO segments(chapter,ord,original) VALUES(?,?,?)",
          id,
          idx + 1,
          source,
        ).lastInsertRowid;
        const variant = run(
          "INSERT INTO variants(segment,uid,body,at) VALUES(?,?,?,?)",
          seg,
          uid,
          body,
          at,
        ).lastInsertRowid;
        if (!idx) run("UPDATE segments SET chosen=? WHERE id=?", variant, seg);
      }
    }
    if (installed) {
      console.log("Demo fragments checked", Object.keys(chapters).length);
      return;
    }
    for (const [src, dst] of [
      ["剑冢", "Могила мечей"],
      ["沈洛", "Шэнь Ло"],
    ])
      run(
        "INSERT OR IGNORE INTO terms VALUES(?,?,?)",
        assets.get("novel-14").series,
        src,
        dst,
      );
    for (const [item, body] of [
      [
        "Легенды о забытых клинках",
        "После «Ночного стража» хочется прочитать ещё одну историю, в которой у оружия есть собственная память. Предлагаю собрать цикл небольших рассказов.",
      ],
      [
        "Истории для дождливого вечера",
        "Ищу камерную новеллу о городе, где чудеса случаются в самых обычных местах. Что взять в перевод после «Лисы из чайного домика»?",
      ],
      [
        "Книжный клуб выходного дня",
        "Предлагаю короткую историю о путешествии во времени. За выходные успеем прочитать и обсудить её целиком.",
      ],
    ])
      run(
        "INSERT INTO board(uid,kind,item,body,at) VALUES(?,?,?,?,?)",
        uid,
        "request",
        item,
        body,
        at,
      );
    for (const [name, about] of [
      [
        "Бай Юэшэн",
        "Автор истории о ночном страже Шэнь Ло. В центре его рассказов — ученики, старые клятвы и вещи, которые помнят своих хозяев.",
      ],
      [
        "Су Минъюэ",
        "Пишет о старых кварталах Ханчжоу, чайных домиках и удивительных гостях, которые приходят после заката.",
      ],
    ])
      run("INSERT OR IGNORE INTO authors(name,about) VALUES(?,?)", name, about);
    console.log(
      "Demo community and translations ready",
      Object.keys(chapters).length,
    );
  });
  process.exit(0);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
