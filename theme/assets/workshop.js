window.Workshop = (function () {
  "use strict";
  const $ = (q) => document.querySelector(q);
  const paths = {
    book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14",
    team: "M16 20v-1a6 6 0 0 0-6-6H8a6 6 0 0 0-6 6v1M9 10a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7M16 4q6 3.5 0 7M18 14q4 1 4 6",
    eye: "M2 12Q12 -3 22 12 12 27 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
    more: "M3 6h5m5 0h8M3 18h10m5 0h3M3 12h11m5 0h2M8 4h5v4H8zM14 10h5v4h-5zM13 16h5v4h-5z",
    left: "M15 5l-7 7 7 7",
    right: "M9 5l7 7-7 7",
    down: "M5 9l7 7 7-7",
    up: "M5 15l7-7 7 7",
    check: "M4 13l5 5L20 6",
    pen: "M4 16l12-12 4 4L8 20l-5 1zM14 6l4 4",
    search: "M18 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M16 16l5 5",
    list: "M8 6h13M8 12h13M8 18h13M3 6h.5M3 12h.5M3 18h.5",
    close: "M6 6l12 12M6 18L18 6",
    refresh: "M20 5v6h-6M4 19v-6h6M20 11A8 8 0 0 0 5 8M4 13a8 8 0 0 0 15 3",
    copy: "M8 8h12v13H8zM4 16V4h11",
    arrow: "M3 12h17M14 6l6 6-6 6",
  };
  const icon = (k) =>
    `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  const tool = (id, k, title) =>
    `<button data-tool="${id}" title="${title}" aria-label="${title}">${icon(k)}<span>${title}</span></button>`;
  const position = (uid) =>
    JSON.parse(sessionStorage.getItem("gn.work." + uid) || "{}");
  const draftKey = (uid, chapter, id) =>
    ["gn.draft", uid, chapter, id].join(".");
  let controller,
    view = {},
    advance = false;
  function leave() {
    controller?.abort();
    document.body.classList.remove("workmode");
    view = {};
    advance = false;
  }
  function changing() {
    view = {};
    advance = false;
  }
  function saved(op, d) {
    if (op === "version") {
      const key = draftKey(view.uid, d.chapter, d.segment);
      if ((sessionStorage.getItem(key) || "").trim() === d.body.trim())
        sessionStorage.removeItem(key);
      advance = view.next;
      view.focus = true;
    }
    if (op === "source" || op === "release") view.tool = "";
  }
  function mount({
    book,
    chapter,
    books,
    available,
    chapters,
    invites,
    d,
    w,
    me,
    admin,
    roles,
    terms,
    team,
    fixes,
    price,
    upload,
    choices,
    btn,
    toast,
    refresh,
  }) {
    controller?.abort();
    controller = new AbortController();
    const uid = me.uid,
      prev = position(uid),
      rows = w?.segments || [],
      current = books.find((x) => x.id === book);
    if (view.uid !== uid || view.chapter !== chapter || view.book !== book)
      view = {
        uid,
        book,
        chapter,
        filter: "all",
        search: "",
        next: sessionStorage.getItem("gn.next." + uid) !== "false",
      };
    let index =
      prev.chapter === chapter
        ? Math.max(
            0,
            rows.findIndex((x) => x.ord === prev.ord),
          )
        : 0;
    const write = d.translate || d.role === "proofreader",
      choose = ["editor", "proofreader", "lead"].includes(d.role);
    const approved = (x) => !!(x.chosen || x.approved);
    const total = rows.length,
      done = rows.filter(approved).length,
      translated = rows.filter((x) => x.best).length;
    const state = (x) =>
      approved(x) ? "approved" : x.best ? "review" : "empty";
    const states = {
      approved: "Утверждено",
      review: "На проверке",
      empty: "Нет перевода",
    };
    const key = (x) => draftKey(uid, chapter, x.id);
    const contents = rows.map((x) =>
      [x.original, x.best?.body, ...(x.versions || []).map((v) => v.body)]
        .join(" ")
        .toLowerCase(),
    );
    const filtered = () =>
      rows
        .map((x, i) => i)
        .filter(
          (i) =>
            (view.filter === "all" || state(rows[i]) === view.filter) &&
            contents[i].includes(view.search.trim().toLowerCase()),
        );
    if (advance) {
      const next = filtered().find((i) => i > index);
      if (next !== undefined) index = next;
      else if (filtered().length && !filtered().includes(index))
        index = filtered()[0];
      advance = false;
    }
    document.body.classList.add("workmode");
    const chapterTitle = chapters.find((x) => x.id === chapter)?.title;
    const setup =
      invites +
      (upload
        ? `<details ${!total ? "open" : ""}><summary>Добавить оригинал</summary>${upload}</details>`
        : "") +
      price +
      (admin && total
        ? `<details><summary>Выпуск главы</summary><p>${translated} из ${total} фрагментов переведено. Утверждено ${done}. Если редактор ещё не сделал выбор, в текст попадёт вариант с лучшим результатом голосования.</p>${translated === total ? btn("Обновить текст главы", "release", { chapter }, "button") : "Завершите перевод всех фрагментов."}</details>`
        : "");
    const tools = {
      terms: ["Словарь", terms || "<p>Словарь пока пуст.</p>"],
      team: ["Команда", team || "<p>Нет участников</p>"],
      setup: ["Управление главой", setup],
      fixes: ["Правки читателей", fixes],
      preview: [
        "Предпросмотр",
        `<h2>${esc(chapterTitle)}</h2>` +
          rows
            .map((x) =>
              x.best
                ? `<p>${esc(x.best.body)}</p>`
                : `<small>Нет перевода · фрагмент ${x.ord}</small>`,
            )
            .join(""),
      ],
    };
    const picker = (id, label, items, val) =>
      `<label class="picker"><span>${label}</span><select aria-label="${label}" id="${id}" ${!items.length ? "disabled" : ""}>${items.length ? choices(items, val) : "<option>Нет глав</option>"}</select>${icon("down")}</label>`;
    if (current)
      queueMicrotask(() => ChapterEditor.list(current, $(".ch-work-drafts")));
    $("#workhost").innerHTML =
      (current ? ChapterEditor.bar(current, chapter) : "") +
      `<div class="wk">
 <div class="workbar"><div class="workbook">${current?.image ? `<a href="${esc(current.link)}" title="Открыть книгу"><img src="${esc(current.image)}" alt=""></a>` : ""}${picker("workbook", "Проект", available, book)}${picker("workchapter", "Глава", chapters, chapter)}</div>
 <div class="tools">${tool("terms", "book", "Словарь")}${tool("team", "team", "Команда")}${fixes ? tool("fixes", "pen", "Правки · " + w.fixes.length) : ""}${total ? tool("preview", "eye", "Просмотр") : ""}${setup ? tool("setup", "more", "Управление") : ""}</div></div>
 <div class="workgrid">
 <aside class="outline"><div class="outlineHead"><div class="line"><strong>Фрагменты</strong><small>${translated} / ${total}</small></div>
 <div class="meter" aria-label="Переведено ${translated}, утверждено ${done} из ${total}"><i style="width:${(translated * 100) / (total || 1)}%"></i><b style="width:${(done * 100) / (total || 1)}%"></b></div>
 <small>Утверждено ${done}　·　На проверке ${translated - done}</small>
 <label class="find">${icon("search")}<input id="segmentSearch" placeholder="Поиск по тексту" aria-label="Поиск по фрагментам" type="search" value="${esc(view.search)}"></label>
 <select id="segmentFilter" aria-label="Статус фрагментов">${opts(
   [
     ["all", "Все фрагменты"],
     ["empty", "Без перевода"],
     ["review", "На проверке"],
     ["approved", "Утверждённые"],
   ].map(([k, l]) => [
     k,
     l +
       " · " +
       (k === "all" ? total : rows.filter((x) => state(x) === k).length),
   ]),
   view.filter,
 )}</select></div>
 <div id="frags"></div><div class="who"><b>${esc(me.name[0])}</b><a href="/#profile">${esc(me.name)}<small>${esc(roles[d.role])}</small></a></div></aside>
 <section class="bench"><button id="drawer" aria-expanded="false">${icon("list")}Фрагменты · ${total}${icon("down")}</button><div id="workspace"></div></section>
 </div><dialog id="toolbox"><div class="line"><h3></h3><button aria-label="Закрыть">${icon("close")}</button></div><div id="toolBody"></div></dialog></div>`;
    const modal = $("#toolbox");
    if (invites && !view.invitesSeen) {
      view.invitesSeen = true;
      view.tool = "setup";
    }
    modal.querySelector("button").onclick = () => modal.close();
    modal.onclose = () => {
      if (controller.signal.aborted || modal !== $("#toolbox")) return;
      view.tool = "";
    };
    function show(name) {
      if (!tools[name]?.[1]) return;
      view.tool = name;
      modal.dataset.tool = name;
      modal.querySelector("h3").textContent = tools[name][0];
      $("#toolBody").innerHTML = tools[name][1];
      modal.showModal();
      modal.scrollTop = 0;
    }
    const toggle = (open) => {
      $(".workgrid").classList.toggle("expanded", open);
      $("#drawer").setAttribute("aria-expanded", open);
    };
    $("#drawer").onclick = () =>
      toggle(!$(".workgrid").classList.contains("expanded"));
    function list(reveal = false) {
      const result = filtered();
      $("#frags").innerHTML =
        result
          .map((i) => {
            const x = rows[i],
              text = x.best?.body || x.original || "Пока без текста";
            return `<button data-frag="${i}" ${i === index ? 'aria-current="true"' : ""}><span>${String(x.ord).padStart(2, "0")}</span><span>${esc(text.slice(0, 140))}</span><i class="flag ${state(x)}" title="${states[state(x)]}">${approved(x) ? icon("check") : ""}</i></button>`;
          })
          .join("") ||
        '<small class="nohits">Нет подходящих фрагментов</small>';
      if (reveal) {
        const el = $("#frags [aria-current]"),
          box = $("#frags");
        if (el)
          box.scrollTop =
            el.offsetTop - box.clientHeight / 2 + el.clientHeight / 2;
      }
    }
    $("#segmentSearch").oninput = (e) => {
      view.search = e.target.value;
      list();
    };
    $("#segmentFilter").onchange = (e) => {
      view.filter = e.target.value;
      list(true);
    };
    function step(n) {
      const sel = filtered();
      return n > 0
        ? sel.find((i) => i > index)
        : sel.reverse().find((i) => i < index);
    }
    function select(i, focus = false) {
      if (!rows[i]) return;
      index = i;
      toggle(false);
      const seg = rows[index],
        ctx = { book, chapter, segment: seg.id };
      sessionStorage.setItem(
        "gn.work." + uid,
        JSON.stringify({ book, chapter, ord: seg.ord }),
      );
      const draft = sessionStorage.getItem(key(seg)) || "";
      const versions = seg.versions || [];
      const glossary = d.terms.filter((t) => seg.original?.includes(t.src));
      const variant = (v, j) => {
        const ok = v.id === seg.chosen;
        const vote = (n) =>
          `<button type="button" class="vote" data-er="vote" data-v="${esc(JSON.stringify({ ...ctx, id: v.id, score: n }))}" aria-pressed="${v.myVote === n}" aria-label="${n === 1 ? "За" : "Против"}">${icon(n === 1 ? "up" : "down")}</button>`;
        return `<section class="variant ${ok ? "accepted" : ""}"><div class="line"><div class="contributor"><b>${esc(v.name[0])}</b>${GN.user(v.uid)}${ok ? `<span class="badge approved">${icon("check")} Утверждено</span>` : ""}</div><div class="votes">${d.translate && v.uid !== uid ? vote(1) : ""}<span title="Голоса">${v.score > 0 ? "+" : ""}${v.score}</span>${d.translate && v.uid !== uid ? vote(-1) : ""}</div></div>
 <p class="preserve">${esc(v.body)}</p>
 ${write || (choose && !ok) ? `<div class="variantActions">${write ? `<button data-base="${j}">${icon("pen")} Взять за основу</button>` : ""}${choose && !ok ? btn(icon("check") + " Утвердить", "choose", { ...ctx, id: v.id, previous: seg.chosen }, "approve") : ""}</div>` : ""}</section>`;
      };
      $("#workspace").innerHTML =
        `<div class="line fragmentTitle"><div><h1>Фрагмент ${esc(seg.ord)}</h1><span class="badge ${state(seg)}">${states[state(seg)]}</span></div><div class="paging"><button id="reloadWork" title="Обновить варианты" aria-label="Обновить варианты">${icon("refresh")}</button><button id="prevFrag" title="Назад · Alt + ↑" aria-label="Предыдущий фрагмент">${icon("left")}</button><button id="nextFrag" title="Далее · Alt + ↓" aria-label="Следующий фрагмент">${icon("right")}</button></div></div>
 ${seg.original !== undefined ? `<div class="source"><div class="line"><small>Оригинал</small><button aria-label="Скопировать оригинал" title="Скопировать оригинал" id="copySource">${icon("copy")}</button></div><p class="preserve" lang="und">${esc(seg.original) || "Оригинал не загружен"}</p>${glossary.map((t) => `<button data-tool="terms">${esc(t.src)} → ${esc(t.dst)}</button>`).join("")}</div>` : ""}
 ${write ? `<form id="translation" data-form="version" data-v="${esc(JSON.stringify(ctx))}"><div class="line"><label for="draft">Мой перевод</label><small id="counter"></small></div><textarea id="draft" name="body" placeholder="Введите перевод фрагмента…" rows="3" required maxlength="20000">${esc(draft)}</textarea><div class="line submitLine"><div><label class="auto"><input type="checkbox" id="advance" ${view.next ? "checked" : ""}> К следующему после сохранения</label><small id="savedDraft" role="status"></small></div><button class="button" type="submit">Добавить вариант ${icon("arrow")}</button></div></form>` : ""}
 <div class="line versionHead"><h3>${seg.versions ? "Варианты перевода　" + versions.length : "Перевод"}</h3>${write ? "<small>Ctrl + Enter　·　Сохранить</small>" : ""}</div>
 ${seg.versions ? versions.map(variant).join("") || '<p class="emptyState">У этого фрагмента ещё нет перевода.</p>' : `<p class="preserve">${esc(seg.best?.body || "Пока нет перевода")}</p>`}`;
      const prevBtn = $("#prevFrag"),
        nextBtn = $("#nextFrag");
      function nav() {
        prevBtn.disabled = step(-1) === undefined;
        nextBtn.disabled = step(1) === undefined;
      }
      nav();
      $("#segmentSearch").oninput = (e) => {
        view.search = e.target.value;
        list();
        nav();
      };
      $("#segmentFilter").onchange = (e) => {
        view.filter = e.target.value;
        list(true);
        nav();
      };
      prevBtn.onclick = () => select(step(-1));
      nextBtn.onclick = () => select(step(1));
      $("#reloadWork").onclick = () => refresh().catch((e) => toast(e.message));
      if ($("#copySource"))
        $("#copySource").onclick = async () => {
          try {
            await navigator.clipboard.writeText(seg.original);
            toast("Оригинал скопирован");
          } catch {
            toast("Браузер не разрешил копирование");
          }
        };
      if (write) {
        const input = $("#draft");
        input.form.addEventListener("submit", (event) => {
          if (!input.value.trim()) {
            event.preventDefault();
            event.stopPropagation();
            toast("Добавьте текст перевода");
            input.focus();
          }
        });
        const count = () => {
          $("#counter").textContent = input.value.length + " знаков";
          $("#savedDraft").textContent = input.value
            ? "Черновик сохранён в этой вкладке"
            : "";
        };
        input.oninput = () => {
          try {
            sessionStorage.setItem(key(seg), input.value);
            count();
          } catch {
            $("#savedDraft").textContent = "Черновик не сохранён";
          }
        };
        count();
        $("#advance").onchange = (e) => {
          view.next = e.target.checked;
          sessionStorage.setItem("gn.next." + uid, String(view.next));
        };
        input.onkeydown = (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
            e.preventDefault();
            input.form.requestSubmit();
          }
        };
        for (const b of document.querySelectorAll("[data-base]"))
          b.onclick = () => {
            const body = versions[b.dataset.base].body;
            if (
              input.value &&
              input.value !== body &&
              !confirm("Заменить текущий черновик выбранным переводом?")
            )
              return;
            input.value = body;
            input.oninput();
            input.focus();
          };
        if (focus) input.focus({ preventScroll: true });
        view.focus = false;
      }
      list(true);
      if ($(".bench").getBoundingClientRect().top < 0)
        $(".bench").scrollIntoView({ block: "start" });
    }
    $(".wk").onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.tool) show(b.dataset.tool);
      if (b.dataset.frag !== undefined) select(+b.dataset.frag);
    };
    document.addEventListener(
      "keydown",
      (e) => {
        if (modal.open || $("dialog[open]")) return;
        if (e.altKey && ["ArrowUp", "ArrowDown"].includes(e.key)) {
          e.preventDefault();
          select(step(e.key === "ArrowDown" ? 1 : -1), true);
        }
      },
      { signal: controller.signal },
    );
    if (total) select(index, view.focus);
    else
      $("#workspace").innerHTML =
        `<div class="emptyState"><h2>${chapter ? "Нет фрагментов" : "Глав пока нет"}</h2>${upload ? `<button class="button" data-tool="setup">Добавить оригинал</button>` : admin ? '<a href="#chapter/new">Создать главу →</a>' : "Здесь появится текст для работы."}</div>`;
    if (view.tool) show(view.tool);
  }
  return { mount, saved, changing, leave, position };
})();
