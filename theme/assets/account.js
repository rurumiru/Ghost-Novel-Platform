window.Account = (function () {
  "use strict";
  const paths = {
    home: "M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z",
    person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
    books: "M4 4v16M8 4v16m5-15 4-1 4 15-4 1zM4 8h4M4 16h4",
    story: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    chat: "M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 1-2M7 9h10M7 13h6",
    bell: "M3 17q2-2 2-6V9a7 7 0 0 1 14 0v2q0 4 2 6zM9 20q3 4 6 0",
    wallet:
      "M20 8V5a1 1 0 0 0-1-1H5a2 2 0 1 0 0 4h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V6M21 12h-5a2 2 0 0 0 0 4h5",
    pen: "m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4",
    quill: "M4 20 15 9M6 17 7 8Q8 3 21 3q0 6-3 9h-5l2 2-3 2z",
    gear: "M4 7h3m4 0h9M4 17h9m4 0h3M7 5h4v4H7zm6 10h4v4h-4z",
    arrow: "M4 12h16m-6-6 6 6-6 6",
    back: "M20 12H4m6-6-6 6 6 6",
    right: "m9 6 6 6-6 6",
    left: "m15 6-6 6 6 6",
    more: "M5 11h.2v.2H5zm7 0h.2v.2H12zm7 0h.2v.2H19z",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6",
    close: "M6 6l12 12M6 18 18 6",
    plus: "M12 4v16M4 12h16",
    grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    list: "M4 5h.2M9 5h11M4 12h.2M9 12h11M4 19h.2M9 19h11",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l4 2",
    bookmark: "M6 3h12v18l-6-4-6 4z",
    tick: "m4 13 5 5L20 6",
    seen: "m1 12 5 5L16 6m-6 9 3 2 10-11",
    send: "M3 3 21 12 3 21l3-9zm3 9h15",
    smile: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 14q4 5 8 0M9 9v1m6-1v1",
    ban: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M6 6l12 12",
    coin: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7l4 5-4 5-4-5z",
    star: "m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3z",
    eye: "M2 12Q12 -3 22 12 12 27 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 1 0 0 6",
    down: "M12 4v16m-6-6 6 6 6-6",
    up: "M12 20V4m-6 6 6-6 6 6",
    swap: "M8 4v16m-4-4 4 4 4-4m4 4V4m-4 4 4-4 4 4",
  };
  const icon = (k) =>
    `<svg class="ac-icon" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const covers = {
    "night-watch": "Ночной страж",
    "ink-rogue": "Странник",
    "ink-blade": "Клинок",
    "ink-mountains": "Горы",
    "blood-moon": "Красная луна",
    maple: "Клён",
    sakura: "Сакура",
    "starry-night": "Звёзды",
    aurora: "Сияние",
    arcane: "Магия",
    "elven-forest": "Лес",
  };
  const coverPath = (k) =>
    k === "night-watch"
      ? "/assets/night-watch.png"
      : `/assets/preset-${Object.hasOwn(covers, k) ? k : "starry-night"}.webp`;
  const faces = {
    initial: "Инициалы",
    portrait: "Воительница",
    ghost: "Призрак",
    blade: "Клинок",
    rogue: "Странник",
    moon: "Луна",
    sky: "Сияние",
    forest: "Лес",
  };
  const art = {
    portrait: "/assets/avatar.webp",
    ghost: "/assets/ghost-lilac.png",
    blade: coverPath("ink-blade"),
    rogue: coverPath("ink-rogue"),
    moon: coverPath("blood-moon"),
    sky: coverPath("aurora"),
    forest: coverPath("elven-forest"),
  };
  const code = (str = "") =>
    Array.from(str).reduce((a, c) => (a * 31 + c.codePointAt(0)) % 65521, 0);
  const num = (n) => Number(n || 0).toLocaleString("ru");
  const date = (n, full = false) =>
    new Date(n).toLocaleDateString("ru", {
      day: "numeric",
      month: full ? "long" : "short",
      year: "numeric",
    });
  const time = (n) =>
    new Date(n).toLocaleTimeString("ru", {
      hour: "2-digit",
      minute: "2-digit",
    });
  const sameDay = (x, y) =>
    new Date(x).toDateString() === new Date(y).toDateString();
  const short = (n) =>
    sameDay(n, Date.now())
      ? time(n)
      : new Date(n).toLocaleDateString("ru", {
          day: "numeric",
          month: "short",
        });
  const profileLink = (id) => "/#profile?id=" + encodeURIComponent(id);
  const authorLink = (name) => "/#author?name=" + encodeURIComponent(name);
  const messageLink = (id) => "/#messages?to=" + encodeURIComponent(id);
  const norm = (s) =>
    String(s || "")
      .toLocaleLowerCase("ru")
      .replaceAll("ё", "е")
      .trim();
  const personFace = (p) =>
    p.avatar ||
    {
      "demo-translator": "portrait",
      "demo-editor": "rogue",
      "demo-reader": "ghost",
      "demo-lead": "moon",
      "demo-author": "blade",
      "demo-plus": "sky",
    }[p.uid] ||
    "initial";
  function face(person, type = personFace(person)) {
    const text =
      person.name
        ?.trim()
        .split(/\s+/)
        .filter((w) => /[\p{L}\d]/u.test(w) && w !== "DEV")
        .slice(0, 2)
        .map((w) => Array.from(w)[0])
        .join("")
        .toUpperCase() || "G";
    return `<span class="ac-face face-${Object.hasOwn(faces, type) ? type : "initial"}" style="--h:${code(person.uid || person.name) % 360}" aria-hidden="true">${Object.hasOwn(art, type) ? `<img alt="" src="${art[type]}">` : esc(text)}</span>`;
  }
  const btn = (label, action, attrs = "", style = "") =>
    `<button type="button" class="ac-btn ${style}" data-action="${action}" ${attrs}>${label}</button>`;
  const mini = (key, action, title) =>
    btn(
      icon(key),
      action,
      `title="${title}" aria-label="${title}"`,
      "icon-btn",
    );
  const link = (href, label, k = "", cls = "") =>
    `<a class="ac-btn ${cls}" href="${esc(href)}">${k ? icon(k) : ""}${esc(label)}</a>`;
  const heading = (label, extra = "") =>
    `<div class="ac-heading"><h1>${esc(label)}</h1>${extra}</div>`;
  const search = (id, ph) =>
    `<label class="ac-search">${icon("search")}<input type="search" id="${id}" placeholder="${ph}" aria-label="${ph}"></label>`;
  const empty = (k, title, desc = "", cta = "") =>
    `<div class="ac-empty"><span>${icon(k)}</span><strong>${esc(title)}</strong>${desc ? `<small>${esc(desc)}</small>` : ""}${cta}</div>`;
  const img = (b) =>
    b.image
      ? `<img class="ac-cover" src="${esc(b.image)}" alt="" loading="lazy">`
      : `<span class="ac-cover">${icon("story")}</span>`;
  const tabBar = (tabs, active) =>
    `<div class="ac-tabs">${tabs.map(([k, label, n]) => `<button type="button" data-tab="${k}" aria-pressed="${active === k}">${esc(label)}${n != null ? `<span>${n}</span>` : ""}</button>`).join("")}</div>`;
  function tabs(node, items, render, first = items[0][0]) {
    node.innerHTML = tabBar(items, first) + '<div class="ac-tab-body"></div>';
    const body = node.lastElementChild;
    node.firstElementChild.onclick = (e) => {
      const b = e.target.closest("[data-tab]");
      if (!b) return;
      for (const x of node.firstElementChild.children)
        x.setAttribute("aria-pressed", String(x === b));
      const strip = b.parentElement;
      strip.scrollLeft =
        b.offsetLeft -
        strip.firstElementChild.offsetLeft -
        (strip.clientWidth - b.offsetWidth) / 2;
      render(body, b.dataset.tab);
    };
    render(body, first);
  }
  function popup(root, title, html, onSubmit) {
    const dialog = root.querySelector("dialog.ac-modal");
    dialog.innerHTML = `<div class="ac-row"><h2>${esc(title)}</h2>${mini("close", "cancel", "Закрыть")}</div>${html}<p class="ac-error" role="alert"></p>`;
    dialog.querySelector("[data-action=cancel]").onclick = () => dialog.close();
    const form = dialog.querySelector("form");
    if (form && onSubmit)
      form.onsubmit = async (ev) => {
        ev.preventDefault();
        const button = form.querySelector("button[type=submit]");
        if (button.disabled) return;
        button.disabled = true;
        try {
          await onSubmit(Object.fromEntries(new FormData(form)), dialog);
        } catch (err) {
          dialog.querySelector(".ac-error").textContent = err.message;
        } finally {
          button.disabled = false;
        }
      };
    dialog.setAttribute("aria-label", title);
    dialog.showModal();
    dialog.scrollTop = 0;
    return dialog;
  }
  const catalogLink = () =>
    link("/#catalog", "Перейти в каталог", "books", "primary");
  const section = (label, more = "") =>
    `<div class="ac-row section-title"><h2>${esc(label)}</h2>${more}</div>`;
  const pass =
    (root, cb) =>
    async (...args) => {
      try {
        await cb(...args);
      } catch (err) {
        if (root.isConnected) ER.toast(err.message);
      }
    };
  const progress = (n) =>
    `<span class="ac-progress"><i style="width:${Math.min(100, Math.max(0, +n || 0))}%"></i></span>`;
  const amount = (n) => `${num(n)} мон.`;
  const personal = new Set([
    "#profile",
    "#messages",
    "#cabinet",
    "#library",
    "#notifications",
    "#authors",
    "#author",
  ]);
  let active;
  function leave() {
    if (active) $("#ertoast").hidden = true;
    active?.abort();
    active = null;
    document.body.classList.remove("in-account", "in-chat");
  }
  function nav(s, key) {
    const links = [
      ["profile", "home", "Обзор"],
      ["library", "books", "Библиотека"],
      ...(s.messages ? [["messages", "chat", "Сообщения", s.unread]] : []),
      [
        "notifications",
        "bell",
        "Уведомления",
        s.alerts.filter((x) => !x.seen).length,
      ],
      ["cabinet", "wallet", "Кошелёк и Plus"],
    ];
    const tools = [
      ...(s.admin || s.teams.some((x) => x.book)
        ? [["team", "quill", "Мастерская"]]
        : []),
      ...(s.blogs ? [["blogs?new=1", "pen", "Запись в блог"]] : []),
      ...(s.staff ? [["studio", "plus", "Публикация"]] : []),
      ...(s.admin ? [["manage", "gear", "Управление"]] : []),
    ];
    const shortLabels = {
      profile: "Обзор",
      library: "Книги",
      messages: "Чаты",
      notifications: "События",
      cabinet: "Кошелёк",
    };
    const list = (arr) =>
      arr
        .map(
          ([k, ic, title, badge]) =>
            `<a href="/#${k}" ${key === "#" + k ? 'aria-current="page"' : ""} title="${title}">${icon(ic)}<span>${title}</span>${shortLabels[k] ? `<span class="ac-short">${shortLabels[k]}</span>` : ""}${badge ? `<b>${badge}</b>` : ""}</a>`,
        )
        .join("");
    return `<aside class="ac-nav"><div><small>Мой кабинет</small>${list(links)}<button type="button" class="ac-extra" aria-expanded="false">${icon("gear")}Ещё</button></div>${tools.length ? `<div><small>Творчество</small>${list(tools)}</div>` : ""}<div>${list([s.dev ? ["dev", "swap", "Сменить роль"] : s.staff ? ["/ghost", "gear", "Редакция Ghost"] : ["/portal/account", "gear", "Аккаунт Ghost"]]).replace("/#/ghost", "/ghost/")}</div></aside>`;
  }
  function open(key, params, data) {
    if (!personal.has(key)) return false;
    const s = GN.session(),
      uid = params.get("id");
    if (!s?.ranks) {
      home.innerHTML = empty(
        "person",
        "Не удалось загрузить данные",
        "Обновите страницу через несколько секунд.",
      );
      return true;
    }
    const publicView =
      ["#author", "#authors"].includes(key) || (key === "#profile" && !!uid);
    if (!s.me && !publicView && key !== "#library") {
      const label = {
        "#profile": "Личный кабинет",
        "#notifications": "Уведомления",
        "#cabinet": "Кошелёк и Plus",
        "#messages": "Сообщения",
      }[key];
      const text = {
        "#profile":
          "Войдите, чтобы продолжить чтение, изменить профиль и перейти к своим проектам.",
        "#notifications":
          "Войдите, чтобы увидеть обновления книг и приглашения в команду.",
        "#cabinet": "Войдите, чтобы проверить баланс, покупки и подписку Plus.",
        "#messages": "Войдите, чтобы открыть личную переписку.",
      }[key];
      home.innerHTML = `<div class="ac ac-public"><section class="ac-gate gate"><div class="ac-kicker">${icon("story")} Ghost Novels</div><h1>${label}</h1><p>${s.snapshot ? "В локальном снимке вход по почте отключён." : text}</p><div class="ac-buttons">${s.snapshot ? catalogLink() : link("#/portal/signin", "Войти", "person", "primary") + (s.devRoles ? link("/#dev?from=" + key.slice(1), "Выбрать DEV-роль", "swap") : "")}</div></section></div>`;
      return true;
    }
    const shell = !!s.me && !publicView;
    active = new AbortController();
    if (shell) document.body.classList.add("in-account");
    if (key === "#messages") document.body.classList.add("in-chat");
    home.innerHTML = `<div class="ac ${shell ? "ac-shell" : "ac-public"}">${shell ? nav(s, key) : ""}<div class="ac-page" aria-live="off"><small role="status">Загрузка…</small></div><dialog class="ac-modal"></dialog></div>`;
    const root = home.firstElementChild,
      page = root.querySelector(".ac-page");
    const more = root.querySelector(".ac-extra");
    if (more)
      more.onclick = () =>
        more.setAttribute(
          "aria-expanded",
          String(more.closest(".ac-nav").classList.toggle("expanded")),
        );
    const ctx = {
      ...data,
      s,
      me: s.me,
      key,
      params,
      uid,
      root,
      page,
      signal: active.signal,
      publicView,
    };
    ctx.reload = async () => {
      await ER.refresh();
      if (!root.isConnected) return;
      leave();
      open(key, params, data);
    };
    const show = {
      "#profile": profile,
      "#author": author,
      "#authors": directory,
      "#library": shelf,
      "#cabinet": wallet,
      "#messages": mail,
      "#notifications": notifications,
    }[key];
    Promise.resolve()
      .then(() => show(ctx))
      .catch((e) => {
        if (root.isConnected)
          page.innerHTML = empty(
            "story",
            "Раздел не загрузился",
            e.message,
            link("/", "На главную"),
          );
      });
    return true;
  }
  function hero(p, role, counters, buttons, cover) {
    return `<div class="ac-hero byline"><div class="ac-scenery" style="background-image:url('${coverPath(cover)}')"></div><div class="ac-identity">${face(p)}<div><div class="ac-kicker">${esc(role)}${p.plus ? '<span class="ac-plus">✦ Plus</span>' : ""}</div><h1>${esc(p.name)}</h1></div></div><div class="ac-hero-foot"><div class="ac-metrics">${counters.map(([n, t]) => `<div><b>${num(n)}</b><small>${t}</small></div>`).join("")}</div><div class="ac-buttons">${buttons}</div></div></div>`;
  }
  function project(b, subtitle) {
    return `<a class="ac-project" href="${esc(b.link)}">${img(b)}<div><small>${esc(subtitle)}</small><strong>${esc(b.title)}</strong><small>${esc([b.status, b.list.length + " гл."].filter(Boolean).join(" · "))}</small></div>${icon("right")}</a>`;
  }
  function recent(works) {
    const items = works
      .flatMap((b) => b.list.map((c) => ({ b, c })))
      .sort((a, b) => b.c.time - a.c.time)
      .slice(0, 6);
    return items.length
      ? `<section class="ac-panel">${section("Новые главы")}${items.map(({ b, c }) => `<a class="ac-row ac-entry" href="${esc(c.link)}"><div><strong>${esc(c.title)}</strong><small>${esc(b.title)}</small></div>${icon("right")}</a>`).join("")}</section>`
      : "";
  }
  function bookGallery(works) {
    if (works.length <= 2)
      return works
        .map((b) => {
          const next = b.resume || b.list[0];
          return `<article class="ac-feature ac-panel"><a href="${esc(b.link)}" aria-label="${esc(b.title)}">${img(b)}</a><div><small>${esc([b.status, b.age, b.list.length + " гл."].filter(Boolean).join(" · "))}</small><h3><a href="${esc(b.link)}">${esc(b.title)}</a></h3><p>${esc(b.description)}</p><div class="ac-buttons">${next ? link(next.link, b.resume ? "Продолжить" : "Читать", "story", "primary") : ""}${link(b.link, "О книге", "arrow")}</div></div></article>`;
        })
        .join("");
    return `<div class="ac-gallery">${works.map((b) => `<a href="${esc(b.link)}">${img(b)}<strong>${esc(b.title)}</strong><small>${b.list.length} гл. · ${esc(b.status)}</small></a>`).join("")}</div>`;
  }
  const intro = (about) =>
    about ? `<div class="ac-about">${esc(about)}</div>` : "";
  const messageBtn = (s, id) =>
    s.messages && s.me && id && id !== s.me.uid
      ? link(messageLink(id), "Написать", "chat", "primary")
      : "";
  async function directory({ s, page, books, params }) {
    const names = [...new Set(books.map((b) => b.author).filter(Boolean))].sort(
      (a, b) => a.localeCompare(b, "ru"),
    );
    const roles = new Map();
    if (s.publicProfiles)
      for (const { uid, role } of await GN.api("contributors")) {
        if (!roles.has(uid)) roles.set(uid, []);
        roles.get(uid).push(role);
      }
    const people = s.ranks
      .filter((p) => roles.has(p.uid))
      .sort(
        (a, b) => b.points - a.points || a.name.localeCompare(b.name, "ru"),
      );
    const items = [
      ["writers", "Авторы", names.length],
      ...(s.publicProfiles
        ? [["people", "Команды переводов", people.length]]
        : []),
    ];
    page.innerHTML =
      heading("Авторы и переводчики", search("names", "Поиск по имени")) +
      '<div class="author-tabs"></div>';
    tabs(
      page.lastElementChild,
      items,
      (el, k) => {
        const draw = () => {
          const q = norm(page.querySelector("#names").value);
          const list = (
            k === "writers" ? names.map((name) => ({ name })) : people
          ).filter((p) => norm(p.name).includes(q));
          el.innerHTML = list.length
            ? `<div class="authors ac-directory">${list
                .map((p) => {
                  const works = p.uid
                    ? null
                    : books.filter((b) => b.author === p.name);
                  return `<a class="ac-author-card" href="${esc(works ? authorLink(p.name) : profileLink(p.uid))}">${works ? `<span class="ac-stack">${works.slice(0, 2).reverse().map(img).join("")}</span>` : face(p)}<div><strong>${esc(p.name)}</strong><small>${works ? `Книг · ${works.length}　 Глав · ${works.reduce((a, b) => a + b.list.length, 0)}` : esc(GN.roleNames[roles.get(p.uid)[0]] || "Участник") + " · проектов " + roles.get(p.uid).length}</small></div>${icon("right")}</a>`;
                })
                .join("")}</div>`
            : empty(
                "search",
                "Никого не нашли",
                "Попробуйте другую часть имени.",
              );
        };
        page.querySelector("#names").oninput = draw;
        draw();
      },
      params.get("tab") === "people" && s.publicProfiles ? "people" : "writers",
    );
  }
  async function author(ctx) {
    const { s, root, page, params, books } = ctx,
      name = params.get("name");
    const works = books.filter((b) => b.author && b.author === name);
    if (!works.length) return directory(ctx);
    const info = await GN.api("writer", { name });
    const account =
      info.uid && s.publicProfiles
        ? await GN.api("profile", { uid: info.uid })
        : null;
    const label = works
      .flatMap((b) => b.labels)
      .filter((l, i, a) => a.indexOf(l) === i)
      .slice(0, 6);
    const entries = account?.entries || [];
    const p = { name, avatar: account ? personFace(account) : "initial" };
    page.innerHTML =
      link("/#authors", "Все авторы", "back", "text") +
      hero(
        p,
        "Автор",
        [
          [works.length, "Книг"],
          [works.reduce((a, b) => a + b.list.length, 0), "Глав"],
          [works.filter((b) => b.status === "Завершён").length, "Завершено"],
        ],
        (account
          ? link(profileLink(info.uid), "Профиль", "person") +
            messageBtn(s, info.uid)
          : "") + (s.admin ? btn(icon("pen") + " Изменить", "writer") : ""),
        account?.cover ||
          [
            "ink-rogue",
            "ink-mountains",
            "sakura",
            "blood-moon",
            "starry-night",
          ][code(name) % 5],
      ) +
      `<div class="ac-split"><section>${section("Книги автора")}${bookGallery(works)}${entries.length ? section("Блог автора") + GN.notes(entries) : ""}</section><aside>${info.about || label.length ? `<div class="ac-panel">${section(info.about ? "Об авторе" : "Жанры и теги")}${intro(info.about)}<div class="ac-tags">${label.map((t) => `<a href="/#catalog?genre=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div></div>` : ""}${recent(works)}</aside></div>`;
    if (s.admin)
      page.querySelector("[data-action=writer]").onclick = () =>
        popup(
          root,
          "Карточка автора",
          `<form id="writer"><label>Об авторе<textarea rows="5" name="about" maxlength="3000">${esc(info.about)}</textarea></label><label>Связанный профиль<select name="uid">${opts([["", "Без профиля"], ...s.ranks.map((x) => [x.uid, x.name])], info.uid)}</select></label><button class="ac-btn primary" type="submit">Сохранить</button></form>`,
          async (d) => {
            await GN.api("editWriter", { ...d, name });
            await ctx.reload();
          },
        );
  }

  function nextChapter(b, historyMap) {
    return historyMap[b.id]?.percent === 100 && b.resume
      ? b.list[b.list.indexOf(b.resume) + 1]
      : null;
  }
  function resumeRow(b, historyMap) {
    const h = historyMap[b.id],
      next = nextChapter(b, historyMap),
      c = next || b.resume;
    return `<a class="ac-resume" href="${esc(c.link)}">${img(b)}<div><strong>${esc(b.title)}</strong><small>${esc(c.title)}</small>${next ? '<small class="ac-next">Следующая глава</small>' : `<div class="ac-row">${progress(h.percent)}<small>${h.percent}%</small></div>`}</div>${icon("right")}</a>`;
  }
  function profileForm(p, cover) {
    return `<form id="bio"><label>Имя в сообществе<input required name="name" maxlength="40" value="${esc(p.name)}"></label><label>О себе<textarea name="about" placeholder="Что вы читаете или переводите?" maxlength="1000" rows="3">${esc(p.about)}</textarea></label>
 <fieldset><legend>Аватар</legend><div class="ac-faces">${Object.entries(faces)
   .map(
     ([v, t]) =>
       `<label title="${t}"><input type="radio" name="avatar" value="${v}" ${v === personFace(p) ? "checked" : ""} aria-label="${t}">${face(p, v)}</label>`,
   )
   .join("")}</div></fieldset>
 <fieldset><legend>Обложка профиля</legend><div class="ac-covers">${Object.entries(
   covers,
 )
   .map(
     ([v, t]) =>
       `<label title="${t}"><input type="radio" name="cover" value="${v}" ${v === cover ? "checked" : ""} aria-label="${t}"><img alt="" src="${coverPath(v)}"></label>`,
   )
   .join(
     "",
   )}</div></fieldset><button type="submit" class="ac-btn primary">Сохранить изменения</button></form>`;
  }
  async function profile(ctx) {
    const { uid, me, s, root, page, books, library, historyMap, publicView } =
      ctx;
    const p = await GN.api("profile", { uid: uid || me.uid }),
      mine = !publicView && p.uid === me?.uid;
    const rank = s.ranks.find((x) => x.uid === p.uid);
    const projects = p.works
      .map((t) => ({ ...t, b: books.find((b) => b.id === t.book?.id) }))
      .filter((t) => t.b);
    const originals = books.filter((b) => p.authors.includes(b.author));
    const entries = p.entries,
      reviews = p.reviews
        .map((r) => ({ ...r, b: books.find((b) => b.id === r.book) }))
        .filter((r) => r.b);
    const reading = books
      .filter((b) => b.resume)
      .sort((a, b) => historyMap[b.id].at - historyMap[a.id].at);
    const shelfCount = books.filter((b) => library[b.id]).length;
    const roles = [
      ...(originals.length ? ["Автор"] : []),
      ...new Set(
        projects.map((t) => GN.roleNames[t.role] || "Участник команды"),
      ),
    ];
    const role =
      roles.join(" · ") ||
      (s.admin && mine
        ? "Администратор"
        : p.uid === "demo-author"
          ? "Автор блога"
          : ER.rank(rank.level));
    const cover =
      p.cover ||
      (projects.length
        ? "ink-rogue"
        : originals.length
          ? "ink-mountains"
          : "night-watch");
    const stats = mine
      ? [
          [shelfCount, "На полках"],
          [reading.length, "В истории"],
          [rank.level, "Уровень"],
          [rank.points, "Опыт"],
        ]
      : [
          [rank.level, "Уровень"],
          [rank.points, "Опыт"],
          [entries.length, "Записей"],
        ];
    if (projects.length)
      stats.splice(
        0,
        mine ? 2 : 1,
        [projects.length, "Проектов"],
        [p.versions, "Вариантов"],
      );
    const actions = mine
      ? `${btn(icon("pen") + " Редактировать", "edit")}${s.publicProfiles ? link(profileLink(p.uid), "Как видят другие", "eye", "subtle") : ""}`
      : p.uid === me?.uid
        ? link("/#profile", "Мой кабинет", "back")
        : messageBtn(s, p.uid);
    const projectList = `${projects.length ? section("Проекты перевода", mine ? link("/#team", "В мастерскую", "quill", "text") : "") + projects.map((t) => project(t.b, GN.roleNames[t.role] || "Перевод")).join("") : ""}${originals.length ? section("Авторские книги") + bookGallery(originals) : ""}`;
    const continueList =
      mine && reading.length
        ? section(
            "Продолжить чтение",
            link("/#library?tab=history", "История", "clock", "text"),
          ) +
          reading
            .slice(0, 3)
            .map((b) => resumeRow(b, historyMap))
            .join("")
        : "";
    const posts = (n = 100) =>
      entries.length
        ? GN.notes(entries.slice(0, n))
        : empty(
            "pen",
            "Пока нет записей",
            "",
            mine && s.blogs
              ? link("/#blogs?new=1", "Создать запись", "pen")
              : "",
          );
    const critics = reviews.length
      ? reviews
          .map(
            (r) =>
              `<section class="ac-panel">${project(r.b, "★ " + r.stars + " из 5")}<div class="ac-about">${esc(r.body)}</div><small>${date(r.at)}</small></section>`,
          )
          .join("")
      : empty("star", "Пока нет рецензий");
    const level = Math.min(100, rank.level),
      lower = 10 * (level - 1) ** 2,
      upper = 10 * level ** 2;
    const xp = `<section class="ac-panel ac-xp"><div class="ac-row"><strong>${esc(ER.rank(level))}</strong><b>Ур. ${level}</b></div>${progress(level === 100 ? 100 : (100 * (rank.points - lower)) / (upper - lower))}<small>${level === 100 ? "Максимальный уровень" : num(upper - rank.points) + " очк. до уровня " + (level + 1)}</small></section>`;
    const side = mine
      ? `<a href="/#cabinet" class="ac-panel pocket"><span>${icon("wallet")} Баланс ${icon("right")}</span><strong>${icon("coin")} ${amount(me.coins)}</strong><small>${me.plus ? "Plus до " + date(me.untilMs) : "Пополнение и подписка Plus"}</small></a>`
      : "";
    const activity =
      mine && s.alerts.length
        ? `<section class="ac-panel">${section("Уведомления", link("/#notifications", "Все", "", "text"))}${s.alerts.slice(0, 3).map(notice).join("")}</section>`
        : "";
    page.innerHTML =
      (mine
        ? heading("Личный кабинет")
        : link(
            "/#authors?tab=people",
            "Авторы и переводчики",
            "back",
            "text",
          )) +
      hero({ ...p, plus: rank.plus }, role, stats, actions, cover) +
      `<div id="profileTabs"></div>`;
    const items = [
      ["overview", "Обзор"],
      ...(s.blogs ? [["posts", "Блог", entries.length]] : []),
      ...(s.reviews ? [["reviews", "Рецензии", reviews.length]] : []),
    ];
    tabs(page.querySelector("#profileTabs"), items, (el, k) => {
      if (k === "posts") {
        el.innerHTML =
          (mine
            ? link("/#blogs?new=1", "Написать в блог", "pen", "primary")
            : "") + posts();
        return;
      }
      if (k === "reviews") {
        el.innerHTML = critics;
        return;
      }
      const main =
        projectList +
        continueList +
        (entries.length
          ? section("Свежие записи") + posts(2)
          : !projectList && !continueList && reviews.length
            ? critics
            : "");
      el.innerHTML = `<div class="ac-split"><section>${
        main ||
        (mine
          ? section("С чего начать") +
            `<div class="ac-gallery">${books
              .filter((b) => b.list.length)
              .slice(0, 3)
              .map(
                (b) =>
                  `<a href="${esc(b.link)}">${img(b)}<strong>${esc(b.title)}</strong><small>${esc(b.author)}</small></a>`,
              )
              .join("")}</div>`
          : empty("story", "Публикаций пока нет"))
      }</section><aside>${p.about || p.authors.length ? `<section class="ac-panel">${section("Об участнике")}${intro(p.about)}${p.authors.map((n) => link(authorLink(n), n, "quill", "text")).join("")}</section>` : ""}${side}${xp}${activity}${!mine ? recent(projects.map((t) => t.b)) : ""}</aside></div>`;
    });
    if (mine) {
      const button = page.querySelector("[data-action=edit]");
      button.onclick = () =>
        popup(root, "Оформление профиля", profileForm(p, cover), async (d) => {
          await GN.api("bio", d);
          await ctx.reload();
          ER.toast("Профиль обновлён");
        });
    }
  }
  function notice(a) {
    return `<a class="ac-notice ${a.seen ? "" : "unread"}" href="${esc(a.href)}"><div>${esc(a.body)}<small>${date(a.at)} · ${time(a.at)}</small></div>${icon("right")}</a>`;
  }
  function notifications(ctx) {
    const { s, page } = ctx,
      fresh = s.alerts.filter((x) => !x.seen);
    page.innerHTML =
      heading(
        "Уведомления",
        fresh.length ? btn(icon("seen") + " Прочитать все", "seen") : "",
      ) +
      `<section class="ac-panel">${s.alerts.map(notice).join("") || empty("bell", "Уведомлений пока нет", "Здесь появятся обновления книг, приглашения в команду и операции по кошельку.")}</section>`;
    if (fresh.length)
      page.querySelector("button").onclick = pass(page, async () => {
        await GN.api("seen");
        await ctx.reload();
      });
  }

  function shelf(ctx) {
    const {
      me,
      s,
      page,
      books,
      library,
      historyMap,
      bookmarks,
      shelves,
      params,
    } = ctx;
    const all = books.filter((b) => library[b.id]),
      recent = books
        .filter((b) => b.resume)
        .sort((a, b) => historyMap[b.id].at - historyMap[a.id].at);
    const marks = books.flatMap((b) =>
      b.list.filter((c) => bookmarks[c.id]).map((c) => ({ b, c })),
    );
    const views = [
      ["shelves", "Мои книги", all.length],
      ["history", "История", recent.length],
      ["marks", "Закладки", marks.length],
    ];
    const current =
      views.find(([k]) => k === params.get("tab"))?.[0] || "shelves";
    page.innerHTML =
      heading(
        "Библиотека",
        link("/#catalog", "Найти книгу", "plus", "primary"),
      ) +
      (!me
        ? `<div class="ac-local">${icon("bookmark")}<div>Полки сохраняются в этом браузере.${s.snapshot || s.native ? "" : ' <a href="#/portal/signin">Войти для синхронизации</a>'}</div></div>`
        : "") +
      (recent.length
        ? `<section class="ac-continue">${section("Продолжить чтение")}${recent
            .slice(0, 2)
            .map((b) => resumeRow(b, historyMap))
            .join("")}</section>`
        : "") +
      `<div id="bookTabs"></div>`;
    const queries = new Map([[current, params.get("q") || ""]]);
    tabs(
      page.lastElementChild,
      views,
      (el, key) => {
        const standard = key === "shelves";
        const value = params.get("shelf") || "";
        const sort = params.get("sort") || "recent";
        const layout = localStorage.getItem("gn.libraryView") || "tiles";
        el.innerHTML = `<div class="ac-filters">${search("bookQuery", "Название или автор")}${standard ? `<select id="shelf" aria-label="Полка">${opts([["", "Все полки · " + all.length], ...shelves.map((t) => [t, t + " · " + all.filter((b) => library[b.id] === t).length])], value)}</select>` : ""}<select id="bookSort" aria-label="Сортировка">${opts(
          [
            ["recent", "Недавно читали"],
            ["title", "По названию"],
            ["new", "По обновлению"],
          ],
          sort,
        )}</select>${standard ? `<div class="ac-switch">${mini("grid", "tiles", "Плитка")}${mini("list", "rows", "Список")}</div>` : ""}</div><div id="list"></div>`;
        const q = el.querySelector("#bookQuery"),
          filter = el.querySelector("#shelf"),
          sorter = el.querySelector("#bookSort"),
          result = el.querySelector("#list");
        q.value = queries.get(key) || "";
        let mode = layout;
        el.querySelector(".ac-filters").hidden = !(
          standard ? all : key === "marks" ? marks : recent
        ).length;
        function draw() {
          queries.set(key, q.value);
          const query = norm(q.value);
          const optsUrl = new URLSearchParams({ tab: key });
          if (q.value) optsUrl.set("q", q.value);
          if (filter?.value) optsUrl.set("shelf", filter.value);
          if (sorter.value !== "recent") optsUrl.set("sort", sorter.value);
          history.replaceState(null, "", "/#library?" + optsUrl);
          for (const x of el.querySelectorAll(".ac-switch button"))
            x.setAttribute("aria-pressed", String(x.dataset.action === mode));
          const selected = (
            key === "marks"
              ? marks
              : (standard ? all : recent).map((b) => ({ b, c: b.resume }))
          ).filter(
            ({ b, c }) =>
              (!filter?.value || library[b.id] === filter.value) &&
              norm(b.title + " " + b.author + " " + (c?.title || "")).includes(
                query,
              ),
          );
          selected.sort((x, y) =>
            sorter.value === "title"
              ? x.b.title.localeCompare(y.b.title, "ru")
              : sorter.value === "new"
                ? y.b.last - x.b.last
                : (historyMap[y.b.id]?.at || 0) - (historyMap[x.b.id]?.at || 0),
          );
          result.className =
            standard && mode === "tiles" ? "ac-tiles" : "ac-rows";
          const descriptions = {
            shelves: [
              "books",
              "На полке пока нет книг",
              "Откройте книгу в каталоге и выберите полку.",
            ],
            history: [
              "clock",
              "История пока пуста",
              "Открытые главы появятся здесь.",
            ],
            marks: [
              "bookmark",
              "Закладок пока нет",
              "Нажмите «Закладка» во время чтения главы.",
            ],
          };
          if (!selected.length) {
            result.innerHTML =
              query || filter?.value
                ? empty(
                    "search",
                    "Книг не найдено",
                    "Измените запрос или полку.",
                    btn("Сбросить фильтры", "reset"),
                  )
                : empty(...descriptions[key], catalogLink());
            return;
          }
          result.innerHTML = selected
            .map(({ b, c }) => {
              const percent = historyMap[b.id]?.percent;
              const status = c
                ? `<small>${esc(c.title)}</small>`
                : `<small>${b.list.length} гл. · ${esc(b.status)}</small>`;
              if (!standard)
                return `<div class="ac-shelf-row"><a href="${esc(c.link)}">${img(b)}<div><strong>${esc(b.title)}</strong>${status}${key === "history" ? `<small>${date(historyMap[b.id].at)} · ${percent}% главы</small>${progress(percent)}` : ""}</div></a>${key === "marks" ? btn(icon("bookmark"), "unmark", `data-id="${c.id}" title="Убрать закладку" aria-label="Убрать закладку"`, "icon-btn selected") : link(c.link, "Читать", "arrow", "text")}</div>`;
              const target = nextChapter(b, historyMap) || c || b.list[0];
              return `<section class="ac-lib-book"><a href="${esc(b.link)}" class="card">${img(b)}<div><strong>${esc(b.title)}</strong><small>${esc(b.author)}</small>${status}</div></a><div class="ac-stack-btn">${c ? progress(percent) : ""}<div class="ac-row"><select aria-label="Полка книги ${esc(b.title)}" data-shelf="${b.id}">${opts([...shelves, ["", "Убрать с полки"]], library[b.id])}</select>${target ? `<a href="${esc(target.link)}" class="ac-btn icon-btn" title="${c ? "Продолжить" : "Читать"}" aria-label="${c ? "Продолжить" : "Читать"} ${esc(b.title)}">${icon("story")}</a>` : ""}</div></div></section>`;
            })
            .join("");
        }
        q.oninput = draw;
        if (filter) filter.onchange = draw;
        sorter.onchange = draw;
        el.onclick = pass(el, async (e) => {
          const b = e.target.closest("button");
          if (!b) return;
          const action = b.dataset.action;
          if (action === "reset") {
            q.value = "";
            if (filter) filter.value = "";
            draw();
          }
          if (action === "tiles" || action === "rows") {
            mode = action;
            localStorage.setItem("gn.libraryView", mode);
            draw();
          }
          if (action === "unmark" && confirm("Убрать эту закладку?")) {
            b.disabled = true;
            if ((await ER.sync("bookmarks", b.dataset.id, false)) !== false) {
              delete bookmarks[b.dataset.id];
              if (page.isConnected)
                shelf({
                  ...ctx,
                  params: new URLSearchParams(location.hash.split("?")[1]),
                });
            } else b.disabled = false;
          }
        });
        result.onchange = pass(result, async (e) => {
          const input = e.target,
            id = input.dataset.shelf;
          if (!id) return;
          const value = input.value;
          if (
            !value &&
            !confirm("Убрать книгу с полки? История и закладки сохранятся.")
          ) {
            input.value = library[id];
            return;
          }
          input.disabled = true;
          if ((await ER.sync("library", id, value)) !== false) {
            library[id] = value;
            if (page.isConnected) {
              shelf({
                ...ctx,
                params: new URLSearchParams(location.hash.split("?")[1]),
              });
              ER.toast(value ? "Полка обновлена" : "Книга убрана с полки");
            }
          } else {
            input.value = library[id];
            input.disabled = false;
          }
        });
        draw();
      },
      current,
    );
  }

  async function wallet(ctx) {
    const { root, page, s, me, chapters, books, params } = ctx;
    const w = await GN.api("wallet");
    if (ctx.signal.aborted) return;
    const labels = {
      pending: "На проверке",
      approved: "Подтверждена",
      rejected: "Отклонена",
    };
    const pending = w.orders.find((o) => o.state === "pending"),
      renew = !!me.renew;
    const chap = new Map(chapters.map((c) => [c.id, c]));
    function sale(x) {
      const c = chap.get(x.chapter),
        b = books.find((t) => t.series === c?.series);
      return c
        ? `<a href="${esc(c.link)}"><strong>${esc(c.title)}</strong><small>${esc(b?.title)}</small></a>`
        : "Недоступная глава";
    }
    const stamp = (n) => date(n) + " · " + time(n);
    const plusText = `Ранний доступ и главы «Только Plus». ${s.plusPremium ? "Премиум-главы включены." : "Премиум-главы покупаются отдельно."}`;
    const subscribe = me.plus
      ? btn(
          renew ? "Отключить автопродление" : "Включить автопродление",
          "renew",
          'data-renew="true"',
          "glass",
        )
      : btn("Подключить Plus", "subscribe", "", "glass");
    const items = [
      ["ledger", "Операции"],
      ["sales", "Покупки", w.sales.length],
      ["orders", "Заявки", w.orders.length],
      ["periods", "Подписка"],
      ...(s.admin ? [["admin", "Управление", w.pending.length]] : []),
    ];
    page.innerHTML =
      heading("Кошелёк и Plus") +
      `<div class="ac-money">
 <section class="balance"><h3>${icon("wallet")} На балансе</h3><div class="coin-illustration" aria-hidden="true"><div><img alt="" src="/assets/ghost-red.png"></div></div><div class="balanceNum ${me.coins >= 100000 ? "long" : ""}">${num(me.coins)} <span>мон.</span></div>${pending ? btn("Заявка на " + amount(pending.amount), "orders", "", "glass") : btn(icon("plus") + " Пополнить", "deposit", "", "primary")}</section>
 <section class="plusPlan"><h3>${icon("star")} Ghost Plus</h3><strong>${me.plus ? (me.untilMs < Date.now() ? "Льготный период" : "Активна до " + date(me.untilMs)) : amount(s.plusCost) + " в месяц"}</strong><p>${esc(plusText)}</p>${subscribe}</section></div>
 <div id="accountLog" class="ac-panel"></div>`;
    const entry = (ico, body, sub, end, cls = "") =>
      `<div class="ac-transaction ${cls}"><span class="ac-kind">${icon(ico)}</span><div>${body}<small>${esc(sub)}</small></div><div>${end}</div></div>`;
    const actions = [];
    const control = (label, op, data) =>
      btn(
        label,
        "review",
        `data-index="${actions.push({ op, data, label }) - 1}"`,
      );
    const render = (el, tab) => {
      actions.length = 0;
      history.replaceState(null, "", "/#cabinet?tab=" + tab);
      if (tab === "ledger")
        el.innerHTML =
          w.ledger
            .map((l) =>
              entry(
                l.delta > 0 ? "down" : "up",
                `<strong>${esc(l.reason)}</strong>`,
                stamp(l.at),
                `<b>${l.delta > 0 ? "+" : ""}${amount(l.delta)}</b><small>Остаток ${amount(l.balance)}</small>`,
                l.delta > 0 ? "credit" : "debit",
              ),
            )
            .join("") ||
          empty(
            "coin",
            "Операций пока нет",
            "Здесь будут показаны зачисления и списания.",
          );
      if (tab === "orders")
        el.innerHTML =
          w.orders
            .map((o) =>
              entry(
                "wallet",
                `<strong>Заявка №${o.id}</strong>`,
                stamp(o.at),
                `<b>${amount(o.amount)}</b><small>${labels[o.state]}</small>`,
              ),
            )
            .join("") ||
          empty(
            "wallet",
            "Заявок пока нет",
            "Пополнение подтверждает администратор.",
            btn("Пополнить", "deposit"),
          );
      if (tab === "sales")
        el.innerHTML =
          w.sales
            .map((x) =>
              entry(
                "story",
                sale(x),
                date(x.at),
                `<b>${amount(x.price)}</b><small>${x.refunded ? "Возвращено" : "Куплено"}</small>`,
              ),
            )
            .join("") ||
          empty(
            "story",
            "Покупок пока нет",
            "Купленные главы можно открывать прямо отсюда.",
            catalogLink(),
          );
      if (tab === "periods")
        el.innerHTML =
          `<p>${me.plus ? `Автопродление ${renew ? "включено" : "отключено"}. ` : ""}Стоимость месяца — ${amount(s.plusCost)} Льготный период при автопродлении — ${s.graceDays} дн.</p>` +
          w.periods
            .map((p) =>
              entry(
                "star",
                "Ghost Plus",
                date(p.start) + " — " + date(p.finish),
                p.refunded ? "Возврат " + amount(p.refunded) : amount(p.paid),
              ),
            )
            .join("");
      if (tab === "admin" && s.admin)
        el.innerHTML =
          section("Заявки на пополнение") +
          (w.pending
            .map((o) =>
              entry(
                "wallet",
                esc(o.name) + " · " + amount(o.amount),
                stamp(o.at),
                control("Зачислить", "resolve", { id: o.id, approve: true }) +
                  control("Отклонить", "resolve", { id: o.id }),
              ),
            )
            .join("") || "<small>Новых заявок нет</small>") +
          section("Покупки") +
          (w.refunds
            .map((x) =>
              entry(
                "story",
                sale(x),
                x.name,
                control("Вернуть " + amount(x.price), "refund", { id: x.id }),
              ),
            )
            .join("") || "<small>Нет покупок</small>") +
          section("Подписчики Plus") +
          (w.subscribers
            .map((p) =>
              entry(
                "star",
                esc(p.name),
                "До " + date(p.finish),
                (p.amount
                  ? control("Вернуть " + amount(p.amount), "plusRefund", {
                      id: p.id,
                      amount: p.amount,
                    })
                  : "") +
                  control("Полный возврат " + amount(p.paid), "plusRefund", {
                    id: p.id,
                    amount: p.paid,
                    error: true,
                  }),
              ),
            )
            .join("") || "<small>Подписок нет</small>");
    };
    const goTab = ctx.tab || params.get("tab");
    tabs(
      page.lastElementChild,
      items,
      render,
      items.some(([k]) => k === goTab) ? goTab : "ledger",
    );
    async function save(op, d, tab, success) {
      await GN.api(op, d);
      if (!root.isConnected) return;
      root.querySelector("dialog").close();
      ctx.params.set("tab", tab);
      await ctx.reload();
      ER.toast(success);
    }
    page.onclick = (e) => {
      const b = e.target.closest("button[data-action]");
      if (!b) return;
      const action = b.dataset.action;
      const submit = (t) =>
        `<button type="submit" class="ac-btn primary">${t}</button>`;
      if (action === "orders") {
        page.querySelector("[data-tab=orders]").click();
        return;
      }
      if (action === "deposit") {
        const ref = crypto.randomUUID();
        const dlg = popup(
          root,
          "Заявка на пополнение",
          `<form><label>Сумма в монетах<input required type="number" name="amount" min="1" max="100000" value="300"></label><div class="ac-buttons">${[100, 300, 500, 1000].map((n) => btn(num(n), "amount", `data-value="${n}"`)).join("")}</div><small>Заявку проверяет администратор. Реальные деньги не списываются.</small>${submit("Отправить заявку")}</form>`,
          (d) =>
            save(
              "order",
              { ref, amount: Number(d.amount) },
              "orders",
              "Заявка отправлена",
            ),
        );
        for (const x of dlg.querySelectorAll("[data-value]"))
          x.onclick = () =>
            (dlg.querySelector("input").value = x.dataset.value);
      }
      if (action === "subscribe" || action === "renew") {
        const first = action === "subscribe",
          verb = first
            ? "Подключить Plus"
            : renew
              ? "Отключить автопродление"
              : "Включить автопродление";
        const insufficient = first && me.coins < s.plusCost;
        popup(
          root,
          verb,
          `<form><p>${first ? `За первый месяц спишется ${amount(s.plusCost)} На вашем балансе ${amount(me.coins)}` : renew ? "Доступ сохранится до конца оплаченного периода." : `Каждый месяц с баланса будет списываться ${amount(s.plusCost)}`}</p>${first && !insufficient ? `<label class="ac-check"><input name="auto" type="checkbox">Продлевать каждый месяц за ${amount(s.plusCost)}</label>` : ""}${insufficient ? `<strong>Не хватает ${amount(s.plusCost - me.coins)}</strong>${submit("Вернуться в кошелёк")}` : submit(verb)}</form>`,
          async (d, dialog) => {
            if (insufficient) {
              dialog.close();
              return;
            }
            await save(
              action,
              { price: s.plusCost, auto: first ? d.auto === "on" : !renew },
              "periods",
              "Подписка обновлена",
            );
          },
        );
      }
      if (action === "review") {
        const { op, data, label } = actions[b.dataset.index];
        popup(
          root,
          "Подтвердите операцию",
          `<form><p>${esc(b.closest(".ac-transaction").children[1].innerText)}</p>${submit(esc(label))}</form>`,
          () => save(op, data, "admin", "Операция выполнена"),
        );
      }
    };
  }

  async function mail(ctx) {
    const { root, page, s, me, params, signal } = ctx;
    if (!s.messages) {
      page.innerHTML = empty("chat", "Сообщения отключены");
      return;
    }
    let inbox = await GN.api("inbox");
    if (signal.aborted) return;
    const people = s.ranks.filter((p) => p.uid !== me.uid);
    const lookup = new Map(people.map((p) => [p.uid, p]));
    const peer = lookup.get(params.get("to"));
    const suggested =
      !inbox.threads.length && s.publicProfiles
        ? new Set((await GN.api("contributors")).map((x) => x.uid))
        : new Set();
    if (signal.aborted) return;
    const blocked = peer && inbox.blocked.some((x) => x.other === peer.uid);
    const canPost = peer && !blocked;
    const key = peer && "gn.chat." + me.uid + "." + peer.uid;
    const who = peer
      ? `${face(peer)}<div><strong>${esc(peer.name)}</strong><small>Ур. ${peer.level} · ${esc(ER.rank(peer.level))}</small></div>`
      : "";
    const contact =
      s.publicProfiles && peer
        ? `<a href="${profileLink(peer.uid)}" class="ac-contact">${who}</a>`
        : `<div class="ac-contact">${who}</div>`;
    page.innerHTML = `<div class="ac-messenger ${peer ? "with-peer" : ""}">
 <section class="ac-inbox"><div class="ac-row"><h1>Сообщения</h1>${mini("pen", "compose", "Новый диалог")}</div>${search("people", "Найти собеседника")}<div id="dialogs"></div></section>
 <section class="ac-chat">${peer ? `<div class="ac-row ac-chat-top"><a class="chat-return ac-btn icon-btn" href="/#messages" aria-label="К диалогам">${icon("left")}</a>${contact}${mini("ban", "block", blocked ? "Разблокировать" : "Заблокировать")}</div>` : ""}
 <div id="thread" role="log" aria-label="Переписка">${peer ? "" : empty("chat", "Выберите диалог", "Откройте переписку или найдите участника по имени.", btn("Новый диалог", "compose", "", "primary"))}</div>
 ${canPost ? `<form class="ac-composer">${mini("smile", "emoji", "Эмодзи")}<textarea required rows="1" name="body" aria-label="Сообщение" maxlength="5000" placeholder="Написать сообщение…"></textarea><button type="submit" class="ac-btn primary icon-btn" title="Отправить" aria-label="Отправить">${icon("send")}</button><div class="ac-emojis" hidden>${["😊", "👍", "❤️", "🔥", "👏", "😂", "🤔", "✨", "👻", "📖"].map((x) => btn(x, "insert")).join("")}</div></form>` : peer ? `<div class="ac-blocked">Диалог заблокирован ${btn("Разблокировать", "block")}</div>` : ""}</section></div>`;
    const thread = page.querySelector("#thread"),
      input = page.querySelector("#people"),
      list = page.querySelector("#dialogs");
    const contactRow = (p, x) =>
      `<a class="ac-dialog ${peer?.uid === p.uid ? "current" : ""}" href="${messageLink(p.uid)}">${face(p)}<div><div class="ac-row"><strong>${esc(p.name)}</strong><small>${x ? short(x.at) : ""}</small></div><div class="ac-row"><small>${inbox.blocked.some((b) => b.other === p.uid) ? "Заблокирован" : x ? (x.sender === me.uid ? "Вы · " : "") + esc(x.preview) : "Начать диалог"}</small>${x?.unread && peer?.uid !== p.uid ? `<b>${x.unread}</b>` : ""}</div></div></a>`;
    function draw() {
      const q = norm(input.value);
      const rows = q
        ? people
            .filter((p) => norm(p.name).includes(q))
            .slice(0, 80)
            .map((p) =>
              contactRow(
                p,
                inbox.threads.find((x) => x.other === p.uid),
              ),
            )
        : inbox.threads
            .filter((x) => lookup.has(x.other))
            .map((x) => contactRow(lookup.get(x.other), x));
      const suggestions =
        !q && !rows.length
          ? people
              .filter(
                (x) =>
                  suggested.has(x.uid) &&
                  !inbox.blocked.some((b) => b.other === x.uid),
              )
              .slice(0, 6)
          : [];
      list.innerHTML = suggestions.length
        ? '<small class="ac-suggestions">Участники переводов</small>' +
          suggestions.map((p) => contactRow(p)).join("")
        : rows.join("") ||
          (q
            ? empty("search", "Никого не нашли")
            : empty(
                "chat",
                "Нет диалогов",
                "Начните переписку с участником команды или читателем.",
                btn("Написать", "compose"),
              ));
    }
    input.oninput = draw;
    draw();
    let rows = [],
      previous = "",
      older = false,
      request = 0;
    async function messages(before = false, bottom = false) {
      if (!peer || signal.aborted || document.hidden) return;
      const ticket = ++request;
      const chunk = await GN.api("thread", {
        other: peer.uid,
        before: before ? rows[0]?.id : 0,
      });
      if (signal.aborted || request !== ticket) return;
      if (!before && previous === JSON.stringify(chunk) && !bottom) return;
      const offset = thread.scrollHeight - thread.scrollTop;
      const follow =
        offset - thread.clientHeight < 70 || !rows.length || bottom;
      if (before || !rows.length) older = chunk.length === 80;
      if (!before) previous = JSON.stringify(chunk);
      const byID = new Map(rows.map((m) => [m.id, m]));
      for (const row of chunk) byID.set(row.id, row);
      rows = [...byID.values()].sort((a, b) => a.id - b.id);
      thread.innerHTML =
        (older ? btn("Показать предыдущие", "older") : "") +
          rows
            .map((m, i) => {
              const mine = m.sender === me.uid;
              return (
                (!i || !sameDay(m.at, rows[i - 1].at)
                  ? `<small class="ac-date">${sameDay(m.at, Date.now()) ? "Сегодня" : date(m.at, true)}</small>`
                  : "") +
                `<div class="ac-bubble ${mine ? "sent" : ""}"><span>${esc(m.body)}</span><small>${time(m.at)}${mine ? `<span aria-label="${m.seen ? "Прочитано" : "Отправлено"}" title="${m.seen ? "Прочитано" : "Отправлено"}">${icon(m.seen ? "seen" : "tick")}</span>` : ""}</small></div>`
              );
            })
            .join("") ||
        (blocked
          ? ""
          : empty(
              "chat",
              "Начните диалог",
              "Ваше сообщение увидит только собеседник.",
            ));
      if (before) thread.scrollTop = thread.scrollHeight - offset;
      else if (follow) thread.scrollTop = thread.scrollHeight;
    }
    async function update() {
      const latest = await GN.api("inbox");
      if (signal.aborted) return;
      inbox = latest;
      draw();
      s.unread = inbox.threads.reduce((a, t) => a + t.unread, 0);
      const navLink = root.querySelector('.ac-nav a[href="/#messages"]');
      navLink.querySelector("b")?.remove();
      if (s.unread)
        navLink.insertAdjacentHTML("beforeend", `<b>${s.unread}</b>`);
      $("#er-mail").textContent =
        "Сообщения" + (s.unread ? ` (${s.unread})` : "");
    }
    const composer = page.querySelector(".ac-composer"),
      body = composer?.querySelector("textarea");
    if (canPost) {
      const resize = () => {
        body.style.height = "auto";
        body.style.height = Math.min(145, body.scrollHeight) + "px";
      };
      body.value = sessionStorage.getItem(key) || "";
      body.oninput = () => {
        resize();
        sessionStorage.setItem(key, body.value);
      };
      resize();
      body.onkeydown = (e) => {
        if (
          e.key === "Enter" &&
          !e.shiftKey &&
          !e.isComposing &&
          !matchMedia("(pointer:coarse)").matches
        ) {
          e.preventDefault();
          composer.requestSubmit();
        }
      };
      composer.onsubmit = pass(page, async (e) => {
        e.preventDefault();
        const button = composer.querySelector("[type=submit]"),
          value = body.value;
        if (!value.trim() || button.disabled) return;
        button.disabled = true;
        try {
          await GN.api("send", { other: peer.uid, body: value });
          if (sessionStorage.getItem(key) === value)
            sessionStorage.removeItem(key);
          if (signal.aborted) return;
          if (body.value === value) {
            body.value = "";
            resize();
          }
          body.focus();
          await messages(false, true);
          await update();
        } finally {
          button.disabled = false;
        }
      });
    }
    page.onclick = pass(page, async (e) => {
      const b = e.target.closest("[data-action]"),
        op = b?.dataset.action;
      if (canPost)
        page.querySelector(".ac-emojis").hidden =
          op !== "emoji" || !page.querySelector(".ac-emojis").hidden;
      if (op === "compose") {
        const modal = popup(
          root,
          "Новый диалог",
          search("recipient", "Имя участника") +
            '<div class="ac-contacts"></div>',
        );
        const query = modal.querySelector("input"),
          contacts = modal.querySelector(".ac-contacts");
        query.oninput = () =>
          (contacts.innerHTML =
            people
              .filter((p) => norm(p.name).includes(norm(query.value)))
              .slice(0, 80)
              .map((p) => contactRow(p))
              .join("") || empty("search", "Никого не нашли"));
        contacts.onclick = () => modal.close();
        query.oninput();
        query.focus();
      }
      if (op === "older") await messages(true);
      if (op === "insert") {
        body.setRangeText(
          b.textContent,
          body.selectionStart,
          body.selectionEnd,
          "end",
        );
        body.oninput();
        body.focus();
      }
      if (op === "block" && peer) {
        const title = blocked ? "Разблокировать" : "Заблокировать";
        popup(
          root,
          title + " собеседника?",
          `<form><p>${esc(peer.name)}</p><small>${blocked ? "Вы снова сможете обмениваться сообщениями." : "Отправка сообщений в обе стороны будет приостановлена. Переписка сохранится."}</small><button class="ac-btn primary" type="submit">${title}</button></form>`,
          async () => {
            await GN.api("block", { other: peer.uid, block: !blocked });
            await ctx.reload();
          },
        );
      }
    });
    await messages();
    if (signal.aborted) return;
    if (peer) await update();
    if (signal.aborted) return;
    let loading = false;
    const poll = pass(page, async () => {
      if (loading || document.hidden || signal.aborted) return;
      loading = true;
      try {
        await messages();
        await update();
      } finally {
        loading = false;
      }
    });
    const timer = setInterval(poll, 8000);
    signal.addEventListener("abort", () => clearInterval(timer), {
      once: true,
    });
    document.addEventListener("visibilitychange", poll, { signal });
  }
  return { open, leave, icon, face };
})();
