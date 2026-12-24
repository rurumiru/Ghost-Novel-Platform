window.GN = (function () {
  "use strict";
  let s = {},
    serial = 0;
  const menu = document.getElementById("menu"),
    header = document.querySelector("header");
  function toggle(open) {
    header.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
  }
  menu.onclick = () => toggle(!header.classList.contains("open"));
  header.addEventListener("click", (ev) => {
    if (ev.target.closest("a")) toggle(false);
  });
  addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") toggle(false);
  });
  const channel =
    "BroadcastChannel" in window ? new BroadcastChannel("gn-session") : null;
  if (channel) channel.onmessage = () => location.reload();

  const $ = (q) => document.querySelector(q),
    $$ = (q) => [...document.querySelectorAll(q)];
  const nativeNews = () =>
    [...document.querySelectorAll("#native-posts>div")].map((el) => ({
      ...el.dataset,
      at: +el.dataset.at,
    }));
  const api = async (op, d = {}) => {
    if (window.NativeGhost) return NativeGhost.api(op, d);
    const r = await fetch("/ghost/api/admin/er/" + op, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(d),
    });
    const v = await r.json();
    if (!r.ok) throw Error(v.error || "Сервис временно недоступен");
    if (op === "blogs" && s.combineNews)
      return [...v, ...nativeNews()].sort((a, b) => b.at - a.at);
    return v;
  };
  async function checkSession() {
    if (s.native || !s.teams || document.hidden) return;
    try {
      const latest = await api("session");
      if (
        latest.uid !== (s.me?.uid || null) ||
        latest.staff !== !!s.staff ||
        latest.admin !== !!s.admin ||
        latest.teams !== s.teams.length
      )
        location.reload();
    } catch {}
  }
  addEventListener("focus", checkSession);
  addEventListener("pageshow", (e) => {
    if (e.persisted) checkSession();
  });
  const roleNames = {
    translator: "Переводчик",
    editor: "Редактор",
    proofreader: "Корректор",
    beta_reader: "Бета-ридер",
    qc: "Контроль качества",
    lead: "Руководитель",
  };
  const user = (id) =>
    !s.publicProfiles
      ? esc(s.ranks?.find((p) => p.uid === id)?.name || "Редакция")
      : `<a href="/#profile?id=${encodeURIComponent(id)}">${esc(s.ranks?.find((p) => p.uid === id)?.name || "Редакция")}</a>`;
  const stamp = (n) =>
    new Date(n).toLocaleDateString("ru", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const stars = (current) =>
    `<fieldset class="stars"><legend>Ваша оценка</legend>${[1, 2, 3, 4, 5].map((n) => `<label><input type="radio" name="stars" aria-label="${n} из 5" value="${n}" ${n === +current ? "checked" : ""}><span>★</span></label>`).join("")}</fieldset>`;
  function state(v) {
    s = v;
    if (v.combineNews && v.blogs)
      s.news = [...v.news, ...nativeNews()].sort((a, b) => b.at - a.at);
    $("#er-account").hidden = !s.me;
    $("#er-mail").hidden = !s.me || !s.messages;
    $("#er-team").hidden = !(s.admin || s.teams.some((t) => t.book));
    $(".write").hidden = !s.staff;
    $("#manage").hidden = !s.admin;
    $("#journal").hidden = !s.blogs;
    $("#dev").hidden = !s.devRoles;
    $("#dev").textContent = s.dev ? "DEV · " + s.devRoles[s.dev] : "DEV-вход";
    if (s.me) {
      $(".account").href = "/#profile";
      $(".account").textContent = "Профиль";
    }
    if (!s.me && !s.snapshot) {
      $(".account").href = "#/portal/signin";
      $(".account").textContent = "Войти";
    }
    if (s.inboxOnly && !s.me) {
      $(".account").href = "/ghost/";
      $(".account").textContent = "Редакция";
    }
    if (s.dev && $(".comments") && !$(".comments .devNote"))
      $(".comments").insertAdjacentHTML(
        "afterbegin",
        '<small class="devNote">Для комментариев Ghost требуется аккаунт читателя. DEV-профиль работает в рецензиях и реакциях.</small>',
      );
    if (s.snapshot && !s.me) {
      $(".account").textContent = "Снимок";
      $(".account").href = "/#catalog";
    }
  }
  const login = (
    key,
  ) => `<section class="erbox gate"><h1>${{ "#team": "Мастерская перевода", "#studio": "Публикация", "#messages": "Личные сообщения", "#cabinet": "Кошелёк" }[key] || "Личный кабинет"}</h1>
<p>${s.inboxOnly ? "Вход читателей временно недоступен. Сотрудники могут войти через редакцию Ghost." : s.snapshot ? "Локальный снимок. Вход по почте отключён." : key === "#team" ? "Войдите под аккаунтом участника команды." : "Этот раздел доступен после входа."}</p>
<div class="actions">${!s.snapshot && !s.inboxOnly && key !== "#studio" ? '<a class="button" href="#/portal/signin">Войти</a>' : ""}${s.devRoles && key !== "#studio" ? '<a href="/#dev' + (key === "#team" ? "?from=team" : "") + '">Выбрать DEV-роль</a>' : ""}${["#studio", "#manage"].includes(key) ? '<a href="/ghost/" class="button">Войти в редакцию</a>' : ""}<a href="/">На главную</a></div></section>`;
  function comments() {
    const box = $(".comments");
    if (!box) return;
    if (!box.watched) {
      box.watched = true;
      new MutationObserver(comments).observe(box, {
        childList: true,
        subtree: true,
      });
    }
    const frame = box.querySelector('iframe[title="comments-frame"]');
    if (!frame) return;
    frame.onload = comments;
    const d = frame.contentDocument;
    if (!d?.body) return;
    if (!d.watched) {
      d.watched = true;
      new MutationObserver(comments).observe(d.body, {
        childList: true,
        subtree: true,
      });
    }
    const dark = document.documentElement.dataset.theme === "dark";
    d.querySelector(".ghost-display")?.classList.toggle("dark", dark);
    const style =
      d.getElementById("novels") ||
      d.head.appendChild(d.createElement("style"));
    style.id = "novels";
    const color = getComputedStyle(document.body).color;
    style.textContent = `html,body{color-scheme:${dark ? "dark" : "light"};background:${getComputedStyle(box).backgroundColor}!important;color:${color}!important} .ghost-display,body{--gh-accent-color:${document.documentElement.dataset.identity === "lilac" ? "#8352ca" : "#ce3247"}!important;color:${color}!important}`;
  }
  async function unlock(g, x, api) {
    const text = $("#text"),
      chapter = x.id;
    if (g.token) {
      const bytes = (v) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
      const [raw] = await Promise.all([
        api("key", { chapter, token: g.token }),
        ...Object.entries(g.fonts).flatMap(([name, fonts]) =>
          fonts.map(async (f) => {
            const face = new FontFace(
              "GN" + name,
              `url("/ghost/api/admin/er/fonts/${f.file}")`,
              { weight: f.weight, style: f.style, unicodeRange: f.range },
            );
            document.fonts.add(await face.load());
          }),
        ),
      ]);
      const key = await crypto.subtle.importKey(
        "raw",
        bytes(raw.key),
        "AES-GCM",
        false,
        ["decrypt"],
      );
      g.html = new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: bytes(g.iv) },
          key,
          bytes(g.data),
        ),
      );
      text.classList.add("sealed");
    }
    text.classList.add("protected");
    if (g.watermark) text.dataset.seal = g.watermark;
    const report = () =>
      api("copy", { chapter })
        .then(() => ER.toast("Копирование главы ограничено"))
        .catch((err) => {
          text.textContent = err.message;
        });
    for (const event of ["copy", "cut", "dragstart"])
      document.addEventListener(event, (e) => {
        const node = getSelection()?.anchorNode;
        if (
          text.contains(e.target) ||
          text.contains(node) ||
          getSelection()?.containsNode(text, true)
        ) {
          e.preventDefault();
          report();
        }
      });
    if (g.level === "max") {
      text.oncontextmenu = (e) => e.preventDefault();
      requestAnimationFrame(() => {
        const watch = new MutationObserver(() => {
          watch.disconnect();
          text.textContent = "Содержимое изменено. Обновите страницу.";
          report();
        });
        watch.observe(text, {
          characterData: true,
          childList: true,
          subtree: true,
        });
      });
    }
    if (s.me) {
      const quote = document.createElement("button");
      quote.textContent = "Цитировать абзац";
      text.after(quote);
      let active = false;
      quote.onclick = () => {
        active = !active;
        text.classList.toggle("quoting", active);
        quote.textContent = active
          ? "Отменить выбор абзаца"
          : "Цитировать абзац";
        if (active) ER.toast("Нажмите на нужный абзац");
      };
      text.addEventListener("click", async (e) => {
        const p = e.target.closest("p");
        if (!p || !active) return;
        e.preventDefault();
        quote.click();
        try {
          const r = await api("quote", {
            chapter,
            index: [...text.querySelectorAll("p")].indexOf(p),
          });
          await navigator.clipboard.writeText(r.text + "\n" + location.href);
          ER.toast("Цитата скопирована");
        } catch (err) {
          ER.toast(err.message);
        }
      });
    }
  }
  function reader(b, c, i, volume) {
    $("#intro").innerHTML =
      `<div class="crumb"><a href="${esc(b.link)}">‹　${esc(b.title)}</a> <span>${esc(volume.replace(/ · *$/, ""))} · ${i + 1} / ${b.list.length}</span></div><h1>${esc(c.title)}</h1>`;
    $("#intro").insertAdjacentHTML(
      "afterend",
      `<div class="actions controls"><button id="jump" aria-haspopup="dialog">☰　Главы</button><button id="tune" aria-label="Настроить текст">Аа</button><button id="mark"></button><button id="voice">Слушать</button><button id="focusMode" aria-pressed="false" aria-label="Режим без отвлечений" title="Режим без отвлечений">⛶</button></div><progress max="100" value="0"></progress><dialog id="contents"><form method="dialog"><button class="close" aria-label="Закрыть">×</button></form><h3>Оглавление</h3><input id="seek" type="search" placeholder="Номер или название главы" aria-label="Найти главу"><div id="rows"></div></dialog>`,
    );
    const list = () => {
      $("#rows").innerHTML =
        b.list
          .filter((x) =>
            x.title
              .toLowerCase()
              .includes($("#seek").value.trim().toLowerCase()),
          )
          .map(
            (x) =>
              `<a href="${esc(x.link)}" ${x === c ? 'aria-current="page"' : ""}><small>${esc(x.tags.find((t) => t.startsWith("Том ")) || "")} ${x.access === "false" ? " · " + esc(x.price || "Закрыто") : ""}</small>${esc(x.title)}</a>`,
          )
          .join("") || "<p>Глав не найдено</p>";
    };
    $("#jump").onclick = () => {
      $("#seek").value = "";
      list();
      $("#contents").showModal();
      $("#rows [aria-current]")?.scrollIntoView({ block: "center" });
    };
    $("#seek").oninput = list;
    $("#focusMode").onclick = () =>
      $("#focusMode").setAttribute(
        "aria-pressed",
        document.body.classList.toggle("focusMode"),
      );
    addEventListener("keydown", (e) => {
      if (
        e.target.closest("input,textarea,select,[contenteditable]") ||
        $("dialog[open]") ||
        e.metaKey ||
        e.altKey ||
        e.shiftKey
      )
        return;
      if (e.key === "Escape" && document.body.classList.contains("focusMode"))
        $("#focusMode").click();
      const next =
        e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (e.ctrlKey && b.list[next]) location.href = b.list[next].link;
    });
  }
  const art = (p) =>
    p.image
      ? `<img class="postArt" loading="lazy" src="${esc(p.image)}" alt="">`
      : "";
  const notes = (posts) =>
    `<div class="notes">${posts.map((p) => `<section>${art(p)}<small>${{ news: "Новости", guide: "Руководство", blog: "Блог" }[p.kind]}　·　${stamp(p.at)}</small><h3><a href="${esc(p.link || "/#blogs?id=" + p.id)}">${esc(p.item)}</a></h3><p>${esc(p.body.slice(0, 200))}</p>${p.name ? esc(p.name) : user(p.uid)}</section>`).join("")}</div>`;
  function front(books, row, grid) {
    if (s.notice)
      $("#hero").insertAdjacentHTML(
        "beforebegin",
        '<div class="erbox">' + esc(s.notice) + "</div>",
      );
    const genres = [...new Set(books.flatMap((b) => b.labels))]
      .filter((l) => l.length < 30)
      .slice(0, 9);
    $("#hero").insertAdjacentHTML(
      "afterend",
      `<div class="genres">${genres.map((t) => `<a href="/#catalog?genre=${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>`,
    );
    if (s.news?.length)
      $("#home").insertAdjacentHTML(
        "beforeend",
        '<h2>Блоги и новости <a href="/#blogs">Все записи →</a></h2>' +
          notes(s.news.slice(0, 3)),
      );
    const trend = $("#trending");
    if (trend)
      api("ranking")
        .then((v) => {
          trend.innerHTML =
            '<h2>В топе <a href="/#rating">Рейтинг →</a></h2>' +
            v.rating
              .slice(0, 7)
              .map((r, i) => {
                const b = books.find((t) => t.id === r.book);
                return b
                  ? row(
                      b,
                      null,
                      `№ ${i + 1}　·　${r.score} балла　·　Главы ${b.list.length}`,
                    )
                  : "";
              })
              .join("");
        })
        .catch((e) => ER.toast(e.message));
  }

  function submit(form, fn) {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const button = e.submitter;
      button.disabled = true;
      try {
        await fn(Object.fromEntries(new FormData(form)));
        ER.toast("Сохранено");
      } catch (err) {
        ER.toast(err.message);
      } finally {
        button.disabled = false;
      }
    };
  }
  function manage(target, v, books) {
    const labels = {
      openApplications: "Заявки в команду",
      publicProfiles: "Публичные профили",
      maxReads: "Глав в минуту",
      copyLimit: "Попыток копирования за 2 минуты",
      quoteLimit: "Цитат в час",
      watermark: "Метка читателя",
      blogs: "Блоги",
      messages: "Сообщения",
      reviews: "Рецензии",
      plusCost: "Стоимость Plus",
      graceDays: "Льготный период, дней",
      remindDays: "Напомнить за столько дней",
      plusPremium: "Премиум-главы входят в Plus",
    };
    const configs = v.config;
    const levels = [
      ["off", "Отключён"],
      ["basic", "Базовый"],
      ["strong", "Усиленный"],
      ["max", "Максимальный"],
    ];
    const control = (k, label, n) =>
      `<label>${esc(label)}<input name="${esc(k)}" ${typeof n === "boolean" ? `type="checkbox" ${n ? "checked" : ""}` : `required type="number" step="any" min="0" value="${esc(n)}"`}></label>`;
    target.innerHTML = `<h1>Управление сайтом</h1><p>${v.members} аккаунтов　·　${v.chapters} глав в хранилище　·　${v.memory} МБ　·　${v.uptime} с работы</p><form id="config" class="erbox"><h3>Главная</h3><div class="erform"><label>Книга недели<select name="hero">${opts([["", "Автоматически"], ...books.map((b) => [b.id, b.title])], configs.hero)}</select></label><label>Объявление<input name="notice" maxlength="250" value="${esc(configs.notice)}"></label></div><h3>Чтение и сообщество</h3><div class="config"><label>Shield<select name="shield">${opts(levels, configs.shield)}</select></label>${Object.entries(
      labels,
    )
      .map(([k, l]) => control(k, l, configs[k]))
      .join("")}</div>
 ${Object.entries({
   book: "Рейтинг книг",
   trend: "Тренды",
   user: "Рейтинг участников",
 })
   .map(
     ([key, title]) =>
       `<details><summary>${title}</summary><div class="config">${Object.entries(
         v.defs,
       )
         .filter(([k]) => k.startsWith(key + "."))
         .map(([k, [def, l]]) =>
           control(k, l + " (" + def + ")", configs.weights[k]),
         )
         .join("")}</div></details>`,
   )
   .join("")}<button class="button">Сохранить настройки</button></form>
 <form id="override" class="erbox"><h3>Shield для отдельной книги</h3><div class="actions"><select name="series" aria-label="Книга">${opts(books.map((b) => [b.id, b.title]))}</select><select name="shield" aria-label="Уровень">${opts([["inherit", "Как на сайте"], ...levels])}</select><button>Применить</button></div></form><section class="erbox"><h3>Shield за сутки</h3>${v.events.map((e) => esc(e.kind) + " · " + e.n).join("　") || "Событий нет"}<h3>Изменения настроек</h3>${v.log.map((x) => `<p>${stamp(x.at)}　${esc(x.action)}</p>`).join("")}</section>`;
    target.insertAdjacentHTML(
      "beforeend",
      `<form id="trace" class="erbox erform"><h3>Проверить метку Shield</h3><textarea name="text" required maxlength="500000" placeholder="Вставьте фрагмент с невидимой меткой"></textarea><button>Проверить</button><output></output></form>
 <section class="erbox"><h3>Последние события</h3>${v.recent.map((x) => `<p>${stamp(x.at)} · ${esc(x.kind)} · ${esc(x.actor)} ${x.untilMs > Date.now() ? " · ограничен" : ""}</p>`).join("") || "Нет событий"}
 <form id="restrict" class="erform"><label>Код читателя<input name="actor" required pattern="[a-f0-9]{12}"></label><label>Часов ограничения, 0 для снятия<input name="hours" type="number" value="1" min="0" max="720" required></label><button>Изменить ограничение</button></form></section>`,
    );
    submit($("#trace"), async (d) => {
      const x = await api("trace", d);
      $("#trace output").textContent =
        stamp(x.at) + " · " + x.title + " · " + x.actor;
      $("#restrict input").value = x.actor;
    });
    submit($("#restrict"), async (d) => {
      await api("restrict", d);
      location.reload();
    });
    submit($("#config"), async (d) => {
      d.weights = {};
      for (const k in v.defs) {
        d.weights[k] = Number(d[k]);
        delete d[k];
      }
      for (const k in labels)
        if (typeof configs[k] === "boolean") d[k] = d[k] === "on";
      await api("configure", d);
      location.reload();
    });
    const form = $("#override");
    form.onchange = (e) => {
      if (!e || e.target.name === "series")
        form.elements.shield.value =
          v.overrides.find((x) => x.book === form.elements.series.value)?.v ||
          "inherit";
    };
    form.onchange();
    submit(form, async (d) => {
      v.overrides = (await api("configure", d)).overrides;
    });
  }
  function route(key, params, books, grid) {
    const turn = ++serial;
    if (key === "#studio" && (s.staff || s.native)) return false;
    if (!["#studio", "#dev", "#manage", "#blogs", "#rating"].includes(key))
      return false;
    const target = document.createElement("div");
    $("#home").replaceChildren(target);
    target.textContent = "Загрузка…";
    const id = params.get("id");
    async function render() {
      if (key === "#dev") {
        if (!s.devRoles) {
          target.textContent = "DEV-вход отключён.";
          return;
        }
        target.innerHTML = `<section class="gate erbox"><small>ТОЛЬКО НА ЭТОМ КОМПЬЮТЕРЕ</small><h1>Войти в демо</h1><p>Профили для проверки личного кабинета, блога и двух учебных переводов. У каждого собственный баланс и библиотека.</p><div class="roles">${Object.entries(
          s.devRoles,
        )
          .map(
            ([k, name]) =>
              `<button data-role="${k}" aria-pressed="${s.dev === k}">${esc(name)}</button>`,
          )
          .join(
            "",
          )}</div>${s.dev ? '<button data-role="exit">Выйти из DEV</button>' : ""}</section>`;
        for (const button of $$("[data-role]"))
          button.onclick = async () => {
            try {
              const role = button.dataset.role;
              await api("dev", { role });
              channel?.postMessage("role");
              const dest =
                role === "exit"
                  ? ""
                  : [
                        "profile",
                        "messages",
                        "notifications",
                        "cabinet",
                      ].includes(params.get("from"))
                    ? "#" + params.get("from")
                    : roleNames[role] && params.get("from") === "team"
                      ? "#team"
                      : role === "author"
                        ? "#blogs?new=1"
                        : "#profile";
              history.replaceState(null, "", "/" + dest);
              location.reload();
            } catch (err) {
              ER.toast(err.message);
            }
          };
        return;
      }
      if (key === "#studio" || (key === "#manage" && !s.admin)) {
        target.innerHTML = login(key);
        return;
      }
      if (key === "#manage") {
        const v = await api("admin");
        if (turn === serial) manage(target, v, books);
        return;
      }
      if (key === "#rating") return Pages.ranking(target, params, books);
      return Pages.journal(target, params);
    }
    render().catch((err) => (target.textContent = err.message));
    return true;
  }
  return {
    submit,
    session: () => s,
    notes,
    roleNames,
    hero: () => s.hero,
    api,
    route,
    login,
    reader,
    comments,
    unlock,
    user,
    stars,
    state,
    front,
  };
})();
