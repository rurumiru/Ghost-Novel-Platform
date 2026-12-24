window.ER = (() => {
  let s,
    books = [],
    chapters = [],
    me,
    activeBook = "",
    activeChapter = "";
  const $ = (q) => document.querySelector(q),
    e = (v) =>
      String(v ?? "").replace(
        /[&<>"']/g,
        (c) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[c],
      );
  const date = (n) =>
    new Date(n).toLocaleString("ru", {
      dateStyle: "short",
      timeStyle: "short",
    });
  const root = () =>
    $("#home") || (location.hash === "#team" ? $("#workhost") : null);
  const roles = {
    translator: "Переводчик",
    editor: "Редактор",
    proofreader: "Корректор",
    beta_reader: "Бета-ридер",
    qc: "Контроль качества",
    lead: "Руководитель",
  };
  const modes = {
    free: "Бесплатно",
    early: "Ранний доступ",
    premium: "Премиум",
    plus: "Только Plus",
  };
  const kinds = {
    request: "Предложить новеллу",
    apply: "Заявка в команду",
    report: "Жалоба",
    news: "Анонс",
    blog: "Блог",
    guide: "Справочник",
  };
  const status = {
    pending: "На проверке",
    approved: "Подтверждена",
    rejected: "Отклонена",
    open: "Открыто",
    closed: "Закрыто",
    accepted: "Принято",
  };
  const rank = (l) =>
    [
      "Читатель",
      "Книгочей",
      "Книжник",
      "Переписчик",
      "Толмач",
      "Летописец",
      "Мастер слова",
      "Хранитель",
      "Архивариус",
      "Магистр Ghost",
    ][[5, 10, 15, 20, 27, 35, 45, 60, 80].filter((n) => l >= n).length];
  const opt = (k, v, sel) =>
    `<option value="${e(k)}" ${sel === k ? "selected" : ""}>${e(v)}</option>`;
  const options = (o, v) =>
    Object.entries(o)
      .map(([k, t]) => opt(k, t, v))
      .join("");
  const choices = (a, v) =>
    a.map((p) => opt(p.id || p.uid, p.title || p.name, v)).join("");
  const box = (title, body) =>
    `<section class="erbox"><h3>${title}</h3>${body}</section>`;
  const btn = (label, action, data = {}, style = "") =>
    `<button class="${style}" type="button" data-er="${action}" data-v="${e(JSON.stringify(data))}">${label}</button>`;
  const form = (op, html, label, values = {}) =>
    `<form class="erform" data-form="${op}" data-v="${e(JSON.stringify(values))}">${html}<button class="button">${label}</button></form>`;
  const field = (key, label, type = "text", more = "") =>
    `<label>${label}<input required name="${key}" type="${type}" ${more}></label>`;
  const area = (label, key = "body", value = "") =>
    `<label>${label}<textarea name="${key}" rows="3" required>${e(value)}</textarea></label>`;
  let signin =
    '<p>Войдите в <a href="#/portal/signin">аккаунт читателя</a> или <a href="/ghost/" target="_blank">админку Ghost</a>, затем обновите страницу.</p>';
  function toast(msg) {
    const t = $("#ertoast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t.timeout);
    t.timeout = setTimeout(() => (t.hidden = true), 5500);
  }
  async function api(action, data = {}, keepalive = false) {
    const r = await fetch("/ghost/api/admin/er/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      keepalive,
    });
    const v = await r.json();
    if (!r.ok) throw Error(v.error || "Не удалось выполнить операцию");
    return v;
  }
  const rev = new Map(),
    chains = new Map();
  async function refresh(chapter) {
    s = await api("state", { chapter });
    me = s.me;
    GN.state(s);
    if (s.inboxOnly) signin = "<p>Вход читателей временно недоступен.</p>";
    else if (s.snapshot) signin = "<p>В снимке вход по почте отключён.</p>";
    else if (s.devRoles)
      signin =
        '<p><a href="#/portal/signin">Войдите</a> или <a href="/#dev">выберите DEV-роль</a>, чтобы участвовать.</p>';
    $("#er-account").textContent = me
      ? `${me.coins} мон. ${me.plus ? "· Plus" : ""}`
      : "Кошелёк";
    $("#er-mail").textContent =
      "Сообщения" + (s.unread ? ` (${s.unread})` : "");
    $("#er-team").textContent =
      "Мастерская" + (s.teams.some((t) => !t.accepted) ? " •" : "");
  }
  function hydrate(stores) {
    if (!me) return;
    for (const map of Object.values(stores))
      for (const id in map) delete map[id];
    for (const row of s.sync) {
      stores[row.kind][row.item] = JSON.parse(row.value);
      rev.set(row.kind + row.item, row.rev);
    }
  }
  function sync(kind, item, value) {
    if (!me) {
      const key = "er." + kind;
      localStorage.setItem(
        key,
        JSON.stringify({
          ...JSON.parse(localStorage.getItem(key) || "{}"),
          [item]: value,
        }),
      );
      return;
    }
    const k = kind + item;
    const send = async () => {
      try {
        const r = await api(
          "sync",
          { kind, item, value, rev: rev.get(k) || 0 },
          true,
        );
        rev.set(k, r.rev);
        return true;
      } catch (err) {
        toast(err.message);
        return false;
      }
    };
    if (chains.has(k)) chains.set(k, chains.get(k).then(send));
    else chains.set(k, send());
    return chains.get(k);
  }
  async function boot(b, c, current, stores) {
    books = b;
    chapters = c;
    if (window.NativeGhost) {
      s = await NativeGhost.state(books);
      me = null;
      GN.state(s);
      NativeGhost.links();
      return;
    }
    await refresh(current);
    hydrate(stores);
    for (const x of c) {
      const g = s.gates[x.id];
      if (!g) continue;
      x.access = String(g.access !== "locked");
      x.price =
        g.access === "locked"
          ? g.mode === "plus"
            ? "Plus"
            : g.price + " мон."
          : "";
      if (current === x.id) {
        if (g.level) {
          try {
            await GN.unlock(g, x, api);
          } catch (err) {
            x.access = "false";
            $("#text").textContent = "Не удалось открыть главу. " + err.message;
            continue;
          }
        }
        $("#text").innerHTML =
          g.html ||
          box(
            modes[g.mode],
            `<p>${g.freeAt ? "Бесплатно с " + date(g.freeAt) : "Доступ ограничен"}</p>` +
              (!me
                ? signin
                : (g.mode !== "plus"
                    ? btn(
                        `Купить за ${g.price} монет`,
                        "buy",
                        { chapter: x.id, price: g.price, rev: g.rev },
                        "button",
                      )
                    : "") +
                  ` <a href="/#cabinet">${g.mode === "premium" ? "Пополнить баланс" : "Оформить Plus"} →</a>`),
          );
      }
    }
  }
  async function community() {
    const node = document.createElement("section");
    root().replaceChildren(node);
    return Pages.community(node, { kinds, status, form, btn });
  }
  async function social(book, chapter) {
    const target = $("#social");
    if (!target) return;
    if (chapter) {
      const rs = await api("reactions", { chapter });
      target.innerHTML = box(
        "Реакции",
        Object.entries({ like: "👍", love: "❤️", wow: "😮", sad: "😢" })
          .map(([k, emoji]) => {
            const r = rs.find((a) => a.kind === k);
            return btn(
              emoji + " " + (r?.n || 0),
              "react",
              { chapter, kind: r?.mine ? "" : k },
              r?.mine ? "button" : "",
            );
          })
          .join(" ") +
          (me
            ? `<details><summary>Предложить исправление</summary>${form("fix", area("Фрагмент и исправление"), "Отправить команде", { chapter })}</details>`
            : signin),
      );
    } else {
      if (!s.reviews) return;
      const rs = await api("reviews", { book });
      target.innerHTML =
        "<h2>Рецензии · " +
        rs.length +
        "</h2>" +
        rs
          .map((t) =>
            box(
              GN.user(t.uid) + " · " + t.stars + " ★",
              `<p class="preserve">${e(t.body)}</p>` +
                (s.admin
                  ? btn("Скрыть", "moderate", { uid: t.uid, book })
                  : ""),
            ),
          )
          .join("") +
        (me
          ? form(
              "review",
              GN.stars(rs.find((t) => t.uid === me.uid)?.stars || 5) +
                area(
                  "Ваша рецензия",
                  "body",
                  rs.find((t) => t.uid === me.uid)?.body,
                ),
              "Сохранить рецензию",
              { book },
            )
          : signin);
    }
  }
  let task = 0;
  async function desk() {
    const ticket = ++task;
    const available = await api("projects");
    if (ticket !== task || location.hash !== "#team") return;
    const host = $("#workhost");
    if (host) {
      const bookId = $("#data").dataset.current;
      if (!available.some((b) => b.id === bookId)) {
        host.innerHTML = box("Нет доступа", "Доступ к переводу закрыт.");
        return;
      }
      if (activeBook !== bookId) {
        activeBook = bookId;
        activeChapter =
          Workshop.position(me.uid).book === bookId
            ? Workshop.position(me.uid).chapter
            : "";
      }
    }
    const invites = s.teams
      .filter((x) => !x.accepted && x.book)
      .map((x) =>
        box(
          e(x.book.title) + " · " + roles[x.role],
          btn("Принять приглашение", "accept", { series: x.series }),
        ),
      )
      .join("");
    const top = "<h1>Приглашения в команду</h1>" + invites;
    const saved = Workshop.position(me.uid);
    if (!activeBook) {
      activeBook = saved.book;
      activeChapter = saved.chapter;
    }
    if (!available.length) {
      root().innerHTML =
        top +
        '<p>Для участия нужно приглашение от руководителя перевода.</p><a href="/#community">Подать заявку →</a>';
      return;
    }
    const book = (activeBook =
      available.find((x) => x.id === activeBook)?.id || available[0].id);
    if (!host) {
      location.replace(available.find((x) => x.id === book).link + "#team");
      return;
    }
    const d = await api("desk", { book });
    if (ticket !== task || location.hash !== "#team") return;
    const chapter = (activeChapter =
      d.chapters.find((x) => x.id === activeChapter)?.id || d.chapters[0]?.id);
    const team =
      d.team
        .map(
          (p) =>
            `<p>${e(p.name)} · ${roles[p.role]} ${p.accepted ? "" : " · Приглашён"} ${d.lead && p.uid !== me.uid ? btn("Отозвать", "remove", { uid: p.uid, book }) : ""}</p>`,
        )
        .join("") +
      (d.lead
        ? form(
            "invite",
            `<select name="uid">${choices(s.ranks.filter((p) => p.uid !== me.uid))}</select><select name="role">${options(Object.fromEntries(Object.entries(roles).filter(([k]) => s.admin || k !== "lead")))}</select>`,
            "Пригласить",
            { book },
          )
        : "");
    const terms =
      d.terms
        .map(
          (t) =>
            `<p><b>${e(t.src)}</b> — ${e(t.dst)} ${d.translate || d.role === "proofreader" ? btn("×", "term", { book, src: t.src, remove: true }) : ""}</p>`,
        )
        .join("") +
      (d.translate || d.role === "proofreader"
        ? form(
            "term",
            field("src", "Оригинал") + field("dst", "Перевод"),
            "Записать в словарь",
            { book },
          )
        : "");
    const gate = d.gates?.[chapter] || s.gates[chapter];
    const when = gate?.freeAt
      ? new Date(
          gate.freeAt - new Date(gate.freeAt).getTimezoneOffset() * 60000,
        )
          .toISOString()
          .slice(0, 16)
      : "";
    const price =
      s.admin && chapter
        ? `<details><summary>Доступ · ${modes[gate?.mode || "free"]}</summary>${form("gate", `<label>Режим<select name="mode">${options(modes, gate?.mode)}</select></label>` + field("price", "Цена в монетах", "number", `min="1" max="100" value="${gate?.price || 15}"`) + `<label>Дата открытия для раннего доступа<input type="datetime-local" name="freeAt" value="${when}"></label><label><input type="checkbox" name="shield" checked> Хранить в Shield и после бесплатного открытия</label><small>Защищённый текст хранится отдельно от Ghost. Оставьте заглушку в Ghost без изменений. Для правок используйте мастерскую.</small>`, "Сохранить доступ", { chapter, rev: gate?.rev || 0 })}</details>`
        : "";
    const w = chapter ? await api("work", { book, chapter }) : null;
    if (ticket !== task || location.hash !== "#team") return;
    const chapters = d.chapters.map((p) => ({
      ...p,
      title: (p.status === "published" ? "" : "[" + p.status + "] ") + p.title,
    }));
    const fixes =
      w?.fixes
        ?.map((f) =>
          box(
            "Правка читателя",
            `<p>${e(f.body)}</p>` +
              btn("Принять", "fixStatus", {
                book,
                chapter,
                id: f.id,
                accept: true,
              }) +
              btn("Отклонить", "fixStatus", { book, chapter, id: f.id }),
          ),
        )
        .join("") || "";
    const upload =
      chapter && d.translate
        ? form(
            "source",
            area("Каждый абзац добавится отдельным фрагментом", "text"),
            "Добавить фрагменты",
            { book, chapter, count: w.segments.length },
          )
        : "";
    Workshop.mount({
      book,
      chapter,
      books,
      available,
      chapters,
      invites,
      d,
      w,
      me,
      admin: s.admin,
      roles,
      terms,
      team,
      fixes,
      price,
      upload,
      choices,
      btn,
      api,
      toast,
      refresh: desk,
    });
    $("#workbook").onchange = (ev) => {
      Workshop.changing();
      location.assign(
        available.find((x) => x.id === ev.target.value).link + "#team",
      );
    };
    $("#workchapter").onchange = (ev) => {
      Workshop.changing();
      activeChapter = ev.target.value;
      desk().catch((err) => toast(err.message));
    };
  }
  async function bulk() {
    if (!s.admin || !$("#editor")) return;
    $("#editor").insertAdjacentHTML(
      "beforebegin",
      `<details class="erbox"><summary>Массовый импорт глав</summary>${form("import", `<label>Серия<select name="series">${choices(books)}</select></label>` + field("volume", "Том", "text", 'value="Том 1"') + field("start", "Начальный порядковый номер", "number", 'min="1" value="1"') + field("file", "TXT, MD, HTML, EPUB, DOCX или ZIP до 1,3 МБ", "file"), "Предпросмотр")}<div id="preview"></div></details>`,
    );
    const bulkForm = $("[data-form=import]");
    const select = bulkForm.elements.series;
    function suggest() {
      const b = books.find((book) => book.id === select.value);
      const ord =
        b?.list.map(
          (c) =>
            Number(
              c.tags.find((t) => t.startsWith("Порядок "))?.split(" ")[1],
            ) || 0,
        ) || [];
      bulkForm.elements.start.value = Math.max(0, ...ord) + 1;
    }
    select.onchange = suggest;
    bulkForm.oninput = () => {
      preview = [];
      $("#preview").innerHTML = "";
    };
    suggest();
  }
  let preview = [];
  async function prepare(d) {
    const b = books.find((p) => p.id === d.series);
    if (!b || d.file.size > 1300000)
      throw Error("Проверьте размер файла и тайтл");
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(d.file);
    });
    const list = await api("import", { data, name: d.file.name });
    preview = list.map((p, i) => {
      const n = Number(d.start) + i;
      if (b.list.some((x) => x.tags.includes("Порядок " + n)))
        throw Error("Номер " + n + " уже занят");
      return {
        title: p.title,
        status: "draft",
        tags: [b.tagsOriginal, "#chapter", d.volume, "Порядок " + n].map(
          (name) => ({ name }),
        ),
        html: p.body
          .split("\n")
          .map((l) => `<p>${e(l)}</p>`)
          .join(""),
      };
    });
    $("#preview").innerHTML =
      preview
        .map(
          (x) => `<details><summary>${e(x.title)}</summary>${x.html}</details>`,
        )
        .join("") + btn("Создать черновики · " + preview.length, "batch");
  }
  async function batch() {
    while (preview.length) {
      const r = await fetch("/ghost/api/admin/posts/?source=html", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ posts: [preview[0]] }),
      });
      if (!r.ok)
        throw Error("Импорт остановлен. Осталось глав: " + preview.length);
      preview.shift();
    }
    $("#preview").innerHTML =
      '<a href="/ghost/#/posts?type=draft">Открыть черновики →</a>';
  }
  const routes = {
    "#team": desk,
    "#community": community,
  };
  async function render(key) {
    await refresh();
    if (location.hash.split("?")[0] !== key) return;
    if (!me && key !== "#community") {
      root().innerHTML = GN.login(key);
      return;
    }
    if (key === "#team" && !s.admin && !s.teams.some((t) => t.book)) {
      root().innerHTML = box(
        "Участие в переводах",
        "<p>У вас пока нет проектов. После приглашения руководителя здесь откроется мастерская.</p>" +
          (s.openApplications
            ? '<a href="/#community">Подать заявку →</a>'
            : ""),
      );
      return;
    }
    await routes[key]();
  }
  function route(key) {
    ++task;
    if (!Object.hasOwn(routes, key)) return false;
    root().innerHTML = "<p>Загрузка…</p>";
    render(key).catch((err) => toast(err.message));
    return true;
  }
  async function action(op, d, el) {
    if (op === "import") return prepare(d);
    if (op === "batch") return batch();
    if (op === "gate") d.shield = d.shield === "on";
    if (op === "gate") d.freeAt = d.freeAt ? Date.parse(d.freeAt) : 0;

    if (
      ["release", "gate", "remove"].includes(op) &&
      !confirm(
        {
          release:
            "Заменить текущий текст главы выбранными версиями всех фрагментов?",
          gate: "Изменить доступ к главе?",
          remove: "Отозвать права участника?",
        }[op],
      )
    )
      return;
    const deskAction = location.hash === "#team";
    const originTask = task;
    await api(op, d);
    if (op === "submit" && $("#home")) {
      $("#home dialog[open]")?.close();
      history.replaceState(null, "", "/#community?tab=mine");
    }
    if (deskAction) {
      if (location.hash !== "#team" || originTask !== task) return;
      Workshop.saved(op, d);
      await render("#team");
      toast(
        op === "version"
          ? "Вариант добавлен"
          : op === "choose"
            ? "Перевод утверждён"
            : "Сохранено",
      );
      return;
    }
    if (op === "fix") {
      el.reset();
      toast("Исправление отправлено");
      return;
    }
    if (!root()) {
      location.reload();
      return;
    }
    const y = scrollY;
    await render(location.hash.split("?")[0]);
    scrollTo(0, y);
    toast("Сохранено");
  }
  async function event(ev) {
    const click = ev.type === "click";
    const el = ev.target.closest(click ? "[data-er]" : "[data-form]");
    if (!el) return;
    ev.preventDefault();
    const button = click ? el : el.querySelector("button");
    if (button.disabled) return;
    button.disabled = true;
    try {
      const d = JSON.parse(el.dataset.v);
      if (!click) Object.assign(d, Object.fromEntries(new FormData(el)));
      await action(el.dataset.er || el.dataset.form, d, el);
    } catch (err) {
      toast(err.message);
    } finally {
      button.disabled = false;
    }
  }
  document.addEventListener("click", event);
  document.addEventListener("submit", event);
  return {
    boot,
    rank,
    refresh,
    sync,
    route,
    bulk,
    toast,
    selectChapter: (book, chapter) => {
      activeBook = book;
      activeChapter = chapter;
    },
    member: () => me,
    cancel: () => {
      ++task;
    },
    social: (b, c) =>
      !s.native && social(b, c).catch((err) => toast(err.message)),
  };
})();
