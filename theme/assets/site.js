"use strict";
const $ = (s) => document.querySelector(s),
  root = document.documentElement,
  home = $("#home");
const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const load = (key, defaults = {}) => ({
  ...defaults,
  ...JSON.parse(localStorage.getItem("er." + key) || "{}"),
});
const save = (key, obj) =>
  localStorage.setItem("er." + key, JSON.stringify(obj));
const library = load("library"),
  historyMap = load("history"),
  bookmarks = load("bookmarks");
const pref = load("prefs", {
  identity: "ink",
  theme: "dark",
  design: "classic",
  palette: "classic",
  font: "serif",
  size: 21,
  width: 720,
  spacing: 1.85,
});
function apply() {
  const { theme, design, palette, font, size, width, spacing } = pref;
  Object.assign(root.dataset, { theme, design, font, identity: pref.identity });
  const [, , h, c] =
    window.palettes.find((p) => p[0] === palette) || window.palettes[0];
  root.style.setProperty(
    "--brand",
    palette === "classic"
      ? "var(--ink)"
      : `oklch(${theme === "dark" ? 0.79 : 0.48} ${c} ${h})`,
  );
  root.style.setProperty("--reading", `var(--font-${font})`);
  root.style.setProperty("--size", size + "px");
  root.style.setProperty("--width", width + "px");
  root.style.setProperty("--spacing", spacing);
  save("prefs", pref);
  GN.comments();
}
apply();
const opts = (a, v) =>
  a
    .map((x) => {
      const [key, label] = Array.isArray(x) ? x : [x, x];
      return `<option value="${esc(key)}" ${key == v ? "selected" : ""}>${esc(label)}</option>`;
    })
    .join("");
