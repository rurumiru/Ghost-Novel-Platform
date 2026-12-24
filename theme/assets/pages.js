window.Pages = (() => {
  const { icon, face } = Account;
  const q = (sel, r = document) => r.querySelector(sel);
  const txt = (v) =>
    String(v || "")
      .toLocaleLowerCase("ru")
      .replaceAll("ё", "е")
      .trim();
  const dt = (t) =>
    new Date(+t).toLocaleDateString("ru", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  const num = (v) =>
    Number(v || 0).toLocaleString("ru", { maximumFractionDigits: 2 });
  const link = (href, text, ic = "", style = "") =>
    `<a href="${esc(href)}" class="ac-btn ${style}">${ic ? icon(ic) : ""}${esc(text)}</a>`;
  const empty = (text, action = "") =>
    `<div class="ac-empty"><span>${icon("books")}</span><strong>${esc(text)}</strong>${action}</div>`;
  const pick = (name, title, options, value) =>
    `<label class="nv-pick">${esc(title)}<select name="${name}">${opts(options, value)}</select></label>`;
  const input = (key, ph, val = "") =>
    `<label class="ac-search">${icon("search")}<input type="search" name="${key}" aria-label="${esc(ph)}" placeholder="${esc(ph)}" value="${esc(val)}"></label>`;
  const tag = (t) =>
    `<a class="nv-tag" href="/#catalog?genre=${encodeURIComponent(t)}">${esc(t)}</a>`;
  const byName = (n) =>
    n ? `<a href="/#author?name=${encodeURIComponent(n)}">${esc(n)}</a>` : "";
  const cover = (b) =>
    b.image
      ? `<img class="nv-cover" loading="lazy" alt="" src="${esc(b.image)}">`
      : `<span class="nv-cover missing">${icon("story")}</span>`;
  const assets = [
    "ink-mountains",
    "blood-moon",
    "starry-night",
    "maple",
    "arcane",
    "sakura",
    "aurora",
    "elven-forest",
  ];
  document.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (
        img.tagName !== "IMG" ||
        img.dataset.fallback ||
        !img.closest(".nv,.notes,#hero")
      )
        return;
      img.dataset.fallback = "true";
      img.src = art(2);
    },
    true,
  );
  const art = (i) => `/assets/preset-${assets[i % assets.length]}.webp`;
  const backdrop = (b) =>
    (b.banner && !b.banner.includes("/content/images/demo/")
      ? b.banner
      : null) ||
    (b.link.endsWith("/novel-14/")
      ? "/assets/night-watch.png"
      : art([...b.title].reduce((n, c) => n + c.charCodeAt(0), 0)));
  const band = (title, desc, scene, cta = "") =>
    `<div class="nv-band"><img src="${esc(scene)}" alt=""><div><h1>${esc(title)}</h1><p>${esc(desc)}</p></div>${cta}</div>`;
  const tabs = (items, key, base, param = "tab") =>
    `<div class="nv-tabs">${Object.entries(items)
      .map(
        ([k, label]) =>
          `<a href="/#${base}?${param}=${k}" ${k === key ? 'aria-current="page"' : ""}>${esc(label)}</a>`,
      )
      .join("")}</div>`;
  const mount = (node, html) => {
    node.classList.add("ac", "nv");
    node.innerHTML = html;
    const a = q(".nv-tabs [aria-current]", node);
    if (a)
      a.parentElement.scrollLeft =
        a.offsetLeft - a.parentElement.firstChild.offsetLeft - 30;
  };
  const person = (uid) =>
    GN.session().ranks.find((p) => p.uid === uid) || { name: "Редакция", uid };
  const author = (p) =>
    `<span class="nv-user">${face(person(p.uid))}${GN.user(p.uid)}</span>`;

  function catalog(params, ctx) {
    const { books, statuses, library, matches } = ctx;
    const labels = [...new Set(books.flatMap((b) => b.labels))].sort((a, b) =>
      a.localeCompare(b, "ru"),
    );
    const state = Object.fromEntries(params);
    const field = (k, l, v, all = "Все") =>
      pick(k, l, [["", all], ...v], state[k]);
    const root = document.createElement("section");
    home.replaceChildren(root);
    mount(
      root,
      `<div class="ac-heading"><h1>Каталог <span class="nv-count" id="count"></span></h1><a class="ac-btn" id="random">${icon("swap")} Случайная книга</a></div>
 <form id="filters">
 <div class="nv-toolbar">${input("search", "Название, автор или жанр", state.search)}<button type="button" class="ac-btn nv-filterBtn" aria-expanded="false" aria-controls="facets">${icon("gear")} Фильтры<span></span></button>
 <select name="sort" aria-label="Сортировка">${opts([["", "По обновлению"], "По названию", "Больше глав", "Меньше глав", "Сначала новые"], state.sort)}</select>
 <div class="ac-switch">${["grid", "list"].map((k, i) => `<button class="ac-btn icon-btn" type="button" data-layout="${k}" aria-label="${i ? "Список" : "Плитка"}">${icon(k)}</button>`).join("")}</div></div>
 <div class="nv-results"><aside id="facets" class="ac-panel"><div class="ac-row"><h3>${icon("gear")} Фильтры</h3><button class="ac-btn text" type="reset">Сбросить</button></div>
 ${field("genre", "Жанр или тег", labels, "Любой жанр")}${field("except", "Исключить", labels, "Без исключений")}${field("status", "Статус", statuses)}${field("age", "Возраст", [...new Set(books.map((b) => b.age).filter(Boolean))].sort())}
 ${field(
   "shelf",
   "Библиотека",
   [
     ["saved", "В библиотеке"],
     ["new", "Вне библиотеки"],
   ],
   "Все книги",
 )}
 <button class="ac-btn primary nv-done" type="button">Показать книги</button></aside>
 <section><div class="nv-quick"></div><div id="list"></div></section></div></form>`,
    );
    const f = q("#filters"),
      all = q("#list"),
      quick = q(".nv-quick"),
      toggle = q(".nv-filterBtn");
    const popular = labels
      .filter((l) => l.length < 22)
      .sort(
        (a, b) =>
          books.filter((x) => x.labels.includes(b)).length -
          books.filter((x) => x.labels.includes(a)).length,
      );
    let layout =
      localStorage.getItem("gn.catalog") === "list" ? "list" : "grid";
    function draw() {
      Object.assign(state, Object.fromEntries(new FormData(f)));
      const { search, genre, except, status, age, sort, shelf } = state;
      const list = books.filter(
        (b) =>
          matches(b, search.trim()) &&
          (!genre || b.labels.includes(genre)) &&
          (!except || !b.labels.includes(except)) &&
          (!status || b.status === status) &&
          (!age || b.age === age) &&
          (!shelf || !!library[b.id] === (shelf === "saved")),
      );
      list.sort((a, b) =>
        sort === "По названию"
          ? a.title.localeCompare(b.title, "ru")
          : sort === "Больше глав"
            ? b.list.length - a.list.length
            : sort === "Меньше глав"
              ? a.list.length - b.list.length
              : sort === "Сначала новые"
                ? b.time - a.time
                : b.last - a.last,
      );
      q("#count").textContent = num(list.length);
      q(".nv-done").textContent = "Показать · " + num(list.length);
      q("span", toggle).textContent =
        [genre, except, status, age, shelf].filter(Boolean).length || "";
      q("#random").hidden = !list.length;
      if (list.length)
        q("#random").href = list[Math.floor(Math.random() * list.length)].link;
      for (const el of f.querySelectorAll("[data-layout]"))
        el.setAttribute("aria-pressed", el.dataset.layout === layout);
      const chips = [...new Set([genre, ...popular])]
        .filter(Boolean)
        .slice(0, 7);
      quick.innerHTML = [["", "Все жанры"], ...chips.map((t) => [t, t])]
        .map(
          ([v, t]) =>
            `<button type="button" data-genre="${esc(v)}" aria-pressed="${v === genre}">${esc(t)}</button>`,
        )
        .join("");
      all.className = "nv-books " + layout + "Mode";
      all.innerHTML =
        list
          .map((b) => {
            const r = GN.session().rating.find((t) => t.book === b.id);
            return `<a class="card" href="${esc(b.link)}"><div class="nv-poster">${cover(b)}${b.age ? `<small>${esc(b.age)}</small>` : ""}${library[b.id] ? `<span title="${esc(library[b.id])}">${icon("bookmark")}</span>` : ""}</div><div><small class="nv-meta">${r ? `<b>★ ${num(r.score)}</b>` : ""}${b.list.length} гл. · ${esc(b.status || "Без статуса")}</small><strong>${esc(b.title)}</strong><small>${esc(b.author)}</small><p>${esc(b.description)}</p><div class="nv-labels">${b.labels
              .slice(0, 3)
              .map((t) => `<span class="nv-tag">${esc(t)}</span>`)
              .join("")}</div></div></a>`;
          })
          .join("") ||
        empty(
          "Книг по этим условиям нет",
          '<button type="reset" class="ac-btn primary">Сбросить фильтры</button>',
        );
      const query = new URLSearchParams(
        [...new FormData(f)].filter(([, v]) => v),
      );
      history.replaceState(
        null,
        "",
        "/#catalog" + (query.size ? "?" + query : ""),
      );
    }
    f.oninput = draw;
    f.onsubmit = (e) => e.preventDefault();
    f.onreset = (e) => {
      e.preventDefault();
      catalog(new URLSearchParams(), ctx);
    };
    toggle.onclick = () =>
      toggle.setAttribute("aria-expanded", f.classList.toggle("expanded"));
    q(".nv-done").onclick = () => toggle.click();
    f.onclick = (e) => {
      const el = e.target.closest("button");
      if (!el) return;
      if (el.dataset.layout) {
        layout = el.dataset.layout;
        localStorage.setItem("gn.catalog", layout);
        draw();
      }
      if (el.dataset.genre !== undefined) {
        f.elements.genre.value = el.dataset.genre;
        draw();
      }
    };
    draw();
  }
  function novel(b, { shelves, library, bookmarks, historyMap, statuses }) {
    const s = GN.session(),
      intro = q("#intro"),
      text = q("#text"),
      after = q("#after"),
      social = q("#social"),
      comments = q(".comments");
    const team =
      !s.native &&
      (s.admin || s.teams.some((t) => t.book?.id === b.id && t.accepted));
    const rights = ChapterEditor.rights(b);
    const canEdit = s.staff || (s.native && location.hash === "#edit");
    if (team) q("#er-team").href = "#team";
    if (s.staff)
      q("nav .write").href = "/#studio?book=" + encodeURIComponent(b.id);
    const score = s.rating.find((r) => r.book === b.id);
    const c = b.resume,
      finished = historyMap[b.id]?.percent === 100;
    const next = finished ? b.list[b.list.indexOf(c) + 1] : null;
    const target = next || c || b.list[0];
    document.body.classList.add("nv-detail");
    intro.parentElement.classList.add("nv-article");
    intro.className = "ac nv";
    after.className = "ac nv";
    const extra = document.createElement("section");
    extra.id = "bookArea";
    intro.after(extra);
    const nav = (active) =>
      `<div class="nv-tabs nv-booktabs">${[["book", "О книге", "story"], ["chapters", "Главы · " + b.list.length, "list"], ...(s.reviews ? [["reviews", "Рецензии" + (score ? " · " + score.n : ""), "star"]] : []), ...(team ? [["team", "Мастерская", "quill"]] : []), ...(canEdit ? [["edit", "Редактировать", "pen"]] : [])].map(([key, title, ic]) => `<a href="#${key}" ${key === active ? 'aria-current="page"' : ""}>${icon(ic)}${title}</a>`).join("")}</div>`;
    let reversed = false,
      phrase = "",
      dispose,
      previous;
    function toc() {
      let volume = "";
      const items = b.list.filter((x) =>
        txt(x.title + " " + x.tags.join(" ")).includes(txt(phrase)),
      );
      q("#toc").innerHTML =
        (reversed ? items.reverse() : items)
          .map((x) => {
            const v = x.tags.find((t) => t.startsWith("Том ")) || "Главы";
            const section = volume === v ? "" : `<h3>${esc(v)}</h3>`;
            volume = v;
            const locked = x.access === "false";
            const editButton = rights.staff
              ? ChapterEditor.action(
                  "#chapter/" + x.id,
                  "Редактировать",
                  "pen",
                  "text",
                )
              : rights.translate
                ? '<a href="#team" data-translate="' +
                  esc(x.id) +
                  '" class="ac-btn text">' +
                  icon("quill") +
                  "Перевод</a>"
                : "";
            return `${section}<div class="ch-row"><a class="nv-chapter ${x === c ? "current" : ""}" href="${esc(x.link)}"><span>${bookmarks[x.id] ? icon("bookmark") : ""}${esc(x.title)}</span><small>${locked ? esc(x.price || "Закрыто") : x === c ? (finished ? "Прочитано" : "Продолжить") : dt(x.time)}${icon("right")}</small></a>${editButton}</div>`;
          })
          .join("") ||
        empty(phrase ? "Главы не найдены" : "Первая глава ещё не опубликована");
    }
    function render() {
      if (location.hash.startsWith("#/portal")) return;
      const hash = location.hash.slice(1);
      if (dispose && !dispose.leave()) {
        history.replaceState(null, "", location.pathname + "#" + previous);
        return;
      }
      previous = hash;
      dispose?.cleanup();
      dispose = null;
      Workshop.leave();
      ER.cancel();
      const tool = hash === "team" && team,
        edit = hash === "edit" && canEdit;
      const chapter = hash.startsWith("chapter/") && rights.write;
      const compact = tool || edit || chapter;
      document.body.classList.toggle("nv-tools", compact);
      text.hidden = after.hidden = social.hidden = comments.hidden = compact;
      extra.innerHTML = "";
      extra.hidden = !compact;
      if (compact) {
        intro.innerHTML =
          `<div class="nv-mini"><a href="#book">${icon("back")} ${esc(b.title)}</a></div>` +
          nav(chapter ? "chapters" : hash);
        const active = q(".nv-tabs [aria-current]", intro);
        if (active)
          active.parentElement.scrollLeft =
            active.offsetLeft - active.parentElement.firstChild.offsetLeft - 25;
        scrollTo(0, 0);
        if (tool) {
          extra.innerHTML = '<div id="workhost"></div>';
          ER.route("#team");
        } else {
          extra.innerHTML = '<div id="bookEdit" class="ac nv"></div>';
          dispose = chapter
            ? ChapterEditor.start(b, hash.slice(8), q("#bookEdit"))
            : BookEditor.start(b, statuses, q("#bookEdit"));
        }
        return;
      }
      intro.innerHTML = `<section class="nv-title">
  <img class="nv-back" alt="" src="${esc(backdrop(b))}">
  <div class="nv-jacket">${cover(b)}</div><div class="nv-name">
  <a class="nv-backlink" href="/#catalog">${icon("back")} Каталог</a>
  <h1>${esc(b.title)}</h1><div class="nv-by">${byName(b.author)}${b.age ? `<span>${esc(b.age)}</span>` : ""}</div>
  <div class="nv-facts">${b.status ? `<span><i></i>${esc(b.status)}</span>` : ""}<span>${b.list.length} гл.</span>${score ? `<span>★ ${num(score.score)} / 5</span>` : ""}</div></div>
  <div class="nv-read">${target ? link(target.link, next ? "Следующая глава" : c ? "Продолжить" : "Читать", "story", "primary button") : ""}<label>${icon("bookmark")}<select id="add" aria-label="Полка">${opts([["", library[b.id] ? "Убрать с полки" : "В библиотеку"], ...shelves], library[b.id])}</select></label></div></section>
  ${nav(["chapters", "reviews"].includes(hash) ? hash : "book")}
  ${rights.write ? '<div class="ch-actions">' + ChapterEditor.add() + ChapterEditor.action("#chapters", "Управление главами", "list") + "</div>" : ""}
  <div class="nv-labels">${b.labels.map(tag).join("")}</div><h2>Описание</h2>`;
      q("#add").onchange = async (e) => {
        const el = e.target,
          value = el.value;
        el.disabled = true;
        if ((await ER.sync("library", b.id, value)) !== false) {
          library[b.id] = value;
          el.options[0].textContent = value ? "Убрать с полки" : "В библиотеку";
          ER.toast(value ? "Полка обновлена" : "Книга убрана с полки");
        } else el.value = library[b.id] || "";
        el.disabled = false;
      };
      after.innerHTML = `<div class="ac-heading"><h2>Оглавление <span class="nv-count">${b.list.length}</span></h2><div class="ac-buttons">${rights.write ? ChapterEditor.add() : ""}<button class="ac-btn" id="reverse">${reversed ? "С начала ↑" : "С конца ↓"}</button></div></div><div id="chDrafts"></div>${input("seekChapter", "Номер, том или название главы", phrase)}<div id="toc"></div>`;
      ChapterEditor.list(b, q("#chDrafts"));
      q("#toc").onclick = (e) => {
        const el = e.target.closest("[data-translate]");
        if (el) ER.selectChapter(b.id, el.dataset.translate);
      };
      q("#reverse").onclick = (e) => {
        reversed = !reversed;
        e.currentTarget.textContent = reversed ? "С начала ↑" : "С конца ↓";
        toc();
      };
      q("input", after).oninput = (e) => {
        phrase = e.target.value;
        toc();
      };
      toc();
      if (!s.native && !social.innerHTML) ER.social(b.id);
      if (hash === "chapters") after.scrollIntoView();
      else if (hash === "reviews") social.scrollIntoView();
      else if (hash === "book") scrollTo(0, 0);
      else if (
        hash === "team" ||
        hash === "edit" ||
        hash.startsWith("chapter/")
      )
        ER.toast("Для этого действия нужны права на книгу");
    }
    render();
    addEventListener("hashchange", render);
  }
  async function journal(node, params) {
    const s = GN.session(),
      native = s.native;
    if (!s.blogs) {
      mount(node, empty("Блоги отключены"));
      return;
    }
    const posts = await GN.api("blogs");
    if (!node.isConnected) return;
    const p = posts.find((x) => String(x.id) === params.get("id"));
    const mine = !native && p && s.me?.uid === p.uid && p.kind === "blog";
    const kinds = { blog: "Блоги", guide: "Руководства", news: "Новости" };
    const image = (x) =>
      x.image || { guide: art(0), news: art(2) }[x.kind] || art(3);
    const by = (x) =>
      native || x.link ? `<span>${esc(x.name)}</span>` : author(x);
    const back = link("/#blogs", "Все записи", "back", "text");
    if (!native && (params.has("new") || (mine && params.has("edit")))) {
      if (!s.me) {
        node.innerHTML = GN.login("#blogs");
        return;
      }
      mount(
        node,
        `${back}<div class="nv-compose ac-panel"><h1>${mine ? "Редактировать запись" : "Новая запись"}</h1><form id="blog" class="nv-form">
  <input name="item" required aria-label="Заголовок" placeholder="Заголовок" maxlength="150" value="${mine ? esc(p.item) : ""}">
  <textarea name="body" aria-label="Текст записи" required rows="12" maxlength="20000" placeholder="Поделитесь новостями или расскажите о работе над книгой…">${mine ? esc(p.body) : ""}</textarea>
  <div class="ac-row"><small id="length"></small><div class="ac-buttons"><button type="button" class="ac-btn" id="previewPost">${icon("eye")} Просмотр</button><button type="submit" class="ac-btn primary">${mine ? "Сохранить" : "Опубликовать"}</button></div></div></form></div><dialog class="ac-modal nv-preview"></dialog>`,
      );
      const f = q("#blog"),
        key = `gn.blog.${s.me.uid}.${mine ? p.id : "new"}`,
        draft = JSON.parse(sessionStorage.getItem(key) || "null");
      if (draft)
        for (const k of ["item", "body"]) f.elements[k].value = draft[k];
      const update = () =>
        (q("#length").textContent =
          num(f.elements.body.value.length) + " / 20 000");
      update();
      f.oninput = () => {
        sessionStorage.setItem(
          key,
          JSON.stringify(Object.fromEntries(new FormData(f))),
        );
        update();
      };
      q("#previewPost").onclick = () => {
        const dialog = q("dialog", node);
        dialog.innerHTML = `<form method="dialog"><button class="ac-btn">Закрыть</button></form><h2>${esc(f.elements.item.value)}</h2><p class="preserve">${esc(f.elements.body.value)}</p>`;
        dialog.showModal();
      };
      GN.submit(f, async (d) => {
        if (mine) d.id = p.id;
        const r = await GN.api("blog", d);
        sessionStorage.removeItem(key);
        s.news = await GN.api("blogs");
        if (node.isConnected) location.hash = "#blogs?id=" + r.id;
      });
      return;
    }
    if (p && !native) {
      mount(
        node,
        `<div class="nv-story"><div class="ac-row">${back}${mine ? link("/#blogs?id=" + p.id + "&edit=1", "Редактировать", "pen") : ""}</div>
  ${band(p.item, kinds[p.kind] + " · " + dt(p.at), image(p))}
  <div class="nv-prose">${by(p)}<div class="preserve">${esc(p.body)}</div></div>
  ${posts.filter((x) => x.id !== p.id).length ? "<h2>Читайте также</h2>" + GN.notes(posts.filter((x) => x.id !== p.id).slice(0, 2)) : ""}</div>`,
      );
      return;
    }
    const mode = Object.hasOwn(kinds, params.get("type"))
      ? params.get("type")
      : "";
    mount(
      node,
      `<div class="ac-heading"><h1>Блоги и новости</h1>${native ? (s.staff ? link("/ghost/#/editor/post", "Новая запись", "pen") : "") : s.me ? link("/#blogs?new=1", "Написать в блог", "pen", "primary") : ""}</div>
 <div class="nv-feedbar">${tabs({ "": "Все записи", ...kinds }, mode, "blogs", "type")}${input("search", "Поиск по записям")}</div><div id="nvFeed"></div>`,
    );
    const search = q("input", node);
    const draw = () => {
      const results = posts.filter(
        (x) =>
          (!mode || x.kind === mode) &&
          txt(
            [x.item, x.body, x.name || person(x.uid).name].join(" "),
          ).includes(txt(search.value)),
      );
      const href = (x) => (x.link ? x.link : "/#blogs?id=" + x.id);
      const [first, ...rest] = results;
      const cards = rest
        .map(
          (
            x,
          ) => `<section><a class="nv-art" href="${esc(href(x))}" aria-label="${esc(x.item)}"><img loading="lazy" src="${esc(image(x))}" alt=""></a>
   <div><small>${kinds[x.kind]} · ${dt(x.at)}</small><h3><a href="${esc(href(x))}">${esc(x.item)}</a></h3><p>${esc(x.body.slice(0, 240))}</p>${by(x)}</div></section>`,
        )
        .join("");
      q("#nvFeed").innerHTML = first
        ? `<a href="${esc(href(first))}" class="nv-featured">${band(first.item, kinds[first.kind] + " · " + dt(first.at), image(first), `<span>Читать ${icon("arrow")}</span>`)}</a><div class="notes nv-posts">${cards}</div>`
        : empty("Записей пока нет");
    };
    search.oninput = draw;
    draw();
  }
  async function community(node, { kinds, status, btn, form }) {
    const s = GN.session(),
      me = s.me;
    const rows = await GN.api("board");
    if (!node.isConnected) return;
    const params = new URLSearchParams(location.hash.split("?")[1]);
    const choices = Object.entries(kinds)
      .slice(0, s.admin && s.blogs ? 6 : 3)
      .filter(([k]) => k !== "apply" || s.openApplications);
    const modes = {
      all: "Все",
      request: "Предложения",
      ...(me ? { mine: "Мои обращения" } : {}),
      ...(s.admin ? { apply: "Заявки", report: "Жалобы" } : {}),
    };
    const mode = Object.hasOwn(modes, params.get("tab"))
      ? params.get("tab")
      : "all";
    const call = me
      ? '<button class="ac-btn primary" type="button" id="startTopic">' +
        icon("plus") +
        " Создать тему</button>"
      : s.snapshot || s.inboxOnly
        ? ""
        : link("#/portal/signin", "Войти", "person", "primary");
    mount(
      node,
      `${band("Сообщество", "Предложения книг, заявки в команды и обсуждения", art(7), call)}
 <div class="nv-board"><div><div class="nv-feedbar">${tabs(modes, mode, "community")}</div>${input("search", "Поиск по темам")}<div id="nvTopics"></div></div><aside>
 <section class="ac-panel"><h2>Быстрые действия</h2>${choices
   .slice(0, 3)
   .map(
     ([k, l], i) =>
       `<button class="ac-btn text" type="button" data-kind="${k}">${icon(["books", "person", "bell"][i])} ${l} ${icon("right")}</button>`,
   )
   .join("")}</section>
 <section class="ac-panel"><h2>Участники</h2>${link("/#authors", "Авторы и переводчики", "quill", "text")}${link("/#rating?tab=people", "Рейтинг участников", "star", "text")}${s.blogs ? link("/#blogs", "Блоги и новости", "pen", "text") : ""}</section></aside></div>
 <dialog class="ac-modal nv-topic"><div class="ac-row"><h2>Новая тема</h2><button class="ac-btn icon-btn" aria-label="Закрыть">${icon("close")}</button></div>
 ${me ? form("submit", `${pick("kind", "Раздел", choices, "request")}<label>Заголовок<input name="item" required maxlength="150" placeholder="Тема или название книги"></label><label>Подробности<textarea required name="body" rows="6" maxlength="10000"></textarea></label><small id="scope"></small>`, "Отправить") : s.snapshot ? "Вход на снимке отключён." : `<p>Войдите, чтобы создать тему.</p>${call}`}</dialog>`,
    );
    const search = q(".ac-search input", node),
      dialog = q("dialog", node);
    q('[aria-label="Закрыть"]', dialog).onclick = () => dialog.close();
    function draw() {
      q("#nvTopics").innerHTML =
        rows
          .filter(
            (t) =>
              (mode === "all" ||
                (mode === "mine" ? t.uid === me.uid : t.kind === mode)) &&
              txt(t.item + " " + t.body + " " + t.name).includes(
                txt(search.value),
              ),
          )
          .map(
            (
              t,
            ) => `<section class="ac-panel"><div class="ac-row"><small>${esc(kinds[t.kind])} · ${dt(t.at)}</small><span class="nv-tag">${esc(status[t.status] || t.status)}</span></div><h3>${esc(t.item)}</h3><div class="preserve">${esc(t.body)}</div><div class="ac-row">${author(t)}${["apply", "report"].includes(t.kind) ? "<small>Приватно</small>" : ""}</div>
  ${s.admin ? `<div class="ac-buttons">${["accepted", "closed", "hidden"].map((k, i) => btn(["Принять", "Закрыть", "Скрыть"][i], "moderate", { id: t.id, status: k }, "ac-btn")).join("")}</div>` : ""}</section>`,
          )
          .join("") || empty("Пока нет тем");
    }
    search.oninput = draw;
    draw();
    const kind = q("select", dialog);
    if (kind)
      kind.onchange = () =>
        (q("#scope", dialog).textContent = ["apply", "report"].includes(
          kind.value,
        )
          ? "Видно только вам и администрации."
          : "Тему увидят все посетители сайта.");
    for (const el of node.querySelectorAll("#startTopic,[data-kind]"))
      el.onclick = () => {
        if (kind) {
          kind.value = el.dataset.kind || "request";
          kind.onchange();
        }
        dialog.showModal();
      };
  }
  async function ranking(node, params, books) {
    const s = GN.session(),
      v = await GN.api("ranking");
    if (!node.isConnected) return;
    const modes = s.native
      ? { score: "По числу глав", trend: "По обновлению" }
      : {
          score: "Книги",
          trend: "Тренды",
          people: "Участники",
          ...(s.snapshot ? { monthly: "За месяц" } : {}),
        };
    const mode = Object.hasOwn(modes, params.get("tab"))
      ? params.get("tab")
      : "score";
    const people = mode === "people";
    const rows = people
      ? v.ranks
      : v.rating
          .map((x) => ({ ...x, b: books.find((b) => b.id === x.book) }))
          .filter((x) => x.b)
          .sort((a, b) => (b[mode] || 0) - (a[mode] || 0));
    const units = s.native
      ? mode === "trend"
        ? "Обновлено"
        : "Глав"
      : mode === "trend"
        ? "Динамика"
        : "Баллы";
    const title = people
      ? "Участники"
      : mode === "trend"
        ? "В тренде"
        : "Рейтинг книг";
    mount(
      node,
      `${band(title, s.snapshot ? "Архив за 29 сентября 2026 года" : s.native ? "По опубликованным главам" : people ? "Вклад читателей и участников команд" : mode === "trend" ? "Какие книги набирают популярность" : "Книги по баллам рейтинга Ghost Novels", art(0))}
 <div class="nv-feedbar">${tabs(modes, mode, "rating")}${input("search", people ? "Найти участника" : "Найти книгу")}</div><div class="nv-ranks ac-panel"></div>`,
    );
    const search = q("input", node);
    function draw() {
      const lines = rows
        .map((r, i) => {
          const p = people ? person(r.uid) : null,
            b = r.b,
            name = people ? p.name : b.title;
          if (!txt(name + " " + (b?.author || "")).includes(txt(search.value)))
            return "";
          const url = people
            ? s.publicProfiles
              ? "/#profile?id=" + encodeURIComponent(r.uid)
              : ""
            : b.link;
          return `<${url ? 'a href="' + esc(url) + '"' : "div"} class="nv-rank erline" data-place="${i + 1}"><b>${i + 1}</b>${people ? face(p) : cover(b)}<div><strong>${esc(name)}</strong><small>${people ? ER.rank(p.level || 1) : esc([b.author, b.status].filter(Boolean).join(" · "))}</small></div><span>${people ? "Ур. " + num(p.level) : b.list.length + " гл."}</span><b>${s.native && mode === "trend" ? dt(r.trend) : num(r[people ? "score" : mode])}</b></${url ? "a" : "div"}>`;
        })
        .join("");
      q(".nv-ranks").innerHTML = lines
        ? `<div class="ac-row"><small>Место · ${people ? "Участник" : "Новелла"}</small><small>${units}</small></div>` +
          lines
        : empty("Ничего не найдено");
    }
    search.oninput = draw;
    draw();
  }
  function discussions() {
    const node = document.createElement("section");
    home.replaceChildren(node);
    const topics = GN.session().news;
    mount(
      node,
      `${band("Сообщество", "Обсуждения под записями редакции", art(7))}<div class="nv-board"><div>${input("search", "Поиск по темам")}<div id="nvTopics"></div></div><aside class="ac-panel"><h2>Разделы</h2>${link("/#authors", "Авторы", "quill", "text")}${link("/#blogs", "Блоги и новости", "pen", "text")}${link("/#catalog", "Каталог", "books", "text")}</aside></div>`,
    );
    const search = q("input", node);
    const draw = () =>
      (q("#nvTopics", node).innerHTML =
        topics
          .filter((t) => txt(t.item + " " + t.body).includes(txt(search.value)))
          .map(
            (t) =>
              `<section class="ac-panel"><small>${esc(t.name)} · ${dt(t.at)}</small><h3><a href="${esc(t.link)}">${esc(t.item)}</a></h3><div class="preserve">${esc(t.body)}</div>${link(t.link + "#discussion", "К обсуждению", "chat", "text")}</section>`,
          )
          .join("") || empty("Пока нет тем"));
    search.oninput = draw;
    draw();
  }
  return { catalog, novel, community, ranking, journal, discussions };
})();