$("#prefs").onclick = () => {
  $("#options").innerHTML = Object.entries({
    identity: [
      "Логотип",
      [
        ["ink", "Алый знак"],
        ["lilac", "Сиреневое пламя"],
      ],
    ],
    theme: [
      "Тема",
      [
        ["light", "Светлая"],
        ["dark", "Тёмная"],
        ["paper", "Бумага"],
      ],
    ],
    design: [
      "Дизайн",
      [
        ["classic", "Классический"],
        ["airy", "Лёгкий"],
      ],
    ],
    palette: ["Палитра", window.palettes],
    font: [
      "Шрифт главы",
      [
        ["serif", "Literata"],
        ["sans", "Golos Text"],
      ],
    ],
    size: ["Размер текста", [15, 17, 19, 21, 23, 25, 28, 32, 36]],
    spacing: ["Интервал", [1.4, 1.6, 1.85, 2, 2.25]],
    width: ["Ширина", [560, 640, 720, 840, 960]],
  })
    .map(
      ([k, [label, items]]) =>
        `<label>${label}<select name="${k}">${opts(items, pref[k])}</select></label>`,
    )
    .join("");
  $("#settings").showModal();
};
$("#options").onchange = ({ target: t }) => {
  pref[t.name] = t.value;
  apply();
};
const entries = [...document.querySelectorAll("#data>div")].map((e) => ({
  ...e.dataset,
  tagsOriginal: e.firstElementChild?.textContent,
  tags: [...e.children].map((c) => c.textContent).slice(1),
}));
async function fill(kind) {
  const isChapter = kind === "chapter";
  const subset = entries.filter((b) => !!b.chapter === isChapter);
  if (subset.length < 50) return;
  if (isChapter && !window.NativeGhost) {
    const all = await GN.api("catalog");
    const ids = new Set(subset.map((c) => c.id));
    for (const x of all)
      if (!ids.has(x.id) && (home || x.series === subset[0].series))
        entries.push(x);
    return;
  }
  const key =
    document.body.dataset.contentKey ||
    $('script[data-key][src*="sodo-search"]')?.dataset.key ||
    $("script[data-key]")?.dataset.key;
  if (!key) throw Error("Не найден ключ Content API");
  const url = new URL("/ghost/api/content/posts/", location.origin);
  url.search = new URLSearchParams({
    key,
    limit: 50,
    include: "tags",
    filter:
      (home ? "" : `primary_tag:${subset[0].series}+`) + `tag:hash-${kind}`,
  });
  for (let page = 2; page;) {
    url.searchParams.set("page", page);
    const r = await fetch(url);
    if (!r.ok) throw Error("Не удалось загрузить каталог");
    const { posts, meta } = await r.json();
    for (const p of posts) {
      if (entries.some((x) => x.id === p.id)) continue;
      const tags = p.tags.filter((t) => t.visibility === "public");
      entries.push({
        id: p.id,
        title: p.title,
        link: p.url || "/" + p.slug + "/",
        chapter: isChapter,
        series: tags[0]?.slug,
        tagsOriginal: tags[0]?.name,
        tags: tags.slice(1).map((t) => t.name),
        time: Date.parse(p.published_at),
        access: String(p.access),
        image: p.feature_image,
        banner: p.og_image,
        feature: String(p.featured),
        description: p.excerpt || p.custom_excerpt || "",
      });
    }
    page = meta.pagination.next;
  }
}
async function init() {
  try {
    await Promise.all([fill("book"), fill("chapter")]);
  } catch (e) {
    $("main").insertAdjacentHTML(
      "afterbegin",
      '<p role="alert">Каталог загружен частично. Обновите страницу.</p>',
    );
    console.error(e);
  }
  const books = entries.filter((b) => !b.chapter),
    chapters = entries.filter((b) => b.chapter);
  try {
    await ER.boot(books, chapters, $("#data")?.dataset.current, {
      library,
      history: historyMap,
      bookmarks,
    });
  } catch (err) {
    ER.toast("Сервис ER недоступен. " + err.message);
  }
  const statuses = ["В процессе", "Завершён", "Пауза", "Заброшен"];
  const find = (b, r) => b.tags.find((t) => r.test(t)) || "";
  const number = (c) =>
    Number(find(c, /^Порядок /).split(" ")[1]) ||
    Number(c.title.match(/\d+/)?.[0] || 0);
  for (const b of books) {
    b.author = find(b, /^Автор: /).slice(7);
    b.status = b.tags.find((t) => statuses.includes(t)) || "";
    b.age = find(b, /^\d+\+$/);
    b.labels = b.tags.filter(
      (t) => ![b.age, b.status, "Автор: " + b.author].includes(t),
    );
    b.list = chapters
      .filter((c) => c.series === b.series)
      .sort((a, b) => number(a) - number(b) || a.time - b.time);
    b.last = Math.max(+b.time, ...b.list.map((c) => +c.time));
    b.resume = b.list.find((c) => c.id === historyMap[b.id]?.id);
  }
  const norm = (v) => v.toLowerCase().replaceAll("ё", "е");
  const matches = (b, q) =>
    norm(b.title + " " + b.author + " " + b.labels.join(" ")).includes(
      norm(q.trim()),
    );
  const image = (b) =>
    b.image
      ? `<img class="cover" src="${esc(b.image)}" alt="" loading="lazy">`
      : '<div class="cover">ER</div>';
  const meta = (b) =>
    [b.author, b.status, b.age].filter(Boolean).map(esc).join(" · ");
  const card = (b) =>
    `<a class="card" href="${esc(b.link)}">${image(b)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small><small>${esc(b.status)} · Главы ${b.list.length}</small></a>`;
  const grid = (list) =>
    list.length
      ? `<div class="grid">${list.map(card).join("")}</div>`
      : '<p class="empty">Здесь пока нет книг.</p>';
  const row = (b, c, sub) =>
    `<a class="row" href="${esc(c?.link || b.link)}">${image(b)}<span><strong>${esc(b.title)}</strong><small>${esc(sub || c?.title || b.author)}</small></span><i>›</i></a>`;
  const q = $("#query"),
    results = $("#results");
  q.oninput = () => {
    results.hidden = !q.value.trim() || !home;
    if (home)
      results.innerHTML =
        books
          .filter((b) => matches(b, q.value))
          .slice(0, 5)
          .map((b) => row(b))
          .join("") || "<p>Ничего не найдено</p>";
  };
  q.onkeydown = (e) => {
    if (e.key === "Enter") {
      results.hidden = true;
      location.href = "/#catalog?search=" + encodeURIComponent(q.value);
    }
    if (e.key === "Escape") results.hidden = true;
  };
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".search")) results.hidden = true;
  });
  const readButton = (b) =>
    b.list.length
      ? `<a class="button" href="${esc((b.resume || b.list[0]).link)}">${b.resume ? "Продолжить" : "Читать"} →</a>`
      : "";
  const shelves = ["Читаю", "В планах", "Прочитано", "Отложено", "Брошено"];
  function front() {
    if (!books.length) {
      if (window.NativeGhost && GN.session().news?.length) {
        const node = document.createElement("section");
        home.replaceChildren(node);
        Pages.journal(node, new URLSearchParams()).catch((e) =>
          ER.toast(e.message),
        );
        return;
      }
      const staff = GN.session().staff;
      const news = GN.session().news || [];
      home.innerHTML = `<section id="hero" class="nv-intro"><img class="banner" alt="" src="/assets/night-watch.png">
        <div class="heroText"><small>НОВЕЛЛЫ · РАНОБЭ · ПЕРЕВОДЫ</small>
        <h1>Ghost Novels</h1>
        <p>${staff ? "Создайте первую книгу и опубликуйте её в Ghost. Главы и команда перевода появятся в карточке книги." : "Здесь мы собираем авторские новеллы и переводы ранобэ. Первые книги готовятся к публикации."}</p>
        <div class="actions">${staff ? '<a class="button" href="/#studio">Создать книгу</a><a href="/#blogs?new=1">Написать в блог</a>' : '<a class="button" href="/#blogs">Блоги и новости</a><a href="/#community">Сообщество →</a>'}</div></div></section>
        ${news.length ? '<h2>Блоги и новости <a href="/#blogs">Все записи →</a></h2>' + GN.notes(news.slice(0, 3)) : ""}`;
      return;
    }
    const picks = books.filter((b) => b.feature === "true").reverse();
    if (!picks.length) picks.push(...books.slice(0, 4));
    const lead = books.find(
      (b) => b.link.endsWith("/novel-14/") && b.title.includes("страж"),
    );
    if (lead) {
      if (picks.includes(lead)) picks.splice(picks.indexOf(lead), 1);
      picks.unshift(lead);
    }
    const featured = books.find((b) => b.id === GN.hero());
    if (featured) {
      if (picks.includes(featured)) picks.splice(picks.indexOf(featured), 1);
      picks.unshift(featured);
    }
    picks.splice(5);
    const recent = books
      .filter((b) => b.resume)
      .sort((a, b) => historyMap[b.id].at - historyMap[a.id].at);
    const latest = chapters
      .slice()
      .sort((a, b) => b.time - a.time)
      .map((c) => [books.find((b) => b.series === c.series), c])
      .filter(([b]) => b);
    home.innerHTML = `<section id="hero"></section>
 ${
   recent.length
     ? `<h2>Продолжить чтение</h2>${recent
         .slice(0, 3)
         .map((b) => row(b, b.resume))
         .join("")}`
     : ""
 }
 <h2>Выбор редакции <a href="/#catalog">Весь каталог →</a></h2>
 ${grid(
   books
     .filter((b) => !picks.includes(b) && b.list.length)
     .sort((a, b) => b.list.length - a.list.length)
     .slice(0, 6),
 )}
 <div class="columns"><section><h2>Новые главы</h2>${latest
   .slice(0, 7)
   .map(([b, c]) => row(b, c))
   .join("")}</section><section id="trending"></section></div>`;
    function slide(i) {
      const b = picks[i];
      if (!b) return;
      $("#hero").innerHTML =
        `<img class="banner" alt="" src="${esc((b.banner && !b.banner.includes("/content/images/demo/") ? b.banner : null) || (b === lead ? "/assets/night-watch.png" : b.image || "/assets/preset-ink-mountains.webp"))}"><div class="heroText"><small>✦　КНИГА НЕДЕЛИ　 ·　 ${b.list.length} ГЛ.</small><h1><a href="${esc(b.link)}">${esc(b.title)}</a></h1><p>${esc(b.description.split(/(?<=[.!?])\s/)[0])}</p><div class="actions">${readButton(b)}<a href="${esc(b.link)}">Подробнее</a></div><div class="dots">${picks.map((_, j) => `<button aria-label="Книга ${j + 1}" aria-pressed="${i === j}"></button>`).join("")}</div></div><a ${b === lead ? "hidden" : ""} class="heroCover" href="${esc(b.link)}" aria-label="${esc(b.title)}">${image(b)}</a><div class="arrows"><button aria-label="Назад">←</button><button aria-label="Вперёд">→</button></div>`;
      document
        .querySelectorAll(".dots button")
        .forEach((el, j) => (el.onclick = () => slide(j)));
      $(".arrows button").onclick = () =>
        slide((i + picks.length - 1) % picks.length);
      $(".arrows button:last-child").onclick = () =>
        slide((i + 1) % picks.length);
    }
    slide(0);
    GN.front(books, row, grid);
  }
  function detail(b, current) {
    const c = b.list.find((p) => p.id === current),
      intro = $("#intro"),
      after = $("#after");
    if (!c && b.id !== current) return;
    if (!c)
      return Pages.novel(b, {
        library,
        historyMap,
        shelves,
        statuses,
        bookmarks,
      });
    const i = b.list.indexOf(c),
      text = $("#text");
    $("article").classList.add("reader");
    GN.reader(b, c, i, find(c, /^Том /));
    if (GN.session().staff)
      $("#intro").insertAdjacentHTML(
        "beforeend",
        '<div class="ac ch-actions">' +
          ChapterEditor.action(
            b.link + "#chapter/" + c.id,
            "Редактировать главу",
          ) +
          ChapterEditor.action(
            b.link + "#chapter/new",
            "Добавить главу",
            "plus",
          ) +
          "</div>",
      );
    $("#tune").onclick = () => $("#prefs").click();
    const mark = $("#mark"),
      voice = $("#voice");
    const marked = () => {
      mark.textContent = bookmarks[c.id] ? "Снять закладку" : "Закладка";
      mark.setAttribute("aria-pressed", !!bookmarks[c.id]);
    };
    marked();
    mark.onclick = () => {
      bookmarks[c.id] = !bookmarks[c.id];
      ER.sync("bookmarks", c.id, bookmarks[c.id]);
      marked();
    };
    if (
      !("speechSynthesis" in window) ||
      c.access === "false" ||
      text.classList.contains("sealed")
    )
      voice.hidden = true;
    else {
      let playing = false;
      const stop = () => {
        playing = false;
        speechSynthesis.cancel();
        voice.textContent = "Слушать";
      };
      voice.onclick = () => {
        if (playing) return stop();
        const lines = text.innerText.match(/.{1,180}(?:\s|$)|.{1,180}/g) || [];
        playing = true;
        voice.textContent = "Стоп";
        function next() {
          if (!playing || !lines.length) return stop();
          const u = new SpeechSynthesisUtterance(lines.shift());
          u.lang = "ru-RU";
          u.onend = next;
          u.onerror = stop;
          speechSynthesis.speak(u);
        }
        next();
      };
      window.addEventListener("pagehide", stop);
    }
    after.innerHTML = `<div class="actions end">${i ? `<a href="${esc(b.list[i - 1].link)}">← Назад</a>` : ""}<a href="${esc(b.link)}">Оглавление</a>${b.list[i + 1] ? `<a class="button" href="${esc(b.list[i + 1].link)}">Далее →</a>` : ""}</div>`;
    if (c.access === "false") return;
    ER.social(b.id, c.id);
    const previous = historyMap[b.id];
    function progress() {
      const percent = Math.max(
        0,
        Math.min(
          100,
          Math.round(
            ((innerHeight - text.getBoundingClientRect().top) /
              Math.max(1, text.offsetHeight)) *
              100,
          ),
        ),
      );
      $("progress").value = percent;
      historyMap[b.id] = { id: c.id, percent, at: Date.now(), y: scrollY };
      ER.sync("history", b.id, historyMap[b.id]);
    }
    if (previous?.id === c.id && previous.y > 0)
      requestAnimationFrame(() => scrollTo(0, previous.y));
    let timer;
    addEventListener(
      "scroll",
      () => {
        clearTimeout(timer);
        timer = setTimeout(progress, 120);
      },
      { passive: true },
    );
    addEventListener("pagehide", () => {
      clearTimeout(timer);
      progress();
    });
    progress();
  }
  async function studio() {
    home.innerHTML = `<section class="studio"><h1>Публикация</h1><p>Для работы нужен доступ к <a href="/ghost/" target="_blank">админке Ghost ↗</a>. После входа обновите эту страницу.</p><div id="editor"></div></section>`;
    const editor = $("#editor");
    async function api(path, body) {
      const res = await fetch("/ghost/api/admin/" + path, {
        method: body ? "POST" : "GET",
        headers:
          body instanceof FormData
            ? {}
            : { "Content-Type": "application/json" },
        body: body instanceof FormData ? body : JSON.stringify(body),
      });
      if (!res.ok)
        throw Error((await res.json()).errors?.[0]?.message || "Ошибка Ghost");
      return res.json();
    }
    try {
      await api("users/me/");
    } catch {
      return;
    }
    if (!editor.isConnected) return;
    if (books.length) ER.bulk();
    const heading = editor.closest("section.studio");
    heading.classList.add("ac", "nv");
    heading.querySelector("p").innerHTML =
      "Сначала создайте карточку книги. В опубликованной книге можно добавлять главы, менять обложку и описание.";

    editor.innerHTML = `<form id="publish"><label>Тип записи<select name="kind">${opts(["Глава", "Новая книга"])}</select></label>
 <fieldset id="chapter"><label>Книга<select name="series" required>${opts(books.map((b) => [b.id, b.title]))}</select></label>
</fieldset>
 <fieldset id="book"><label>Автор оригинала<input name="author" required></label><label>Статус<select name="status">${opts(statuses)}</select></label><label>Возраст<select name="age">${opts(["0+", "12+", "16+", "18+"])}</select></label><label>Жанры и теги через запятую<input name="genres" placeholder="Ранобэ, Фэнтези"></label><label>Обложка<input name="cover" type="file" accept="image/png,image/jpeg,image/webp"></label></fieldset>
 <label>Заголовок<input name="title" required maxlength="150"></label>
 <label>Описание книги<textarea name="body" rows="12" required></textarea></label>
 <label>Загрузить текст из файла<input type="file" id="upload" accept=".txt,.md"></label>
 <label>Доступ<select name="visibility">${opts([
   ["public", "Для всех"],
   ["members", "Для участников"],
   ["paid", "Для подписчиков"],
 ])}</select></label>
 <button class="button" type="submit">Создать черновик в Ghost →</button><p id="notice" role="status"></p></form>`;
    $("#publish").classList.add("ac-panel", "nv-form");
    const f = $("#publish"),
      el = f.elements;
    function selectBook() {
      let editLink = $("#editNovel");
      if (!editLink) {
        editLink = document.createElement("a");
        editLink.id = "editNovel";
        editLink.textContent = "Редактировать карточку новеллы →";
        $("#chapter").append(editLink);
      }
      const selected = books.find((b) => b.id === el.series.value);
      editLink.hidden = !selected;
      if (selected) editLink.href = selected.link + "#edit";
      $("#studioChapters")?.remove();
      if (selected)
        editLink.insertAdjacentHTML(
          "afterend",
          '<div class="ac ch-actions" id="studioChapters">' +
            ChapterEditor.action(
              selected.link + "#chapter/new",
              "Добавить главу",
              "plus",
              "primary",
            ) +
            ChapterEditor.action(
              selected.link + "#chapters",
              "Управление главами",
              "list",
            ) +
            "</div>",
        );
    }
    const preselected = new URLSearchParams(location.hash.split("?")[1]).get(
      "book",
    );
    if (books.some((b) => b.id === preselected)) el.series.value = preselected;
    if (!books.length) {
      el.kind.selectedIndex = 1;
      el.kind.options[0].disabled = true;
    }
    el.series.onchange = selectBook;
    selectBook();
    function mode() {
      const isBook = !!el.kind.selectedIndex;
      $("#book").hidden = $("#book").disabled = !isBook;
      for (const field of ["title", "body", "visibility"])
        el[field].closest("label").hidden = el[field].disabled = !isBook;
      $("#upload").closest("label").hidden = !isBook;
      $("#notice").hidden = !isBook;
      f.querySelector("button[type=submit]").hidden = !isBook;

      $("#chapter").hidden = $("#chapter").disabled = isBook;
    }
    el.kind.onchange = mode;
    mode();
    $("#upload").onchange = async (e) => {
      if (e.target.files[0]) el.body.value = await e.target.files[0].text();
    };
    f.onsubmit = async (e) => {
      e.preventDefault();
      if (!el.kind.selectedIndex) return;
      const button = f.querySelector("button"),
        notice = $("#notice");
      button.disabled = true;
      notice.textContent = "Сохранение…";
      try {
        const v = Object.fromEntries(new FormData(f));
        const title = v.title.trim();
        if (
          !title ||
          !v.body.trim() ||
          !v.author.trim() ||
          title.startsWith("#")
        )
          throw Error("Проверьте заголовок, автора и описание книги.");
        if (
          books.some(
            (p) =>
              norm(p.title) === norm(title) ||
              norm(p.tagsOriginal) === norm(title),
          )
        )
          throw Error("Такой тайтл уже есть.");
        if (v.genres.split(",").some((s) => s.trim().startsWith("#")))
          throw Error("Введите жанры без служебных тегов.");
        const tags = [
          title,
          "#book",
          "Автор: " + v.author,
          v.status,
          v.age,
          ...v.genres.split(","),
        ];
        const post = {
          title,
          status: "draft",
          visibility: v.visibility,
          tags: tags
            .map((t) => t.trim())
            .filter(Boolean)
            .map((name) => ({ name })),
          html: v.body
            .split(/\r?\n/)
            .filter(Boolean)
            .map((line) => "<p>" + esc(line) + "</p>")
            .join(""),
        };
        if (v.cover?.size) {
          const data = new FormData();
          data.append("file", v.cover);
          post.feature_image = (
            await api("images/upload/", data)
          ).images[0].url;
        }
        const saved = (await api("posts/?source=html", { posts: [post] }))
          .posts[0];
        notice.innerHTML = `Черновик сохранён. <a href="/ghost/#/editor/post/${saved.id}">Открыть редактор и опубликовать →</a>`;
      } catch (err) {
        notice.textContent = err.message;
        button.disabled = false;
      }
    };
  }
  function route() {
    if (location.hash.startsWith("#/portal")) {
      if (!home.innerHTML) front();
      return;
    }
    Workshop.leave();
    Account.leave();
    const [key, params] = location.hash.split("?");
    document
      .querySelectorAll("header a")
      .forEach((a) =>
        a.toggleAttribute("aria-current", !!key && a.hash === key),
      );
    scrollTo(0, 0);
    if (window.NativeGhost && key === "#community") return Pages.discussions();
    if (
      window.NativeGhost &&
      [
        "#team",
        "#messages",
        "#cabinet",
        "#profile",
        "#notifications",
        "#manage",
        "#dev",
      ].includes(key)
    ) {
      home.innerHTML =
        '<div class="ac"><section class="ac-panel">Раздел доступен с серверным модулем Ghost Novels. <a href="/#catalog">В каталог</a></section></div>';
      return;
    }
    if (ER.route(key)) return;
    if (
      Account.open(key, new URLSearchParams(params), {
        books,
        chapters,
        shelves,
        library,
        historyMap,
        bookmarks,
      })
    )
      return;
    if (GN.route(key, new URLSearchParams(params), books, grid)) return;
    if (key === "#catalog")
      Pages.catalog(new URLSearchParams(params), {
        books,
        statuses,
        library,
        matches,
      });
    else if (key === "#studio") studio();
    else front();
  }
  if (home) {
    route();
    addEventListener("hashchange", route);
  } else if (books.length) detail(books[0], $("#data").dataset.current);
  if (
    !home &&
    $("#intro") &&
    !document.body.classList.contains("nv-detail") &&
    !$(".reader")
  ) {
    $("article").classList.add("nv-post");
    $("#intro").insertAdjacentHTML(
      "afterbegin",
      '<a class="nv-toBlogs" href="/#blogs">← Блоги и новости</a>',
    );
  }

  if ($("#data"))
    $("#data").dataset.loaded = [
      books.length,
      chapters.length,
      books.reduce((n, b) => n + b.list.length, 0),
    ].join("/");
}
init();
